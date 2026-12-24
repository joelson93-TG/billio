import { NextResponse, after } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { checkPayment, computeNewEndDate } from '@/lib/subscription';
import { ADMIN_ALERT_EMAIL, ADMIN_ALERT_PHONE, buildPaymentAlert } from '@/lib/paymentAlert';
import { sendWhatsAppMessage } from '@/lib/afrimsg';
import { sendAdminAlertEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

// Prévient l'administrateur par WhatsApp et email. Un envoi raté ne remet pas le paiement en cause.
async function notifyAdmin(userRef, alert) {
  try {
    const company = (await userRef.collection('settings').doc('company').get()).data() || {};
    const user = alert.user;
    const { title, text } = buildPaymentAlert({
      ...alert,
      client: {
        name: company.companyName || user.businessName,
        email: user.email || company.email,
        phone: user.whatsappNumber || company.phone,
      },
    });
    const results = await Promise.all([
      sendWhatsAppMessage(ADMIN_ALERT_PHONE, `*${title}*\n\n${text}`),
      sendAdminAlertEmail(ADMIN_ALERT_EMAIL, title, text),
    ]);
    results.forEach((r, i) => {
      if (!r.success) console.error(`Alerte paiement ${i ? 'email' : 'WhatsApp'} non envoyée : ${r.error}`);
    });
  } catch (error) {
    console.error('Alerte paiement non envoyée :', error);
  }
}

export async function POST(request) {
  try {
    const secret = new URL(request.url).searchParams.get('secret');

    // Sans secret configuré, la route refuse tout
    if (!process.env.FEDAPAY_WEBHOOK_SECRET || secret !== process.env.FEDAPAY_WEBHOOK_SECRET) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
    }

    const body = await request.json();
    const eventName = body.name || body.event;
    const transactionData = body.entity || body.data || body;

    // On ne traite QUE les paiements réellement approuvés
    if (eventName !== 'transaction.approved' && transactionData.status !== 'approved') {
      return NextResponse.json({ success: true, message: 'Événement ignoré (en attente).' });
    }

    const transactionId = String(transactionData.id || transactionData.transaction_id || '');
    const amountPaid = Number(transactionData.amount) || 0;

    // "custom_metadata" contient les données envoyées par la page Paramètres
    const { userId, planId } = transactionData.custom_metadata || {};

    if (!userId || !transactionId) {
      return NextResponse.json({ error: 'userId ou identifiant de transaction manquant' }, { status: 400 });
    }

    const db = getAdminDb();
    const userRef = db.collection('users').doc(String(userId));
    const processedRef = db.collection('processedPayments').doc(transactionId);
    const pricingRef = db.collection('config').doc('pricing');

    const rejectedRef = db.collection('rejectedPayments').doc(transactionId);

    // Transaction : deux notifications simultanées ne créditent qu'une fois
    const result = await db.runTransaction(async (tx) => {
      const [processedSnap, userSnap, pricingSnap, rejectedSnap] = await tx.getAll(processedRef, userRef, pricingRef, rejectedRef);

      if (processedSnap.exists) return { status: 200, message: 'Transaction déjà traitée.' };
      if (!userSnap.exists) return { status: 404, error: 'Utilisateur non trouvé' };

      const payment = checkPayment(planId, amountPaid, pricingSnap.data());
      const record = {
        userId: userRef.id,
        amount: amountPaid,
        plan: planId || null,
        processedAt: new Date().toISOString(),
      };

      if (!payment.ok) {
        // Conservé pour contrôle manuel : l'abonnement n'est pas activé
        tx.set(rejectedRef, {
          ...record,
          reason: payment.reason,
          expectedPrice: payment.price || null,
        });
        console.error(`Paiement refusé (${payment.reason}) : transaction ${transactionId}`);
        // Une seule alerte, même si FedaPay renvoie la notification
        const alert = rejectedSnap.exists ? null : { rejected: true, amount: amountPaid, planId, transactionId, user: userSnap.data() };
        return { status: 200, message: 'Paiement non conforme, abonnement non activé.', rejected: true, alert };
      }

      const userData = userSnap.data();
      const newEndDate = computeNewEndDate(
        userData.trialEndDate || userData.endDate,
        payment.months
      ).toISOString();

      tx.set(
        userRef,
        {
          subscriptionStatus: 'active',
          trialEndDate: newEndDate,
          // Champ "plan" à la racine : lu par le dashboard admin et la page Paramètres
          plan: planId,
          subscription: { plan: planId, status: 'active', expiresAt: newEndDate },
          lastPaymentAmount: amountPaid,
          lastPaymentPlan: planId,
          // Cumul utilisé pour le chiffre d'affaires du dashboard admin
          totalPaid: FieldValue.increment(amountPaid),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      tx.set(processedRef, record);

      const alert = {
        renewal: Boolean(userData.lastPaymentPlan || userData.totalPaid),
        amount: amountPaid,
        planId,
        endDate: newEndDate,
        transactionId,
        user: userData,
      };
      return { status: 200, message: 'Abonnement activé avec succès.', newEndDate, alert };
    });

    const { status, error, alert, ...payload } = result;
    // Envoi après la réponse, pour ne pas faire attendre FedaPay
    if (alert) after(() => notifyAdmin(userRef, alert));
    if (error) return NextResponse.json({ error }, { status });
    return NextResponse.json({ success: !payload.rejected, ...payload }, { status });
  } catch (error) {
    console.error('Erreur webhook :', error);
    return NextResponse.json({ error: 'Erreur interne du serveur.' }, { status: 500 });
  }
}

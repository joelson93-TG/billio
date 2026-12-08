import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { checkPayment, computeNewEndDate } from '@/lib/subscription';

export const dynamic = 'force-dynamic';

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

    // Transaction : deux notifications simultanées ne créditent qu'une fois
    const result = await db.runTransaction(async (tx) => {
      const [processedSnap, userSnap, pricingSnap] = await tx.getAll(processedRef, userRef, pricingRef);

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
        tx.set(db.collection('rejectedPayments').doc(transactionId), {
          ...record,
          reason: payment.reason,
          expectedPrice: payment.price || null,
        });
        console.error(`Paiement refusé (${payment.reason}) : transaction ${transactionId}`);
        return { status: 200, message: 'Paiement non conforme, abonnement non activé.', rejected: true };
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

      return { status: 200, message: 'Abonnement activé avec succès.', newEndDate };
    });

    const { status, error, ...payload } = result;
    if (error) return NextResponse.json({ error }, { status });
    return NextResponse.json({ success: !payload.rejected, ...payload }, { status });
  } catch (error) {
    console.error('Erreur webhook :', error);
    return NextResponse.json({ error: 'Erreur interne du serveur.' }, { status: 500 });
  }
}

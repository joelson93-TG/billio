import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/apiAuth";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendClientReminderEmail } from "@/lib/email";
import { getEndDate } from "@/lib/reminders";
import { checkReminderRequest, DAILY_EMAIL_LIMIT } from "@/lib/reminderRequest";
import { getRemainingAmount } from "@/lib/invoice";

const fail = (status, error) => NextResponse.json({ error }, { status });

// Envoie au client la relance d'une facture de l'utilisateur, avec la réponse dirigée vers lui
export async function POST(request) {
  try {
    const { user, response: denied } = await requireActiveUser(request);
    if (denied) return denied;

    const input = checkReminderRequest(await request.json());
    if (input.error) return fail(400, input.error);

    const db = getAdminDb();
    const account = db.collection("users").doc(user.uid);
    const invoiceRef = account.collection("invoices").doc(input.invoiceId);
    const [accountSnap, invoiceSnap, companySnap] = await Promise.all([
      account.get(), invoiceRef.get(), account.collection("settings").doc("company").get(),
    ]);

    const end = getEndDate(accountSnap.data() || {});
    if (end && end < new Date() && user.email !== "admin@jblessconsulting.com") {
      return fail(403, "Abonnement expiré : renouvelez pour envoyer depuis Billio.");
    }
    if (!invoiceSnap.exists) return fail(404, "Facture introuvable.");
    const invoice = invoiceSnap.data();
    if (getRemainingAmount(invoice) <= 0) return fail(400, "Cette facture n'a plus rien à payer.");

    // Limite par jour ; cette collection n'est accessible qu'au serveur
    const day = new Date().toISOString().slice(0, 10);
    const quota = db.collection("emailQuota").doc(user.uid);
    const allowed = await db.runTransaction(async (tx) => {
      const data = (await tx.get(quota)).data();
      const count = data?.day === day ? data.count : 0;
      if (count >= DAILY_EMAIL_LIMIT) return false;
      tx.set(quota, { day, count: count + 1 });
      return true;
    });
    if (!allowed) return fail(429, `Limite de ${DAILY_EMAIL_LIMIT} e-mails par jour atteinte. Utilisez votre messagerie.`);

    const company = companySnap.data() || {};
    const replyTo = String(company.email || "").includes("@") ? company.email.trim() : user.email;
    const result = await sendClientReminderEmail({
      to: input.to,
      replyTo,
      copyTo: input.copy ? user.email : "",
      companyName: company.companyName || accountSnap.data()?.businessName,
      subject: `Rappel de paiement - Facture ${invoice.number}`,
      message: input.message,
      pdf: input.pdf,
      filename: `Facture_${String(invoice.number).replace(/[^\w-]+/g, "_")}.pdf`,
    });
    if (!result.success) {
      console.error("[Relance] Envoi refusé :", result.error);
      return fail(502, "L'envoi a échoué. Réessayez ou utilisez votre messagerie.");
    }

    await invoiceRef.update({ lastReminderAt: new Date().toISOString(), lastReminderChannel: "e-mail Billio" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[Relance] Erreur :", error);
    return fail(500, "L'envoi a échoué. Réessayez.");
  }
}

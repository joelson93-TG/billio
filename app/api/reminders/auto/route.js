// Rappels d'échéance automatiques : appelé chaque jour à 8 h (UTC) par Vercel Cron.
// Ajouter ?dryRun=1 pour voir ce qui partirait, sans rien envoyer.
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { sendWhatsAppMessage, buildBillioReminderMessage, buildFirstInvoiceMessage } from "@/lib/afrimsg";
import { sendReminderEmail, sendFirstInvoiceEmail } from "@/lib/email";
import { planReminder, planFirstInvoiceNudge } from "@/lib/reminders";
import { isWhatsappEnabled } from "@/lib/whatsappSwitch";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TIME_BUDGET_MS = 50_000;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Message « première facture » : une seule fois par compte
async function sendNudge(db, uid, nudge, count) {
  const claim = db.collection("reminderSends").doc(`${uid}_premiere-facture`);
  try {
    await claim.create({ createdAt: FieldValue.serverTimestamp() });
  } catch (error) {
    if (error.code === 6) return; // déjà envoyé
    throw error;
  }

  const message = buildFirstInvoiceMessage(nudge.companyName);
  const send = nudge.channel === "whatsapp"
    ? sendWhatsAppMessage(nudge.to, message)
    : sendFirstInvoiceEmail(nudge.to, nudge.companyName);
  const result = await send.catch((error) => ({ success: false, error: error.message }));

  if (result.success) count.sentWelcome++;
  else {
    count.errors++;
    console.error(`Message première facture non envoyé (${uid}) :`, result.error);
    await claim.delete(); // nouvel essai au prochain passage
  }

  await db.collection("notificationLogs").add({
    channel: nudge.channel,
    to: nudge.to,
    companyName: nudge.companyName,
    uid,
    status: "welcome",
    success: !!result.success,
    error: result.success ? null : String(result.error || "Erreur inconnue"),
    messagePreview: "Accompagnement : première facture",
    createdAt: FieldValue.serverTimestamp(),
  });
  if (nudge.channel === "whatsapp") await pause(2000);
}

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
  const startedAt = Date.now();
  const count = { sentWhatsapp: 0, sentEmail: 0, skipped: 0, errors: 0, unreachable: 0, postponed: 0, sentWelcome: 0 };
  const planned = [];

  try {
    const db = getAdminDb();
    const users = await db.collection("users").get();
    const options = { whatsapp: await isWhatsappEnabled() };

    for (const userDoc of users.docs) {
      const user = userDoc.data();
      const nudge = planFirstInvoiceNudge(user, new Date(), options);
      if (nudge && (await userDoc.ref.collection("invoices").limit(1).get()).empty) {
        if (dryRun) planned.push({ uid: userDoc.id, stage: "première facture", channel: nudge.channel });
        else if (Date.now() - startedAt > TIME_BUDGET_MS) count.postponed++;
        else await sendNudge(db, userDoc.id, nudge, count);
      }

      // Lecture des réglages seulement pour les comptes proches de l'échéance
      if (!planReminder(user, {}, new Date(), options)) {
        count.skipped++;
        continue;
      }
      const companySnap = await userDoc.ref.collection("settings").doc("company").get();
      const plan = planReminder(user, companySnap.data(), new Date(), options);

      if (!plan.phone && !plan.email) {
        count.unreachable++;
        continue;
      }
      if (dryRun) {
        planned.push({ uid: userDoc.id, stage: plan.stage, daysLeft: plan.daysLeft, whatsapp: !!plan.phone, email: !!plan.email });
        continue;
      }
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        count.postponed++;
        continue;
      }

      const status = plan.daysLeft <= 0 ? "expired" : plan.kind;
      const message = buildBillioReminderMessage(plan.companyName, status, plan.daysLeft);
      const channels = [
        plan.phone && { name: "whatsapp", to: plan.phone, send: () => sendWhatsAppMessage(plan.phone, message) },
        plan.email && { name: "email", to: plan.email, send: () => sendReminderEmail(plan.email, plan.companyName, status, plan.daysLeft) },
      ].filter(Boolean);

      for (const channel of channels) {
        const claim = db.collection("reminderSends").doc(`${userDoc.id}_${plan.endDay}_${plan.stage}_${channel.name}`);
        try {
          // `create` échoue si cette étape a déjà été envoyée : jamais de doublon
          await claim.create({ createdAt: FieldValue.serverTimestamp() });
        } catch (error) {
          if (error.code === 6) continue; // ALREADY_EXISTS
          throw error;
        }

        const result = await channel.send().catch((error) => ({ success: false, error: error.message }));

        if (result.success) {
          count[channel.name === "email" ? "sentEmail" : "sentWhatsapp"]++;
          await userDoc.ref.update({ lastReminderSentAt: FieldValue.serverTimestamp(), lastReminderChannel: channel.name });
        } else {
          count.errors++;
          console.error(`Rappel ${channel.name} non envoyé (${userDoc.id}) :`, result.error);
          await claim.delete(); // nouvel essai au prochain passage
        }

        await db.collection("notificationLogs").add({
          channel: channel.name,
          to: channel.to,
          companyName: plan.companyName,
          uid: userDoc.id,
          status,
          daysLeft: plan.daysLeft,
          success: !!result.success,
          error: result.success ? null : String(result.error || "Erreur inconnue"),
          messagePreview: channel.name === "email" ? `Rappel automatique ${plan.stage}` : message.slice(0, 220),
          createdAt: FieldValue.serverTimestamp(),
        });

        await pause(channel.name === "whatsapp" ? 2000 : 600); // évite les envois en rafale
      }
    }

    if (dryRun) return NextResponse.json({ success: true, dryRun: true, planned, ...count });

    await db.collection("stats").doc("reminderRun").set({
      lastRunAt: FieldValue.serverTimestamp(),
      triggeredBy: "auto",
      sentWhatsappCount: count.sentWhatsapp,
      sentEmailCount: count.sentEmail,
      sentWelcomeCount: count.sentWelcome,
      skippedCount: count.skipped,
      errorCount: count.errors,
      unreachableCount: count.unreachable,
      postponedCount: count.postponed,
    });

    console.log("Rappels automatiques :", count);
    return NextResponse.json({ success: true, ...count });
  } catch (error) {
    console.error("Erreur des rappels automatiques :", error);
    return NextResponse.json({ success: false, error: "Erreur interne" }, { status: 500 });
  }
}

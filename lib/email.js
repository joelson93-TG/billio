// lib/email.js
import { Resend } from "resend";
import { senderName } from "./reminderRequest.js";

const resend = new Resend(process.env.RESEND_API_KEY);

// ✅ Domaine vérifié dans Resend
const EMAIL_FROM = process.env.EMAIL_FROM || "Billio <rappels@rappel.billio.jblessconsulting.com>";

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

/**
 * Génère le HTML de l'email de rappel selon le statut de l'abonnement
 */
function buildReminderEmailHtml(companyName, status, rawDaysLeft) {
  const daysLeft = Number(rawDaysLeft) || 0;
  const isExpired = status === "expired" || daysLeft <= 0;

  const title = isExpired
    ? "Votre abonnement Billio a expiré"
    : `${status === "trial" ? "Votre période d'essai Billio" : "Votre abonnement Billio"} expire dans ${daysLeft} jour(s)`;

  const message = isExpired
    ? "Votre accès complet est actuellement suspendu. Renouvelez dès maintenant pour continuer à utiliser Billio sans interruption."
    : "Pensez à renouveler votre abonnement avant l'échéance pour éviter toute coupure de service.";

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #0B1120; color: #fff; border-radius: 16px;">
      <h2 style="color: #3B82F6; margin-bottom: 4px;">Billio</h2>
      <p style="color: #94A3B8; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Notification d'abonnement</p>

      <h3 style="color: #fff; margin-top: 24px;">${title}</h3>
      <p style="color: #CBD5E1; line-height: 1.6;">
        Bonjour <strong>${escapeHtml(companyName || "cher client")}</strong>,<br/><br/>
        ${message}
      </p>

      <div style="margin: 24px 0; padding: 16px; background: #1E293B; border-radius: 12px; border: 1px solid #334155;">
        <p style="margin: 0; color: #94A3B8; font-size: 13px;">
          👉 Rendez-vous dans <strong>Paramètres société</strong> &gt; choisissez votre forfait &gt; payez en toute sécurité via <strong>FedaPay</strong>.
        </p>
      </div>

      <p style="text-align: center;">
        <a href="https://billio.jblessconsulting.com/settings" style="display: inline-block; background: #3B82F6; color: #fff; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: bold;">Renouveler mon abonnement</a>
      </p>

      <p style="color: #64748B; font-size: 12px; margin-top: 32px;">💙 L'équipe Billio</p>
    </div>
  `;
}

/**
 * Envoie un email de rappel (utilisé par /api/email/send et /api/email/test)
 * @param {string} to
 * @param {string} companyName
 * @param {string} status
 * @param {number} daysLeft
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
export async function sendReminderEmail(to, companyName, status, daysLeft) {
  try {
    if (!to || typeof to !== "string" || !to.includes("@")) {
      return { success: false, error: "Adresse email destinataire invalide" };
    }

    const days = Number(daysLeft) || 0;
    const isExpired = status === "expired" || days <= 0;
    const subject = isExpired
      ? "⚠️ Votre abonnement Billio a expiré"
      : `⏳ ${status === "trial" ? "Votre période d'essai Billio" : "Votre abonnement Billio"} expire dans ${days} jour(s)`;

    const { data, error } = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject,
      html: buildReminderEmailHtml(companyName, status, daysLeft),
    });

    if (error) {
      return { success: false, error: error.message || "Erreur Resend inconnue" };
    }

    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/** Email envoyé 2 jours après l'inscription aux comptes sans numéro ni facture. */
export async function sendFirstInvoiceEmail(to, companyName) {
  try {
    const { data, error } = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: "Créez votre première facture Billio en 2 minutes",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
          <p>Bonjour <strong>${escapeHtml(companyName || "cher client")}</strong>,</p>
          <p>Bienvenue sur Billio ! Le nom du client, vos articles, et votre PDF est prêt en 2 minutes.</p>
          <p><a href="https://billio.jblessconsulting.com/factures/nouvelle" style="display: inline-block; background: #2563EB; color: #fff; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: bold;">Créer ma première facture</a></p>
          <p style="color: #64748B; font-size: 13px;">Un blocage ? Écrivez-nous depuis le Centre d'aide.<br/>L'équipe Billio</p>
        </div>`,
    });
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/** Email d'alerte interne (paiement reçu), en texte simple. */
export async function sendAdminAlertEmail(to, subject, text) {
  try {
    const { data, error } = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject,
      html: `<div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.6; white-space: pre-line;">${escapeHtml(text)}</div>`,
    });
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/** Relance d'un client final, au nom de l'entreprise de l'utilisateur ; les réponses lui reviennent. */
export async function sendClientReminderEmail({ to, replyTo, copyTo, companyName, subject, message, pdf, filename }) {
  try {
    const address = EMAIL_FROM.match(/<([^>]+)>/)?.[1] || EMAIL_FROM;
    const { data, error } = await resend.emails.send({
      from: `${senderName(companyName)} via Billio <${address}>`,
      to,
      replyTo,
      ...(copyTo && copyTo !== to ? { bcc: copyTo } : {}),
      subject,
      text: message,
      html: `<div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.6; white-space: pre-line;">${escapeHtml(message)}</div>`,
      ...(pdf ? { attachments: [{ filename, content: pdf }] } : {}),
    });
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

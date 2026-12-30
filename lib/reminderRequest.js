// lib/reminderRequest.js — contrôle d'une demande d'envoi de relance (sans réseau, testable).

export const DAILY_EMAIL_LIMIT = 20;
const MAX_PDF_BASE64 = 2_800_000; // environ 2 Mo

const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/;

export function checkReminderRequest(body) {
  const { invoiceId, to, message, pdf, copy } = body || {};
  if (typeof invoiceId !== "string" || !/^[\w-]{1,128}$/.test(invoiceId)) return { error: "Facture inconnue." };
  const email = String(to || "").trim();
  if (email.length > 200 || !EMAIL.test(email)) return { error: "Adresse e-mail du client invalide." };
  const text = String(message || "").trim();
  if (!text || text.length > 3000) return { error: "Le message est vide ou trop long." };
  if (pdf && (typeof pdf !== "string" || pdf.length > MAX_PDF_BASE64 || !pdf.startsWith("JVBER"))) {
    return { error: "La facture jointe est trop lourde ou illisible. Décochez la pièce jointe." };
  }
  return { invoiceId, to: email, message: text, pdf: pdf || "", copy: copy !== false };
}

/** Nom d'expéditeur sans caractères qui casseraient l'en-tête de l'e-mail. */
export const senderName = (company) =>
  String(company || "").replace(/[<>"\r\n\\@,;:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Votre fournisseur";

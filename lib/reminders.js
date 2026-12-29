// lib/reminders.js — qui relancer, quand et par quel canal (sans accès réseau, testable).

import { parsePhones } from "./phones.js";

const DAY = 24 * 60 * 60 * 1000;
const ADMIN_EMAIL = "admin@jblessconsulting.com";

// Chaque étape n'est envoyée qu'une fois par échéance et par canal.
// Les comptes expirés depuis plus de 14 jours ne sont plus relancés automatiquement.
export function reminderStage(daysLeft) {
  if (daysLeft > 7) return null;
  if (daysLeft > 3) return "J-7";
  if (daysLeft > 1) return "J-3";
  if (daysLeft === 1) return "J-1";
  if (daysLeft > -3) return "J0";
  if (daysLeft > -7) return "J+3";
  if (daysLeft > -14) return "J+7";
  return null;
}

const toDate = (value) => {
  if (!value) return null;
  const date = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const getEndDate = (user) => toDate(user.trialEndDate || user.endDate || user.subscription?.expiresAt);

/**
 * Message d'accompagnement 2 jours après l'inscription (à confirmer : aucune facture créée),
 * ou `null`. La fenêtre s'arrête au 5e jour : les anciens comptes ne reçoivent rien.
 */
export function planFirstInvoiceNudge(user, now = new Date(), { whatsapp = true } = {}) {
  if (user.forceDisabled || user.email === ADMIN_EMAIL) return null;
  if ((user.subscriptionStatus || "trial") !== "trial") return null;

  const created = toDate(user.createdAt);
  if (!created) return null;
  const age = (now.getTime() - created.getTime()) / DAY;
  if (age < 1.5 || age >= 5) return null;

  const phone = whatsapp ? parsePhones(user.whatsappNumber).join(" / ") : "";
  const email = typeof user.email === "string" && user.email.includes("@") ? user.email : "";
  if (!phone && !email) return null;

  // WhatsApp en priorité, email seulement à défaut de numéro
  return { companyName: user.businessName || "cher client", channel: phone ? "whatsapp" : "email", to: phone || email };
}

/**
 * Rappel à envoyer à un utilisateur aujourd'hui, ou `null`.
 * `company` : réglages de l'entreprise, utilisés si le compte est incomplet.
 */
export function planReminder(user, company = {}, now = new Date(), { whatsapp = true } = {}) {
  if (user.forceDisabled || user.email === ADMIN_EMAIL) return null;

  const end = getEndDate(user);
  if (!end) return null;

  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / DAY);
  const stage = reminderStage(daysLeft);
  if (!stage) return null;

  // Une relance (manuelle ou automatique) de moins de 20 h suffit
  const last = toDate(user.lastReminderSentAt);
  if (last && now.getTime() - last.getTime() < 20 * 60 * 60 * 1000) return null;

  const email = [user.email, company.email].find((e) => typeof e === "string" && e.includes("@")) || "";
  // Le numéro WhatsApp donné à l'inscription prime ; sinon ceux de l'entreprise
  // WhatsApp coupé par l'administrateur : email seulement
  const phones = (whatsapp && [user.whatsappNumber, company.phone, user.phone].map(parsePhones).find((list) => list.length)) || [];

  const status = user.subscriptionStatus || user.subscription?.status || "trial";

  return {
    stage,
    daysLeft,
    endDay: end.toISOString().slice(0, 10),
    kind: status === "trial" ? "trial" : "subscription",
    companyName: company.companyName || user.businessName || "cher client",
    phone: phones.join(" / "),
    email,
  };
}

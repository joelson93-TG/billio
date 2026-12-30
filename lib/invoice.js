// lib/invoice.js — source unique des calculs, statuts et encaissements.
// Aucune dépendance : utilisable partout et testable (tests/invoice.test.mjs).

export const STATUS = {
  PENDING: "EN_ATTENTE",
  PAID: "PAYEE",
  PARTIAL: "PARTIELLE",
  CANCELLED: "ANNULEE",
};

export const STATUS_LABEL = {
  [STATUS.PENDING]: "En attente",
  [STATUS.PAID]: "Payée",
  [STATUS.PARTIAL]: "Partielle",
  [STATUS.CANCELLED]: "Annulée",
};

// Taux proposé à la création. Les factures existantes gardent leur propre taux.
export const DEFAULT_RSPS_RATE = 5;
export const DEFAULT_TVA_RATE = 18;

const num = (value) => Number(value) || 0;

export const todayISO = () => new Date().toISOString().split("T")[0];

/** Ramène toutes les anciennes écritures (PAYÉ, PARTIEL, ANNULÉ...) aux quatre statuts. */
export function normalizeStatus(value) {
  const s = String(value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .trim();
  if (["PAYE", "PAYEE", "PAID", "REGLE", "REGLEE"].includes(s)) return STATUS.PAID;
  if (s.includes("PARTI")) return STATUS.PARTIAL;
  if (s.startsWith("ANNUL")) return STATUS.CANCELLED;
  return STATUS.PENDING;
}

export const getStatus = (inv) => normalizeStatus(inv?.status || inv?.statut);

export function isProforma(inv) {
  if (inv?.type) return String(inv.type).toUpperCase() === "PROFORMA";
  return String(inv?.number || "").toUpperCase().startsWith("PRO");
}

export const lineAmount = (item) => Math.round(num(item.quantity) * num(item.unitPrice));

/** Totaux d'un document, arrondis au franc. */
export function computeTotals({ items = [], mainOeuvre = 0, remise = 0, applyTva = false, tvaRate = 0, applyRsps = false, rspsRate = 0 }) {
  const totalAchat = items.reduce((sum, item) => sum + lineAmount(item), 0);
  const labour = Math.max(0, Math.round(num(mainOeuvre)));
  const discount = Math.min(Math.max(0, Math.round(num(remise))), totalAchat + labour);
  const totalHorsTaxe = totalAchat + labour - discount;
  const tvaAmount = applyTva ? Math.round((totalHorsTaxe * num(tvaRate)) / 100) : 0;
  const totalTtc = totalHorsTaxe + tvaAmount;
  const rspsAmount = applyRsps ? Math.round((totalHorsTaxe * num(rspsRate)) / 100) : 0;
  return {
    totalAchat,
    mainOeuvre: labour,
    remise: discount,
    totalHorsTaxe,
    tvaAmount,
    totalTtc,
    rspsAmount,
    netAPayer: totalTtc - rspsAmount,
  };
}

/** Montant dû d'un document enregistré (après retenue RSPS). */
export function getNetAmount(inv) {
  for (const key of ["netAPayer", "totalTtc", "total", "amount", "montant"]) {
    const value = inv?.[key];
    if (value !== undefined && value !== null && value !== "") return num(value);
  }
  return 0;
}

const LEGACY_PAID_FIELDS = ["montantPaye", "montantPayé", "montantRegle", "paidAmount", "amountPaid", "avance", "montantVerse"];

const sumEntries = (entries) => entries.reduce((sum, p) => sum + num(p.amount), 0);

/**
 * Encaissements d'un document, y compris ceux des anciennes factures marquées
 * payées sans détail (une ligne est alors déduite de la date de paiement).
 */
export function getPaymentEntries(inv) {
  const status = getStatus(inv);
  if (status === STATUS.CANCELLED || isProforma(inv)) return [];

  const entries = Array.isArray(inv.payments) ? inv.payments.filter((p) => num(p.amount) > 0) : [];
  const received = sumEntries(entries);
  const implied = (amount) => ({
    id: "implicite",
    amount,
    date: inv.paymentDate || inv.date || "",
    method: inv.paymentMethod || "Espèces",
    note: "",
  });

  if (status === STATUS.PAID && received < getNetAmount(inv)) {
    return [...entries, implied(getNetAmount(inv) - received)];
  }
  if (status === STATUS.PARTIAL && entries.length === 0) {
    const field = LEGACY_PAID_FIELDS.find((key) => num(inv[key]) > 0);
    if (field) return [implied(num(inv[field]))];
  }
  return entries;
}

export const getPaidAmount = (inv) => sumEntries(getPaymentEntries(inv));

export function getRemainingAmount(inv) {
  if (isProforma(inv) || getStatus(inv) === STATUS.CANCELLED) return 0;
  return Math.max(0, getNetAmount(inv) - getPaidAmount(inv));
}

/** Une facture ayant reçu de l'argent ne se supprime pas : on l'annule. */
export function canDelete(inv) {
  if (isProforma(inv)) return true;
  const hasPayments = Array.isArray(inv?.payments) && inv.payments.some((p) => num(p.amount) > 0);
  const status = getStatus(inv);
  return !hasPayments && status !== STATUS.PAID && status !== STATUS.PARTIAL;
}

const statusFromAmounts = (received, net) => {
  if (received <= 0) return STATUS.PENDING;
  return received >= net ? STATUS.PAID : STATUS.PARTIAL;
};

const paymentFields = (status, payments) => {
  const last = payments[payments.length - 1];
  return { status, payments, paymentDate: last?.date || "", paymentMethod: last?.method || "" };
};

export function addPayment(inv, payment) {
  const payments = [...getPaymentEntries(inv), payment];
  return paymentFields(statusFromAmounts(sumEntries(payments), getNetAmount(inv)), payments);
}

/**
 * Statut et encaissements à enregistrer après la modification d'une facture.
 * `payments` : encaissements conservés dans le formulaire.
 */
export function resolvePayments({ status, payments = [], net, date, method, amountReceived = 0 }) {
  if (status === STATUS.CANCELLED) return paymentFields(STATUS.CANCELLED, payments);
  if (status === STATUS.PENDING) return paymentFields(STATUS.PENDING, []);

  const entry = (amount) => ({ id: Date.now(), amount, date: date || todayISO(), method: method || "Espèces", note: "" });
  const received = sumEntries(payments);
  let next = payments;
  if (status === STATUS.PAID && received < net) next = [...payments, entry(net - received)];
  if (status === STATUS.PARTIAL && num(amountReceived) > 0) next = [...payments, entry(num(amountReceived))];

  // Une facture à 0 F marquée payée reste payée
  if (status === STATUS.PAID && net <= 0) return paymentFields(STATUS.PAID, next);
  return paymentFields(statusFromAmounts(sumEntries(next), net), next);
}

/** Numéro suivant : plus grand numéro du même type et de la même année, plus un. */
export function nextInvoiceNumber(type, year, documents) {
  const prefix = `${type === "PROFORMA" ? "PRO" : "FAC"}-${year}-`;
  const highest = documents.reduce((max, { number }) => {
    const text = String(number || "");
    const suffix = text.startsWith(prefix) ? text.slice(prefix.length) : "";
    return /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max;
  }, 0);
  return prefix + String(highest + 1).padStart(3, "0");
}

// ── Montant en toutes lettres ────────────────────────────────────────────────

const UNITS = ["", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
  "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const TENS = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];

function underHundred(n, plural) {
  if (n < 20) return UNITS[n];
  if (n >= 80) {
    if (n === 80) return plural ? "quatre-vingts" : "quatre-vingt";
    return `quatre-vingt-${UNITS[n - 80]}`;
  }
  if (n >= 60) {
    if (n === 61) return "soixante et un";
    if (n === 71) return "soixante et onze";
    return n === 60 ? "soixante" : `soixante-${UNITS[n - 60]}`;
  }
  const unit = n % 10;
  if (unit === 0) return TENS[n / 10];
  return unit === 1 ? `${TENS[Math.floor(n / 10)]} et un` : `${TENS[Math.floor(n / 10)]}-${UNITS[unit]}`;
}

// `plural` est faux devant "mille" : « deux cent mille », « quatre-vingt mille »
function underThousand(n, plural = true) {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts = [];
  if (hundreds === 1) parts.push("cent");
  else if (hundreds > 1) parts.push(`${UNITS[hundreds]} cent${rest === 0 && plural ? "s" : ""}`);
  if (rest > 0) parts.push(underHundred(rest, plural));
  return parts.join(" ");
}

function spell(n) {
  const parts = [];
  const billions = Math.floor(n / 1e9);
  const millions = Math.floor((n % 1e9) / 1e6);
  const thousands = Math.floor((n % 1e6) / 1e3);
  const rest = n % 1000;
  if (billions) parts.push(`${spell(billions)} milliard${billions > 1 ? "s" : ""}`);
  if (millions) parts.push(`${underThousand(millions)} million${millions > 1 ? "s" : ""}`);
  if (thousands) parts.push(thousands === 1 ? "mille" : `${underThousand(thousands, false)} mille`);
  if (rest) parts.push(underThousand(rest));
  return parts.join(" ");
}

export function numberToWords(value) {
  const n = Math.max(0, Math.round(num(value)));
  const words = n === 0 ? "zéro" : spell(n);
  const unit = n > 1 ? "Francs CFA" : "Franc CFA";
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} (${n.toLocaleString("fr-FR")}) ${unit}`;
}

// ── Échéance, retard et relance ──────────────────────────────────────────────

export const DEFAULT_DUE_DAYS = 30;

export function addDays(iso, days) {
  const date = new Date(iso || todayISO());
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().split("T")[0];
}

/** Jours de retard d'une facture non soldée ; 0 sans échéance ou avant celle-ci. */
export function daysLate(inv, today = todayISO()) {
  if (!inv?.dueDate || getRemainingAmount(inv) <= 0) return 0;
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(inv.dueDate)) / 86400000) || 0);
}

export const isOverdue = (inv, today) => daysLate(inv, today) > 0;

const longDate = (iso) => new Date(iso).toLocaleDateString("fr-FR");

/** Objet et texte de la relance envoyée au client pour le reste à payer. */
export const REMINDER_TONES = [["courtois", "Courtois"], ["ferme", "Ferme"], ["dernier", "Dernier rappel"]];

export function buildUnpaidReminder(inv, company = {}, today = todayISO(), tone = "courtois") {
  const late = daysLate(inv, today);
  const amount = `${getRemainingAmount(inv).toLocaleString("fr-FR")} F CFA`;
  const due = !inv.dueDate
    ? ""
    : late > 0 ? `, arrivée à échéance le ${longDate(inv.dueDate)},` : `, à régler avant le ${longDate(inv.dueDate)},`;
  const facts = `la facture N° ${inv.number} du ${longDate(inv.date)}${due} présente un reste à payer de ${amount}.`;
  const [opening, request] = {
    courtois: [`Sauf erreur de notre part, ${facts}`, "Merci de bien vouloir procéder au règlement. Si c'est déjà fait, veuillez ignorer ce message."],
    ferme: [`Malgré notre précédent envoi, ${facts}`, "Nous vous remercions de la régler sous 7 jours, ou de nous indiquer la date prévue du paiement."],
    dernier: [`Ceci est notre dernier rappel : ${facts}`, "Sans règlement ni réponse de votre part sous 72 heures, nous serons contraints d'engager les démarches de recouvrement."],
  }[tone];
  const message = [
    `Bonjour ${inv.clientName || "cher client"},`,
    opening,
    request,
    company.bankAccount && `Compte bancaire : ${company.bankAccount}`,
    ["Cordialement,", company.companyName, company.phone].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");
  return { subject: `Rappel de paiement - Facture ${inv.number}`, message };
}

// ── Signature ────────────────────────────────────────────────────────────────

export const DEFAULT_SIGNER_TITLE = "LE RESPONSABLE";

/** Texte au-dessus de la signature et nom affiché dessous (vide s'il est masqué). */
export function signatureLabels(company = {}) {
  return {
    title: String(company.signerTitle || "").trim() || DEFAULT_SIGNER_TITLE,
    name: company.showSignerName === false ? "" : String(company.signerName || "").trim(),
  };
}

// lib/paymentAlert.js — alerte envoyée à l'administrateur à chaque paiement (sans dépendance, testable)

export const ADMIN_ALERT_PHONE = process.env.ADMIN_ALERT_PHONE || "+228 98 58 77 28";
export const ADMIN_ALERT_EMAIL = process.env.ADMIN_ALERT_EMAIL || "admin@jblessconsulting.com";

const PLAN_LABELS = { "1month": "1 mois", "6months": "6 mois", "1year": "1 an" };

const date = (iso) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Africa/Lome" });

/**
 * Texte de l'alerte.
 * `alert` : { rejected, renewal, amount, planId, endDate, transactionId, client }
 */
export function buildPaymentAlert({ rejected, renewal, amount, planId, endDate, transactionId, client = {} }) {
  const title = rejected
    ? "Paiement reçu mais NON activé"
    : renewal
      ? "Réabonnement Billio"
      : "Nouveau paiement Billio";

  const text = [
    `Client : ${client.name || "Nom non renseigné"}`,
    client.email && `Email : ${client.email}`,
    client.phone && `Téléphone : ${client.phone}`,
    `Montant : ${Number(amount).toLocaleString("fr-FR").replace(/\s/g, " ")} F CFA`,
    `Formule : ${PLAN_LABELS[planId] || planId || "inconnue"}`,
    !rejected && endDate && `Abonnement actif jusqu'au ${date(endDate)}`,
    rejected && "Le montant ou la formule ne correspond pas aux tarifs : à vérifier dans l'espace admin.",
    `Transaction FedaPay : ${transactionId}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { title, text };
}

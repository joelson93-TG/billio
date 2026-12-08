// lib/subscription.js — règles de paiement d'abonnement (sans dépendance, testables)

// Durée de l'essai gratuit des nouveaux inscrits (firestore.rules refuse plus long)
export const TRIAL_DAYS = 14;

export const PLANS = {
  "1month": { months: 1, priceKey: "monthly", defaultPrice: 5000 },
  "6months": { months: 6, priceKey: "sixMonths", defaultPrice: 25000 },
  "1year": { months: 12, priceKey: "yearly", defaultPrice: 50000 },
};

/**
 * Vérifie qu'un paiement couvre le forfait demandé.
 * La durée vient uniquement du forfait, jamais des données envoyées par le navigateur.
 * Les prix par défaut sont ceux affichés par la page Paramètres.
 */
export function checkPayment(planId, amountPaid, pricing = {}) {
  if (!Object.hasOwn(PLANS, planId)) return { ok: false, reason: "forfait_inconnu" };

  const plan = PLANS[planId];
  const price = Number(pricing[plan.priceKey]) || plan.defaultPrice;
  if (!(Number(amountPaid) >= price)) return { ok: false, reason: "montant_insuffisant", price };

  return { ok: true, months: plan.months, price };
}

/** Ajoute la durée à la date de fin actuelle si elle est encore dans le futur. */
export function computeNewEndDate(currentEndDate, months, now = new Date()) {
  const current = currentEndDate ? new Date(currentEndDate) : now;
  const end = new Date(current > now ? current : now);
  end.setMonth(end.getMonth() + months);
  return end;
}

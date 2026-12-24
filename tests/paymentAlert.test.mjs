// Lancer avec : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPaymentAlert, ADMIN_ALERT_PHONE } from "../lib/paymentAlert.js";
import { parsePhones } from "../lib/phones.js";

const base = { amount: 25000, planId: "6months", endDate: "2027-06-24T10:00:00.000Z", transactionId: "123", client: { name: "Atelier", phone: "90000000" } };

test("Alerte paiement : nouveau paiement, réabonnement, paiement non activé", () => {
  const first = buildPaymentAlert(base);
  assert.equal(first.title, "Nouveau paiement Billio");
  assert.match(first.text, /Client : Atelier/);
  assert.match(first.text, /Montant : 25 000 F CFA/);
  assert.match(first.text, /Formule : 6 mois/);
  assert.match(first.text, /actif jusqu'au 24\/06\/2027/);
  assert.equal(buildPaymentAlert({ ...base, renewal: true }).title, "Réabonnement Billio");
  const rejected = buildPaymentAlert({ ...base, rejected: true });
  assert.match(rejected.title, /NON activé/);
  assert.doesNotMatch(rejected.text, /actif jusqu/);
});

test("Alerte paiement : le numéro de l'administrateur est reconnu", () => {
  assert.deepEqual(parsePhones(ADMIN_ALERT_PHONE), ["22898587728"]);
});

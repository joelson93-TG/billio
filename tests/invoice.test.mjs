// Lancer avec : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STATUS, normalizeStatus, isProforma, computeTotals, getNetAmount, getPaidAmount, getRemainingAmount,
  getPaymentEntries, canDelete, addPayment, resolvePayments, nextInvoiceNumber, numberToWords,
} from "../lib/invoice.js";
import { checkPayment, computeNewEndDate } from "../lib/subscription.js";

test("tous les anciens statuts sont reconnus", () => {
  for (const s of ["PAYÉ", "PAYEE", "payé", "REGLE", "PAID"]) assert.equal(normalizeStatus(s), STATUS.PAID, s);
  for (const s of ["PARTIEL", "PARTIELLE"]) assert.equal(normalizeStatus(s), STATUS.PARTIAL, s);
  for (const s of ["ANNULÉ", "ANNULEE"]) assert.equal(normalizeStatus(s), STATUS.CANCELLED, s);
  for (const s of ["EN_ATTENTE", "EN ATTENTE", "", undefined]) assert.equal(normalizeStatus(s), STATUS.PENDING);
});

test("les proformas sont reconnues quelle que soit la casse", () => {
  assert.ok(isProforma({ type: "PROFORMA" }));
  assert.ok(isProforma({ number: "PRO-2026-001" }));
  assert.ok(!isProforma({ type: "FACTURE", number: "PRO-X" }));
});

test("totaux avec main d'oeuvre, remise, TVA et RSPS", () => {
  const t = computeTotals({
    items: [{ quantity: "2", unitPrice: "50000" }, { quantity: 2.5, unitPrice: 333 }],
    mainOeuvre: "10000", remise: 833, applyTva: true, tvaRate: 18, applyRsps: true, rspsRate: 5,
  });
  assert.deepEqual(
    [t.totalAchat, t.totalHorsTaxe, t.tvaAmount, t.totalTtc, t.rspsAmount, t.netAPayer],
    [100833, 110000, 19800, 129800, 5500, 124300],
  );
  assert.equal(computeTotals({ items: [{ quantity: 1, unitPrice: 100 }], remise: 500 }).netAPayer, 0);
});

test("montant dû : le net prime sur le TTC, même à zéro", () => {
  assert.equal(getNetAmount({ netAPayer: 95, totalTtc: 118 }), 95);
  assert.equal(getNetAmount({ netAPayer: 0, totalTtc: 118 }), 0);
  assert.equal(getNetAmount({ totalTtc: 118 }), 118);
});

test("encaissé et reste dû", () => {
  const paidFromSheet = { status: "PAYEE", netAPayer: 1000, paymentDate: "2026-03-02", date: "2026-01-05" };
  assert.equal(getPaidAmount(paidFromSheet), 1000);
  assert.equal(getPaymentEntries(paidFromSheet)[0].date, "2026-03-02");

  const partial = { status: "PARTIEL", netAPayer: 1000, payments: [{ amount: 400, date: "2026-02-01" }] };
  assert.equal(getRemainingAmount(partial), 600);

  // Partielle puis marquée payée sur la fiche : tout est compté
  assert.equal(getPaidAmount({ ...partial, status: "PAYEE" }), 1000);

  assert.equal(getRemainingAmount({ type: "PROFORMA", netAPayer: 1000 }), 0);
  assert.equal(getRemainingAmount({ status: "ANNULÉ", netAPayer: 1000 }), 0);
});

test("une facture encaissée ne se supprime pas", () => {
  assert.ok(canDelete({ status: "EN_ATTENTE" }));
  assert.ok(!canDelete({ status: "PAYEE" }));
  assert.ok(!canDelete({ status: "PARTIEL" }));
  assert.ok(!canDelete({ status: "ANNULEE", payments: [{ amount: 10 }] }));
  assert.ok(canDelete({ type: "PROFORMA", status: "EN_ATTENTE" }));
});

test("ajout et modification d'encaissements", () => {
  const first = addPayment({ netAPayer: 1000, status: "EN_ATTENTE" }, { amount: 300, date: "2026-02-01", method: "Chèque" });
  assert.equal(first.status, STATUS.PARTIAL);
  const second = addPayment({ netAPayer: 1000, ...first }, { amount: 700, date: "2026-03-01", method: "Espèces" });
  assert.equal(second.status, STATUS.PAID);
  assert.equal(second.paymentDate, "2026-03-01");

  const solded = resolvePayments({ status: STATUS.PAID, payments: first.payments, net: 1000, date: "2026-04-01" });
  assert.equal(solded.payments[1].amount, 700);
  assert.equal(resolvePayments({ status: STATUS.PENDING, payments: first.payments, net: 1000 }).payments.length, 0);
  assert.equal(resolvePayments({ status: STATUS.PARTIAL, net: 1000, amountReceived: 200 }).status, STATUS.PARTIAL);
  assert.equal(resolvePayments({ status: STATUS.PARTIAL, net: 1000 }).status, STATUS.PENDING);
});

test("numéro suivant sans réutiliser un numéro existant", () => {
  const docs = [{ number: "FAC-2026-001" }, { number: "FAC-2026-007" }, { number: "PRO-2026-009" }, { number: "FAC-2025-050" }];
  assert.equal(nextInvoiceNumber("FACTURE", 2026, docs), "FAC-2026-008");
  assert.equal(nextInvoiceNumber("PROFORMA", 2026, docs), "PRO-2026-010");
  assert.equal(nextInvoiceNumber("FACTURE", 2027, docs), "FAC-2027-001");
});

test("montants en lettres", () => {
  const words = (n) => numberToWords(n).split(" (")[0];
  const cases = {
    0: "Zéro", 21: "Vingt et un", 61: "Soixante et un", 71: "Soixante et onze", 77: "Soixante-dix-sept",
    80: "Quatre-vingts", 81: "Quatre-vingt-un", 91: "Quatre-vingt-onze", 99: "Quatre-vingt-dix-neuf",
    200: "Deux cents", 201: "Deux cent un", 1000: "Mille", 80000: "Quatre-vingt mille", 200000: "Deux cent mille",
    200000000: "Deux cents millions", 1000000: "Un million", 2000000000: "Deux milliards",
  };
  for (const [n, expected] of Object.entries(cases)) assert.equal(words(Number(n)), expected, n);
  assert.ok(!numberToWords(1180.5).includes("undefined"));
});

test("paiement d'abonnement : montant et durée", () => {
  const pricing = { monthly: 5000, sixMonths: 25000, yearly: 45000 };
  assert.equal(checkPayment("1year", 100, pricing).ok, false);
  assert.equal(checkPayment("1year", 45000, pricing).months, 12);
  assert.equal(checkPayment("__proto__", 999999, pricing).ok, false);
  assert.equal(checkPayment("1month", NaN, pricing).ok, false);
  const now = new Date("2026-01-10T00:00:00Z");
  assert.equal(computeNewEndDate("2026-02-10T00:00:00Z", 1, now).toISOString().slice(0, 10), "2026-03-10");
});

// Lancer avec : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { jsPDF } from "jspdf";
import { addDays, daysLate, buildUnpaidReminder, STATUS } from "../lib/invoice.js";
import { buildReceiptPdf } from "../lib/receiptPdf.js";

const invoice = {
  number: "FAC-2026-007", date: "2026-05-01", dueDate: "2026-05-31", clientName: "Atelier Kossi",
  netAPayer: 100000, status: STATUS.PARTIAL,
  payments: [{ id: 1, amount: 40000, date: "2026-05-10", method: "Mobile Money" }],
};

test("Échéance : retard seulement après la date et s'il reste un montant dû", () => {
  assert.equal(addDays("2026-12-15", 30), "2027-01-14");
  assert.equal(daysLate(invoice, "2026-05-31"), 0);
  assert.equal(daysLate(invoice, "2026-06-05"), 5);
  assert.equal(daysLate({ ...invoice, dueDate: "" }, "2026-06-05"), 0);
  assert.equal(daysLate({ ...invoice, status: STATUS.PAID }, "2026-06-05"), 0);
});

test("Relance : reste à payer, échéance et compte bancaire", () => {
  const { subject, message } = buildUnpaidReminder(invoice, { companyName: "Billio SARL", bankAccount: "TG00 123" }, "2026-06-05");
  assert.match(subject, /FAC-2026-007/);
  assert.match(message.replace(/\s/g, " "), /60 000 F CFA/);
  assert.match(message, /arrivée à échéance/);
  assert.match(message, /TG00 123/);
  assert.doesNotMatch(buildUnpaidReminder({ ...invoice, dueDate: "" }).message, /échéance|avant le/);
});

test("Reçu : montant du versement, total versé et reste", () => {
  const written = [];
  function SpyPdf(...args) {
    const doc = new jsPDF(...args);
    const original = doc.text.bind(doc);
    doc.text = (content, ...rest) => { written.push([].concat(content).join(" ")); return original(content, ...rest); };
    return doc;
  }
  const { filename } = buildReceiptPdf(SpyPdf, { invoice, index: 0, company: { companyName: "Atelier" } });
  const text = written.join("\n");
  assert.equal(filename, "Recu_FAC-2026-007_1.pdf");
  assert.match(text, /REÇU DE PAIEMENT N° REC-FAC-2026-007-1/);
  assert.match(text, /40 000 F CFA/);
  assert.match(text, /60 000 F CFA/);
});

// Lancer avec : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { jsPDF } from "jspdf";
import { buildInvoicePdf, pdfText } from "../lib/invoicePdf.js";
import { computeTotals } from "../lib/invoice.js";

const build = (count) => {
  const items = Array.from({ length: count }, (_, i) => ({ description: `Ligne ${i + 1}`, quantity: 1, unitPrice: 1000 }));
  return buildInvoicePdf(jsPDF, { number: "FAC-2026-001", date: "2026-01-05", items, totals: computeTotals({ items }) });
};

test("PDF : une page pour une facture courte, plusieurs pour une longue", () => {
  assert.equal(build(3).getNumberOfPages(), 1);
  assert.ok(build(80).getNumberOfPages() > 1);
});

test("PDF : le compte bancaire s'affiche au pied de page, sans casser la mise en page", () => {
  const items = [{ description: "Service", quantity: 1, unitPrice: 1000 }];
  const written = [];
  // jsPDF définit text() sur l'instance : on l'enveloppe après création
  function SpyPdf(...args) {
    const doc = new jsPDF(...args);
    const original = doc.text.bind(doc);
    doc.text = (content, ...rest) => {
      written.push([].concat(content).join(" "));
      return original(content, ...rest);
    };
    return doc;
  }
  const make = (company) => {
    written.length = 0;
    const doc = buildInvoicePdf(SpyPdf, { number: "F1", date: "2026-01-05", items, totals: computeTotals({ items }), company });
    return { doc, text: written.join("\n") };
  };
  const withBank = make({ companyName: "Atelier", bankAccount: "Ecobank TG - TG012 01234 00112233445 66" });
  assert.equal(withBank.doc.getNumberOfPages(), 1);
  assert.match(withBank.text, /Compte bancaire : Ecobank TG - TG012 01234 00112233445 66/);
  assert.doesNotMatch(make({ companyName: "Atelier" }).text, /Compte bancaire/);
});

test("PDF : texte compatible avec les polices intégrées", () => {
  assert.equal(pdfText("1\u202F250\u00A0000"), "1 250 000");
  assert.equal(pdfText("M. Ɖɔgbe — Œuvre"), "M. Dogbe — Œuvre");
  assert.equal(pdfText("Merci 🙂, à bientôt"), "Merci, à bientôt");
});

test("PDF : titre et nom du signataire, coordonnées complètes au pied de page", () => {
  const written = [];
  function SpyPdf(...args) {
    const doc = new jsPDF(...args);
    const original = doc.text.bind(doc);
    doc.text = (content, ...rest) => { written.push([].concat(content).join(" ")); return original(content, ...rest); };
    return doc;
  }
  const items = [{ description: "Service", quantity: 1, unitPrice: 1000 }];
  const text = (company) => {
    written.length = 0;
    buildInvoicePdf(SpyPdf, { number: "F1", date: "2026-01-05", items, totals: computeTotals({ items }), company });
    return written.join("\n");
  };
  const company = {
    signerTitle: "LE DIRECTEUR", signerName: "Kossi Amegan",
    address: "Quartier Hedzranawoe, Boulevard Jean-Paul II, Lome, Togo", phone: "+228 90 00 00 00 / +228 99 00 00 00",
    email: "contact@atelier-kossi.tg", website: "www.atelier-kossi.tg",
  };
  const shown = text(company);
  assert.match(shown, /LE DIRECTEUR/);
  assert.match(shown, /Kossi Amegan/);
  assert.match(shown, /www\.atelier-kossi\.tg/);
  assert.doesNotMatch(text({ ...company, showSignerName: false }), /Kossi Amegan/);
  assert.match(text({}), /LE RESPONSABLE/);
});

// lib/receiptPdf.js — reçu d'un versement (format A5), avec l'historique jusqu'à ce versement.
import { getNetAmount, getPaymentEntries, numberToWords, signatureLabels } from "./invoice.js";
import { pdfText } from "./invoicePdf.js";

const money = (value) => pdfText(`${(Number(value) || 0).toLocaleString("fr-FR")} F CFA`);
const frDate = (value) => (value ? pdfText(new Date(value).toLocaleDateString("fr-FR")) : "-");

/** `index` : position du versement dans getPaymentEntries(invoice). */
export function buildReceiptPdf(JsPdf, { invoice, index, company = {} }) {
  const entries = getPaymentEntries(invoice);
  const payment = entries[index];
  const history = entries.slice(0, index + 1);
  const paid = history.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const net = getNetAmount(invoice);
  const number = `REC-${invoice.number}-${index + 1}`;

  const doc = new JsPdf({ unit: "mm", format: "a5", compress: true });
  const left = 12;
  const right = 136;
  let y = 16;
  const style = (size, weight = "normal") => {
    doc.setFont("helvetica", weight);
    doc.setFontSize(size);
  };
  const line = (text, size = 10, weight = "normal") => {
    style(size, weight);
    for (const part of doc.splitTextToSize(pdfText(text), right - left)) {
      if (y > 196) { doc.addPage(); y = 16; }
      doc.text(part, left, y);
      y += size * 0.5;
    }
  };
  const row = (label, value, weight = "normal") => {
    if (y > 196) { doc.addPage(); y = 16; }
    style(10, weight);
    doc.text(pdfText(label), left, y);
    doc.text(value, right, y, { align: "right" });
    y += 6;
  };
  const rule = () => { doc.setDrawColor(156, 163, 175); doc.line(left, y - 2, right, y - 2); y += 4; };

  line(company.companyName || "Société", 14, "bold");
  line([company.address, company.phone, company.email].filter(Boolean).join(" | "), 8);
  y += 3;
  rule();
  line(`REÇU DE PAIEMENT N° ${number}`, 13, "bold");
  y += 2;
  line(`Date du versement : ${frDate(payment.date)}`);
  line(`Reçu de : ${invoice.clientName || "Client"}`);
  line(`En règlement de : facture N° ${invoice.number} du ${frDate(invoice.date)}`);
  line(`Moyen de paiement : ${payment.method || "Espèces"}`);
  if (payment.note) line(`Note : ${payment.note}`);
  y += 3;
  row("MONTANT REÇU", money(payment.amount), "bold");
  line(numberToWords(payment.amount), 9, "italic");
  y += 3;
  rule();
  line("Historique des versements", 10, "bold");
  y += 1;
  history.forEach((p) => row(`${frDate(p.date)} - ${p.method || "Espèces"}`, money(p.amount)));
  rule();
  row("Montant de la facture", money(net));
  row("Total versé", money(paid));
  row("Reste à payer", money(Math.max(0, net - paid)), "bold");
  y += 8;
  if (y > 180) { doc.addPage(); y = 16; }
  style(10, "bold");
  const signer = signatureLabels(company);
  doc.text(pdfText(signer.title), right, y, { align: "right" });
  if (signer.name) doc.text(pdfText(signer.name), right, y + 22, { align: "right" });

  return { doc, filename: `Recu_${invoice.number}_${index + 1}.pdf` };
}

export async function downloadReceipt(data) {
  const { jsPDF } = await import("jspdf");
  const { doc, filename } = buildReceiptPdf(jsPDF, data);
  doc.save(filename);
}

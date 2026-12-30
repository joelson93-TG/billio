// lib/journalPdf.js — journal des encaissements en PDF (A4).
import { numberToWords, signatureLabels } from "./invoice.js";
import { pdfText } from "./invoicePdf.js";

const money = (value) => pdfText((Number(value) || 0).toLocaleString("fr-FR"));
const frDate = (value) => value.split("-").reverse().join("/");

export function buildJournalPdf(JsPdf, { journal, company = {} }) {
  const doc = new JsPdf({ unit: "mm", format: "a4", compress: true });
  const left = 12;
  const right = 198;
  const bottom = 280;
  const cols = [
    { title: "Date", x: left, w: 21 },
    { title: "N° facture", x: 33, w: 33 },
    { title: "Client", x: 66, w: 56 },
    { title: "Mode / référence", x: 122, w: 46 },
    { title: "Montant (F CFA)", x: 168, w: 30, align: "right" },
  ];
  let y = 16;

  const style = (size, weight = "normal", gray = 17) => {
    doc.setFont("helvetica", weight);
    doc.setFontSize(size);
    doc.setTextColor(gray, gray, gray);
  };
  const wrap = (text, width) => doc.splitTextToSize(pdfText(text), width);
  const rule = (at, gray = 200) => { doc.setDrawColor(gray, gray, gray); doc.line(left, at, right, at); };
  const tableHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(left, y, right - left, 7, "F");
    style(8, "bold");
    for (const c of cols) doc.text(c.title, c.align ? c.x + c.w - 1.5 : c.x + 1.5, y + 4.7, { align: c.align || "left" });
    y += 7;
  };
  const room = (height, header) => {
    if (y + height <= bottom) return;
    doc.addPage();
    y = 16;
    if (header) tableHeader();
  };

  // ── En-tête ──
  style(15, "bold");
  doc.text(wrap(company.companyName || "Société", 120)[0], left, y);
  style(8, "normal", 100);
  const contacts = [company.address, company.phone, company.email].filter(Boolean).join("  |  ");
  const legal = [company.nif && `NIF : ${company.nif}`, company.rccm && `RCCM : ${company.rccm}`].filter(Boolean).join("  |  ");
  for (const text of [contacts, legal].filter(Boolean)) {
    for (const part of wrap(text, right - left)) { y += 4; doc.text(part, left, y); }
  }
  y += 5;
  rule(y, 60);
  y += 8;
  style(13, "bold");
  doc.text("JOURNAL DES ENCAISSEMENTS", left, y);
  style(9, "normal", 70);
  doc.text(`Du ${frDate(journal.start)} au ${frDate(journal.end)}`, right, y, { align: "right" });
  y += 5;
  doc.text(`${journal.rows.length} encaissement${journal.rows.length > 1 ? "s" : ""}`, left, y);
  doc.text(`Édité le ${pdfText(new Date().toLocaleDateString("fr-FR"))}`, right, y, { align: "right" });
  y += 4;

  // ── Lignes ──
  tableHeader();
  if (!journal.rows.length) {
    style(9, "italic", 100);
    doc.text("Aucun encaissement sur cette période.", (left + right) / 2, y + 8, { align: "center" });
    y += 14;
  }
  for (const r of journal.rows) {
    style(8.5);
    const cells = [
      [frDate(r.date)],
      wrap(r.number, cols[1].w - 2),
      wrap(r.client, cols[2].w - 2).slice(0, 3),
      wrap([r.method, r.note].filter(Boolean).join(" - "), cols[3].w - 2).slice(0, 3),
      [money(r.amount)],
    ];
    const height = Math.max(...cells.map((c) => c.length)) * 3.8 + 3;
    room(height, true);
    style(8.5);
    cells.forEach((parts, i) => {
      const c = cols[i];
      parts.forEach((part, line) => doc.text(part, c.align ? c.x + c.w - 1.5 : c.x + 1.5, y + 4.5 + line * 3.8, { align: c.align || "left" }));
    });
    y += height;
    rule(y, 225);
  }

  // ── Totaux ──
  room(8, false);
  doc.setFillColor(226, 232, 240);
  doc.rect(left, y, right - left, 8, "F");
  style(10, "bold");
  doc.text("TOTAL ENCAISSÉ", left + 1.5, y + 5.4);
  doc.text(`${money(journal.total)} F CFA`, right - 1.5, y + 5.4, { align: "right" });
  y += 13;
  if (journal.total > 0) {
    style(8.5, "italic");
    const words = wrap(`Arrêté le présent journal à la somme de : ${numberToWords(journal.total)}.`, right - left);
    room(words.length * 4 + 4, false);
    words.forEach((part) => { doc.text(part, left, y); y += 4; });
    y += 4;
  }
  if (journal.byMethod.length) {
    room(8 + journal.byMethod.length * 5, false);
    style(9, "bold");
    doc.text("Répartition par mode de règlement", left, y);
    y += 5;
    for (const [method, amount] of journal.byMethod) {
      style(9);
      doc.text(pdfText(method), left, y);
      doc.text(`${money(amount)} F CFA`, 100, y, { align: "right" });
      y += 5;
    }
  }

  // ── Signature ──
  room(36, false);
  y += 8;
  const signer = signatureLabels(company);
  style(9, "bold");
  doc.text(pdfText(signer.title), right, y, { align: "right" });
  if (signer.name) doc.text(pdfText(signer.name), right, y + 24, { align: "right" });

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    style(7.5, "normal", 120);
    doc.text(`Page ${page} / ${pages}`, right, 290, { align: "right" });
  }
  return doc;
}

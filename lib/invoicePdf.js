// lib/invoicePdf.js — génération du PDF A4 d'une facture ou d'une proforma.
// Le document est dessiné directement avec jsPDF : texte net, fichier léger,
// même résultat sur téléphone et sur ordinateur.
import { lineAmount, numberToWords, signatureLabels } from "./invoice.js";

const PAGE = { width: 210, height: 297, margin: 12 };
const WIDTH = PAGE.width - 2 * PAGE.margin;
const RIGHT = PAGE.width - PAGE.margin;
const PT_TO_MM = 0.3528;

const GRAY = { text: [17, 24, 39], soft: [75, 85, 99], line: [156, 163, 175], head: [229, 231, 235], light: [249, 250, 251], box: [243, 244, 246] };
const RED = [220, 38, 38];

// Les polices intégrées au PDF ne connaissent que l'alphabet latin courant
const FALLBACK = { "ɖ": "d", "Ɖ": "D", "ɛ": "e", "Ɛ": "E", "ɔ": "o", "Ɔ": "O", "ŋ": "n", "Ŋ": "N", "ʋ": "v", "Ʋ": "V", "ɣ": "g", "Ɣ": "G" };

export function pdfText(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/[   ]/g, " ")
    .replace(/[ɖƉɛƐɔƆŋŊʋƲɣƔ]/g, (c) => FALLBACK[c])
    .replace(/ ?[^\n\x20-\x7E¡-ÿŒœŸƒ€‘’“”–—…•]+/g, "")
    .trim();
}

const money = (value) => pdfText((Number(value) || 0).toLocaleString("fr-FR"));
const frDate = (value) => (value ? pdfText(new Date(value).toLocaleDateString("fr-FR")) : "");

const hexToRgb = (hex) => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  const n = parseInt(match ? match[1] : "2563eb", 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Dessine le document et renvoie l'objet jsPDF. */
export function buildInvoicePdf(JsPdf, data) {
  const {
    isProforma, number, date, dueDate, title, notes, client = {}, items = [], totals,
    applyTva, tvaRate, applyRsps, rspsRate, paymentText, printOption, company = {}, images = {},
  } = data;

  const doc = new JsPdf({ unit: "mm", format: "a4", compress: true });
  const brand = hexToRgb(company.primaryColor);
  const companyName = pdfText(company.companyName);

  const style = (size, weight = "normal", color = GRAY.text) => {
    doc.setFont("helvetica", weight);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const lineHeight = (size) => size * PT_TO_MM * 1.3;
  const wrap = (text, width) => doc.splitTextToSize(pdfText(text), width);
  const write = (lines, x, y, size, options) => {
    [].concat(lines).forEach((line, i) => doc.text(line, x, y + i * lineHeight(size), options));
    return y + [].concat(lines).length * lineHeight(size);
  };
  // Place une image dans un cadre en gardant ses proportions
  const image = (img, alias, x, y, boxWidth, boxHeight) => {
    const ratio = Math.min(boxWidth / img.width, boxHeight / img.height);
    const w = img.width * ratio;
    const h = img.height * ratio;
    doc.addImage(img.data, "PNG", x + (boxWidth - w) / 2, y + (boxHeight - h) / 2, w, h, alias, "FAST");
  };

  const watermark = () => {
    if (!images.watermark) return;
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.08 }));
    image(images.watermark, "watermark", 52, 90, 106, 106);
    doc.restoreGraphicsState();
  };

  // ── Pied de page : mesuré d'abord pour rester entier au bas de la feuille ──
  // Chaque coordonnée reste entière : on passe à la ligne entre deux, jamais au milieu
  style(7);
  const contacts = [];
  for (const part of [company.address, company.phone && `Tel : ${company.phone}`, company.email, company.website].map(pdfText).filter(Boolean)) {
    const joined = contacts.length ? `${contacts.at(-1)}  •  ${part}` : part;
    if (contacts.length && doc.getTextWidth(joined) <= WIDTH) contacts[contacts.length - 1] = joined;
    else contacts.push(...wrap(part, WIDTH));
  }
  const footer = [
    ...contacts.slice(0, 4).map((text) => ({ text, weight: "normal" })),
    ...(company.bankAccount ? wrap(`Compte bancaire : ${company.bankAccount}`, WIDTH).slice(0, 2).map((text) => ({ text, weight: "bold" })) : []),
    { text: pdfText(`NIF : ${company.nif || "---"} | RCCM : ${company.rccm || "---"} | N° CNSS : ${company.cnss || "---"}`), weight: "normal" },
  ].filter((line) => line.text);
  const footerTop = PAGE.height - 8 - 7.5 - (footer.length - 1) * lineHeight(7);
  const BOTTOM = footerTop - 4; // limite du contenu

  let y = 8;
  const newPage = () => {
    doc.addPage();
    watermark();
    y = PAGE.margin;
  };
  const ensure = (height) => {
    if (y + height > BOTTOM) newPage();
  };

  watermark();

  // ── En-tête ──────────────────────────────────────────────────────────────
  if (printOption === "2") {
    let textX = PAGE.margin;
    if (images.logo) {
      image(images.logo, "logo", PAGE.margin, y, 34, 21);
      textX += 37;
    }
    style(10, "bold");
    let left = write(wrap((company.companyName || "SOCIÉTÉ").toUpperCase(), 118 - textX), textX, y + 6, 10);
    style(7.5, "normal", GRAY.soft);
    if (company.address) left = write(wrap(company.address, 118 - textX), textX, left, 7.5);
    left = write(wrap([company.phone, company.email].filter(Boolean).join(" | "), 118 - textX), textX, left, 7.5);

    style(7.5, "bold");
    let right = write(wrap(`NIF : ${company.nif || "---"} | RCCM : ${company.rccm || "---"}`, 68), 130, y + 5, 7.5);
    if (company.services) {
      style(7, "italic", GRAY.soft);
      right = write(wrap(company.services, 68), 130, right + 0.5, 7);
    }
    y = Math.max(y + 22, left, right) + 1;
    doc.setDrawColor(...brand);
    doc.setLineWidth(0.6);
    doc.line(PAGE.margin, y, RIGHT, y);
  } else {
    const half = (WIDTH - 4) / 2;
    const height = images.logo ? 52 : 30;
    if (images.logo) {
      image(images.logo, "logo", PAGE.margin, y, half, height);
    } else {
      style(17, "bold");
      const name = wrap(company.companyName || "", half);
      write(name, PAGE.margin + half / 2, y + height / 2 - ((name.length - 1) * lineHeight(17)) / 2 + 2, 17, { align: "center" });
    }
    const x = PAGE.margin + half + 4;
    style(8);
    const services = wrap(company.services, half - 6).slice(0, 12);
    const blockHeight = 5 + services.length * lineHeight(8);
    const top = y + Math.max(0, (height - blockHeight) / 2);
    doc.setFillColor(...brand);
    doc.rect(x, top, 1, blockHeight, "F");
    style(8, "bold", brand);
    doc.text("NOS SERVICES", x + 4, top + 3);
    style(8, "normal", GRAY.soft);
    write(services, x + 4, top + 7.5, 8);
    y += Math.max(height, blockHeight) + 2;
    doc.setDrawColor(31, 41, 55);
    doc.setLineWidth(0.3);
    doc.line(PAGE.margin, y, RIGHT, y);
  }
  y += 2.5;

  // ── Bandeau numéro et date ───────────────────────────────────────────────
  const year = new Date(date || Date.now()).getFullYear();
  const label = `${isProforma ? "PROFORMA" : "FACTURE"} N° ${number} / ${company.companyName || "Société"} / ${year}`;
  style(9, "bold", [255, 255, 255]);
  const labelLines = wrap(label, 125);
  const bandWidth = Math.max(...labelLines.map((l) => doc.getTextWidth(l))) + 6;
  const bandHeight = labelLines.length * lineHeight(9) + 2.6;
  doc.setFillColor(...brand);
  doc.roundedRect(PAGE.margin, y, bandWidth, bandHeight, 1, 1, "F");
  write(labelLines, PAGE.margin + 3, y + 4.2, 9);
  style(9, "italic");
  doc.text(pdfText(`${company.city ? `${company.city}, le ` : "Fait le "}${frDate(date)}`), RIGHT, y + 4.2, { align: "right" });
  y += bandHeight + 2;

  // ── Bloc client ──────────────────────────────────────────────────────────
  const boxWidth = 80;
  const boxX = RIGHT - boxWidth;
  style(8.5, "bold");
  const nameLines = wrap(`DOIT : ${client.name || "Client"}`, boxWidth - 5);
  style(8, "normal", GRAY.soft);
  const details = [`NIF : ${client.nif || "N/A"}`, `Adresse : ${client.address || "N/A"}`, `Tel : ${client.phone || "---"}`]
    .flatMap((line) => wrap(line, boxWidth - 5));
  const boxHeight = nameLines.length * lineHeight(8.5) + details.length * lineHeight(8) + 3;
  doc.setFillColor(...GRAY.box);
  doc.setDrawColor(...GRAY.line);
  doc.setLineWidth(0.2);
  doc.roundedRect(boxX, y, boxWidth, boxHeight, 1.5, 1.5, "FD");
  style(8.5, "bold");
  const afterName = write(nameLines, boxX + 2.5, y + 4, 8.5);
  style(8, "normal", GRAY.soft);
  write(details, boxX + 2.5, afterName, 8);
  y += boxHeight + 2.5;

  if (!isProforma && dueDate) {
    style(9, "bold");
    doc.text(pdfText(`Échéance : ${frDate(dueDate)}`), PAGE.margin, y - boxHeight + 1.5);
  }

  // ── Objet ────────────────────────────────────────────────────────────────
  if (pdfText(title)) {
    style(8.5, "bold", brand);
    const lines = wrap(title.toUpperCase(), WIDTH - 6);
    const height = lines.length * lineHeight(8.5) + 2.4;
    doc.setFillColor(...brand.map((c) => Math.round(c + (255 - c) * 0.93)));
    doc.rect(PAGE.margin, y, WIDTH, height, "F");
    doc.setFillColor(...brand);
    doc.rect(PAGE.margin, y, 0.8, height, "F");
    write(lines, PAGE.margin + 3, y + 4, 8.5);
    y += height + 2;
  }

  // ── Tableau ──────────────────────────────────────────────────────────────
  const cols = [WIDTH - 14 - 28 - 32, 14, 28, 32];
  const colX = cols.map((_, i) => PAGE.margin + cols.slice(0, i).reduce((a, b) => a + b, 0));
  const SIZE = 8;

  const cell = (x, width, height, fill) => {
    doc.setDrawColor(...GRAY.line);
    doc.setLineWidth(0.15);
    if (fill) {
      doc.setFillColor(...fill);
      doc.rect(x, y, width, height, "FD");
    } else {
      doc.rect(x, y, width, height, "S");
    }
  };

  const tableHeader = () => {
    const height = 6;
    cols.forEach((width, i) => cell(colX[i], width, height, GRAY.head));
    style(SIZE, "bold");
    doc.text("Descriptions", colX[0] + 1.5, y + 4);
    doc.text("Qté", colX[1] + cols[1] / 2, y + 4, { align: "center" });
    doc.text("Pu", colX[2] + cols[2] - 1.5, y + 4, { align: "right" });
    doc.text("Montant", colX[3] + cols[3] - 1.5, y + 4, { align: "right" });
    y += height;
  };

  ensure(18);
  tableHeader();

  for (const item of items) {
    style(SIZE);
    let lines = wrap(item.description || "-", cols[0] - 3);
    let first = true;
    // Une désignation très longue est répartie sur plusieurs pages
    while (lines.length) {
      let room = Math.floor((BOTTOM - y - 2.4) / lineHeight(SIZE));
      if (room < Math.min(lines.length, 3)) {
        newPage();
        tableHeader();
        room = Math.floor((BOTTOM - y - 2.4) / lineHeight(SIZE));
      }
      const part = lines.slice(0, room);
      const height = part.length * lineHeight(SIZE) + 2.4;
      cols.forEach((width, i) => cell(colX[i], width, height));
      style(SIZE);
      write(part, colX[0] + 1.5, y + 3.8, SIZE);
      if (first) {
        doc.text(pdfText(item.quantity).replace(".", ","), colX[1] + cols[1] / 2, y + 3.8, { align: "center" });
        doc.text(money(item.unitPrice), colX[2] + cols[2] - 1.5, y + 3.8, { align: "right" });
        style(SIZE, "bold");
        doc.text(money(lineAmount(item)), colX[3] + cols[3] - 1.5, y + 3.8, { align: "right" });
      }
      y += height;
      lines = lines.slice(part.length);
      first = false;
    }
  }

  const summary = [
    ["TOTAL GENERAL", money(totals.totalAchat), GRAY.light],
    totals.mainOeuvre > 0 && ["MAIN D'OEUVRE", money(totals.mainOeuvre), GRAY.light],
    totals.remise > 0 && ["REMISE", `- ${money(totals.remise)}`, GRAY.light, RED],
    ["TOTAL HORS TAXE", money(totals.totalHorsTaxe), GRAY.box],
    applyTva && [`TVA (${tvaRate}%)`, money(totals.tvaAmount), GRAY.light],
    ["MONTANT TTC", money(totals.totalTtc), GRAY.head],
    applyRsps && [`RSPS (${rspsRate}%)`, `- ${money(totals.rspsAmount)}`, GRAY.light, RED],
    applyRsps && ["NET À PAYER", money(totals.netAPayer), [209, 213, 219]],
  ].filter(Boolean);

  const rowHeight = 5.6;
  ensure(summary.length * rowHeight + 8);
  for (const [name, value, fill, color] of summary) {
    cell(PAGE.margin, WIDTH - cols[3], rowHeight, fill);
    cell(colX[3], cols[3], rowHeight, fill);
    style(SIZE, "bold", color || GRAY.text);
    doc.text(name, colX[3] - 1.5, y + 3.8, { align: "right" });
    doc.text(value, RIGHT - 1.5, y + 3.8, { align: "right" });
    y += rowHeight;
  }

  // ── Montant en lettres, remarques, mention proforma ──────────────────────
  style(8.5, "bolditalic");
  const words = wrap(`Arrêté à la somme de : ${numberToWords(totals.netAPayer)}`, WIDTH);
  ensure(words.length * lineHeight(8.5) + 3);
  y = write(words, PAGE.margin, y + 4.5, 8.5) - 2;

  if (pdfText(notes)) {
    style(7.5, "normal", GRAY.soft);
    const lines = wrap(notes, WIDTH - 6);
    const height = lines.length * lineHeight(7.5) + 7;
    ensure(height + 3);
    y += 2;
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(...GRAY.line);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([1, 1], 0);
    doc.roundedRect(PAGE.margin, y, WIDTH, height, 1.5, 1.5, "FD");
    doc.setLineDashPattern([], 0);
    style(7.5, "bold", GRAY.soft);
    doc.text("REMARQUES / CONDITIONS", PAGE.margin + 3, y + 4);
    style(7.5, "normal", GRAY.soft);
    write(lines, PAGE.margin + 3, y + 7.8, 7.5);
    y += height;
  }

  if (isProforma) {
    ensure(9);
    style(7.5, "italic", GRAY.soft);
    doc.text("* Facture proforma établie à titre indicatif : elle ne constitue pas une demande de paiement.", PAGE.width / 2, y + 6, { align: "center" });
    y += 8;
  }

  // ── Signature ────────────────────────────────────────────────────────────
  const signer = signatureLabels(company);
  const signerTitle = pdfText(signer.title);
  const signerName = pdfText(signer.name);
  ensure(signerName ? 38 : 34);
  y += 6;
  const signX = RIGHT - 42;
  style(9, "bold");
  doc.text(signerTitle, signX + 21, y + 3, { align: "center" });
  doc.setDrawColor(...GRAY.text);
  doc.setLineWidth(0.2);
  const signWidth = doc.getTextWidth(signerTitle);
  doc.line(signX + 21 - signWidth / 2, y + 4, signX + 21 + signWidth / 2, y + 4);
  if (images.stamp) {
    image(images.stamp, "stamp", signX, y + 6, 42, 21);
  }
  if (signerName) {
    style(9, "bold");
    doc.text(signerName, signX + 21, y + 31, { align: "center" });
  }
  if (paymentText) {
    style(8, "bold", [21, 128, 61]);
    const text = pdfText(paymentText);
    doc.setDrawColor(34, 197, 94);
    doc.roundedRect(PAGE.margin, y + 19, doc.getTextWidth(text) + 5, 6, 1, 1, "S");
    doc.text(text, PAGE.margin + 2.5, y + 23);
  }

  // ── Pied de page (sur chaque page) ───────────────────────────────────────
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...brand);
    doc.setLineWidth(0.6);
    doc.line(PAGE.margin, footerTop, RIGHT, footerTop);
    style(8, "bold");
    if (companyName) doc.text(companyName, PAGE.width / 2, footerTop + 4, { align: "center" });
    footer.forEach((line, i) => {
      style(7, line.weight, GRAY.soft);
      doc.text(line.text, PAGE.width / 2, footerTop + 7.5 + i * lineHeight(7), { align: "center" });
    });
    style(7, "normal", GRAY.soft);
    if (pages > 1) doc.text(`Page ${page} / ${pages}`, RIGHT, PAGE.height - 4, { align: "right" });
  }

  return doc;
}

// ── Navigateur ───────────────────────────────────────────────────────────────

// Convertit une image (logo, cachet) en PNG ; `null` si elle est illisible
function loadImage(src, { grayscale = false } = {}) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const scale = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (grayscale) context.filter = "grayscale(100%)";
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ data: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function createInvoicePdf(data) {
  const { logoUrl, stampSignatureUrl } = data.company || {};
  const [{ jsPDF }, logo, watermark, stamp] = await Promise.all([
    import("jspdf"),
    loadImage(logoUrl),
    loadImage(logoUrl, { grayscale: true }),
    loadImage(stampSignatureUrl),
  ]);
  return buildInvoicePdf(jsPDF, { ...data, images: { logo, watermark, stamp } });
}

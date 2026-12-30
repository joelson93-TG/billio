// lib/journal.js — journal des encaissements : lignes, totaux, périodes, export tableur.

const iso = (date) => date.toISOString().slice(0, 10);

/** Périodes proposées, à partir d'un jour "AAAA-MM-JJ". */
export function periodPresets(today) {
  const [y, m] = today.split("-").map(Number);
  const day = (year, month, d) => iso(new Date(Date.UTC(year, month - 1, d)));
  return [
    { label: "Aujourd'hui", start: today, end: today },
    { label: "Ce mois", start: day(y, m, 1), end: day(y, m + 1, 0) },
    { label: "Mois dernier", start: day(y, m - 1, 1), end: day(y, m, 0) },
    { label: "Cette année", start: day(y, 1, 1), end: day(y, 12, 31) },
  ];
}

/** `payments` : encaissements avec leur facture ({ date, amount, method, note, invoice }). */
export function buildJournal(payments, start, end) {
  const rows = payments
    .map((p) => ({
      date: String(p.date || "").slice(0, 10),
      number: p.invoice?.number || "-",
      client: p.invoice?.clientName || "-",
      method: p.method || "Espèces",
      note: p.note || "",
      amount: Number(p.amount) || 0,
    }))
    .filter((r) => r.date >= start && r.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number));

  const byMethod = {};
  for (const r of rows) byMethod[r.method] = (byMethod[r.method] || 0) + r.amount;

  return {
    start,
    end,
    rows,
    total: rows.reduce((sum, r) => sum + r.amount, 0),
    byMethod: Object.entries(byMethod).sort((a, b) => b[1] - a[1]),
  };
}

const frDate = (value) => value.split("-").reverse().join("/");

// Un texte commençant par = + - @ serait exécuté comme formule par un tableur
const cell = (value) => {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Fichier CSV qu'Excel ouvre directement (séparateur « ; », accents conservés). */
export function journalCsv(journal) {
  const lines = [
    ["Date", "N° facture", "Client", "Mode de règlement", "Référence / note", "Montant (F CFA)"],
    ...journal.rows.map((r) => [frDate(r.date), r.number, r.client, r.method, r.note, r.amount]),
    ["", "", "", "", "TOTAL", journal.total],
  ];
  return "\uFEFF" + lines.map((line) => line.map(cell).join(";")).join("\r\n");
}

// lib/invoiceData.js — données du PDF à partir d'une facture enregistrée.
import { computeTotals, getStatus, STATUS, DEFAULT_TVA_RATE, DEFAULT_RSPS_RATE } from "./invoice.js";

export function invoicePdfData(invoice, company = {}, client) {
  const applyTva = invoice.hasTva ?? false;
  const applyRsps = invoice.applyRsps ?? invoice.hasRsps ?? false;
  const tvaRate = invoice.tvaRate ?? DEFAULT_TVA_RATE;
  const rspsRate = invoice.rspsRate ?? DEFAULT_RSPS_RATE;
  const items = invoice.items || [];
  return {
    isProforma: invoice.type === "PROFORMA",
    number: invoice.number, date: invoice.date, dueDate: invoice.dueDate, title: invoice.title, notes: invoice.notes,
    client: {
      name: invoice.clientName,
      nif: invoice.clientNif || invoice.taxId || client?.taxId || client?.nif,
      address: invoice.clientAddress || client?.address,
      phone: invoice.clientPhone || client?.phone,
    },
    items,
    totals: computeTotals({ items, mainOeuvre: invoice.mainOeuvre || 0, remise: invoice.remise || 0, applyTva, tvaRate, applyRsps, rspsRate }),
    applyTva, tvaRate, applyRsps, rspsRate,
    paymentText: getStatus(invoice) === STATUS.PAID ? `Réglé par ${invoice.paymentMethod || "Espèces"}` : "",
    printOption: invoice.printOption || company.printOption || "1",
    company,
  };
}

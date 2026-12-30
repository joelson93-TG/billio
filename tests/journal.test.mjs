import test from "node:test";
import assert from "node:assert/strict";
import { jsPDF } from "jspdf";
import { buildJournal, journalCsv, periodPresets } from "../lib/journal.js";
import { buildJournalPdf } from "../lib/journalPdf.js";
import { buildUnpaidReminder } from "../lib/invoice.js";
import { checkReminderRequest, senderName } from "../lib/reminderRequest.js";

const pay = (date, amount, method, client = "Ama") => ({ date, amount, method, note: "", invoice: { number: "F1", clientName: client } });
const payments = [pay("2026-12-31", 2000, "Virement"), pay("2026-12-01", 5000, "Espèces", "=HYPERLINK(1);x"), pay("2026-11-30", 900, "Espèces")];

test("journal : période incluse, triée, totaux par mode", () => {
  const j = buildJournal(payments, "2026-12-01", "2026-12-31");
  assert.equal(j.total, 7000);
  assert.deepEqual(j.rows.map((r) => r.date), ["2026-12-01", "2026-12-31"]);
  assert.deepEqual(j.byMethod, [["Espèces", 5000], ["Virement", 2000]]);
});

test("journal : périodes proposées, y compris au passage d'année", () => {
  const [, month, previous] = periodPresets("2027-01-15");
  assert.deepEqual([month.start, month.end], ["2027-01-01", "2027-01-31"]);
  assert.deepEqual([previous.start, previous.end], ["2026-12-01", "2026-12-31"]);
});

test("journal : CSV sans formule exécutable, PDF sur plusieurs pages", () => {
  const csv = journalCsv(buildJournal(payments, "2026-12-01", "2026-12-31"));
  assert.ok(csv.includes(`"'=HYPERLINK(1);x"`));
  assert.ok(csv.endsWith("TOTAL;7000"));
  const many = Array.from({ length: 80 }, () => pay("2026-12-10", 100, "Espèces"));
  const doc = buildJournalPdf(jsPDF, { journal: buildJournal(many, "2026-12-01", "2026-12-31") });
  assert.ok(doc.getNumberOfPages() > 1);
});

test("relance : trois tons, et demande d'envoi contrôlée", () => {
  const inv = { number: "F1", date: "2026-11-01", clientName: "Ama", netAPayer: 1000 };
  assert.match(buildUnpaidReminder(inv, {}, "2026-12-30", "dernier").message, /dernier rappel/);
  assert.match(buildUnpaidReminder(inv, {}, "2026-12-30").message, /Sauf erreur/);
  const ok = { invoiceId: "abc123", to: "a@b.tg", message: "Bonjour" };
  assert.equal(checkReminderRequest(ok).error, undefined);
  assert.ok(checkReminderRequest({ ...ok, to: "a@b.tg,c@d.tg" }).error);
  assert.ok(checkReminderRequest({ ...ok, pdf: "bWFsd2FyZQ==" }).error);
  assert.ok(checkReminderRequest({ ...ok, invoiceId: "../x" }).error);
  assert.equal(senderName('Kossi "SARL" <x@y>\r\n'), "Kossi SARL x y");
});

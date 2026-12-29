// Lancer avec : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { reminderStage, planReminder, planFirstInvoiceNudge } from "../lib/reminders.js";
import { parsePhones } from "../lib/phones.js";

const now = new Date("2026-12-08T08:00:00Z");
const inDays = (d) => new Date(now.getTime() + d * 86400000).toISOString();
const user = (d, extra) => ({ email: "client@example.test", whatsappNumber: "+22890000001", trialEndDate: inDays(d), ...extra });

test("étapes de relance", () => {
  const cases = { 30: null, 8: null, 7: "J-7", 4: "J-7", 3: "J-3", 2: "J-3", 1: "J-1", 0: "J0", "-2": "J0", "-3": "J+3", "-7": "J+7", "-13": "J+7", "-14": null, "-200": null };
  for (const [days, stage] of Object.entries(cases)) assert.equal(reminderStage(Number(days)), stage, days);
});

test("un ou plusieurs numéros dans le même champ", () => {
  const both = ["22890000001", "22891000002"];
  for (const raw of [
    "+228 90000001/91000002", "+22890000001/91000002", "90 00 00 01 / 91 00 00 02",
    "90000001, 91000002", "90-00-00-01 - 91-00-00-02", "90000001 ou 91000002",
    "90000001 91000002", "+228 90 00 00 01 91 00 00 02", "+228 90000001 +228 91000002",
  ]) assert.deepEqual(parsePhones(raw), both, raw);
  assert.deepEqual(parsePhones("0022890000001"), ["22890000001"]);
  assert.deepEqual(parsePhones("+33 6 12 34 56 78"), ["33612345678"]);
  assert.deepEqual(parsePhones("90000001 / 90 00 00 01"), ["22890000001"]);
  assert.deepEqual(parsePhones("123"), []);
  assert.deepEqual(parsePhones(undefined), []);
  assert.equal(planReminder(user(3, { whatsappNumber: "90000001/91000002" }), {}, now).phone, both.join(" / "));
});

test("les deux canaux sont prévus quand ils sont renseignés", () => {
  const plan = planReminder(user(3), { companyName: "Atelier" }, now);
  assert.deepEqual([plan.stage, plan.phone, plan.email, plan.kind], ["J-3", "22890000001", "client@example.test", "trial"]);
  assert.equal(planReminder(user(3, { subscriptionStatus: "active" }), {}, now).kind, "subscription");
});

test("personne n'est relancé à tort", () => {
  assert.equal(planReminder(user(3, { forceDisabled: true }), {}, now), null);
  assert.equal(planReminder(user(3, { email: "admin@jblessconsulting.com" }), {}, now), null);
  assert.equal(planReminder(user(3, { lastReminderSentAt: inDays(-0.2) }), {}, now), null);
  assert.ok(planReminder(user(3, { lastReminderSentAt: inDays(-1) }), {}, now));
  assert.equal(planReminder({ email: "client@example.test" }, {}, now), null);
  assert.equal(planReminder(user(-60), {}, now), null);
});

test("message première facture : seulement les nouveaux inscrits en essai", () => {
  const signedUp = (daysAgo, extra) => user(10, { createdAt: inDays(-daysAgo), subscriptionStatus: "trial", ...extra });
  assert.equal(planFirstInvoiceNudge(signedUp(2), now).channel, "whatsapp");
  assert.equal(planFirstInvoiceNudge(signedUp(2, { whatsappNumber: "" }), now).channel, "email");
  for (const account of [signedUp(0.5), signedUp(6), signedUp(90), signedUp(2, { subscriptionStatus: "active" }), signedUp(2, { forceDisabled: true }), user(10)]) {
    assert.equal(planFirstInvoiceNudge(account, now), null);
  }
});

test("WhatsApp désactivé : les rappels et l'accompagnement passent par email", () => {
  const off = { whatsapp: false };
  const at = new Date("2026-06-10T08:00:00Z");
  const account = { email: "client@example.com", whatsappNumber: "90000001", subscriptionStatus: "trial" };
  const reminder = planReminder({ ...account, trialEndDate: "2026-06-13T08:00:00Z" }, {}, at, off);
  assert.equal(reminder.phone, "");
  assert.equal(reminder.email, "client@example.com");
  const nudge = planFirstInvoiceNudge({ ...account, createdAt: "2026-06-08T08:00:00Z" }, at, off);
  assert.equal(nudge.channel, "email");
});

import test from "node:test";
import assert from "node:assert/strict";
import { MODELS, buildContents, cleanReply, generateReply } from "../lib/assistant.js";

const answer = (text, finishReason = "STOP") => ({
  ok: true, status: 200, json: async () => ({ candidates: [{ finishReason, content: { parts: [{ text }] } }] }),
});
const failure = (status) => ({ ok: false, status, json: async () => ({ error: { message: "high demand" } }) });

const run = (responses) => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return { calls, result: generateReply({ apiKey: "x", systemPrompt: "p", contents: [], fetchImpl }) };
};

test("bascule sur le modèle suivant : surcharge, délai dépassé, réponse coupée", async () => {
  const { calls, result } = run([failure(503), new Error("timeout"), answer("Bonjour !")]);
  assert.deepEqual(await result, { text: "Bonjour !", model: MODELS[2] });
  assert.equal(calls.length, 3);
  assert.equal((await run([answer("Comment puis-je vous aider aujourd", "MAX_TOKENS"), answer("Oui.")]).result).text, "Oui.");
});

test("aucun modèle disponible : erreur, jamais de texte d'erreur en guise de réponse", async () => {
  await assert.rejects(run([failure(404), failure(429), failure(503)]).result, /Aucun modèle/);
});

test("conversation envoyée au modèle", () => {
  const contents = buildContents([
    { text: "Bienvenue", isAdmin: true },
    { text: "Salut" },
    { text: "Bonjour !", isAI: true },
    { text: "Je transmets votre question à un conseiller", isAI: true },
    { text: "Et la TVA ?" },
  ], "Et la TVA ?");
  assert.deepEqual(contents.map((c) => [c.role, c.parts.map((p) => p.text).join("+")]), [
    ["user", "Salut"], ["model", "Bonjour !"], ["user", "Et la TVA ?"],
  ]);
  assert.deepEqual(buildContents(undefined, " Allô "), [{ role: "user", parts: [{ text: "Allô" }] }]);
});

test("mise en forme retirée", () => {
  assert.equal(cleanReply("## Étapes\n\n\n* Cliquez sur **Nouvelle facture**\n- Validez"), "Étapes\n\n• Cliquez sur Nouvelle facture\n• Validez");
});

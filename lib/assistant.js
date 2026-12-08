// lib/assistant.js — appel à Gemini pour le chat d'aide (testable sans réseau).

// Essayés dans l'ordre : au moindre problème (modèle retiré, surcharge, quota,
// lenteur, réponse coupée) on passe au suivant.
export const MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-3.1-flash-lite"];

const ATTEMPT_TIMEOUT_MS = 12_000;
const TOTAL_BUDGET_MS = 28_000;

// Anciennes notices et erreurs enregistrées dans le chat : à ne pas renvoyer au modèle
const NOISE = /^Je transmets votre|assistant est momentanément indisponible|experiencing high demand|GoogleGenerativeAI/i;

/** Conversation au format Gemini : rôles alternés, commençant par l'utilisateur. */
export function buildContents(history, message) {
  const past = (Array.isArray(history) ? history : [])
    .filter((m) => typeof m?.text === "string" && m.text.trim() && !NOISE.test(m.text))
    .map((m) => ({ role: m.isAdmin || m.isAI ? "model" : "user", text: m.text.trim().slice(0, 2000) }));

  // Le message en cours figure souvent déjà dans l'historique envoyé par le navigateur
  const last = past[past.length - 1];
  if (last?.role === "user" && last.text === message.trim()) past.pop();

  const contents = [];
  for (const { role, text } of [...past.slice(-8), { role: "user", text: message.trim() }]) {
    const previous = contents[contents.length - 1];
    if (!previous && role !== "user") continue;
    if (previous?.role === role) previous.parts.push({ text });
    else contents.push({ role, parts: [{ text }] });
  }
  return contents;
}

/** La bulle de chat affiche du texte brut : on retire la mise en forme Markdown. */
export function cleanReply(text) {
  return String(text || "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^(\s*)[*-]\s+/gm, "$1• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const generationConfig = (model) =>
  model.startsWith("gemini-2.5")
    ? { maxOutputTokens: 1024, temperature: 0.4, thinkingConfig: { thinkingBudget: 0 } }
    : { maxOutputTokens: 1024, thinkingConfig: { thinkingLevel: "minimal" } };

/** Renvoie { text, model } ou lève une erreur si aucun modèle n'a répondu. */
export async function generateReply({ apiKey, systemPrompt, contents, fetchImpl = fetch }) {
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const failures = [];

  for (const model of MODELS) {
    const remaining = deadline - Date.now();
    if (remaining < 2000) break;

    try {
      const response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: generationConfig(model),
        }),
        signal: AbortSignal.timeout(Math.min(ATTEMPT_TIMEOUT_MS, remaining)),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(`${response.status} ${data?.error?.message || ""}`.trim());

      const candidate = data.candidates?.[0];
      const text = (candidate?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
      if (candidate?.finishReason !== "STOP" || !text.trim()) {
        throw new Error(`réponse inutilisable (${candidate?.finishReason || "vide"})`);
      }
      return { text: cleanReply(text), model };
    } catch (error) {
      failures.push(`${model} : ${error.message}`);
    }
  }

  throw new Error(`Aucun modèle n'a répondu. ${failures.join(" | ")}`);
}

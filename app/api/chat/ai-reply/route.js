import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/apiAuth";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { buildContents, generateReply } from "@/lib/assistant";

export const maxDuration = 40;

const DEFAULT_SYSTEM_PROMPT = `Tu es l'assistant virtuel de Billio, une plateforme de facturation en ligne pour entrepreneurs en Afrique de l'Ouest (Togo, Côte d'Ivoire, Sénégal).

CONTEXTE PRODUIT :
- Billio permet de créer des factures et proformas conformes aux normes OHADA
- TVA 18% et RSPS calculées automatiquement
- Suivi des paiements en temps réel
- Personnalisation avec logo, cachet et signature
- Essai gratuit de 14 jours, puis abonnement mensuel, semestriel ou annuel

RÈGLES DE COMPORTEMENT :
- Réponds toujours en français, de façon chaleureuse, concise et professionnelle (3-4 phrases maximum)
- Si tu ne sais pas répondre avec certitude, ou si la question concerne un remboursement, un bug technique précis, une réclamation, ou une négociation commerciale, réponds UNIQUEMENT par le texte : [ESCALATE]
- Ne donne jamais de prix exacts que tu n'es pas sûr à 100% — invite plutôt à consulter la page Tarifs
- Encourage l'utilisateur à consulter le Centre d'Aide pour les tutoriels vidéo si pertinent`;

const DEFAULT_ESCALATION_KEYWORDS = [
  "remboursement", "rembourser", "bug", "erreur système", "plainte",
  "urgent", "parler à un humain", "conseiller", "réclamation", "arnaque",
];

async function getAiConfig() {
  try {
    const snap = await getAdminDb().collection("settings").doc("ai_assistant").get();
    if (snap.exists) {
      const data = snap.data();
      return {
        enabled: data.enabled ?? true,
        systemPrompt: data.systemPrompt || DEFAULT_SYSTEM_PROMPT,
        escalationKeywords: data.escalationKeywords?.length
          ? data.escalationKeywords
          : DEFAULT_ESCALATION_KEYWORDS,
      };
    }
  } catch (err) {
    console.error("[AI] Erreur lecture config :", err);
  }
  return {
    enabled: true,
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    escalationKeywords: DEFAULT_ESCALATION_KEYWORDS,
  };
}

export async function POST(req) {
  try {
    const { response: denied } = await requireActiveUser(req);
    if (denied) return denied;

    if (!process.env.GEMINI_API_KEY) {
      console.error("[AI] GEMINI_API_KEY manquante");
      return NextResponse.json({ escalate: true, reply: null, unavailable: true });
    }

    const { message, history } = await req.json();

    if (!message || typeof message !== "string" || !message.trim() || message.length > 2000) {
      return NextResponse.json({ error: "Message invalide" }, { status: 400 });
    }

    const config = await getAiConfig();

    if (!config.enabled) {
      return NextResponse.json({ escalate: true, reply: null });
    }

    // Filtre par mots-clés (évite un appel API inutile)
    const lowerMsg = message.toLowerCase();
    const hasEscalationKeyword = config.escalationKeywords.some((k) =>
      lowerMsg.includes(String(k).toLowerCase())
    );
    if (hasEscalationKeyword) {
      return NextResponse.json({ escalate: true, reply: null });
    }

    const { text: reply, model } = await generateReply({
      apiKey: process.env.GEMINI_API_KEY,
      systemPrompt: config.systemPrompt,
      contents: buildContents(history, message),
    });
    console.log(`[AI] Réponse produite par ${model}`);

    if (!reply || reply.includes("[ESCALATE]")) {
      return NextResponse.json({ escalate: true, reply: null });
    }

    return NextResponse.json({ escalate: false, reply });
  } catch (error) {
    console.error("[AI] Erreur Gemini :", error.message);
    // En cas de panne, on passe la main à un conseiller sans exposer l'erreur
    return NextResponse.json({ escalate: true, reply: null, unavailable: true });
  }
}
// lib/apiAuth.js — contrôle d'accès des routes API
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { firebaseConfig } from "@/lib/firebaseConfig";

const ADMIN_EMAIL = "admin@jblessconsulting.com";

const deny = (status, error) => ({ response: NextResponse.json({ error }, { status }) });

// Google valide le jeton et refuse les comptes désactivés ou les sessions révoquées
async function lookupUser(idToken) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }), cache: "no-store" }
  );
  const data = await response.json();
  const account = response.ok ? data.users?.[0] : null;
  if (!account || account.disabled) throw new Error(data.error?.message || "Compte introuvable ou désactivé");
  return { uid: account.localId, email: account.email };
}

/**
 * Vérifie le jeton Firebase de l'en-tête "Authorization: Bearer <jeton>".
 * Retourne { user } si valide, sinon { response } à renvoyer tel quel.
 */
export async function requireUser(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return deny(401, "Authentification requise");

  try {
    return { user: await lookupUser(token) };
  } catch (error) {
    console.warn("Jeton refusé :", error.message);
    return deny(401, "Session invalide, veuillez vous reconnecter");
  }
}

export async function requireAdmin(request) {
  const result = await requireUser(request);
  if (result.response) return result;
  if (result.user.email !== ADMIN_EMAIL) return deny(403, "Accès réservé à l'administrateur");
  return result;
}

/** Comme requireUser, et refuse les comptes suspendus par l'administrateur. */
export async function requireActiveUser(request) {
  const result = await requireUser(request);
  if (result.response) return result;
  const snap = await getAdminDb().collection("users").doc(result.user.uid).get();
  if (snap.exists && snap.data().forceDisabled === true) return deny(403, "Compte suspendu");
  return result;
}

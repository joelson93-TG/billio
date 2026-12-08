// lib/authedFetch.js — POST JSON vers nos routes API avec le jeton Firebase
import { auth } from "@/firebase";

export async function authedPost(url, body) {
  const token = await auth.currentUser?.getIdToken();
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

// lib/whatsappSwitch.js — interrupteur WhatsApp réglé depuis l'espace admin (serveur uniquement)
import { getAdminDb } from "./firebaseAdmin.js";

/** `false` seulement si l'administrateur a coupé WhatsApp dans config/notifications. */
export async function isWhatsappEnabled() {
  try {
    const snap = await getAdminDb().collection("config").doc("notifications").get();
    return snap.data()?.whatsappEnabled !== false;
  } catch (error) {
    console.error("Lecture du réglage WhatsApp impossible :", error.message);
    return true;
  }
}

// Permet d'installer Billio sur l'écran d'accueil du téléphone ou de l'ordinateur
export default function manifest() {
  return {
    name: "Billio - Gestion & Facturation",
    short_name: "Billio",
    description: "Factures, proformas et suivi des paiements.",
    lang: "fr",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#1e1b4b",
    icons: [
      { src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

// Recrée public/og-image.jpg (aperçu du lien partagé) et public/apple-touch-icon.png.
// Usage : node scripts/make-share-images.mjs
import { writeFileSync } from "node:fs";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import sharp from "sharp";
import { TRIAL_DAYS } from "../lib/subscription.js";

const INK = "#17144A";
const box = (style, ...children) => h("div", { style: { display: "flex", ...style } }, ...children);

const line = (label, amount) =>
  box(
    { justifyContent: "space-between", background: "#F1F2FB", borderRadius: 10, padding: "12px 16px", marginTop: 12, fontSize: 21 },
    box({}, label),
    box({}, amount),
  );

const card = box(
  { flexDirection: "column", width: 400, background: "white", color: INK, borderRadius: 24, padding: 30, transform: "rotate(3deg)", boxShadow: "0 40px 80px rgba(0,0,0,0.55)", position: "relative" },
  box({ fontSize: 26 }, "Atelier Akouvi"),
  box({ fontSize: 18, color: "#6B6D85", marginTop: 2 }, "Facture FAC-001"),
  line("Uniformes x 12", "102 000 F"),
  line("Livraison", "3 000 F"),
  line("TVA 18 %", "18 900 F"),
  box(
    { justifyContent: "space-between", alignItems: "flex-end", borderTop: `4px solid ${INK}`, marginTop: 22, paddingTop: 16 },
    box({ fontSize: 21 }, "Net à payer"),
    box({ fontSize: 44 }, "123 900 F"),
  ),
  box(
    { position: "absolute", top: 26, right: 22, border: "6px solid #12A15E", color: "#12A15E", borderRadius: 16, padding: "4px 20px", fontSize: 38, transform: "rotate(-14deg)", background: "rgba(255,255,255,0.85)" },
    "Payé",
  ),
);

const image = box(
  { width: "100%", height: "100%", alignItems: "center", justifyContent: "space-between", padding: "0 70px", color: "white", background: "linear-gradient(135deg, #2A2288 0%, #0F0C33 55%, #3B0F45 100%)" },
  box(
    { flexDirection: "column", width: 630 },
    box(
      { alignItems: "center" },
      box({ width: 70, height: 70, borderRadius: 18, background: "white", color: INK, alignItems: "center", justifyContent: "center", fontSize: 44 }, "B"),
      box({ fontSize: 48, marginLeft: 18 }, "Billio"),
    ),
    box({ flexDirection: "column", fontSize: 55, lineHeight: 1.18, marginTop: 42, letterSpacing: -1 },
      box({}, "Votre facture est prête"),
      box({ color: "#7EE8FA" }, "avant que le client"),
      box({ color: "#7EE8FA" }, "parte."),
    ),
    box({ alignSelf: "flex-start", marginTop: 40, background: "#5B4BFF", borderRadius: 999, padding: "16px 30px", fontSize: 28 }, `${TRIAL_DAYS} jours gratuits`),
  ),
  card,
);

const render = async (element, width, height) => Buffer.from(await new ImageResponse(element, { width, height }).arrayBuffer());

writeFileSync("public/og-image.jpg", await sharp(await render(image, 1200, 630)).jpeg({ quality: 86 }).toBuffer());
writeFileSync(
  "public/apple-touch-icon.png",
  await render(box({ width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: INK, color: "white", fontSize: 110 }, "B"), 180, 180),
);
console.log("Images créées dans public/");

"use client";

// Scène animée : la facture se remplit, part sur WhatsApp puis reçoit le tampon « Payé ».
import { useEffect, useState } from "react";

const LINES = [
  ["Uniformes brodés × 12", 102000],
  ["Livraison à Lomé", 3000],
  ["TVA 18 %", 18900],
];
const TOTALS = [0, 102000, 105000, 123900];
const LAST_STEP = 6;

const money = (value) => `${Math.round(value).toLocaleString("fr-FR")} F`;

function Counter({ value }) {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    let frame;
    const from = shown;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / 600);
      setShown(from + (value - from) * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{money(shown)}</>;
}

export default function HeroScene() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep(LAST_STEP);
      return;
    }
    const timer = setInterval(() => setStep((s) => (s >= LAST_STEP + 2 ? 0 : s + 1)), 1100);
    return () => clearInterval(timer);
  }, []);

  const filled = Math.min(step, LINES.length);

  return (
    <div className="relative mx-auto w-full max-w-md px-4 py-10 sm:px-8" aria-label="Animation : une facture créée, envoyée puis payée" role="img">
      <div className="lp-float">
        <div className="relative rotate-2 rounded-2xl bg-white p-6 text-[#17144A] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.65)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#5B4BFF] to-[#22D3EE] font-bold text-white">A</span>
              <span>
                <span className="block text-sm font-bold">Atelier Akouvi</span>
                <span className="block text-xs text-[#6B6D85]">Facture FAC-001</span>
              </span>
            </div>
            <span className="text-xs text-[#6B6D85]">Hôtel Le Palmier</span>
          </div>

          <ul className="mt-5 min-h-[7.5rem] space-y-2 text-sm">
            {LINES.slice(0, filled).map(([label, amount]) => (
              <li key={label} className="lp-pop flex justify-between rounded-lg bg-[#F1F2FB] px-3 py-2">
                <span>{label}</span>
                <span className="font-bold tabular-nums">{money(amount)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-end justify-between border-t-2 border-[#17144A] pt-3">
            <span className="text-sm font-bold">Net à payer</span>
            <span className="text-3xl font-extrabold tabular-nums">
              <Counter value={TOTALS[filled]} />
            </span>
          </div>

          {step >= 5 && (
            <span className="lp-stamp absolute right-6 top-24 rounded-xl border-4 border-[#12A15E] bg-white/80 px-5 py-1 text-3xl font-extrabold text-[#12A15E]">
              Payé
            </span>
          )}
        </div>
      </div>

      {step >= 4 && (
        <div className="lp-pop absolute -bottom-1 left-0 flex items-center gap-3 rounded-2xl bg-[#25D366] px-4 py-3 text-white shadow-xl">
          <span className="text-xl" aria-hidden>✓✓</span>
          <span className="text-sm font-bold leading-tight">
            PDF envoyé
            <span className="block text-xs font-medium opacity-90">sur WhatsApp</span>
          </span>
        </div>
      )}
      {step >= 6 && (
        <div className="lp-pop absolute right-0 top-0 rounded-2xl bg-white px-4 py-3 text-[#17144A] shadow-xl">
          <span className="block text-xs text-[#6B6D85]">Paiement enregistré</span>
          <span className="block text-lg font-extrabold text-[#12A15E]">+ 123 900 F</span>
        </div>
      )}
    </div>
  );
}

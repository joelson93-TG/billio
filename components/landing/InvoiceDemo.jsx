"use client";

// Facture d'essai de la page d'accueil : le visiteur la remplit et télécharge le PDF.
import { useState } from "react";
import Link from "next/link";
import { computeTotals, lineAmount, numberToWords, todayISO, DEFAULT_TVA_RATE } from "@/lib/invoice";
import { createInvoicePdf } from "@/lib/invoicePdf";

const money = (value) => `${Math.round(value).toLocaleString("fr-FR")} F`;

const FIELD =
  "w-full min-w-0 rounded-md bg-[#EEF0FA] px-2.5 py-2 text-[#17144A] outline-none placeholder:text-[#8A8CA6] focus:bg-white focus:ring-2 focus:ring-[#2F2BD6]";

export default function InvoiceDemo() {
  const [company, setCompany] = useState("Atelier Akouvi");
  const [client, setClient] = useState("Hôtel Le Palmier");
  const [items, setItems] = useState([
    { id: 1, description: "Uniformes brodés", quantity: 12, unitPrice: 8500 },
    { id: 2, description: "Livraison à Lomé", quantity: 1, unitPrice: 3000 },
  ]);
  const [applyTva, setApplyTva] = useState(true);
  const [status, setStatus] = useState("idle");

  const totals = computeTotals({ items, applyTva, tvaRate: DEFAULT_TVA_RATE });

  const setItem = (id, field, value) =>
    setItems((list) => list.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  const addItem = () =>
    setItems((list) => [...list, { id: Date.now(), description: "", quantity: 1, unitPrice: 0 }]);

  const download = async () => {
    setStatus("busy");
    try {
      const pdf = await createInvoicePdf({
        isProforma: false,
        number: "EXEMPLE-001",
        date: todayISO(),
        notes: "Exemple créé gratuitement sur billio.jblessconsulting.com",
        client: { name: client || "Votre client" },
        items,
        totals,
        applyTva,
        tvaRate: DEFAULT_TVA_RATE,
        applyRsps: false,
        printOption: "1",
        company: { companyName: company || "Votre entreprise" },
      });
      pdf.save("Facture_exemple_Billio.pdf");
      setStatus("done");
    } catch (error) {
      console.error("PDF d'exemple :", error);
      setStatus("error");
    }
  };

  return (
    <div className="w-full">
      <div className="relative bg-white text-[#17144A] shadow-[0_30px_60px_-20px_rgba(23,20,74,0.35)] ring-1 ring-[#17144A]/10 rounded-sm p-4 sm:p-7 text-sm">
        <div className="flex items-start justify-between gap-3">
          <label className="flex-1 min-w-0">
            <span className="block text-xs text-[#55576E] mb-1">Votre entreprise</span>
            <input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={40} className={`${FIELD} font-bold text-base`} />
          </label>
          <p className="shrink-0 text-right pt-5">
            <span className="block font-bold">Facture</span>
            <span className="block text-xs text-[#55576E]">EXEMPLE-001</span>
          </p>
        </div>

        <label className="block mt-4">
          <span className="block text-xs text-[#55576E] mb-1">Facturé à</span>
          <input value={client} onChange={(e) => setClient(e.target.value)} maxLength={40} className={FIELD} />
        </label>

        <div className="mt-5 border-y border-[#17144A] py-2 grid grid-cols-[1fr_3.2rem_5rem] sm:grid-cols-[1fr_4rem_6rem_6rem] gap-2 text-xs font-bold">
          <span>Désignation</span>
          <span className="text-center">Qté</span>
          <span className="text-right">Prix</span>
          <span className="hidden sm:block text-right">Montant</span>
        </div>
        {items.map((item) => (
          <div key={item.id} className="grid grid-cols-[1fr_3.2rem_5rem] sm:grid-cols-[1fr_4rem_6rem_6rem] gap-2 py-1.5 items-center border-b border-[#E3E5F2]">
            <input aria-label="Désignation" placeholder="Votre article" value={item.description} onChange={(e) => setItem(item.id, "description", e.target.value)} maxLength={50} className={FIELD} />
            <input aria-label="Quantité" type="number" inputMode="numeric" min="0" value={item.quantity} onChange={(e) => setItem(item.id, "quantity", e.target.value)} className={`${FIELD} text-center px-1`} />
            <input aria-label="Prix unitaire en francs" type="number" inputMode="numeric" min="0" value={item.unitPrice} onChange={(e) => setItem(item.id, "unitPrice", e.target.value)} className={`${FIELD} text-right px-1.5`} />
            <span className="hidden sm:block text-right tabular-nums">{money(lineAmount(item))}</span>
          </div>
        ))}
        {items.length < 5 && (
          <button type="button" onClick={addItem} className="mt-2 text-sm font-bold text-[#2F2BD6] hover:underline">
            + Ajouter une ligne
          </button>
        )}

        <dl className="mt-4 ml-auto w-full sm:w-64 space-y-1.5 tabular-nums">
          <div className="flex justify-between">
            <dt className="text-[#55576E]">Total hors taxe</dt>
            <dd>{money(totals.totalHorsTaxe)}</dd>
          </div>
          <div className="flex justify-between items-center">
            <dt>
              <label className="flex items-center gap-2 cursor-pointer text-[#55576E]">
                <input type="checkbox" checked={applyTva} onChange={(e) => setApplyTva(e.target.checked)} className="w-4 h-4 accent-[#2F2BD6]" />
                TVA {DEFAULT_TVA_RATE} %
              </label>
            </dt>
            <dd>{money(totals.tvaAmount)}</dd>
          </div>
          <div className="flex justify-between border-t-2 border-[#17144A] pt-2 text-lg font-bold">
            <dt>Net à payer</dt>
            <dd aria-live="polite">{money(totals.netAPayer)}</dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-[#55576E] leading-relaxed">
          Arrêtée la présente facture à la somme de <strong className="text-[#17144A]">{numberToWords(totals.netAPayer)}</strong>.
        </p>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row gap-3">
        <button type="button" onClick={download} disabled={status === "busy"} className="flex-1 rounded-full bg-[#17144A] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#0C0A2E] disabled:opacity-60">
          {status === "busy" ? "Préparation du PDF…" : "Télécharger cette facture en PDF"}
        </button>
        <Link href="/signup" className="flex-1 text-center rounded-full border-2 border-[#17144A] px-5 py-3 text-sm font-bold text-[#17144A] hover:bg-white">
          Ajouter mon logo et mon cachet
        </Link>
      </div>
      {status === "done" && (
        <p role="status" className="mt-3 text-sm font-medium text-[#0F7A4D]">
          PDF téléchargé. Créez un compte pour enregistrer vos factures et suivre les paiements.
        </p>
      )}
      {status === "error" && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-700">
          Le PDF n&apos;a pas pu être créé. Vérifiez votre connexion puis réessayez.
        </p>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/firebase";
import { buildJournal, journalCsv, periodPresets } from "@/lib/journal";
import { buildJournalPdf } from "@/lib/journalPdf";
import { printPdf } from "@/lib/printPdf";
import { todayISO } from "@/lib/invoice";

const money = (value) => `${value.toLocaleString("fr-FR")} F CFA`;

export default function JournalModal({ payments, initialStart, initialEnd, onClose }) {
  const presets = periodPresets(todayISO());
  const [start, setStart] = useState(initialStart || presets[1].start);
  const [end, setEnd] = useState(initialEnd || presets[1].end);
  const [company, setCompany] = useState(null);
  const [error, setError] = useState("");
  const journal = buildJournal(payments, start, end);
  const invalid = !start || !end || start > end;
  const name = `Journal_${start}_${end}`;

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    getDoc(doc(db, "users", uid, "settings", "company"))
      .then((snap) => setCompany(snap.data() || {}))
      .catch(() => setCompany({}));
  }, []);

  const withPdf = async (action) => {
    setError("");
    try {
      const { jsPDF } = await import("jspdf");
      action(buildJournalPdf(jsPDF, { journal, company: company || {} }));
    } catch (e) {
      console.error("Erreur journal :", e);
      setError("Impossible de créer le document. Réessayez.");
    }
  };

  const downloadCsv = () => {
    const url = URL.createObjectURL(new Blob([journalCsv(journal)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const off = invalid || company === null;
  const button = "px-4 py-3 rounded-xl text-sm font-bold disabled:opacity-40";
  const field = "w-full p-3 border border-gray-200 rounded-xl bg-gray-50 text-base sm:text-sm";

  return (
    <div className="print-hidden fixed inset-0 z-[80] bg-gray-900/60 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div role="dialog" aria-label="Journal des encaissements" className="bg-white rounded-3xl max-w-md w-full p-5 md:p-7 shadow-2xl space-y-4 my-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-gray-900">Journal des encaissements</h3>
          <button type="button" onClick={onClose} aria-label="Fermer" className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500">✕</button>
        </div>

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p.label} type="button" onClick={() => { setStart(p.start); setEnd(p.end); }} aria-pressed={p.start === start && p.end === end}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${p.start === start && p.end === end ? "bg-blue-600 border-blue-600 text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-bold text-gray-600">Du<input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={`${field} mt-1 font-normal`} /></label>
          <label className="text-xs font-bold text-gray-600">Au<input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={`${field} mt-1 font-normal`} /></label>
        </div>

        <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
          {invalid ? (
            <p className="text-sm text-red-600">La date de début doit précéder la date de fin.</p>
          ) : (
            <>
              <p className="text-xs text-gray-500">{journal.rows.length} encaissement{journal.rows.length > 1 ? "s" : ""}</p>
              <p className="text-2xl font-extrabold text-gray-900">{money(journal.total)}</p>
              {journal.byMethod.map(([method, amount]) => (
                <p key={method} className="flex justify-between text-sm text-gray-600 mt-1"><span>{method}</span><span>{money(amount)}</span></p>
              ))}
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={off} onClick={() => withPdf((pdf) => pdf.save(`${name}.pdf`))} className={`${button} col-span-2 bg-blue-600 hover:bg-blue-700 text-white`}>Télécharger PDF</button>
          <button type="button" disabled={off} onClick={() => withPdf((pdf) => printPdf(pdf, `${name}.pdf`))} className={`${button} bg-gray-100 hover:bg-gray-200 text-gray-800`}>Imprimer</button>
          <button type="button" disabled={invalid || !journal.rows.length} onClick={downloadCsv} className={`${button} bg-emerald-50 hover:bg-emerald-100 text-emerald-800`}>Excel (CSV)</button>
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}

"use client";

// Relance d'un impayé : envoi depuis Billio, ou depuis le WhatsApp / la messagerie de l'utilisateur.
import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/firebase";
import { authedPost } from "@/lib/authedFetch";
import { buildUnpaidReminder, REMINDER_TONES } from "@/lib/invoice";
import { invoicePdfData } from "@/lib/invoiceData";
import { createInvoicePdf } from "@/lib/invoicePdf";
import { parsePhones } from "@/lib/phones";

export default function ReminderModal({ invoice, company, phone, email, client, onClose }) {
  const [tone, setTone] = useState("courtois");
  const [message, setMessage] = useState(() => buildUnpaidReminder(invoice, company).message);
  const [to, setTo] = useState({ phone: phone || "", email: email || "" });
  const [channel, setChannel] = useState(phone || !email ? "whatsapp" : "email");
  const [attach, setAttach] = useState(true);
  const [copyMe, setCopyMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [last, setLast] = useState({ at: invoice.lastReminderAt, channel: invoice.lastReminderChannel });
  const { subject } = buildUnpaidReminder(invoice, company);

  const number = parsePhones(to.phone)[0];
  const address = to.email.trim();
  const validEmail = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(address);
  const encoded = { subject: encodeURIComponent(subject), body: encodeURIComponent(message) };
  const waUrl = `https://wa.me/${number || ""}?text=${encoded.body}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(address)}&su=${encoded.subject}&body=${encoded.body}`;
  const mailUrl = `mailto:${address}?subject=${encoded.subject}&body=${encoded.body}`;

  const remember = (name) => {
    const at = new Date().toISOString();
    setLast({ at, channel: name });
    updateDoc(doc(db, "users", auth.currentUser.uid, "invoices", invoice.id), { lastReminderAt: at, lastReminderChannel: name })
      .catch((error) => console.warn("Relance non mémorisée :", error.message));
  };

  const copy = async (label, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ ok: true, text: `${label} copié.` });
    } catch {
      setStatus({ ok: false, text: "Copie impossible : sélectionnez le texte et copiez-le à la main." });
    }
  };

  const downloadPdf = async () => {
    try {
      (await createInvoicePdf(invoicePdfData(invoice, company, client))).save(`Facture_${invoice.number}.pdf`);
    } catch (error) {
      console.error("Erreur PDF :", error);
      setStatus({ ok: false, text: "Impossible de créer le PDF." });
    }
  };

  const sendFromBillio = async () => {
    if (!window.confirm(`Envoyer cette relance à ${address} ?`)) return;
    setBusy(true);
    setStatus(null);
    try {
      let pdf = "";
      if (attach) {
        const file = await createInvoicePdf(invoicePdfData(invoice, company, client));
        pdf = file.output("datauristring").split(",")[1];
      }
      const response = await authedPost("/api/invoices/remind", { invoiceId: invoice.id, to: address, message, pdf, copy: copyMe });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "L'envoi a échoué.");
      setLast({ at: new Date().toISOString(), channel: "e-mail Billio" });
      setStatus({ ok: true, text: `Relance envoyée à ${address}.` });
    } catch (error) {
      setStatus({ ok: false, text: error.message });
    } finally {
      setBusy(false);
    }
  };

  const field = "w-full p-3 border rounded-xl bg-gray-50 text-sm focus:bg-white";
  const button = "block w-full text-center px-4 py-3 rounded-xl text-sm font-semibold disabled:opacity-40";
  const soft = `${button} bg-gray-100 hover:bg-gray-200 text-gray-800`;

  return (
    <div className="print-hidden fixed inset-0 z-[80] bg-black/60 flex items-start sm:items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div role="dialog" aria-label="Relancer le client" className="bg-white w-full max-w-lg rounded-2xl shadow-2xl p-5 my-4 space-y-3 text-left text-gray-900 whitespace-normal" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Relancer {invoice.clientName}</h3>
            {last.at && <p className="text-xs text-gray-500">Dernière relance : {new Date(last.at).toLocaleDateString("fr-FR")}{last.channel ? ` (${last.channel})` : ""}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="shrink-0 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500">✕</button>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-xl">
          {[["whatsapp", "WhatsApp"], ["email", "E-mail"]].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setChannel(id); setStatus(null); }} aria-pressed={channel === id}
              className={`py-2 rounded-lg text-sm font-bold ${channel === id ? "bg-white shadow text-gray-900" : "text-gray-500"}`}>{label}</button>
          ))}
        </div>

        {channel === "whatsapp" ? (
          <label className="block text-xs font-bold text-gray-600">
            Numéro WhatsApp du client
            <input type="tel" value={to.phone} onChange={(e) => setTo({ ...to, phone: e.target.value })} placeholder="+228 90 00 00 00" className={`${field} mt-1 font-normal`} />
          </label>
        ) : (
          <>
            <label className="block text-xs font-bold text-gray-600">
              E-mail du client
              <input type="email" value={to.email} onChange={(e) => setTo({ ...to, email: e.target.value })} placeholder="client@exemple.com" className={`${field} mt-1 font-normal`} />
            </label>
            <p className="text-xs text-gray-500">Objet : <span className="font-semibold text-gray-700">{subject}</span></p>
          </>
        )}

        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-bold text-gray-600">Message</span>
            {REMINDER_TONES.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={tone === id}
                onClick={() => { setTone(id); setMessage(buildUnpaidReminder(invoice, company, undefined, id).message); }}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${tone === id ? "bg-amber-600 border-amber-600 text-white" : "border-gray-200 text-gray-600"}`}>{label}</button>
            ))}
          </div>
          <textarea rows={8} value={message} onChange={(e) => setMessage(e.target.value)} aria-label="Message" className={field} />
        </div>

        {channel === "whatsapp" ? (
          <div className="space-y-2">
            <a href={number ? waUrl : undefined} onClick={() => number && remember("WhatsApp")} target="_blank" rel="noopener noreferrer" aria-disabled={!number}
              className={`${button} text-white ${number ? "bg-green-600 hover:bg-green-700" : "bg-gray-300"}`}>Ouvrir WhatsApp</a>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => copy("Message", message)} className={soft}>Copier le message</button>
              <button type="button" onClick={downloadPdf} className={soft}>Télécharger la facture</button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700">
              <label className="flex items-center gap-2"><input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} />Joindre la facture PDF</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={copyMe} onChange={(e) => setCopyMe(e.target.checked)} />M'envoyer une copie</label>
            </div>
            <button type="button" onClick={sendFromBillio} disabled={!validEmail || busy || !message.trim()} className={`${button} bg-blue-600 hover:bg-blue-700 text-white`}>
              {busy ? "Envoi en cours…" : "Envoyer depuis Billio"}
            </button>
            <p className="text-xs text-gray-500">La réponse du client arrivera dans votre boîte e-mail.</p>
            <p className="text-xs font-bold text-gray-600 pt-1">Ou depuis votre propre messagerie</p>
            <div className="grid grid-cols-2 gap-2">
              <a href={gmailUrl} onClick={() => remember("Gmail")} target="_blank" rel="noopener noreferrer" className={soft}>Ouvrir Gmail</a>
              <a href={mailUrl} onClick={() => remember("messagerie")} className={soft}>Autre messagerie</a>
              <button type="button" onClick={() => copy("Adresse", address)} disabled={!address} className={soft}>Copier l'adresse</button>
              <button type="button" onClick={() => copy("E-mail", `Objet : ${subject}\n\n${message}`)} className={soft}>Copier l'e-mail</button>
              <button type="button" onClick={downloadPdf} className={`${soft} col-span-2`}>Télécharger la facture</button>
            </div>
          </div>
        )}
        {status && <p role="status" className={`text-sm font-semibold ${status.ok ? "text-green-700" : "text-red-600"}`}>{status.text}</p>}
      </div>
    </div>
  );
}

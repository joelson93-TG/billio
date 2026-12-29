"use client";

// Relance d'un impayé : le message part depuis le WhatsApp ou la messagerie de l'utilisateur.
import { useState } from "react";
import { buildUnpaidReminder } from "@/lib/invoice";
import { parsePhones } from "@/lib/phones";

export default function ReminderModal({ invoice, company, phone, email, onClose }) {
  const { subject, message: initial } = buildUnpaidReminder(invoice, company);
  const [message, setMessage] = useState(initial);
  const [to, setTo] = useState({ phone: phone || "", email: email || "" });

  const number = parsePhones(to.phone)[0];
  const waUrl = `https://wa.me/${number || ""}?text=${encodeURIComponent(message)}`;
  const mailUrl = `mailto:${to.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  const field = "w-full p-3 border rounded-xl bg-gray-50 text-sm focus:bg-white";
  const button = "text-center px-4 py-3 rounded-xl text-sm font-semibold text-white";

  return (
    <div className="print-hidden fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div role="dialog" aria-label="Relancer le client" className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-5 my-8 space-y-3 text-left text-gray-900 whitespace-normal" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">Relancer {invoice.clientName}</h3>
          <button type="button" onClick={onClose} aria-label="Fermer" className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500">✕</button>
        </div>
        <label className="block text-xs font-bold text-gray-600">
          Numéro WhatsApp
          <input type="tel" value={to.phone} onChange={(e) => setTo({ ...to, phone: e.target.value })} placeholder="+228 90 00 00 00" className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block text-xs font-bold text-gray-600">
          Email
          <input type="email" value={to.email} onChange={(e) => setTo({ ...to, email: e.target.value })} placeholder="client@exemple.com" className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block text-xs font-bold text-gray-600">
          Message
          <textarea rows={9} value={message} onChange={(e) => setMessage(e.target.value)} className={`${field} mt-1 font-normal`} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <a href={number ? waUrl : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!number} className={`${button} ${number ? "bg-green-600 hover:bg-green-700" : "bg-gray-300"}`}>WhatsApp</a>
          <a href={to.email ? mailUrl : undefined} aria-disabled={!to.email} className={`${button} ${to.email ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-300"}`}>Email</a>
        </div>
      </div>
    </div>
  );
}

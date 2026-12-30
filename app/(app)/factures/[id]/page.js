"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { auth, db } from "@/firebase";
import { useSubscription } from "@/components/SubscriptionProvider";
import {
  STATUS, DEFAULT_TVA_RATE, DEFAULT_RSPS_RATE, computeTotals, lineAmount, numberToWords, getStatus,
  getPaymentEntries, canDelete, resolvePayments, todayISO,
  getRemainingAmount, daysLate, signatureLabels,
} from "@/lib/invoice";
import { saveInvoice, deleteInvoice, DuplicateNumberError } from "@/lib/invoiceStore";
import { createInvoicePdf } from "@/lib/invoicePdf";
import { useCatalogue, CatalogueSuggestions } from "@/components/useCatalogue";
import { describeLine } from "@/lib/catalogue";
import { printPdf } from "@/lib/printPdf";
import { downloadReceipt } from "@/lib/receiptPdf";
import ReminderModal from "@/components/ReminderModal";

// ─── Utilitaires ──────────────────────────────────────────────────────────────

function getStatusBadge(status) {
  switch (status) {
    case STATUS.PAID: return { label: "🟢 Payée", style: "bg-green-100 text-green-700" };
    case STATUS.PARTIAL: return { label: "🟠 Partielle", style: "bg-orange-100 text-orange-700" };
    case STATUS.CANCELLED: return { label: "🔴 Annulée", style: "bg-red-100 text-red-700" };
    default: return { label: "🟡 En attente", style: "bg-yellow-100 text-yellow-700" };
  }
}
function generateItemId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function normalizePhone(raw, defaultCode = "228") {
  if (!raw) return "";
  const first = String(raw).split(/[\/,;]/)[0];
  let digits = first.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length > 0 && digits.length <= 9) digits = defaultCode + digits;
  return digits;
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function shareFileNatively(blob, filename, text) {
  try {
    if (typeof navigator === "undefined" || !navigator.share || typeof File === "undefined") return false;
    const file = new File([blob], filename, { type: "application/pdf" });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) return false;
    await navigator.share({ files: [file], title: filename, text });
    return true;
  } catch (err) {
    if (err && err.name === "AbortError") return true;
    return false;
  }
}

const TOAST_DURATION = 4000;

// ─── Composant Toast ──────────────────────────────────────────────────────────
function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, TOAST_DURATION);
    return () => clearTimeout(timer);
  }, [toast, onClose]);
  if (!toast) return null;
  const isError = toast.type === "error";
  const accentColor = isError ? "#dc2626" : "#16a34a";
  const title = toast.title || (isError ? "Erreur" : "Succès");
  return (
    <div className="print-hidden fixed bottom-6 right-6 z-[9999] animate-toast-in">
      <div className="relative flex items-start gap-3 bg-white pl-4 pr-4 py-3.5 rounded-xl shadow-2xl border border-gray-100 w-[320px] max-w-[calc(100vw-3rem)] overflow-hidden" style={{ borderLeft: `4px solid ${accentColor}` }} role="status">
        <div className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-white mt-0.5" style={{ backgroundColor: accentColor }}>
          {isError
            ? <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm-1-9a1 1 0 112 0v3a1 1 0 11-2 0V9zm1-4a1 1 0 100 2 1 1 0 000-2z" clipRule="evenodd" /></svg>
            : <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5"><path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0l-3.5-3.5a1 1 0 111.4-1.4l2.8 2.8 6.8-6.8a1 1 0 011.4 0z" clipRule="evenodd" /></svg>
          }
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900">{title}</p>
          <p className="text-xs text-gray-500 mt-0.5 leading-snug">{toast.message}</p>
        </div>
        <button onClick={onClose} aria-label="Fermer" className="flex-shrink-0 text-gray-300 hover:text-gray-500 -mt-0.5">
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path d="M6.4 5L5 6.4 8.6 10 5 13.6 6.4 15 10 11.4 13.6 15 15 13.6 11.4 10 15 6.4 13.6 5 10 8.6z" /></svg>
        </button>
        <div className="absolute bottom-0 left-0 h-[3px] w-full" style={{ backgroundColor: `${accentColor}20` }}>
          <div className="h-full animate-toast-progress" style={{ backgroundColor: accentColor }} />
        </div>
      </div>
    </div>
  );
}

// ─── Composant ShareModal ─────────────────────────────────────────────────────
function ShareModal({ open, onClose, defaultPhone, defaultEmail, defaultMessage, subject, filename, getPdfBlob, showToast }) {
  const [tab, setTab] = useState("whatsapp");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) { setPhone(defaultPhone || ""); setEmail(defaultEmail || ""); setMessage(defaultMessage || ""); setTab("whatsapp"); }
  }, [open, defaultPhone, defaultEmail, defaultMessage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const waNumber = normalizePhone(phone);
  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
  const mailUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;

  const handleSend = async (channel) => {
    if (channel === "whatsapp" && !waNumber) { showToast("Veuillez renseigner un numéro WhatsApp valide.", "error"); return; }
    if (channel === "email" && !email) { showToast("Veuillez renseigner une adresse email.", "error"); return; }
    setBusy(true);
    try {
      const blob = await getPdfBlob();
      if (blob) {
        const shared = await shareFileNatively(blob, filename, message);
        if (shared) { setBusy(false); onClose(); return; }
        downloadBlob(blob, filename);
        showToast("PDF téléchargé. Joignez-le à votre message.", "success", "PDF prêt");
      }
      if (channel === "whatsapp") window.open(waUrl, "_blank", "noopener,noreferrer");
      else window.location.href = mailUrl;
    } catch (error) {
      console.error("Erreur partage :", error);
      showToast("Impossible de préparer le partage.", "error");
    } finally { setBusy(false); }
  };

  return (
    <div className="print-hidden fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-100 p-5 my-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-gray-900">📤 Envoyer le document</h3>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center">✕</button>
        </div>
        <div className="flex gap-1 p-1 bg-gray-100 rounded-xl mb-4">
          <button type="button" onClick={() => setTab("whatsapp")} className={`flex-1 px-3 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all ${tab === "whatsapp" ? "bg-white text-green-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>WhatsApp</button>
          <button type="button" onClick={() => setTab("email")} className={`flex-1 px-3 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all ${tab === "email" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>Email</button>
        </div>
        {tab === "whatsapp" ? (
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Numéro du destinataire</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+228 90 00 00 00" className="w-full p-3 border rounded-xl bg-gray-50 text-sm focus:bg-white" />
            {waNumber && <p className="text-[11px] text-gray-400 mt-1">Sera envoyé au : +{waNumber}</p>}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Email du destinataire</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@exemple.com" className="w-full p-3 border rounded-xl bg-gray-50 text-sm focus:bg-white" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Objet</label>
              <input type="text" value={subject} readOnly className="w-full p-3 border rounded-xl bg-gray-100 text-sm text-gray-500" />
            </div>
          </div>
        )}
        <div className="mt-3">
          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Message</label>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} className="w-full p-3 border rounded-xl bg-gray-50 text-sm focus:bg-white resize-none" />
        </div>
        <div className="mt-4 bg-blue-50 border border-blue-100 text-blue-800 text-[11px] leading-snug rounded-xl p-3">
          📎 Sur mobile, le PDF sera <b>directement joint</b>. Sur ordinateur, il sera <b>téléchargé automatiquement</b>.
        </div>
        <button type="button" disabled={busy} onClick={() => handleSend(tab)} className={`w-full mt-4 px-5 py-3 text-white font-semibold rounded-xl text-sm shadow-md transition-colors disabled:opacity-60 flex items-center justify-center gap-2 ${tab === "whatsapp" ? "bg-green-600 hover:bg-green-700" : "bg-blue-600 hover:bg-blue-700"}`}>
          {busy && <span className="inline-block h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
          {busy ? "Préparation du PDF..." : tab === "whatsapp" ? "Envoyer via WhatsApp" : "Envoyer par Email"}
        </button>
        <p className="text-[11px] text-gray-400 text-center mt-3">
          Rien ne s'ouvre ?{" "}
          <a href={tab === "whatsapp" ? waUrl : mailUrl} target="_blank" rel="noopener noreferrer" className="underline font-medium text-gray-600">Cliquez ici</a>
        </p>
      </div>
    </div>
  );
}

// ─── Composant SignatureBlock ──────────────────────────────────────────────────
function SignatureBlock({ stampSignatureUrl, paymentInfo, signer }) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3 print:gap-4">
      <div className="text-[9px] print:text-[8px] text-gray-500">{paymentInfo}</div>
      <div className="text-center">
        <p className="font-bold text-[11px] print:text-[10px] underline mb-2">{signer.title}</p>
        {stampSignatureUrl ? (
          <div style={{ width: "160px", height: "80px" }} className="flex items-center justify-center">
            <img src={stampSignatureUrl} alt="Cachet & Signature" crossOrigin="anonymous" className="stamp-signature-img" style={{ maxWidth: "160px", maxHeight: "80px", objectFit: "contain", display: "block" }} />
          </div>
        ) : (
          <div className="border border-dashed border-gray-300 bg-white rounded print:invisible flex items-center justify-center text-[9px] print:text-[8px] text-gray-400 italic" style={{ width: "160px", height: "70px" }}>
            Cachet &amp; Signature
          </div>
        )}
        {signer.name && <p className="font-bold text-[11px] print:text-[10px] mt-1">{signer.name}</p>}
      </div>
    </div>
  );
}

// ─── Composant HeaderOption2 ──────────────────────────────────────────────────
function HeaderOption2({ companyData, brandColor }) {
  return (
    <div className="header-option2" style={{ display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderBottom: `2px solid ${brandColor}`, paddingBottom: "8px", marginBottom: "6px", position: "relative", zIndex: 10, gap: "12px", flexWrap: "nowrap", width: "100%" }}>
      <div className="header-option2-left" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "10px", flex: "0 0 auto", minWidth: 0 }}>
        {companyData?.logoUrl && (
          <img src={companyData.logoUrl} alt="Logo" crossOrigin="anonymous" className="logo-img-option2" style={{ height: "80px", width: "auto", maxWidth: "150px", objectFit: "contain", display: "block", flexShrink: 0 }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <p style={{ fontSize: "13px", fontWeight: "900", color: "#111827", textTransform: "uppercase", margin: "0 0 2px 0", lineHeight: 1.2 }}>{companyData?.companyName || "SOCIÉTÉ"}</p>
          {companyData?.address && <p style={{ fontSize: "10px", color: "#4b5563", margin: "0 0 1px 0", lineHeight: 1.3 }}>{companyData.address}</p>}
          <p style={{ fontSize: "10px", color: "#4b5563", margin: 0, lineHeight: 1.3 }}>{companyData?.phone}{companyData?.email ? ` | ${companyData.email}` : ""}</p>
        </div>
      </div>
      <div className="header-option2-right" style={{ flex: "1 1 auto", textAlign: "left", paddingLeft: "12px", minWidth: 0, maxWidth: "240px", marginLeft: "auto" }}>
        <p style={{ fontSize: "10px", fontWeight: "700", color: "#111827", margin: "0 0 3px 0" }}>NIF : {companyData?.nif || "---"} | RCCM : {companyData?.rccm || "---"}</p>
        {companyData?.services && (
          <p style={{ fontSize: "9px", color: "#4b5563", fontStyle: "italic", margin: 0, lineHeight: "1.5", whiteSpace: "pre-line" }}>{companyData.services}</p>
        )}
      </div>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────
export default function InvoiceDetailOrEditPage() {
  const { id } = useParams();
  const router = useRouter();

  const { isExpired } = useSubscription();

  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showReminder, setShowReminder] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [invoice, setInvoice] = useState(null);
  const [company, setCompany] = useState({});
  const [customers, setCustomers] = useState([]);
  const [invoiceType, setInvoiceType] = useState("FACTURE");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [invoiceStatus, setInvoiceStatus] = useState(STATUS.PENDING);
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Espèces");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [invoiceTitle, setInvoiceTitle] = useState("");
  const [notes, setNotes] = useState(""); // Notes / conditions pour le client
  const [items, setItems] = useState([]);
  const [mainOeuvre, setMainOeuvre] = useState(0);
  const [remise, setRemise] = useState(0);
  const [applyTva, setApplyTva] = useState(false);
  const [tvaRate, setTvaRate] = useState(DEFAULT_TVA_RATE);
  const [applyRsps, setApplyRsps] = useState(false);
  const [rspsRate, setRspsRate] = useState(DEFAULT_RSPS_RATE);
  const [printOption, setPrintOption] = useState("1");
  const { products } = useCatalogue();
  const [payments, setPayments] = useState([]);
  const [amountReceived, setAmountReceived] = useState("");
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const showToast = useCallback((message, type = "success", title) => {
    setToast({ message, type, title });
  }, []);

  const resetForm = useCallback((data, companyPrintOption) => {
    setInvoiceType(data.type || "FACTURE");
    setInvoiceNumber(data.number || "");
    setInvoiceDate(data.date || "");
    setDueDate(data.dueDate || "");
    setInvoiceStatus(getStatus(data));
    setPayments(getPaymentEntries(data));
    setAmountReceived("");
    setPaymentDate(todayISO());
    setPaymentMethod(data.paymentMethod || "Espèces");
    setSelectedClientId(data.clientId || "");
    setInvoiceTitle(data.title || "");
    setNotes(data.notes || "");
    setItems((data.items || []).map((item) => ({ ...item, id: item.id ?? generateItemId() })));
    setMainOeuvre(data.mainOeuvre || 0);
    setRemise(data.remise || 0);
    setApplyTva(data.hasTva ?? false);
    setTvaRate(data.tvaRate ?? DEFAULT_TVA_RATE);
    setApplyRsps(data.applyRsps ?? data.hasRsps ?? false);
    setRspsRate(data.rspsRate ?? DEFAULT_RSPS_RATE);
    setPrintOption(data.printOption || companyPrintOption || "1");
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) { router.push("/login"); return; }
      setCurrentUser(user);
      try {
        const custSnap = await getDocs(collection(db, "users", user.uid, "customers"));
        setCustomers(custSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        const docRef = doc(db, "users", user.uid, "invoices", id);
        const docSnap = await getDoc(docRef);
        const compSnap = await getDoc(doc(db, "users", user.uid, "settings", "company"));
        const compData = compSnap.exists() ? compSnap.data() : {};
        setCompany(compData);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setInvoice({ id: docSnap.id, ...data });
          resetForm(data, compData.printOption);
        } else { router.push("/factures"); }
      } catch (error) {
        console.error("Erreur :", error);
        showToast("Impossible de charger le document.", "error");
      } finally { setIsLoading(false); }
    });
    return () => unsubscribe();
  }, [id, router, showToast, resetForm]);

  const totals = computeTotals({ items, mainOeuvre, remise, applyTva, tvaRate, applyRsps, rspsRate });
  const { totalAchat, remise: montantRemise, totalHorsTaxe, tvaAmount, totalTtc, rspsAmount, netAPayer } = totals;
  const receivedSoFar = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const handleAddItem = () => setItems([...items, { id: generateItemId(), description: "", quantity: 1, unitPrice: 0 }]);
  const handleRemoveItem = (itemId) => items.length > 1 && setItems(items.filter((i) => i.id !== itemId));
  const handleItemChange = (itemId, field, value) => setItems(items.map((i) => i.id === itemId ? { ...i, [field]: value } : i));

  const handleDescriptionChange = (itemId, value) => setItems(items.map((i) => i.id === itemId ? describeLine(i, value, products) : i));

  const currentCustomer = customers.find((c) => c.id === (selectedClientId || invoice?.clientId));
  const clientNifDisplay = currentCustomer?.taxId || currentCustomer?.nif || invoice?.clientNif || invoice?.taxId || "N/A";

  const handleStartEdit = () => {
    if (isExpired) {
      showToast("Abonnement expiré. Modification impossible.", "error");
      return;
    }
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    resetForm(invoice, company.printOption);
    setIsEditing(false);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (isExpired) {
      showToast("Abonnement expiré. Enregistrement impossible.", "error");
      return;
    }
    if (Number(remise) > totalAchat + totals.mainOeuvre) {
      showToast("La remise dépasse le total.", "error");
      return;
    }
    setIsSaving(true);
    const selectedCustomer = customers.find((c) => c.id === selectedClientId);
    try {
      const docRef = doc(db, "users", currentUser.uid, "invoices", id);
      const payment = invoiceType === "PROFORMA"
        ? { status: invoiceStatus === STATUS.CANCELLED ? STATUS.CANCELLED : STATUS.PENDING, payments: [], paymentDate: "", paymentMethod: "" }
        : resolvePayments({ status: invoiceStatus, payments, net: netAPayer, date: paymentDate, method: paymentMethod, amountReceived });
      const updatedData = {
        type: invoiceType, number: invoiceNumber, title: invoiceTitle.trim(),
        notes: notes.trim(),
        ...payment,
        clientId: selectedClientId,
        clientName: selectedCustomer?.name || selectedCustomer?.businessName || invoice.clientName,
        clientNif: selectedCustomer?.taxId || selectedCustomer?.nif || "",
        taxId: selectedCustomer?.taxId || "",
        clientAddress: selectedCustomer?.address || "",
        clientPhone: selectedCustomer?.phone || "",
        clientEmail: selectedCustomer?.email || "",
        date: invoiceDate, dueDate: invoiceType === "PROFORMA" ? "" : dueDate, items, mainOeuvre: totals.mainOeuvre, remise: montantRemise,
        totalBrut: totalAchat, totalAchat, totalHt: totalHorsTaxe, totalHorsTaxe, tvaAmount, tvaRate: Number(tvaRate), totalTtc,
        hasTva: applyTva, applyRsps, hasRsps: applyRsps, rspsRate: Number(rspsRate), rspsAmount, netAPayer, printOption,
      };
      await saveInvoice(currentUser.uid, docRef, updatedData, { previousNumber: invoice.number });
      const saved = { ...invoice, ...updatedData };
      setInvoice(saved);
      resetForm(saved, company.printOption);
      setIsEditing(false);
      showToast("Le document a été mis à jour.", "success");
    } catch (error) {
      console.error(error);
      showToast(error instanceof DuplicateNumberError ? error.message : "La mise à jour a échoué. Réessayez.", "error");
    } finally { setIsSaving(false); }
  };

  const handleDeleteClick = () => {
    if (isExpired) {
      showToast("Abonnement expiré. Suppression impossible.", "error");
      return;
    }
    if (!canDelete(invoice)) {
      showToast("Cette facture a reçu un paiement : passez-la en « Annulée » au lieu de la supprimer.", "error");
      return;
    }
    setConfirmingDelete(true);
  };

  const handleDelete = async () => {
    if (isExpired) return;
    setIsDeleting(true);
    try {
      await deleteInvoice(currentUser.uid, invoice);
      router.push("/factures");
    } catch (error) {
      console.error(error);
      showToast("La suppression a échoué. Réessayez.", "error");
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const docLabel = invoice?.type === "PROFORMA" ? "Proforma" : "Facture";
  const pdfFilename = `${docLabel}_${invoice?.number || ""}.pdf`;

  const buildPdf = () => {
    const client = customers.find((c) => c.id === invoice.clientId);
    const paid = getStatus(invoice) === STATUS.PAID;
    return createInvoicePdf({
      isProforma: invoice.type === "PROFORMA",
      number: invoice.number, date: invoice.date, dueDate: invoice.dueDate, title: invoice.title, notes: invoice.notes,
      client: {
        name: invoice.clientName,
        nif: invoice.clientNif || invoice.taxId || client?.taxId || client?.nif,
        address: invoice.clientAddress || client?.address,
        phone: invoice.clientPhone || client?.phone,
      },
      items: invoice.items || [], totals, applyTva, tvaRate, applyRsps, rspsRate,
      paymentText: paid
        ? `Réglé par ${invoice.paymentMethod || "Espèces"}${invoice.paymentDate ? ` le ${new Date(invoice.paymentDate).toLocaleDateString("fr-FR")}` : ""}`
        : "",
      printOption: printOption || invoice.printOption || "1",
      company,
    });
  };

  const getPdfBlob = async () => (await buildPdf()).output("blob");

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      (await buildPdf()).save(pdfFilename);
    } catch (error) {
      console.error("Erreur PDF:", error);
      showToast("Impossible de créer le PDF. Réessayez.", "error");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = async () => {
    setIsGeneratingPdf(true);
    try {
      if (printPdf(await buildPdf(), pdfFilename) === "download") {
        showToast("Ouvrez le PDF téléchargé puis choisissez « Imprimer ».", "success", "PDF prêt");
      }
    } catch (error) {
      console.error("Erreur impression :", error);
      showToast("Impossible de préparer l'impression.", "error");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Ctrl+P / Cmd+P imprime aussi le PDF, pas la page affichée
  useEffect(() => {
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "p" || isEditing || !invoice) return;
      event.preventDefault();
      handlePrint();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleOpenShare = () => {
    if (isEditing) { showToast("Enregistrez vos modifications avant de partager.", "error"); return; }
    setShowShare(true);
  };

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin h-12 w-12 border-t-2 border-blue-600 rounded-full"></div>
    </div>
  );
  if (!invoice) return null;

  const brandColor = company.primaryColor || "#2563eb";
  const stampSignatureUrl = company.stampSignatureUrl || "";
  const montantArrete = netAPayer;
  const savedStatus = getStatus(invoice);
  const late = daysLate(invoice);
  const currentStatusBadge = late ? { label: `🔴 En retard de ${late} j`, style: "bg-red-100 text-red-700" } : getStatusBadge(savedStatus);
  const isProforma = invoice.type === "PROFORMA";
  const savedPayments = getPaymentEntries(invoice);
  const activePrintOption = printOption || invoice.printOption || "1";

  const shareSubject = `${docLabel} N° ${invoice.number} - ${company.companyName || ""}`.trim();
  const shareMessage =
    `Bonjour ${invoice.clientName || "cher client"},\n\n` +
    `Veuillez trouver ci-joint la ${docLabel.toLowerCase()} N° ${invoice.number} ` +
    `d'un montant de ${montantArrete.toLocaleString("fr-FR")} F CFA, datée du ${invoice.date ? new Date(invoice.date).toLocaleDateString("fr-FR") : ""}.\n\n` +
    `Cordialement,\n${company.companyName || ""}${company.phone ? `\n${company.phone}` : ""}`;

  const watermarkStyle = { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", opacity: 0.08, userSelect: "none", zIndex: 0 };
  const watermarkImgStyle = { width: "60%", maxWidth: "320px", objectFit: "contain", filter: "grayscale(100%)" };

  const paymentInfoNode = savedStatus === STATUS.PAID ? (
    <p className="border border-green-500 text-green-700 px-2 py-1 rounded inline-block font-bold text-[9px] print:text-[8px]">
      ✓ Réglé par {invoice.paymentMethod || "Espèces"} le{" "}
      {invoice.paymentDate ? new Date(invoice.paymentDate).toLocaleDateString("fr-FR") : new Date().toLocaleDateString("fr-FR")}
    </p>
  ) : null;

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-900 pb-16">
      <style>{`
        :root { color-scheme: light; }
        * { color-adjust: exact; }
        @keyframes toastIn { from { transform: translateY(12px) scale(0.98); opacity: 0; } to { transform: translateY(0) scale(1); opacity: 1; } }
        .animate-toast-in { animation: toastIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes toastProgress { from { width: 100%; } to { width: 0%; } }
        .animate-toast-progress { animation: toastProgress ${TOAST_DURATION}ms linear forwards; }

        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          @page { size: A4 portrait; margin: 0 !important; }
          html, body { width: 210mm !important; margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
          .print-hidden { display: none !important; }
          #invoice-printable-container {
            width: 210mm !important; min-height: 297mm !important;
            box-sizing: border-box !important;
            padding: 4mm 12mm 6mm 12mm !important; margin: 0 !important;
            border-radius: 0 !important; border: none !important; box-shadow: none !important;
            display: flex !important; flex-direction: column !important; min-height: 296mm !important;
          }
          .invoice-signature-wrapper { margin-top: auto !important; }
          .invoice-content { position: relative !important; }
          .header-option2 { display: flex !important; flex-direction: row !important; justify-content: space-between !important; align-items: flex-start !important; border-bottom: 2px solid ${brandColor} !important; padding-bottom: 4px !important; margin-bottom: 4px !important; position: relative !important; z-index: 10 !important; gap: 12px !important; flex-wrap: nowrap !important; width: 100% !important; }
          .header-option2-left { display: flex !important; flex-direction: row !important; align-items: center !important; gap: 8px !important; flex: 0 0 auto !important; min-width: 0 !important; }
          .header-option2-right { text-align: left !important; flex: 1 1 auto !important; padding-left: 12px !important; min-width: 0 !important; max-width: 240px !important; margin-left: auto !important; }
          .logo-img-option2 { height: 80px !important; width: auto !important; max-width: 150px !important; object-fit: contain !important; display: block !important; flex-shrink: 0 !important; }
          .header-grid-option1 { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 14px !important; border-bottom: 1px solid #1f2937 !important; padding-bottom: 1mm !important; margin-bottom: 0 !important; position: relative !important; z-index: 10 !important; align-items: center !important; }
          .logo-container-option1 { display: flex !important; align-items: center !important; justify-content: center !important; height: 210px !important; width: 100% !important; overflow: hidden !important; flex-shrink: 0 !important; }
          .logo-img-option1 { height: 210px !important; width: auto !important; max-width: 420px !important; object-fit: contain !important; display: block !important; flex-shrink: 0 !important; }

          .invoice-signature { margin-bottom: 3mm !important; }
          .invoice-footer { margin-top: 2mm !important; padding-bottom: 1mm !important; }
          .stamp-signature-img { max-width: 160px !important; max-height: 80px !important; object-fit: contain !important; display: block !important; }
          .invoice-title-row { display: block !important; }
          .invoice-notes-box { display: block !important; margin-top: 3px !important; padding: 3px 6px !important; }
        }
      `}</style>

      <Toast toast={toast} onClose={() => setToast(null)} />

      {isExpired && (
        <div className="print-hidden bg-red-600 text-white px-4 py-3 text-center text-sm font-bold flex items-center justify-center gap-4">
          <span>🔒 Abonnement expiré — Modification et suppression désactivées.</span>
          <Link href="/settings" className="bg-white text-red-600 px-3 py-1 rounded-lg text-xs font-bold hover:bg-red-50">
            Renouveler →
          </Link>
        </div>
      )}

      {/* HEADER */}
      <header className="print-hidden min-h-[5rem] bg-white border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between p-4 md:px-8 sticky top-0 z-10 shadow-sm gap-4">
        <div className="flex flex-wrap items-center gap-2 md:gap-4">
          <Link href="/factures" className="px-3 py-2 md:py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors">
            &larr; <span className="hidden sm:inline">Retour</span>
          </Link>
          <h1 className="text-lg md:text-xl font-bold truncate max-w-[200px] sm:max-w-xs">
            {isProforma ? "Proforma" : "Facture"} {invoice.number}
          </h1>
          <span className={`px-2 py-1 md:px-3 md:py-1 rounded-full text-[10px] md:text-xs font-bold whitespace-nowrap ${currentStatusBadge.style}`}>
            {currentStatusBadge.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:gap-3 w-full md:w-auto">
          {!isEditing ? (
            <>
              <button
                onClick={handleStartEdit}
                disabled={isExpired}
                className={`flex-1 md:flex-none px-3 md:px-4 py-2 text-white rounded-xl text-sm font-medium transition-colors
                  ${isExpired
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-gray-800 hover:bg-gray-700"
                  }`}
              >
                {isExpired ? "🔒 Modifier" : "Modifier"}
              </button>

              <button
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf}
                className="flex-1 md:flex-none px-3 md:px-4 py-2 text-white rounded-xl text-sm font-medium shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ backgroundColor: brandColor }}
              >
                {isGeneratingPdf && <span className="inline-block h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                {isGeneratingPdf ? "Génération..." : "Télécharger PDF"}
              </button>

              <button
                onClick={handlePrint}
                className="flex-1 md:flex-none px-3 md:px-4 py-2 rounded-xl text-sm font-medium bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Imprimer
              </button>

              <button
                onClick={handleOpenShare}
                className="flex-1 md:flex-none px-3 md:px-4 py-2 rounded-xl text-sm font-medium bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 flex items-center justify-center gap-1.5"
              >
                📤 <span>Partager</span>
              </button>
              <Link
                href={`/factures/nouvelle?copie=${id}`}
                className="flex-1 md:flex-none text-center px-3 md:px-4 py-2 rounded-xl text-sm font-medium bg-gray-100 hover:bg-gray-200 text-gray-800"
              >
                Dupliquer
              </Link>

              {getRemainingAmount(invoice) > 0 && (
                <button
                  onClick={() => setShowReminder(true)}
                  className="flex-1 md:flex-none px-3 md:px-4 py-2 rounded-xl text-sm font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200"
                >
                  🔔 Relancer
                </button>
              )}

              {!confirmingDelete ? (
                <button
                  onClick={handleDeleteClick}
                  disabled={isExpired}
                  className={`flex-1 md:flex-none px-3 py-2 text-sm font-medium rounded-xl transition-colors
                    ${isExpired
                      ? "text-gray-300 cursor-not-allowed"
                      : "text-red-600 hover:bg-red-50"
                    }`}
                >
                  Supprimer
                </button>
              ) : (
                <div className="flex items-center gap-2 w-full md:w-auto bg-red-50 border border-red-200 rounded-xl px-2 py-1">
                  <span className="text-xs text-red-700 font-medium hidden sm:inline">Confirmer ?</span>
                  <button
                    onClick={handleDelete}
                    disabled={isDeleting || isExpired}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {isDeleting ? "..." : "Oui, supprimer"}
                  </button>
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    disabled={isDeleting}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-200 hover:bg-gray-300"
                  >
                    Annuler
                  </button>
                </div>
              )}
            </>
          ) : (
            <button
              onClick={handleCancelEdit}
              className="w-full md:w-auto px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-xl text-sm font-medium transition-colors"
            >
              Annuler
            </button>
          )}
        </div>
      </header>

      {!isEditing && savedPayments.length > 0 && (
        <div className="print-hidden max-w-3xl mx-4 md:mx-auto mt-4 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-xl text-sm shadow-sm">
          <p className="font-bold mb-1">Encaissements</p>
          <ul className="space-y-0.5">
            {savedPayments.map((p, index) => (
              <li key={p.id ?? index} className="flex justify-between gap-3">
                <span>{p.date ? new Date(p.date).toLocaleDateString("fr-FR") : "—"} · {p.method || "Espèces"}</span>
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <span className="font-semibold">{Number(p.amount).toLocaleString("fr-FR")} F CFA</span>
                  <button
                    type="button"
                    onClick={() => downloadReceipt({ invoice, index, company }).catch((error) => { console.error("Erreur reçu :", error); showToast("Impossible de créer le reçu.", "error"); })}
                    className="underline font-bold"
                  >
                    Reçu
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <main id="invoice-printable-container" className="max-w-3xl mx-4 md:mx-auto mt-6 bg-white rounded-2xl shadow-sm border border-gray-200 px-4 pt-2 pb-4 md:px-6 md:pt-2 md:pb-6 print:m-0 print:rounded-none print:border-none print:shadow-none">
        {!isEditing ? (
          <>
            <div className="invoice-content relative bg-white">
              {company.logoUrl && (
                <div style={watermarkStyle}>
                  <img src={company.logoUrl} alt="" crossOrigin="anonymous" style={watermarkImgStyle} />
                </div>
              )}

              {/* EN-TÊTE */}
              {activePrintOption === "2"
                ? <HeaderOption2 companyData={company} brandColor={brandColor} />
                : (
                  <div className="header-grid-option1" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", borderBottom: "1px solid #1f2937", paddingBottom: "8px", marginBottom: "0", position: "relative", zIndex: 10, alignItems: "center" }}>
                    <div className="logo-container-option1" style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "210px", width: "100%", overflow: "hidden", flexShrink: 0 }}>
                      {company.logoUrl
                        ? <img src={company.logoUrl} alt="Logo" crossOrigin="anonymous" className="logo-img-option1" style={{ height: "210px", width: "auto", maxWidth: "100%", objectFit: "contain", display: "block" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
                        : <span style={{ fontSize: "22px", fontWeight: "900", color: "#1f2937", letterSpacing: "0.05em" }}>{company.companyName || "LOGO"}</span>
                      }
                    </div>
                    <div style={{ borderLeft: `4px solid ${brandColor}`, paddingLeft: "12px", display: "flex", flexDirection: "column", justifyContent: "center", alignSelf: "center" }}>
                      <p style={{ fontWeight: "700", textTransform: "uppercase", fontSize: "11px", color: brandColor, margin: "0 0 4px 0" }}>Nos Services</p>
                      <p style={{ fontSize: "11px", color: "#4b5563", whiteSpace: "pre-line", lineHeight: "1.5", margin: 0 }}>{company.services}</p>
                    </div>
                  </div>
                )
              }

              {/* N° FACTURE + DATE */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mt-1.5 print:mt-1 relative z-10 gap-2">
                <div className="text-white px-3 py-1.5 print:py-1 rounded font-bold text-xs shadow-sm w-full sm:w-auto text-center sm:text-left" style={{ backgroundColor: brandColor }}>
                  {isProforma ? "PROFORMA" : "FACTURE"} N° {invoice.number} / {company.companyName || "Société"} / {new Date(invoice.date).getFullYear() || new Date().getFullYear()}
                </div>
                <div className="w-full sm:w-auto text-right italic text-xs font-medium">
                  {company.city ? `${company.city}, le ` : "Fait le "}{new Date(invoice.date).toLocaleDateString("fr-FR")}
                </div>
              </div>

              {/* BLOC CLIENT */}
              <div className="flex justify-end relative z-10 mt-1.5 print:mt-1">
                {!isProforma && invoice.dueDate && <p className="mr-auto text-xs print:text-[10px] font-bold">Échéance : {new Date(invoice.dueDate).toLocaleDateString("fr-FR")}</p>}
                <div className="w-[300px] max-w-full border border-gray-300 bg-gray-100 p-2 text-[11px] print:text-[10px] space-y-0.5 rounded-lg shadow-sm">
                  <p className="font-bold text-gray-900">DOIT : {invoice.clientName}</p>
                  <p className="text-gray-700">NIF : {clientNifDisplay}</p>
                  <p className="text-gray-700">Adresse : {invoice.clientAddress || currentCustomer?.address || "N/A"}</p>
                  <p className="text-gray-700">Tel : {invoice.clientPhone || currentCustomer?.phone || "---"}</p>
                </div>
              </div>

              {/* TITRE OPTIONNEL */}
              {invoice.title && invoice.title.trim() && (
                <div className="invoice-title-row relative z-10 mt-2" style={{ textAlign: "left", padding: "4px 8px", background: `${brandColor}12`, borderLeft: `3px solid ${brandColor}`, borderRadius: "2px" }}>
                  <span style={{ fontWeight: "700", fontSize: "11px", color: brandColor, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    {invoice.title.trim()}
                  </span>
                </div>
              )}

              {/* TABLEAU */}
              <div className="relative z-10 mt-2 print:mt-1.5 overflow-x-auto print:overflow-visible">
                <table className="w-full text-left text-[10px] print:text-[9px] border-collapse border border-gray-400 bg-white">
                  <thead>
                    <tr className="bg-gray-200 border border-gray-400 text-gray-800 font-bold">
                      <th className="p-1.5 print:p-1 border border-gray-400">Descriptions</th>
                      <th className="p-1.5 print:p-1 border border-gray-400 text-center w-12 print:w-8">Qté</th>
                      <th className="p-1.5 print:p-1 border border-gray-400 text-right w-24 print:w-20">Pu</th>
                      <th className="p-1.5 print:p-1 border border-gray-400 text-right w-28 print:w-24">Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items?.map((item, idx) => (
                      <tr key={item.id ?? idx} className="border border-gray-300">
                        <td className="p-1.5 print:p-1 border border-gray-300 break-words">{item.description}</td>
                        <td className="p-1.5 print:p-1 border border-gray-300 text-center">{item.quantity}</td>
                        <td className="p-1.5 print:p-1 border border-gray-300 text-right whitespace-nowrap">{Number(item.unitPrice).toLocaleString("fr-FR")}</td>
                        <td className="p-1.5 print:p-1 border border-gray-300 text-right font-medium whitespace-nowrap">{lineAmount(item).toLocaleString("fr-FR")}</td>
                      </tr>
                    ))}
                    <tr className="border border-gray-400 font-bold bg-gray-50">
                      <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right">TOTAL GENERAL</td>
                      <td className="p-1.5 print:p-1 border border-gray-400 text-right whitespace-nowrap">{totalAchat.toLocaleString("fr-FR")}</td>
                    </tr>
                    {totals.mainOeuvre > 0 && (
                      <tr className="border border-gray-400 font-bold bg-gray-50">
                        <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right">MAIN D'OEUVRE</td>
                        <td className="p-1.5 print:p-1 border border-gray-400 text-right whitespace-nowrap">{totals.mainOeuvre.toLocaleString("fr-FR")}</td>
                      </tr>
                    )}
                    {montantRemise > 0 && (
                      <tr className="border border-gray-400 font-bold bg-gray-50">
                        <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right text-red-600">REMISE</td>
                        <td className="p-1.5 print:p-1 border border-gray-400 text-right text-red-600 whitespace-nowrap">- {montantRemise.toLocaleString("fr-FR")}</td>
                      </tr>
                    )}
                    <tr className="border border-gray-400 font-bold bg-gray-100">
                      <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right">TOTAL HORS TAXE</td>
                      <td className="p-1.5 print:p-1 border border-gray-400 text-right whitespace-nowrap">{totalHorsTaxe.toLocaleString("fr-FR")}</td>
                    </tr>
                    {applyTva && (
                      <tr className="border border-gray-400 font-bold bg-gray-50">
                        <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right">TVA ({tvaRate}%)</td>
                        <td className="p-1.5 print:p-1 border border-gray-400 text-right whitespace-nowrap">{tvaAmount.toLocaleString("fr-FR")}</td>
                      </tr>
                    )}
                    <tr className="border border-gray-400 font-extrabold bg-gray-200">
                      <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right">MONTANT TTC</td>
                      <td className="p-1.5 print:p-1 border border-gray-400 text-right whitespace-nowrap">{totalTtc.toLocaleString("fr-FR")}</td>
                    </tr>
                    {applyRsps && (
                      <tr className="border border-gray-400 font-bold bg-gray-50">
                        <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right text-red-600">RSPS ({rspsRate}%)</td>
                        <td className="p-1.5 print:p-1 border border-gray-400 text-right text-red-600 whitespace-nowrap">- {rspsAmount.toLocaleString("fr-FR")}</td>
                      </tr>
                    )}
                    {applyRsps && (
                      <tr className="border border-gray-400 font-extrabold bg-gray-300">
                        <td colSpan="3" className="p-1.5 print:p-1 border border-gray-400 text-right">NET À PAYER</td>
                        <td className="p-1.5 print:p-1 border border-gray-400 text-right whitespace-nowrap">{netAPayer.toLocaleString("fr-FR")}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="text-[10px] print:text-[9px] italic font-medium relative z-10 pt-1">
                Arrêté à la somme de : <br className="block md:hidden" />
                <span className="font-bold underline">{numberToWords(montantArrete)}</span>
              </div>

              {/* ENCADRÉ NOTES / CONDITIONS */}
              {invoice.notes && invoice.notes.trim() && (
                <div className="invoice-notes-box relative z-10 mt-2 p-2 print:mt-1 print:p-1.5 rounded-lg border border-dashed border-gray-400 bg-amber-50">
                  <p className="text-[9px] print:text-[8px] font-bold text-gray-700 uppercase mb-0.5 tracking-wide">📌 Remarques / Conditions</p>
                  <p className="text-[9px] print:text-[8px] text-gray-700 whitespace-pre-line leading-snug">{invoice.notes.trim()}</p>
                </div>
              )}
            </div>

            <div className="invoice-signature-wrapper">
              <div className="invoice-signature mt-4 print:mt-0">
                <SignatureBlock stampSignatureUrl={stampSignatureUrl} paymentInfo={paymentInfoNode} signer={signatureLabels(company)} />
              </div>
              <div className="invoice-footer mt-4 print:mt-0">
                <div className="w-full border-t-2 pt-1.5 print:pt-1 text-[9px] print:text-[8px] text-center text-gray-600 bg-white" style={{ borderColor: brandColor }}>
                  <p className="font-bold text-gray-900 text-[10px] print:text-[9px] mb-0.5">{company.companyName}</p>
                  <div className="flex justify-center gap-x-2 gap-y-0 flex-wrap font-medium">
                    {company.address && <span>📍 {company.address}</span>}
                    {company.phone && <span>📞 {company.phone}</span>}
                    {company.email && <span>✉️ {company.email}</span>}
                    {company.website && <span>🌐 {company.website}</span>}
                  </div>
                  {company.bankAccount && <p className="font-bold text-gray-800 mt-0.5">🏦 Compte bancaire : {company.bankAccount}</p>}
                  <p className="tracking-tight mt-0.5">NIF : {company.nif || "---"} | RCCM : {company.rccm || "---"} | N° CNSS : {company.cnss || "---"}</p>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* FORMULAIRE D'ÉDITION */
          <form onSubmit={handleUpdate} className="space-y-6 pt-4">
            <h2 className="text-lg md:text-xl font-bold border-b pb-4">Modifier le document</h2>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Type de Document</label>
                <select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value)} disabled={payments.length > 0} className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="FACTURE">Facture</option>
                  <option value="PROFORMA">Proforma</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Client</label>
                <select value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)} className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none" required>
                  <option value="" disabled>Sélectionner un client</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name || c.businessName}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">N° Document</label>
                <input type="text" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Statut</label>
                <select value={invoiceStatus} onChange={(e) => setInvoiceStatus(e.target.value)} className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value={STATUS.PENDING}>En attente de règlement</option>
                  <option value={STATUS.PAID}>Payée</option>
                  <option value={STATUS.PARTIAL}>Partiellement payée</option>
                  <option value={STATUS.CANCELLED}>Annulée</option>
                </select>
              </div>
            </div>

            {invoiceType !== "PROFORMA" && (
              <div className="md:w-1/4">
                <label className="block text-sm font-semibold mb-1">Échéance</label>
                <input type="date" value={dueDate} min={invoiceDate} onChange={(e) => setDueDate(e.target.value)} className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Titre / Objet <span className="text-gray-400 font-normal text-xs">(optionnel)</span></label>
                <input type="text" value={invoiceTitle} onChange={(e) => setInvoiceTitle(e.target.value)} placeholder="Ex : Travaux de rénovation bureau..." className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none" maxLength={120} />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Mise en page de l'en-tête</label>
                <select value={printOption} onChange={(e) => setPrintOption(e.target.value)} className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="1">Option 1 — Classique (Logo grand + Services)</option>
                  <option value="2">Option 2 — Compact (Logo + Coordonnées + NIF/Services)</option>
                </select>
              </div>
            </div>

            {invoiceType !== "PROFORMA" && invoiceStatus !== STATUS.CANCELLED && (payments.length > 0 || invoiceStatus !== STATUS.PENDING) && (
              <div className="p-4 bg-green-50 rounded-xl border border-green-200 space-y-3">
                {invoiceStatus === STATUS.PENDING ? (
                  <p className="text-sm text-red-700 font-medium">
                    ⚠️ En enregistrant « En attente », les encaissements ({receivedSoFar.toLocaleString("fr-FR")} F CFA) seront effacés.
                  </p>
                ) : (
                  <>
                    {payments.map((p, index) => (
                      <div key={p.id ?? index} className="flex items-center justify-between gap-3 text-sm bg-white border rounded-lg px-3 py-2">
                        <span>{p.date ? new Date(p.date).toLocaleDateString("fr-FR") : "—"} · {p.method} · <strong>{Number(p.amount).toLocaleString("fr-FR")} F</strong></span>
                        <button type="button" onClick={() => setPayments(payments.filter((_, i) => i !== index))} className="text-red-600 text-xs font-bold">Retirer</button>
                      </div>
                    ))}
                    <p className="text-sm text-green-800">
                      Reçu : <strong>{receivedSoFar.toLocaleString("fr-FR")}</strong> sur {netAPayer.toLocaleString("fr-FR")} F CFA
                    </p>
                    {receivedSoFar < netAPayer && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {invoiceStatus === STATUS.PARTIAL && (
                          <div>
                            <label className="block text-sm font-semibold mb-1 text-green-800">Nouveau montant reçu</label>
                            <input type="number" min="1" max={netAPayer - receivedSoFar} value={amountReceived} onChange={(e) => setAmountReceived(e.target.value)} className="w-full p-3 border rounded-lg bg-white" required={payments.length === 0} />
                          </div>
                        )}
                        <div>
                          <label className="block text-sm font-semibold mb-1 text-green-800">Date de paiement</label>
                          <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="w-full p-3 border rounded-lg bg-white" required />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold mb-1 text-green-800">Moyen de paiement</label>
                          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full p-3 border rounded-lg bg-white">
                            <option value="Espèces">Espèces</option>
                            <option value="Virement bancaire">Virement bancaire</option>
                            <option value="Chèque">Chèque</option>
                            <option value="Mobile Money">Mobile Money</option>
                            <option value="Carte bancaire">Carte bancaire</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold mb-2">Lignes de prestations</label>
              <CatalogueSuggestions products={products} />
              {items.map((item) => (
                <div key={item.id} className="flex flex-col sm:flex-row gap-2 mb-4 sm:mb-2 items-start sm:items-center bg-gray-50 sm:bg-transparent p-3 sm:p-0 rounded-lg border sm:border-none">
                  <input type="text" list="catalogue" value={item.description} onChange={(e) => handleDescriptionChange(item.id, e.target.value)} className="w-full sm:flex-1 p-3 sm:p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Description" required />
                  <div className="flex w-full sm:w-auto gap-2 items-center">
                    <input type="number" min="0.01" step="any" value={item.quantity} onChange={(e) => handleItemChange(item.id, "quantity", e.target.value)} className="flex-1 sm:w-20 p-3 sm:p-2 border rounded-lg text-center" placeholder="Qté" required />
                    <input type="number" min="0" value={item.unitPrice} onChange={(e) => handleItemChange(item.id, "unitPrice", e.target.value)} className="flex-1 sm:w-32 p-3 sm:p-2 border rounded-lg text-right" placeholder="P.U" required />
                    {items.length > 1 && <button type="button" onClick={() => handleRemoveItem(item.id)} className="text-red-500 bg-red-100 px-4 py-3 rounded-lg font-bold">&times;</button>}
                  </div>
                </div>
              ))}
              <button type="button" onClick={handleAddItem} className="text-blue-600 bg-blue-50 w-full sm:w-auto p-3 rounded-lg text-sm font-bold mt-2">+ Ajouter une ligne</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Main d'œuvre (FCFA)</label>
                <input type="number" min="0" value={mainOeuvre} onChange={(e) => setMainOeuvre(e.target.value)} className="w-full p-3 border rounded-xl bg-gray-50" />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Remise (FCFA)</label>
                <input type="number" min="0" value={remise} onChange={(e) => setRemise(e.target.value)} className="w-full p-3 border rounded-xl bg-gray-50" />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-gray-50 rounded-xl border">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <input type="checkbox" id="tva" checked={applyTva} onChange={(e) => setApplyTva(e.target.checked)} className="w-6 h-6 sm:w-5 sm:h-5 accent-blue-600 rounded" />
                  <label htmlFor="tva" className="text-sm font-semibold cursor-pointer">Appliquer TVA</label>
                </div>
                {applyTva && (
                  <div className="flex items-center ml-2">
                    <input type="number" step="0.1" min="0" max="100" value={tvaRate} onChange={(e) => setTvaRate(e.target.value)} className="w-20 p-2 border rounded-lg text-center" />
                    <span className="ml-2 text-sm font-bold">%</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <input type="checkbox" id="rsps" checked={applyRsps} onChange={(e) => setApplyRsps(e.target.checked)} className="w-6 h-6 sm:w-5 sm:h-5 accent-blue-600 rounded" />
                  <label htmlFor="rsps" className="text-sm font-semibold cursor-pointer">Appliquer RSPS</label>
                </div>
                {applyRsps && (
                  <div className="flex items-center ml-2">
                    <input type="number" step="0.1" min="0" max="100" value={rspsRate} onChange={(e) => setRspsRate(e.target.value)} className="w-20 p-2 border rounded-lg text-center" />
                    <span className="ml-2 text-sm font-bold">%</span>
                  </div>
                )}
              </div>
            </div>

            {/* NOTES / CONDITIONS POUR LE CLIENT */}
            <div className="pt-4 border-t">
              <label className="block text-sm font-semibold mb-1">
                Notes / Conditions pour le client <span className="text-gray-400 font-normal text-xs">(optionnel)</span>
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Ex : 40% du montant doit être payé avant le démarrage du projet..."
                className="w-full p-3 border rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                maxLength={500}
              />
              <p className="text-[11px] text-gray-400 mt-1">Ce texte apparaîtra dans un encadré en bas du document, avant la signature.</p>
            </div>

            <div className="flex justify-end pt-4 border-t">
              <button
                type="submit"
                disabled={isSaving || isExpired}
                className="w-full md:w-auto px-6 py-3.5 md:py-2.5 font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isSaving && <span className="inline-block h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                {isSaving ? "Enregistrement..." : "Enregistrer les modifications"}
              </button>
            </div>
          </form>
        )}
      </main>

      {showReminder && (
        <ReminderModal
          invoice={invoice} company={company} onClose={() => setShowReminder(false)}
          phone={invoice.clientPhone || currentCustomer?.phone}
          email={invoice.clientEmail || currentCustomer?.email}
          client={currentCustomer}
        />
      )}

      <ShareModal
        open={showShare} onClose={() => setShowShare(false)}
        defaultPhone={invoice.clientPhone || currentCustomer?.phone || ""}
        defaultEmail={invoice.clientEmail || currentCustomer?.email || ""}
        defaultMessage={shareMessage} subject={shareSubject}
        filename={pdfFilename} getPdfBlob={getPdfBlob} showToast={showToast}
      />
    </div>
  );
}
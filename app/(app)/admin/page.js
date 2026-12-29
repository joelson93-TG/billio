"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection, getDocs, doc, getDoc, setDoc, addDoc, deleteDoc, updateDoc,
  query, orderBy, onSnapshot, serverTimestamp, increment, limit
} from "firebase/firestore";
import {
  ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject
} from "firebase/storage";
import { parsePhones } from "@/lib/phones";
import { auth, db, storage } from "@/firebase";
import { authedPost } from "@/lib/authedFetch";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";

// ============================================================
// --- Icônes SVG ---
// ============================================================
const IconOverview = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>;
const IconUsers = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
const IconPricing = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>;
const IconHelp = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const IconChat = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>;
const IconSend = () => <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" /></svg>;
const IconMenu = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>;
const IconClose = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>;
const IconRefresh = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>;
const IconImage = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>;
const IconArrowUp = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>;
const IconArrowDown = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>;
const IconUploadCloud = () => <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>;
const IconWhatsApp = ({ className = "w-4 h-4" }) => <svg className={className} fill="currentColor" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" /></svg>;
const IconMail = ({ className = "w-4 h-4" }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>;
const IconBan = ({ className = "w-4 h-4" }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>;
const IconUnban = ({ className = "w-4 h-4" }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const IconRobot = ({ className = "w-5 h-5" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3h6m-3-1v4m-7 5h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2v-8a2 2 0 012-2zm3 5h.01M15 14h.01M8 18h8" />
  </svg>
);
const IconWhatsAppGroup = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);
// ⭐ Icône du Journal des Envois (nouvelle)
const IconLogs = ({ className = "w-5 h-5" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);
const IconCheck = ({ className = "w-4 h-4" }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>;
const IconX = ({ className = "w-4 h-4" }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>;

// ============================================================
// --- Helpers ---
// ============================================================
const formatChatTime = (timestamp) => {
  if (!timestamp?.toDate) return "...";
  return timestamp.toDate().toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};
const formatLastRun = (timestamp) => {
  if (!timestamp?.toDate) return "Aucune exécution enregistrée";
  return timestamp.toDate().toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
// ⭐ Nouveau formatteur pour le journal (avec secondes, plus précis)
const formatLogTime = (timestamp) => {
  if (!timestamp?.toDate) return "À l'instant";
  return timestamp.toDate().toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
};
const isValidEmail = (email) => typeof email === "string" && email.includes("@");
const computeDaysLeft = (userData) => {
  const sub = userData.subscription || {};
  const endDateStr = userData.trialEndDate || userData.endDate;
  if (endDateStr) return Math.ceil((new Date(endDateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (sub.expiresAt) {
    const d = sub.expiresAt.toDate ? sub.expiresAt.toDate() : new Date(sub.expiresAt);
    return Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  }
  return typeof sub.daysLeft === "number" ? sub.daysLeft : 30;
};
const resolvePlan = (userData, sub, computedStatus) => {
  const plan = sub.plan || userData.plan || userData.subscriptionPlan || (sub.type ?? null);
  if (plan) return plan;
  return computedStatus === "active" ? "1month" : "Essai";
};

const DEFAULT_SYSTEM_PROMPT = `Tu es l'assistant virtuel de Billio, une plateforme de facturation en ligne pour entrepreneurs en Afrique de l'Ouest (Togo, Côte d'Ivoire, Sénégal).
CONTEXTE PRODUIT :
- Billio permet de créer des factures et proformas conformes aux normes OHADA
- TVA 18% et RSPS calculées automatiquement
- Suivi des paiements en temps réel
- Personnalisation avec logo, cachet et signature
- Essai gratuit de 14 jours, puis abonnement mensuel, semestriel ou annuel
RÈGLES DE COMPORTEMENT :
- Réponds toujours en français, de façon chaleureuse, concise et professionnelle (3-4 phrases maximum)
- Si tu ne sais pas répondre avec certitude, ou si la question concerne un remboursement, un bug technique précis, une réclamation, ou une négociation commerciale, réponds UNIQUEMENT par le texte : [ESCALATE]
- Ne donne jamais de prix exacts que tu n'es pas sûr à 100% — invite plutôt à consulter la page Tarifs
- Encourage l'utilisateur à consulter le Centre d'Aide pour les tutoriels vidéo si pertinent`;

const DEFAULT_ESCALATION_KEYWORDS = [
  "remboursement", "rembourser", "bug", "erreur système", "plainte",
  "urgent", "parler à un humain", "conseiller", "réclamation", "arnaque",
];

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================
export default function AdminDashboardPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [isSavingPricing, setIsSavingPricing] = useState(false);
  const [isSavingHelp, setIsSavingHelp] = useState(false);
  const [whatsappEnabled, setWhatsappEnabled] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState(null);
  const [sendingReminderTo, setSendingReminderTo] = useState(null);
  const [isSendingBulkReminder, setIsSendingBulkReminder] = useState(false);
  const [reminderStats, setReminderStats] = useState(null);
  const [testPhoneNumber, setTestPhoneNumber] = useState("");
  const [isTestingAfrimsg, setIsTestingAfrimsg] = useState(false);
  const [afrimsgTestResult, setAfrimsgTestResult] = useState(null);
  const [testEmailAddress, setTestEmailAddress] = useState("");
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [emailTestResult, setEmailTestResult] = useState(null);
  const [togglingUserStatus, setTogglingUserStatus] = useState(null);
  const [stats, setStats] = useState({ totalUsers: 0, activeUsers: 0, trialUsers: 0, expiredUsers: 0, totalRevenue: 0 });
  const [usersList, setUsersList] = useState([]);
  const [pricing, setPricing] = useState({ monthly: 12000, sixMonths: 60000, yearly: 100000 });
  const pricingRef = useRef(pricing);
  useEffect(() => { pricingRef.current = pricing; }, [pricing]);

  const [helpLinks, setHelpLinks] = useState({ whatsapp: "", facebook: "", tiktok: "", website: "", whatsappGroup: "" });
  const [tutorials, setTutorials] = useState([]);
  const [newTutorial, setNewTutorial] = useState({ title: "", embedUrl: "" });
  const [editingTutorial, setEditingTutorial] = useState(null);
  const [screenshots, setScreenshots] = useState([]);
  const [editingScreenshotId, setEditingScreenshotId] = useState(null);
  const [editingScreenshotUrl, setEditingScreenshotUrl] = useState("");
  const [isSavingScreenshotOrder, setIsSavingScreenshotOrder] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [selectedChatId, setSelectedChatId] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [totalUnreadMessages, setTotalUnreadMessages] = useState(0);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const chatUnsubRef = useRef(null);
  const [chatFilter, setChatFilter] = useState("all");
  const [isUpdatingChatAi, setIsUpdatingChatAi] = useState(false);

  const [aiConfig, setAiConfig] = useState({
    enabled: true,
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    escalationKeywords: DEFAULT_ESCALATION_KEYWORDS,
  });
  const [isSavingAi, setIsSavingAi] = useState(false);
  const [newKeyword, setNewKeyword] = useState("");

  // ⭐ NOUVEAU : Journal des envois (Logs)
  const [notificationLogs, setNotificationLogs] = useState([]);
  const [logsChannelFilter, setLogsChannelFilter] = useState("all");
  const [logsSearchTerm, setLogsSearchTerm] = useState("");

  // ── Authentification admin ──
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) { router.push("/login"); return; }
      if (user.email !== "admin@jblessconsulting.com") { router.push("/"); return; }
      setIsAdminVerified(true);
    });
    return () => unsubscribeAuth();
  }, [router]);

  // ── Grille tarifaire en TEMPS RÉEL ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const pricingDocRef = doc(db, "config", "pricing");
    const unsub = onSnapshot(pricingDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setPricing({ monthly: Number(data.monthly) || 12000, sixMonths: Number(data.sixMonths) || 60000, yearly: Number(data.yearly) || 100000 });
      }
    });
    return () => unsub();
  }, [isAdminVerified]);

  // ── Interrupteur WhatsApp (temps réel) ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const unsub = onSnapshot(doc(db, "config", "notifications"), (snap) => setWhatsappEnabled(snap.data()?.whatsappEnabled !== false));
    return () => unsub();
  }, [isAdminVerified]);

  const handleToggleWhatsapp = async () => {
    const enable = !whatsappEnabled;
    if (!confirm(enable ? "Réactiver l'envoi des messages WhatsApp ?" : "Désactiver WhatsApp ? Les rappels partiront uniquement par email.")) return;
    try {
      await setDoc(doc(db, "config", "notifications"), { whatsappEnabled: enable, updatedAt: new Date().toISOString() }, { merge: true });
    } catch (error) { alert(`❌ Erreur : ${error.message}`); }
  };

  // ── Statistiques rappel (temps réel) ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const statsRef = doc(db, "stats", "reminderRun");
    const unsub = onSnapshot(statsRef, (snap) => { if (snap.exists()) setReminderStats(snap.data()); }, (error) => { console.error("Erreur stats rappels :", error); });
    return () => unsub();
  }, [isAdminVerified]);

  // ⭐ NOUVEAU : Journal des envois en TEMPS RÉEL ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const q = query(collection(db, "notificationLogs"), orderBy("createdAt", "desc"), limit(200));
    const unsub = onSnapshot(q, (snapshot) => {
      setNotificationLogs(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (error) => { console.error("Erreur journal notifications :", error); });
    return () => unsub();
  }, [isAdminVerified]);

  // ── Config Assistant IA en TEMPS RÉEL ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const unsub = onSnapshot(doc(db, "settings", "ai_assistant"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setAiConfig({
          enabled: data.enabled ?? true,
          systemPrompt: data.systemPrompt || DEFAULT_SYSTEM_PROMPT,
          escalationKeywords: Array.isArray(data.escalationKeywords) && data.escalationKeywords.length ? data.escalationKeywords : DEFAULT_ESCALATION_KEYWORDS,
        });
      }
    }, (error) => { console.error("Erreur config IA :", error); });
    return () => unsub();
  }, [isAdminVerified]);

  // ── Diaporama Landing Page en TEMPS RÉEL ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const q = query(collection(db, "screenshots"), orderBy("order", "asc"));
    const unsub = onSnapshot(q, (snapshot) => { setScreenshots(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))); }, (error) => { console.error("Erreur screenshots :", error); });
    return () => unsub();
  }, [isAdminVerified]);

  // ── Utilisateurs & statistiques en TEMPS RÉEL ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const usersCollRef = collection(db, "users");
    const unsub = onSnapshot(usersCollRef, async (snapshot) => {
      try {
        let total = 0, active = 0, trial = 0, expired = 0, revenue = 0;
        const currentPricing = pricingRef.current;
        const loadedUsers = await Promise.all(
          snapshot.docs.map(async (userDoc) => {
            const userData = userDoc.data();
            const sub = userData.subscription || {};
            let companyData = {};
            try {
              const companySnap = await getDoc(doc(db, "users", userDoc.id, "settings", "company"));
              companyData = companySnap.exists() ? companySnap.data() : {};
            } catch (e) { companyData = {}; }
            const daysLeft = computeDaysLeft(userData);
            let computedStatus = userData.subscriptionStatus || sub.status || "trial";
            if (userData.forceDisabled) { computedStatus = "disabled"; }
            else if (computedStatus !== "expired" && daysLeft <= 0) { computedStatus = "expired"; }
            const resolvedPlan = resolvePlan(userData, sub, computedStatus);
            return {
              uid: userDoc.id,
              email: userData.email || companyData.email || "Non renseigné",
              phone: userData.whatsappNumber || companyData.phone || userData.phone || "",
              companyName: companyData.companyName || userData.businessName || "Entreprise non configurée",
              status: computedStatus,
              plan: resolvedPlan,
              daysLeft,
              totalPaid: userData.totalPaid || userData.lastPaymentAmount || 0,
              lastReminderChannel: userData.lastReminderChannel || null,
              forceDisabled: userData.forceDisabled || false,
            };
          })
        );
        loadedUsers.forEach((u) => {
          total++;
          if (u.status === "active") active++;
          else if (u.status === "trial") trial++;
          else if (u.status !== "disabled") expired++;
          if (u.totalPaid > 0) { revenue += u.totalPaid; }
          else if (u.status === "active") {
            if (u.plan === "1year") revenue += Number(currentPricing.yearly);
            else if (u.plan === "6months") revenue += Number(currentPricing.sixMonths);
            else revenue += Number(currentPricing.monthly);
          }
        });
        setStats({ totalUsers: total, activeUsers: active, trialUsers: trial, expiredUsers: expired, totalRevenue: revenue });
        setUsersList(loadedUsers);
        setLastSyncAt(new Date());
      } catch (error) { console.error("Erreur snapshot utilisateurs :", error); }
      finally { setIsLoading(false); }
    }, (error) => { console.error("Erreur écoute utilisateurs :", error); setIsLoading(false); });
    return () => unsub();
  }, [isAdminVerified]);

  useEffect(() => { if (!isAdminVerified) return; loadHelpCenterData(); }, [isAdminVerified]);

  // ── Conversations en TEMPS RÉEL ──
  useEffect(() => {
    if (!isAdminVerified) return;
    const q = query(collection(db, "chats"), orderBy("lastMessageAt", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const convs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setConversations(convs);
      const total = convs.reduce((sum, c) => sum + (c.unreadByAdmin || 0), 0);
      setTotalUnreadMessages(total);
    });
    return () => unsub();
  }, [isAdminVerified]);

  // ── Messages de la conversation sélectionnée ──
  useEffect(() => {
    if (chatUnsubRef.current) { chatUnsubRef.current(); chatUnsubRef.current = null; }
    if (!selectedChatId) { setChatMessages([]); return; }
    setChatMessages([]);
    const q = query(collection(db, "chats", selectedChatId, "messages"), orderBy("timestamp", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setChatMessages(msgs);
    });
    chatUnsubRef.current = unsub;
    updateDoc(doc(db, "chats", selectedChatId), { unreadByAdmin: 0 }).catch(() => {});
    return () => { if (chatUnsubRef.current) { chatUnsubRef.current(); chatUnsubRef.current = null; } };
  }, [selectedChatId]);

  // ── Scroll automatique ──
  useEffect(() => {
    if (chatMessages.length === 0) return;
    const raf = requestAnimationFrame(() => {
      if (messagesEndRef.current) { messagesEndRef.current.scrollIntoView({ behavior: "smooth" }); }
    });
    return () => cancelAnimationFrame(raf);
  }, [chatMessages]);

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  // ⭐ NOUVEAU : Fonction utilitaire pour écrire un log dans Firestore
  const logNotification = async (entry) => {
    try {
      await addDoc(collection(db, "notificationLogs"), {
        ...entry,
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      console.error("Erreur enregistrement log notification :", e);
    }
  };

  const handleToggleUserDisabled = async (user) => {
    const action = user.forceDisabled ? "réactiver" : "désactiver";
    if (!confirm(`Voulez-vous vraiment ${action} le compte de "${user.companyName}" ?\n\n${user.forceDisabled ? "L'utilisateur pourra à nouveau accéder à son compte." : "L'utilisateur ne pourra plus accéder à son compte jusqu'à réactivation."}`)) return;
    setTogglingUserStatus(user.uid);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        forceDisabled: !user.forceDisabled,
        forceDisabledAt: !user.forceDisabled ? serverTimestamp() : null,
        forceDisabledReason: !user.forceDisabled ? "Désactivé par l'administrateur" : null,
      });
      alert(`✅ Compte de "${user.companyName}" ${user.forceDisabled ? "réactivé" : "désactivé"} avec succès.`);
    } catch (error) {
      console.error("Erreur désactivation utilisateur :", error);
      alert(`❌ Erreur : ${error.message}`);
    } finally { setTogglingUserStatus(null); }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedChatId) return;
    setIsSendingReply(true);
    try {
      await addDoc(collection(db, "chats", selectedChatId, "messages"), {
        text: replyText, senderId: "admin", isAdmin: true, isAI: false, timestamp: serverTimestamp(),
      });
      await setDoc(doc(db, "chats", selectedChatId), {
        lastMessage: replyText, lastMessageAt: serverTimestamp(), lastSenderIsAdmin: true,
        unreadByUser: increment(1), aiEnabled: false, needsHuman: false,
      }, { merge: true });
      setReplyText("");
    } catch (error) { console.error("Erreur envoi réponse :", error); }
    finally { setIsSendingReply(false); }
  };

  const handleTakeoverChat = async (chatId) => {
    if (!chatId) return;
    setIsUpdatingChatAi(true);
    try {
      await setDoc(doc(db, "chats", chatId), { aiEnabled: false, needsHuman: false }, { merge: true });
    } catch (error) { console.error("Erreur prise en main :", error); alert("Impossible de prendre la main sur cette conversation"); }
    finally { setIsUpdatingChatAi(false); }
  };

  const handleReenableAi = async (chatId) => {
    if (!chatId) return;
    setIsUpdatingChatAi(true);
    try {
      await setDoc(doc(db, "chats", chatId), { aiEnabled: true, needsHuman: false }, { merge: true });
    } catch (error) { console.error("Erreur réactivation IA :", error); alert("Impossible de réactiver l'IA sur cette conversation"); }
    finally { setIsUpdatingChatAi(false); }
  };

  const handleSaveAiConfig = async (e) => {
    e.preventDefault();
    setIsSavingAi(true);
    try {
      const keywords = (aiConfig.escalationKeywords || []).map((k) => String(k).trim()).filter(Boolean);
      await setDoc(doc(db, "settings", "ai_assistant"), {
        enabled: !!aiConfig.enabled,
        systemPrompt: (aiConfig.systemPrompt || "").trim() || DEFAULT_SYSTEM_PROMPT,
        escalationKeywords: keywords.length ? keywords : DEFAULT_ESCALATION_KEYWORDS,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      alert("Configuration de l'assistant IA enregistrée !");
    } catch (error) { console.error("Erreur sauvegarde config IA :", error); alert("Erreur lors de la sauvegarde de l'assistant IA"); }
    finally { setIsSavingAi(false); }
  };

  const handleResetAiDefaults = () => {
    if (!confirm("Réinitialiser le prompt et les mots-clés aux valeurs par défaut ?")) return;
    setAiConfig((prev) => ({ ...prev, systemPrompt: DEFAULT_SYSTEM_PROMPT, escalationKeywords: DEFAULT_ESCALATION_KEYWORDS }));
  };

  const handleAddKeyword = (e) => {
    e.preventDefault();
    const kw = newKeyword.trim().toLowerCase();
    if (!kw) return;
    if ((aiConfig.escalationKeywords || []).some((k) => String(k).toLowerCase() === kw)) { setNewKeyword(""); return; }
    setAiConfig((prev) => ({ ...prev, escalationKeywords: [...(prev.escalationKeywords || []), kw] }));
    setNewKeyword("");
  };

  const handleRemoveKeyword = (kw) => {
    setAiConfig((prev) => ({ ...prev, escalationKeywords: (prev.escalationKeywords || []).filter((k) => k !== kw) }));
  };

  const loadHelpCenterData = async () => {
    try {
      const linksDoc = await getDoc(doc(db, "settings", "help_center_links"));
      if (linksDoc.exists()) setHelpLinks(linksDoc.data());
      const tutorialsSnap = await getDocs(collection(db, "tutorials"));
      setTutorials(tutorialsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) { console.error("Erreur chargement centre d'aide :", error); }
  };

  const formatUrl = (url) => {
    if (!url) return "";
    const trimmed = url.trim();
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
    return `https://${trimmed}`;
  };

  const handleSaveHelpLinks = async (e) => {
    e.preventDefault();
    setIsSavingHelp(true);
    try {
      await setDoc(doc(db, "settings", "help_center_links"), {
        whatsapp: helpLinks.whatsapp,
        facebook: formatUrl(helpLinks.facebook),
        tiktok: formatUrl(helpLinks.tiktok),
        website: formatUrl(helpLinks.website),
        whatsappGroup: helpLinks.whatsappGroup ? formatUrl(helpLinks.whatsappGroup) : "",
        updatedAt: new Date().toISOString(),
      });
      alert("Liens du centre d'aide mis à jour !");
      await loadHelpCenterData();
    } catch (error) { console.error("Erreur sauvegarde liens :", error); alert("Erreur lors de la sauvegarde"); }
    finally { setIsSavingHelp(false); }
  };

  const handleAddTutorial = async (e) => {
    e.preventDefault();
    if (!newTutorial.title || !newTutorial.embedUrl) { alert("Veuillez remplir tous les champs"); return; }
    try {
      await addDoc(collection(db, "tutorials"), { title: newTutorial.title, embedUrl: newTutorial.embedUrl, createdAt: new Date().toISOString() });
      setNewTutorial({ title: "", embedUrl: "" });
      await loadHelpCenterData();
      alert("Tutoriel ajouté avec succès !");
    } catch (error) { console.error("Erreur ajout tutoriel :", error); alert("Erreur lors de l'ajout"); }
  };

  const handleDeleteTutorial = async (tutorialId) => {
    if (!confirm("Supprimer ce tutoriel ?")) return;
    try {
      await deleteDoc(doc(db, "tutorials", tutorialId));
      await loadHelpCenterData();
      alert("Tutoriel supprimé !");
    } catch (error) { console.error("Erreur suppression tutoriel :", error); alert("Erreur lors de la suppression"); }
  };

  const handleUpdateTutorial = async (e) => {
    e.preventDefault();
    if (!editingTutorial) return;
    try {
      await updateDoc(doc(db, "tutorials", editingTutorial.id), { title: editingTutorial.title, embedUrl: editingTutorial.embedUrl, updatedAt: new Date().toISOString() });
      setEditingTutorial(null);
      await loadHelpCenterData();
      alert("Tutoriel modifié !");
    } catch (error) { console.error("Erreur modification tutoriel :", error); alert("Erreur lors de la modification"); }
  };

  const handleSavePricing = async (e) => {
    e.preventDefault();
    setIsSavingPricing(true);
    try {
      await setDoc(doc(db, "config", "pricing"), { monthly: Number(pricing.monthly), sixMonths: Number(pricing.sixMonths), yearly: Number(pricing.yearly), updatedAt: new Date().toISOString() }, { merge: true });
      alert("Grille tarifaire mise à jour avec succès !");
    } catch (error) { console.error("Erreur tarifs :", error); }
    finally { setIsSavingPricing(false); }
  };

  const validateAndSetFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { alert("Veuillez sélectionner un fichier image (PNG, JPG, WEBP...)"); return; }
    if (file.size > 5 * 1024 * 1024) { alert("L'image ne doit pas dépasser 5 Mo"); return; }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };
  const handleFileSelect = (e) => { validateAndSetFile(e.target.files?.[0]); };
  const handleDrop = (e) => { e.preventDefault(); setIsDraggingOver(false); validateAndSetFile(e.dataTransfer.files?.[0]); };
  const handleDragOver = (e) => { e.preventDefault(); setIsDraggingOver(true); };
  const handleDragLeave = (e) => { e.preventDefault(); setIsDraggingOver(false); };
  const handleCancelSelection = () => { setSelectedFile(null); setPreviewUrl(null); setUploadProgress(0); if (fileInputRef.current) fileInputRef.current.value = ""; };

  const handleUploadScreenshot = async () => {
    if (!selectedFile) { alert("Veuillez sélectionner une image"); return; }
    setIsUploading(true); setUploadProgress(0);
    try {
      const uniqueFileName = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const fileStorageRef = storageRef(storage, `screenshots/${uniqueFileName}`);
      const uploadTask = uploadBytesResumable(fileStorageRef, selectedFile);
      uploadTask.on("state_changed",
        (snapshot) => { setUploadProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)); },
        (error) => { console.error("Erreur upload :", error); alert("Erreur lors de l'upload de l'image"); setIsUploading(false); },
        async () => {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          const maxOrder = screenshots.reduce((max, s) => Math.max(max, s.order ?? 0), -1);
          await addDoc(collection(db, "screenshots"), { url: downloadUrl, storagePath: `screenshots/${uniqueFileName}`, order: maxOrder + 1, createdAt: serverTimestamp() });
          handleCancelSelection(); setIsUploading(false); alert("Image ajoutée au diaporama !");
        }
      );
    } catch (error) { console.error("Erreur ajout capture d'écran :", error); alert("Erreur lors de l'ajout de l'image"); setIsUploading(false); }
  };

  const handleUpdateScreenshotUrl = async (e) => {
    e.preventDefault();
    if (!editingScreenshotId || !editingScreenshotUrl.trim()) return;
    try {
      await updateDoc(doc(db, "screenshots", editingScreenshotId), { url: editingScreenshotUrl.trim(), updatedAt: serverTimestamp() });
      setEditingScreenshotId(null); setEditingScreenshotUrl(""); alert("Image modifiée !");
    } catch (error) { console.error("Erreur modification capture d'écran :", error); alert("Erreur lors de la modification"); }
  };

  const handleDeleteScreenshot = async (screenshotId) => {
    if (!confirm("Supprimer cette image du diaporama ?")) return;
    try {
      const shot = screenshots.find((s) => s.id === screenshotId);
      if (shot?.storagePath) { try { await deleteObject(storageRef(storage, shot.storagePath)); } catch (storageError) { console.warn("Fichier Storage introuvable :", storageError); } }
      await deleteDoc(doc(db, "screenshots", screenshotId)); alert("Image supprimée !");
    } catch (error) { console.error("Erreur suppression capture d'écran :", error); alert("Erreur lors de la suppression"); }
  };

  const handleMoveScreenshot = async (index, direction) => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= screenshots.length) return;
    const current = screenshots[index]; const target = screenshots[targetIndex];
    setIsSavingScreenshotOrder(true);
    try {
      const currentOrder = current.order ?? index; const targetOrder = target.order ?? targetIndex;
      await Promise.all([updateDoc(doc(db, "screenshots", current.id), { order: targetOrder }), updateDoc(doc(db, "screenshots", target.id), { order: currentOrder })]);
    } catch (error) { console.error("Erreur réorganisation diaporama :", error); alert("Erreur lors de la réorganisation"); }
    finally { setIsSavingScreenshotOrder(false); }
  };

  const handleLogout = async () => { await signOut(auth); router.push("/login"); };
  const handleSelectTab = (tab) => { setActiveTab(tab); setIsMobileMenuOpen(false); };

  const buildReminderMessage = (user) => {
    const greeting = `Bonjour ${user.companyName} 👋,`;
    const instructions = `\n\nPour continuer à profiter de toutes les fonctionnalités de *Billio*, rendez-vous dans votre espace :\n\n👉 *Paramètres société* > choisissez le forfait qui vous convient > payez en toute sécurité via *FedaPay*.\n\n💙 L'équipe Billio`;
    if (user.status === "expired" || user.daysLeft <= 0) return `${greeting}\n\nVotre abonnement *Billio* a expiré. Votre accès complet est actuellement suspendu.${instructions}`;
    return `${greeting}\n\nVotre abonnement *Billio* expire dans *${user.daysLeft} jour(s)*. Pensez à renouveler dès maintenant pour éviter toute interruption de service.${instructions}`;
  };

  const canWhatsapp = (u) => whatsappEnabled && !!u.phone;
  const isReminderTarget = (u) => (canWhatsapp(u) || isValidEmail(u.email)) && (u.status === "expired" || u.daysLeft <= 3) && u.status !== "disabled";

  // ⭐ MODIFIÉ : ajout du logging Firestore à chaque envoi
  const handleSendReminder = async (user) => {
    const channel = canWhatsapp(user) ? "whatsapp" : (isValidEmail(user.email) ? "email" : null);
    if (!channel) { alert(whatsappEnabled ? "Ce client n'a ni numéro de téléphone ni email valide" : "WhatsApp est désactivé et ce client n'a pas d'email valide"); return; }
    setSendingReminderTo(user.uid);
    const messageContent = channel === "whatsapp" ? buildReminderMessage(user) : null;
    try {
      let res;
      if (channel === "whatsapp") {
        res = await authedPost("/api/whatsapp/send", { to: user.phone, message: messageContent });
      } else {
        res = await authedPost("/api/email/send", { to: user.email, companyName: user.companyName, status: user.status, daysLeft: user.daysLeft });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await updateDoc(doc(db, "users", user.uid), { lastReminderSentAt: serverTimestamp(), lastReminderChannel: channel });

      await logNotification({
        channel,
        to: channel === "whatsapp" ? user.phone : user.email,
        companyName: user.companyName,
        uid: user.uid,
        status: user.status,
        daysLeft: user.daysLeft,
        success: true,
        error: null,
        messagePreview: channel === "whatsapp" ? (messageContent || "").slice(0, 220) : `Email de rappel — statut : ${user.status}`,
        triggeredBy: "manual",
      });

      alert(`✅ Rappel envoyé à ${user.companyName} par ${channel === "whatsapp" ? "WhatsApp" : "Email"}`);
    } catch (error) {
      await logNotification({
        channel: channel || "unknown",
        to: channel === "whatsapp" ? user.phone : user.email,
        companyName: user.companyName,
        uid: user.uid,
        status: user.status,
        daysLeft: user.daysLeft,
        success: false,
        error: error.message,
        messagePreview: null,
        triggeredBy: "manual",
      });
      alert(`❌ Erreur : ${error.message}`);
    }
    finally { setSendingReminderTo(null); }
  };

  // ⭐ MODIFIÉ : ajout du logging Firestore pour chaque cible (bulk)
  const handleBulkReminder = async () => {
    const targets = usersList.filter(isReminderTarget);
    if (targets.length === 0) { alert("Aucun client à rappeler (expiré ou ≤ 3 jours) parmi les clients joignables."); return; }
    if (targets.length === 1) { await handleSendReminder(targets[0]); return; }
    const whatsappTargets = targets.filter(canWhatsapp);
    const emailTargets = targets.filter((u) => !canWhatsapp(u) && isValidEmail(u.email));
    if (!confirm(`Envoyer un rappel à ${targets.length} client(s) ?\n\n📱 WhatsApp : ${whatsappTargets.length}\n✉️ Email : ${emailTargets.length}`)) return;
    setIsSendingBulkReminder(true);
    try {
      if (whatsappTargets.length >= 2) {
        const messages = whatsappTargets.map((u) => ({ to: u.phone, message: buildReminderMessage(u) }));
        const res = await authedPost("/api/whatsapp/bulk", { messages, delayMin: 3, delayMax: 8 });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        await Promise.all(whatsappTargets.map((u) =>
          Promise.all([
            updateDoc(doc(db, "users", u.uid), { lastReminderSentAt: serverTimestamp(), lastReminderChannel: "whatsapp" }).catch(() => {}),
            logNotification({
              channel: "whatsapp",
              to: u.phone,
              companyName: u.companyName,
              uid: u.uid,
              status: u.status,
              daysLeft: u.daysLeft,
              success: true,
              error: null,
              messagePreview: buildReminderMessage(u).slice(0, 220),
              triggeredBy: "manual-bulk",
            })
          ])
        ));
      } else if (whatsappTargets.length === 1) { await handleSendReminder(whatsappTargets[0]); }

      for (const u of emailTargets) {
        try {
          const res = await authedPost("/api/email/send", { to: u.email, companyName: u.companyName, status: u.status, daysLeft: u.daysLeft });
          const success = res.ok;
          if (success) await updateDoc(doc(db, "users", u.uid), { lastReminderSentAt: serverTimestamp(), lastReminderChannel: "email" });
          await logNotification({
            channel: "email",
            to: u.email,
            companyName: u.companyName,
            uid: u.uid,
            status: u.status,
            daysLeft: u.daysLeft,
            success,
            error: success ? null : "Échec de l'envoi email",
            messagePreview: `Email de rappel — statut : ${u.status}`,
            triggeredBy: "manual-bulk",
          });
        } catch (e) {
          console.error(`Erreur email pour ${u.uid} :`, e);
          await logNotification({
            channel: "email", to: u.email, companyName: u.companyName, uid: u.uid,
            status: u.status, daysLeft: u.daysLeft, success: false, error: e.message,
            messagePreview: null, triggeredBy: "manual-bulk",
          });
        }
      }
      alert(`✅ Envoi groupé terminé : ${whatsappTargets.length} WhatsApp, ${emailTargets.length} Email`);
    } catch (error) { alert(`❌ Erreur : ${error.message}`); }
    finally { setIsSendingBulkReminder(false); }
  };

  // ⭐ MODIFIÉ : logging des tests aussi (triggeredBy: "test")
  const handleTestAfrimsg = async (e) => {
    e.preventDefault(); setIsTestingAfrimsg(true); setAfrimsgTestResult(null);
    try {
      const res = await authedPost("/api/whatsapp/test", { phone: testPhoneNumber });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erreur inconnue");
      setAfrimsgTestResult({ success: true, message: data.message });
      await logNotification({ channel: "whatsapp", to: testPhoneNumber, companyName: "Test manuel", uid: null, status: null, daysLeft: null, success: true, error: null, messagePreview: "Message de test AfriMsg", triggeredBy: "test" });
    } catch (error) {
      setAfrimsgTestResult({ success: false, message: error.message });
      await logNotification({ channel: "whatsapp", to: testPhoneNumber, companyName: "Test manuel", uid: null, status: null, daysLeft: null, success: false, error: error.message, messagePreview: null, triggeredBy: "test" });
    }
    finally { setIsTestingAfrimsg(false); }
  };

  const handleTestEmail = async (e) => {
    e.preventDefault(); setIsTestingEmail(true); setEmailTestResult(null);
    try {
      const res = await authedPost("/api/email/test", { email: testEmailAddress });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erreur inconnue");
      setEmailTestResult({ success: true, message: data.message });
      await logNotification({ channel: "email", to: testEmailAddress, companyName: "Test manuel", uid: null, status: null, daysLeft: null, success: true, error: null, messagePreview: "Email de test Resend", triggeredBy: "test" });
    } catch (error) {
      setEmailTestResult({ success: false, message: error.message });
      await logNotification({ channel: "email", to: testEmailAddress, companyName: "Test manuel", uid: null, status: null, daysLeft: null, success: false, error: error.message, messagePreview: null, triggeredBy: "test" });
    }
    finally { setIsTestingEmail(false); }
  };

  const filteredUsers = usersList.filter((user) => {
    const matchesStatus = filterStatus === "all" || user.status === filterStatus;
    const matchesSearch = user.companyName.toLowerCase().includes(searchTerm.toLowerCase()) || user.email.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const statusChartData = [
    { name: "Actifs", value: stats.activeUsers, color: "#10B981" },
    { name: "En Essai", value: stats.trialUsers, color: "#F59E0B" },
    { name: "Expirés", value: stats.expiredUsers, color: "#EF4444" },
  ];
  const planChartData = [
    { name: "Mensuel", count: usersList.filter(u => u.plan === "1month").length },
    { name: "Semestriel", count: usersList.filter(u => u.plan === "6months").length },
    { name: "Annuel", count: usersList.filter(u => u.plan === "1year").length },
    { name: "Essai", count: usersList.filter(u => u.plan === "Essai" || !u.plan).length },
  ];

  const getClientInfo = (chatId) => usersList.find(u => u.uid === chatId) || null;
  const selectedConversation = conversations.find(c => c.id === selectedChatId);
  const selectedClientInfo = selectedChatId ? getClientInfo(selectedChatId) : null;
  const selectedAiEnabled = selectedConversation?.aiEnabled !== false;
  const needsHumanCount = conversations.filter((c) => c.needsHuman).length;
  const aiDisabledCount = conversations.filter((c) => c.aiEnabled === false).length;
  const visibleConversations = conversations
    .filter((conv) => {
      if (chatFilter === "human") return !!conv.needsHuman;
      if (chatFilter === "human-taken") return conv.aiEnabled === false;
      if (chatFilter === "ai") return conv.aiEnabled !== false && !conv.needsHuman;
      return true;
    })
    .sort((a, b) => {
      if (a.needsHuman && !b.needsHuman) return -1;
      if (!a.needsHuman && b.needsHuman) return 1;
      return 0;
    });

  // ⭐ NOUVEAU : Filtrage du journal des envois
  const filteredLogs = notificationLogs.filter((log) => {
    const matchesChannel =
      logsChannelFilter === "all" ||
      (logsChannelFilter === "failed" ? log.success === false : log.channel === logsChannelFilter);
    const term = logsSearchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      (log.companyName || "").toLowerCase().includes(term) ||
      (log.to || "").toLowerCase().includes(term);
    return matchesChannel && matchesSearch;
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1120] text-white">
        <div className="relative flex justify-center items-center">
          <div className="absolute animate-ping w-12 h-12 rounded-full bg-blue-500/50"></div>
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  // ⭐ Ajout de l'onglet "logs"
  const navItems = [
    { key: "overview", label: "Vue d'ensemble", icon: <IconOverview /> },
    { key: "users", label: "Répertoire Clients", icon: <IconUsers /> },
    { key: "pricing", label: "Grille Tarifaire", icon: <IconPricing /> },
    { key: "screenshots", label: "Diaporama Landing Page", icon: <IconImage /> },
    { key: "help", label: "Centre d'aide", icon: <IconHelp /> },
    { key: "ai", label: "Assistant IA", icon: <IconRobot /> },
    { key: "messages", label: "Messagerie", icon: <IconChat />, badge: totalUnreadMessages, extraBadge: needsHumanCount },
    { key: "logs", label: "Journal des Envois", icon: <IconLogs /> },
  ];

  const totalReminderSent = reminderStats ? (reminderStats.sentWhatsappCount || 0) + (reminderStats.sentEmailCount || 0) : 0;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex font-sans selection:bg-blue-500/30">

      {/* SIDEBAR DESKTOP */}
      <aside className="w-72 bg-[#0F172A] border-r border-slate-800 flex-col justify-between hidden md:flex shadow-2xl z-20">
        <div>
          <div className="h-20 px-8 flex items-center gap-4 border-b border-slate-800 bg-slate-900/50">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-black text-white shadow-lg shadow-blue-500/30 ring-2 ring-slate-900">JB</div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-white">JBLESS ADMIN</h2>
              <span className="text-[10px] text-blue-400 font-bold tracking-widest uppercase">Console SaaS</span>
            </div>
          </div>
          <nav className="p-5 space-y-2 text-sm font-medium">
            {navItems.map((item) => (
              <button key={item.key} onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-300 ${activeTab === item.key ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-600/25" : "text-slate-400 hover:bg-slate-800/50 hover:text-white"}`}>
                {item.icon}{item.label}
                <span className="ml-auto flex items-center gap-1">
                  {item.extraBadge > 0 && <span className="bg-amber-500 text-slate-950 text-[10px] font-black rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center">{item.extraBadge}</span>}
                  {item.badge > 0 && <span className="bg-red-500 text-white text-[10px] font-black rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center">{item.badge}</span>}
                </span>
              </button>
            ))}
          </nav>
        </div>
        <div className="p-6 border-t border-slate-800 space-y-4 bg-slate-900/30">
          <div className="px-4 py-3 bg-slate-950/50 rounded-xl border border-slate-800 shadow-inner">
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Session Active</p>
            <p className="text-xs font-bold text-slate-200 truncate mt-1">admin@jblessconsulting.com</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => router.push("/dashboard")} className="flex-1 py-2.5 text-center text-xs font-bold bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors text-slate-300 border border-slate-700 hover:border-slate-600">App Client</button>
            <button onClick={handleLogout} className="py-2.5 px-4 text-xs font-bold bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl transition-colors border border-red-500/10">Sortir</button>
          </div>
        </div>
      </aside>

      {/* DRAWER MOBILE */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="absolute left-0 top-0 h-full w-[80%] max-w-xs bg-[#0F172A] border-r border-slate-800 shadow-2xl flex flex-col justify-between animate-in slide-in-from-left duration-300">
            <div>
              <div className="h-20 px-6 flex items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-black text-white shadow-lg shadow-blue-500/30 ring-2 ring-slate-900">JB</div>
                  <div>
                    <h2 className="text-sm font-extrabold tracking-tight text-white">JBLESS ADMIN</h2>
                    <span className="text-[10px] text-blue-400 font-bold tracking-widest uppercase">Console SaaS</span>
                  </div>
                </div>
                <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-400 hover:text-white bg-slate-800/50 rounded-lg transition-colors"><IconClose /></button>
              </div>
              <nav className="p-5 space-y-2 text-sm font-medium">
                {navItems.map((item) => (
                  <button key={item.key} onClick={() => handleSelectTab(item.key)}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-300 ${activeTab === item.key ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-600/25" : "text-slate-400 hover:bg-slate-800/50 hover:text-white"}`}>
                    {item.icon}{item.label}
                    <span className="ml-auto flex items-center gap-1">
                      {item.extraBadge > 0 && <span className="bg-amber-500 text-slate-950 text-[10px] font-black rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center">{item.extraBadge}</span>}
                      {item.badge > 0 && <span className="bg-red-500 text-white text-[10px] font-black rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center">{item.badge}</span>}
                    </span>
                  </button>
                ))}
              </nav>
            </div>
            <div className="p-6 border-t border-slate-800 space-y-4 bg-slate-900/30">
              <div className="px-4 py-3 bg-slate-950/50 rounded-xl border border-slate-800 shadow-inner">
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Session Active</p>
                <p className="text-xs font-bold text-slate-200 truncate mt-1">admin@jblessconsulting.com</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => router.push("/dashboard")} className="flex-1 py-2.5 text-center text-xs font-bold bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors text-slate-300 border border-slate-700 hover:border-slate-600">App Client</button>
                <button onClick={handleLogout} className="py-2.5 px-4 text-xs font-bold bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl transition-colors border border-red-500/10">Sortir</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTENU PRINCIPAL */}
      <main className="flex-1 flex flex-col min-h-screen overflow-y-auto relative w-full min-w-0">
        <header className="h-20 border-b border-slate-800 px-4 md:px-10 flex items-center justify-between bg-[#0B1120]/80 backdrop-blur-md sticky top-0 z-10 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setIsMobileMenuOpen(true)} className="md:hidden p-2 -ml-2 text-slate-300 hover:text-white bg-slate-800/50 rounded-lg transition-colors relative shrink-0">
              <IconMenu />
              {(totalUnreadMessages > 0 || needsHumanCount > 0) && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center">{totalUnreadMessages + needsHumanCount}</span>
              )}
            </button>
            <h1 className="text-sm md:text-lg font-extrabold text-white uppercase tracking-wider flex items-center gap-2 md:gap-3 truncate">
              {activeTab === "overview" && <><span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)] shrink-0"></span><span className="truncate">Tableau de bord</span></>}
              {activeTab === "users" && <><span className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.8)] shrink-0"></span><span className="truncate">Répertoire Clients</span></>}
              {activeTab === "pricing" && <><span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)] shrink-0"></span><span className="truncate">Grille Tarifaire</span></>}
              {activeTab === "screenshots" && <><span className="w-2 h-2 rounded-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.8)] shrink-0"></span><span className="truncate">Diaporama Landing Page</span></>}
              {activeTab === "help" && <><span className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.8)] shrink-0"></span><span className="truncate">Centre d'aide</span></>}
              {activeTab === "ai" && <><span className="w-2 h-2 rounded-full bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.8)] shrink-0"></span><span className="truncate">Assistant IA</span></>}
              {activeTab === "messages" && <><span className="w-2 h-2 rounded-full bg-pink-500 shadow-[0_0_10px_rgba(236,72,153,0.8)] shrink-0"></span><span className="truncate">Messagerie</span></>}
              {activeTab === "logs" && <><span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)] shrink-0"></span><span className="truncate">Journal des Envois</span></>}
            </h1>
          </div>
          {lastSyncAt && (
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-slate-500 font-medium shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Synchronisé en temps réel
            </div>
          )}
        </header>

        <div className="p-4 md:p-10 space-y-8 md:space-y-10 max-w-7xl w-full mx-auto pb-20">

          {/* TAB : OVERVIEW */}
          {(activeTab === "overview" || activeTab === "users") && (
            <div className={`mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border p-5 ${whatsappEnabled ? "bg-slate-900/60 border-slate-700" : "bg-amber-500/10 border-amber-500/40"}`}>
              <div>
                <p className="font-black text-white text-sm flex items-center gap-2"><IconWhatsApp className="w-5 h-5 text-emerald-400" /> Envoi WhatsApp : {whatsappEnabled ? "activé" : "désactivé"}</p>
                <p className="text-slate-400 text-xs mt-1">{whatsappEnabled ? "Les rappels partent par WhatsApp et par email." : "Les rappels et les alertes partent uniquement par email."}</p>
              </div>
              <button type="button" role="switch" aria-checked={whatsappEnabled} aria-label="Envoi des messages WhatsApp" onClick={handleToggleWhatsapp}
                className={`relative shrink-0 h-8 w-14 rounded-full transition-colors ${whatsappEnabled ? "bg-emerald-500" : "bg-slate-600"}`}>
                <span className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white transition-transform ${whatsappEnabled ? "translate-x-6" : ""}`} />
              </button>
            </div>
          )}

          {activeTab === "overview" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-2 bg-gradient-to-br from-blue-900 to-[#0F172A] border border-blue-800/50 p-6 rounded-3xl shadow-2xl relative overflow-hidden group">
                  <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-500/20 rounded-full blur-3xl group-hover:bg-blue-500/30 transition-all duration-500"></div>
                  <div className="relative z-10 min-w-0">
                    <p className="text-xs font-bold text-blue-300 uppercase tracking-wider mb-2">Chiffre d'Affaires Généré</p>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h3 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white whitespace-nowrap overflow-hidden text-ellipsis">{stats.totalRevenue.toLocaleString()}</h3>
                      <span className="text-lg sm:text-xl font-bold text-blue-400 shrink-0">FCFA</span>
                    </div>
                  </div>
                </div>
                <div className="bg-[#0F172A] border border-slate-800 p-6 rounded-3xl shadow-xl flex flex-col justify-between group hover:border-emerald-500/30 transition-colors">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between gap-2">
                      <span className="truncate">Abonnés Actifs</span>
                      <span className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-400 shrink-0"><IconUsers /></span>
                    </p>
                    <h3 className="text-4xl font-black text-white mt-2">{stats.activeUsers}</h3>
                  </div>
                  <div className="mt-4 text-xs font-semibold text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Souscriptions valides
                  </div>
                </div>
                <div className="bg-[#0F172A] border border-slate-800 p-6 rounded-3xl shadow-xl flex flex-col justify-between group hover:border-amber-500/30 transition-colors">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between gap-2">
                      <span className="truncate">En Période d'Essai</span>
                      <span className="p-1.5 bg-amber-500/10 rounded-lg text-amber-400 shrink-0"><IconOverview /></span>
                    </p>
                    <h3 className="text-4xl font-black text-white mt-2">{stats.trialUsers}</h3>
                  </div>
                  <div className="mt-4 text-xs font-semibold text-amber-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Conversions potentielles
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl flex flex-col">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Répartition par Statut</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Vue globale des comptes actifs, en essai et expirés</p>
                  </div>
                  <div className="h-72 w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={statusChartData} cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={8} dataKey="value">
                          {statusChartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />))}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: "#090D16", borderColor: "#1E293B", borderRadius: "12px", color: "#fff", fontSize: "12px", fontWeight: "bold" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap justify-center gap-4 md:gap-6 text-xs font-bold text-slate-300 mt-2">
                    <div className="flex items-center gap-2 whitespace-nowrap"><span className="w-3 h-3 rounded-full bg-emerald-500"></span> Actifs ({stats.activeUsers})</div>
                    <div className="flex items-center gap-2 whitespace-nowrap"><span className="w-3 h-3 rounded-full bg-amber-500"></span> Essais ({stats.trialUsers})</div>
                    <div className="flex items-center gap-2 whitespace-nowrap"><span className="w-3 h-3 rounded-full bg-red-500"></span> Expirés ({stats.expiredUsers})</div>
                  </div>
                </div>
                <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl flex flex-col">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Popularité des Formules</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Nombre d'utilisateurs par type d'abonnement</p>
                  </div>
                  <div className="h-72 w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={planChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                        <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} />
                        <YAxis stroke="#64748B" fontSize={11} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={{ backgroundColor: "#090D16", borderColor: "#1E293B", borderRadius: "12px", color: "#fff", fontSize: "12px", fontWeight: "bold" }} cursor={{ fill: "rgba(59, 130, 246, 0.05)" }} />
                        <Bar dataKey="count" fill="#3B82F6" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB : USERS */}
          {activeTab === "users" && (
            <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-4 md:p-8 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="font-extrabold text-base text-white uppercase tracking-wider flex items-center gap-2">
                    <IconUsers /> Base de données Clients
                  </h3>
                  <button onClick={handleBulkReminder} disabled={isSendingBulkReminder}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold text-xs rounded-xl transition-all border border-emerald-500/20 disabled:opacity-50"
                    title="Envoyer un rappel (WhatsApp ou Email) à tous les clients expirés ou à ≤ 3 jours">
                    {isSendingBulkReminder ? <div className="w-3 h-3 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin"></div> : <IconChat />}
                    Rappeler les clients expirants
                  </button>
                </div>
                <div className="relative">
                  <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  <input type="text" placeholder="Chercher une entreprise..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2.5 text-xs bg-slate-900 border border-slate-700 rounded-xl outline-none text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all w-full sm:w-64 shadow-inner" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mb-6">
                {[
                  { key: "all", label: "Tous" },
                  { key: "active", label: "Actifs" },
                  { key: "trial", label: "En essai" },
                  { key: "expired", label: "Expirés" },
                  { key: "disabled", label: "Désactivés" },
                ].map((f) => (
                  <button key={f.key} onClick={() => setFilterStatus(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider border transition-colors ${filterStatus === f.key ? "bg-blue-600 text-white border-blue-500" : "bg-slate-900 text-slate-400 border-slate-700 hover:text-white"}`}>
                    {f.label}
                  </button>
                ))}
              </div>
              {reminderStats && (
                <div className="mb-8 bg-slate-900/40 border border-slate-800 rounded-2xl p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <h4 className="text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
                      <IconRefresh /> Dernier Passage Automatique
                    </h4>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {formatLastRun(reminderStats.lastRunAt)} · déclenché par{" "}
                      <span className={reminderStats.triggeredBy === "auto" ? "text-emerald-400" : "text-amber-400"}>
                        {reminderStats.triggeredBy === "auto" ? "envoi automatique (8h00)" : "Test manuel"}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-[#0F172A] border border-emerald-500/20 rounded-xl p-3 text-center">
                      <p className="text-2xl font-black text-emerald-400">{reminderStats.sentWhatsappCount ?? 0}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 flex items-center justify-center gap-1"><IconWhatsApp className="w-3.5 h-3.5" /> WhatsApp</p>
                    </div>
                    <div className="bg-[#0F172A] border border-blue-500/20 rounded-xl p-3 text-center">
                      <p className="text-2xl font-black text-blue-400">{reminderStats.sentEmailCount ?? 0}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 flex items-center justify-center gap-1"><IconMail className="w-3.5 h-3.5" /> Email</p>
                    </div>
                    <div className="bg-[#0F172A] border border-slate-700 rounded-xl p-3 text-center">
                      <p className="text-2xl font-black text-slate-300">{reminderStats.skippedCount ?? 0}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Ignorés</p>
                    </div>
                    <div className="bg-[#0F172A] border border-red-500/20 rounded-xl p-3 text-center">
                      <p className="text-2xl font-black text-red-400">{reminderStats.errorCount ?? 0}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Erreurs</p>
                    </div>
                    <div className="bg-[#0F172A] border border-amber-500/20 rounded-xl p-3 text-center">
                      <p className="text-2xl font-black text-amber-400">{reminderStats.unreachableCount ?? 0}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Injoignables</p>
                    </div>
                  </div>
                  {totalReminderSent > 0 && (
                    <div className="mt-4">
                      <div className="flex h-2 rounded-full overflow-hidden bg-slate-800">
                        <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${(reminderStats.sentWhatsappCount / totalReminderSent) * 100}%` }}></div>
                        <div className="bg-blue-500 transition-all duration-500" style={{ width: `${(reminderStats.sentEmailCount / totalReminderSent) * 100}%` }}></div>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 mt-1.5 font-semibold">
                        <span>📱 WhatsApp {Math.round((reminderStats.sentWhatsappCount / totalReminderSent) * 100)}%</span>
                        <span>✉️ Email {Math.round((reminderStats.sentEmailCount / totalReminderSent) * 100)}%</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-slate-800 text-slate-400 uppercase text-[10px] font-black tracking-widest bg-slate-900/50">
                      <th className="py-4 px-4 rounded-tl-xl whitespace-nowrap">Entreprise & Contact</th>
                      <th className="py-4 px-4 whitespace-nowrap">Plan Actuel</th>
                      <th className="py-4 px-4 whitespace-nowrap">Statut</th>
                      <th className="py-4 px-4 text-right rounded-tr-xl whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {filteredUsers.map((u) => (
                      <tr key={u.uid} className={`hover:bg-slate-800/30 transition-colors group ${u.forceDisabled ? 'opacity-60' : ''}`}>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-4">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm border shadow-sm shrink-0 ${u.forceDisabled ? 'bg-red-900/50 border-red-700' : 'bg-gradient-to-tr from-slate-800 to-slate-700 border-slate-600'}`}>
                              {u.companyName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-white text-sm group-hover:text-blue-400 transition-colors whitespace-nowrap flex items-center gap-2">
                                {u.companyName}
                                {u.forceDisabled && <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/30">Désactivé</span>}
                              </div>
                              <div className="text-slate-400 text-xs mt-0.5 whitespace-nowrap">{u.email}</div>
                              {u.lastReminderChannel && (
                                <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                                  {u.lastReminderChannel.includes("email") ? <IconMail className="w-3 h-3" /> : <IconWhatsApp className="w-3 h-3" />}
                                  Dernier rappel : {u.lastReminderChannel === "whatsapp" ? "WhatsApp" : u.lastReminderChannel === "email_fallback" ? "Email (secours)" : "Email"}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 font-semibold text-slate-300 text-xs capitalize whitespace-nowrap">
                          {u.plan === "1year" ? "Annuel" : u.plan === "6months" ? "Semestriel" : u.plan === "1month" ? "Mensuel" : "Essai (Gratuit)"}
                          {u.totalPaid > 0 && <span className="block text-[10px] text-emerald-400 font-bold mt-0.5">{u.totalPaid.toLocaleString()} FCFA payés</span>}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center w-max gap-1.5
                            ${u.status === "active" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                              u.status === "trial" ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" :
                              u.status === "disabled" ? "bg-red-900/20 text-red-400 border border-red-500/30" :
                              "bg-red-500/10 text-red-400 border border-red-500/20"}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${u.status === 'active' ? 'bg-emerald-500' : u.status === 'trial' ? 'bg-amber-500' : 'bg-red-500'}`}></span>
                            {u.status === "active" ? `Actif (${u.daysLeft}j)` : u.status === "trial" ? `Essai (${u.daysLeft}j)` : u.status === "disabled" ? "Désactivé" : "Expiré"}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center gap-2 justify-end flex-wrap">
                            {isReminderTarget(u) && (
                              <button onClick={() => handleSendReminder(u)} disabled={sendingReminderTo === u.uid}
                                className={`inline-flex items-center gap-2 px-3 py-2 font-bold text-xs rounded-xl transition-all border disabled:opacity-50 ${u.phone ? "bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border-blue-500/20" : "bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border-purple-500/20"}`}
                                title={canWhatsapp(u) ? "Envoyer un rappel par WhatsApp" : "Envoyer un rappel par Email"}>
                                {sendingReminderTo === u.uid ? <div className={`w-3 h-3 border-2 rounded-full animate-spin ${u.phone ? "border-blue-400/30 border-t-blue-400" : "border-purple-400/30 border-t-purple-400"}`}></div> : u.phone ? <IconChat /> : <IconMail />}
                                {u.phone ? "Rappel" : "Rappel (Email)"}
                              </button>
                            )}
                            {u.phone ? (
                              <a href={`https://wa.me/${parsePhones(u.phone)[0] || ""}`} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#25D366] font-bold text-xs rounded-xl transition-all border border-[#25D366]/20 hover:scale-105">
                                <IconWhatsApp /> Contacter
                              </a>
                            ) : isValidEmail(u.email) ? (
                              <a href={`mailto:${u.email}`} className="inline-flex items-center gap-2 px-4 py-2 bg-slate-700/30 hover:bg-slate-700/50 text-slate-300 font-bold text-xs rounded-xl transition-all border border-slate-600/30">
                                <IconMail /> Email
                              </a>
                            ) : (
                              <span className="text-slate-600 text-xs italic">Aucun contact</span>
                            )}
                            <button
                              onClick={() => handleToggleUserDisabled(u)}
                              disabled={togglingUserStatus === u.uid}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 font-bold text-xs rounded-xl transition-all border disabled:opacity-50 ${u.forceDisabled ? "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 hover:bg-red-500/20 text-red-400 border-red-500/20"}`}
                              title={u.forceDisabled ? "Réactiver ce compte" : "Désactiver ce compte (infraction aux règles)"}>
                              {togglingUserStatus === u.uid ? (
                                <div className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full animate-spin"></div>
                              ) : u.forceDisabled ? (
                                <IconUnban className="w-3.5 h-3.5" />
                              ) : (
                                <IconBan className="w-3.5 h-3.5" />
                              )}
                              {u.forceDisabled ? "Réactiver" : "Désactiver"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan="4" className="py-12 text-center text-slate-500 text-sm">Aucune entreprise trouvée avec cette recherche.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB : PRICING */}
          {activeTab === "pricing" && (
            <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-5 md:p-8 max-w-2xl shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8">
                <h3 className="font-extrabold text-lg text-white uppercase tracking-wider flex items-center gap-2"><IconPricing /> Grille Tarifaire Officielle</h3>
                <p className="text-slate-400 text-sm mt-2">Mettez à jour les prix qui seront affichés aux clients lors du renouvellement de leur licence logicielle.</p>
              </div>
              <form onSubmit={handleSavePricing} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="block text-xs font-black text-slate-300 uppercase tracking-widest">Tarif 1 Mois (FCFA)</label>
                    <div className="relative">
                      <input type="number" value={pricing.monthly} onChange={(e) => setPricing({ ...pricing, monthly: e.target.value })} className="w-full p-4 pl-6 pr-16 text-lg bg-slate-900/50 border border-slate-700 rounded-2xl text-white font-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all shadow-inner" required />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold text-sm">XOF</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-xs font-black text-slate-300 uppercase tracking-widest">Tarif 6 Mois (FCFA)</label>
                    <div className="relative">
                      <input type="number" value={pricing.sixMonths} onChange={(e) => setPricing({ ...pricing, sixMonths: e.target.value })} className="w-full p-4 pl-6 pr-16 text-lg bg-slate-900/50 border border-slate-700 rounded-2xl text-white font-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all shadow-inner" required />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold text-sm">XOF</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-black text-slate-300 uppercase tracking-widest">Tarif 1 An (FCFA) <span className="text-emerald-400 ml-2">Recommandé</span></label>
                  <div className="relative">
                    <input type="number" value={pricing.yearly} onChange={(e) => setPricing({ ...pricing, yearly: e.target.value })} className="w-full p-4 pl-6 pr-16 text-2xl bg-slate-900 border-2 border-blue-500/30 rounded-2xl text-white font-black outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all shadow-lg" required />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-500 font-black text-sm">XOF / AN</span>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-800">
                  <button type="submit" disabled={isSavingPricing} className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black rounded-2xl text-sm shadow-xl shadow-blue-600/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                    {isSavingPricing ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Sauvegarde...</> : <><IconCheck className="w-5 h-5" /> Enregistrer les nouveaux tarifs</>}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB : DIAPORAMA LANDING PAGE */}
          {activeTab === "screenshots" && (
            <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-5 md:p-8 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-6">
                <h3 className="font-extrabold text-lg text-white uppercase tracking-wider flex items-center gap-2"><IconImage /> Diaporama du Tableau de Bord (Page d'Accueil)</h3>
                <p className="text-slate-400 text-sm mt-2">Importez directement vos captures d'écran depuis votre ordinateur. L'image est automatiquement hébergée sur Firebase Storage et ajoutée au diaporama de la landing page.</p>
              </div>
              <div className="space-y-4 mb-8 p-4 md:p-6 bg-slate-900/30 rounded-2xl border border-slate-700">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">Ajouter une image (upload direct)</label>
                {!previewUrl ? (
                  <div onClick={() => fileInputRef.current?.click()} onDrop={handleDrop} onDragOver={handleDragOver} onDragLeave={handleDragLeave}
                    className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors bg-slate-900/50 ${isDraggingOver ? "border-cyan-500 bg-cyan-500/5" : "border-slate-600 hover:border-cyan-500"}`}>
                    <div className="mx-auto text-slate-500 mb-3 flex justify-center"><IconUploadCloud /></div>
                    <p className="text-slate-400 text-sm font-medium">Cliquez ou glissez-déposez une image ici</p>
                    <p className="text-slate-600 text-xs mt-1">PNG, JPG, WEBP — Max 5 Mo</p>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative aspect-video bg-slate-950 rounded-xl overflow-hidden border border-slate-700">
                      <img src={previewUrl} alt="Aperçu" className="w-full h-full object-cover" />
                      {!isUploading && (
                        <button type="button" onClick={handleCancelSelection} className="absolute top-2 right-2 p-1.5 bg-black/70 hover:bg-black/90 text-white rounded-lg transition-colors"><IconClose /></button>
                      )}
                    </div>
                    {isUploading && (
                      <div className="space-y-1">
                        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                        </div>
                        <p className="text-xs text-cyan-400 font-bold text-right">{uploadProgress}%</p>
                      </div>
                    )}
                    <button type="button" onClick={handleUploadScreenshot} disabled={isUploading} className="w-full py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl text-sm shadow-lg shadow-cyan-600/30 transition-all flex justify-center items-center gap-2 disabled:opacity-50">
                      {isUploading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>Envoi en cours...</> : <><IconCheck className="w-5 h-5" />Confirmer et ajouter au diaporama</>}
                    </button>
                    <p className="text-[11px] text-slate-500">L'image sera automatiquement placée à la fin du diaporama.</p>
                  </div>
                )}
              </div>
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center justify-between">
                  <span>Images du diaporama ({screenshots.length})</span>
                  {isSavingScreenshotOrder && <span className="text-[10px] text-cyan-400 flex items-center gap-1.5 normal-case font-medium"><div className="w-3 h-3 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin"></div>Réorganisation...</span>}
                </h4>
                {screenshots.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 italic">Aucune image ajoutée.</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {screenshots.map((shot, index) => (
                      <div key={shot.id} className="bg-slate-900/50 border border-slate-700 rounded-2xl p-4 space-y-3 group hover:border-slate-600 transition-all">
                        {editingScreenshotId === shot.id ? (
                          <form onSubmit={handleUpdateScreenshotUrl} className="space-y-3">
                            <input type="text" value={editingScreenshotUrl} onChange={(e) => setEditingScreenshotUrl(e.target.value)} className="w-full p-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-xs outline-none focus:border-cyan-500" required />
                            <div className="flex gap-2">
                              <button type="submit" className="flex-1 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg">Enregistrer</button>
                              <button type="button" onClick={() => { setEditingScreenshotId(null); setEditingScreenshotUrl(""); }} className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-lg">Annuler</button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="relative aspect-video bg-slate-950 rounded-xl overflow-hidden border border-slate-800">
                              <img src={shot.url} alt={`Capture ${index + 1}`} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.opacity = "0.2"; }} />
                              <span className="absolute top-2 left-2 bg-black/70 text-white text-[10px] font-black px-2 py-1 rounded-lg">#{index + 1}</span>
                              {shot.storagePath && (<span className="absolute top-2 right-2 bg-emerald-500/80 text-white text-[9px] font-bold px-2 py-1 rounded-lg flex items-center gap-1"><IconCheck className="w-3 h-3" />Storage</span>)}
                            </div>
                            <div className="flex items-center gap-2">
                              <button onClick={() => handleMoveScreenshot(index, "up")} disabled={index === 0 || isSavingScreenshotOrder} className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed" title="Déplacer vers le haut"><IconArrowUp /></button>
                              <button onClick={() => handleMoveScreenshot(index, "down")} disabled={index === screenshots.length - 1 || isSavingScreenshotOrder} className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed" title="Déplacer vers le bas"><IconArrowDown /></button>
                              <button onClick={() => { setEditingScreenshotId(shot.id); setEditingScreenshotUrl(shot.url); }} className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1">Modifier</button>
                              <button onClick={() => handleDeleteScreenshot(shot.id)} className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors border border-red-500/20" title="Supprimer"><IconX className="w-4 h-4" /></button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB : CENTRE D'AIDE */}
          {activeTab === "help" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-5 md:p-8 shadow-2xl">
                <div className="mb-6">
                  <h3 className="font-extrabold text-lg text-white uppercase tracking-wider flex items-center gap-2"><IconWhatsApp className="w-6 h-6 text-emerald-400" />Test des Canaux de Rappel (WhatsApp & Email)</h3>
                  <p className="text-slate-400 text-sm mt-2">Vérifiez que les intégrations WhatsApp (AfriMsg) et Email (Resend) fonctionnent en envoyant un message de test réel.</p>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-3 p-4 bg-slate-900/30 rounded-2xl border border-slate-700">
                    <label className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2"><IconWhatsApp className="w-4 h-4" /> Canal WhatsApp (AfriMsg)</label>
                    <form onSubmit={handleTestAfrimsg} className="space-y-3">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input type="text" value={testPhoneNumber} onChange={(e) => setTestPhoneNumber(e.target.value)} placeholder="Ex: 22890000000" className="flex-1 p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all" required />
                        <button type="submit" disabled={isTestingAfrimsg} className="px-5 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-sm shadow-lg shadow-emerald-600/30 transition-all flex justify-center items-center gap-2 disabled:opacity-50 shrink-0">
                          {isTestingAfrimsg ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <IconSend />}
                          Tester
                        </button>
                      </div>
                      {afrimsgTestResult && (
                        <div className={`p-3 rounded-xl border text-xs font-medium ${afrimsgTestResult.success ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400"}`}>
                          <div className="flex items-start gap-2">
                            {afrimsgTestResult.success ? <IconCheck className="w-4 h-4 shrink-0 mt-0.5" /> : <IconX className="w-4 h-4 shrink-0 mt-0.5" />}
                            <span>{afrimsgTestResult.message}</span>
                          </div>
                        </div>
                      )}
                    </form>
                  </div>
                  <div className="space-y-3 p-4 bg-slate-900/30 rounded-2xl border border-slate-700">
                    <label className="text-xs font-black text-blue-400 uppercase tracking-widest flex items-center gap-2"><IconMail className="w-4 h-4" /> Canal Email (Resend) — Fallback</label>
                    <form onSubmit={handleTestEmail} className="space-y-3">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input type="email" value={testEmailAddress} onChange={(e) => setTestEmailAddress(e.target.value)} placeholder="Ex: test@exemple.com" className="flex-1 p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all" required />
                        <button type="submit" disabled={isTestingEmail} className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold rounded-xl text-sm shadow-lg shadow-blue-600/30 transition-all flex justify-center items-center gap-2 disabled:opacity-50 shrink-0">
                          {isTestingEmail ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <IconSend />}
                          Tester
                        </button>
                      </div>
                      {emailTestResult && (
                        <div className={`p-3 rounded-xl border text-xs font-medium ${emailTestResult.success ? "bg-blue-500/10 border-blue-500/20 text-blue-400" : "bg-red-500/10 border-red-500/20 text-red-400"}`}>
                          <div className="flex items-start gap-2">
                            {emailTestResult.success ? <IconCheck className="w-4 h-4 shrink-0 mt-0.5" /> : <IconX className="w-4 h-4 shrink-0 mt-0.5" />}
                            <span>{emailTestResult.message}</span>
                          </div>
                        </div>
                      )}
                    </form>
                  </div>
                </div>
              </div>

              <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-5 md:p-8 shadow-2xl">
                <div className="mb-6">
                  <h3 className="font-extrabold text-lg text-white uppercase tracking-wider flex items-center gap-2">
                    <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                    Liens Réseaux Sociaux & Contact
                  </h3>
                  <p className="text-slate-400 text-sm mt-2">Ces liens seront affichés dans le centre d'aide accessible par les utilisateurs.</p>
                </div>
                <form onSubmit={handleSaveHelpLinks} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2"><IconWhatsApp className="w-4 h-4 text-green-500" />WhatsApp Support <span className="text-slate-500 font-normal text-[10px]">(optionnel)</span></label>
                      <input type="text" value={helpLinks.whatsapp} onChange={(e) => setHelpLinks({ ...helpLinks, whatsapp: e.target.value })} placeholder="+22890000000 ou https://wa.me/22890000000" className="w-full p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20 transition-all" />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <IconWhatsAppGroup className="w-4 h-4 text-green-400" />
                        Lien Chaîne WhatsApp Billio
                        <span className="text-slate-500 font-normal text-[10px]">(optionnel)</span>
                      </label>
                      <input
                        type="text"
                        value={helpLinks.whatsappGroup || ""}
                        onChange={(e) => setHelpLinks({ ...helpLinks, whatsappGroup: e.target.value })}
                        placeholder="https://whatsapp.com/channel/..."
                        className="w-full p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20 transition-all"
                      />
                      <p className="text-[10px] text-slate-500">Collez ici le lien d'invitation à votre chaîne ou groupe WhatsApp (ex: https://whatsapp.com/channel/xxxx)</p>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 24 24"><path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z" /></svg>
                        Facebook <span className="text-slate-500 font-normal text-[10px]">(optionnel)</span>
                      </label>
                      <input type="text" value={helpLinks.facebook} onChange={(e) => setHelpLinks({ ...helpLinks, facebook: e.target.value })} placeholder="facebook.com/billio" className="w-full p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all" />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">TikTok <span className="text-slate-500 font-normal text-[10px]">(optionnel)</span></label>
                      <input type="text" value={helpLinks.tiktok} onChange={(e) => setHelpLinks({ ...helpLinks, tiktok: e.target.value })} placeholder="tiktok.com/@billio" className="w-full p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-400/20 transition-all" />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <svg className="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                        Site Web <span className="text-slate-500 font-normal text-[10px]">(optionnel)</span>
                      </label>
                      <input type="text" value={helpLinks.website} onChange={(e) => setHelpLinks({ ...helpLinks, website: e.target.value })} placeholder="www.billio.com" className="w-full p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all" />
                    </div>
                  </div>
                  {helpLinks.whatsappGroup && (
                    <div className="p-4 bg-green-500/5 border border-green-500/20 rounded-2xl flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#25D366] rounded-xl flex items-center justify-center shrink-0">
                        <IconWhatsAppGroup className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-green-400 uppercase tracking-wider">Aperçu — Chaîne WhatsApp Billio</p>
                        <p className="text-xs text-slate-400 truncate mt-0.5">{helpLinks.whatsappGroup}</p>
                      </div>
                      <a href={helpLinks.whatsappGroup} target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold text-green-400 hover:text-green-300 bg-green-500/10 px-3 py-1.5 rounded-lg border border-green-500/20 shrink-0">
                        Tester ↗
                      </a>
                    </div>
                  )}
                  <div className="pt-4 border-t border-slate-800">
                    <button type="submit" disabled={isSavingHelp} className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black rounded-2xl text-sm shadow-xl shadow-blue-600/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                      {isSavingHelp ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Sauvegarde...</> : <><IconCheck className="w-5 h-5" /> Enregistrer les liens</>}
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-5 md:p-8 shadow-2xl">
                <div className="mb-6">
                  <h3 className="font-extrabold text-lg text-white uppercase tracking-wider flex items-center gap-2">
                    <svg className="w-6 h-6 text-red-500" fill="currentColor" viewBox="0 0 24 24"><path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z" /></svg>
                    Tutoriels Vidéo YouTube
                  </h3>
                  <p className="text-slate-400 text-sm mt-2">Ajoutez des vidéos YouTube en utilisant le format d'intégration (embed).</p>
                </div>
                <form onSubmit={handleAddTutorial} className="space-y-4 mb-8 p-4 md:p-6 bg-slate-900/30 rounded-2xl border border-slate-700">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">Titre du tutoriel</label>
                      <input type="text" value={newTutorial.title} onChange={(e) => setNewTutorial({ ...newTutorial, title: e.target.value })} placeholder="Ex: Comment créer une facture" className="w-full p-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all" required />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">URL d'intégration (embed)</label>
                      <input type="text" value={newTutorial.embedUrl} onChange={(e) => setNewTutorial({ ...newTutorial, embedUrl: e.target.value })} placeholder="https://www.youtube.com/embed/VIDEO_ID" className="w-full p-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 transition-all" required />
                    </div>
                  </div>
                  <button type="submit" className="w-full py-3 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold rounded-xl text-sm shadow-lg shadow-red-600/30 transition-all flex justify-center items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    Ajouter le tutoriel
                  </button>
                </form>
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2">Tutoriels existants ({tutorials.length})</h4>
                  {tutorials.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 italic">Aucun tutoriel ajouté pour le moment</div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {tutorials.map((tutorial) => (
                        <div key={tutorial.id} className="bg-slate-900/50 border border-slate-700 rounded-2xl p-5 space-y-4 group hover:border-slate-600 transition-all">
                          {editingTutorial?.id === tutorial.id ? (
                            <form onSubmit={handleUpdateTutorial} className="space-y-3">
                              <input type="text" value={editingTutorial.title} onChange={(e) => setEditingTutorial({ ...editingTutorial, title: e.target.value })} className="w-full p-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm outline-none focus:border-blue-500" required />
                              <input type="text" value={editingTutorial.embedUrl} onChange={(e) => setEditingTutorial({ ...editingTutorial, embedUrl: e.target.value })} className="w-full p-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm outline-none focus:border-blue-500" required />
                              <div className="flex gap-2">
                                <button type="submit" className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg">Enregistrer</button>
                                <button type="button" onClick={() => setEditingTutorial(null)} className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-lg">Annuler</button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="aspect-video bg-slate-950 rounded-xl overflow-hidden">
                                <iframe src={tutorial.embedUrl} title={tutorial.title} className="w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen></iframe>
                              </div>
                              <div className="space-y-3">
                                <h5 className="font-bold text-white text-sm">{tutorial.title}</h5>
                                <div className="flex gap-2">
                                  <button onClick={() => setEditingTutorial(tutorial)} className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1">Modifier</button>
                                  <button onClick={() => handleDeleteTutorial(tutorial.id)} className="flex-1 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1 border border-red-500/20">Supprimer</button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB : ASSISTANT IA */}
          {activeTab === "ai" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className={`rounded-3xl p-5 border shadow-xl ${aiConfig.enabled ? "bg-[#0F172A] border-emerald-500/20" : "bg-[#0F172A] border-red-500/20"}`}>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Statut global</p>
                  <p className={`text-2xl font-black ${aiConfig.enabled ? "text-emerald-400" : "text-red-400"}`}>{aiConfig.enabled ? "IA active" : "IA coupée"}</p>
                  <p className="text-xs text-slate-500 mt-1">{aiConfig.enabled ? "Les nouveaux messages reçoivent une réponse automatique." : "Toutes les conversations escaladent vers un humain."}</p>
                </div>
                <div className="bg-[#0F172A] border border-amber-500/20 rounded-3xl p-5 shadow-xl">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Humain requis</p>
                  <p className="text-2xl font-black text-amber-400">{needsHumanCount}</p>
                  <p className="text-xs text-slate-500 mt-1">Conversations en attente d'un conseiller.</p>
                </div>
                <div className="bg-[#0F172A] border border-indigo-500/20 rounded-3xl p-5 shadow-xl">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">IA désactivée</p>
                  <p className="text-2xl font-black text-indigo-400">{aiDisabledCount}</p>
                  <p className="text-xs text-slate-500 mt-1">Fils repris manuellement par l'équipe.</p>
                </div>
              </div>
              <form onSubmit={handleSaveAiConfig} className="bg-[#0F172A] border border-slate-800 rounded-3xl p-5 md:p-8 shadow-2xl space-y-8">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div>
                    <h3 className="font-extrabold text-lg text-white uppercase tracking-wider flex items-center gap-2"><IconRobot className="w-6 h-6 text-violet-400" /> Configuration de l'assistant</h3>
                    <p className="text-slate-400 text-sm mt-2 max-w-2xl">Ces réglages sont lus en temps réel par la route <span className="text-violet-300 font-mono text-xs">/api/chat/ai-reply</span>.</p>
                  </div>
                  <button type="button" onClick={() => setAiConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
                    className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all ${aiConfig.enabled ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20"}`}>
                    <span className={`w-2 h-2 rounded-full ${aiConfig.enabled ? "bg-emerald-400" : "bg-red-400"}`}></span>
                    {aiConfig.enabled ? "Désactiver l'IA" : "Réactiver l'IA"}
                  </button>
                </div>
                {!aiConfig.enabled && (
                  <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">L'assistant est coupé globalement.</div>
                )}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label className="block text-xs font-black text-slate-300 uppercase tracking-widest">Prompt système</label>
                    <span className="text-[10px] text-slate-500 font-medium">{(aiConfig.systemPrompt || "").length} caractères</span>
                  </div>
                  <textarea value={aiConfig.systemPrompt} onChange={(e) => setAiConfig((prev) => ({ ...prev, systemPrompt: e.target.value }))} rows={16}
                    className="w-full p-4 bg-slate-950/70 border border-slate-700 rounded-2xl text-slate-200 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all font-mono leading-relaxed resize-y min-h-[280px]" />
                  <p className="text-[11px] text-slate-500">Le modèle doit répondre uniquement par <span className="text-amber-400 font-mono">[ESCALATE]</span> pour transférer à un humain.</p>
                </div>
                <div className="space-y-4">
                  <label className="block text-xs font-black text-slate-300 uppercase tracking-widest">Mots-clés d'escalade</label>
                  <p className="text-xs text-slate-500">Si le message client contient l'un de ces mots, l'API n'appelle pas Gemini et transmet directement à un humain.</p>
                  <div className="flex flex-wrap gap-2">
                    {(aiConfig.escalationKeywords || []).map((kw) => (
                      <span key={kw} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-xs text-slate-200">
                        {kw}
                        <button type="button" onClick={() => handleRemoveKeyword(kw)} className="text-slate-500 hover:text-red-400 transition-colors" title="Retirer">×</button>
                      </span>
                    ))}
                    {(aiConfig.escalationKeywords || []).length === 0 && <span className="text-xs text-slate-500 italic">Aucun mot-clé — les valeurs par défaut seront utilisées à l'enregistrement.</span>}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input type="text" value={newKeyword} onChange={(e) => setNewKeyword(e.target.value)} placeholder="Ajouter un mot-clé (ex: facture impayée)"
                      className="flex-1 p-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all" />
                    <button type="button" onClick={handleAddKeyword} className="px-5 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-sm border border-slate-700 shrink-0">Ajouter</button>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row gap-3">
                  <button type="button" onClick={handleResetAiDefaults} className="sm:w-auto px-5 py-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-2xl text-sm border border-slate-700">Restaurer les défauts</button>
                  <button type="submit" disabled={isSavingAi} className="flex-1 py-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black rounded-2xl text-sm shadow-xl shadow-violet-600/30 transition-all transform hover:scale-[1.01] active:scale-[0.99] flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                    {isSavingAi ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Sauvegarde...</> : <><IconCheck className="w-5 h-5" />Enregistrer la configuration IA</>}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ⭐ TAB : MESSAGERIE — BUG CORRIGÉ (min-h-0 partout dans la chaîne flex) */}
          {activeTab === "messages" && (
            <div className="bg-[#0F172A] border border-slate-800 rounded-3xl shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] h-[calc(100vh-220px)] min-h-[520px]">

                {/* Liste des conversations */}
                <div className={`min-h-0 h-full border-r border-slate-800 flex-col bg-slate-950/30 ${selectedChatId ? 'hidden md:flex' : 'flex'}`}>
                  <div className="p-5 border-b border-slate-800 space-y-3 shrink-0">
                    <h3 className="font-extrabold text-sm text-white uppercase tracking-wider flex items-center gap-2">
                      <IconChat /> Conversations ({conversations.length})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { key: "all", label: "Tous" },
                        { key: "human", label: `Humain ${needsHumanCount ? `(${needsHumanCount})` : ""}` },
                        { key: "human-taken", label: "Repris" },
                        { key: "ai", label: "IA active" },
                      ].map((f) => (
                        <button key={f.key} type="button" onClick={() => setChatFilter(f.key)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-colors ${chatFilter === f.key ? "bg-blue-600 text-white border-blue-500" : "bg-slate-900 text-slate-400 border-slate-700 hover:text-white"}`}>
                          {f.label}
                        </button>
                      ))}
                    </div>
                    {!aiConfig.enabled && <p className="text-[10px] text-red-400 font-semibold">IA globale désactivée — tout remonte vers vous.</p>}
                  </div>

                  {/* ⭐ FIX : min-h-0 pour permettre le scroll de la liste */}
                  <div className="flex-1 min-h-0 overflow-y-auto">
                    {visibleConversations.length === 0 ? (
                      <div className="text-center py-12 px-4 text-slate-500 text-sm italic">
                        {conversations.length === 0 ? "Aucun message reçu pour le moment." : "Aucune conversation dans ce filtre."}
                      </div>
                    ) : (
                      visibleConversations.map((conv) => {
                        const clientInfo = getClientInfo(conv.id);
                        const displayName = clientInfo?.companyName || conv.userEmail || "Client inconnu";
                        const isSelected = selectedChatId === conv.id;
                        return (
                          <button key={conv.id} type="button" onClick={() => setSelectedChatId(conv.id)}
                            className={`w-full text-left p-4 border-b border-slate-800/50 transition-colors flex items-start gap-3 ${isSelected ? "bg-blue-600/10 border-l-4 border-l-blue-500" : conv.needsHuman ? "bg-amber-500/5 hover:bg-amber-500/10 border-l-4 border-l-amber-500" : "hover:bg-slate-800/40 border-l-4 border-l-transparent"}`}>
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-slate-700 to-slate-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                              {displayName.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-bold text-white text-sm truncate">{displayName}</p>
                                <span className="text-[10px] text-slate-500 shrink-0">{formatChatTime(conv.lastMessageAt)}</span>
                              </div>
                              <p className="text-xs text-slate-400 truncate mt-0.5">
                                {conv.lastSenderIsAdmin && <span className="text-blue-400">Vous : </span>}
                                {conv.lastMessage}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1.5">
                                {conv.needsHuman && <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/20">Humain requis</span>}
                                {conv.aiEnabled === false ? (
                                  <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">IA coupée</span>
                                ) : (
                                  <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 inline-flex items-center gap-1"><IconRobot className="w-3 h-3" /> IA</span>
                                )}
                              </div>
                            </div>
                            {conv.unreadByAdmin > 0 && (
                              <span className="bg-red-500 text-white text-[10px] font-black rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center shrink-0">{conv.unreadByAdmin}</span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Zone de conversation */}
                <div className={`min-h-0 h-full flex-col bg-slate-900/20 ${selectedChatId ? 'flex' : 'hidden md:flex'}`}>
                  {selectedChatId ? (
                    <>
                      <div className="p-4 md:p-5 border-b border-slate-800 flex items-center gap-3 bg-slate-900/50 shrink-0">
                        <button type="button" onClick={() => setSelectedChatId(null)} className="md:hidden p-1 text-slate-400 hover:text-white shrink-0">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                        </button>
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                          {(selectedClientInfo?.companyName || selectedConversation?.userEmail || "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-white text-sm truncate">{selectedClientInfo?.companyName || selectedConversation?.userEmail || selectedChatId}</h4>
                          <p className="text-xs text-slate-400 truncate">{selectedClientInfo?.email || selectedConversation?.userEmail}</p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 shrink-0">
                          {selectedConversation?.needsHuman && (
                            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/20">Humain requis</span>
                          )}
                          {selectedAiEnabled ? (
                            <button type="button" onClick={() => handleTakeoverChat(selectedChatId)} disabled={isUpdatingChatAi}
                              className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50">
                              Prendre la main
                            </button>
                          ) : (
                            <button type="button" onClick={() => handleReenableAi(selectedChatId)} disabled={isUpdatingChatAi}
                              className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/20 disabled:opacity-50">
                              Réactiver l'IA
                            </button>
                          )}
                        </div>
                      </div>

                      {/* ⭐ FIX PRINCIPAL DU BUG : min-h-0 sur le conteneur scrollable des messages */}
                      <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 space-y-4">
                        {chatMessages.length === 0 && (
                          <div className="flex items-center justify-center h-full text-slate-600 text-sm italic">Chargement des messages...</div>
                        )}
                        {chatMessages.map((msg) => (
                          <div key={msg.id} className={`flex ${msg.isAdmin ? 'justify-end' : 'justify-start'}`}>
                            <div className="max-w-[80%] md:max-w-[70%]">
                              {msg.isAI && (
                                <div className="flex items-center gap-1 mb-1 ml-1">
                                  <IconRobot className="w-3 h-3 text-indigo-400" />
                                  <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wide">Assistant IA</span>
                                </div>
                              )}
                              <div className={`p-3 rounded-2xl text-sm shadow-sm break-words ${msg.isAdmin ? 'bg-blue-600 text-white rounded-br-none' : msg.isAI ? 'bg-indigo-500/15 text-indigo-100 border border-indigo-500/30 rounded-bl-none' : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-none'}`}>
                                {msg.text}
                              </div>
                              <div className={`text-[10px] text-slate-500 mt-1 ${msg.isAdmin ? 'text-right' : 'text-left'}`}>
                                {formatChatTime(msg.timestamp)}
                              </div>
                            </div>
                          </div>
                        ))}
                        <div ref={messagesEndRef} />
                      </div>

                      <form onSubmit={handleSendReply} className="p-3 md:p-4 border-t border-slate-800 bg-slate-900/50 space-y-2 shrink-0">
                        {selectedAiEnabled && (
                          <p className="text-[10px] text-amber-400 font-medium px-1">Envoyer une réponse coupe automatiquement l'IA sur cette conversation.</p>
                        )}
                        <div className="flex gap-2">
                          <input type="text" value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Écrire une réponse..."
                            className="flex-1 p-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all min-w-0" />
                          <button type="submit" disabled={isSendingReply} className="bg-blue-600 hover:bg-blue-500 text-white p-3 rounded-xl transition-all disabled:opacity-50 shrink-0">
                            {isSendingReply ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <IconSend />}
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-3">
                      <IconChat />
                      <p className="text-sm font-medium">Sélectionnez une conversation pour répondre</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ⭐ NOUVEAU TAB : JOURNAL DES ENVOIS (LOGS TEMPS RÉEL) */}
          {activeTab === "logs" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="bg-[#0F172A] border border-slate-800 rounded-3xl p-5 md:p-8 shadow-2xl">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                  <div>
                    <h3 className="font-extrabold text-lg text-white uppercase tracking-wider flex items-center gap-2">
                      <IconLogs className="w-6 h-6 text-cyan-400" /> Journal des Envois
                    </h3>
                    <p className="text-slate-400 text-sm mt-2">Historique complet des notifications WhatsApp et Email envoyées (manuelles, groupées, tests).</p>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-emerald-400 font-bold uppercase tracking-wider shrink-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Live
                  </div>
                </div>

                {/* Stats rapides */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                  <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-3 text-center">
                    <p className="text-xl font-black text-white">{notificationLogs.length}</p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">Total (200 derniers)</p>
                  </div>
                  <div className="bg-slate-900/50 border border-emerald-500/20 rounded-xl p-3 text-center">
                    <p className="text-xl font-black text-emerald-400">{notificationLogs.filter(l => l.channel === "whatsapp" && l.success).length}</p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase mt-1 flex items-center justify-center gap-1"><IconWhatsApp className="w-3 h-3" /> Réussis</p>
                  </div>
                  <div className="bg-slate-900/50 border border-blue-500/20 rounded-xl p-3 text-center">
                    <p className="text-xl font-black text-blue-400">{notificationLogs.filter(l => l.channel === "email" && l.success).length}</p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase mt-1 flex items-center justify-center gap-1"><IconMail className="w-3 h-3" /> Réussis</p>
                  </div>
                  <div className="bg-slate-900/50 border border-red-500/20 rounded-xl p-3 text-center">
                    <p className="text-xl font-black text-red-400">{notificationLogs.filter(l => l.success === false).length}</p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">Échecs</p>
                  </div>
                </div>

                {/* Filtres */}
                <div className="flex flex-col sm:flex-row gap-3 mb-6">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { key: "all", label: "Tous" },
                      { key: "whatsapp", label: "WhatsApp" },
                      { key: "email", label: "Email" },
                      { key: "failed", label: "Échecs" },
                    ].map((f) => (
                      <button key={f.key} onClick={() => setLogsChannelFilter(f.key)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider border transition-colors ${logsChannelFilter === f.key ? "bg-cyan-600 text-white border-cyan-500" : "bg-slate-900 text-slate-400 border-slate-700 hover:text-white"}`}>
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative flex-1 max-w-xs">
                    <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    <input type="text" placeholder="Chercher entreprise / contact..." value={logsSearchTerm} onChange={(e) => setLogsSearchTerm(e.target.value)}
                      className="pl-10 pr-4 py-2.5 text-xs bg-slate-900 border border-slate-700 rounded-xl outline-none text-white focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all w-full shadow-inner" />
                  </div>
                </div>

                {/* Liste des logs (scrollable) */}
                <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                  {filteredLogs.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 italic text-sm">Aucun envoi enregistré pour le moment.</div>
                  ) : (
                    filteredLogs.map((log) => (
                      <div key={log.id} className={`flex items-center gap-4 p-4 rounded-2xl border transition-colors ${log.success === false ? "bg-red-500/5 border-red-500/20" : "bg-slate-900/40 border-slate-800 hover:border-slate-700"}`}>
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${log.channel === "whatsapp" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"}`}>
                          {log.channel === "whatsapp" ? <IconWhatsApp className="w-5 h-5" /> : <IconMail className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-white text-sm truncate">{log.companyName || "Client inconnu"}</p>
                            <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${log.success === false ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"}`}>
                              {log.success === false ? "Échec" : "Envoyé"}
                            </span>
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                              {log.triggeredBy === "auto" ? "Auto" : log.triggeredBy === "manual-bulk" ? "Groupé" : log.triggeredBy === "test" ? "Test" : "Manuel"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 truncate mt-0.5">{log.to}</p>
                          {log.messagePreview && (
                            <p className="text-[11px] text-slate-500 truncate mt-1 italic">"{log.messagePreview}"</p>
                          )}
                          {log.error && (
                            <p className="text-[11px] text-red-400 mt-1">Erreur : {log.error}</p>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 shrink-0 whitespace-nowrap">{formatLogTime(log.createdAt)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
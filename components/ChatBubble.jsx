"use client";

// Bulle d'aide présente sur toutes les pages (assistant IA pour les inscrits).
import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  collection, doc, getDoc, addDoc, setDoc, updateDoc,
  query, orderBy, onSnapshot, serverTimestamp, increment
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { FaWhatsapp, FaComments, FaTimes, FaPaperPlane, FaRobot } from "react-icons/fa";
import { db, auth } from "@/firebase";
import { authedPost } from "@/lib/authedFetch";

const BUBBLE_POSITION = "print:hidden fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end";
const WHATSAPP_URL = "https://wa.me/22897428298";

export default function ChatBubble() {
  const pathname = usePathname();
  // undefined : connexion pas encore vérifiée ; null : visiteur
  const [user, setUser] = useState(undefined);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [sendError, setSendError] = useState("");
  const scrollRef = useRef(null);
  const messagesRef = useRef(messages);

  useEffect(() => { messagesRef.current = messages; }, [messages]);

  useEffect(() => onAuthStateChanged(auth, (currentUser) => {
    setUser(currentUser);
    setMessages([]);
    setUnreadCount(0);
  }), []);

  // Le centre d'aide ouvre la bulle avec son bouton « Ouvrir le chat »
  useEffect(() => {
    const open = () => setIsChatOpen(true);
    window.addEventListener("billio:open-chat", open);
    return () => window.removeEventListener("billio:open-chat", open);
  }, []);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, "chats", user.uid), (docSnap) => {
      if (docSnap.exists()) setUnreadCount(docSnap.data().unreadByUser || 0);
    }, (error) => { console.warn("Listener chat doc arrêté :", error.message); });
  }, [user]);

  useEffect(() => {
    if (!user || !isChatOpen) return;
    const q = query(collection(db, "chats", user.uid, "messages"), orderBy("timestamp", "asc"));
    return onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 100);
    }, (error) => { console.warn("Listener messages arrêté :", error.message); });
  }, [user, isChatOpen]);

  useEffect(() => {
    if (isChatOpen && user && unreadCount > 0) {
      updateDoc(doc(db, "chats", user.uid), { unreadByUser: 0 }).catch(() => {});
    }
  }, [isChatOpen, user, unreadCount]);

  // À l'ouverture et pendant la saisie de l'assistant, rester sur le dernier message
  useEffect(() => {
    if (isChatOpen) scrollRef.current?.scrollIntoView({ block: "nearest" });
  }, [isChatOpen, isAiTyping]);

  const triggerAiResponse = useCallback(async (userMessage) => {
    if (!user) return;
    setIsAiTyping(true);
    try {
      const chatDocSnap = await getDoc(doc(db, "chats", user.uid));
      const chatData = chatDocSnap.exists() ? chatDocSnap.data() : {};
      if (chatData.aiEnabled === false) return; // un conseiller a pris la main

      // Panne ou réseau coupé : le client reçoit quand même une réponse
      let data = { escalate: true, unavailable: true };
      try {
        const res = await authedPost("/api/chat/ai-reply", {
          message: userMessage,
          history: messagesRef.current.slice(-9),
        });
        if (res.ok) data = await res.json();
      } catch (error) { console.error("Assistant injoignable :", error); }

      if (data.escalate) {
        await setDoc(doc(db, "chats", user.uid), { needsHuman: true, unreadByAdmin: increment(1) }, { merge: true });
        // La notice n'est pas répétée tant que la conversation attend un conseiller
        if (chatData.needsHuman) return;
        await addDoc(collection(db, "chats", user.uid, "messages"), {
          text: data.unavailable
            ? "L'assistant est momentanément indisponible. Votre message est transmis à notre équipe, qui vous répondra ici."
            : "Je transmets votre question à un conseiller de notre équipe qui vous répondra sous peu. Merci de votre patience 🙏",
          senderId: "ai", isAdmin: false, isAI: true, timestamp: serverTimestamp(),
        });
      } else if (data.reply) {
        await addDoc(collection(db, "chats", user.uid, "messages"), {
          text: data.reply, senderId: "ai", isAdmin: false, isAI: true, timestamp: serverTimestamp(),
        });
        await setDoc(doc(db, "chats", user.uid), {
          lastMessage: data.reply, lastMessageAt: serverTimestamp(), lastSenderIsAdmin: false,
        }, { merge: true });
      }
    } catch (error) { console.error("Erreur réponse IA :", error); }
    finally { setIsAiTyping(false); }
  }, [user]);

  const sendMessage = async (e) => {
    e.preventDefault();
    // Un seul message à la fois : évite les réponses en double et la saturation du quota
    if (!newMessage.trim() || !user || isAiTyping) return;
    const messageText = newMessage.trim();
    setNewMessage("");
    setSendError("");
    try {
      await addDoc(collection(db, "chats", user.uid, "messages"), {
        text: messageText, senderId: user.uid, isAdmin: false, isAI: false, timestamp: serverTimestamp(),
      });
      await setDoc(doc(db, "chats", user.uid), {
        userEmail: user.email, lastMessage: messageText, lastMessageAt: serverTimestamp(),
        lastSenderIsAdmin: false, unreadByUser: 0,
      }, { merge: true });
      triggerAiResponse(messageText);
    } catch (error) {
      console.error("Erreur envoi message :", error);
      setNewMessage(messageText);
      setSendError("Message non envoyé. Vérifiez votre connexion puis réessayez.");
    }
  };

  // La page d'administration a sa propre messagerie
  if (user === undefined || pathname?.startsWith("/admin")) return null;

  return (
    <div className={BUBBLE_POSITION}>
      {isChatOpen && !user && (
        <div className="mb-3 w-[calc(100vw-2rem)] sm:w-[340px] bg-white rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.3)] border border-slate-200 overflow-hidden">
          <div className="bg-blue-600 p-4 text-white">
            <h3 className="font-bold text-sm">Une question sur Billio ?</h3>
            <p className="text-xs text-blue-100 mt-1">Nous vous répondons avec plaisir.</p>
          </div>
          <div className="p-4 space-y-2">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#25D366] hover:bg-[#1ebe57] text-white text-sm font-bold">
              <FaWhatsapp className="w-5 h-5" /> Écrire sur WhatsApp
            </a>
            <Link href="/login" onClick={() => setIsChatOpen(false)} className="block text-center w-full py-3 rounded-xl border border-slate-200 text-slate-800 text-sm font-bold hover:bg-slate-50">
              Se connecter pour discuter
            </Link>
            <Link href="/signup" onClick={() => setIsChatOpen(false)} className="block text-center text-xs font-semibold text-blue-600 hover:underline pt-1">
              Créer un compte gratuit
            </Link>
          </div>
        </div>
      )}

      {isChatOpen && user && (
        <div className="mb-4 w-[calc(100vw-2rem)] sm:w-[380px] h-[500px] max-h-[70dvh] bg-white rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.3)] border border-slate-200 flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 duration-300">
          <div className="bg-blue-600 p-4 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center font-bold">B</div>
              <div>
                <h3 className="font-bold text-sm">Support Billio</h3>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                  <p className="text-[10px] text-blue-100">Assistant IA + Équipe en ligne</p>
                </div>
              </div>
            </div>
            <button type="button" onClick={() => setIsChatOpen(false)} className="hover:bg-blue-700 p-2 rounded-lg transition-colors">
              <FaTimes className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
            {messages.length === 0 && (
              <div className="text-center py-10 px-6">
                <FaRobot className="w-8 h-8 text-blue-300 mx-auto mb-3" />
                <p className="text-slate-400 text-sm">
                  Posez-nous vos questions ici ! Notre assistant IA vous répond instantanément, un conseiller humain prend le relais si nécessaire.
                </p>
              </div>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.isAdmin || msg.isAI ? 'justify-start' : 'justify-end'}`}>
                <div className="max-w-[85%]">
                  {msg.isAI && (
                    <div className="flex items-center gap-1 mb-1 ml-1">
                      <FaRobot className="w-3 h-3 text-blue-400" />
                      <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wide">Assistant IA</span>
                    </div>
                  )}
                  <div className={`p-3 rounded-2xl text-sm shadow-sm whitespace-pre-wrap break-words ${msg.isAdmin ? 'bg-white text-slate-800 border border-slate-200 rounded-bl-none' : msg.isAI ? 'bg-indigo-50 text-slate-800 border border-indigo-100 rounded-bl-none' : 'bg-blue-600 text-white rounded-br-none'}`}>
                    {msg.text}
                  </div>
                </div>
              </div>
            ))}
            {isAiTyping && (
              <div className="flex justify-start">
                <div className="bg-indigo-50 border border-indigo-100 rounded-2xl rounded-bl-none px-4 py-3 flex gap-1 items-center">
                  <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
            <div ref={scrollRef} />
          </div>
          {sendError && <p role="alert" className="px-4 py-2 bg-red-50 text-red-700 text-xs shrink-0">{sendError}</p>}
          <form onSubmit={sendMessage} className="p-3 bg-white border-t flex gap-2 shrink-0">
            <input type="text" maxLength={2000} value={newMessage} onChange={(e) => setNewMessage(e.target.value)} placeholder="Votre message..." className="flex-1 min-w-0 p-3 bg-slate-100 rounded-xl text-sm outline-none text-slate-900 border-none focus:ring-2 focus:ring-blue-500" />
            <button type="submit" aria-label="Envoyer" disabled={isAiTyping || !newMessage.trim()} className="bg-blue-600 text-white p-3 rounded-xl hover:bg-blue-700 transition-all shrink-0 disabled:opacity-50"><FaPaperPlane className="w-4 h-4" /></button>
          </form>
        </div>
      )}
      <button
        type="button"
        onClick={() => setIsChatOpen(!isChatOpen)}
        aria-label={isChatOpen ? "Fermer le chat" : "Ouvrir le chat"}
        className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-[0_10px_30px_rgba(59,130,246,0.6)] flex items-center justify-center transition-all duration-300 transform hover:scale-110 active:scale-95 bg-blue-600 text-white cursor-pointer"
      >
        {isChatOpen ? <FaTimes className="w-6 h-6" /> : <FaComments className="w-7 h-7" />}
        {!isChatOpen && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[11px] font-black rounded-full min-w-[22px] h-[22px] px-1 flex items-center justify-center border-2 border-white animate-bounce">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}

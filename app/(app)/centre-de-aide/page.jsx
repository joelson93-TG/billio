"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CATEGORIES, ARTICLES, searchArticles } from "@/lib/helpCenter";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/firebase";
import { FaWhatsapp, FaFacebookF, FaTiktok, FaGlobe } from "react-icons/fa";

// --- Helpers ---
const cleanYouTubeEmbedUrl = (url) => {
  if (!url) return "#";
  try {
    const baseUrl = url.split('?')[0];
    if (!baseUrl.includes("youtube.com/embed/")) return "#";
    return baseUrl;
  } catch { return "#"; }
};

// --- Icône Groupe/Chaîne WhatsApp ---
function IconWhatsAppChannel({ className = "w-7 h-7" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}

// --- Un article dépliable ---
function Article({ article, open, onToggle }) {
  return (
    <div id={`aide-${article.id}`} className="bg-white rounded-2xl border border-slate-200 overflow-hidden scroll-mt-20">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left hover:bg-slate-50">
        <span className="font-semibold text-slate-900 text-sm sm:text-base">{article.title}</span>
        <span aria-hidden="true" className={`text-blue-600 text-xl leading-none transition-transform ${open ? "rotate-45" : ""}`}>+</span>
      </button>
      {open && (
        <div className="px-4 sm:px-5 pb-5 space-y-3 text-sm text-slate-700 leading-relaxed">
          {article.steps && (
            <ol className="space-y-2">
              {article.steps.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          )}
          {article.text?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {article.tip && <p className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-amber-900">💡 {article.tip}</p>}
          {article.link && (
            <Link href={article.link.href} className="inline-block px-4 py-2 rounded-xl bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100">{article.link.label}</Link>
          )}
        </div>
      )}
    </div>
  );
}

// --- Composant Principal ---
export default function HelpCenterPage() {
  const [links, setLinks] = useState({ whatsapp: "", facebook: "", tiktok: "", website: "", whatsappGroup: "" });
  const [tutorials, setTutorials] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedVideos, setLoadedVideos] = useState({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(null);
  const [openId, setOpenId] = useState(null);

  const results = searchArticles(query);
  const searching = query.trim().length > 1;
  const current = CATEGORIES.find((c) => c.id === category);
  const shown = searching
    ? results
    : current
      ? ARTICLES.filter((a) => a.category === current.id)
      : ARTICLES.filter((a) => a.popular);

  useEffect(() => {
    const fetchHelpData = async () => {
      try {
        const linksDoc = await getDoc(doc(db, "settings", "help_center_links"));
        if (linksDoc.exists()) setLinks(linksDoc.data());
        const tutorialsSnap = await getDocs(collection(db, "tutorials"));
        setTutorials(tutorialsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (error) { console.error(error); }
      finally { setIsLoading(false); }
    };
    fetchHelpData();
  }, []);

  const formatWhatsAppLink = (num) => num?.startsWith("http") ? num : `https://wa.me/${num?.replace(/[^0-9]/g, "")}`;
  const formatLink = (l) => (l?.startsWith("http") ? l : `https://${l}`) || "#";

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-10 pb-20">

        {/* 1. En-tête et recherche */}
        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 md:p-10 rounded-3xl text-white">
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Comment pouvons-nous vous aider ?</h1>
          <p className="mt-2 text-sm md:text-base text-blue-100">Cherchez votre question ou choisissez un sujet.</p>
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpenId(null); }}
            placeholder="Ex : imprimer une facture, acompte, cachet…"
            aria-label="Rechercher dans l'aide"
            className="mt-5 w-full max-w-2xl rounded-2xl bg-white px-4 py-3.5 text-base text-slate-900 outline-none focus:ring-4 focus:ring-white/40"
          />
        </div>

        {/* 2. Sujets */}
        {!searching && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => { setCategory(category === c.id ? null : c.id); setOpenId(null); }}
                className={`text-left p-4 rounded-2xl border transition-colors ${category === c.id ? "bg-blue-50 border-blue-500" : "bg-white border-slate-200 hover:border-blue-300"}`}
              >
                <span aria-hidden="true" className="text-2xl">{c.icon}</span>
                <span className="block mt-2 font-bold text-slate-900 text-sm">{c.title}</span>
                <span className="block mt-0.5 text-xs text-slate-500">{c.description}</span>
              </button>
            ))}
          </div>
        )}

        {/* 3. Articles */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            {searching ? `${results.length} réponse${results.length > 1 ? "s" : ""}` : current ? current.title : "Questions les plus fréquentes"}
          </h2>
          {shown.length === 0 && (
            <p className="bg-white rounded-2xl border border-slate-200 p-5 text-sm text-slate-600">
              Aucun article ne correspond. Essayez un mot plus simple, ou posez la question au support ci-dessous.
            </p>
          )}
          {shown.map((article) => (
            <Article key={article.id} article={article} open={openId === article.id} onToggle={() => setOpenId(openId === article.id ? null : article.id)} />
          ))}
        </section>

        {/* 4. Support */}
        <section className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-slate-900">Vous n'avez pas trouvé ?</h2>
            <p className="text-sm text-slate-600 mt-1">Expliquez-nous ce que vous faisiez et joignez une capture d'écran si possible.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button type="button" onClick={() => window.dispatchEvent(new Event("billio:open-chat"))} className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">
              Ouvrir le chat
            </button>
            {links.whatsapp && (
              <a href={formatWhatsAppLink(links.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#25D366] hover:bg-[#1ebe57] text-white text-sm font-bold">
                <FaWhatsapp className="w-5 h-5" /> WhatsApp
              </a>
            )}
          </div>
        </section>

        {/* 5. Tutoriels vidéo */}
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200 space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <svg className="w-8 h-8 text-red-600 shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
            </svg>
            <h2 className="text-2xl font-bold text-slate-900">Tutoriels Vidéos</h2>
          </div>
          {isLoading ? (
            <div className="text-center py-12 text-slate-400">Chargement des vidéos…</div>
          ) : tutorials.length === 0 ? (
            <div className="text-center py-12 text-slate-400 italic">Aucun tutoriel disponible pour le moment.</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {tutorials.map((video) => (
                <div key={video.id} className="space-y-3">
                  <div className="aspect-video bg-slate-900 rounded-xl overflow-hidden shadow-sm border border-slate-200 relative">
                    {!loadedVideos[video.id] && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-800"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div></div>
                    )}
                    <iframe
                      src={cleanYouTubeEmbedUrl(video.embedUrl)}
                      title={video.title}
                      className={`w-full h-full transition-opacity duration-500 ${loadedVideos[video.id] ? 'opacity-100' : 'opacity-0'}`}
                      allowFullScreen loading="lazy"
                      onLoad={() => setLoadedVideos(p => ({ ...p, [video.id]: true }))}
                    ></iframe>
                  </div>
                  <h3 className="font-semibold text-slate-800 text-lg">{video.title}</h3>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 6. Réseaux */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {/* ⭐ NOUVEAU : Chaîne / Groupe WhatsApp Billio */}
          {links.whatsappGroup && (
            <a
              href={links.whatsappGroup}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 p-5 bg-white rounded-2xl border border-slate-200 hover:border-green-400 hover:shadow-md transition-all group shadow-sm relative overflow-hidden"
            >
              {/* Badge "NOUVEAU" */}
              <span className="absolute top-2 right-2 text-[9px] font-black bg-green-500 text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                Rejoindre
              </span>
              <div className="w-12 h-12 bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <IconWhatsAppChannel className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Chaîne Billio</h3>
                <p className="text-xs text-slate-500">Actualités & annonces</p>
              </div>
            </a>
          )}

          {/* Facebook */}
          {links.facebook && (
            <a href={formatLink(links.facebook)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 p-5 bg-white rounded-2xl border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all group shadow-sm">
              <div className="w-12 h-12 bg-[#1877F2] text-white rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <FaFacebookF className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Facebook</h3>
                <p className="text-xs text-slate-500">Actualités</p>
              </div>
            </a>
          )}

          {/* TikTok */}
          {links.tiktok && (
            <a href={formatLink(links.tiktok)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 p-5 bg-white rounded-2xl border border-slate-200 hover:border-slate-500 hover:shadow-md transition-all group shadow-sm">
              <div className="w-12 h-12 bg-black text-white rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <FaTiktok className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">TikTok</h3>
                <p className="text-xs text-slate-500">Vidéos & Astuces</p>
              </div>
            </a>
          )}

          {/* Site Web */}
          {links.website && (
            <a href={formatLink(links.website)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 p-5 bg-white rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all group shadow-sm">
              <div className="w-12 h-12 bg-indigo-600 text-white rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <FaGlobe className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Site Web</h3>
                <p className="text-xs text-slate-500">Visitez-nous</p>
              </div>
            </a>
          )}
        </div>

      </div>
    </div>
  );
}
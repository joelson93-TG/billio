"use client";

import React, { useEffect, useState } from "react";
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

// --- Composant Principal ---
export default function HelpCenterPage() {
  const [links, setLinks] = useState({ whatsapp: "", facebook: "", tiktok: "", website: "", whatsappGroup: "" });
  const [tutorials, setTutorials] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedVideos, setLoadedVideos] = useState({});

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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-10 pb-20">

        {/* 1. En-tête */}
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Centre d'aide & Tutoriels</h1>
          <p className="mt-2 text-base text-slate-600 max-w-2xl">
            Retrouvez ici toutes les ressources pour maîtriser Billio ou contactez notre support.
          </p>
        </div>

        {/* 2. Réseaux Sociaux & Liens de contact */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {/* WhatsApp Support */}
          {links.whatsapp && (
            <a href={formatWhatsAppLink(links.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 p-5 bg-white rounded-2xl border border-slate-200 hover:border-green-400 hover:shadow-md transition-all group shadow-sm">
              <div className="w-12 h-12 bg-[#25D366] text-white rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <FaWhatsapp className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">WhatsApp</h3>
                <p className="text-xs text-slate-500">Assistance directe</p>
              </div>
            </a>
          )}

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

        {/* ⭐ Bannière de promotion Chaîne WhatsApp (si renseignée) */}
        {links.whatsappGroup && (
          <div className="bg-gradient-to-r from-[#25D366]/10 to-[#128C7E]/10 border border-[#25D366]/30 rounded-2xl p-5 md:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-[#25D366] to-[#128C7E] rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-green-500/20">
              <IconWhatsAppChannel className="w-8 h-8 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-extrabold text-slate-900 text-lg">Rejoignez la chaîne WhatsApp Billio !</h3>
              <p className="text-slate-600 text-sm mt-1">
                Restez informé des dernières nouveautés, mises à jour et conseils exclusifs directement sur WhatsApp.
              </p>
            </div>
            <a
              href={links.whatsappGroup}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 flex items-center gap-2 px-5 py-3 bg-[#25D366] hover:bg-[#20BA5A] text-white font-bold rounded-xl text-sm transition-all hover:scale-105 shadow-md shadow-green-500/30"
            >
              <IconWhatsAppChannel className="w-4 h-4" />
              Rejoindre maintenant
            </a>
          </div>
        )}

        {/* 3. Tutoriels */}
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200 space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <svg className="w-8 h-8 text-red-600 shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
            </svg>
            <h2 className="text-2xl font-bold text-slate-900">Tutoriels Vidéos</h2>
          </div>
          {tutorials.length === 0 ? (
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

      </div>
    </div>
  );
}
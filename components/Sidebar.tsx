"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "@/firebase";
import { useRouter } from "next/navigation";

// Menu replié ou non sur ordinateur, mémorisé dans le navigateur
const COLLAPSE_KEY = "billio:menu-replie";
const COLLAPSE_EVENT = "billio:menu";
const subscribeCollapsed = (notify: () => void) => {
  window.addEventListener(COLLAPSE_EVENT, notify);
  return () => window.removeEventListener(COLLAPSE_EVENT, notify);
};
const readCollapsed = () => {
  try { return localStorage.getItem(COLLAPSE_KEY) === "1"; } catch { return false; }
};
const writeCollapsed = (value: boolean) => {
  try { localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0"); } catch {}
  window.dispatchEvent(new Event(COLLAPSE_EVENT));
};

function Hamburger({ label, onClick, expanded, className }: { label: string; onClick: () => void; expanded: boolean; className: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-expanded={expanded} aria-controls="menu-lateral"
      className={`w-10 h-10 shrink-0 flex items-center justify-center rounded-xl cursor-pointer transition-colors ${className}`}>
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const closeMobile = () => setMobileOpen(false);

  // Sur téléphone : Échap ferme le menu et la page derrière ne défile pas
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && user.email === "admin@jblessconsulting.com") {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Erreur lors de la déconnexion :", error);
    } finally {
      router.push("/login");
    }
  };

  const navItems = [
    {
      name: "Tableau de bord",
      fullName: "Tableau de bord",
      href: "/dashboard",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
    },
    {
      name: "Factures",
      fullName: "Factures",
      href: "/factures",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      name: "Clients",
      fullName: "Clients",
      href: "/clients",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      name: "Catalogue",
      fullName: "Catalogue",
      href: "/catalogue",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
    },
    {
      name: "Paramètres", 
      fullName: "Paramètres Société",
      href: "/settings",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      name: "Centre d'aide",
      fullName: "Centre d'aide",
      href: "/centre-de-aide",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
  ];

  const isCurrent = (href: string) => pathname === href || (href !== "/dashboard" && !!pathname?.startsWith(href));
  const currentName = navItems.find((item) => isCurrent(item.href))?.name || "Billio";
  const itemClass = "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors";

  return (
    <>
      {/* Téléphone : barre du haut avec le bouton menu */}
      <header className="md:hidden print:hidden fixed top-0 inset-x-0 h-16 z-40 flex items-center gap-3 px-3 bg-slate-900 border-b border-slate-800 text-white">
        <Hamburger label="Ouvrir le menu" expanded={mobileOpen} onClick={() => setMobileOpen(true)} className="hover:bg-slate-800" />
        <span className="font-bold truncate">{currentName}</span>
      </header>

      <div aria-hidden="true" onClick={closeMobile}
        className={`md:hidden print:hidden fixed inset-0 z-40 bg-slate-950/60 transition-opacity duration-300 ${mobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`} />

      {/* Ordinateur, menu replié : il ne reste que le bouton pour le rouvrir */}
      {collapsed && (
        <div className="hidden md:block print:hidden shrink-0 w-14">
          <div className="sticky top-0 z-50 pt-3 pl-2">
            <Hamburger label="Afficher le menu" expanded={false} onClick={() => writeCollapsed(false)} className="bg-slate-900 text-white shadow-md hover:bg-slate-700" />
          </div>
        </div>
      )}

      <aside id="menu-lateral"
        className={`print:hidden shrink-0 overflow-hidden bg-slate-900 z-50
                    fixed top-0 left-0 h-dvh w-72 max-w-[85vw] shadow-2xl transition-all duration-300 motion-reduce:transition-none
                    md:sticky md:h-screen md:max-w-none md:shadow-none md:translate-x-0
                    ${mobileOpen ? "translate-x-0 visible" : "-translate-x-full invisible"}
                    ${collapsed ? "md:w-0 md:invisible" : "md:w-64 md:visible"}`}
      >
        <div className="w-72 max-w-[85vw] md:w-64 h-full flex flex-col">
          <div className="h-16 shrink-0 flex items-center gap-2.5 px-4 border-b border-slate-800">
            <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center text-white font-bold text-sm">B</div>
            <span className="flex-1 text-lg font-bold text-white tracking-tight">Billio.</span>
            <Hamburger label="Fermer le menu" expanded onClick={() => { closeMobile(); if (window.matchMedia("(min-width: 768px)").matches) writeCollapsed(true); }} className="text-slate-300 hover:text-white hover:bg-slate-800" />
          </div>

          <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 py-5">
            <ul className="space-y-1.5">
              {navItems.map((item) => {
                const isActive = isCurrent(item.href);
                return (
                  <li key={item.href}>
                    <Link href={item.href} onClick={closeMobile} aria-current={isActive ? "page" : undefined}
                      className={`${itemClass} ${isActive ? "bg-blue-600 text-white shadow-md shadow-blue-600/20" : "text-slate-400 hover:text-white hover:bg-slate-800"}`}>
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.fullName || item.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="shrink-0 p-3 space-y-2 border-t border-slate-800">
            {isAdmin && (
              <Link href="/admin" onClick={closeMobile} className={`${itemClass} font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500`}>
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>Admin</span>
              </Link>
            )}
            <button type="button" onClick={handleLogout} className={`w-full ${itemClass} cursor-pointer text-red-500 hover:text-red-400 hover:bg-red-500/10`}>
              <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Déconnexion</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bricolage_Grotesque } from "next/font/google";
import { doc, onSnapshot, collection } from "firebase/firestore";
import { db } from "@/firebase";
import { TRIAL_DAYS } from "@/lib/subscription";
import InvoiceDemo from "@/components/landing/InvoiceDemo";
import LegalModals, { type LegalModal } from "@/components/landing/LegalModals";
import HeroScene from "@/components/landing/HeroScene";
import "@/components/landing/landing.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "800"] });

interface PricingData {
  monthly: number;
  sixMonths: number;
  yearly: number;
}

interface TutorialData {
  embedUrl: string;
  title: string;
}

// Props reçues du Server Component (app/page.tsx)
interface LandingPageClientProps {
  initialPricing: PricingData;
  initialTutorial: TutorialData | null;
  initialScreenshots: string[];
}

const ALLOWED_EMBED_HOSTS = ["youtube.com", "youtube-nocookie.com", "player.vimeo.com"];

function isSafeEmbedUrl(url: string): boolean {
  try {
    const { hostname, protocol } = new URL(url);
    return protocol === "https:" && ALLOWED_EMBED_HOSTS.some((h) => hostname.endsWith(h));
  } catch {
    return false;
  }
}

const money = (value: number) => `${Math.round(value).toLocaleString("fr-FR")} F`;

const TRADES = ["Couture", "Imprimerie", "BTP", "Restauration", "Commerce", "Communication", "Menuiserie", "Informatique", "Événementiel", "Transport"];

const NAV = [
  ["#essayer", "Essayer"],
  ["#features", "Fonctionnalités"],
  ["#pricing", "Tarifs"],
  ["#questions", "Questions"],
];

const FAQ = [
  ["L'essai est-il vraiment gratuit ?", `Oui, pendant ${TRIAL_DAYS} jours et sans carte bancaire. Ensuite, vous choisissez une formule pour continuer à créer des documents.`],
  ["Comment payer l'abonnement ?", "Depuis votre espace, dans les paramètres, via FedaPay. Le montant de chaque formule est affiché avant de payer."],
  ["Puis-je utiliser Billio sur mon téléphone ?", "Oui. Billio fonctionne dans le navigateur du téléphone, sans application à installer."],
  ["La TVA est-elle obligatoire sur mes factures ?", "Non. Vous l'activez facture par facture, et vous pouvez modifier les taux de TVA et de RSPS."],
  ["Puis-je préparer un devis avant la facture ?", "Oui : créez une proforma, puis convertissez-la en facture quand le client accepte."],
  ["J'ai besoin d'aide, à qui m'adresser ?", "Écrivez-nous sur WhatsApp au +228 97 42 82 98, ou depuis la bulle de discussion une fois connecté."],
];

function Screenshots({ images }: { images: string[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = images[Math.min(index, images.length - 1)];

  useEffect(() => {
    if (paused || images.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % images.length), 4000);
    return () => clearInterval(timer);
  }, [paused, images.length]);

  return (
    <figure onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="lp-tilt overflow-hidden rounded-2xl bg-white shadow-[0_50px_90px_-30px_rgba(0,0,0,0.7)]">
        <div className="flex items-center gap-1.5 border-b border-[#E3E5F2] bg-[#F7F8FD] px-4 py-2.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
          <span className="ml-3 text-xs text-[#55576E]">billio.jblessconsulting.com</span>
        </div>
        <div className="aspect-[20/9] w-full bg-[#EEF0FA]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={current} src={current} alt={`Écran de Billio, vue ${index + 1}`} loading="lazy" className="lp-fade h-full w-full object-contain" />
        </div>
      </div>
      {images.length > 1 && (
        <figcaption className="mt-4 flex flex-wrap justify-center gap-1">
          {images.map((src, i) => (
            <button key={src} type="button" onClick={() => setIndex(i)} aria-label={`Voir l'écran ${i + 1}`} aria-current={i === index} className="p-2">
              <span className={`block h-2 rounded-full transition-all ${i === index ? "w-8 bg-[#7ee8fa]" : "w-2 bg-white/30"}`} />
            </button>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

export default function LandingPageClient({
  initialPricing,
  initialTutorial,
  initialScreenshots,
}: LandingPageClientProps) {
  // Initialisés avec les données du serveur, puis tenus à jour en direct
  const [pricing, setPricing] = useState<PricingData>(initialPricing);
  const [tutorial, setTutorial] = useState<TutorialData | null>(initialTutorial);
  const [screens, setScreens] = useState<string[]>(initialScreenshots);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<LegalModal>(null);

  useEffect(() => {
    const logError = (what: string) => (error: Error) => console.warn(`Firestore ${what} :`, error.message);

    const stops = [
      onSnapshot(doc(db, "config", "pricing"), (snap) => {
        const data = snap.data();
        if (data) {
          setPricing({
            monthly: data.monthly ?? 5000,
            sixMonths: data.sixMonths ?? 25000,
            yearly: data.yearly ?? 45000,
          });
        }
      }, logError("tarifs")),
      onSnapshot(collection(db, "tutorials"), (snap) => {
        const data = snap.docs[0]?.data();
        if (data) {
          const embedUrl = data.embedUrl ?? "";
          setTutorial({ embedUrl: isSafeEmbedUrl(embedUrl) ? embedUrl : "", title: data.title ?? "Guide pratique Billio" });
        }
      }, logError("tutoriel")),
      onSnapshot(collection(db, "screenshots"), (snap) => {
        const urls = snap.docs
          .map((d) => d.data())
          .filter((item) => item.url)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          .map((item) => item.url as string);
        if (urls.length) setScreens(urls);
      }, logError("captures")),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);

  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    setAnimate(true);
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("lp-in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    document.querySelectorAll(".landing-page [data-reveal]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const plans = [
    { name: "Standard", price: pricing.monthly, months: 1, text: "Pour avancer mois par mois." },
    { name: "Populaire", price: pricing.sixMonths, months: 6, text: "Le choix des activités régulières." },
    { name: "Économique", price: pricing.yearly, months: 12, text: "Le plus avantageux." },
  ];

  const title = `${display.className} text-[#17144A] tracking-[-0.02em]`;
  const h2 = `${title} text-3xl sm:text-4xl font-extrabold leading-tight`;

  return (
    <div className={`landing-page overflow-x-clip bg-white text-[#17144A] ${animate ? "lp-js" : ""}`} style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <header className="sticky top-0 z-30 border-b border-[#17144A]/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#17144A] font-bold text-white">B</span>
            <span className={`${title} text-2xl font-extrabold`}>Billio</span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Sections">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-[#2F2BD6]">{label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden sm:block text-sm font-medium hover:text-[#2F2BD6]">Se connecter</Link>
            <Link href="/signup" className="rounded-full bg-[#2F2BD6] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2420B0]">
              Essai gratuit
            </Link>
            <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label="Menu" className="md:hidden -mr-2 p-2">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="md:hidden border-t border-[#17144A]/10 px-5 pb-3" aria-label="Menu mobile">
            {[...NAV, ["/login", "Se connecter"]].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block py-3 font-medium">{label}</a>
            ))}
          </nav>
        )}
      </header>

      <main>
        {/* Accroche animée */}
        <section className="lp-hero relative overflow-hidden text-white">
          <div className="lp-grid" />
          <div className="lp-blob -left-24 top-10 h-72 w-72 bg-[#5B4BFF]" />
          <div className="lp-blob right-0 top-1/3 h-80 w-80 bg-[#FF4D9D]" style={{ animationDelay: "-6s" }} />
          <div className="lp-blob bottom-0 left-1/3 h-64 w-64 bg-[#22D3EE]" style={{ animationDelay: "-11s" }} />

          <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 pb-16 pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-24 lg:pt-20">
            <div className="text-center lg:text-left">
              <h1 className={`${display.className} lp-rise text-[2.7rem] font-extrabold leading-[1.03] tracking-[-0.02em] sm:text-6xl lg:text-7xl`}>
                Votre facture est prête <span className="lp-gradient-text">avant que le client parte.</span>
              </h1>
              <p className="lp-rise mx-auto mt-6 max-w-lg text-lg leading-relaxed text-white/80 lg:mx-0" style={{ animationDelay: "0.15s" }}>
                Créez, envoyez sur WhatsApp et suivez vos paiements. Billio calcule les totaux, la TVA et le montant en lettres à votre place.
              </p>
              <div className="lp-rise mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start" style={{ animationDelay: "0.3s" }}>
                <Link href="/signup" className="lp-cta rounded-full bg-gradient-to-r from-[#5B4BFF] to-[#8B5CF6] px-8 py-4 text-center font-bold text-white">
                  Créer mon compte gratuit
                </Link>
                <a href="#essayer" className="rounded-full border border-white/30 px-8 py-4 text-center font-bold backdrop-blur hover:bg-white/10">
                  Essayer sans compte
                </a>
              </div>
              <p className="lp-rise mt-5 text-sm text-white/65" style={{ animationDelay: "0.45s" }}>
                {TRIAL_DAYS} jours gratuits, sans carte bancaire.
              </p>
            </div>
            <div className="lp-rise" style={{ animationDelay: "0.25s" }}>
              <HeroScene />
            </div>
          </div>
        </section>

        {/* Métiers : défilement continu */}
        <section aria-label="Pour tous les métiers" className="overflow-hidden bg-gradient-to-r from-[#5B4BFF] via-[#8B5CF6] to-[#D9468F] py-4 text-white">
          <div className="lp-marquee">
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex" aria-hidden={copy === 1}>
                {TRADES.map((trade) => (
                  <li key={trade} className={`${display.className} flex items-center gap-8 pr-8 text-xl font-semibold`}>
                    {trade} <span aria-hidden className="text-white/50">✦</span>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </section>

        {/* Facture à essayer */}
        <section id="essayer" className="scroll-mt-16 bg-[#EEF0FA]">
          <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div data-reveal className="lg:sticky lg:top-28">
              <h2 className={h2}>À vous : faites une facture, maintenant.</h2>
              <p className="mt-4 text-lg leading-relaxed text-[#55576E]">
                Changez les noms et les prix. Les totaux et le montant en lettres suivent en direct, et le PDF se télécharge sans compte.
              </p>
            </div>
            <div data-reveal>
              <InvoiceDemo />
            </div>
          </div>
        </section>

        {/* Ce que fait Billio */}
        <section id="features" className="scroll-mt-16 mx-auto max-w-6xl px-5 py-24">
          <h2 data-reveal className={`${h2} mx-auto max-w-2xl text-center`}>Du devis à l&apos;encaissement, au même endroit.</h2>

          <div className="mt-14 grid gap-5 md:grid-cols-6">
            <article data-reveal className="lp-card rounded-3xl bg-[#17144A] p-7 text-white md:col-span-4">
              <h3 className={`${display.className} text-2xl font-semibold`}>Sachez qui vous doit de l&apos;argent</h3>
              <p className="mt-2 max-w-md text-white/70">Paiements en une ou plusieurs fois, reste à encaisser et factures en retard.</p>
              <ul className="mt-6 space-y-4" aria-label="Exemple de suivi">
                {[
                  ["Hôtel Le Palmier", "Payée", "100%", "bg-[#34D399]"],
                  ["Boutique Sika", "Reste 30 000 F", "62%", "bg-[#FBBF24]"],
                  ["École La Source", "En attente", "8%", "bg-[#F472B6]"],
                ].map(([name, state, width, color]) => (
                  <li key={name}>
                    <div className="flex justify-between text-sm"><span className="font-bold">{name}</span><span className="text-white/70">{state}</span></div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                      <div style={{ width }} className="h-full"><div className={`lp-bar h-full rounded-full ${color}`} /></div>
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article data-reveal className="lp-card rounded-3xl bg-gradient-to-br from-[#5B4BFF] to-[#8B5CF6] p-7 text-white md:col-span-2">
              <h3 className={`${display.className} text-2xl font-semibold`}>À votre image</h3>
              <p className="mt-2 text-white/85">Logo, cachet, signature, couleur et mise en page.</p>
              <div className="mt-10 flex justify-center gap-3" aria-hidden>
                {["#22D3EE", "#34D399", "#FBBF24", "#F472B6"].map((color, i) => (
                  <span key={color} className="lp-swatch h-12 w-12 rounded-2xl border-4 border-white shadow-lg" style={{ background: color, animationDelay: `${i * 0.35}s` }} />
                ))}
              </div>
            </article>

            <article data-reveal className="lp-card rounded-3xl bg-[#FFF3D6] p-7 md:col-span-2">
              <h3 className={`${display.className} text-2xl font-semibold`}>Proforma, puis facture</h3>
              <p className="mt-2 text-[#6B5320]">Le client accepte ? Convertissez sans tout ressaisir.</p>
              <div className="mt-8 flex items-center justify-center gap-3 font-bold" aria-hidden>
                <span className="rounded-xl bg-white px-4 py-3 shadow">Proforma</span>
                <span className="lp-swatch text-2xl">➜</span>
                <span className="rounded-xl bg-[#17144A] px-4 py-3 text-white shadow">Facture</span>
              </div>
            </article>

            <article data-reveal className="lp-card rounded-3xl bg-[#DDF7EC] p-7 md:col-span-2">
              <h3 className={`${display.className} text-2xl font-semibold`}>Vos chiffres d&apos;un coup d&apos;œil</h3>
              <p className="mt-2 text-[#1F5F46]">Encaissements et montants à recouvrer sur le tableau de bord.</p>
              <div className="mt-6 flex h-24 items-end gap-2" aria-hidden>
                {[35, 52, 44, 68, 60, 82, 100].map((height, i) => (
                  <span key={i} className="lp-column flex-1 rounded-t-md bg-[#12A15E]" style={{ height: `${height}%`, transitionDelay: `${i * 0.09}s` }} />
                ))}
              </div>
            </article>

            <article data-reveal className="lp-card rounded-3xl bg-[#FFE4F1] p-7 md:col-span-2">
              <h3 className={`${display.className} text-2xl font-semibold`}>Clients enregistrés une fois</h3>
              <p className="mt-2 text-[#8A2A58]">Nom, téléphone, adresse et NIF reviennent sur chaque document.</p>
              <div className="mt-8 flex justify-center -space-x-3" aria-hidden>
                {[["HP", "#5B4BFF"], ["BS", "#F59E0B"], ["ES", "#12A15E"], ["+", "#17144A"]].map(([initials, color], i) => (
                  <span key={initials} className="lp-swatch grid h-14 w-14 place-items-center rounded-full border-4 border-[#FFE4F1] font-bold text-white" style={{ background: color, animationDelay: `${i * 0.3}s` }}>{initials}</span>
                ))}
              </div>
            </article>
          </div>
        </section>

        {/* Écrans réels et vidéo */}
        {(screens.length > 0 || tutorial?.embedUrl) && (
          <section id="guides" className="lp-hero relative scroll-mt-16 overflow-hidden text-white">
            <div className="lp-blob -right-20 top-0 h-72 w-72 bg-[#5B4BFF]" />
            <div className="relative mx-auto max-w-5xl px-5 py-24">
              <h2 data-reveal className={`${display.className} text-center text-3xl font-extrabold sm:text-4xl`}>Voyez Billio en action</h2>
              <div data-reveal className="mt-12">
                <Screenshots images={screens} />
              </div>
              {tutorial?.embedUrl && (
                <div className="mx-auto mt-16 max-w-3xl">
                  <h3 className={`${display.className} mb-4 text-center text-xl font-semibold`}>{tutorial.title}</h3>
                  <div className="relative aspect-video overflow-hidden rounded-2xl bg-black shadow-2xl ring-1 ring-white/20">
                    <iframe
                      src={tutorial.embedUrl}
                      title={tutorial.title}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Les trois étapes */}
        <section className="mx-auto max-w-6xl px-5 py-24">
          <h2 data-reveal className={`${h2} text-center`}>Commencez aujourd&apos;hui</h2>
          <ol data-reveal className="relative mt-14 grid gap-10 md:grid-cols-3">
            <li aria-hidden className="lp-line absolute left-[16%] right-[16%] top-8 hidden h-1 rounded-full bg-gradient-to-r from-[#5B4BFF] via-[#D9468F] to-[#F59E0B] md:block" />
            {[
              ["Créez votre compte", "Un nom d'entreprise, un email et un numéro WhatsApp.", "bg-[#5B4BFF]"],
              ["Faites votre première facture", "Le nom du client, vos articles et leurs prix.", "bg-[#D9468F]"],
              ["Envoyez et suivez", "Partagez le PDF, puis notez le paiement quand il arrive.", "bg-[#F59E0B]"],
            ].map(([step, text, color], i) => (
              <li key={step} className="relative text-center">
                <span className={`${display.className} ${color} mx-auto grid h-16 w-16 place-items-center rounded-full text-2xl font-extrabold text-white shadow-xl ring-8 ring-white`}>{i + 1}</span>
                <h3 className="mt-5 text-lg font-bold">{step}</h3>
                <p className="mx-auto mt-1 max-w-xs text-[#55576E]">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Tarifs */}
        <section id="pricing" className="scroll-mt-16 bg-[#17144A] text-white">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className={`${display.className} text-3xl sm:text-4xl font-extrabold`}>
              {TRIAL_DAYS} jours gratuits, puis la durée qui vous convient
            </h2>
            <p className="mt-3 text-white/75">Les mêmes fonctionnalités dans les trois formules.</p>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {plans.map((plan) => {
                const saving = pricing.monthly * plan.months - plan.price;
                const best = plan.months === 12;
                return (
                  <div key={plan.name} data-reveal className={`lp-card flex flex-col rounded-3xl p-7 ${best ? "bg-white text-[#17144A] shadow-[0_0_60px_-10px_rgba(126,232,250,0.7)] ring-4 ring-[#7ee8fa]" : "bg-white/10 ring-1 ring-white/15"}`}>
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    <p className={`${display.className} mt-3 text-4xl font-extrabold tabular-nums`}>{money(plan.price)}</p>
                    <p className="mt-1 text-sm opacity-75">
                      {plan.months === 1 ? "par mois" : `soit ${money(plan.price / plan.months)} par mois`}
                    </p>
                    <p className="mt-4 flex-1 text-sm">
                      {plan.text}
                      {saving > 0 && <strong className="block mt-1">Vous économisez {money(saving)}.</strong>}
                    </p>
                    <Link href="/signup" className={`mt-6 rounded-full py-3 text-center text-sm font-bold ${best ? "bg-[#2F2BD6] text-white hover:bg-[#2420B0]" : "border border-white/40 hover:bg-white/10"}`}>
                      Commencer par l&apos;essai gratuit
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Parole de client et fondateur */}
        <section id="temoignages" className="scroll-mt-16 mx-auto grid max-w-6xl gap-14 px-5 py-20 md:grid-cols-2">
          <figure data-reveal>
            <blockquote className={`${title} text-2xl sm:text-3xl font-semibold leading-snug`}>
              « Avec Billio, je crée mes factures en moins de 2 minutes. Fini les erreurs de calcul de TVA, mes clients trouvent enfin mes documents professionnels. »
            </blockquote>
            <figcaption className="mt-6 text-sm text-[#55576E]">
              <strong className="block text-[#17144A]">HONMINOU Komlan Messah Parfait</strong>
              Fondateur de OBube Ink, sérigraphie à Lomé
              <a href="tel:+22893591796" className="mt-1 block font-medium text-[#2F2BD6] hover:underline">+228 93 59 17 96</a>
            </figcaption>
          </figure>
          <div data-reveal id="notre-histoire" className="scroll-mt-20 md:border-l md:border-[#E3E5F2] md:pl-14">
            <h2 className={`${title} text-2xl font-semibold`}>Conçu à Lomé par un comptable</h2>
            <p className="mt-4 leading-relaxed text-[#55576E]">
              <strong className="text-[#17144A]">Joel GLOBO</strong>, gestionnaire comptable et fondateur du cabinet JBLESS CONSULTING, voyait les petites entreprises perdre du temps sur leurs factures et subir des impayés, faute d&apos;un outil simple. Billio est né de ce constat.
            </p>
          </div>
        </section>

        {/* Questions fréquentes */}
        <section id="questions" className="scroll-mt-16 mx-auto max-w-3xl px-5 pb-20">
          <h2 className={h2}>Questions fréquentes</h2>
          <div className="mt-8 divide-y divide-[#E3E5F2] border-y border-[#E3E5F2]">
            {FAQ.map(([question, answer]) => (
              <details key={question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-bold [&::-webkit-details-marker]:hidden">
                  {question}
                  <span aria-hidden className="text-2xl leading-none text-[#2F2BD6] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="pb-5 pr-8 leading-relaxed text-[#55576E]">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="lp-hero relative overflow-hidden px-5 py-24 text-center text-white">
          <div className="lp-grid" />
          <div className="lp-blob left-1/4 top-0 h-64 w-64 bg-[#FF4D9D]" />
          <div className="lp-blob bottom-0 right-1/4 h-64 w-64 bg-[#22D3EE]" style={{ animationDelay: "-8s" }} />
          <div data-reveal className="relative">
            <h2 className={`${display.className} mx-auto max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl`}>
              Votre prochaine facture peut partir <span className="lp-gradient-text">dans deux minutes.</span>
            </h2>
            <Link href="/signup" className="lp-cta mt-9 inline-block rounded-full bg-gradient-to-r from-[#5B4BFF] to-[#8B5CF6] px-9 py-4 font-bold text-white">
              Créer mon compte gratuit
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-[#17144A] px-5 pt-12 pb-28 text-sm text-white/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Billio, édité par JBLESS CONSULTING à Lomé.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <button type="button" onClick={() => setActiveModal("contact")} className="hover:text-white">Contactez-nous</button>
            <button type="button" onClick={() => setActiveModal("securite")} className="hover:text-white">Sécurité</button>
            <button type="button" onClick={() => setActiveModal("mentions")} className="hover:text-white">Mentions légales</button>
          </div>
        </div>
      </footer>

      <LegalModals activeModal={activeModal} setActiveModal={setActiveModal} />
    </div>
  );
}

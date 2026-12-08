"use client";

// Fenêtres « Mentions légales », « Sécurité » et « Contact » de la page d'accueil
import { useEffect } from "react";

export type LegalModal = null | "mentions" | "securite" | "contact";

function IconClose({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function IconShieldCheck({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function IconBank({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="3" y1="21" x2="21" y2="21" />
      <line x1="5" y1="21" x2="5" y2="10" />
      <line x1="9" y1="21" x2="9" y2="10" />
      <line x1="15" y1="21" x2="15" y2="10" />
      <line x1="19" y1="21" x2="19" y2="10" />
      <polygon points="12 2 21 8 3 8" />
    </svg>
  );
}

function IconUpload({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function IconUsers({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87" />
      <path d="M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}

function IconZap({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function IconPhone({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" />
    </svg>
  );
}

function IconWhatsApp({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.52 3.48A11.9 11.9 0 0012.03 0C5.46 0 .12 5.34.12 11.9c0 2.1.55 4.14 1.6 5.94L0 24l6.34-1.66a11.86 11.86 0 005.69 1.45h.005c6.57 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.49-8.41zM12.04 21.4h-.004a9.5 9.5 0 01-4.84-1.33l-.347-.207-3.6.94.96-3.5-.226-.36a9.48 9.48 0 01-1.46-5.07c0-5.24 4.27-9.5 9.53-9.5a9.47 9.47 0 016.73 2.79 9.44 9.44 0 012.79 6.72c0 5.25-4.27 9.5-9.52 9.5zm5.2-7.12c-.28-.14-1.67-.82-1.93-.92-.26-.1-.45-.14-.64.14-.19.28-.74.92-.9 1.1-.17.19-.33.21-.61.07-.28-.14-1.18-.43-2.25-1.38-.83-.74-1.4-1.65-1.56-1.93-.16-.28-.02-.43.12-.57.13-.13.28-.33.42-.5.14-.16.19-.28.28-.47.1-.19.05-.35-.02-.5-.07-.14-.64-1.54-.88-2.11-.23-.55-.47-.48-.64-.49h-.55c-.19 0-.5.07-.76.35-.26.28-1 1-1 2.43 0 1.43 1.03 2.82 1.17 3.01.14.19 2.03 3.1 4.93 4.35.69.3 1.23.48 1.65.61.69.22 1.32.19 1.82.11.56-.08 1.67-.68 1.9-1.34.24-.66.24-1.22.17-1.34-.07-.12-.26-.19-.54-.33z" />
    </svg>
  );
}

function IconGlobe({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
    </svg>
  );
}

function IconMail({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z" />
      <polyline points="22 6 12 13 2 6" />
    </svg>
  );
}

function Modal({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 md:p-10 relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-[#47464f] hover:text-[#070235] transition-colors"
          aria-label="Fermer"
        >
          <IconClose className="w-6 h-6" />
        </button>
        <h3 id="modal-title" className="text-2xl md:text-3xl font-bold text-[#070235] mb-6 pr-8">
          {title}
        </h3>
        <div className="text-[#47464f] leading-relaxed space-y-4 text-sm md:text-base">
          {children}
        </div>
      </div>
    </div>
  );
}

export default function LegalModals({
  activeModal,
  setActiveModal,
}: {
  activeModal: LegalModal;
  setActiveModal: (value: LegalModal) => void;
}) {
  return (
    <>
      {/* Modale Mentions légales */}
      <Modal
        isOpen={activeModal === "mentions"}
        onClose={() => setActiveModal(null)}
        title="Mentions légales"
      >
        <p>
          <strong>Éditeur du site :</strong> Billio est édité par le cabinet{" "}
          <strong>JBLESS CONSULTING</strong>, dirigé par Monsieur Joel GLOBO,
          Gestionnaire comptable, basé à Lomé, Togo.
        </p>
        <p>
          <strong>Directeur de la publication :</strong> Joel GLOBO.
        </p>
        <p>
          <strong>Hébergement :</strong> L'application et les données sont
          hébergées sur des infrastructures cloud sécurisées (Google
          Firebase / Vercel Inc.), garantissant disponibilité et protection
          des données.
        </p>
        <p>
          <strong>Propriété intellectuelle :</strong> L'ensemble des
          contenus présents sur Billio (textes, logo, interface, code
          source) est la propriété exclusive de JBLESS CONSULTING. Toute
          reproduction, même partielle, est interdite sans autorisation
          préalable.
        </p>
        <p>
          <strong>Données personnelles :</strong> Conformément à la
          législation togolaise relative à la protection des données à
          caractère personnel, Billio s'engage à protéger les informations
          de ses utilisateurs et clients. Aucune donnée n'est cédée à des
          tiers sans consentement.
        </p>
        <p>
          <strong>Responsabilité :</strong> Billio met tout en œuvre pour
          assurer l'exactitude des informations diffusées, mais ne saurait
          être tenu responsable des erreurs ou omissions.
        </p>
        <p>
          <strong>Droit applicable :</strong> Les présentes mentions légales
          sont soumises au droit togolais. Tout litige relève de la
          compétence des juridictions de Lomé.
        </p>
        <p>
          <strong>Contact :</strong> contact@jblessconsulting.com — +228 97
          42 82 98.
        </p>
      </Modal>

      {/* Modale Sécurité */}
      <Modal
        isOpen={activeModal === "securite"}
        onClose={() => setActiveModal(null)}
        title="Sécurité de vos données"
      >
        <div className="flex items-start gap-3">
          <IconShieldCheck className="w-6 h-6 text-[#4e45d5] shrink-0 mt-1" />
          <p>
            <strong>Chiffrement des données :</strong> Toutes les
            communications entre votre navigateur et nos serveurs sont
            chiffrées via le protocole SSL/TLS.
          </p>
        </div>
        <div className="flex items-start gap-3">
          <IconBank className="w-6 h-6 text-[#4e45d5] shrink-0 mt-1" />
          <p>
            <strong>Hébergement sécurisé :</strong> Vos données sont
            hébergées sur l'infrastructure cloud de Google Firebase, conforme
            aux standards de sécurité internationaux les plus stricts.
          </p>
        </div>
        <div className="flex items-start gap-3">
          <IconUpload className="w-6 h-6 text-[#4e45d5] shrink-0 mt-1" />
          <p>
            <strong>Sauvegardes automatiques :</strong> Vos factures et
            données clients sont sauvegardées automatiquement pour éviter
            toute perte.
          </p>
        </div>
        <div className="flex items-start gap-3">
          <IconUsers className="w-6 h-6 text-[#4e45d5] shrink-0 mt-1" />
          <p>
            <strong>Accès contrôlé :</strong> Seul vous avez accès à votre
            espace via une authentification sécurisée par email et mot de
            passe.
          </p>
        </div>
        <div className="flex items-start gap-3">
          <IconZap className="w-6 h-6 text-[#4e45d5] shrink-0 mt-1" />
          <p>
            <strong>Mises à jour continues :</strong> Notre équipe surveille
            et met à jour régulièrement l'application pour corriger toute
            vulnérabilité potentielle.
          </p>
        </div>
      </Modal>

      {/* Modale Contact */}
      <Modal
        isOpen={activeModal === "contact"}
        onClose={() => setActiveModal(null)}
        title="Contactez-nous"
      >
        <p className="mb-2">
          Notre équipe est disponible pour répondre à toutes vos questions
          concernant Billio.
        </p>
        <div className="space-y-4 mt-6">
          <a
            href="tel:+22897428298"
            className="flex items-center gap-4 p-4 rounded-2xl bg-[#f7f9fb] border border-[#e0e3e5] hover:border-[#4e45d5]/40 transition-colors"
          >
            <div className="w-11 h-11 rounded-full bg-[#4e45d5]/10 text-[#4e45d5] flex items-center justify-center shrink-0">
              <IconPhone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-[#47464f]">Téléphone</div>
              <div className="font-bold text-[#070235]">
                +228 97 42 82 98
              </div>
            </div>
          </a>

          <a
            href="https://wa.me/22897428298"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-4 p-4 rounded-2xl bg-[#f7f9fb] border border-[#e0e3e5] hover:border-[#25D366]/40 transition-colors"
          >
            <div className="w-11 h-11 rounded-full bg-[#25D366]/10 text-[#25D366] flex items-center justify-center shrink-0">
              <IconWhatsApp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-[#47464f]">WhatsApp</div>
              <div className="font-bold text-[#070235]">
                +228 97 42 82 98
              </div>
            </div>
          </a>

          <a
            href="https://jblessconsulting.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-4 p-4 rounded-2xl bg-[#f7f9fb] border border-[#e0e3e5] hover:border-[#4e45d5]/40 transition-colors"
          >
            <div className="w-11 h-11 rounded-full bg-[#4e45d5]/10 text-[#4e45d5] flex items-center justify-center shrink-0">
              <IconGlobe className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-[#47464f]">Site web</div>
              <div className="font-bold text-[#070235]">
                jblessconsulting.com
              </div>
            </div>
          </a>

          <a
            href="mailto:contact@jblessconsulting.com"
            className="flex items-center gap-4 p-4 rounded-2xl bg-[#f7f9fb] border border-[#e0e3e5] hover:border-[#4e45d5]/40 transition-colors"
          >
            <div className="w-11 h-11 rounded-full bg-[#4e45d5]/10 text-[#4e45d5] flex items-center justify-center shrink-0">
              <IconMail className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-[#47464f]">Email</div>
              <div className="font-bold text-[#070235]">
                contact@jblessconsulting.com
              </div>
            </div>
          </a>
        </div>
      </Modal>
    </>
  );
}

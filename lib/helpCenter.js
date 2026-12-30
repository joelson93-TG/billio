// lib/helpCenter.js — articles du centre d'aide et recherche (sans dépendance, testable).
// Quand un bouton ou un écran change dans l'application, mettre à jour l'article concerné.

import { TRIAL_DAYS } from "./subscription.js";

export const CATEGORIES = [
  { id: "demarrer", title: "Bien démarrer", icon: "🚀", description: "Votre compte et votre première facture" },
  { id: "factures", title: "Factures et proformas", icon: "🧾", description: "Créer, modifier, imprimer, envoyer" },
  { id: "paiements", title: "Paiements et impayés", icon: "💰", description: "Encaisser, relancer, donner un reçu" },
  { id: "clients", title: "Clients", icon: "👥", description: "Votre répertoire et les soldes dus" },
  { id: "parametres", title: "Entreprise et signature", icon: "⚙️", description: "Logo, cachet, coordonnées, couleurs" },
  { id: "abonnement", title: "Abonnement", icon: "💳", description: "Essai gratuit et renouvellement" },
  { id: "depannage", title: "Problèmes fréquents", icon: "🛠️", description: "Quand quelque chose bloque" },
];

// steps : étapes numérotées. text : paragraphes. tip : conseil. link : page à ouvrir.
export const ARTICLES = [
  // ── Bien démarrer ──
  {
    id: "premiers-pas", category: "demarrer", popular: true,
    title: "Par où commencer ?",
    text: ["Trois réglages suffisent pour envoyer votre première facture."],
    steps: [
      "Ouvrez « Paramètres » et renseignez votre entreprise : nom, téléphone, services, logo, puis enregistrez.",
      "Ouvrez « Clients » et ajoutez votre premier client (ou faites-le pendant la création de la facture).",
      "Ouvrez « Factures », cliquez sur « + Créer une facture », remplissez les lignes puis « Enregistrer ».",
    ],
    link: { href: "/settings", label: "Ouvrir les paramètres" },
  },
  {
    id: "tableau-de-bord", category: "demarrer",
    title: "Lire le tableau de bord",
    text: [
      "Le tableau de bord résume votre activité : montants encaissés, montants en attente, nombre de clients, factures en retard et derniers documents.",
      "Le filtre de période permet de voir aujourd'hui, les 7 ou 30 derniers jours, le mois ou des dates précises.",
    ],
    link: { href: "/dashboard", label: "Ouvrir le tableau de bord" },
  },
  {
    id: "mot-de-passe", category: "demarrer",
    title: "J'ai oublié mon mot de passe",
    steps: [
      "Sur la page de connexion, saisissez votre adresse e-mail.",
      "Cliquez sur « Mot de passe oublié ? ».",
      "Ouvrez l'e-mail reçu et choisissez un nouveau mot de passe.",
    ],
    tip: "Rien reçu ? Regardez dans les courriers indésirables (spam).",
  },

  {
    id: "installer", category: "demarrer",
    title: "Installer Billio sur mon téléphone ou mon ordinateur",
    steps: [
      "Sur Android (Chrome) : menu ⋮ puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».",
      "Sur iPhone (Safari) : bouton de partage puis « Sur l'écran d'accueil ».",
      "Sur ordinateur (Chrome ou Edge) : icône d'installation à droite de la barre d'adresse.",
    ],
    tip: "Billio installé a toujours besoin d'une connexion Internet.",
  },

  // ── Factures et proformas ──
  {
    id: "creer-facture", category: "factures", popular: true,
    title: "Créer une facture",
    steps: [
      "Ouvrez « Factures » puis cliquez sur « + Créer une facture ».",
      "Choisissez le client. S'il n'existe pas encore, cliquez sur « + Nouveau ».",
      "Vérifiez le numéro, la date d'émission et l'échéance.",
      "Ajoutez vos lignes : désignation, quantité, prix unitaire.",
      "Au besoin, ajoutez la main d'œuvre, une remise, la TVA ou la RSPS. Le total se calcule seul.",
      "Cliquez sur « Enregistrer ».",
    ],
    link: { href: "/factures/nouvelle", label: "Créer une facture" },
  },
  {
    id: "catalogue", category: "factures",
    title: "Enregistrer mes articles et mes prix (catalogue)",
    steps: [
      "Ouvrez « Catalogue » et ajoutez chaque article ou service avec son prix.",
      "Sur une facture, commencez à taper la désignation et choisissez l'article proposé : le prix se remplit.",
    ],
    tip: "Changer un prix dans le catalogue ne modifie pas les factures déjà enregistrées.",
    link: { href: "/catalogue", label: "Ouvrir le catalogue" },
  },
  {
    id: "dupliquer", category: "factures",
    title: "Refaire une facture presque identique (dupliquer)",
    steps: [
      "Dans « Factures », cliquez sur « Dupliquer » sur la ligne à reprendre.",
      "Vérifiez le client, les lignes et les montants : le numéro est nouveau et la date est celle du jour.",
      "Cliquez sur « Enregistrer ».",
    ],
  },
  {
    id: "proforma", category: "factures",
    title: "Faire un proforma (devis) puis le transformer en facture",
    steps: [
      "Sur un nouveau document, choisissez « Proforma » avant de remplir les lignes, puis enregistrez.",
      "Quand le client accepte, ouvrez la liste « Factures ».",
      "Sur la ligne du proforma, cliquez sur « Convertir » : la facture définitive est créée.",
    ],
    tip: "Un proforma n'est pas une demande de paiement : on ne peut pas l'encaisser.",
  },
  {
    id: "tva-rsps", category: "factures",
    title: "TVA et RSPS : quelle différence ?",
    text: [
      "La TVA s'ajoute au total hors taxe (18 % proposé).",
      "La RSPS est une retenue : elle est déduite, et la facture affiche alors le « Net à payer » (5 % proposé).",
      "Vous activez chacune seulement si elle s'applique à votre facture. En cas de doute, demandez à votre comptable ou à l'OTR.",
    ],
  },
  {
    id: "echeance", category: "factures",
    title: "À quoi sert l'échéance ?",
    text: [
      "C'est la date limite de paiement. Elle est proposée à 30 jours et vous pouvez la changer.",
      "Passé cette date, une facture non soldée s'affiche « En retard » dans la liste et sur le tableau de bord.",
    ],
  },
  {
    id: "modifier", category: "factures",
    title: "Modifier, annuler ou supprimer une facture",
    steps: [
      "Dans « Factures », cliquez sur « Voir / Éditer ».",
      "Cliquez sur « Modifier », faites vos changements, puis « Enregistrer les modifications ».",
    ],
    text: ["Une facture qui a reçu un paiement ne peut pas être supprimée : passez son statut à « Annulée »."],
  },
  {
    id: "imprimer", category: "factures", popular: true,
    title: "Télécharger ou imprimer une facture",
    steps: [
      "Ouvrez la facture avec « Voir / Éditer ».",
      "Cliquez sur « Télécharger PDF » ou sur « Imprimer ». Les deux donnent exactement le même document.",
    ],
    text: ["Sur téléphone, « Imprimer » télécharge le PDF : ouvrez-le puis choisissez « Imprimer »."],
    tip: "Dans la fenêtre d'impression, gardez le format A4 et l'échelle par défaut.",
  },
  {
    id: "envoyer", category: "factures",
    title: "Envoyer une facture par WhatsApp ou e-mail",
    steps: [
      "Ouvrez la facture et cliquez sur « Partager ».",
      "Choisissez WhatsApp ou e-mail, puis vérifiez le numéro ou l'adresse et le message.",
      "Envoyez.",
    ],
    text: ["Sur téléphone, le PDF peut être joint directement. Sur ordinateur, il est téléchargé : ajoutez-le au message."],
  },

  // ── Paiements et impayés ──
  {
    id: "encaisser", category: "paiements", popular: true,
    title: "Enregistrer un paiement (total ou acompte)",
    steps: [
      "Dans « Factures », cliquez sur « Encaisser » sur la ligne de la facture.",
      "Saisissez le montant reçu, le mode de règlement et la date.",
      "Validez. La facture passe en « Partielle » ou en « Payée » selon le montant.",
    ],
  },
  {
    id: "recu", category: "paiements",
    title: "Donner un reçu à votre client",
    steps: [
      "Ouvrez la facture avec « Voir / Éditer ».",
      "Dans « Encaissements », cliquez sur « Reçu » à côté du paiement.",
    ],
    text: ["Le reçu PDF indique le montant versé, le total payé et ce qui reste à payer."],
  },
  {
    id: "relancer", category: "paiements", popular: true,
    title: "Relancer un client qui n'a pas payé",
    steps: [
      "Cliquez sur « Relancer », dans la liste ou sur la facture.",
      "Choisissez WhatsApp ou E-mail, puis le ton : courtois, ferme ou dernier rappel.",
      "Relisez le message et modifiez-le si vous voulez.",
      "Par e-mail, « Envoyer depuis Billio » joint la facture ; la réponse arrive dans votre boîte.",
      "Vous pouvez aussi ouvrir WhatsApp ou Gmail, ou copier le message.",
    ],
    tip: "Renseignez votre e-mail et votre compte bancaire dans « Paramètres ». L'envoi depuis Billio est limité à 20 e-mails par jour.",
  },
  {
    id: "journal", category: "paiements",
    title: "Éditer le journal des encaissements",
    steps: [
      "Sur le tableau de bord, cliquez sur « Éditer un journal ».",
      "Choisissez une période ou des dates précises : le total s'affiche.",
      "Téléchargez le PDF, imprimez-le, ou exportez-le pour Excel.",
    ],
    link: { href: "/dashboard", label: "Ouvrir le tableau de bord" },
  },

  // ── Clients ──
  {
    id: "clients", category: "clients",
    title: "Ajouter ou modifier un client",
    steps: [
      "Ouvrez « Clients ».",
      "Ajoutez un client, ou cliquez sur « Modifier » sur sa ligne.",
      "Renseignez son nom et, si possible, son téléphone et son e-mail, puis « Enregistrer ».",
    ],
    tip: "Avec le téléphone et l'e-mail, l'envoi et les relances sont préremplis.",
    link: { href: "/clients", label: "Ouvrir les clients" },
  },
  {
    id: "soldes", category: "clients",
    title: "Voir qui me doit de l'argent",
    text: [
      "La page « Clients » affiche le solde restant dû par chaque client. Le bouton « Imprimer » donne la liste complète.",
      "Un client qui doit encore de l'argent ne peut pas être supprimé.",
    ],
    link: { href: "/clients", label: "Ouvrir les clients" },
  },

  // ── Entreprise et signature ──
  {
    id: "entreprise", category: "parametres",
    title: "Logo, coordonnées et couleur de vos factures",
    steps: [
      "Ouvrez « Paramètres ».",
      "Importez votre logo et remplissez nom, téléphone, e-mail, adresse, NIF, RCCM, CNSS et services.",
      "Choisissez votre couleur principale, puis enregistrez.",
    ],
    link: { href: "/settings", label: "Ouvrir les paramètres" },
  },
  {
    id: "signature", category: "parametres", popular: true,
    title: "Cachet, signature et nom du signataire",
    steps: [
      "Dans « Paramètres », importez une photo de votre cachet signé : le fond devient transparent.",
      "Changez au besoin le titre au-dessus de la signature (« LE RESPONSABLE » par défaut).",
      "Écrivez le nom à afficher dessous. Décochez « Afficher ce nom sur les factures » pour le cacher.",
      "Enregistrez.",
    ],
    link: { href: "/settings", label: "Ouvrir les paramètres" },
  },
  {
    id: "compte-bancaire", category: "parametres",
    title: "Afficher mon compte bancaire sur les factures",
    steps: [
      "Dans « Paramètres », remplissez « Numéro de compte bancaire ».",
      "Enregistrez : il apparaît au pied de page de vos factures.",
    ],
    link: { href: "/settings", label: "Ouvrir les paramètres" },
  },

  // ── Abonnement ──
  {
    id: "essai", category: "abonnement",
    title: "Comment fonctionne l'essai gratuit ?",
    text: [
      `L'essai dure ${TRIAL_DAYS} jours. Ensuite, un abonnement d'un mois, six mois ou un an est nécessaire.`,
      "Sans abonnement actif, la création, la modification, l'encaissement et la suppression sont bloqués.",
    ],
  },
  {
    id: "renouveler", category: "abonnement", popular: true,
    title: "S'abonner ou renouveler",
    steps: [
      "Ouvrez « Paramètres ».",
      "Cliquez sur la formule choisie : le prix est affiché.",
      "Payez dans la fenêtre FedaPay, puis attendez la confirmation sans fermer la page.",
    ],
    text: ["Si vous renouvelez avant la fin, la nouvelle durée s'ajoute aux jours qui restent."],
    link: { href: "/settings", label: "Voir les formules" },
  },

  // ── Problèmes fréquents ──
  {
    id: "paye-bloque", category: "depannage", popular: true,
    title: "J'ai payé mais mon compte reste bloqué",
    steps: [
      "Attendez une à deux minutes puis actualisez la page.",
      "Toujours bloqué ? Ne payez pas une deuxième fois.",
      "Écrivez au support avec l'e-mail de votre compte, la date, le montant et la référence du paiement.",
    ],
  },
  {
    id: "bouton-grise", category: "depannage",
    title: "Un bouton est grisé ou « Abonnement requis » s'affiche",
    text: ["Votre essai ou votre abonnement est terminé. Vos documents sont conservés : renouvelez dans « Paramètres » pour reprendre."],
    link: { href: "/settings", label: "Renouveler" },
  },
  {
    id: "numero-existe", category: "depannage",
    title: "« Ce numéro de document existe déjà »",
    text: ["Deux documents ne peuvent pas porter le même numéro. Changez le numéro proposé, puis enregistrez."],
  },
  {
    id: "affichage", category: "depannage",
    title: "Un écran s'affiche mal ou une nouveauté n'apparaît pas",
    steps: [
      "Actualisez la page (Ctrl + F5 sur ordinateur).",
      "Sur téléphone, fermez l'onglet puis rouvrez Billio.",
      "Si le problème continue, envoyez une capture d'écran au support.",
    ],
  },
  {
    id: "impression-decalee", category: "depannage",
    title: "Le pied de page n'est pas à sa place à l'impression",
    steps: [
      "Actualisez la page, puis imprimez avec le bouton « Imprimer » de la facture (et non le menu du navigateur).",
      "Vérifiez que le papier est en A4 et que l'échelle est celle par défaut.",
    ],
  },
];

const normalize = (value) =>
  String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Mots trop courants pour aider à trouver un article
const STOP_WORDS = new Set("je tu il un une le la les de des du mon ma mes comment pour que qui ne pas est ce et en au aux sur dans avec faire veux peux".split(" "));

/** Articles contenant tous les mots cherchés ; ceux dont le titre correspond passent devant. */
export function searchArticles(query, articles = ARTICLES) {
  const all = normalize(query).split(/[^a-z0-9]+/).filter((word) => word.length > 1);
  const meaningful = all.filter((word) => !STOP_WORDS.has(word));
  const words = meaningful.length ? meaningful : all;
  if (!words.length) return [];
  return articles
    .map((article) => {
      const title = normalize(article.title);
      const body = normalize([article.title, ...(article.text || []), ...(article.steps || []), article.tip].join(" "));
      // Tolère le pluriel : « factures » trouve « facture »
      const has = (text, word) => text.includes(word) || (word.length > 3 && word.endsWith("s") && text.includes(word.slice(0, -1)));
      if (!words.every((word) => has(body, word))) return null;
      return { article, score: words.filter((word) => has(title, word)).length };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.article);
}

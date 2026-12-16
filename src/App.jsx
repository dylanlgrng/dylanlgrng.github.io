import React, { useRef, useState, useEffect, useLayoutEffect } from "react";
import { flushSync, createPortal } from "react-dom";
import { HashRouter, Routes, Route, Link, useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, ArrowRight, Sun, Moon, Info, X, Phone, Mail, Copy, Check } from "lucide-react";


// Argentique photos (Canon AE-1). Language-neutral. Two eco-friendly WebP sizes:
// a lightweight thumbnail for the scrolling strip, a larger one loaded only on
// click (lightbox). Originals live outside /public so they are never deployed.
const PHOTOS = Array.from({ length: 12 }, (_, i) => {
  const n = String(i + 1).padStart(2, "0");
  return { thumb: "/images/photos/thumb/photo-" + n + ".webp", full: "/images/photos/full/photo-" + n + ".webp" };
});

// Prev/next between two project pages deliberately skips the View Transitions API:
// while a view transition plays, the browser suspends hit-testing on the live page
// (it shows an animated snapshot instead), so buttons stay unclickable until it ends.
// A plain navigation + a CSS entrance animation on the real DOM keeps the arrows
// clickable the whole time, at the cost of only animating the incoming page in.
var pendingSlideDirection = null;
function navigateSlide(navigate, to, direction) {
  pendingSlideDirection = direction;
  navigate(to);
}
function isPlainClick(e) {
  return !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
}

// Language-switch "split-flap" effect, like a station departure board: every
// visible text churns through random characters and settles on its translated
// value left to right. Runs directly on the DOM's text nodes right after the
// lang change remounts the page (see the [lang] effect in App), so no component
// needs to know about it. Returns a cancel function that snaps texts to final.
var SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function scrambleAllTexts(root, onDone) {
  if (!root) { if (onDone) onDone(); return null; }
  var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: function (node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      var el = node.parentElement;
      if (!el || el.tagName === "SCRIPT" || el.tagName === "STYLE") return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  var items = [];
  var origin = performance.now();
  var node;
  while ((node = walker.nextNode())) {
    var finalText = node.nodeValue;
    items.push({
      node: node,
      finalText: finalText,
      // Small random start offset per node so the whole page doesn't tick in
      // lockstep; per-char delay clamped so long paragraphs still finish fast.
      start: origin + Math.random() * 160,
      perChar: Math.min(28, Math.max(6, 1100 / finalText.length)),
      lastChurn: -1
    });
  }
  if (!items.length) { if (onDone) onDone(); return null; }

  var rafId = null;
  function frame(t) {
    var allDone = true;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var resolved = Math.floor((t - it.start) / it.perChar);
      if (resolved < 0) resolved = 0;
      if (resolved >= it.finalText.length) {
        if (it.node.nodeValue !== it.finalText) it.node.nodeValue = it.finalText;
        continue;
      }
      allDone = false;
      // Throttle the random churn (~flap rate); the resolved prefix still advances.
      if (t - it.lastChurn < 45) continue;
      it.lastChurn = t;
      var out = it.finalText.slice(0, resolved);
      for (var j = resolved; j < it.finalText.length; j++) {
        var ch = it.finalText[j];
        out += (ch === " " || ch === "\u00A0" || ch === "\n") ? ch : SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
      }
      it.node.nodeValue = out;
    }
    if (allDone) { rafId = null; if (onDone) onDone(); return; }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);

  return function cancel() {
    if (rafId != null) cancelAnimationFrame(rafId);
    for (var i = 0; i < items.length; i++) items[i].node.nodeValue = items[i].finalText;
  };
}


const CONTENT = {
  fr: {
    labels: {
      about: "À propos", projects: "Projets",
      previousWork: "Expériences", contact: "Contact", photography: "Photographie", sayHello: "Dire bonjour", back: "Retour",
      contactLabels: { linkedin: "LinkedIn", email: "E‑mail", phone: "Téléphone" }, copyHint: "Copier",
      prevProject: "Projet précédent", nextProject: "Projet suivant", close: "Fermer", copied: "Copié !",
      info: {
        intro: "Ce portfolio a été éco‑conçu à Bordeaux en 2026.",
        points: [
          "Site statique, servi par un hébergeur vérifié vert par la Green Web Foundation.",
          "Aucun tracker, cookie, police web ni service tiers : polices système et icônes SVG intégrées.",
          "JavaScript réduit au minimum avec Preact : ≈ 39 Ko compressés, contre 74 Ko avec React.",
          "Aucune image sur l’accueil. Celles des projets, en WebP déclinées en 800, 1 200 px et taille d’origine, ne se chargent qu’au survol ou au toucher d’un projet, à la taille de l’écran.",
          "Animations en CSS, mises en pause hors écran et quand l’onglet est caché ; la préférence « réduire les animations » est respectée.",
          "Première visite : ≈ 50 Ko en 4 requêtes, favicon de 3 Ko compris."
        ],
        co2Lead: "Une visite de l’accueil émet environ",
        co2Value: "0,006 g de CO₂e",
        co2Tail: ", soit environ 60 fois moins qu’une page web moyenne (0,36 g).",
        co2Note: "Estimation selon le modèle Sustainable Web Design v4.",
        footer: "Conçu par Dylan Lagrange, codé avec Claude Opus 5.5 (Anthropic)."
      }
    },
    about: {
      name: "Dylan Lagrange",
      role: "Product Designer",
      photo: "/images/portrait.webp",
      bio: [
        "Actuellement Product Designer chez UX Republic à Bordeaux, en mission chez Skywise, filiale digitale d’Airbus, sur une solution de gestion des opérations sol.",
        "Au fil de mes missions, j’accompagne l’évolution des outils avec les équipes projet, contribue aux design systems et participe aux réflexions sur nos pratiques (accessibilité, éco‑conception, intelligence artificielle)."
      ],
      photography: {
        text: "La photo argentique est un de mes passe‑temps favoris. Avec un Canon AE‑1 en tout manuel, le plus souvent en Ultramax ou en Portra 400. Voici quelques photos prises entre Munich, l’Ariège, le Cap Ferret et Biscarrosse."
      },
      previousWork: [
        { name: "MAIF", years: "2024–2026", role: "Product designer en mission à la DSI, transverse sur plusieurs squads" },
        { name: "Kairos Agency", years: "2021–2024", role: "Product designer en agence digitale" }
      ],
      contact: { linkedin: "https://www.linkedin.com/in/dylanlgrng", phone: "06.76.46.21.17", email: "lagrangedylan@gmail.com" }
    },
    projects: []
  },
  en: {
    labels: {
      about: "About me", projects: "Projects",
      previousWork: "Experience", contact: "Contact", photography: "Photography", sayHello: "Say hello", back: "Back",
      contactLabels: { linkedin: "LinkedIn", email: "Email", phone: "Phone" }, copyHint: "Copy",
      prevProject: "Previous project", nextProject: "Next project", close: "Close", copied: "Copied!",
      info: {
        intro: "This portfolio was eco‑designed in Bordeaux in 2026.",
        points: [
          "Static site, served by a host verified green by the Green Web Foundation.",
          "No trackers, cookies, webfonts or third‑party services: system fonts and inline SVG icons.",
          "JavaScript kept to a minimum with Preact: ≈ 39 KB compressed, versus 74 KB with React.",
          "No images on the home page. Project images, as WebP in 800, 1,200 px and original sizes, load only when you hover or touch a project, at the size of your screen.",
          "CSS animations, paused when off screen or when the tab is hidden; the “reduce motion” setting is respected.",
          "First visit: ≈ 50 KB in 4 requests, including a 3 KB favicon."
        ],
        co2Lead: "A visit to the home page emits about",
        co2Value: "0.006 g of CO₂e",
        co2Tail: ", roughly 60 times less than an average web page (0.36 g).",
        co2Note: "Estimated with the Sustainable Web Design model v4.",
        footer: "Designed by Dylan Lagrange, coded with Claude Opus 5.5 (Anthropic)."
      }
    },
    about: {
      name: "Dylan Lagrange",
      role: "Product Designer",
      photo: "/images/portrait.webp",
      bio: [
        "Currently Product Designer at UX Republic in Bordeaux, on assignment with Skywise, an Airbus digital services company, working on a ground operations management solution.",
        "Across my assignments, I help evolve tools with project teams, contribute to design systems, and join discussions on our practices (accessibility, eco‑design, AI)."
      ],
      photography: {
        text: "Film photography is one of my favorite hobbies. Shot on a Canon AE‑1, fully manual, most often on Ultramax or Portra 400. Here are a few photos taken between Munich, the Ariège, Cap Ferret and Biscarrosse."
      },
      previousWork: [
        { name: "MAIF", years: "2024–2026", role: "Product designer on assignment within the IT department, across several squads" },
        { name: "Kairos Agency", years: "2021–2024", role: "Product designer in a digital agency" }
      ],
      contact: { linkedin: "https://www.linkedin.com/in/dylanlgrng", phone: "+33 6 76 46 21 17", email: "lagrangedylan@gmail.com" }
    },
    projects: []
  }
};

// Projects (Skywise first)
CONTENT.fr.projects = [
  { id:"skywise", title:"Skywise", image:"/images/skywise.svg",
    tagline:"Faire évoluer un outil métier dans un environnement aéronautique exigeant.",
    sections:[
      { label:"Contexte", text:"Skywise développe Command+, une plateforme unifiée pour la gestion des opérations sol des compagnies aériennes. L’enjeu : faire évoluer la solution pour qu’elle remplace progressivement un outil plus ancien, tout en répondant précisément aux besoins métiers des clients de Skywise." },
      { label:"Démarche", text:"Intégré à l’équipe Design au sein d’une équipe projet dédiée à la solution sol, dans un environnement agile et intégralement en anglais, j’ai conçu de nouvelles fonctionnalités en collaboration étroite avec les équipes projet et les experts solutions. Un cadre aéronautique où la rigueur fonctionnelle et technique ne se négocie pas." },
      { label:"Résultat", text:"Command+ s’est enrichie de fonctionnalités clés, plus proches des attentes réelles du terrain, ce qui a facilité la transition depuis l’ancien outil." }
    ] },
  { id:"maif", title:"MAIF", image:"/images/maif.svg",
    tagline:"Améliorer les outils utilisés par des milliers de collaborateurs.",
    sections:[
      { label:"Contexte", text:"Au sein de la tribu Canaux et Flux de la DSI, les produits dont j’étais le designer (GED, téléphonie, correspondances multicanales) devaient être régulièrement optimisés pour coller aux usages réels des collaborateurs de la MAIF et aux objectifs business de l’entreprise." },
      { label:"Démarche", text:"Designer référent intégré aux équipes projet, j’allais chercher les insights directement sur le terrain, j’animais des ateliers UX et des tests utilisateurs, et je co-construisais les solutions avec les PO, BA, développeurs et experts métiers. J’ai aussi fait évoluer le design system et les pratiques de l’équipage design, mentoré des designers juniors et alternants, et participé aux phases de cadrage et d’appels d’offres jusqu’à leur mise en œuvre dans nos produits." },
      { label:"Résultat", text:"Cette approche transverse et de terrain m’a permis d’accompagner des projets d’envergure, de leur cadrage initial à leur intégration concrète, et de renforcer la cohérence des pratiques design au sein de l’équipe." }
    ] },
  { id:"engagenow", title:"Engage Now", image:"/images/engagenow.webp",
    tagline:"Concevoir la plateforme e-learning climat de WeNow.",
    sections:[
      { label:"Contexte", text:"WeNow aide les entreprises à réduire leur empreinte carbone. Engage Now est sa plateforme e-learning destinée à leurs collaborateurs, déployée chez des clients comme CMA CGM et Engie. Le pari du produit : on change les comportements plus facilement par le jeu que par la contrainte." },
      { label:"Mon rôle", text:"J’ai travaillé en binôme avec une didacticienne, en construisant l’interface et le contenu pédagogique en parallèle plutôt que l’un après l’autre. Une manière de faire qui a permis d’ajuster en continu la forme au fond, et d’obtenir un produit plus cohérent pour les apprenants." }
    ] },
  { id:"ninjae", title:"Ninjae", image:"/images/ninjae.webp",
    tagline:"L’outil du groupe BPCE pour les autoentrepreneurs.",
    sections:[
      { label:"Contexte", text:"Face à la multiplication des startups ciblant les autoentrepreneurs, le groupe BPCE voulait proposer à ses clients bancaires un produit pour gérer leur activité : déclarations URSSAF, accès à des experts, suivi administratif au quotidien." },
      { label:"Mon rôle", text:"Dans le cadre du programme Startup Studio de Kairos, j’ai participé à la création de l’identité visuelle et au design de la plateforme. L’objectif était de rendre des démarches administratives peu engageantes simples à comprendre et rapides à faire." }
    ] },
  { id:"kairos-blue", title:"Kairos Blue", image:"/images/kairosblue.webp",
    tagline:"Le design system d’une plateforme éco-conçue et souveraine.",
    sections:[
      { label:"Contexte", text:"Kairos Blue est la plateforme développée par Kairos pour ses clients : une alternative éco-conçue et souveraine qui réunit CMS, LMS, EMS et back-office dans un même outil." },
      { label:"Mon rôle", text:"J’ai conçu son design system et ses parcours, avec une contrainte claire : couvrir les exigences très différentes d’un client à l’autre sans multiplier les cas particuliers. Le versionnage des composants a réduit les temps de conception et de développement, et garanti la cohérence multi-supports sur l’ensemble des déploiements clients." }
    ] },
  { id:"mon-service-rh", title:"Mon Service RH", image:"/images/MSRH.webp",
    tagline:"Le hub RH des TPE et PME de Nouvelle-Aquitaine.",
    sections:[
      { label:"Contexte", text:"Missionnée par la Région Nouvelle-Aquitaine, WeJob développait une plateforme pensée pour devenir le point d’entrée RH des TPE et PME du territoire : un outil intuitif, accessible et à faible empreinte carbone." },
      { label:"Mon rôle", text:"J’ai travaillé sur l’identité graphique de la plateforme, colorée et modulaire, autour d’un logotype qui représente les trois piliers de l’écosystème : les entrepreneurs, les partenaires et l’équipe support. Un univers volontairement accueillant, pour une cible peu familière des outils RH." }
    ] },
  { id:"ffbad", title:"Fédération Française de Badminton", image:"/images/ffbad.webp",
    tagline:"Moderniser l’univers numérique de la Fédération avant Paris 2024.",
    sections:[
      { label:"Contexte", text:"À l’approche des Jeux Olympiques de Paris 2024, la Fédération Française de Badminton voulait moderniser son univers numérique et graphique pour le rendre reconnaissable et cohérent avec sa stratégie fédérale, dans une démarche d’éco-conception." },
      { label:"Mon rôle", text:"J’ai conçu l’intégralité de l’UX du site ainsi que sa suite Kairos Blue, qui permet à la fédération de gérer son contenu en autonomie. Le site a été livré à temps pour l’échéance olympique, avec une communication plus lisible pour les licenciés et les partenaires." }
    ] },
  { id:"pacte-onu", title:"Pacte mondial des Nations Unies", image:"/images/PMRF.webp",
    tagline:"Rendre lisible le rôle d’un réseau auprès de ses parties prenantes.",
    sections:[
      { label:"Contexte", text:"La refonte du site du Pacte Mondial réseau France accompagnait une nouvelle stratégie de communication. L’objectif : clarifier le positionnement de l’organisation auprès de trois publics aux attentes différentes, ses membres, ses partenaires et ses futurs adhérents." },
      { label:"Mon rôle", text:"En binôme avec un directeur artistique, j’ai pris en charge toute l’UX du site et le prototypage de l’ensemble des pages, construits directement avec le client. Chaque parcours a été pensé pour amener rapidement chaque public vers ce qui le concerne." }
    ] },
  { id:"finaqui", title:"Finaqui", image:"/images/finaqui.webp",
    tagline:"Aider un fonds d’investissement régional à décider plus vite.",
    sections:[
      { label:"Contexte", text:"Finaqui avait besoin d’un extranet pour suivre ses projets, candidatures, pitchs et décisions, avec une gestion fine des droits d’accès entre ses membres." },
      { label:"Mon rôle", text:"J’ai commencé par comprendre le fonctionnement d’un fonds d’investissement, puis j’ai co-construit la solution avec les parties prenantes : interviews, ateliers, wireframes, prototypes et UI finale. Le travail a consisté à faire remonter proprement la donnée de chaque membre vers les décideurs, et à automatiser tout ce qui pouvait l’être. Développée sur Kairos Blue, la plateforme a fluidifié la collaboration et les workflows." }
    ] }
];
CONTENT.en.projects = [
  { id:"skywise", title:"Skywise", image:"/images/skywise.svg",
    tagline:"Evolving a business-critical tool in a demanding aviation environment.",
    sections:[
      { label:"Context", text:"Skywise builds Command+, a unified platform for airline ground operations. The goal: evolve the solution so it could progressively replace an older tool, while precisely meeting the business needs of Skywise’s clients." },
      { label:"Approach", text:"As part of the Design team, within a project team dedicated to the ground solution, I designed new features in an agile, fully English-speaking environment, working closely with project teams and solution experts. An aviation context where functional and technical rigor is not up for negotiation." },
      { label:"Result", text:"Command+ gained key features that sit closer to real field needs, easing the transition away from the legacy tool." }
    ] },
  { id:"maif", title:"MAIF", image:"/images/maif.svg",
    tagline:"Improving the tools thousands of employees use every day.",
    sections:[
      { label:"Context", text:"Within the Channels and Workflows tribe of MAIF’s IT division, the products I designed for (document management, telephony, multichannel correspondence) needed constant optimization to match how MAIF employees actually worked and to serve the company’s business goals." },
      { label:"Approach", text:"As lead designer embedded in project teams, I gathered insights directly in the field, ran UX workshops and user testing, and co-built solutions with product owners, business analysts, developers, and domain experts. I also helped evolve the design system and the design team’s practices, mentored junior designers and apprentices, and took part in scoping and tender phases through to implementation in our products." },
      { label:"Result", text:"This cross-functional, field-driven approach let me support large-scale projects from initial scoping to concrete integration, and strengthened the consistency of design practices across the team." }
    ] },
  { id:"engagenow", title:"Engage Now", image:"/images/engagenow.webp",
    tagline:"Designing WeNow’s climate e-learning platform.",
    sections:[
      { label:"Context", text:"WeNow helps companies reduce their carbon footprint. Engage Now is its e-learning platform for their employees, rolled out at clients like CMA CGM and Engie. The product’s bet: behavior changes more easily through play than through constraint." },
      { label:"My role", text:"I worked side by side with an instructional designer, building the interface and the learning content in parallel rather than one after the other. That way of working let us keep adjusting form to substance, and delivered a more coherent product for learners." }
    ] },
  { id:"ninjae", title:"Ninjae", image:"/images/ninjae.webp",
    tagline:"BPCE group’s tool for freelance entrepreneurs.",
    sections:[
      { label:"Context", text:"As startups targeting freelance entrepreneurs multiplied, the BPCE banking group wanted to offer its own customers a product to run their business: URSSAF filings, access to experts, day-to-day administrative tracking." },
      { label:"My role", text:"As part of Kairos’s Startup Studio program, I contributed to the brand identity and the platform design. The goal was to make unappealing administrative tasks easy to understand and quick to complete." }
    ] },
  { id:"kairos-blue", title:"Kairos Blue", image:"/images/kairosblue.webp",
    tagline:"The design system behind an eco-designed, sovereign platform.",
    sections:[
      { label:"Context", text:"Kairos Blue is the platform Kairos built for its clients: an eco-designed, data-sovereign alternative bringing CMS, LMS, EMS, and back-office together in a single tool." },
      { label:"My role", text:"I designed its design system and user flows, with one clear constraint: cover requirements that varied widely from client to client without piling up special cases. Versioning the components cut design and development time and kept multi-device consistency across every client deployment." }
    ] },
  { id:"mon-service-rh", title:"Mon Service RH", image:"/images/MSRH.webp",
    tagline:"The HR hub for small businesses in Nouvelle-Aquitaine.",
    sections:[
      { label:"Context", text:"Commissioned by the Nouvelle-Aquitaine region, WeJob was building a platform meant to become the HR entry point for small and mid-sized businesses across the area: an intuitive, accessible, low-carbon tool." },
      { label:"My role", text:"I worked on the platform’s visual identity, colorful and modular, built around a logotype representing the ecosystem’s three pillars: entrepreneurs, partners, and the support team. A deliberately welcoming world, for an audience not used to HR tools." }
    ] },
  { id:"ffbad", title:"French Badminton Federation", image:"/images/ffbad.webp",
    tagline:"Modernizing the Federation’s digital presence before Paris 2024.",
    sections:[
      { label:"Context", text:"Ahead of the Paris 2024 Olympics, the French Badminton Federation wanted to modernize its digital and visual identity, making it recognizable and consistent with its federal strategy, following an eco-design approach." },
      { label:"My role", text:"I designed the site’s entire UX along with its Kairos Blue suite, which lets the federation manage its content independently. The site shipped in time for the Olympic deadline, with clearer communication for members and partners." }
    ] },
  { id:"pacte-onu", title:"UN Global Compact", image:"/images/PMRF.webp",
    tagline:"Making a network’s role clear to its stakeholders.",
    sections:[
      { label:"Context", text:"The redesign of the UN Global Compact France website supported a new communication strategy. The goal: clarify the organization’s positioning for three audiences with different expectations, its members, its partners, and prospective participants." },
      { label:"My role", text:"Paired with an art director, I owned the site’s full UX and the prototyping of every page, built directly with the client. Each journey was designed to get each audience quickly to what concerns them." }
    ] },
  { id:"finaqui", title:"Finaqui", image:"/images/finaqui.webp",
    tagline:"Helping a regional investment fund decide faster.",
    sections:[
      { label:"Context", text:"Finaqui needed an extranet to track its projects, applications, pitches, and decisions, with fine-grained access rights across its members." },
      { label:"My role", text:"I started by understanding how an investment fund actually works, then co-built the solution with its stakeholders: interviews, workshops, wireframes, prototypes, and final UI. The work came down to getting each member’s data cleanly to decision-makers, and automating everything that could be automated. Built on Kairos Blue, the platform smoothed out collaboration and workflows." }
    ] }
];

// Colours of each project's lead image (dominant hue first, then accents),
// picked once offline and nudged to luminous tones. They drive the ambient
// background on hover and the transition screen, without loading any image.
const PROJECT_COLORS = {
  "skywise":        ["#ea358d", "#6b4bd6", "#3d44a8", "#1a1a2e"],
  "maif":           ["#ed2131", "#ff7a6b", "#f59aa6", "#b8121f"],
  "engagenow":      ["#13a3a8", "#c9a27a", "#2f6f86", "#0f3a40"],
  "ninjae":         ["#8249ca", "#b38cf0", "#6a5be2", "#4a2690"],
  "kairos-blue":    ["#4f6ef0", "#8ea2ff", "#2b3ac0", "#0a0f4a"],
  "mon-service-rh": ["#5fc4ad", "#b5d36a", "#ef8a7a", "#8fc4c5"],
  "ffbad":          ["#d0587e", "#9a7bd0", "#4b55b8", "#151b59"],
  "pacte-onu":      ["#2f8fd8", "#63c3ea", "#1c5bb8", "#7baed4"],
  "finaqui":        ["#d9a097", "#c9574f", "#9d93a3", "#565658"]
};
function colorVars(id) {
  var c = PROJECT_COLORS[id] || ["#8e8e93", "#aeaeb2", "#636366", "#3a3a3c"];
  return { "--a1": c[0], "--a2": c[1], "--a3": c[2], "--a4": c[3] };
}

// Ambient fluid gradient (Apple Music-style backdrop): four large soft colour
// blobs drifting inside a slowly turning field. Shared by the hover backdrop
// and the transition screen (see .ambient in index.css).
function AmbientField() {
  return (
    <span className="ambient-spin" aria-hidden="true">
      <span className="ambient-blob ambient-blob-1" />
      <span className="ambient-blob ambient-blob-2" />
      <span className="ambient-blob ambient-blob-3" />
      <span className="ambient-blob ambient-blob-4" />
    </span>
  );
}
var AMBIENT_FIELD_HTML = '<span class="ambient-spin" aria-hidden="true"><span class="ambient-blob ambient-blob-1"></span><span class="ambient-blob ambient-blob-2"></span><span class="ambient-blob ambient-blob-3"></span><span class="ambient-blob ambient-blob-4"></span></span>';

// Opening a project: the home zooms forward and dissolves into a transition
// screen in the project's colours (its name and a thin loading line), then the
// project page zooms in. Two tempos: a slower "wow" the first time, or when no
// project was opened in the last 10 seconds; a much quicker one otherwise.
var lastZoomAt = 0;
var pendingZoomEnter = null;  // "wow" | "fast", read by ProjectPage on mount
var pendingHomeReturn = null; // { mode, id }, read by Home on mount
var zoomBusy = false;
var ZOOM_TIMINGS = {
  // maxWait: how much longer the transition screen may stay up if the lead
  // image is still on its way (slow network), before showing the page anyway.
  wow:  { leave: 520, hold: 520, enter: 620, maxWait: 1500 },
  fast: { leave: 200, hold: 60,  enter: 300, maxWait: 900 }
};

// Tempo shared by opening and closing: the slower "wow" unless a project was
// opened or closed less than 10 seconds ago.
function zoomMode() {
  var now = performance.now();
  var mode = (lastZoomAt && now - lastZoomAt < 10000) ? "fast" : "wow";
  lastZoomAt = now;
  return mode;
}

// The transition screen shown when opening a project: its colours, its name
// and a thin loading line.
function mountTransitionScreen(project, mode, inMs, holdMs, outMs) {
  var ov = document.createElement("div");
  ov.className = "pt-overlay pt-" + mode;
  var vars = colorVars(project.id);
  Object.keys(vars).forEach(function (k) { ov.style.setProperty(k, vars[k]); });
  ov.style.setProperty("--pt-in", inMs + "ms");
  ov.style.setProperty("--pt-hold", holdMs + "ms");
  ov.style.setProperty("--pt-out", outMs + "ms");
  ov.innerHTML = '<span class="ambient pt-ambient">' + AMBIENT_FIELD_HTML + '</span><span class="pt-title"></span><span class="pt-line"></span>';
  ov.querySelector(".pt-title").textContent = project.title;
  document.body.appendChild(ov);
  requestAnimationFrame(function () { requestAnimationFrame(function () { ov.classList.add("is-in"); }); });
  return ov;
}

// Going back home: the opening zoom in reverse, without the transition screen
// (that screen belongs to opening a project only). The project page recedes,
// then the home zooms back out to rest on the project's name in the list (see
// the pendingHomeReturn effect in Home).
function closeProjectWithZoom(navigate, project) {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || zoomBusy) { navigate("/"); return; }
  zoomBusy = true;
  var mode = zoomMode();
  var T = ZOOM_TIMINGS[mode];
  var leaveMs = mode === "wow" ? 420 : 200;

  var page = document.querySelector("[data-project-page]");
  if (page) {
    page.style.setProperty("--pt-dur", leaveMs + "ms");
    page.classList.add("pt-page-leave");
  }
  window.setTimeout(function () {
    pendingHomeReturn = { mode: mode, id: project.id };
    flushSync(function () { navigate("/"); });
    window.setTimeout(function () { zoomBusy = false; }, T.leave);
  }, leaveMs);
}

// Lead images are fetched and decoded ahead of time (on hover, focus or touch
// of a project name or of the previous/next arrows), so a
// project page never appears with its image still loading. Only intent
// triggers a download, keeping the first visit light. Keeping a reference to
// each Image keeps its decoded bitmap warm in the browser's memory cache.
// Lead images come in several widths (800 / 1200 / original); the browser
// picks the smallest one that is still sharp for the screen, so a phone
// downloads a fraction of what a large display does. Widths of the originals:
var LEAD_WIDTHS = {
  "MSRH.webp": 1280, "PMRF.webp": 1750, "engagenow.webp": 1920, "ffbad.webp": 1920,
  "finaqui.webp": 1920, "kairosblue.webp": 1920, "ninjae.webp": 1920
};
// Displayed width of the lead image: the 896px column minus its 2rem padding.
var LEAD_SIZES = "(min-width: 928px) 864px, calc(100vw - 2rem)";
function leadSrcSet(src) {
  if (!src) return undefined;
  var name = src.split("/").pop();
  var w = LEAD_WIDTHS[name];
  if (!w) return undefined;
  var base = src.slice(0, -".webp".length);
  var set = [];
  if (w > 800) set.push(base + "-800.webp 800w");
  if (w > 1200) set.push(base + "-1200.webp 1200w");
  set.push(src + " " + w + "w");
  return set.join(", ");
}

var imageCache = {};
function preloadImage(src) {
  if (!src) return Promise.resolve();
  if (imageCache[src]) return imageCache[src].ready;
  var img = new Image();
  img.decoding = "async";
  // same candidates as the page's <img>, so the preloaded file is the one used
  var set = leadSrcSet(src);
  if (set) { img.sizes = LEAD_SIZES; img.srcset = set; }
  img.src = src;
  var ready = (img.decode ? img.decode() : new Promise(function (res, rej) { img.onload = res; img.onerror = rej; }))
    .catch(function () {});
  imageCache[src] = { img: img, ready: ready };
  return ready;
}
function wait(ms) { return new Promise(function (res) { window.setTimeout(res, ms); }); }

function openProjectWithZoom(navigate, project, originEl, e) {
  var to = "/projects/" + project.id;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || zoomBusy) { navigate(to); return; }
  zoomBusy = true;

  var mode = zoomMode();
  var T = ZOOM_TIMINGS[mode];
  var imageReady = preloadImage(project.image);

  // Zoom toward the name that was clicked (or its centre for keyboard use).
  var main = document.querySelector("main[data-home]");
  if (main) {
    var mr = main.getBoundingClientRect();
    var x, y;
    if (e && e.detail > 0) { x = e.clientX; y = e.clientY; }
    else { var r = originEl.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    main.style.transformOrigin = (x - mr.left) + "px " + (y - mr.top) + "px";
    main.style.setProperty("--pt-leave", T.leave + "ms");
    main.classList.add("pt-leave");
  }

  var ov = mountTransitionScreen(project, mode, T.leave, T.hold, T.enter);

  // Reveal the page once the screen has had its moment AND the lead image is
  // decoded (or the wait cap is reached).
  wait(T.leave + T.hold)
    .then(function () { return Promise.race([imageReady, wait(T.maxWait)]); })
    .then(function () {
    pendingZoomEnter = mode;
    flushSync(function () { navigate(to); });
    ov.classList.add("is-out");
    window.setTimeout(function () {
      ov.remove();
      zoomBusy = false;
    }, T.enter + 40);
  });
}

function getInitialLang(){ return (localStorage.getItem("lang") === "en") ? "en" : "fr"; }
// Theme always defaults to the device's color scheme (no persistence): the site
// follows the OS light/dark setting, and the toggle is only a per-session override.
function getDeviceTheme(){
  return (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
}

function SectionRow(props) {
  var { label, isOpen, onToggle, children } = props;
  // Mount the section's content (and thus request its images) only once it has
  // been opened — a real sobriety win: a first visit that never opens a section
  // downloads no photos at all.
  var [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) setHasOpened(true);
  // `shown` drives the visual state one frame after `isOpen`, so freshly
  // mounted content starts from its hidden state and its reveal can play.
  // A section already open on mount (e.g. back from a project) shows at once.
  var [shown, setShown] = useState(isOpen);
  useEffect(function () {
    if (!isOpen) { setShown(false); return; }
    var r2 = 0;
    var r1 = requestAnimationFrame(function () { r2 = requestAnimationFrame(function () { setShown(true); }); });
    return function () { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [isOpen]);
  // The accordion clips (overflow:hidden) so its height can animate; once it
  // has settled open, clipping is lifted so hover effects are never cut.
  var [settled, setSettled] = useState(isOpen);
  useEffect(function () { if (!shown) setSettled(false); }, [shown]);
  function onTransitionEnd(e) {
    if (e.target === e.currentTarget && e.propertyName === "grid-template-rows" && shown) setSettled(true);
  }

  return (
    <section className="border-t border-black/10 dark:border-white/10">
      <header className="t-body flex items-center gap-4 py-3">
        <button className="flex-1 text-left font-medium focus:outline-none" aria-expanded={isOpen} onClick={onToggle}>
          {label}
        </button>
        <button onClick={onToggle} aria-label={isOpen ? (label + ", réduire") : (label + ", développer")} className={"btn-icon ml-auto -mr-2" + (shown ? " is-open" : "")}>
          <span className="plus-minus" aria-hidden="true"><span /><span /></span>
        </button>
      </header>
      <div className={"accordion" + (shown ? " open" : "") + (settled ? " settled" : "")} onTransitionEnd={onTransitionEnd}>
        <div className="accordion-inner">
          <div className="accordion-content pb-8">{hasOpened ? children : null}</div>
        </div>
      </div>
    </section>
  );
}

// Greeting that follows the visitor's local time. `word` is the greeting
// itself, typed as the first beat of the opening sequence.
//   0:00–4:59 night · 5:00–11:59 morning · 12:00–12:29 lunch ·
//   12:30–17:59 afternoon · 18:00–23:59 evening
function getGreeting(lang) {
  var d = new Date();
  var h = d.getHours(), m = d.getMinutes();
  var slot =
    h < 5 ? "night" :
    h < 12 ? "morning" :
    (h === 12 && m < 30) ? "lunch" :
    h < 18 ? "afternoon" : "evening";
  var words = lang === "fr"
    ? { night: "Bonne nuit", morning: "Bonjour", lunch: "Bon appétit,", afternoon: "Bonjour", evening: "Bonsoir" }
    : { night: "Good night,", morning: "Good morning,", lunch: "Bon appétit,", afternoon: "Hi,", evening: "Good evening," };
  var word = words[slot];
  return { word: word, prefix: word + (lang === "fr" ? " je suis" : " I’m"), suffix: "," };
}

// Opening sequence: on arrival a text cursor blinks, types the greeting word,
// pauses, then types the rest of the headline (on the last line it first types
// "Smile", hesitates and erases it before "UX Republic", a nod to the merger); only then does the rest of the
// interface appear (see Home). Untyped characters are already laid out but
// invisible, so nothing ever shifts while typing. Played once per visit, only
// when the visit starts on the home page, and never with reduced motion.
var introPending = (function () {
  if (typeof window === "undefined") return false;
  var h = window.location.hash;
  var onHome = !h || h === "#" || h === "#/";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return onHome && !reduce;
})();

function introSegments(lang) {
  var t = CONTENT[lang];
  var g = getGreeting(lang);
  return [
    { text: g.prefix + " " },
    { text: "Dylan", href: t.about.contact.linkedin },
    { text: g.suffix },
    { br: true },
    { text: "Product Designer " + (lang === "fr" ? "chez" : "at") },
    { br: true },
    { text: "UX Republic " + (lang === "fr" ? "à" : "in") + " ", draft: "Smile" },
    { text: "Bordeaux", href: "https://www.google.com/maps/search/?api=1&query=Bordeaux" },
    { text: "." }
  ];
}

// Waiting messages (« messages d’attente »): if the visitor lingers on the
// home page without doing anything,
// the page slowly greys over (a faint veil) while the whole interface fades
// away; then the cursor comes back and types lines where the greeting was,
// one at a time (typed, left to be read, erased). The slightest movement
// brings everything back at once and resets them: after a new quiet spell
// the conversation starts over from the first message. Once every line is said, the page wakes up.
// A line is a string, or { text, rant: true } for the long paragraph typed at
// full speed (smaller, so it fits) and then wiped in one go.
const IDLE_LINES = {
  fr: [
    "Vous êtes toujours là ?",
    "Bon. Peut-être que oui…",
    "Je suis landais, de Mont‑de‑Marsan. Vous êtes plutôt madeleine ou pastis ?",
    "J’adore parler design.",
    { rant: true, text: "Le design, ce n’est pas faire joli, c’est faire juste. C’est comprendre les gens avant de dessiner le moindre pixel, poser les bonnes questions, observer, écouter, tester, se tromper, recommencer. C’est enlever plutôt qu’ajouter, chercher la forme la plus simple qui résout le vrai problème, et accepter que la bonne idée soit souvent la plus évidente, une fois qu’on l’a trouvée. C’est penser accessibilité dès le départ, pas à la fin, parce qu’une interface qui exclut quelqu’un est une interface ratée. C’est penser sobriété aussi, parce que chaque octet compte, chaque image, chaque requête, chaque animation qu’on ajoute juste parce qu’on peut. C’est construire des design systems cohérents, documentés, vivants, pour que les équipes avancent plus vite et mieux, sans réinventer un bouton à chaque sprint. C’est soigner la typographie, l’espacement, les états vides, les messages d’erreur, les micro-interactions que personne ne remarque mais que tout le monde ressent. C’est prototyper tôt, montrer des choses imparfaites, recueillir des retours honnêtes et ne pas tomber amoureux de ses maquettes. C’est aligner le produit, la tech et le métier, traduire des contraintes en décisions, défendre l’utilisateur en réunion quand personne d’autre ne le fait, et savoir dire non avec de bons arguments. C’est aussi apprivoiser l’intelligence artificielle sans perdre son regard critique, garder l’humain au centre, douter, apprendre en permanence, lire, regarder ce que font les autres, s’inspirer de Dieter Rams, de Jony Ive, des objets du quotidien qui marchent tout simplement bien. C’est écrire aussi, parce qu’un bon libellé vaut souvent mieux qu’une icône, choisir chaque mot d’un bouton, d’un titre, d’un message de confirmation, et traquer le jargon partout où il se cache. C’est penser aux cas limites, aux noms trop longs, aux connexions lentes, aux écrans minuscules et aux écrans immenses, au mode sombre, à la navigation au clavier, aux lecteurs d’écran, aux contrastes, aux textes qu’on agrandit, aux langues qui prennent deux fois plus de place. C’est refuser les dark patterns, les cases précochées, les désabonnements cachés et les compteurs anxiogènes, parce qu’un bon produit n’a pas besoin de piéger les gens pour qu’ils restent. C’est organiser des ateliers, faire parler les utilisateurs, mener des entretiens, trier des cartes, cartographier des parcours, repérer les irritants, prioriser, faire des choix difficiles et les expliquer simplement. C’est travailler main dans la main avec les développeurs, comprendre leurs contraintes, nommer les choses de la même façon, partager des tokens, des composants, des variables, et livrer des maquettes qui ne laissent aucune question sans réponse. C’est raconter une histoire, présenter son travail, convaincre sans imposer, accepter la critique, la provoquer même, et garder en tête que le design n’appartient pas aux designers mais à tous ceux qui l’utilisent. C’est observer comment les gens se servent vraiment d’un outil, le matin pressés, le soir fatigués, sur un téléphone d’une seule main dans le tram, et concevoir pour ces moments-là plutôt que pour la démo parfaite. C’est faire attention au mouvement, à la vitesse d’une transition, au poids d’une ombre, au rythme d’une page, à ce silence entre les éléments qu’on appelle l’espace blanc et qui fait presque tout le travail. Et puis mesurer, itérer, encore et encore, corriger les détails, revenir sur ses choix, recommencer une dernière fois, puis encore une, jusqu’à ce que l’interface disparaisse et qu’il ne reste que l’usage, simple, clair, évident, presque invisible." },
    "Haha, vous avez eu peur !",
    "J’ai vraiment essayé de faire un site avec l’IA, tout en restant le plus humain et efficace possible. N’hésitez pas à me dire ce que vous en pensez !",
    "Dieter Rams disait « Less, but better ». J’essaie de m’y tenir.",
    "Ce site en est une belle preuve, non ?",
    "Désolé, ça fait un peu PNJ de citer Dieter Rams.",
    "Et vous, Philippe Starck, vous aimez bien ? Ou pas ? :)",
    "Petite confidence : j’adore la Nissan Cube.",
    "Et l’Audi A2. Oui, sérieusement.",
    "Mon top 4 Letterboxd : Tár, American Psycho, Stéphane et Perfect Days.",
    "Mon plat préféré, ce sont les lasagnes de ma grand‑mère, principalement parce qu’elles sont un peu trop cuites. Une régalade.",
    "La photo argentique, c’est vraiment cool.",
    "Mais le triangle d’exposition et moi, ce n’est toujours pas ça.",
    "Bon, vous pouvez ouvrir un projet, hein.",
    "Ou rester là. C’est sympa aussi."
  ],
  en: [
    "Are you still there?",
    "Well. Maybe you are…",
    "I’m from the Landes, from Mont‑de‑Marsan. Are you more madeleine or pastis?",
    "I love talking about design.",
    { rant: true, text: "Design isn’t about making things pretty, it’s about getting them right. It’s understanding people before drawing a single pixel, asking the right questions, observing, listening, testing, getting it wrong, starting over. It’s taking away rather than adding, looking for the simplest form that solves the real problem, and accepting that the right idea is often the most obvious one, once you’ve found it. It’s thinking about accessibility from day one, not at the end, because an interface that leaves someone out is a failed interface. It’s thinking about sobriety too, because every byte counts, every image, every request, every animation added just because we can. It’s building consistent, documented, living design systems so teams move faster and better, without reinventing a button every sprint. It’s caring about typography, spacing, empty states, error messages, the micro-interactions nobody notices but everybody feels. It’s prototyping early, showing imperfect things, gathering honest feedback and never falling in love with your mockups. It’s aligning product, tech and business, turning constraints into decisions, standing up for the user in meetings when nobody else does, and knowing how to say no with good arguments. It’s also taming artificial intelligence without losing your critical eye, keeping people at the centre, doubting, learning all the time, reading, looking at what others do, drawing on Dieter Rams, Jony Ive, everyday objects that simply work well. It’s writing too, because a good label is often worth more than an icon, choosing every word of a button, a heading, a confirmation message, and hunting down jargon wherever it hides. It’s thinking about edge cases, names that are too long, slow connections, tiny screens and huge screens, dark mode, keyboard navigation, screen readers, contrast, enlarged text, languages that take up twice the space. It’s refusing dark patterns, pre-ticked boxes, hidden unsubscribe links and anxious countdowns, because a good product doesn’t need to trap people to make them stay. It’s running workshops, getting users to talk, conducting interviews, sorting cards, mapping journeys, spotting pain points, prioritising, making hard choices and explaining them simply. It’s working hand in hand with developers, understanding their constraints, naming things the same way, sharing tokens, components, variables, and handing over mockups that leave no question unanswered. It’s telling a story, presenting your work, convincing without imposing, accepting criticism, even inviting it, and remembering that design doesn’t belong to designers but to everyone who uses it. It’s watching how people really use a tool, rushed in the morning, tired in the evening, one-handed on a phone on the tram, and designing for those moments rather than for the perfect demo. It’s paying attention to motion, to the speed of a transition, the weight of a shadow, the rhythm of a page, to that silence between elements we call white space, which does almost all the work. And then measuring, iterating, again and again, fixing the details, revisiting your choices, starting over one last time, then once more, until the interface disappears and only the experience remains, simple, clear, obvious, almost invisible." },
    "Haha, got you scared!",
    "I really tried to build this site with AI while keeping it as human and efficient as possible. Feel free to tell me what you think!",
    "Dieter Rams said “Less, but better”. I try to live by it.",
    "This site is pretty good proof, right?",
    "Sorry, quoting Dieter Rams is a bit NPC.",
    "What about Philippe Starck? Do you like him? Or not? :)",
    "Confession: I love the Nissan Cube.",
    "And the Audi A2. Yes, seriously.",
    "My Letterboxd top 4: Tár, American Psycho, Stéphane and Perfect Days.",
    "My favourite dish is my grandmother’s lasagne, mainly because it’s a little overcooked. A real treat.",
    "Film photography is really cool.",
    "But the exposure triangle and I still aren’t quite friends.",
    "Anyway, feel free to open a project.",
    "Or stay here. That’s nice too."
  ]
};
// French typography: thin non-breaking spaces before ? ! : ; » and after «,
// so a punctuation mark can never be pushed alone onto the next line.
function frenchSpacing(str) {
  return str
    .replace(/ ([?!:;»])/g, "\u202F$1")
    .replace(/« /g, "«\u202F");
}
IDLE_LINES.fr = IDLE_LINES.fr.map(function (l) {
  return typeof l === "string" ? frenchSpacing(l) : { rant: l.rant, text: frenchSpacing(l.text) };
});

var IDLE_FIRST_MS = 15000;  // quiet time before the first waiting message
var IDLE_AGAIN_MS = 15000;  // quiet time before resuming after an interruption

var IDLE_DIM_MS = 2400;     // veil + fade before the first word

function IdleTalk({ lang, enabled, onAway, anchorRef }) {
  var [history, setHistory] = useState([]); // lines already said, kept above
  var [text, setText] = useState("");       // typed part of the current line
  var [full, setFull] = useState("");       // the whole current line
  var [lineKey, setLineKey] = useState(0);  // remounts the current line slot
  var [mode, setMode] = useState("off");    // off | type | hold | erase
  var [rant, setRant] = useState(false);
  var [leaving, setLeaving] = useState(false);
  var [away, setAway] = useState(false);
  var nextRef = useRef(0); // index of the next line to say
  var onAwayRef = useRef(onAway);
  onAwayRef.current = onAway;

  // Where the messages are drawn: distance from the bottom of the viewport.
  var [placeBottom, setPlaceBottom] = useState(0);

  useEffect(function () {
    if (!enabled) return;
    var lines = IDLE_LINES[lang] || IDLE_LINES.fr;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var token = 0;
    var idleTimer = 0;
    var isAway = false;
    var shown = false; // anything on screen

    function goAway(v) {
      isAway = v;
      setAway(v);
      if (onAwayRef.current) onAwayRef.current(v);
    }
    function clearAll() {
      setHistory([]); setText(""); setFull(""); setMode("off"); setRant(false); setLeaving(false);
      shown = false;
    }
    function fadeAndClear() {
      if (!shown) { clearAll(); return; }
      setLeaving(true);
      window.setTimeout(clearAll, 420);
    }
    function sleep(ms, my) {
      return new Promise(function (res, rej) {
        window.setTimeout(function () { my === token ? res() : rej("cancel"); }, ms);
      });
    }
    async function talk() {
      var my = ++token;
      place();
      goAway(true);
      try {
        await sleep(IDLE_DIM_MS, my);
        while (nextRef.current < lines.length) {
          var entry = lines[nextRef.current];
          var isRant = typeof entry === "object";
          var line = isRant ? entry.text : entry;
          // open a new slot at the bottom (older lines glide up), then type
          setRant(isRant); setText(""); setFull(line); setLineKey(function (k) { return k + 1; });
          setMode("type"); shown = true;
          await sleep(isRant ? 60 : 420, my);
          if (reduce) setText(line);
          else if (isRant) {
            // way too fast, on purpose
            for (var r = 16; r < line.length + 16; r += 16) { await sleep(9, my); setText(line.slice(0, r)); }
          } else {
            for (var i = 1; i <= line.length; i++) {
              await sleep(42 + Math.random() * 40 + (/[,.?…!]/.test(line[i - 2] || "") ? 160 : 0), my);
              setText(line.slice(0, i));
            }
          }
          setMode("hold");
          nextRef.current += 1;
          if (isRant) {
            // the joke: wiped all at once, right after the last word
            setMode("erase");
            if (!reduce) for (var j = line.length - 70; j > -70; j -= 70) { await sleep(8, my); setText(line.slice(0, Math.max(0, j))); }
            setFull(""); setText(""); setMode("off");
            await sleep(350, my);
          } else {
            await sleep(1500 + line.length * 38, my);
            // said: the line joins the thread above, much lighter
            setHistory(function (h) { return h.concat([line]); });
            setFull(""); setText(""); setMode("off");
            await sleep(700, my);
          }
        }
        // Everything has been said: the page wakes up on its own, and the
        // next quiet spell starts the conversation over.
        await sleep(1800, my);
        goAway(false);
        fadeAndClear();
        nextRef.current = 0;
      } catch (e) { /* interrupted */ }
    }
    function onActivity() {
      if (isAway) {
        token++; // stops the running conversation
        goAway(false);
        fadeAndClear();
        nextRef.current = 0; // leaving the messages resets them: next time starts over
      }
      window.clearTimeout(idleTimer);
      if (nextRef.current < lines.length) idleTimer = window.setTimeout(talk, quietDelay());
    }
    function quietDelay() {
      return nextRef.current === 0 ? IDLE_FIRST_MS : IDLE_AGAIN_MS;
    }
    // The messages always sit where the greeting sits when every section is
    // folded: just above the two section headers at the bottom of the
    // screen, whatever is open and however far the page is scrolled.
    function place() {
      var el = anchorRef && anchorRef.current;
      var main = el && el.closest("main");
      var tail = 0;
      if (main) {
        main.querySelectorAll("section").forEach(function (sec) {
          var head = sec.querySelector("header");
          tail += (head ? head.offsetHeight : 0) + (parseFloat(getComputedStyle(sec).borderTopWidth) || 0);
        });
        tail += parseFloat(getComputedStyle(el.parentElement).paddingBottom) || 0;
        tail += parseFloat(getComputedStyle(main).paddingBottom) || 0;
      }
      // + 16px: the greeting wrapper's bottom padding (same baseline area)
      setPlaceBottom(Math.round(tail + 16));
    }
    var evts = ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"];
    evts.forEach(function (ev) { window.addEventListener(ev, onActivity, { passive: true }); });
    idleTimer = window.setTimeout(talk, quietDelay());
    return function () {
      token++;
      window.clearTimeout(idleTimer);
      evts.forEach(function (ev) { window.removeEventListener(ev, onActivity); });
      if (isAway && onAwayRef.current) onAwayRef.current(false);
    };
  }, [enabled, lang]);

  var caret = mode === "type" || mode === "hold" || (mode === "erase" && text);
  return (
    <>
      {createPortal(<div className={"idle-veil" + (away ? " on" : "")} aria-hidden="true" />, document.body)}
      {/* A thread pinned to the headline's baseline: said lines stay above,
          much lighter, and each new line opens its slot at the bottom so the
          older ones glide up. A regular line is laid out whole from its first
          letter (the rest invisible), so its line breaks never jump. */}
      {(away || leaving || full || history.length) ? createPortal(
      <div className="idle-layer" aria-hidden="true">
      <div className="idle-column">
      <div className={"idle-talk" + (leaving ? " is-leave" : "") + (rant && full ? " has-rant" : "")} style={{ bottom: placeBottom + "px", height: "calc(100dvh - " + (placeBottom + 64) + "px)" }}>
        {history.map(function (l, i) {
          return <p key={i} className="idle-line idle-past t-display" style={{ "--age": history.length - 1 - i }}>{l}</p>;
        })}
        {full ? (
          <div key={lineKey} className={"idle-slot" + (rant ? " is-rant" : "")}>
            <p className={"idle-line idle-now is-" + mode + (rant ? "" : " t-display")}>
              {text}
              {caret ? <span className="type-caret" /> : null}
              {!rant && full.length > text.length && full.startsWith(text) ? <span className="type-ghost">{full.slice(text.length)}</span> : null}
            </p>
          </div>
        ) : null}
      </div>
      </div>
      </div>,
      document.body) : null}
    </>
  );
}

function IntroTitle({ lang, typing, onTyped }) {
  var segs = introSegments(lang);
  var total = segs.reduce(function (n, sg) { return n + (sg.br ? 1 : sg.text.length); }, 0);
  var [count, setCount] = useState(typing ? 0 : total);
  var [phase, setPhase] = useState(typing ? "wait" : "done"); // wait | type | pause | end | done
  var [draft, setDraft] = useState(""); // transient text typed then erased

  useEffect(function () {
    if (!typing) return;
    var flat = [];
    segs.forEach(function (sg) {
      if (sg.br) flat.push("\n");
      else for (var k = 0; k < sg.text.length; k++) flat.push(sg.text[k]);
    });
    var firstBeat = getGreeting(lang).word.length;
    // flat index where the draft segment starts, and its draft word
    var draftAt = -1, draftWord = "";
    var pos = 0;
    segs.forEach(function (sg) {
      if (sg.draft && draftAt === -1) { draftAt = pos; draftWord = sg.draft; }
      pos += sg.br ? 1 : sg.text.length;
    });
    var timers = [];
    var t = 650; // cursor blinks alone for a moment
    function at(ms, fn) { timers.push(window.setTimeout(fn, ms)); }
    at(t, function () { setPhase("type"); });
    for (var i = 0; i < flat.length; i++) {
      (function (i) {
        var ch = flat[i];
        var prev = flat[i - 1];
        if (i === firstBeat) {
          // breath after the greeting word
          at(t, function () { setPhase("pause"); });
          t += 520;
          at(t, function () { setPhase("type"); });
        }
        if (i === draftAt) {
          // type the draft word, hesitate, erase it quickly
          t += 90;
          for (var d = 1; d <= draftWord.length; d++) {
            (function (d) { t += 55 + Math.random() * 35; at(t, function () { setDraft(draftWord.slice(0, d)); }); })(d);
          }
          at(t + 20, function () { setPhase("pause"); });
          t += 420;
          at(t, function () { setPhase("type"); });
          for (var e2 = draftWord.length - 1; e2 >= 0; e2--) {
            (function (e2) { t += 38; at(t, function () { setDraft(draftWord.slice(0, e2)); }); })(e2);
          }
          t += 140;
        }
        var step = i < firstBeat ? 95 + Math.random() * 45 : 30 + Math.random() * 26;
        if (prev === "," || prev === ".") step += 170;
        if (ch === "\n") step = 60;
        if (prev === "\n") step += 90;
        t += step;
        at(t, function () { setCount(i + 1); });
      })(i);
    }
    at(t + 80, function () { setPhase("end"); });
    at(t + 620, function () { setPhase("done"); onTyped && onTyped(); });
    return function () { timers.forEach(window.clearTimeout); };
  }, []);

  // Render each segment as typed part + invisible remainder; the caret sits at
  // the boundary as a zero-width element so it never pushes text around.
  var left = count;
  var caretPlaced = false;
  var showCaret = phase !== "done";
  var children = segs.map(function (sg, idx) {
    if (sg.br) {
      left -= 1;
      return <br key={idx} />;
    }
    var n = Math.max(0, Math.min(sg.text.length, left));
    left -= sg.text.length;
    // The caret goes where typing currently stands: in the first segment not
    // yet complete, or after the last character once everything is typed.
    var caretHere = showCaret && !caretPlaced && (n < sg.text.length || (count >= total && idx === segs.length - 1));
    if (caretHere) caretPlaced = true;
    // A draft word is drawn over the still-invisible text (absolutely placed,
    // same baseline), so typing and erasing it never reflows the line.
    var drafting = caretHere && draft && n === 0;
    var inner = (
      <>
        {sg.text.slice(0, n)}
        {caretHere && !drafting ? <span className="type-caret" aria-hidden="true" /> : null}
        {n < sg.text.length ? (
          <span className="type-rest">
            {drafting ? <span className="type-draft" aria-hidden="true">{draft}<span className="type-caret" /></span> : null}
            <span className="type-ghost">{sg.text.slice(n)}</span>
          </span>
        ) : null}
      </>
    );
    return sg.href
      ? <a key={idx} href={sg.href} target="_blank" rel="noreferrer" className="hover:underline underline-offset-4">{inner}</a>
      : <span key={idx}>{inner}</span>;
  });

  return (
    <h1 className={"t-display intro-title is-" + phase} aria-label={segs.map(function (sg) { return sg.br ? " " : sg.text; }).join("")}>
      {children}
    </h1>
  );
}

// Projects list: nothing but the names, one level below the "Projets" heading.
// Hovering (or focusing) a name brings it forward with a small arrow and tints
// the whole page with that project's ambient colours. Clicking plays the zoom
// transition (openProjectWithZoom); coming back plays it in reverse.
function ProjectCard({ p, index, navigate, onHover }) {
  return (
    <li className="project-item reveal" style={{ "--i": index }}>
      <Link
        to={"/projects/" + p.id}
        onMouseEnter={() => { onHover(p.id); preloadImage(p.image); }}
        onFocus={() => { onHover(p.id); preloadImage(p.image); }}
        onTouchStart={() => preloadImage(p.image)}
        onBlur={() => onHover(null)}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          openProjectWithZoom(navigate, p, e.currentTarget, e);
        }}
        className="project-link"
        data-project-id={p.id}
      >
        <span className="project-name">{p.title}</span>
        <ArrowRight aria-hidden="true" size={14} strokeWidth={1.5} className="project-arrow" />
      </Link>
    </li>
  );
}

// Full-page ambient backdrop shown while a project name is hovered. One layer
// per project so moving between names cross-fades their colours; only the
// visible layer animates. Portalled to <body> so no transformed ancestor
// captures its fixed positioning.
function AmbientBackdrop({ projects, activeId, variant }) {
  return createPortal(
    <div className="ambient-stage" aria-hidden="true">
      {projects.map((p) => (
        <span key={p.id} className={"ambient ambient-backdrop" + (variant === "page" ? " ambient-page" : "") + (activeId === p.id ? " on" : "")} style={colorVars(p.id)}>
          <AmbientField />
        </span>
      ))}
    </div>,
    document.body
  );
}

function TopRightControls({ lang, setLang, theme, setTheme }) {
  var t = CONTENT[lang];
  var [open, setOpen] = useState(false);
  var tooltipRef = useRef(null);
  useEffect(function(){
    function onDocClick(e){ if (!tooltipRef.current) return; if (!tooltipRef.current.contains(e.target)) setOpen(false); }
    document.addEventListener("click", onDocClick);
    return function(){ document.removeEventListener("click", onDocClick); };
  }, []);
  return (
    <div className="relative -mr-2 flex items-center justify-end gap-1">
      <button onClick={() => setLang(lang === "fr" ? "en" : "fr")} className="btn-icon">
        <span className="btn-label">{lang === "fr" ? "EN" : "FR"}</span>
      </button>
      <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="btn-icon">
        {theme === "dark" ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
      </button>
      <div ref={tooltipRef} className="relative">
        <button onClick={() => setOpen(!open)} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} aria-label="Info" className="btn-icon">
          <Info size={16} strokeWidth={1.5} />
        </button>
        {open ? (
          <div className="tooltip-in absolute right-0 z-50 mt-2 w-72 sm:w-80 max-h-[75dvh] overflow-y-auto border border-black/10 dark:border-white/10 bg-white dark:bg-neutral-900 t-micro p-3.5 text-left shadow-lg ring-1 ring-black/5 dark:ring-white/5">
            {/* Intro + what makes it eco-designed */}
            <p className="text-black/80 dark:text-white/85">{t.labels.info.intro}</p>
            <ul className="mt-2 space-y-1.5 text-black/55 dark:text-white/55">
              {t.labels.info.points.map((pt, i) => (
                <li key={i} className="relative pl-3"><span aria-hidden="true" className="absolute left-0">·</span>{pt}</li>
              ))}
            </ul>

            {/* CO₂ per visit */}
            <div className="mt-3 border-t border-black/[0.08] pt-2.5 dark:border-white/[0.1]">
              <p className="text-black/75 dark:text-white/75">
                {t.labels.info.co2Lead}{" "}
                <span className="font-medium text-black dark:text-white">{t.labels.info.co2Value}</span>{t.labels.info.co2Tail}
              </p>
              <p className="mt-1 text-black/40 dark:text-white/40">{t.labels.info.co2Note}</p>
            </div>

            {/* Footer */}
            <p className="mt-2.5 border-t border-black/[0.08] pt-2.5 text-black/40 dark:border-white/[0.1] dark:text-white/40">{t.labels.info.footer}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Contact icon button (same style as every other icon button). Hovering reveals
// the value in a tooltip and swaps the icon to a copy glyph; clicking copies the
// value and briefly confirms with a check + little pop animation.
function CopyButton({ Icon, value, copiedLabel }) {
  var [hover, setHover] = useState(false);
  var [copied, setCopied] = useState(false);
  var timerRef = useRef(0);
  // Only honour hover on devices that actually have it. On touch there is no
  // hover (and iOS doesn't focus buttons on tap either), so the tooltip is
  // driven entirely by the tap → `copied` path below, which reveals the value
  // and the confirmation together.
  var canHover = useRef(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(hover: hover)").matches);
  useEffect(function () { return function () { window.clearTimeout(timerRef.current); }; }, []);
  function copy() {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(value);
    } catch (e) { /* clipboard blocked — no-op */ }
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(function () { setCopied(false); }, 1800);
  }
  var Glyph = copied ? Check : (hover ? Copy : Icon);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={copy}
        onMouseEnter={() => { if (canHover.current) setHover(true); }}
        onMouseLeave={() => setHover(false)}
        aria-label={value}
        className="btn-icon"
      >
        <Glyph size={16} strokeWidth={1.5} className={copied ? "copied-pop" : ""} />
      </button>
      {(hover || copied) ? (
        <div className="tooltip-in t-micro absolute left-0 sm:left-auto sm:right-0 top-full z-50 mt-2 whitespace-nowrap border border-black/10 dark:border-white/10 bg-white dark:bg-neutral-900 px-2.5 py-1.5 shadow-lg ring-1 ring-black/5 dark:ring-white/5">
          <span>{value}</span>
          {copied ? <span className="ml-2 font-medium">✓ {copiedLabel}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function Home({ lang, setLang, theme, setTheme, open, setOpen }) {
  var t = CONTENT[lang];
  var navigate = useNavigate();
  // Read once at mount: if this render was triggered by a view-transition-driven
  // navigation, skip the generic page-content entrance fade (the browser's own
  // shared-element morph already handles the arrival, and playing both at once
  // is what causes the other cards to flicker/move).
  var returnRef = useRef(pendingHomeReturn);
  // Opening sequence (first arrival on the home page only).
  var [introRunning, setIntroRunning] = useState(introPending && !pendingHomeReturn);
  var introAtMountRef = useRef(introRunning); // no second entrance once it ends
  useEffect(function () { introPending = false; }, []);
  var lockProps = introRunning ? { inert: "" } : {};
  var [idleAway, setIdleAway] = useState(false);
  var titleRef = useRef(null);
  var skipEntranceRef = useRef(!!returnRef.current || document.documentElement.classList.contains("lang-scramble"));
  var mainRef = useRef(null);
  // Coming back from a project: zoom the home back out so it settles on that
  // project's name (reverse of the opening zoom).
  useLayoutEffect(function () {
    var ret = returnRef.current;
    pendingHomeReturn = null;
    var main = mainRef.current;
    if (!ret || !main) return;
    var link = main.querySelector('[data-project-id="' + ret.id + '"]');
    if (link) link.scrollIntoView({ block: "center" });
    var mr = main.getBoundingClientRect();
    if (link) {
      var r = link.getBoundingClientRect();
      main.style.transformOrigin = (r.left + Math.min(r.width, 120) / 2 - mr.left) + "px " + (r.top + r.height / 2 - mr.top) + "px";
    }
    main.style.setProperty("--pt-return", ZOOM_TIMINGS[ret.mode].leave + "ms");
    main.classList.add("pt-return");
    function done() { main.classList.remove("pt-return"); main.style.transformOrigin = ""; }
    main.addEventListener("animationend", done, { once: true });
  }, []);
  var [hoverId, setHoverId] = useState(null);
  useEffect(function () { if (open !== "projects") setHoverId(null); }, [open]);

  return (
    <main ref={mainRef} data-home="" className={(skipEntranceRef.current || introAtMountRef.current ? "" : "page-content ") + "flex min-h-dvh flex-col" + (introRunning ? " intro-running" : "") + (idleAway ? " idle-away" : "")} aria-busy={introRunning ? "true" : undefined}>
      <div className="intro-ui mx-auto w-full max-w-6xl px-4 sm:px-6 pt-4" {...lockProps}>
        <TopRightControls lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />
      </div>

      <div className="mx-auto mt-auto w-full max-w-6xl px-4 sm:px-6">
        <div ref={titleRef} className="relative pb-4 select-none" {...lockProps}>
          <IdleTalk lang={lang} enabled={!introRunning} onAway={setIdleAway} anchorRef={titleRef} />
          <IntroTitle lang={lang} typing={introRunning} onTyped={() => setIntroRunning(false)} />
        </div>

        <div className="intro-ui intro-ui-late" {...lockProps}>

        <SectionRow label={t.labels.about} isOpen={open === "about"} onToggle={() => setOpen(open === "about" ? null : "about")}>
          {/* Intro row: portrait, name and title, contact buttons on the right */}
          <div className="about-head reveal" style={{ "--i": 0 }}>
            <img src={t.about.photo} alt={"Portrait de " + t.about.name} loading="lazy" decoding="async" className="about-portrait" />
            <div className="about-name min-w-0">
              <h2 className="t-title font-medium">{t.about.name}</h2>
              <p className="t-small text-black/55 dark:text-white/55">{t.about.role}</p>
            </div>
            <div className="about-contact">
              <CopyButton Icon={Phone} value={t.about.contact.phone} copiedLabel={t.labels.copied} />
              <CopyButton Icon={Mail} value={t.about.contact.email} copiedLabel={t.labels.copied} />
            </div>
          </div>

          <div className="about-main">
            {t.about.bio.map((p, i) => (
              <p key={i} className="reveal t-body" style={{ "--i": 1 + i }}>{p}</p>
            ))}
            {t.about.photography ? (
              <p className="reveal t-body about-photo-text" style={{ "--i": 3 }}>{t.about.photography.text}</p>
            ) : null}
          </div>
          {t.about.photography ? (
            <div className="reveal about-photos" style={{ "--i": 4 }}><PhotoCarousel /></div>
          ) : null}
        </SectionRow>

        <SectionRow
          label={t.labels.projects}
          isOpen={open === "projects"}
          onToggle={() => setOpen(open === "projects" ? null : "projects")}
        >
          <ul className="project-list" onMouseLeave={() => setHoverId(null)}>
            {(t.projects || []).map((p, i) => (
              <ProjectCard key={p.id} p={p} index={i} navigate={navigate} onHover={setHoverId} />
            ))}
          </ul>
          <AmbientBackdrop projects={t.projects || []} activeId={hoverId} />
        </SectionRow>
        </div>
      </div>
    </main>
  );
}

// Slow horizontal marquee of argentique photos. The strip only ever loads the
// lightweight thumbnails; the larger version is fetched on demand when a photo
// is opened in the lightbox — keeping the page light unless the visitor engages.
function PhotoCarousel() {
  var [active, setActive] = useState(null); // index into PHOTOS, or null
  var scrollerRef = useRef(null);
  var loop = PHOTOS.concat(PHOTOS); // duplicated so the strip loops seamlessly

  // Auto-advance driven in JS over a natively scrollable container: touch and
  // trackpad scrolling work as usual, while the strip drifts on its own and
  // pauses whenever the visitor is interacting with it.
  useEffect(() => {
    var el = scrollerRef.current;
    if (!el) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var raf = 0;
    var lastInteract = 0;
    var speed = 0.5; // px per frame (~30px/s at 60fps)
    // Accumulate the position as a float in JS. Safari rounds `scrollLeft` to an
    // integer, so writing `scrollLeft += 0.5` there rounds back to 0 every frame
    // and the strip never moves. Keeping our own float and assigning it lets the
    // integer scrollLeft still tick forward as the accumulator crosses each pixel.
    var pos = el.scrollLeft || 0;

    function poke() { lastInteract = performance.now(); }
    el.addEventListener("wheel", poke, { passive: true });
    el.addEventListener("touchstart", poke, { passive: true });
    el.addEventListener("touchmove", poke, { passive: true });
    el.addEventListener("pointerdown", poke, { passive: true });

    // Only drift while the strip is actually on screen and the tab is visible:
    // once the section is closed, scrolled away or the tab hidden, the loop
    // stops entirely (no work, no battery) and resumes where it left off.
    var onScreen = false;
    var io = new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      wake();
    });
    io.observe(el);
    function wake() {
      if (onScreen && !document.hidden && !raf) raf = requestAnimationFrame(tick);
    }
    document.addEventListener("visibilitychange", wake);

    function tick(now) {
      if (!onScreen || document.hidden) { raf = 0; return; }
      var half = el.scrollWidth / 2; // width of one PHOTOS set (list is duplicated)
      if (half > 0) {
        if (!reduce && now - lastInteract > 1200) {
          pos += speed;
          // Seamless forward loop: once past one full set, jump back by exactly
          // that set — identical pixels, so no visible seam.
          if (pos >= half) pos -= half;
          el.scrollLeft = pos;
        } else {
          // While the visitor is scrolling, follow their position so auto-scroll
          // resumes smoothly from where they left off.
          pos = el.scrollLeft;
        }
      }
      raf = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      el.removeEventListener("wheel", poke);
      el.removeEventListener("touchstart", poke);
      el.removeEventListener("touchmove", poke);
      el.removeEventListener("pointerdown", poke);
    };
  }, []);

  useEffect(() => {
    if (active === null) return;
    function onKey(e) {
      if (e.key === "Escape") setActive(null);
      else if (e.key === "ArrowRight") setActive((i) => (i + 1) % PHOTOS.length);
      else if (e.key === "ArrowLeft") setActive((i) => (i - 1 + PHOTOS.length) % PHOTOS.length);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active]);

  return (
    <div>
      <div ref={scrollerRef} className="photo-marquee" aria-label="Photographies argentiques">
        <div className="photo-track">
          {loop.map((ph, i) => (
            <button
              key={i}
              type="button"
              className="photo-thumb"
              onClick={() => setActive(i % PHOTOS.length)}
              aria-label={"Agrandir la photo " + ((i % PHOTOS.length) + 1)}
            >
              <img src={ph.thumb} alt="" loading="lazy" decoding="async" draggable="false" />
            </button>
          ))}
        </div>
      </div>

      {active !== null
        ? createPortal(
            // Portal to <body>: transformed ancestors (view transitions, the
            // accordion) would otherwise become the containing block for the
            // fixed overlay and break full-viewport positioning.
            <div className="photo-lightbox" role="dialog" aria-modal="true" onClick={() => setActive(null)}>
              <div className="photo-lightbox-bar">
                <button type="button" className="photo-lightbox-btn" aria-label="Photo précédente" onClick={(e) => { e.stopPropagation(); setActive((i) => (i - 1 + PHOTOS.length) % PHOTOS.length); }}>
                  <ChevronLeft size={20} strokeWidth={1.5} />
                </button>
                <button type="button" className="photo-lightbox-btn" aria-label="Photo suivante" onClick={(e) => { e.stopPropagation(); setActive((i) => (i + 1) % PHOTOS.length); }}>
                  <ChevronRight size={20} strokeWidth={1.5} />
                </button>
                <button type="button" className="photo-lightbox-btn" aria-label="Fermer" onClick={() => setActive(null)}>
                  <X size={20} strokeWidth={1.5} />
                </button>
              </div>
              <img
                src={PHOTOS[active].full}
                alt=""
                decoding="async"
                className="photo-lightbox-img"
                onClick={(e) => e.stopPropagation()}
              />
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

function ProjectPage({ lang }) {
  var t = CONTENT[lang];
  var navigate = useNavigate();
  var params = useParams();
  var id = params.id;
  var list = t.projects || [];
  var index = list.findIndex(p => p.id === id);
  var project = index >= 0 ? list[index] : null;
  var skipEntranceRef = useRef(document.documentElement.classList.contains("lang-scramble"));
  // Read once per mount. Cleared in an effect rather than inline here: StrictMode
  // calls the render body twice for the same commit to catch impure renders, and
  // clearing this module flag inline would let the throwaway first call consume
  // it, leaving the render that actually gets committed with nothing to read.
  var slideDirRef = useRef(pendingSlideDirection);
  var zoomEnterRef = useRef(pendingZoomEnter);
  useEffect(function () { pendingSlideDirection = null; pendingZoomEnter = null; }, []);
  // Reset scroll to the top on every open and on prev/next (keyed by id),
  // synchronously before paint and before the view transition captures the
  // incoming snapshot, so the page never appears pre-scrolled from wherever the
  // home grid was. The scroller here is <body> (not documentElement/window), so
  // reset all three to cover whichever the browser actually scrolls.
  useLayoutEffect(function () {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [id]);

  if (!project) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <button onClick={() => navigate("/")} aria-label={t.labels.close} title={t.labels.close} className="btn-icon -ml-2 mb-6">
          <X size={18} strokeWidth={1.5} />
        </button>
        <p>Not found.</p>
      </div>
    );
  }

  var prev = list[(index - 1 + list.length) % list.length];
  var next = list[(index + 1) % list.length];

  return (
    <div key={id} data-project-page="" className="min-h-dvh w-full">
      {/* The whole page (controls included) takes part in the zoom entrance;
          on previous/next only the article slides, so the close and arrow
          buttons stay perfectly still. */}
      <div
        className={zoomEnterRef.current ? "pt-enter" : (slideDirRef.current || skipEntranceRef.current) ? "" : "page-content"}
        style={zoomEnterRef.current ? { "--pt-enter": ZOOM_TIMINGS[zoomEnterRef.current].enter + "ms" } : undefined}
      >
        <div className="mx-auto max-w-4xl px-4 pt-16">
          <div className="mb-12 flex items-center justify-between">
            <button onClick={() => closeProjectWithZoom(navigate, project)} aria-label={t.labels.close} title={t.labels.close} className="btn-icon -ml-2">
              <X size={18} strokeWidth={1.5} />
            </button>
            <div className="flex items-center gap-3">
              <Link
                to={"/projects/" + prev.id}
                onMouseEnter={() => preloadImage(prev.image)}
                onFocus={() => preloadImage(prev.image)}
                onTouchStart={() => preloadImage(prev.image)}
                onClick={(e) => { if (!isPlainClick(e)) return; e.preventDefault(); navigateSlide(navigate, "/projects/" + prev.id, "prev"); }}
                aria-label={t.labels.prevProject}
                className="btn-icon"
              >
                <ChevronLeft size={16} strokeWidth={1.5} />
              </Link>
              <Link
                to={"/projects/" + next.id}
                onMouseEnter={() => preloadImage(next.image)}
                onFocus={() => preloadImage(next.image)}
                onTouchStart={() => preloadImage(next.image)}
                onClick={(e) => { if (!isPlainClick(e)) return; e.preventDefault(); navigateSlide(navigate, "/projects/" + next.id, "next"); }}
                aria-label={t.labels.nextProject}
                className="btn-icon"
              >
                <ChevronRight size={16} strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          <div className={slideDirRef.current === "next" ? "slide-in-next" : slideDirRef.current === "prev" ? "slide-in-prev" : ""}>
          {/* Article header — headline + deck */}
          <header className="mx-auto max-w-[680px] pt-2">
            <h1 className="t-display">{project.title}</h1>
            {project.tagline ? (
              <p className="t-title mt-4 text-black/55 dark:text-white/55">{project.tagline}</p>
            ) : null}
          </header>

          {/* Lead image */}
          <figure className="mt-10 sm:mt-14">
            <img
              src={project.image}
              srcSet={leadSrcSet(project.image)}
              sizes={leadSrcSet(project.image) ? LEAD_SIZES : undefined}
              alt={project.title}
              loading="eager"
              decoding="sync"
              fetchpriority="high"
              className="lead-shadow aspect-[16/9] w-full object-cover ring-1 ring-black/[0.04] dark:ring-white/10"
            />
          </figure>

          {/* Article body — labelled paragraphs (Contexte / Démarche / Résultat…) */}
          <div className="mx-auto mt-12 max-w-[680px] space-y-6 pb-24 sm:mt-16 sm:pb-32">
            {(project.sections || []).map((s, i) => (
              <p key={i} className="t-body text-black/75 dark:text-white/75">
                <strong className="font-medium text-black dark:text-white">{s.label}. </strong>
                {s.text}
              </p>
            ))}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// React Router doesn't remount an element just because its :id param changed —
// navigating between two project pages re-renders the same ProjectPage instance,
// which would leave any useRef-frozen-at-mount value (like the slide direction)
// stuck on whatever it was the very first time this route ever matched. Reading
// the param here, one level up, and keying ProjectPage with it forces a real
// remount on every project-to-project navigation.
function ProjectPageRoute({ lang }) {
  var params = useParams();
  var projects = CONTENT[lang].projects || [];
  // The project's ambient colours stay behind its page (fainter than on hover)
  // and cross-fade when moving to the previous/next project.
  return (
    <>
      <AmbientBackdrop projects={projects} activeId={params.id} variant="page" />
      <ProjectPage key={params.id} lang={lang} />
    </>
  );
}

export default function App() {
  // While the tab is hidden, every decorative animation is paused (see
  // html.tab-hidden in index.css): no work for a page nobody is looking at.
  useEffect(function () {
    function sync() { document.documentElement.classList.toggle("tab-hidden", document.hidden); }
    sync();
    document.addEventListener("visibilitychange", sync);
    return function () { document.removeEventListener("visibilitychange", sync); };
  }, []);
  var [lang, setLang] = useState(getInitialLang());
  var [theme, setTheme] = useState(getDeviceTheme());
  var [open, setOpen] = useState(null);
  useEffect(() => { localStorage.setItem("lang", lang); }, [lang]);
  useEffect(() => { var r = document.documentElement; if (theme === "dark") r.classList.add("dark"); else r.classList.remove("dark"); }, [theme]);

  // Follow the device's color scheme live: if the OS flips light↔dark while the
  // site is open, the theme flips too — unless the user has manually toggled this
  // session (changeTheme sets manualThemeRef), in which case their choice stands.
  var manualThemeRef = useRef(false);
  useEffect(function () {
    if (!window.matchMedia) return;
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    function onChange(e) {
      if (manualThemeRef.current) return;
      setTheme(e.matches ? "dark" : "light");
    }
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else if (mq.addListener) mq.addListener(onChange);
    return function () {
      if (mq.removeEventListener) mq.removeEventListener("change", onChange);
      else if (mq.removeListener) mq.removeListener(onChange);
    };
  }, []);

  // Manual theme toggle → a simple, elegant site-wide colour cross-fade. Enable
  // the transition (theme-cross) just before flipping the theme so every element
  // eases between light/dark together, then drop it once the fade is done.
  var themeCrossTimerRef = useRef(0);
  function changeTheme(next) {
    manualThemeRef.current = true;
    if (!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      document.documentElement.classList.add("theme-cross");
      window.clearTimeout(themeCrossTimerRef.current);
      themeCrossTimerRef.current = window.setTimeout(function () {
        document.documentElement.classList.remove("theme-cross");
      }, 650);
    }
    setTheme(next);
  }
  useEffect(function () {
    return function () {
      window.clearTimeout(themeCrossTimerRef.current);
      document.documentElement.classList.remove("theme-cross");
    };
  }, []);

  // Split-flap text animation on language change. The lang-scramble class is set
  // in changeLang BEFORE the state update so the remounting page reads it and
  // skips its entrance fade; this effect then runs after the new-language DOM is
  // committed and churns every text into place. Compared against the previous
  // lang (not a "mounted" boolean) so StrictMode's double-invoked mount effect
  // can't trigger a scramble on initial load.
  var prevLangRef = useRef(lang);
  useEffect(function () {
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.classList.remove("lang-scramble");
      return;
    }
    var cancel = scrambleAllTexts(document.getElementById("root"), function () {
      document.documentElement.classList.remove("lang-scramble");
    });
    return function () {
      if (cancel) cancel();
      document.documentElement.classList.remove("lang-scramble");
    };
  }, [lang]);

  function changeLang(next) {
    document.documentElement.classList.add("lang-scramble");
    setLang(next);
  }

  var contentKey = lang + "-" + theme;

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home key={contentKey} lang={lang} setLang={changeLang} theme={theme} setTheme={changeTheme} open={open} setOpen={setOpen} />} />
        <Route path="/projects/:id" element={<ProjectPageRoute key={contentKey} lang={lang} />} />
        <Route path="*" element={<Home key={contentKey} lang={lang} setLang={changeLang} theme={theme} setTheme={changeTheme} open={open} setOpen={setOpen} />} />
      </Routes>
    </HashRouter>
  );
}

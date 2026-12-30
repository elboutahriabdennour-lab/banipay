// Tafir — api/stages-page.js : pages publiques /carriere (liste), /carriere/a/<annonce> et plan du site des offres.
// Elles sont construites ici pour que chaque annonce ait son propre lien, avec son titre dans l'aperçu WhatsApp / LinkedIn et dans Google.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://samojsvlfcrhdpspngsp.supabase.co';
const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhbW9qc3ZsZmNyaGRwc3BuZ3NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyODEwNTgsImV4cCI6MjA5Nzg1NzA1OH0.ulmUmEysD4BYZDFAtWADteuw6UUKwFCkD9ebLxoZS9w';
const SITE = 'https://tafir.fr';
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function json(o) { return JSON.stringify(o).replace(/</g, '\\u003c'); }
async function rpc(nom, args) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + nom, { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + SUPABASE_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  if (!r.ok) throw new Error('base ' + r.status);
  return r.json();
}
function dateFr(d) { return d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''; }
function niveau(a) { return a.niveau ? M.niveau(a.niveau) + (a.sens === 'offre' ? ' minimum' : '') : (a.sens === 'offre' ? 'Tous niveaux' : ''); }
function genre(a) { return (a.sens === 'offre' ? 'Offre' : 'Recherche') + (a.type === 'stage' ? ' de stage' : ' d\'emploi'); }

const RACCOURCIS = function (e) { return '<a href="/carriere/candidats"' + (e === 'demande' ? ' aria-current="page"' : '') + '>Candidats</a><a href="/carriere/entreprises"' + (e === 'offre' ? ' aria-current="page"' : '') + '>Entreprises</a><a href="/carriere/cv.html">Mon CV</a><a href="/carriere/compte.html" id="n-compte" class="n-compte" aria-label="Mon compte"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg><span>Mon compte</span></a>'; };
function page(o) {
  return '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(o.titre) + '</title>\n<meta name="description" content="' + esc(o.desc) + '">\n' +
    (o.noindex ? '<meta name="robots" content="noindex">\n' : '<link rel="canonical" href="' + esc(o.url) + '">\n') +
    '<meta name="theme-color" content="#0F1F1A">\n<meta property="og:type" content="website">\n<meta property="og:locale" content="fr_FR">\n<meta property="og:site_name" content="Tafir">\n<meta property="og:title" content="' + esc(o.titre) + '">\n<meta property="og:description" content="' + esc(o.desc) + '">\n<meta property="og:url" content="' + esc(o.url) + '">\n<meta property="og:image" content="' + esc(o.image || SITE + '/og-stages.jpg?v=4') + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="icon" href="/favicon-32.png">\n<link rel="stylesheet" href="/css/fonts.css?v=1">\n<link rel="stylesheet" href="/css/stages.css?v=16">\n' +
    (o.ld ? '<script type="application/ld+json">' + json(o.ld) + '</script>\n' : '') +
    '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>\n<script defer src="/_vercel/insights/script.js"></script>\n<script defer src="/js/passages.js?v=1"></script>\n</head>\n<body>\n' +
    '<nav class="deux-tafir" aria-label="Les deux parties de Tafir"><div><a href="/">Factures et comptabilité</a><a href="/carriere" aria-current="true">Stages et emplois</a></div></nav>\n<header class="haut"><a class="logo" href="/carriere">Tafir<i>Emploi</i></a><nav aria-label="Stages et emplois">' + RACCOURCIS(o.espace) + '</nav></header>\n<main>\n' + o.corps + '\n</main>\n' +
    '<footer class="pied"><nav aria-label="Pied de page"><a href="/carriere">Toutes les annonces</a><a href="/carriere/candidats">Espace candidats</a><a href="/carriere/entreprises">Espace entreprises</a><a href="/comptabilite/">Guides de comptabilité</a><a href="/modeles/">Modèles Excel</a><a href="/comptables.html">Espace comptable</a><a href="/carriere/cv.html">Créer un CV</a><a href="/">Factures et devis</a><a href="/carriere/conditions.html">Conditions d\'utilisation</a><a href="/legal.html#stages">Confidentialité</a><a href="https://www.linkedin.com/company/tafir/" target="_blank" rel="noopener">Suivre Tafir sur LinkedIn</a></nav><p>Tafir met en relation et ne recrute pas. Ne payez jamais pour obtenir un stage ou un emploi.</p></footer>\n<script src="/js/compte.js?v=5"></script>\n<script src="/js/metiers.js?v=4"></script>\n<script src="/js/stages.js?v=17"></script>\n</body>\n</html>';
}

// Lettrage public : une même lettre relie une offre et une recherche qui se répondent (métier, ville, niveau, type).
function norme(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
function repond(o, d) {
  const vo = norme(o.ville), vd = norme(d.ville);
  return o.type === d.type && o.metier === d.metier && (o.metier !== 'Autre métier' || norme((o.details || {}).poste || '') === norme((d.details || {}).poste || '')) && (!d.niveau || d.niveau >= o.niveau) && (vo === vd || M.zone(vo) === M.zone(vd) || vd === 'tout le maroc' || vo === 'tout le maroc' || vo === 'teletravail');
}
function lettrer(l) {
  const lettres = {}, pris = {}; let n = 0;
  l.filter(function (a) { return a.sens === 'offre'; }).forEach(function (o) {
    if (n >= 26) return;
    const d = l.find(function (x) { return x.sens === 'demande' && !pris[x.slug] && repond(o, x); });
    if (d) { pris[d.slug] = 1; lettres[o.slug] = lettres[d.slug] = String.fromCharCode(65 + n++); }
  });
  return lettres;
}
const M = require('../js/metiers.js'), METIERS = M.FAMILLES;
function poste(a) { return (a.details || {}).poste || a.metier; }
function cle(m) { return norme(m).replace(/[^a-z]+/g, '-'); }
function ico(n) { return '<svg class="i" aria-hidden="true"><use href="/carriere/icones.svg?v=2#' + n + '"/></svg>'; }
function tuile(m) { return '<span class="tuile m-' + cle(m) + '">' + ico(cle(m)) + '</span>'; }
function quand(d) {
  if (!d) return '';
  const j = Math.floor((Date.now() - new Date(d)) / 864e5);
  return j < 1 ? 'Aujourd\'hui' : j < 2 ? 'Hier' : 'Il y a ' + j + ' jours';
}
function det(a) { return a.details || {}; }
function faitsCourts(a) {
  const d = det(a);
  return [['lieu', a.ville], ['niveau', niveau(a)], ['duree', [a.duree, d.nature].filter(Boolean).join(', ')], ['argent', d.remuneration], ['mode', d.mode], ['experience', d.experience]].filter(function (x) { return x[1]; });
}
function puces(l, max) { const v = (l || []).slice(0, max || 99), r = (l || []).length - v.length; return v.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + (r > 0 ? '<span>et ' + r + ' de plus</span>' : ''); }
function ecriture(a, lettre, exemple) {
  const d = det(a), dedans = tuile(a.metier) + '<span class="corps"><span class="ligne1"><em class="ty ' + a.type + '">' + (a.type === 'stage' ? 'Stage' : 'Emploi') + '</em>' + (a.verifiee ? '<span class="verif">Entreprise vérifiée</span>' : '') + (a.publiee_le ? '<time>' + quand(a.publiee_le) + '</time>' : '') + '</span><b>' + esc(a.titre) + '</b><span class="qui">' + esc(a.nom) + ', ' + esc(poste(a).toLowerCase()) + '</span><span class="faits">' + faitsCourts(a).map(function (x) { return '<span>' + ico(x[0]) + esc(x[1]) + '</span>'; }).join('') + '</span>' + (d.competences ? '<span class="puces">' + puces(d.competences, 3) + '</span>' : '') + '</span>' + (lettre ? '<span class="ltr" title="Ces deux annonces se correspondent"><span aria-label="Correspondance ' + lettre + '">' + lettre + '</span></span>' : '');
  return exemple ? '<div class="ecr" data-l="' + lettre + '">' + dedans + '</div>'
    : '<a class="ecr" href="/carriere/a/' + esc(a.slug) + '" data-sens="' + a.sens + '" data-type="' + a.type + '" data-metier="' + esc(a.metier) + '" data-ville="' + esc(a.ville) + '" data-c="' + esc(d.contrat || a.duree) + '" data-niveau="' + (Number(a.niveau) || 0) + '" data-mode="' + esc(d.mode || '') + '" data-remu="' + (d.remuneration ? 1 : 0) + '" data-date="' + (Date.parse(a.publiee_le) || 0) + '" data-t="' + esc(norme(a.titre + ' ' + poste(a))) + '" data-q="' + esc(norme([a.titre, a.nom, a.metier, poste(a), a.ville, a.duree, d.nature || ''].concat(d.competences || []).join(' '))) + '"' + (lettre ? ' data-l="' + lettre + '"' : '') + '>' + dedans + '</a>';
}
const CLE = '<p class="cle"><span class="ltr" aria-hidden="true">A</span>Même lettre : l\'offre et la recherche se correspondent.</p>';
const EX_O = { sens: 'offre', type: 'stage', titre: 'Exemple : stagiaire en audit', nom: 'Un cabinet', ville: 'Casablanca', metier: 'Audit', niveau: 3, duree: '4 mois', details: { mode: 'Sur place', competences: ['Excel', 'Audit légal', 'Contrôle interne'] } };
const EX_D = { sens: 'demande', type: 'stage', titre: 'Exemple : étudiante en audit', nom: 'Une candidate', ville: 'Casablanca', metier: 'Audit', niveau: 5, duree: '4 mois', details: { competences: ['Excel', 'Audit légal', 'IFRS'] } };
const Q = {
  gratuit: ['Est-ce vraiment gratuit ?', 'Oui, pour les candidats comme pour les entreprises. Personne ne doit vous demander d\'argent pour un stage ou un emploi.'],
  compte: ['Faut-il créer un compte ?', 'Oui, pour publier, écrire, télécharger un CV ou recevoir des alertes. Il est gratuit et s\'ouvre avec Google, ou avec un e-mail vérifié et un mot de passe. Regarder les annonces ne demande rien.'],
  vues: ['Puis-je savoir qui consulte mon annonce ?', 'Vous voyez combien de personnes l\'ont consultée, dans « Mon compte ». Chaque personne compte une seule fois. Les noms ne sont pas affichés, et personne ne voit le vôtre quand vous regardez une annonce.'],
  email: ['Qui voit mon adresse e-mail ?', 'Elle n\'est jamais affichée sur le site. Quand vous écrivez à l\'auteur d\'une annonce, il reçoit votre adresse pour pouvoir vous répondre.'],
  match: ['Comment les correspondances sont-elles trouvées ?', 'Tafir compare le type de contrat, la ville, le niveau, le métier, les dates et les compétences en commun. Plus votre annonce est détaillée, meilleur est le classement.'],
  duree: ['Combien de temps mon annonce reste-t-elle en ligne ?', '45 jours. Vous pouvez la prolonger, la fermer ou la supprimer à tout moment depuis votre lien.'],
  cv: ['Où envoyer mon CV ?', 'Depuis l\'annonce : choisissez un de vos CV ou un PDF, il est joint à votre message. Vos CV restent sur votre appareil, sauf si vous choisissez de les enregistrer dans votre compte.'],
  nom: ['Mon nom complet est-il visible ?', 'Non, seul votre prénom apparaît sur votre annonce.'],
  badge: ['Que veut dire « Entreprise vérifiée » ?', 'Tafir a contrôlé l\'ICE et le nom de la structure. Ce badge ne garantit pas le poste lui-même : restez prudent et ne payez jamais.'],
  relue: ['Pourquoi mon offre est-elle relue ?', 'Pour écarter les fausses offres et protéger les candidats. Vous recevez un e-mail dès qu\'elle est en ligne.'],
  freelance: ['Je travaille en freelance, comment facturer ?', 'Publiez votre recherche avec le contrat « Freelance ou mission ». Quand la mission est trouvée, l\'autre partie de Tafir vous permet de faire vos devis et vos factures : cliquez sur « Factures et comptabilité » en haut de la page.'],
  lien: ['Mon offre sera-t-elle partagée ailleurs ?', 'Elle peut être partagée sur la page LinkedIn de Tafir. Vous pouvez aussi la partager vous-même avec son lien.']
};
function questions(l) { return '<section><h2>Questions fréquentes</h2>' + l.map(function (k) { return '<details><summary>' + esc(Q[k][0]) + '</summary><p>' + esc(Q[k][1]) + '</p></details>'; }).join('') + '</section>'; }
function etapes(l) { return '<h2>Comment ça marche</h2>\n<ol class="etapes">' + l.map(function (x) { return '<li><b>' + x[0] + '</b>' + x[1] + '</li>'; }).join('') + '</ol>'; }
const CONSEILS = '<section><h2>Préparer sa candidature</h2>\n<ul class="conseils">\n<li><a href="/carriere/cv.html">Créez un CV par métier</a> : audit, contrôle de gestion, comptabilité. Il se télécharge en PDF ou en Word.</li>\n<li>Révisez <a href="/comptabilite/plan-comptable-marocain-classes.html">les classes du plan comptable</a>, <a href="/comptabilite/etats-de-synthese-bilan-cpc-maroc.html">le bilan et le CPC</a>, et <a href="/comptabilite/rapprochement-bancaire-maroc.html">le rapprochement bancaire</a>.</li>\n<li>Refaites sur Excel <a href="/modeles/tableau-amortissement-excel-maroc.html">un tableau d\'amortissement</a> et <a href="/modeles/suivi-tva-mensuel-excel-maroc.html">un suivi de TVA</a>.</li>\n<li>Écrivez court : votre formation, vos dates, et pourquoi ce cabinet.</li>\n<li>Demandez la convention tôt à votre établissement, avec vos dates exactes.</li>\n</ul></section>';
const GARDE = '<aside class="garde"><h2>Restez prudent</h2><p>Ne payez jamais pour obtenir un stage ou un emploi. N\'envoyez ni pièce d\'identité ni coordonnées bancaires avant d\'avoir rencontré l\'employeur.</p></aside>';
const REDIGER = '<section><h2>Une offre qui attire les bons profils</h2>\n<ul class="conseils">\n<li>Un titre précis : le métier et la durée, par exemple « stagiaire en audit, 4 mois ».</li>\n<li>Des missions concrètes : ce que la personne fera dès la première semaine.</li>\n<li>La rémunération, même approximative. Son absence fait hésiter les candidats.</li>\n<li>Trois à cinq compétences utiles, pas une liste complète.</li>\n<li>La date de début, pour que les étudiants vérifient leur convention.</li>\n</ul></section>';
const SUITES = {
  demande: '<div class="large suite">' + etapes([['Vous vous connectez', 'Avec Google ou votre e-mail. C\'est gratuit.'], ['Vous publiez', 'Votre recherche, avec votre prénom seulement.'], ['Vous êtes prévenu', 'Un e-mail quand une nouvelle offre correspond.'], ['Vous écrivez', 'Directement au recruteur, depuis son annonce.']]) + '<div class="deux">' + questions(['gratuit', 'nom', 'email', 'badge', 'vues', 'cv', 'match', 'freelance', 'compte']) + '<div>' + CONSEILS + GARDE + '</div></div></div>',
  offre: '<div class="large suite">' + etapes([['Vous publiez', 'Votre offre, avec votre compte gratuit.'], ['Nous la relisons', 'Avant de la mettre en ligne.'], ['Vous voyez les profils', 'Ceux qui correspondent, avec ce qu\'ils ont en commun avec l\'offre.'], ['Vous échangez', 'Les candidats vous écrivent et vous répondez par e-mail.']]) + '<div class="deux">' + questions(['gratuit', 'relue', 'badge', 'email', 'vues', 'match', 'duree', 'lien', 'compte']) + '<div>' + REDIGER + '<aside class="garde"><h2>Et pour vos factures ?</h2><p>Tafir sert d\'abord à faire des devis et des factures au Maroc. <a href="/comptables.html">Voir l\'espace comptable</a></p></aside></div></div></div>',
  tout: '<div class="large suite">' + etapes([['Vous vous connectez', 'Avec Google ou votre e-mail. C\'est gratuit.'], ['Vous publiez', 'En quelques minutes. Les offres sont relues avant d\'être en ligne.'], ['Tafir rapproche', 'Métier, ville, niveau, dates et compétences. Vous êtes prévenu par e-mail.'], ['Vous vous écrivez', 'Votre adresse e-mail n\'est jamais affichée.']]) + '<div class="deux">' + questions(['gratuit', 'compte', 'email', 'match', 'duree']) + '<div>' + GARDE + '</div></div></div>'
};
const VILLES = ['Agadir', 'Béni Mellal', 'Casablanca', 'El Jadida', 'Fès', 'Kénitra', 'Marrakech', 'Meknès', 'Mohammedia', 'Nador', 'Oujda', 'Rabat', 'Safi', 'Salé', 'Settat', 'Tanger', 'Témara', 'Tétouan'];
// Alertes par e-mail (base de contacts, avec accord) et accès au compte.
function panneaux(entreprise) {
  const o = function (l) { return l.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); };
  return '<div class="large panneaux"><section class="panneau" id="alertes"><h2>' + (entreprise ? 'Recevez les nouveaux profils' : 'Recevez les nouvelles offres') + '</h2><p>' + (entreprise ? 'Un e-mail quand un candidat de votre métier et de votre ville publie sa recherche.' : 'Un e-mail quand une offre paraît dans votre métier et votre ville. Un par jour au plus.') + '</p>\n<form id="st-alertes" data-sens="' + (entreprise ? 'entreprise' : 'candidat') + '" novalidate><div class="st-deux"><div><label for="l-nom">' + (entreprise ? 'Cabinet ou entreprise' : 'Prénom') + '</label><input id="l-nom" maxlength="80" autocomplete="' + (entreprise ? 'organization' : 'given-name') + '"></div><div><label for="l-email">E-mail</label><input id="l-email" type="email" maxlength="160" autocomplete="email"></div><div><label for="l-metier">Métier</label><select id="l-metier"><option value="">Tous les métiers</option>' + o(METIERS) + '</select></div><div><label for="l-ville">Ville</label><select id="l-ville"><option value="">Toutes les villes</option>' + o(VILLES) + '</select></div>' + (entreprise ? '<div><label for="l-tel">Téléphone (facultatif)</label><input id="l-tel" type="tel" maxlength="30" autocomplete="tel"></div>' : '') + '</div><input class="st-piege" id="l-site" tabindex="-1" autocomplete="off" aria-hidden="true">\n<label class="st-case"><input type="checkbox" id="l-ok"><span>J\'accepte que Tafir garde ces informations et m\'envoie ces alertes par e-mail. Je peux arrêter à tout moment. <a href="/legal.html#stages">En savoir plus</a></span></label>\n<label class="st-case"><input type="checkbox" id="l-infos"><span>J\'accepte aussi que Tafir me contacte pour présenter ses nouveautés' + (entreprise ? ', par e-mail ou par téléphone' : '') + ' (facultatif).</span></label>\n<button class="b" type="submit">M\'inscrire aux alertes</button><p class="st-msg" id="l-etat" role="status"></p></form></section>\n' +
    '<section class="panneau deux-e" id="mon-espace"><h2>' + (entreprise ? 'Retrouver mes offres' : 'Retrouver ma recherche') + '</h2><p>Vos annonces, leurs correspondances et les messages reçus sont dans votre compte.</p><a class="b" href="/carriere/compte.html">Ouvrir mon compte</a></section></div>';
}

const VIDE = { offre: '<div class="vide"><p>Aucune offre pour l\'instant. Un cabinet qui publie maintenant est le premier que les candidats voient.</p><a class="b c" href="/carriere/publier.html?type=offre">Publier une offre</a></div>', demande: '<div class="vide"><p>Aucune recherche pour l\'instant. Publiez la vôtre : vous serez prévenu dès qu\'une offre correspond.</p><a class="b c" href="/carriere/publier.html?type=demande">Publier ma recherche</a></div>' };
const BIENTOT = '<p>Les annonces ne s\'affichent pas pour le moment. Revenez dans quelques minutes.</p>';
function rail(l) {
  return '<div class="rail" role="group" aria-label="Métier">' + METIERS.filter(function (m) { return l.some(function (a) { return a.metier === m; }); }).map(function (m) { const n = l.filter(function (a) { return a.metier === m; }).length; return [n, '<button type="button" data-m="' + esc(m) + '" aria-pressed="false"' + (n ? '' : ' disabled') + '>' + tuile(m) + '<span>' + m + '</span><small>' + n + '</small></button>']; }).sort(function (x, y) { return (y[0] > 0) - (x[0] > 0); }).map(function (x) { return x[1]; }).join('') + '</div>';
}
// Recherche « Quoi, Où », puis des filtres : le tri se fait dans la page, sans rechargement (js/stages.js).
function barre(l) {
  const villes = Array.from(new Set(l.map(function (a) { return a.ville; }))).sort(function (a, b) { return a.localeCompare(b, 'fr'); });
  const quoi = Array.from(new Set(l.map(poste).concat(METIERS.filter(function (m) { return m !== 'Autre métier'; }), l.reduce(function (r, a) { return r.concat(det(a).competences || []); }, [])))).slice(0, 80);
  return '<form class="barre" id="st-cherche" role="search"><label><span>Quoi</span><input id="f-q" type="search" list="f-idees" placeholder="Métier, mot-clé ou entreprise" autocomplete="off" enterkeyhint="search"></label><datalist id="f-idees">' + quoi.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist><label><span>Où</span><select id="f-ville"><option value="">Partout</option>' + villes.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + (M.voisines(v) ? ' et alentours' : '') + '</option>'; }).join('') + '</select></label><button class="b lime" type="submit">' + ico('chercher') + 'Chercher</button></form><p class="recentes" id="f-recentes" hidden></p>';
}
function outils(l) {
  const n = l.length, c = Array.from(new Set(l.map(function (a) { return (a.details || {}).contrat || a.duree; }).filter(Boolean))).sort(function (x, y) { const o = M.DUREES.concat(M.CONTRATS); return (o.indexOf(x) + 1 || 99) - (o.indexOf(y) + 1 || 99); });
  const menu = function (id, nom, o) { return '<select id="' + id + '" aria-label="' + nom + '"><option value="">' + nom + '</option>' + o.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>'; }).join('') + '</select>'; };
  return '<div class="outils"><div class="seg" role="group" aria-label="Stage ou emploi"><button type="button" data-t="" aria-pressed="true">Tout</button><button type="button" data-t="stage" aria-pressed="false">Stages</button><button type="button" data-t="emploi" aria-pressed="false">Emplois</button></div><button type="button" id="f-plus" class="f-plus" aria-expanded="false" aria-controls="f-filtres">Filtres</button><div class="filtres" id="f-filtres">' +
    (c.length > 1 ? menu('f-contrat', 'Durée ou contrat', c.map(function (x) { return [x, x]; })) : '') + menu('f-niveau', 'Niveau d\'études', M.NIVEAUX.filter(Boolean).map(function (x) { return [x, M.niveau(x)]; })) + menu('f-mode', 'Lieu de travail', [['Sur place', 'Sur place'], ['Hybride', 'Hybride'], ['À distance', 'À distance']]) + menu('f-date', 'Date de publication', [['1', 'Moins de 24 heures'], ['3', 'Moins de 3 jours'], ['7', 'Moins de 7 jours'], ['30', 'Moins de 30 jours']]) +
    '<label class="f-case"><input type="checkbox" id="f-remu"><span>Rémunération indiquée</span></label></div><p id="st-nb" role="status">' + n + (n > 1 ? ' annonces' : ' annonce') + '</p><select id="f-tri" aria-label="Trier"><option value="date">Les plus récentes</option><option value="pertinence">Les plus proches de ma recherche</option></select><button type="button" id="f-zero" hidden>Effacer les filtres</button></div>\n<p class="f-alerte" id="f-alerte" hidden></p>\n';
}

function pageListe(l, ferme) {
  const offres = l.filter(function (a) { return a.sens === 'offre'; }), dem = l.filter(function (a) { return a.sens === 'demande'; });
  const lt = lettrer(l), lignes = function (x) { return x.map(function (a) { return ecriture(a, lt[a.slug]); }).join('\n'); };
  let tableau;
  if (ferme) tableau = BIENTOT;
  else if (!l.length) tableau = '<div class="t"><section class="cote"><h2>Offres</h2>' + ecriture(EX_O, 'A', true) + VIDE.offre + '</section><section class="cote"><h2>Recherches</h2>' + ecriture(EX_D, 'A', true) + VIDE.demande + '</section></div>' + CLE;
  else tableau = barre(l) + outils(l) +
    '<div class="onglets"><button type="button" data-vue="offre" aria-pressed="' + (offres.length > 0) + '">Offres <span data-n="offre">' + offres.length + '</span></button><button type="button" data-vue="demande" aria-pressed="' + (!offres.length) + '">Recherches <span data-n="demande">' + dem.length + '</span></button></div>\n' +
    '<div class="t onglet" id="st-liste" data-vue="' + (offres.length ? 'offre' : 'demande') + '"><section class="cote"><h2>Offres <span data-n="offre">' + offres.length + '</span></h2>' + (lignes(offres) || VIDE.offre) + '</section><section class="cote"><h2>Recherches <span data-n="demande">' + dem.length + '</span></h2>' + (lignes(dem) || VIDE.demande) + '</section></div>' + (Object.keys(lt).length ? CLE : '');
  const nb = function (n, un, des) { return n ? '<em>' + n + ' ' + (n > 1 ? des : un) + ' en ligne</em>' : ''; };
  const portes = '<div class="portes"><a class="porte cand" href="/carriere/candidats">' + ico('niveau') + '<b>Je suis candidat</b><span>Voir les offres, publier ma recherche, être prévenu par e-mail.</span>' + nb(offres.length, 'offre', 'offres') + '</a><a class="porte entr" href="/carriere/entreprises">' + ico('mode') + '<b>Je suis une entreprise</b><span>Publier une offre, voir les profils, recevoir des candidatures.</span>' + nb(dem.length, 'profil', 'profils') + '</a><a class="porte pcv" href="/carriere/cv.html">' + ico('comptabilite') + '<b>Je crée mon CV</b><span>Un CV par métier, gratuit, en PDF ou en Word.</span></a></div>';
  const corps = '<div class="scene"><div class="large tete"><div><h1>Votre place dans les chiffres</h1><p>Stages et emplois en comptabilité, finance et audit au Maroc. Les entreprises d\'un côté, les candidats de l\'autre : Tafir relie ceux qui se correspondent.</p></div></div><img class="mos" src="/carriere/mosaique.svg?v=2" alt="" width="500" height="500"></div>\n' + portes + '\n' + (l.length ? '<div class="large metiers"><h2>Choisissez un métier</h2>' + rail(l) + '</div>\n' : '<div class="souffle"></div>') + '<div class="fond-t" id="annonces"><div class="large">' + tableau + '</div></div>\n' + SUITES.tout + '<section class="appel"><div class="large"><h2>Un bon CV ouvre la porte</h2><div class="duo"><a class="b lime" href="/carriere/cv.html">Créer mon CV</a><a class="b creux" href="/carriere/publier.html?type=offre">Publier une offre</a></div></div></section>';
  return page({ titre: 'Stages et emplois en comptabilité, finance et audit au Maroc', desc: 'Offres de stage et d\'emploi en comptabilité, finance, audit et contrôle de gestion au Maroc. Publiez gratuitement votre offre ou votre recherche.', url: SITE + '/carriere', corps: corps, ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Stages et emplois en comptabilité, finance et audit au Maroc', url: SITE + '/carriere', inLanguage: 'fr', isPartOf: { '@type': 'WebSite', name: 'Tafir', url: SITE } } });
}
// Espace candidats : les offres. Espace entreprises : les profils.
function pageEspace(toutes, moi, ferme) {
  const entreprise = moi === 'offre', autre = entreprise ? 'demande' : 'offre', l = toutes.filter(function (a) { return a.sens === autre; });
  const url = SITE + (entreprise ? '/carriere/entreprises' : '/carriere/candidats');
  const t = entreprise
    ? { h: 'Trouvez votre stagiaire ou votre comptable', p: 'Publiez votre offre gratuitement et voyez les profils qui correspondent : comptabilité, finance, audit et métiers liés.', b: 'Publier une offre', liste: 'Les profils disponibles', metiers: 'Quel profil cherchez-vous ?', vide: 'Aucun profil en ligne pour l\'instant. Publiez votre offre : vous recevrez un e-mail dès qu\'un candidat correspond.', titre: 'Recruter un stagiaire ou un comptable au Maroc', desc: 'Entreprises et cabinets : publiez gratuitement votre offre de stage ou d\'emploi en comptabilité, finance ou audit au Maroc, et voyez les profils disponibles.' }
    : { h: 'Trouvez votre stage ou votre emploi', p: 'Parcourez les offres en comptabilité, finance et audit au Maroc. Publiez votre recherche pour être prévenu quand une offre correspond.', b: 'Publier ma recherche', liste: 'Les offres en ligne', metiers: 'Dans quel métier ?', vide: 'Aucune offre en ligne pour l\'instant. Publiez votre recherche : vous recevrez un e-mail dès qu\'une offre correspond.', titre: 'Trouver un stage ou un emploi en comptabilité au Maroc', desc: 'Candidats : trouvez un stage ou un emploi en comptabilité, finance ou audit au Maroc. Publiez votre recherche gratuitement et soyez prévenu par e-mail.' };
  const lien = '/carriere/publier.html?type=' + moi;
  const liste = ferme ? BIENTOT : l.length ? barre(l) + outils(l) + '<div class="lot" id="st-liste">' + l.map(function (a) { return ecriture(a); }).join('\n') + '</div>'
    : '<div class="lot seule">' + ecriture(entreprise ? EX_D : EX_O, '', true) + '<div class="vide"><p>' + t.vide + '</p><a class="b" href="' + lien + '">' + t.b + '</a></div></div>';
  const corps = '<div class="scene ' + (entreprise ? 'entr' : 'cand') + '"><div class="large tete"><div><p class="nature">' + (entreprise ? 'Espace entreprises' : 'Espace candidats') + '</p><h1>' + t.h + '</h1><p>' + t.p + '</p><div class="duo"><a class="b lime" href="' + lien + '">' + t.b + '</a>' + (l.length ? '<a class="b creux" href="#annonces">' + (entreprise ? (l.length > 1 ? 'Voir les ' + l.length + ' profils' : 'Voir le profil en ligne') : (l.length > 1 ? 'Voir les ' + l.length + ' offres' : 'Voir l\'offre en ligne')) + '</a>' : entreprise ? '<a class="b creux" href="#alertes">Être prévenu des profils</a>' : '<a class="b creux" href="/carriere/cv.html">Créer mon CV</a>') + '</div></div></div><img class="mos" src="/carriere/' + (entreprise ? 'mosaique-entreprises' : 'mosaique') + '.svg?v=1" alt="" width="500" height="500"></div>\n' + (l.length ? '<div class="large metiers"><h2>' + t.metiers + '</h2>' + rail(l) + '</div>\n' : '') + '<div class="fond-t" id="annonces"><div class="large"><h2>' + t.liste + '</h2>' + liste + '<p class="croise">' + (entreprise ? '<a href="/carriere/candidats">Voir aussi les offres des autres entreprises</a>' : '<a href="/carriere/entreprises#annonces">Voir aussi les profils des autres candidats</a>') + '</p></div></div>\n' + panneaux(entreprise) + SUITES[moi] + '<section class="appel"><div class="large"><h2>' + (entreprise ? 'Votre offre, vue par les bons profils' : 'Laissez les offres venir à vous') + '</h2><a class="b lime" href="' + lien + '">' + t.b + '</a></div></section>';
  return page({ titre: t.titre, desc: t.desc, url: url, corps: corps, espace: moi, ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: t.titre, url: url, inLanguage: 'fr', isPartOf: { '@type': 'WebSite', name: 'Tafir', url: SITE } } });
}
// Un guide utile pour préparer l'entretien, selon le métier.
const PREPARER = M.GUIDES;

function pageAnnonce(a, toutes) {
  const url = SITE + '/carriere/a/' + a.slug, offre = a.sens === 'offre', d = det(a);
  const reste = Math.max(0, Math.ceil((new Date(a.expire_le) - Date.now()) / 864e5));
  const faits = [['lieu', 'Ville', a.ville], ['niveau', 'Niveau', niveau(a)], ['duree', a.type === 'stage' ? 'Durée' : 'Contrat', a.duree], ['comptabilite', 'Type de stage', d.nature], ['date', 'Début', dateFr(a.debut)], ['argent', offre ? 'Rémunération' : 'Rémunération souhaitée', d.remuneration], ['mode', 'Lieu de travail', d.mode], ['experience', 'Expérience', d.experience], ['places', 'Postes', d.places], ['langues', 'Langues', (d.langues || []).join(', ')]].filter(function (f) { return f[2]; });
  const bloc = function (t, x) { return x ? '<section><h2>' + t + '</h2><p class="texte">' + esc(x) + '</p></section>' : ''; };
  const proches = (toutes || []).filter(function (x) { return x.slug !== a.slug && x.sens === a.sens && (x.metier === a.metier || x.ville === a.ville); }).sort(function (x, y) { return (y.metier === a.metier) - (x.metier === a.metier); }).slice(0, 3);
  const guides = PREPARER[a.metier];
  const corps = '<div class="scene fine' + (offre ? '' : ' entr') + '"><div class="large"><a class="retour" href="' + (offre ? '/carriere/candidats">Toutes les offres' : '/carriere/entreprises">Tous les profils') + '</a>\n<div class="enseigne">' + tuile(a.metier) + '<div><p class="nature">' + genre(a) + ', ' + esc(poste(a).toLowerCase()) + '</p>\n<h1>' + esc(a.titre) + '</h1>\n<p class="chez"><b>' + esc(a.nom) + '</b>, publiée le ' + dateFr(a.publiee_le) + '</p>' + (a.verifiee ? '<p class="chez"><span class="verif">Entreprise vérifiée</span> Tafir a vérifié l\'ICE et le nom de cette structure.</p>' : '') + '</div></div><a class="b lime vers" href="#contact">' + (offre ? 'Répondre à cette offre' : 'Écrire à ' + esc(a.nom)) + '</a></div></div>\n' +
    '<div class="large"><div class="fiche"><article>\n<dl class="grille">' + faits.map(function (f) { return '<div>' + ico(f[0]) + '<dt>' + f[1] + '</dt><dd>' + esc(f[2]) + '</dd></div>'; }).join('') + '</dl>\n' +
    (d.competences ? '<section><h2>' + (offre ? 'Compétences utiles' : 'Compétences') + '</h2><p class="puces g">' + puces(d.competences) + '</p></section>' : '') +
    bloc('Formation', d.formation) + bloc(offre ? 'Les missions' : 'Présentation', a.description) + bloc('Le profil recherché', d.profil) + bloc('À propos de ' + esc(a.nom), d.apropos) +
    '\n<section><h2>Faites passer l\'annonce</h2><div class="st-partage" data-url="' + esc(url) + '" data-titre="' + esc(genre(a) + ' : ' + a.titre + ', ' + a.ville) + '"></div></section>\n<p class="signaler"><a href="mailto:contact@tafir.fr?subject=' + encodeURIComponent('Signaler une annonce : ' + a.slug) + '">Signaler cette annonce</a></p>\n</article>\n' +
    '<div class="colle"><section id="contact" class="boite">\n<h2>' + (offre ? 'Répondre à cette offre' : 'Écrire à ' + esc(a.nom)) + '</h2>\n<p class="st-aide">' + (reste > 1 ? 'Encore ' + reste + ' jours en ligne.' : 'Dernier jour en ligne.') + '</p>\n<form id="st-contact" data-slug="' + esc(a.slug) + '" novalidate>\n<label for="c-nom">Votre nom' + (offre ? '' : ' et votre entreprise') + '</label><input id="c-nom" maxlength="80" autocomplete="name">\n<label for="c-email">Votre e-mail</label><input id="c-email" type="email" maxlength="160" autocomplete="email">\n<label for="c-msg">Votre message</label><textarea id="c-msg" rows="6" maxlength="1200" placeholder="' + (offre ? 'Votre formation, vos dates, et pourquoi cette offre vous intéresse.' : 'Le poste, les dates et la suite que vous proposez.') + '"></textarea>\n' + (offre ? '<label for="c-cv">Votre CV</label><select id="c-cv"><option value="">Sans CV</option><option value="fichier">Choisir un PDF sur mon appareil…</option></select><input type="file" id="c-fichier" accept="application/pdf,.pdf" hidden aria-label="Votre CV en PDF">\n<p class="st-aide" id="c-cv-aide">Il est joint à votre message, en PDF. Pas encore prêt ? <a href="/carriere/cv.html">Créer mon CV</a></p>\n' : '') + '<input class="st-piege" id="c-site" tabindex="-1" autocomplete="off" aria-hidden="true">\n<label class="st-case"><input type="checkbox" id="c-ok"><span>J\'accepte que mon nom, mon e-mail, ce message' + (offre ? ' et le CV joint' : '') + ' soient transmis à l\'auteur de l\'annonce, et j\'accepte les <a href="/carriere/conditions.html">conditions d\'utilisation</a>.</span></label>\n<button class="b" type="submit">Envoyer mon message</button>\n<p class="st-msg" id="c-etat" role="status"></p>\n</form>\n</section>' +
    (offre && guides ? '<section class="prep"><h2>Préparer l\'entretien</h2><ul class="conseils">' + guides.map(function (g) { return '<li><a href="' + g[1] + '">' + esc(g[0]) + '</a></li>'; }).join('') + '</ul></section>' : '') + '</div></div></div>\n' +
    (proches.length ? '<div class="fond-t"><div class="large"><h2>' + (offre ? 'Offres proches' : 'Recherches proches') + '</h2><div class="proches">' + proches.map(function (x) { return ecriture(x); }).join('') + '</div></div></div>' : '');
  const ld = offre ? { '@context': 'https://schema.org', '@type': 'JobPosting', title: a.titre, description: [a.description, d.profil].filter(Boolean).join('\n\n'), datePosted: a.publiee_le.slice(0, 10), validThrough: a.expire_le, employmentType: a.type === 'stage' ? 'INTERN' : ({ CDD: 'TEMPORARY', 'Freelance ou mission': 'CONTRACTOR', 'Temps partiel': 'PART_TIME', 'Contrat ANAPEC (insertion)': 'OTHER' })[d.contrat] || 'FULL_TIME', directApply: true, hiringOrganization: { '@type': 'Organization', name: a.nom }, jobLocation: { '@type': 'Place', address: Object.assign({ '@type': 'PostalAddress', addressCountry: 'MA' }, /^(Tout le Maroc|Télétravail)$/.test(a.ville) ? {} : { addressLocality: a.ville }) } } : null;
  if (ld && d.competences) ld.skills = d.competences.join(', ');
  if (ld && d.places) ld.totalJobOpenings = d.places;
  if (ld && a.ville === 'Télétravail') { ld.jobLocationType = 'TELECOMMUTE'; ld.applicantLocationRequirements = { '@type': 'Country', name: 'Maroc' }; }
  return page({ titre: genre(a) + ' : ' + a.titre + ', ' + a.ville, desc: [a.nom, poste(a), niveau(a), a.duree].filter(Boolean).join(', ') + '. ' + a.description.replace(/\s+/g, ' ').slice(0, 110), url: url, corps: corps, ld: ld, espace: offre ? 'demande' : 'offre', noindex: !offre, image: SITE + '/carriere/image/' + a.slug + '.png' });
}

const ESPACES = { candidats: 'demande', entreprises: 'offre' };
module.exports = async function handler(req, res) {
  const q = req.query || {};
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  try {
    if (q.plan) {
      const l = (await rpc('stages_liste')).filter(function (a) { return a.sens === 'offre'; });
      res.setHeader('Content-Type', 'application/xml; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=3600');
      return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>' + SITE + '/carriere</loc></url>\n<url><loc>' + SITE + '/carriere/candidats</loc></url>\n<url><loc>' + SITE + '/carriere/entreprises</loc></url>\n<url><loc>' + SITE + '/carriere/cv.html</loc></url>\n<url><loc>' + SITE + '/carriere/conditions.html</loc></url>\n' + l.map(function (a) { return '<url><loc>' + SITE + '/carriere/a/' + esc(a.slug) + '</loc><lastmod>' + a.publiee_le.slice(0, 10) + '</lastmod></url>'; }).join('\n') + '\n</urlset>');
    }
    if (q.donnees) { // liste publique et corrections validées, pour l'atelier de CV et le formulaire
      const r = await Promise.all([rpc('stages_liste').catch(function () { return []; }), rpc('stage_mots_publics').catch(function () { return []; })]);
      res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).send(JSON.stringify({ annonces: r[0], mots: r[1] }));
    }
    if (q.slug) {
      const deux = await Promise.all([rpc('stages_detail', { p_slug: String(q.slug).slice(0, 120) }), rpc('stages_liste').catch(function () { return []; })]), a = deux[0];
      if (!a) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).send(page({ titre: 'Annonce terminée', desc: 'Cette annonce n\'est plus en ligne.', url: SITE + '/carriere', noindex: true, corps: '<div class="large ges simple"><h1>Cette annonce n\'est plus en ligne</h1><p class="etat">La place est peut-être prise.</p><a class="b" href="/carriere">Voir les autres annonces</a></div>' })); }
      res.setHeader('Cache-Control', 'public, s-maxage=60');
      return res.status(200).send(pageAnnonce(a, deux[1]));
    }
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    const toutes = await rpc('stages_liste');
    return res.status(200).send(ESPACES[q.espace] ? pageEspace(toutes, ESPACES[q.espace], false) : pageListe(toutes, false));
  } catch (e) {
    console.error('stages-page', e.message);
    res.setHeader('Cache-Control', 'no-store');
    if (q.plan) { res.setHeader('Content-Type', 'application/xml; charset=utf-8'); return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + SITE + '/carriere</loc></url></urlset>'); }
    return res.status(q.slug ? 503 : 200).send(ESPACES[q.espace] ? pageEspace([], ESPACES[q.espace], true) : pageListe([], true));
  }
};

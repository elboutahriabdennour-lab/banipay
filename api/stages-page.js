// Tafir — api/stages-page.js : pages publiques /stages (liste), /stages/a/<annonce> et plan du site des offres.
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
function niveau(a) { return a.niveau ? 'Bac+' + a.niveau + (a.sens === 'offre' ? ' minimum' : '') : (a.sens === 'offre' ? 'Tous niveaux' : ''); }
function genre(a) { return (a.sens === 'offre' ? 'Offre' : 'Recherche') + (a.type === 'stage' ? ' de stage' : ' d\'emploi'); }

const RACCOURCIS = '<a href="/stages">Les annonces</a><a href="/comptabilite/">Guides</a><a class="g" href="/stages/publier.html">Publier</a>';
function page(o) {
  return '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(o.titre) + '</title>\n<meta name="description" content="' + esc(o.desc) + '">\n' +
    (o.noindex ? '<meta name="robots" content="noindex">\n' : '<link rel="canonical" href="' + esc(o.url) + '">\n') +
    '<meta name="theme-color" content="#ffffff">\n<meta property="og:type" content="website">\n<meta property="og:locale" content="fr_FR">\n<meta property="og:site_name" content="Tafir">\n<meta property="og:title" content="' + esc(o.titre) + '">\n<meta property="og:description" content="' + esc(o.desc) + '">\n<meta property="og:url" content="' + esc(o.url) + '">\n<meta property="og:image" content="' + SITE + '/og-stages.jpg?v=2">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="icon" href="/favicon-32.png">\n<link rel="stylesheet" href="/css/fonts.css?v=1">\n<link rel="stylesheet" href="/css/stages.css?v=2">\n' +
    (o.ld ? '<script type="application/ld+json">' + json(o.ld) + '</script>\n' : '') +
    '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>\n<script defer src="/_vercel/insights/script.js"></script>\n</head>\n<body>\n' +
    '<header class="haut"><a class="logo" href="/">Ta<span>fir</span></a><nav aria-label="Stages et emplois">' + RACCOURCIS + '</nav></header>\n<main>\n' + o.corps + '\n</main>\n' +
    '<footer class="pied"><nav aria-label="Pied de page"><a href="/stages">Stages et emplois</a><a href="/comptabilite/">Guides de comptabilité</a><a href="/modeles/">Modèles Excel</a><a href="/comptables.html">Espace comptable</a><a href="/legal.html#stages">Confidentialité</a></nav><p>Tafir met en relation et ne recrute pas. Ne payez jamais pour obtenir un stage ou un emploi.</p></footer>\n<script src="/js/stages.js?v=2"></script>\n</body>\n</html>';
}

// Lettrage public : une même lettre relie une offre et une recherche qui se répondent (métier, ville, niveau, type).
function norme(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
function repond(o, d) {
  const vo = norme(o.ville), vd = norme(d.ville);
  return o.type === d.type && o.metier === d.metier && d.niveau >= o.niveau && (vo === vd || vd === 'tout le maroc' || vo === 'tout le maroc' || vo === 'teletravail');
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
function ecriture(a, lettre, exemple) {
  const faits = [a.type === 'stage' ? 'Stage' : 'Emploi', a.ville, a.metier, niveau(a), a.duree].filter(Boolean);
  const dedans = '<b>' + esc(a.titre) + '</b><span class="qui">' + esc(a.nom) + '</span><span class="faits">' + faits.map(esc).join(', ') + '</span>' + (lettre ? '<span class="ltr" title="Ces deux annonces se correspondent"><span aria-label="Correspondance ' + lettre + '">' + lettre + '</span></span>' : '');
  return exemple ? '<div class="ecr" data-l="' + lettre + '">' + dedans + '</div>'
    : '<a class="ecr" href="/stages/a/' + esc(a.slug) + '" data-sens="' + a.sens + '" data-type="' + a.type + '" data-metier="' + esc(a.metier) + '" data-ville="' + esc(a.ville) + '"' + (lettre ? ' data-l="' + lettre + '"' : '') + '>' + dedans + '</a>';
}
const CLE = '<p class="cle"><span class="ltr" aria-hidden="true">A</span>Même lettre : l\'offre et la recherche se correspondent.</p>';
const SUITE = '<div class="large suite">\n<h2>Comment ça marche</h2>\n<ol class="etapes">\n<li><b>Vous publiez</b>Deux minutes, sans créer de compte.</li>\n<li><b>Vous confirmez</b>Un clic dans l\'e-mail reçu. Les offres sont relues avant d\'être en ligne.</li>\n<li><b>Tafir rapproche</b>Même métier, même ville, bon niveau, bonnes dates. Vous êtes prévenu par e-mail.</li>\n<li><b>Vous vous écrivez</b>Votre adresse e-mail n\'est jamais affichée.</li>\n</ol>\n' +
  '<div class="deux"><section><h2>Bien préparer sa candidature</h2>\n<ul class="conseils">\n<li>Révisez <a href="/comptabilite/plan-comptable-marocain-classes.html">les classes du plan comptable</a>, <a href="/comptabilite/etats-de-synthese-bilan-cpc-maroc.html">le bilan et le CPC</a>, et <a href="/comptabilite/rapprochement-bancaire-maroc.html">le rapprochement bancaire</a>.</li>\n<li>Refaites sur Excel <a href="/modeles/tableau-amortissement-excel-maroc.html">un tableau d\'amortissement</a> et <a href="/modeles/suivi-tva-mensuel-excel-maroc.html">un suivi de TVA</a>.</li>\n<li>Écrivez court : votre formation, vos dates, et pourquoi ce cabinet.</li>\n<li>Demandez la convention tôt à votre établissement, avec vos dates exactes.</li>\n</ul></section>\n<aside class="garde"><h2>Restez prudent</h2><p>Ne payez jamais pour obtenir un stage ou un emploi. N\'envoyez ni pièce d\'identité ni coordonnées bancaires avant d\'avoir rencontré l\'employeur.</p></aside></div>\n</div>';

function pageListe(l, ferme) {
  const offres = l.filter(function (a) { return a.sens === 'offre'; }), dem = l.filter(function (a) { return a.sens === 'demande'; });
  const uniques = function (k) { return Array.from(new Set(l.map(function (a) { return a[k]; }))).sort(function (a, b) { return a.localeCompare(b, 'fr'); }); };
  const opt = function (t, v) { return '<option value="">' + t + '</option>' + v.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); };
  const lt = lettrer(l), lignes = function (x) { return x.map(function (a) { return ecriture(a, lt[a.slug]); }).join('\n'); };
  const vide = { offre: '<div class="vide"><p>Aucune offre pour l\'instant. Un cabinet qui publie maintenant est le premier que les candidats voient.</p><a href="/stages/publier.html?type=offre">Publier une offre</a></div>', demande: '<div class="vide"><p>Aucune recherche pour l\'instant. Publiez la vôtre : vous serez prévenu dès qu\'une offre correspond.</p><a href="/stages/publier.html?type=demande">Publier ma recherche</a></div>' };
  let tableau;
  if (ferme) tableau = '<p>Les annonces arrivent bientôt. Revenez dans quelques jours.</p>';
  else if (!l.length) tableau = '<div class="t"><section class="cote"><h2>Offres</h2>' + ecriture({ sens: 'offre', type: 'stage', titre: 'Exemple : stagiaire en audit', nom: 'Un cabinet', ville: 'Casablanca', metier: 'Audit', niveau: 3, duree: '4 mois' }, 'A', true) + vide.offre + '</section><section class="cote"><h2>Recherches</h2>' + ecriture({ sens: 'demande', type: 'stage', titre: 'Exemple : étudiante en audit cherche un stage', nom: 'Une candidate', ville: 'Casablanca', metier: 'Audit', niveau: 5, duree: '4 mois' }, 'A', true) + vide.demande + '</section></div>' + CLE;
  else tableau = '<div class="outils"><select id="f-type" aria-label="Stage ou emploi"><option value="">Stages et emplois</option><option value="stage">Stages</option><option value="emploi">Emplois</option></select><select id="f-metier" aria-label="Métier">' + opt('Tous les métiers', uniques('metier')) + '</select><select id="f-ville" aria-label="Ville">' + opt('Toutes les villes', uniques('ville')) + '</select><p id="st-nb" role="status">' + l.length + (l.length > 1 ? ' annonces' : ' annonce') + '</p></div>\n' +
    '<div class="onglets"><button type="button" data-vue="offre" aria-pressed="' + (offres.length > 0) + '">Offres</button><button type="button" data-vue="demande" aria-pressed="' + (!offres.length) + '">Recherches</button></div>\n' +
    '<div class="t onglet" id="st-liste" data-vue="' + (offres.length ? 'offre' : 'demande') + '"><section class="cote"><h2>Offres <span data-n="offre">' + offres.length + '</span></h2>' + (lignes(offres) || vide.offre) + '</section><section class="cote"><h2>Recherches <span data-n="demande">' + dem.length + '</span></h2>' + (lignes(dem) || vide.demande) + '</section></div>' + (Object.keys(lt).length ? CLE : '');
  const corps = '<div class="large tete"><h1>Stages et emplois en comptabilité, finance et audit au Maroc</h1><div><p>Les cabinets publient d\'un côté, les candidats de l\'autre. Tafir relie ceux qui se correspondent. C\'est gratuit.</p><div class="duo"><a class="b" href="/stages/publier.html?type=demande">Je cherche</a><a class="b c" href="/stages/publier.html?type=offre">Je recrute</a></div></div></div>\n<div class="fond-t"><div class="large">' + tableau + '</div></div>\n' + SUITE;
  return page({ titre: 'Stages et emplois en comptabilité, finance et audit au Maroc', desc: 'Offres de stage et d\'emploi en comptabilité, finance, audit et contrôle de gestion au Maroc. Publiez gratuitement votre offre ou votre recherche, sans compte.', url: SITE + '/stages', corps: corps, ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Stages et emplois en comptabilité, finance et audit au Maroc', url: SITE + '/stages', inLanguage: 'fr', isPartOf: { '@type': 'WebSite', name: 'Tafir', url: SITE } } });
}
function pageAnnonce(a) {
  const url = SITE + '/stages/a/' + a.slug, offre = a.sens === 'offre';
  const faits = [['Ville', a.ville], ['Métier', a.metier], ['Niveau', niveau(a)], ['Durée ou contrat', a.duree], ['Début', dateFr(a.debut)], ['En ligne jusqu\'au', dateFr(a.expire_le)]].filter(function (f) { return f[1]; });
  const corps = '<div class="large"><a class="retour" href="/stages">Toutes les annonces</a>\n<div class="fiche"><article>\n<p class="nature">' + genre(a) + '</p>\n<h1>' + esc(a.titre) + '</h1>\n<p class="chez"><b>' + esc(a.nom) + '</b>, publiée le ' + dateFr(a.publiee_le) + '</p>\n<dl class="reg">' + faits.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>\n<p class="texte">' + esc(a.description) + '</p>\n<h2>Faites passer l\'annonce</h2><div class="st-partage" data-url="' + esc(url) + '" data-titre="' + esc(genre(a) + ' : ' + a.titre + ', ' + a.ville) + '"></div>\n</article>\n' +
    '<section id="contact" class="boite colle">\n<h2>' + (offre ? 'Répondre à cette offre' : 'Écrire à ' + esc(a.nom)) + '</h2>\n<form id="st-contact" data-slug="' + esc(a.slug) + '" novalidate>\n<label for="c-nom">Votre nom' + (offre ? '' : ' et votre entreprise') + '</label><input id="c-nom" maxlength="80" autocomplete="name">\n<label for="c-email">Votre e-mail</label><input id="c-email" type="email" maxlength="160" autocomplete="email">\n<label for="c-msg">Votre message</label><textarea id="c-msg" rows="6" maxlength="1200" placeholder="' + (offre ? 'Votre formation, vos dates, et pourquoi cette offre vous intéresse.' : 'Le poste, les dates et la suite que vous proposez.') + '"></textarea>\n' + (offre ? '<p class="st-aide">Le CV s\'envoie ensuite, en répondant à l\'e-mail du recruteur.</p>\n' : '') + '<input class="st-piege" id="c-site" tabindex="-1" autocomplete="off" aria-hidden="true">\n<label class="st-case"><input type="checkbox" id="c-ok"><span>J\'accepte que mon nom, mon e-mail et ce message soient transmis à l\'auteur de l\'annonce. <a href="/legal.html#stages">En savoir plus</a></span></label>\n<button class="b" type="submit">Envoyer mon message</button>\n<p class="st-msg" id="c-etat" role="status"></p>\n</form>\n</section></div></div>';
  const ld = offre ? { '@context': 'https://schema.org', '@type': 'JobPosting', title: a.titre, description: a.description, datePosted: a.publiee_le.slice(0, 10), validThrough: a.expire_le, employmentType: a.type === 'stage' ? 'INTERN' : 'FULL_TIME', directApply: true, hiringOrganization: { '@type': 'Organization', name: a.nom }, jobLocation: { '@type': 'Place', address: Object.assign({ '@type': 'PostalAddress', addressCountry: 'MA' }, /^(Tout le Maroc|Télétravail)$/.test(a.ville) ? {} : { addressLocality: a.ville }) } } : null;
  if (ld && a.ville === 'Télétravail') { ld.jobLocationType = 'TELECOMMUTE'; ld.applicantLocationRequirements = { '@type': 'Country', name: 'Maroc' }; }
  return page({ titre: genre(a) + ' : ' + a.titre + ', ' + a.ville, desc: [a.nom, a.metier, niveau(a), a.duree].filter(Boolean).join(', ') + '. ' + a.description.replace(/\s+/g, ' ').slice(0, 110), url: url, corps: corps, ld: ld, noindex: !offre });
}

module.exports = async function handler(req, res) {
  const q = req.query || {};
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  try {
    if (q.plan) {
      const l = (await rpc('stages_liste')).filter(function (a) { return a.sens === 'offre'; });
      res.setHeader('Content-Type', 'application/xml; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=3600');
      return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>' + SITE + '/stages</loc></url>\n' + l.map(function (a) { return '<url><loc>' + SITE + '/stages/a/' + esc(a.slug) + '</loc><lastmod>' + a.publiee_le.slice(0, 10) + '</lastmod></url>'; }).join('\n') + '\n</urlset>');
    }
    if (q.slug) {
      const a = await rpc('stages_detail', { p_slug: String(q.slug).slice(0, 120) });
      if (!a) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).send(page({ titre: 'Annonce terminée', desc: 'Cette annonce n\'est plus en ligne.', url: SITE + '/stages', noindex: true, corps: '<div class="large ges"><h1>Cette annonce n\'est plus en ligne</h1><p class="etat">La place est peut-être prise.</p><a class="b" href="/stages">Voir les autres annonces</a></div>' })); }
      res.setHeader('Cache-Control', 'public, s-maxage=60');
      return res.status(200).send(pageAnnonce(a));
    }
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return res.status(200).send(pageListe(await rpc('stages_liste'), false));
  } catch (e) {
    console.error('stages-page', e.message);
    res.setHeader('Cache-Control', 'no-store');
    if (q.plan) { res.setHeader('Content-Type', 'application/xml; charset=utf-8'); return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + SITE + '/stages</loc></url></urlset>'); }
    return res.status(q.slug ? 503 : 200).send(pageListe([], true));
  }
};

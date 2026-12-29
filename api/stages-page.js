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

function page(o) {
  return '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(o.titre) + '</title>\n<meta name="description" content="' + esc(o.desc) + '">\n' +
    (o.noindex ? '<meta name="robots" content="noindex">\n' : '<link rel="canonical" href="' + esc(o.url) + '">\n') +
    '<meta property="og:type" content="website">\n<meta property="og:locale" content="fr_FR">\n<meta property="og:site_name" content="Tafir">\n<meta property="og:title" content="' + esc(o.titre) + '">\n<meta property="og:description" content="' + esc(o.desc) + '">\n<meta property="og:url" content="' + esc(o.url) + '">\n<meta property="og:image" content="' + SITE + '/og-stages.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="icon" href="/favicon-32.png">\n<link rel="stylesheet" href="/css/pages-publiques.css?v=1">\n<link rel="stylesheet" href="/css/stages.css?v=1">\n' +
    (o.ld ? '<script type="application/ld+json">' + json(o.ld) + '</script>\n' : '') +
    '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>\n<script defer src="/_vercel/insights/script.js"></script>\n</head>\n<body>\n' +
    '<header><div class="in"><a class="brand" href="/">Ta<span>fir</span></a><a class="cta" href="/stages/publier.html">Publier</a></div></header>\n<main>\n' + o.corps + '\n</main>\n' +
    '<footer>\n<p><a href="/stages">Stages et emplois</a><a href="/comptabilite/">Guides de comptabilité</a><a href="/modeles/">Modèles Excel</a><a href="/comptables.html">Espace comptable</a><a href="/legal.html#confidentialite">Confidentialité</a></p>\n<p>© 2026 Tafir. Tafir met en relation et ne recrute pas. Ne payez jamais pour obtenir un stage ou un emploi.</p>\n</footer>\n<script src="/js/stages.js?v=1"></script>\n</body>\n</html>';
}
function carte(a) {
  const faits = [a.ville, a.metier, niveau(a), a.duree].filter(Boolean);
  return '<a class="st-carte" href="/stages/a/' + esc(a.slug) + '" data-sens="' + a.sens + '" data-type="' + a.type + '" data-metier="' + esc(a.metier) + '" data-ville="' + esc(a.ville) + '"><span class="st-genre ' + a.sens + '">' + genre(a) + '</span><b>' + esc(a.titre) + '</b><span class="st-nom">' + esc(a.nom) + '</span><span class="st-faits">' + faits.map(esc).join(', ') + '</span></a>';
}
const CONSEILS = '<h2>Bien préparer sa candidature</h2>\n<ol>\n<li><strong>Révisez les bases :</strong> <a href="/comptabilite/plan-comptable-marocain-classes.html">les classes du plan comptable</a>, <a href="/comptabilite/etats-de-synthese-bilan-cpc-maroc.html">le bilan et le CPC</a>, <a href="/comptabilite/rapprochement-bancaire-maroc.html">le rapprochement bancaire</a>.</li>\n<li><strong>Entraînez-vous sur Excel :</strong> <a href="/modeles/tableau-amortissement-excel-maroc.html">un tableau d\'amortissement</a>, <a href="/modeles/suivi-tva-mensuel-excel-maroc.html">un suivi de TVA</a>.</li>\n<li><strong>Écrivez court :</strong> votre formation, vos dates, et pourquoi ce cabinet.</li>\n<li><strong>Demandez la convention tôt</strong> à votre établissement, avec vos dates exactes.</li>\n</ol>';

function pageListe(l, ferme) {
  const offres = l.filter(function (a) { return a.sens === 'offre'; }).length, villes = Array.from(new Set(l.map(function (a) { return a.ville; }))).sort(), metiers = Array.from(new Set(l.map(function (a) { return a.metier; }))).sort();
  const opt = function (t, v) { return '<option value="">' + t + '</option>' + v.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); };
  const corps = '<div class="st-tete"><h1>Stages et emplois en comptabilité, finance et audit au Maroc</h1>\n<p>Les cabinets publient leurs offres, les candidats leur recherche. Tafir rapproche les deux. C\'est gratuit.</p>\n<div class="st-boutons"><a class="b" href="/stages/publier.html?type=demande">Je cherche un stage ou un emploi</a><a class="b c" href="/stages/publier.html?type=offre">Je recrute</a></div></div>\n' +
    (ferme ? '<article><p>Les annonces arrivent bientôt. Revenez dans quelques jours.</p></article>' :
      l.length ? '<div class="st-filtres"><select id="f-sens" aria-label="Annonces"><option value="">Toutes les annonces</option><option value="offre">Offres</option><option value="demande">Recherches de candidats</option></select><select id="f-type" aria-label="Stage ou emploi"><option value="">Stage ou emploi</option><option value="stage">Stage</option><option value="emploi">Emploi</option></select><select id="f-metier" aria-label="Métier">' + opt('Tous les métiers', metiers) + '</select><select id="f-ville" aria-label="Ville">' + opt('Toutes les villes', villes) + '</select></div>\n<p class="st-nb" id="st-nb" role="status">' + l.length + (l.length > 1 ? ' annonces' : ' annonce') + '</p>\n<div class="st-liste" id="st-liste">' + l.map(carte).join('\n') + '</div>' :
      '<article><h2 style="margin-top:0">Soyez parmi les premiers</h2><p>La plateforme vient d\'ouvrir et aucune annonce n\'est encore en ligne. Publiez la vôtre : vous recevrez un e-mail dès qu\'une annonce correspond.</p></article>') +
    '\n<article>\n<h2 style="margin-top:0">Comment ça marche</h2>\n<ol>\n<li><strong>Vous publiez</strong> en deux minutes, sans créer de compte.</li>\n<li><strong>Vous confirmez</strong> par e-mail. Les offres sont relues avant d\'être mises en ligne.</li>\n<li><strong>Tafir vous montre les annonces qui correspondent :</strong> même métier, même ville, bon niveau, bonnes dates.</li>\n<li><strong>Vous prenez contact.</strong> Votre adresse e-mail n\'est jamais affichée.</li>\n</ol>\n' + CONSEILS + '\n<div class="note"><strong>Attention :</strong> ne payez jamais pour obtenir un stage ou un emploi, et n\'envoyez ni pièce d\'identité ni coordonnées bancaires avant d\'avoir rencontré l\'employeur.</div>\n</article>';
  return page({ titre: 'Stages et emplois en comptabilité, finance et audit au Maroc', desc: 'Offres de stage et d\'emploi en comptabilité, finance, audit et contrôle de gestion au Maroc. Publiez gratuitement votre offre ou votre recherche, sans compte.', url: SITE + '/stages', corps: corps, ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Stages et emplois en comptabilité, finance et audit au Maroc', url: SITE + '/stages', inLanguage: 'fr', isPartOf: { '@type': 'WebSite', name: 'Tafir', url: SITE } } });
}
function pageAnnonce(a) {
  const url = SITE + '/stages/a/' + a.slug, offre = a.sens === 'offre';
  const faits = [['Ville', a.ville], ['Métier', a.metier], ['Niveau', niveau(a)], ['Durée', a.duree], ['Début', dateFr(a.debut)], ['En ligne jusqu\'au', dateFr(a.expire_le)]].filter(function (f) { return f[1]; });
  const corps = '<p class="st-retour"><a href="/stages">Toutes les annonces</a></p>\n<article>\n<span class="st-genre ' + a.sens + '">' + genre(a) + '</span>\n<h1>' + esc(a.titre) + '</h1>\n<p class="maj">' + esc(a.nom) + ', publiée le ' + dateFr(a.publiee_le) + '</p>\n<dl class="st-dl">' + faits.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>\n<p class="st-desc">' + esc(a.description) + '</p>\n<div class="st-partage" data-url="' + esc(url) + '" data-titre="' + esc(genre(a) + ' : ' + a.titre + ', ' + a.ville) + '"></div>\n</article>\n' +
    '<article id="contact">\n<h2 style="margin-top:0">' + (offre ? 'Répondre à cette offre' : 'Contacter ' + esc(a.nom)) + '</h2>\n<form id="st-contact" data-slug="' + esc(a.slug) + '" novalidate>\n<label for="c-nom">Votre nom' + (offre ? '' : ' et votre entreprise') + '</label><input id="c-nom" maxlength="80" autocomplete="name">\n<label for="c-email">Votre e-mail</label><input id="c-email" type="email" maxlength="160" autocomplete="email">\n<label for="c-msg">Votre message</label><textarea id="c-msg" rows="6" maxlength="1200" placeholder="' + (offre ? 'Votre formation, vos dates, et pourquoi cette offre vous intéresse.' : 'Le poste, les dates et la suite que vous proposez.') + '"></textarea>\n<input class="st-piege" id="c-site" tabindex="-1" autocomplete="off" aria-hidden="true">\n<label class="st-case"><input type="checkbox" id="c-ok"><span>J\'accepte que mon nom, mon e-mail et ce message soient transmis à l\'auteur de l\'annonce. <a href="/legal.html#stages">En savoir plus</a></span></label>\n<button class="b" type="submit">Envoyer</button>\n<p class="st-msg" id="c-etat" role="status"></p>\n</form>\n' + (offre ? '<p class="maj">Le CV s\'envoie ensuite, en répondant à l\'e-mail du recruteur.</p>' : '') + '\n</article>';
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
      if (!a) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).send(page({ titre: 'Annonce terminée', desc: 'Cette annonce n\'est plus en ligne.', url: SITE + '/stages', noindex: true, corps: '<article><h1>Cette annonce n\'est plus en ligne</h1><p>La place est peut-être prise. <a href="/stages">Voir les autres annonces</a></p></article>' })); }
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

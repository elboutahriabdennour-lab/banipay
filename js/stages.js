// Tafir — stages.js : filtres, partage, contact, publication et espace de gestion des annonces.
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var T = window.TafirCompte;
  function etape(n) { try { window.va('pageview', { route: '/etape/' + n, path: '/etape/' + n }); } catch (e) {} }
  async function api(corps) {
    var r, d = {};
    var h = { 'Content-Type': 'application/json' }, s = T && await T.session().catch(function () { return null; }); if (s && ['entreprise', 'publier', 'inscrire', 'contacter', 'vue', 'compte', 'candidatures', 'candidature_cv', 'candidature_etat', 'profil_cv', 'profil_cv_lire', 'completer', 'cv_liste', 'cv_garder', 'cv_effacer'].indexOf(corps.action) >= 0) h.Authorization = 'Bearer ' + s.t;
    try { r = await fetch('/api/stages', { method: 'POST', headers: h, body: JSON.stringify(corps) }); d = await r.json(); } catch (e) { return { erreur: 'Connexion impossible. Vérifiez votre réseau puis réessayez.' }; }
    return r.ok ? d : { erreur: d.erreur || 'Un problème est survenu. Réessayez.' };
  }
  function dire(z, t, ko) { z.textContent = t; z.className = 'st-msg ' + (ko ? 'ko' : 'ok'); }
  function el(tag, txt, cl) { var x = document.createElement(tag); if (txt != null) x.textContent = txt; if (cl) x.className = cl; return x; }

  // Image de l'annonce (api/stages-image.js) : aperçu, puis partage ou téléchargement.
  function carteImage(slug, titre) {
    var z = el('div', null, 'carte-image'), im = el('img'), d = el('div', null, 'duo'), u = '/carriere/image/' + slug + '.png?v=2-' + String(titre || '').length; im.src = u; im.alt = 'Image de l\'annonce : ' + titre; im.loading = 'lazy'; im.width = 1200; im.height = 630;
    var b = el('button', 'Partager l\'image', 'b c'); b.type = 'button'; b.onclick = async function () { b.disabled = true; try { var f = new File([await (await fetch('/api/stages-image?slug=' + slug + '&f=carre')).blob()], 'tafir-' + slug + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: titre + '\n' + location.origin + '/carriere/a/' + slug }); else { var a = el('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); } } catch (e) {} b.disabled = false; };
    d.append(b); z.append(im, d); return z;
  }
  function partage(z) {
    var u = z.dataset.url, t = z.dataset.titre, a = el('a', 'WhatsApp'); a.href = 'https://wa.me/?text=' + encodeURIComponent(t + '\n' + u); a.target = '_blank'; a.rel = 'noopener';
    var l = el('a', 'LinkedIn'); l.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(u); l.target = '_blank'; l.rel = 'noopener';
    var c = el('button', 'Copier le lien'); c.type = 'button';
    c.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { c.textContent = 'Lien copié'; }, function () { window.prompt('Copiez ce lien :', u); }); };
    z.append(a, l, c);
  }
  document.querySelectorAll('.st-partage').forEach(partage);

  // Lettrage : survoler ou atteindre une annonce met en avant celle qui lui répond.
  document.querySelectorAll('.t .ecr[data-l]').forEach(function (e) {
    var montrer = function (oui) { document.querySelectorAll('.t .ecr[data-l="' + e.dataset.l + '"]').forEach(function (x) { x.classList.toggle('vis', oui); }); };
    ['mouseenter', 'focus'].forEach(function (n) { e.addEventListener(n, function () { montrer(true); }); });
    ['mouseleave', 'blur'].forEach(function (n) { e.addEventListener(n, function () { montrer(false); }); });
  });
  var M = window.TafirMetiers;
  // Corrections et mots ajoutés depuis l'administration.
  var donnees = function () { return donnees.p || (donnees.p = fetch('/api/stages-page?donnees=1').then(function (r) { return r.json(); }).catch(function () { return { annonces: [], mots: [] }; })); };
  function norme(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function ico(n) { var NS = 'http://www.w3.org/2000/svg', v = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); v.setAttribute('class', 'i'); v.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '/carriere/icones.svg?v=3#' + n); v.append(u); return v; }
  // Même présentation que dans la liste publique (api/stages-page.js, fonction ecriture).
  function ecrire(a, href, lettre) {
    var d = a.details || {}, o = a.sens === 'offre', c = el(href ? 'a' : 'div', null, 'ecr'), k = norme(a.metier).replace(/[^a-z]+/g, '-'); if (href) c.href = href;
    var t = el('span', null, 'tuile m-' + k); t.append(ico(k)); var co = el('span', null, 'corps'), l1 = el('span', null, 'ligne1'), f = el('span', null, 'faits');
    l1.append(el('em', a.type === 'stage' ? 'Stage' : 'Emploi', 'ty ' + a.type)); if (a.verifiee) l1.append(el('span', 'Entreprise vérifiée', 'verif'));
    [['lieu', a.ville], ['niveau', a.niveau ? M.niveau(a.niveau) + (o ? ' minimum' : '') : (o ? 'Tous niveaux' : '')], ['duree', [a.duree, d.nature].filter(Boolean).join(', ')], ['argent', d.remuneration], ['mode', d.mode], ['experience', d.experience]].forEach(function (x) { if (!x[1]) return; var s = el('span'); s.append(ico(x[0]), x[1]); f.append(s); });
    co.append(l1, el('b', a.titre), el('span', a.nom + ', ' + (d.poste || a.metier).toLowerCase(), 'qui'), f);
    if (d.competences && d.competences.length) { var p = el('span', null, 'puces'); d.competences.slice(0, 3).forEach(function (x) { p.append(el('span', x)); }); if (d.competences.length > 3) p.append(el('span', 'et ' + (d.competences.length - 3) + ' de plus')); co.append(p); }
    c.append(t, co); if (lettre) { var s = el('span', lettre, 'ltr'); s.setAttribute('aria-label', 'Correspondance'); c.append(s); } return c;
  }

  window.TafirEcrire = ecrire; // utilisé aussi par l'atelier de CV et « Mon espace »
  // Ce que deux annonces ont en commun, en mots.
  function commun(a, m) {
    var mc = (a.details || {}).competences || [], com = ((m.details || {}).competences || []).filter(function (x) { return mc.indexOf(x) >= 0; });
    return [m.metier === a.metier && 'même métier', (a.details || {}).contrat && (a.details || {}).contrat === (m.details || {}).contrat && 'même contrat', norme(m.ville) === norme(a.ville) ? 'même ville' : M.zone(m.ville) === M.zone(a.ville) && 'ville voisine', com.length && com.length + (com.length > 1 ? ' compétences communes' : ' compétence commune')].filter(Boolean).join(', ');
  }
  function proche(a, m, l) { var e = ecrire(m, '/carriere/a/' + m.slug + '#contact', l), r = commun(a, m); if (m.score) e.querySelector('.ligne1').append(el('span', m.score >= 10 ? 'Très proche' : m.score >= 7 ? 'Proche' : 'À regarder', 'degre' + (m.score >= 10 ? ' fort' : ''))); if (r) e.querySelector('.corps').append(el('span', 'En commun : ' + r, 'raison')); return e; }
  // « 5 personnes l'ont consultée, dont 2 cette semaine »
  function vues(v) {
    if (!v) return ''; if (!v.total) return 'Pas encore consultée.';
    var q = [v.entreprises && v.entreprises + (v.entreprises > 1 ? ' entreprises' : ' entreprise'), v.candidats && v.candidats + (v.candidats > 1 ? ' candidats' : ' candidat')].filter(Boolean).join(' et ');
    return v.total + (v.total > 1 ? ' personnes l\'ont consultée' : ' personne l\'a consultée') + (q ? ', dont ' + q : '') + (v.semaine === v.total ? '.' : '. ' + (v.semaine ? v.semaine + ' ces 7 derniers jours.' : 'Aucune ces 7 derniers jours.'));
  }
  window.TafirApi = api;
  window.TafirAnnonces = { proche: proche, vues: vues };

  if ($('st-liste') && !$('f-q')) document.querySelectorAll('.onglets button').forEach(function (b) { b.onclick = function () { $('st-liste').dataset.vue = b.dataset.vue; document.querySelectorAll('.onglets button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }; });
  if ($('st-liste') && $('f-q')) {
    var choix = { type: '', metier: '' }, param = new URLSearchParams(location.search), liste = $('st-liste');
    var presser = function (sel, cle, v) { document.querySelectorAll(sel).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset[cle] === v); }); };
    // Mots courants et abréviations du métier.
    var SENS = { compta: 'comptab', comptable: 'comptab', comptabilite: 'comptab', rh: 'ressources humaines', cdg: 'controle de gestion', daf: 'financier', stagiaire: 'stage', paye: 'paie', auditeur: 'audit', auditrice: 'audit', fiscaliste: 'fiscal', fiscalite: 'fiscal', juriste: 'juri', teletravail: 'distance' };
    var proches = function (a, b) { // une lettre de différence au plus
      if (Math.abs(a.length - b.length) > 1) return false; var i = 0, j = 0, f = 0;
      while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++f > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
      return f + (a.length - i) + (b.length - j) <= 1;
    };
    var trouve = function (texte, m) { var x = SENS[m] || m; return texte.indexOf(x) >= 0 || (m.length > 4 && texte.split(/[^a-z0-9]+/).some(function (t) { return t.length > 3 && proches(t, m); })); };
    var val = function (i) { var x = $(i); return x ? x.type === 'checkbox' ? (x.checked ? '1' : '') : x.value : ''; };
    var cartes = Array.from(liste.querySelectorAll('a.ecr'));
    // Grand écran : l'annonce choisie s'ouvre à droite, sans quitter la liste. Téléphone : le lien ouvre sa page.
    var volet = $('st-volet'), large = window.matchMedia('(min-width:1000px)'), pages = {}, courant = '';
    var ouvrir = function (c, voulu) {
      var u = c.getAttribute('href'); if (courant === u) return; courant = u; cartes.forEach(function (x) { if (x === c) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
      volet.hidden = false;
      (pages[u] = pages[u] || fetch(u).then(function (r) { if (!r.ok) throw 0; return r.text(); })).then(function (h) {
        if (courant !== u) return; var d = new DOMParser().parseFromString(h, 'text/html'), a = d.querySelector('.fiche article'), t = d.querySelector('h1'), q = d.querySelector('.chez'), offre = c.dataset.sens === 'offre'; if (!a || !t) throw 0;
        var tete = el('div', null, 'v-tete'), b = el('a', offre ? 'Postuler' : 'Écrire à cette personne', 'b'), p = el('a', 'Ouvrir la page', 'b c'); b.href = u + '#contact'; p.href = u;
        var duo = el('div', null, 'duo'); duo.append(b, p); tete.append(el('h2', t.textContent)); if (q) tete.append(document.importNode(q, true)); tete.append(duo);
        volet.replaceChildren(tete, document.importNode(a, true)); volet.scrollTop = 0; volet.querySelectorAll('.st-partage').forEach(partage);
        if (voulu) setTimeout(function () { if (courant === u && document.visibilityState === 'visible') api({ action: 'vue', slug: u.split('/').pop() }); }, 3000);
      }).catch(function () { delete pages[u]; if (courant === u) { courant = ''; volet.hidden = true; if (voulu) location.href = u; } });
    };
    var choisir = function () {
      if (!volet || !large.matches) { if (volet) volet.hidden = true; courant = ''; return; }
      var v = Array.from(liste.querySelectorAll('[data-cote=' + liste.dataset.vue + '] a.ecr')).filter(function (c) { return !c.hidden; });
      if (!v.length) { volet.hidden = true; courant = ''; return; } if (!v.some(function (c) { return c.getAttribute('href') === courant; })) ouvrir(v[0]);
    };
    cartes.forEach(function (c) { c.addEventListener('click', function (e) { if (!volet || !large.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); ouvrir(c, true); }); });
    large.addEventListener('change', choisir);
    var filtrer = function () {
      var n = { offre: 0, demande: 0 }, mots = norme(val('f-q')).replace(/['’-]/g, ' ').split(/\s+/).filter(function (m) { return m && !/^(de|du|des|en|a|au|et|la|le|les|un|une|pour|chez)$/.test(m); }), vi = val('f-ville'), zo = vi && M.zone(vi), co = val('f-contrat'), ni = Number(val('f-niveau')), mo = val('f-mode'), da = Number(val('f-date')), re = val('f-remu'), tri = val('f-tri');
      cartes.forEach(function (c) {
        var d = c.dataset, nv = Number(d.niveau), ok = (!choix.type || d.type === choix.type) && (!choix.metier || d.metier === choix.metier) && (!vi || M.zone(d.ville) === zo || /^(Tout le Maroc|Télétravail)$/.test(d.ville)) && (!co || d.c === co) && (!ni || !nv || (d.sens === 'offre' ? nv <= ni : nv >= ni)) && (!mo || d.mode === mo) && (!da || Date.now() - Number(d.date) < da * 864e5) && (!re || d.remu === '1') && mots.every(function (m) { return trouve(d.q, m); });
        c.hidden = !ok; if (ok) n[d.sens]++;
        c.note = mots.reduce(function (t, m) { return t + (trouve(d.t, m) ? 3 : 1); }, 0) + (vi && norme(d.ville) === norme(vi) ? 2 : 0);
      });
      cartes.slice().sort(function (x, y) { return (tri === 'pertinence' ? y.note - x.note : 0) || Number(y.dataset.date) - Number(x.dataset.date); }).forEach(function (c) { var p = c.parentNode, v = p.querySelector('.vide'); p.insertBefore(c, v); });
      ['offre', 'demande'].forEach(function (k) { document.querySelectorAll('[data-n=' + k + ']').forEach(function (x) { x.textContent = n[k]; }); });
      var t = n[liste.dataset.vue], mot = liste.dataset.vue === 'offre' ? 'offre' : 'profil', nf = [co, ni, mo, da, re].filter(Boolean).length, actif = !!(choix.type || choix.metier || vi || nf || mots.length);
      $('st-nb').textContent = t ? t + ' ' + mot + (t > 1 ? 's' : '') : actif ? (mot === 'offre' ? 'Aucune offre' : 'Aucun profil') + ' avec ces critères.' : '';
      $('f-zero').hidden = !actif; $('f-plus').textContent = 'Filtres' + (nf ? ' (' + nf + ')' : '');
      // Comme une alerte sur un site d'emploi : la recherche devient un e-mail automatique.
      var al = $('f-alerte'), ent = document.body.contains($('st-alertes')) ? $('st-alertes').dataset.sens === 'entreprise' : false; al.hidden = !actif;
      if (actif) { var la = el('a', 'Recevoir un e-mail pour les prochaines'); la.href = $('st-alertes') ? '#alertes' : (ent ? '/carriere/entreprises' : '/carriere/candidats') + '#alertes'; la.onclick = function () { if (!$('l-metier')) return; var fa = choix.metier || (val('f-q') ? M.famille(val('f-q')) : ''); $('l-metier').value = fa; if ($('l-metier').selectedIndex < 0) $('l-metier').value = ''; $('l-ville').value = vi; if ($('l-ville').selectedIndex < 0) $('l-ville').value = ''; }; al.replaceChildren(t ? 'Cette recherche vous intéresse ? ' : 'Rien pour l\'instant ? ', la); }
      choisir();
      // L'adresse de la page garde la recherche : elle peut être partagée ou mise en favori.
      var u = new URLSearchParams(); [['q', val('f-q').trim()], ['ville', vi], ['type', choix.type], ['metier', choix.metier], ['contrat', co], ['niveau', ni || ''], ['mode', mo], ['jours', da || ''], ['remuneration', re], ['tri', tri === 'pertinence' ? tri : '']].forEach(function (x) { if (x[1]) u.set(x[0], x[1]); });
      try { history.replaceState(null, '', location.pathname + (String(u) ? '?' + u : '') + location.hash); } catch (e) {}
    };
    // Recherches récentes, gardées sur l'appareil.
    var RC = 'tafir_recherches', recentes = function (ajout) {
      var l = []; try { l = JSON.parse(localStorage.getItem(RC) || '[]'); if (!Array.isArray(l)) l = []; } catch (e) {}
      if (ajout && (ajout.q || ajout.v)) { l = [ajout].concat(l.filter(function (x) { return x.q !== ajout.q || x.v !== ajout.v; })).slice(0, 4); try { localStorage.setItem(RC, JSON.stringify(l)); } catch (e) {} }
      var z = $('f-recentes'); z.replaceChildren(); z.hidden = !l.length; if (!l.length) return; z.append(el('span', 'Recherches récentes :'));
      l.forEach(function (x) { var b = el('button', [x.q, x.v].filter(Boolean).join(', ')); b.type = 'button'; b.onclick = function () { $('f-q').value = String(x.q || ''); $('f-ville').value = String(x.v || ''); if ($('f-ville').selectedIndex < 0) $('f-ville').value = ''; if (x.q) $('f-tri').value = 'pertinence'; filtrer(); }; z.append(b); });
    };
    var voir = function (v) { liste.dataset.vue = v; document.querySelectorAll('.onglets button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.vue === v); }); if ($('f-q')) filtrer(); };
    document.querySelectorAll('.outils .seg button').forEach(function (b) { b.onclick = function () { choix.type = b.dataset.t; presser('.outils .seg button', 't', choix.type); filtrer(); }; });
    document.querySelectorAll('.rail button').forEach(function (b) { b.onclick = function () { choix.metier = choix.metier === b.dataset.m ? '' : b.dataset.m; presser('.rail button', 'm', choix.metier || '-'); filtrer(); }; });
    document.querySelectorAll('.onglets button').forEach(function (b) { b.onclick = function () { voir(b.dataset.vue); }; });
    var CH = ['f-ville', 'f-contrat', 'f-niveau', 'f-mode', 'f-date', 'f-remu', 'f-tri'].filter(function (i) { return $(i); }); CH.forEach(function (i) { $(i).addEventListener('change', filtrer); }); $('f-q').addEventListener('input', filtrer);
    $('f-plus').onclick = function () { var o = $('f-filtres').classList.toggle('ouvert'); this.setAttribute('aria-expanded', o); };
    $('st-cherche').addEventListener('submit', function (e) { e.preventDefault(); if (val('f-q').trim()) $('f-tri').value = 'pertinence'; filtrer(); recentes({ q: val('f-q').trim().slice(0, 60), v: val('f-ville') }); $('f-q').blur(); $('annonces').scrollIntoView(); etape('stage-recherche'); });
    $('f-zero').onclick = function () { choix = { type: '', metier: '' }; $('f-q').value = ''; CH.forEach(function (i) { var x = $(i); if (x.type === 'checkbox') x.checked = false; else x.value = i === 'f-tri' ? 'date' : ''; }); presser('.outils .seg button', 't', ''); presser('.rail button', 'm', '-'); filtrer(); };
    [['q', 'f-q'], ['ville', 'f-ville'], ['contrat', 'f-contrat'], ['niveau', 'f-niveau'], ['mode', 'f-mode'], ['jours', 'f-date'], ['tri', 'f-tri']].forEach(function (x) { var v = param.get(x[0]), c = $(x[1]); if (!v || !c) return; c.value = v; if (c.selectedIndex === -1) c.value = x[1] === 'f-tri' ? 'date' : ''; }); if (param.get('remuneration')) $('f-remu').checked = true;
    if (/^(stage|emploi)$/.test(param.get('type') || '')) { choix.type = param.get('type'); presser('.outils .seg button', 't', choix.type); }
    var pm = param.get('metier'); if (pm && Array.from(document.querySelectorAll('.rail button')).some(function (b) { return b.dataset.m === pm; })) { choix.metier = pm; presser('.rail button', 'm', pm); }
    filtrer(); recentes();
  }

  // Publier, écrire et recevoir des alertes demandent un compte. Sans connexion, le formulaire laisse la place à l'encart de connexion.
  function reserver(f, titre, texte, retour, suite, pour, voulu) {
    if (!f) return; var fermer = function () { f.hidden = true; f.after(T.porte(titre, texte, retour, pour)); };
    if (!T.connecte()) return fermer();
    T.session().catch(function () { return null; }).then(function (s) { if (!s) return fermer(); suite(s); T.type().then(function (x) { if (T.refuse(x, voulu)) { f.hidden = true; f.after(T.autreCompte(x.type, retour)); } }); });
  }
  function adresse(id, s) { $(id).value = s.u.email; $(id).readOnly = true; }
  var ici0 = location.pathname + location.search;
  var surOffre = $('st-contact') && $('st-contact').dataset.sens === 'offre';
  reserver($('st-contact'), surOffre ? 'Créez votre compte candidat pour postuler' : 'Connectez-vous pour écrire à ce candidat', surOffre ? 'Il est gratuit. Vous revenez ensuite ici pour envoyer votre message et votre CV. Déjà un compte ? Utilisez le même bouton.' : 'Un compte recruteur gratuit suffit. Votre message part ensuite directement au candidat.', location.pathname + (surOffre ? '' : location.search) + '#contact', function (s) { if (!surOffre && new URLSearchParams(location.search).get('cv') === 'demande' && !$('c-msg').value) $('c-msg').value = 'Bonjour, votre profil m\'intéresse. Pouvez-vous m\'envoyer votre CV ?'; adresse('c-email', s); if (!$('c-nom').value) $('c-nom').value = T.nom(s.u); preparerCv(); }, surOffre ? 'candidat' : 'recruteur', surOffre ? 'candidat' : 'pro');
  reserver($('st-alertes'), 'Connectez-vous pour activer vos alertes', 'Un compte gratuit suffit.', location.pathname + '#alertes', function (s) { adresse('l-email', s); }, '', $('st-alertes') && $('st-alertes').dataset.sens === 'entreprise' ? 'pro' : 'candidat');

  // Candidature : un des CV de la personne (mis en PDF ici, sur son appareil) ou un PDF à elle.
  function script(u) { return new Promise(function (ok, ko) { var x = el('script'); x.src = u; x.onload = ok; x.onerror = ko; document.head.append(x); }); }
  var fichierCv = null;
  async function preparerCv() {
    var z = $('c-cv'); if (!z) return; z.addEventListener('change', function () { if (z.value === 'fichier') { z.value = ''; $('c-fichier').click(); } });
    $('c-fichier').onchange = function () { var x = this.files[0], a = $('c-cv-aide'); if (!x) return; if (x.size > 1.5e6 || !/\.pdf$/i.test(x.name)) { a.textContent = x.size > 1.5e6 ? 'Ce fichier est trop lourd (1,5 Mo au plus).' : 'Choisissez un fichier PDF.'; this.value = ''; return; } fichierCv = x; var o = z.querySelector('[value=perso]') || el('option'); o.value = 'perso'; o.textContent = x.name; z.insertBefore(o, z.lastElementChild); z.value = 'perso'; };
    try { await script('/js/cv-modeles.js?v=3'); await script('/js/cv.js?v=12'); await window.TafirCV.pret; window.TafirCV.liste().forEach(function (c, i) { var o = el('option', window.TafirCV.nom(c) + (c.titre && c.titre !== window.TafirCV.metier(c) ? ' : ' + c.titre : '')); o.value = 'cv' + i; z.insertBefore(o, z.lastElementChild); }); if (z.querySelector('[value=cv0]')) z.value = 'cv0'; } catch (e) {}
  }
  async function lirePdf(f) {
    var P = await import('/js/vendor/pdfjs/pdf.min.mjs'); P.GlobalWorkerOptions.workerSrc = '/js/vendor/pdfjs/pdf.worker.min.mjs';
    var d = await P.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise, t = ''; for (var i = 1; i <= Math.min(d.numPages, 4); i++) t += (await (await d.getPage(i)).getTextContent()).items.map(function (x) { return x.str + (x.hasEOL ? '\n' : ' '); }).join('') + '\n'; return t;
  }
  function ouvrirPdf(w, x) {
    var o = atob(x.contenu), q = new Uint8Array(o.length); for (var i = 0; i < o.length; i++) q[i] = o.charCodeAt(i); var url = URL.createObjectURL(new Blob([q], { type: 'application/pdf' })); if (w) w.location.href = url; else { var d = el('a'); d.href = url; d.download = x.nom; document.body.append(d); d.click(); d.remove(); } setTimeout(function () { URL.revokeObjectURL(url); }, 6e5);
  }
  // « Voir le CV » d'un profil : sur sa page, ou dans le volet de la liste.
  document.addEventListener('click', async function (e) {
    var b = e.target.closest && e.target.closest('[data-cv]'); if (!b) return; var z = b.parentNode, slug = b.dataset.cv;
    if (!T.connecte()) return z.replaceChildren(T.porte('Connectez-vous pour voir ce CV', 'Un compte gratuit suffit. Vous revenez ensuite ici.', '/carriere/a/' + slug + '#cv', 'recruteur'));
    var w = window.open('', '_blank'), m = z.querySelector('.st-msg'); b.disabled = true; dire(m, 'Ouverture du CV…'); var x = await api({ action: 'profil_cv_lire', slug: slug }); b.disabled = false;
    if (x.erreur) { if (w) w.close(); return dire(m, x.erreur, true); } dire(m, ''); ouvrirPdf(w, x); etape('stage-cv-vu');
  });
  // Le candidat joint son CV à son profil, le remplace ou le retire.
  async function cvProfil(z, jeton) {
    var r = await api({ action: 'profil_cv', jeton: jeton, choix: 'voir' }); if (r.erreur || r.indisponible) return z.append(el('p', r.erreur || 'Cette fonction sera disponible dans quelques minutes.', 'st-aide'));
    var corps = el('div', null, 'cv-j'), info = el('p', '', 'st-msg'); info.setAttribute('role', 'status'); z.append(corps, info);
    var montrer = function () {
      corps.replaceChildren(); if (!r.nom) return choisir();
      corps.append(el('p', 'Les recruteurs connectés peuvent ouvrir votre CV' + (r.lectures ? '. Déjà ouvert par ' + r.lectures + (r.lectures > 1 ? ' personnes.' : ' personne.') : '. Personne ne l\'a encore ouvert.')), el('p', r.nom + ', ajouté le ' + new Date(r.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), 'st-aide'));
      var d = el('div', null, 'duo'), c = el('button', 'Le remplacer', 'b c'), t = el('button', 'Le retirer', 'b r'); c.type = t.type = 'button'; c.onclick = function () { corps.replaceChildren(); choisir(); };
      t.onclick = async function () { t.disabled = true; var x = await api({ action: 'profil_cv', jeton: jeton, choix: 'retirer' }); if (x.erreur) { t.disabled = false; return dire(info, x.erreur, true); } r = x; dire(info, 'Votre CV n\'est plus visible.'); montrer(); }; d.append(c, t); corps.append(d);
    };
    var choisir = function () {
      var f = el('form'), l = el('label', 'Votre CV'), s = el('select'), i = el('input'), a = el('p', 'En PDF, 1,5 Mo au plus. ', 'st-aide'), k = el('label', null, 'st-case'), o = el('input'), b = el('button', 'Joindre à mon profil', 'b'), n = el('a', 'Créer mon CV'); f.noValidate = true;
      l.htmlFor = s.id = 'c-cv'; [['', 'Choisir…'], ['fichier', 'Un PDF sur mon appareil…']].forEach(function (x) { var q = el('option', x[1]); q.value = x[0]; s.append(q); });
      i.type = 'file'; i.id = 'c-fichier'; i.accept = 'application/pdf,.pdf'; i.hidden = true; i.setAttribute('aria-label', 'Votre CV en PDF'); a.id = 'c-cv-aide'; n.href = '/carriere/cv.html'; a.append(n);
      o.type = 'checkbox'; o.id = 'c-cv-ok'; k.append(o, el('span', 'J\'accepte que les personnes connectées à Tafir ouvrent ce CV, avec le nom, le téléphone et l\'adresse qui y sont écrits. Je peux le retirer à tout moment.')); b.type = 'submit'; f.append(l, s, i, a, k, b); corps.append(f); preparerCv();
      f.onsubmit = async function (e) {
        e.preventDefault(); if (!s.value) return dire(info, 'Choisissez un CV.', true); if (!o.checked) return dire(info, 'Cochez la case d\'accord pour montrer votre CV.', true); b.disabled = true; dire(info, 'Envoi en cours…');
        var cv; try { cv = await lireCv(true); } catch (e) { b.disabled = false; return dire(info, 'Le CV n\'a pas pu être préparé. Choisissez-en un autre.', true); }
        var x = await api({ action: 'profil_cv', jeton: jeton, choix: 'mettre', cv: cv, accord: true }); if (x.erreur) { b.disabled = false; return dire(info, x.erreur, true); } r = x; dire(info, 'Votre CV est joint à votre profil.'); montrer(); etape('stage-cv-joint');
      };
    };
    montrer();
  }
  async function lireCv(sansTexte) {
    var v = $('c-cv') ? $('c-cv').value : ''; if (!v) return null;
    var c = v === 'perso' ? null : window.TafirCV.liste()[Number(v.slice(2))], b = c ? await window.TafirCV.pdf(c) : fichierCv, d = await new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ko; r.readAsDataURL(b); });
    // Texte du CV, pour la comparaison avec l'offre. S'il est illisible (photo, scan), la candidature part quand même.
    var tx = ''; if (!sansTexte) try { if (c) tx = [c.titre, window.TafirCV.metier(c), c.ville, c.profil, c.langues].concat((c.exp || []).map(function (x) { return [x.poste, x.lieu, x.missions].join(' '); }), (c.form || []).map(function (x) { return [x.diplome, x.ecole].join(' '); }), (c.comp || []).map(function (x) { return x.n || x; })).join('\n'); else tx = await Promise.race([lirePdf(b), new Promise(function (ok) { setTimeout(function () { ok(''); }, 12000); })]); } catch (e) {}
    return { nom: c ? 'CV ' + c.prenom + ' ' + c.nom : b.name, contenu: String(d).split(',')[1], texte: tx.slice(0, 15000) };
  }
  var fc = $('st-contact');
  // Consultation : comptée une fois par personne, quand la page est vraiment regardée quelques secondes.
  if (fc) { var reg = 0, tv = setInterval(function () { if (document.visibilityState !== 'visible') return; if (++reg >= 3) { clearInterval(tv); api({ action: 'vue', slug: fc.dataset.slug }); } }, 1000); }
  if (fc) fc.addEventListener('submit', async function (e) {
    e.preventDefault();
    var b = fc.querySelector('button'), z = $('c-etat'); b.disabled = true; dire(z, 'Envoi en cours…');
    var cv = null; try { cv = await lireCv(); } catch (e) { b.disabled = false; return dire(z, 'Le CV n\'a pas pu être préparé. Choisissez-en un autre, ou « Sans CV ».', true); }
    var r = await api({ action: 'contacter', cv: cv, slug: fc.dataset.slug, nom: $('c-nom').value, email: $('c-email').value, message: $('c-msg').value, accord: $('c-ok').checked, equipe: surOffre && /équipe Tafir/.test($('c-ok').parentNode.textContent), site: $('c-site').value });
    if (r.erreur) { b.disabled = false; return dire(z, r.erreur, true); }
    dire(z, (surOffre ? (cv ? 'Candidature envoyée, avec votre CV.' : 'Candidature envoyée, sans CV.') : 'Message envoyé.') + ' La réponse arrivera dans votre boîte e-mail.'); $('c-msg').value = ''; etape('stage-contact');
    // Le candidat vient de postuler : c'est le bon moment pour publier aussi sa demande.
    if (surOffre && !$('c-suite')) { var su = el('div', null, 'a-completer'), lp = el('a', 'Publier ma demande', 'b'); su.id = 'c-suite'; lp.href = '/carriere/publier.html?type=demande'; su.append(el('p', 'Publiez aussi votre demande de stage ou d\'emploi : d\'autres recruteurs pourront vous écrire. C\'est gratuit.'), lp); z.after(su); }
  });

  function ici() {} // le menu dit déjà où l'on est
  var fl = $('st-alertes');
  if (fl) fl.addEventListener('submit', async function (e) {
    e.preventDefault(); var b = fl.querySelector('button'), z = $('l-etat'); b.disabled = true; dire(z, 'Envoi en cours…');
    var r = await api({ action: 'inscrire', sens: fl.dataset.sens, nom: $('l-nom').value, email: $('l-email').value, metier: $('l-metier').value, ville: $('l-ville').value, tel: $('l-tel') ? $('l-tel').value : '', accord: $('l-ok').checked, infos: $('l-infos').checked, site: $('l-site').value });
    b.disabled = false; if (r.erreur) return dire(z, r.erreur, true);
    dire(z, 'Vos alertes sont actives. Vous les retrouvez dans « Mon espace ».'); etape('stage-alerte-active');
  });

  var ab = $('st-abonne');
  if (ab) {
    var ja = location.hash.slice(1), montrer = async function (choix) {
      var r = /^[0-9a-f]{64}$/.test(ja) ? await api({ action: 'inscription', jeton: ja, choix: choix }) : { erreur: 'Ouvrez le lien reçu par e-mail en entier.' };
      var z = el('div', null, 'large ges simple'); ab.replaceChildren(z);
      if (r.erreur || r.efface) { z.append(el('h1', r.efface ? 'C\'est effacé' : 'Lien non valable'), el('p', r.efface ? 'Vos informations sont supprimées et vous ne recevrez plus d\'alerte.' : r.erreur, 'etat')); return; }
      z.append(el('h1', r.neuf ? 'Vos alertes sont actives' : 'Vos alertes'), el('p', (r.sens === 'entreprise' ? 'Nouveaux profils : ' : 'Nouvelles offres : ') + (r.metier || 'tous les métiers') + ', ' + (r.ville || 'toutes les villes') + '. Un e-mail par jour au plus.', 'etat'), el('p', r.infos ? 'Vous acceptez aussi d\'être contacté pour les nouveautés de Tafir.' : 'Vous ne recevez pas les nouveautés de Tafir.'));
      var d = el('div', null, 'duo'), bt = function (t, c, cl) { var b = el('button', t, 'b ' + cl); b.type = 'button'; b.onclick = function () { b.disabled = true; montrer(c); }; d.append(b); };
      var v = el('a', r.sens === 'entreprise' ? 'Voir les profils' : 'Voir les offres', 'b'); v.href = r.sens === 'entreprise' ? '/carriere/entreprises' : '/carriere/candidats'; d.append(v);
      bt(r.infos ? 'Ne plus recevoir les nouveautés' : 'Recevoir aussi les nouveautés', r.infos ? 'infos_non' : 'infos_oui', 'c'); bt('Tout arrêter et effacer', 'effacer', 'r'); z.append(d);
      if (r.neuf) etape('stage-alerte-active');
    };
    montrer('voir');
  }

  var fp = $('st-publier');
  if (fp) {
    var sens = function () { return fp.querySelector('input[name=sens]:checked').value; };
    var adapter = function () {
      var o = sens() === 'offre'; if ($('p-coller')) $('p-coller').hidden = !o;
      $('h-espace').textContent = o ? 'Publier une offre' : 'Publier mon profil'; $('h-titre').textContent = o ? 'Publiez votre offre' : 'Publiez votre recherche';
      $('h-sous').textContent = o ? 'Gratuit. Trois champs suffisent, le reste est facultatif.' : 'Gratuit. Trois champs suffisent. Seul votre prénom sera visible.';
      $('h-scene').classList.toggle('entr', o); $('m-suite').textContent = o ? 'Voir les profils disponibles' : 'Voir les offres en ligne'; $('m-suite').href = o ? '/carriere/entreprises' : '/carriere/candidats'; ici(sens());
      $('l-titre').textContent = o ? 'Titre de l\'offre' : 'Ce que vous cherchez';
      $('p-titre').placeholder = o ? 'Exemple : stagiaire en audit, 4 mois' : 'Exemple : étudiante en audit cherche un stage PFE';
      $('l-nom').textContent = o ? 'Nom du cabinet ou de l\'entreprise' : 'Votre prénom';
      $('l-niveau').textContent = o ? 'Niveau minimum demandé' : 'Votre niveau';
      $('l-desc').textContent = o ? 'Les missions' : 'Présentez-vous';
      $('p-desc').placeholder = o ? 'Ce que la personne fera au quotidien, avec qui, sur quels dossiers.' : 'Ce que vous savez faire, vos expériences, ce que vous voulez apprendre.';
      $('l-comp').textContent = o ? 'Compétences utiles' : 'Vos compétences';
      var em = fp.querySelector('input[name=type]:checked').value === 'emploi';
      if ($('p-contrat')) { var ct = $('p-contrat').value; $('z-duree').hidden = !em || M.TEMPORAIRES.indexOf(ct) < 0; $('aide-anapec').hidden = !em || !/ANAPEC/.test(ct); }
      $('l-remu').textContent = o ? 'Rémunération' : 'Rémunération souhaitée'; $('p-remu').placeholder = em ? 'Exemple : 6 000 DH net par mois' : 'Exemple : 2 500 DH par mois';
      fp.querySelectorAll('[data-pour]').forEach(function (x) { x.hidden = x.dataset.pour === 'emploi' ? !em : x.dataset.pour === 'stage' ? em : x.dataset.pour !== sens(); });
      $('aide-nom').textContent = o ? 'Il sera visible sur l\'annonce.' : 'Seul votre prénom sera visible. N\'écrivez pas votre nom de famille.';
      $('p-ok-txt').textContent = o ? 'Je suis autorisé à publier cette offre, et j\'accepte qu\'elle soit visible sur Tafir et partagée sur sa page LinkedIn.' : 'J\'ai 18 ans ou plus, et j\'accepte que mon prénom et cette annonce soient visibles sur Tafir.';
    };
    var t = new URLSearchParams(location.search).get('type');
    if (t === 'offre') fp.querySelector('input[value=offre]').checked = true;
    if (new URLSearchParams(location.search).get('pour') === 'emploi') fp.querySelector('input[name=type][value=emploi]').checked = true;
    if (t === 'offre' || t === 'demande') $('p-qui').hidden = true; // déjà répondu en choisissant l'espace
    // Compétences libres : la personne ajoute les siennes, elles rejoignent les autres cases.
    var ajouterComp = function (t) {
      t = t.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40); if (t.length < 2) return; t = t.charAt(0).toUpperCase() + t.slice(1);
      var x = Array.from(fp.querySelectorAll('input[name=comp]')).find(function (y) { return norme(y.value) === norme(t); });
      if (!x) { var l = el('label'); x = el('input'); x.type = 'checkbox'; x.name = 'comp'; x.value = t; x.dataset.libre = '1'; l.append(x, t); fp.querySelector('.coches>div').append(l); }
      if (fp.querySelectorAll('input[name=comp]:checked').length < 8) x.checked = true;
    };
    $('p-plus').onclick = function () { $('p-autre').value.split(',').forEach(ajouterComp); $('p-autre').value = ''; $('p-autre').focus(); apercu(); garder(); };
    $('p-autre').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('p-plus').click(); } });
    var emplir = function (z, l) { $(z).replaceChildren.apply($(z), l.map(function (t) { var o = el('option'); o.value = t; return o; })); };
    var postes = []; M.FAMILLES.forEach(function (k) { postes = postes.concat(M.POSTES[k]); }); emplir('metiers', postes); emplir('competences', M.COMPETENCES);
    donnees().then(function (d) { var de = function (g) { return d.mots.filter(function (m) { return m.g === g; }).map(function (m) { return m.t; }); }; emplir('metiers', Array.from(new Set(postes.concat(de('metier'))))); emplir('competences', Array.from(new Set(M.COMPETENCES.concat(de('competence'))))); });
    // Brouillon : gardé 3 jours sur l'appareil, pour ne rien perdre pendant la connexion ou si la page se recharge.
    var CLE = 'tafir_annonce_' + (t || 'libre'), champs = function () { return Array.from(fp.querySelectorAll('input,select,textarea')).filter(function (x) { return x.id !== 'p-site' && x.id !== 'p-infos' && x.id !== 'p-ok' && x.id !== 'p-autre' && x.id !== 'p-email' && !x.dataset.libre; }); };
    var nomChamp = function (x) { return x.id || x.name + ':' + x.value; };
    var garder = function (pret) { try { var v = {}; champs().forEach(function (x) { if (/radio|checkbox/.test(x.type)) { if (x.checked) v[nomChamp(x)] = 1; } else if (x.value) v[nomChamp(x)] = x.value; }); localStorage.setItem(CLE, JSON.stringify({ quand: Date.now(), v: v, pret: pret === true, plus: Array.from(fp.querySelectorAll('input[data-libre]:checked')).map(function (x) { return x.value; }) })); } catch (e) {} };
    var oublier = function () { try { localStorage.removeItem(CLE); } catch (e) {} };
    var repris = null; try { var bt = JSON.parse(localStorage.getItem(CLE) || 'null'); if (bt && bt.v && Date.now() - bt.quand < 3 * 864e5 && !new URLSearchParams(location.search).get('cv')) { repris = bt; champs().forEach(function (x) { var k = nomChamp(x); if (/radio|checkbox/.test(x.type)) { if (x.type === 'checkbox' || bt.v[k]) x.checked = !!bt.v[k]; } else if (k in bt.v) x.value = bt.v[k]; }); (bt.plus || []).forEach(ajouterComp); if ($('p-titre').value || $('p-desc').value) $('p-brouillon').hidden = false; } else if (bt && !bt.v) oublier(); } catch (e) {}
    // Remplit le formulaire : texte collé (js/coller.js) ou annonce copiée depuis « Mon espace ».
    var remplir = function (o) {
      var d = o.details || {}, poser = function (i, v) { if (v || v === 0) { var x = $(i); x.value = v; if (x.selectedIndex === -1) x.value = ''; } };
      if (o.type) fp.querySelector('input[name=type][value=' + (o.type === 'emploi' ? 'emploi' : 'stage') + ']').checked = true;
      poser('p-titre', o.titre); poser('p-nom', o.nom); poser('p-metier', o.metier); poser('p-ville', o.ville); poser('p-niveau', String(o.niveau || 0)); poser('p-desc', o.description); poser('p-contrat', d.contrat); poser('p-nature', d.nature);
      if (o.type === 'stage') poser('p-duree-s', o.duree); else poser('p-duree', String(o.duree || '').replace(/^[^,]*, |^(CDI|CDD|Contrat .*|Freelance.*|Temps partiel)$/, ''));
      poser('p-profil', d.profil); poser('p-apropos', d.apropos); poser('p-remu', d.remuneration); poser('p-mode', d.mode); poser('p-exp', d.experience); poser('p-places', d.places); poser('p-formation', d.formation);
      fp.querySelectorAll('input[name=comp]').forEach(function (x) { x.checked = false; }); (d.competences || []).forEach(ajouterComp); fp.querySelectorAll('input[name=langue]').forEach(function (x) { x.checked = (d.langues || []).indexOf(x.value) >= 0; });
      adapter(); apercu(); garder();
    };
    setTimeout(function () { try { var co = JSON.parse(sessionStorage.getItem('tafir_copie') || 'null'); sessionStorage.removeItem('tafir_copie'); if (co) remplir(co); } catch (e) {} }, 0);
    if ($('p-coller')) {
      $('p-lire').onclick = function () {
        var x = $('p-texte').value, z = $('p-lu'); if (x.trim().length < 40) return dire(z, 'Collez le texte complet de l\'offre.', true);
        var o = window.TafirColler(x); if (!o.nom && $('p-nom').value) o.nom = $('p-nom').value; remplir(o);
        var m = [[o.titre, 'le titre'], [o.nom || $('p-nom').value, 'le nom de votre structure'], [o.metier, 'le métier'], [o.ville, 'la ville'], [o.type === 'stage' ? o.duree : o.details.contrat, o.type === 'stage' ? 'la durée' : 'le contrat']].filter(function (q) { return !q[0]; }).map(function (q) { return q[1]; });
        dire(z, 'C\'est rempli.' + (m.length ? ' Il reste à indiquer : ' + m.join(', ') + '.' : '') + ' Relisez avant de publier.'); fp.scrollIntoView(); etape('offre-collee');
      };
    }
    // Compétences repérées dans le texte écrit à la main, tant que la personne n'en a choisi aucune.
    var touche = false; fp.addEventListener('change', function (e) { if (e.target.name === 'comp') touche = true; });
    $('p-desc').addEventListener('blur', function () { if (touche || !window.TafirColler || fp.querySelector('input[name=comp]:checked')) return; window.TafirColler($('p-desc').value).details.competences.forEach(ajouterComp); apercu(); garder(); });
    // Le nom et la ville de la dernière offre reviennent tout seuls.
    try { var de = JSON.parse(localStorage.getItem('tafir_structure') || 'null'); if (de && t === 'offre') ['nom', 'ville'].forEach(function (k) { if (de[k] && !$('p-' + k).value) $('p-' + k).value = String(de[k]).slice(0, 80); }); } catch (e) {}
    // Arrivée depuis l'application Tafir : informations déjà connues, utilisées une seule fois.
    try { var ap = JSON.parse(localStorage.getItem('tafir_vers_emploi') || 'null'); localStorage.removeItem('tafir_vers_emploi'); if (ap && t === 'offre' && Date.now() - ap.quand < 18e5) ['nom', 'ville', 'email'].forEach(function (k) { if (ap[k] && !$('p-' + k).value) $('p-' + k).value = String(ap[k]).slice(0, k === 'email' ? 160 : k === 'nom' ? 80 : 50); }); } catch (e) {}
    $('p-vider').onclick = function () { oublier(); location.reload(); };
    // On remplit d'abord ; le compte est demandé au moment de publier.
    var moiS = null, connecter = function (s) {
      moiS = s; $('p-go').textContent = s ? 'Publier mon annonce' : 'Continuer'; if (!s) return;
      $('p-compte').hidden = false; $('p-compte').replaceChildren(el('p', 'Vous publiez avec votre compte ' + s.u.email + '.')); $('p-email').value = s.u.email;
      if (!$('p-nom').value && sens() === 'demande') $('p-nom').value = T.nom(s.u).split(' ')[0]; apercu();
      if (repris && repris.pret) { $('p-ok').checked = true; $('p-brouillon').hidden = true; dire($('p-etat'), 'Vous êtes connecté. Il ne reste qu\'à publier.'); $('p-go').scrollIntoView({ block: 'center' }); }
    };
    // Départ rapide : un métier, une ville, puis le compte. L'annonce se termine ensuite, déjà à moitié remplie.
    var formulaire = function (oui) { $('p-rapide').hidden = oui; fp.hidden = !oui; $('st-apercu').hidden = !oui; fp.closest('.pub').classList.toggle('en-rapide', !oui); adapter(); if (!oui) $('p-coller').hidden = true; };
    var rapide = function () {
      var z = $('p-rapide'), o = sens() === 'offre', em = fp.querySelector('input[name=type]:checked').value === 'emploi', me = $('p-metier').value, vi = $('p-ville').value, ok = false;
      var seg = function (nom, l, v, f) { var g = el('div', null, 'seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', nom); l.forEach(function (x) { var b = el('button', x[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(x[0] === v)); b.onclick = function () { f(x[0]); }; g.append(b); }); return g; };
      var mettre = function () {
        o = sens() === 'offre'; $('h-titre').textContent = o ? 'Trouvez votre stagiaire ou votre collaborateur' : 'Trouvez votre stage ou votre emploi'; $('h-sous').textContent = 'Comptabilité, informatique, commerce, technique : tous les métiers, au Maroc. Gratuit.'; z.replaceChildren();
        if (!$('p-qui').hidden) z.append(seg('Vous êtes', [['demande', 'Je cherche'], ['offre', 'Je recrute']], sens(), function (v) { fp.querySelector('input[value=' + v + ']').checked = true; adapter(); $('p-coller').hidden = true; mettre(); }));
        z.append(el('h2', o ? 'Qui cherchez-vous ?' : 'Que cherchez-vous ?'), seg('Stage ou emploi', [['stage', o ? 'Un stagiaire' : 'Un stage'], ['emploi', o ? 'Un salarié' : 'Un emploi']], em ? 'emploi' : 'stage', function (v) { em = v === 'emploi'; fp.querySelector('input[name=type][value=' + v + ']').checked = true; mettre(); }));
        var ch = el('div', null, 'choix-m'), i = el('input'), li = el('label', 'Métier'), v = el('input'), lv = el('label', 'Ville'), et = el('p', '', 'st-msg'); et.setAttribute('role', 'status');
        i.id = li.htmlFor = 'r-metier'; i.setAttribute('list', 'metiers'); i.maxLength = 60; i.autocomplete = 'off'; i.placeholder = 'Un autre ? Écrivez-le : génie civil…'; i.value = me; v.id = lv.htmlFor = 'r-ville'; v.setAttribute('list', 'villes'); v.maxLength = 50; v.autocomplete = 'off'; v.placeholder = 'Exemple : Casablanca'; v.value = vi;
        var marquer = function () { ch.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(norme(b.textContent) === norme(me))); }); };
        ['Comptabilité', 'Audit', 'Finance', 'Informatique et data', 'Commercial et vente', 'Ressources humaines'].forEach(function (m) { var b = el('button', m); b.type = 'button'; b.onclick = function () { me = i.value = m; marquer(); et.textContent = ''; if (!vi) v.focus(); }; ch.append(b); }); marquer();
        i.oninput = function () { me = i.value; marquer(); }; v.oninput = function () { vi = v.value; };
        var c = el('label', null, 'st-case'), cb = el('input'); cb.type = 'checkbox'; cb.id = 'r-ok'; cb.checked = ok; cb.onchange = function () { ok = cb.checked; }; c.append(cb, el('span', 'Prévenez-moi par e-mail quand ' + (o ? 'un profil' : 'une offre') + ' correspond. Tafir garde pour cela mon nom, mon e-mail, ce métier et cette ville. Un e-mail par jour au plus, et je peux arrêter quand je veux.'));
        var partir = function (e) {
          if (me.trim().length < 2 || vi.trim().length < 2) { e.preventDefault(); e.stopImmediatePropagation(); (me.trim().length < 2 ? i : v).focus(); return dire(et, me.trim().length < 2 ? 'Choisissez un métier.' : 'Indiquez une ville.', true); }
          var m = me.trim(); $('p-metier').value = m; $('p-ville').value = vi.trim(); if (!$('p-titre').value) $('p-titre').value = titreAuto(m, o, em);
          if (em) { if (!$('p-contrat').value) $('p-contrat').value = 'Contrat à convenir'; } else if (!$('p-duree-s').value) $('p-duree-s').value = 'Durée à convenir';
          garder(); try { var b = JSON.parse(localStorage.getItem(CLE)); b.rapide = { alerte: ok, sens: sens(), metier: M.famille(m), ville: vi.trim() }; localStorage.setItem(CLE, JSON.stringify(b)); } catch (x) {} etape('inscription-rapide');
        };
        var p = T.porte('Créez votre compte en un clic', 'Vous finissez votre ' + (o ? 'offre' : 'recherche') + ' juste après, déjà à moitié remplie.', ici0); p.querySelectorAll('button,a').forEach(function (b) { b.addEventListener('click', partir, true); });
        var autres = el('p', null, 'autres'), lien = function (t, f) { var b = el('button', t, 'texte-b'); b.type = 'button'; b.onclick = f; autres.append(b); };
        if (o) lien('J\'ai déjà le texte de mon offre', function () { formulaire(true); $('p-coller').open = true; $('p-texte').focus(); }); lien('Remplir toute l\'annonce', function () { if (me) $('p-metier').value = me; if (vi) $('p-ville').value = vi; formulaire(true); apercu(); $('p-titre').focus(); });
        z.append(li, ch, i, lv, v, c, et, p, autres);
      };
      formulaire(false); mettre();
    };
    var finir = async function (s) { // retour du départ rapide, compte ouvert
      var q = repris.rapide, ent = q.sens === 'offre', p = $('p-compte'), txt = 'Votre compte est ouvert.'; $('p-brouillon').hidden = true;
      if (q.alerte) { var r = await api({ action: 'inscrire', sens: ent ? 'entreprise' : 'candidat', nom: (T.nom(s.u) || s.u.email.split('@')[0]).slice(0, 80), metier: q.metier, ville: q.ville, accord: true, infos: false }); txt += r.erreur ? ' Les alertes n\'ont pas pu être activées : réessayez depuis « Mon espace ».' : ' Vos alertes sont actives.'; if (!r.erreur) etape('stage-alerte-active'); }
      try { var b = JSON.parse(localStorage.getItem(CLE)); delete b.rapide; localStorage.setItem(CLE, JSON.stringify(b)); } catch (x) {}
      p.replaceChildren(el('p', txt + (ent ? ' Il ne reste que le nom de votre structure pour publier. Le reste est facultatif.' : ' Vérifiez votre prénom, puis publiez. Le reste est facultatif.'))); p.hidden = false; repris.rapide = null;
    };
    // Le type du compte décide : un candidat publie son profil, une entreprise ou un comptable publie une offre.
    if (T.connecte()) T.type().then(function (x) {
      if (x.libre || !x.type) return; var bon = x.type === 'candidat' ? 'demande' : 'offre';
      if (!t && sens() !== bon) { fp.querySelector('input[value=' + bon + ']').checked = true; adapter(); apercu(); } $('p-qui').hidden = true;
      if (sens() !== bon) { fp.hidden = true; $('p-compte').hidden = true; $('st-apercu').hidden = true; $('p-coller') && ($('p-coller').hidden = true); fp.after(T.autreCompte(x.type, ici0)); }
    });
    T.session().catch(function () { return null; }).then(function (s) { connecter(s); if (s && repris && repris.rapide) return finir(s); if (!s && $('p-rapide') && !(repris && ($('p-desc').value || repris.pret)) && !new URLSearchParams(location.search).get('cv') && !$('p-titre').value.trim() || !s && repris && repris.rapide) rapide(); });
    // Phrases à cliquer pour décrire l'offre ou se présenter.
    var idees = function () {
      var z = $('p-idees'), o = sens() === 'offre', f = M.famille($('p-metier').value || ''), cle = o + f; if (!z || z.dataset.cle === cle) return; z.dataset.cle = cle; z.replaceChildren();
      // Les compétences proposées suivent le métier ; celles déjà cochées restent.
      var zc = fp.querySelector('.coches>div'), pris = []; zc.querySelectorAll('input[name=comp]').forEach(function (x) { if (x.checked) pris.push(norme(x.value)); else x.closest('label').remove(); });
      M.competencesDe(f).forEach(function (c) { if (pris.indexOf(norme(c)) >= 0) return; var l = el('label'), x = el('input'); x.type = 'checkbox'; x.name = 'comp'; x.value = c; x.dataset.libre = '1'; x.disabled = pris.length >= 8; l.append(x, c); zc.append(l); });
      (o ? M.MISSIONS[f] || M.MISSIONS['Autre métier'] : ['Je cherche à mettre en pratique ma formation.', 'Je suis disponible tout de suite.', 'Je suis à l\'aise avec Excel.', 'J\'ai déjà fait un stage dans ce métier.', 'Je peux me déplacer dans la région.']).forEach(function (t) { var b = el('button', t); b.type = 'button'; b.onclick = function () { var d = $('p-desc'); d.value = (d.value.trim() ? d.value.trim() + (o ? '\n' : ' ') : '') + t + (o ? '.' : ''); b.remove(); d.dispatchEvent(new Event('input', { bubbles: true })); }; z.append(b); });
    };
    fp.addEventListener('change', idees); setTimeout(idees, 0);
    var signaler = function (i, m) { var x = $(i), p = el('p', m, 'err'); x.classList.add('manque'); x.setAttribute('aria-invalid', 'true'); p.id = 'e-' + i; x.setAttribute('aria-describedby', p.id); (i === 'p-ok' ? x.closest('label') : x).after(p); };
    // Seuls le métier, la ville et le nom sont demandés. Le reste se complète tout seul, avec des informations déjà données.
    var completer = function () {
      var o = sens() === 'offre', em = fp.querySelector('input[name=type]:checked').value === 'emploi', m = $('p-metier').value.trim(), v = $('p-ville').value.trim(), n = $('p-nom').value.trim(); if (m.length < 2 || v.length < 2 || n.length < 2) return;
      if ($('p-titre').value.trim().length < 5) $('p-titre').value = titreAuto(m, o, em);
      if (em && !$('p-contrat').value) $('p-contrat').value = 'Contrat à convenir'; if (!em && !$('p-duree-s').value) $('p-duree-s').value = 'Durée à convenir';
      var d = $('p-desc').value.trim(); if (d.length < 30) $('p-desc').value = (d ? d.replace(/[.\s]*$/, '. ') : '') + (o ? n + ' cherche ' + (em ? 'une personne pour ce poste' : 'un ou une stagiaire') + ' à ' + v + '. Écrivez-nous pour en savoir plus.' : 'Je cherche ' + (em ? 'un emploi' : 'un stage') + ' à ' + v + '. Écrivez-moi pour en savoir plus sur mon parcours.');
      adapter(); apercu();
    };
    var titreAuto = function (m, o, em) { var bas = m.charAt(0).toLowerCase() + m.slice(1), c = M.connu(m), poste = !c || c.t !== c.f; return (o ? em ? poste ? m : 'Poste en ' + bas : poste ? 'Stagiaire ' + bas : 'Stagiaire en ' + bas : (em ? 'Cherche un poste' : 'Cherche un stage') + (poste ? ' : ' : ' en ') + bas).slice(0, 90); };
    var verifier = function () {
      completer();
      fp.querySelectorAll('.err').forEach(function (x) { x.remove(); }); fp.querySelectorAll('.manque').forEach(function (x) { x.classList.remove('manque'); x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
      var o = sens() === 'offre', v = function (i) { return $(i).value.trim(); }, m = [];
      if (v('p-nom').length < 2) m.push(['p-nom', o ? 'Indiquez le nom du cabinet ou de l\'entreprise.' : 'Indiquez votre prénom.']);
      var em = fp.querySelector('input[name=type]:checked').value === 'emploi';
      if (v('p-metier').length < 2) m.push(['p-metier', 'Écrivez le métier.']);
      if (v('p-ville').length < 2) m.push(['p-ville', 'Indiquez une ville.']);
      if (!$('p-ok').checked) m.push(['p-ok', 'Cochez cette case pour publier.']);
      m.sort(function (x, y) { return $(x[0]).compareDocumentPosition($(y[0])) & 4 ? -1 : 1; });
      m.forEach(function (x) { signaler(x[0], x[1]); });
      m.forEach(function (x) { var d = $(x[0]).closest('details'); if (d) d.open = true; });
      if (m.length) { $(m[0][0]).focus({ preventScroll: true }); $(m[0][0]).scrollIntoView({ block: 'center' }); }
      return m.length;
    };
    var tm = new URLSearchParams(location.search).get('metier'); if (tm && !$('p-metier').value) $('p-metier').value = tm; var tv = new URLSearchParams(location.search).get('ville'); if (tv && !$('p-ville').value) $('p-ville').value = tv.slice(0, 50);
    var cochees = function (n) { return Array.from(fp.querySelectorAll('input[name=' + n + ']:checked')).map(function (x) { return x.value; }); };
    var enStage = function () { return fp.querySelector('input[name=type]:checked').value === 'stage'; };
    var dureeTexte = function () { var v = function (i) { return $(i).value.trim(); }, c = v('p-contrat'); return enStage() ? v('p-duree-s') : c + (c && !$('z-duree').hidden && v('p-duree') ? ', ' + v('p-duree') : ''); };
    var details = function () { var o = sens() === 'offre', v = function (i) { return $(i).value.trim(); }; return { poste: v('p-metier'), nature: enStage() ? v('p-nature') : '', contrat: enStage() ? '' : v('p-contrat'), competences: cochees('comp'), langues: cochees('langue'), mode: v('p-mode'), remuneration: v('p-remu'), experience: fp.querySelector('input[name=type]:checked').value === 'emploi' ? v('p-exp') : '', profil: o ? v('p-profil') : '', apropos: o ? v('p-apropos') : '', places: o ? v('p-places') : '', formation: o ? '' : v('p-formation') }; };
    // Aperçu : l'annonce se compose pendant la saisie.
    var apercu = function () {
      var o = sens() === 'offre', v = function (i) { return $(i).value.trim(); }, d = details();
      var trop = d.competences.length >= 8; fp.querySelectorAll('input[name=comp]').forEach(function (x) { x.disabled = trop && !x.checked; });
      $('v-ecr').replaceChildren(ecrire({ sens: sens(), type: fp.querySelector('input[name=type]:checked').value, titre: v('p-titre') || (o ? 'Titre de votre offre' : 'Ce que vous cherchez'), nom: v('p-nom') || (o ? 'Votre cabinet' : 'Votre prénom'), ville: v('p-ville') || 'Ville', metier: M.famille($('p-metier').value || 'comptabilité'), niveau: Number($('p-niveau').value), duree: dureeTexte(), details: d }));
      var pas = [[v('p-titre').length > 4, 'Donnez un titre précis.'], [v('p-nom'), o ? 'Indiquez le nom de votre structure.' : 'Indiquez votre prénom.'], [v('p-ville'), 'Indiquez la ville.'], [v('p-desc').length > 120, o ? 'Décrivez les missions en quelques phrases.' : 'Présentez-vous en quelques phrases.'], [d.competences.length > 2, 'Cochez au moins trois compétences : elles améliorent vos correspondances.'], [dureeTexte(), 'Précisez la durée ou le contrat.'], [v('p-metier'), 'Écrivez le métier.'], [v('p-debut'), 'Ajoutez une date de début.'], [o ? d.profil : d.formation, o ? 'Décrivez le profil recherché.' : 'Ajoutez votre formation.']];
      var fait = pas.filter(function (x) { return x[0]; }).length, reste = pas.find(function (x) { return !x[0]; });
      $('v-jauge').style.width = Math.round(fait / pas.length * 100) + '%'; $('v-conseil').textContent = reste ? 'Pour aller plus loin : ' + reste[1] : 'Votre annonce est complète.';
    };
    fp.addEventListener('input', function (e) { apercu(); garder(); if (e.target.classList.contains('manque')) { e.target.classList.remove('manque'); e.target.removeAttribute('aria-invalid'); var p = $('e-' + e.target.id); if (p) p.remove(); } });
    // Recherche préparée depuis « Mon CV » : on reprend ce que la personne vient d'écrire, sur son propre appareil.
    try {
      var cv = new URLSearchParams(location.search).get('cv') && JSON.parse(sessionStorage.getItem('tafir_cv_annonce') || 'null');
      if (cv) { ['titre', 'nom', 'ville', 'desc', 'formation', 'email'].forEach(function (k) { if (cv[k]) $('p-' + k).value = cv[k]; }); $('p-metier').value = cv.metier; $('p-niveau').value = String(cv.niveau || 0); fp.querySelectorAll('input[name=comp]').forEach(function (x) { x.checked = false; }); cv.competences.forEach(ajouterComp); }
    } catch (e) {}
    fp.querySelectorAll('input[name=sens],input[name=type]').forEach(function (i) { i.addEventListener('change', adapter); }); $('p-contrat').addEventListener('change', function () { adapter(); apercu(); }); adapter(); apercu();
    fp.addEventListener('submit', async function (e) {
      e.preventDefault();
      var nm = verifier(), b = fp.querySelector('button[type=submit]'), z = $('p-etat'); if (nm) return dire(z, nm > 1 ? 'Il manque ' + nm + ' informations, signalées en rouge.' : 'Il manque une information, signalée en rouge.', true);
      if (!moiS) { garder(true); etape('stage-connexion-demandee'); z.className = 'st-msg'; z.replaceChildren(T.porte('Votre annonce est prête. Connectez-vous pour la publier', 'Un compte gratuit suffit. Votre texte est gardé, vous le retrouverez ici.', ici0)); $('p-go').hidden = true; z.scrollIntoView({ block: 'center' }); return; }
      b.disabled = true; dire(z, 'Envoi en cours…');
      var r = await api({ action: 'publier', sens: sens(), type: fp.querySelector('input[name=type]:checked').value, titre: $('p-titre').value, nom: $('p-nom').value, ville: $('p-ville').value, metier: $('p-metier').value, niveau: $('p-niveau').value, duree: enStage() ? $('p-duree-s').value : $('z-duree').hidden ? '' : $('p-duree').value, debut: $('p-debut').value, description: $('p-desc').value, details: details(), infos: $('p-infos').checked, email: $('p-email').value, accord: $('p-ok').checked, site: $('p-site').value });
      if (r.erreur) { b.disabled = false; return dire(z, r.erreur, true); }
      if (sens() === 'offre') try { localStorage.setItem('tafir_structure', JSON.stringify({ nom: $('p-nom').value.trim(), ville: $('p-ville').value.trim() })); } catch (e) {}
      oublier(); etape('stage-publie'); if (r.compte) {
        var off = sens() === 'offre', lg = el('a', 'Gérer mon annonce', 'b'); lg.href = '/carriere/gerer.html#' + r.jeton; $('m-titre').textContent = off ? (r.statut === 'a_valider' ? 'Votre offre est enregistrée' : 'Votre offre est en ligne') : 'Votre recherche est en ligne';
        $('m-texte').textContent = r.statut === 'a_valider' ? 'Elle sera visible bientôt. Vous pouvez la suivre dans « Mon espace ».' : 'Elle est visible pendant 45 jours. Vous recevrez un e-mail quand ' + (off ? 'un profil' : 'une offre') + ' correspond.'; $('m-rien').replaceChildren(lg);
        lg.className = 'b c';
        api({ action: 'compte' }).then(function (c) {
          var moi = (c.annonces || []).find(function (x) { return x.jeton === r.jeton; }); if (!moi) return;
          if (moi.statut === 'publiee' && !off) { var zj = el('section', null, 'boite'); zj.append(el('h2', 'Joignez votre CV à votre profil'), el('p', 'Les recruteurs regardent d\'abord les profils avec un CV. C\'est facultatif.', 'st-aide')); $('m-partage').before(zj); cvProfil(zj, r.jeton); }
          if (moi.statut === 'publiee' && complet(moi) < 100) { var zq = el('section', null, 'boite'); zq.append(el('h2', off ? 'Aidez les bons candidats à vous trouver' : 'Aidez les recruteurs à vous trouver'), el('p', 'Quelques questions, une réponse d\'un geste. Passez celles que vous voulez.', 'st-aide')); $('m-partage').before(zq); questionner(zq, moi, r.jeton); }
          if (moi.statut === 'publiee') { var zs = $('m-partage'), zl = el('div', null, 'st-partage'); zl.dataset.url = location.origin + '/carriere/a/' + moi.slug; zl.dataset.titre = (off ? 'Nous recrutons : ' : 'Je cherche : ') + moi.titre + ', ' + moi.ville; partage(zl); zs.append(el('h2', 'Faites-la connaître'), carteImage(moi.slug, moi.titre), zl); }
          if (!moi.proches || !moi.proches.length) return;
          var n = moi.proches.length, zp = $('m-proches'); zp.append(el('h2', off ? (n > 1 ? n + ' profils correspondent déjà' : 'Un profil correspond déjà') : (n > 1 ? n + ' offres correspondent déjà' : 'Une offre correspond déjà')));
          moi.proches.slice(0, 5).forEach(function (m) { zp.append(proche(moi, m)); }); zp.hidden = false;
        });
      } else $('p-mail').textContent = $('p-email').value.trim(); $('st-saisie').hidden = true; $('m-factures').hidden = !(sens() === 'offre' || $('p-contrat').value === 'Freelance ou mission' && !enStage()); $('m-cv').hidden = sens() === 'offre'; $('st-merci').hidden = false; $('st-apercu').hidden = true; window.scrollTo(0, 0);
    });
  }

  // ── Compléter une annonce : une question à la fois, une réponse d'un geste, enregistrée tout de suite ──
  function questions(a) {
    var d = a.details || {}, o = a.sens === 'offre', em = a.type === 'emploi', Q = [], auto = /Écrivez-(nous|moi) pour en savoir plus/.test(a.description), dans = function (j) { var x = new Date(Date.now() + j * 864e5); return x.toISOString().slice(0, 10); };
    var det = function (k) { return function (v) { var x = {}; x[k] = v; return { details: x }; }; }, un = function (k, t, l, fait, m) { Q.push({ k: k, t: t, l: l, fait: !!fait, m: m || det(k) }); };
    if (o) Q.push({ k: 'nom', t: 'Quel est le nom de votre entreprise ?', aide: 'Les candidats répondent plus volontiers quand ils savent à qui.', texte: 80, fait: !/^Entreprise confidentielle$/.test(a.nom), m: function (v) { return { nom: v }; } });
    if (em) un('contrat', o ? 'Quel contrat proposez-vous ?' : 'Quel contrat cherchez-vous ?', M.CONTRATS.slice(0, -1), d.contrat && d.contrat !== 'Contrat à convenir');
    else un('duree', o ? 'Combien de temps dure le stage ?' : 'Quelle durée de stage cherchez-vous ?', M.DUREES.slice(1, -1), a.duree && a.duree !== 'Durée à convenir', function (v) { return { duree: v }; });
    un('niveau', o ? 'Quel niveau d\'études faut-il au minimum ?' : 'Quel est votre niveau d\'études ?', (o ? [['Peu importe', 0]] : []).concat(M.NIVEAUX.filter(Boolean).map(function (n) { return [M.niveau(n), n]; })), a.niveau > 0, function (v) { return { niveau: v }; });
    Q.push({ k: 'competences', t: o ? 'Que doit savoir faire la personne ?' : 'Que savez-vous faire ?', aide: 'Plusieurs réponses possibles, 8 au plus.', l: M.competencesDe(a.metier), plus: 8, deja: d.competences || [], fait: (d.competences || []).length > 1, m: det('competences') });
    if (em) un('experience', o ? 'Quelle expérience demandez-vous ?' : 'Quelle est votre expérience ?', o ? ['Débutant accepté', '1 à 2 ans', '3 à 5 ans', 'Plus de 5 ans'] : [['Je débute', 'Débutant accepté'], '1 à 2 ans', '3 à 5 ans', 'Plus de 5 ans'], d.experience);
    un('remuneration', o ? 'Quelle rémunération proposez-vous ?' : 'Quelle rémunération souhaitez-vous ?', em ? ['Moins de 4 000 DH par mois', '4 000 à 6 000 DH par mois', '6 000 à 8 000 DH par mois', '8 000 à 12 000 DH par mois', 'Plus de 12 000 DH par mois', 'À négocier'] : ['Moins de 2 000 DH par mois', '2 000 à 3 000 DH par mois', 'Plus de 3 000 DH par mois', 'À négocier'].concat(o ? ['Stage non rémunéré'] : []), d.remuneration);
    un('debut', o ? 'Quand commence le poste ?' : 'Quand pouvez-vous commencer ?', [['Tout de suite', dans(1)], ['Dans un mois', dans(30)], ['Dans deux mois', dans(60)], ['Dans trois mois ou plus', dans(95)]], a.debut, function (v) { return { debut: v }; });
    if (!o) { un('mobile', 'Accepteriez-vous un poste dans une autre ville que ' + a.ville + ' ?', [['Oui, partout au Maroc', 'oui'], ['Non', '']], d.mobile || /^(Tout le Maroc|Télétravail)$/.test(a.ville)); un('ouvert', em ? 'Accepteriez-vous aussi un stage ?' : 'Accepteriez-vous aussi un emploi ?', [['Oui', 'oui'], ['Non', '']], d.ouvert); }
    if (o) un('mode', 'Où travaille la personne ?', ['Sur place', 'Hybride', 'À distance'], d.mode);
    Q.push({ k: 'langues', t: o ? 'Quelles langues faut-il parler ?' : 'Quelles langues parlez-vous ?', aide: 'Plusieurs réponses possibles.', l: ['Arabe', 'Français', 'Anglais', 'Espagnol'], plus: 4, deja: d.langues || [], fait: (d.langues || []).length, m: det('langues') });
    if (o) Q.push({ k: 'missions', t: 'Que fera la personne ?', aide: 'Touchez les missions qui conviennent.', l: M.MISSIONS[a.metier] || M.MISSIONS['Autre métier'], plus: 6, deja: [], fait: !auto && a.description.length > 90, m: function (v) { return { description: (auto ? [] : [a.description]).concat(v.map(function (x) { return x + '.'; })).join('\n') }; } });
    else Q.push({ k: 'formation', t: 'Quelle formation avez-vous suivie ?', aide: 'Exemple : licence en comptabilité, FSJES Agadir.', texte: 90, fait: d.formation, m: det('formation') });
    return Q;
  }
  function complet(a) { var q = questions(a); return Math.round((3 + q.filter(function (x) { return x.fait; }).length) / (3 + q.length) * 100); }
  function questionner(z, a, jeton, fini) {
    var total = questions(a), reste = total.filter(function (q) { return !q.fait; }), n = 0, change = false, rep = 0;
    var boite = el('div', null, 'quest'), info = el('p', '', 'st-msg'); info.setAttribute('role', 'status'); z.append(boite, info);
    var bilan = async function () {
      boite.replaceChildren(el('h3', rep ? 'Merci, votre annonce est plus claire' : 'Rien n\'a été changé'), el('p', 'Elle est complète à ' + complet(a) + ' %. Vous pouvez reprendre quand vous voulez dans « Mon espace ».', 'st-aide'));
      if (change) { var r = await api({ action: 'completer', jeton: jeton, champs: {}, fin: true }); if (!r.erreur) a = Object.assign(a, r.annonce); } if (fini) fini(a, rep);
    };
    var suite = function () {
      info.textContent = ''; if (n >= reste.length) return bilan(); var q = reste[n], j = el('div', null, 'jauge'), jb = el('div'), ji = el('i'), ch = el('div', null, 'choix-m'); ji.style.width = Math.round((3 + total.length - reste.length + n) / (3 + total.length) * 100) + '%'; jb.append(ji); j.append(jb);
      var h = el('h3', q.t); h.tabIndex = -1; boite.replaceChildren(el('p', 'Question ' + (n + 1) + ' sur ' + reste.length, 'st-aide'), j, h); if (q.aide) boite.append(el('p', q.aide, 'st-aide'));
      var envoyer = async function (v) {
        boite.querySelectorAll('button').forEach(function (b) { b.disabled = true; }); var r = await api({ action: 'completer', jeton: jeton, champs: q.m(v) });
        if (r.erreur) { boite.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); return dire(info, r.erreur, true); } a = Object.assign(a, r.annonce); change = true; rep++; n++; suite();
      };
      var bas = el('div', null, 'quest-b'), passer = el('button', 'Passer', 'texte-b'); passer.type = 'button'; passer.onclick = function () { n++; suite(); };
      if (q.texte) { var i = el('input'); i.maxLength = q.texte; i.setAttribute('aria-label', q.t); var f = el('form'); f.onsubmit = function (e) { e.preventDefault(); if (i.value.trim().length < 2) return i.focus(); envoyer(i.value.trim()); }; var ok = el('button', 'Valider', 'b'); ok.type = 'submit'; bas.append(ok, passer); f.append(i, bas); boite.append(f); }
      else if (q.plus) { var pris = q.deja.slice(); pris.filter(function (x) { return q.l.indexOf(x) < 0; }).concat(q.l).forEach(function (x) { var b = el('button', x); b.type = 'button'; b.setAttribute('aria-pressed', pris.indexOf(x) >= 0); b.onclick = function () { var k = pris.indexOf(x); if (k >= 0) pris.splice(k, 1); else if (pris.length < q.plus) pris.push(x); b.setAttribute('aria-pressed', pris.indexOf(x) >= 0); }; ch.append(b); }); var ok2 = el('button', 'Valider', 'b'); ok2.type = 'button'; ok2.onclick = function () { if (pris.length) envoyer(pris); else { n++; suite(); } }; bas.append(ok2, passer); boite.append(ch, bas); }
      else { q.l.forEach(function (x) { var p = Array.isArray(x) ? x : [x, x], b = el('button', p[0]); b.type = 'button'; b.onclick = function () { b.setAttribute('aria-pressed', 'true'); if (p[1] === '' || (q.k === 'niveau' && !p[1])) { n++; return suite(); } envoyer(p[1]); }; ch.append(b); }); bas.append(passer); boite.append(ch, bas); }
      if (n) h.focus({ preventScroll: true });
    };
    if (!reste.length) { boite.append(el('h3', 'Votre annonce est complète'), el('p', 'Rien à ajouter.', 'st-aide')); return; } suite();
  }
  window.TafirAnnonces.complet = complet;

  // ── Candidatures reçues : classées, avec les raisons, et traitées sur place ──
  async function candidatures(z, a, jeton) {
    z.replaceChildren(el('h2', 'Candidatures reçues'));
    if (!T.connecte()) return z.append(T.porte('Connectez-vous pour voir les candidatures', 'Elles sont réservées au compte qui a publié l\'offre.', '/carriere/gerer.html#' + jeton, 'recruteur'));
    var r = await api({ action: 'candidatures', jeton: jeton }); if (r.erreur) return z.append(el('p', r.erreur, 'st-msg ko')); if (r.indisponible) return z.append(el('p', 'Les candidatures arrivent dans votre boîte e-mail, avec le CV.', 'st-aide'));
    var l = r.candidatures, vue = '', NOM = { nouveau: 'À traiter', retenu: 'Retenue', attente: 'En attente', refuse: 'Non retenue' }, corps = el('div', null, 'cand-l'), filtres = el('div', null, 'choix-m');
    if (!l.length) return z.append(el('p', 'Aucune candidature pour l\'instant. Un e-mail vous prévient à chaque nouvelle candidature. Plus votre offre est partagée, plus vous en recevez.', 'st-aide'));
    var dessiner = function () {
      filtres.replaceChildren(); [['', 'Toutes']].concat(Object.keys(NOM).map(function (k) { return [k, NOM[k]]; })).forEach(function (x) { var n = l.filter(function (c) { return !x[0] || c.statut === x[0]; }).length; if (x[0] && !n && vue !== x[0]) return; var b = el('button', x[1] + ' (' + n + ')'); b.type = 'button'; b.setAttribute('aria-pressed', vue === x[0]); b.onclick = function () { vue = x[0]; dessiner(); }; filtres.append(b); });
      corps.replaceChildren(); l.filter(function (c) { return !vue || c.statut === vue; }).forEach(function (c) { corps.append(carte(c)); });
    };
    var carte = function (c) {
      var k = el('article', null, 'cand'), t = el('div', null, 'cand-t'), n = el('div'), m = el('p', c.message, 'corps-mot'), bs = el('div', null, 'cand-b'), info = el('p', '', 'st-msg'); info.setAttribute('role', 'status');
      n.append(el('h3', c.nom), el('p', new Date(c.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ', ' + NOM[c.statut].toLowerCase(), 'st-aide')); t.append(n, el('span', c.degre, 'degre' + (c.score >= 75 ? ' fort' : ''))); k.append(t);
      var P = (c.bilan || {}).points || []; if (P.length) { var u = el('ul', null, 'cand-p'); P.forEach(function (p) { u.append(el('li', p[1], p[0] === true ? 'oui' : p[0] === false ? 'non' : '')); }); k.append(u); } else k.append(el('p', c.cv ? 'Le texte de ce CV n\'a pas pu être lu. Ouvrez-le pour vous faire votre avis.' : 'Pas de CV joint.', 'st-aide'));
      k.append(m);
      var bt = function (x, cl, f) { var b = el('button', x, 'b ' + cl); b.type = 'button'; b.onclick = function () { f(b); }; bs.append(b); };
      if (c.cv) bt('Voir le CV', '', async function (b) {
        var w = window.open('', '_blank'); b.disabled = true; var x = await api({ action: 'candidature_cv', jeton: jeton, id: c.id }); b.disabled = false; if (x.erreur) { if (w) w.close(); return dire(info, x.erreur, true); }
        ouvrirPdf(w, x);
      });
      var rep = el('a', 'Lui écrire', 'b c'); rep.href = 'mailto:' + encodeURIComponent(c.email).replace('%40', '@') + '?subject=' + encodeURIComponent('Votre candidature : ' + a.titre); bs.append(rep);
      var etat = function (s, prevenir) { return async function (b) { b.disabled = true; var x = await api({ action: 'candidature_etat', jeton: jeton, id: c.id, statut: s, prevenir: !!prevenir }); if (x.erreur) { b.disabled = false; return dire(info, x.erreur, true); } c.statut = x.statut; if (x.prevenu) c.prevenu = s; dessiner(); }; };
      if (c.statut !== 'retenu') bt('Retenir', 'c', etat('retenu')); if (c.statut === 'nouveau') bt('Mettre en attente', 'c', etat('attente')); if (c.statut !== 'refuse') bt('Ne pas retenir', 'r', etat('refuse')); if (c.statut !== 'nouveau') bt('Remettre à traiter', 'c', etat('nouveau'));
      k.append(bs);
      if (c.statut === 'retenu' || c.statut === 'refuse') { if (c.prevenu === c.statut) k.append(el('p', 'Le candidat a été prévenu par e-mail.', 'st-aide')); else { var pv = el('button', c.statut === 'retenu' ? 'Lui annoncer par e-mail que sa candidature est retenue' : 'Lui envoyer une réponse polie par e-mail', 'texte-b'); pv.type = 'button'; pv.onclick = function () { etat(c.statut, true)(pv); }; k.append(pv); } }
      k.append(info); return k;
    };
    z.append(el('p', 'Classées selon la correspondance avec votre offre. Ce classement aide à lire, il ne remplace pas votre avis.', 'st-aide'), filtres, corps); dessiner();
  }

  var g = $('st-gerer');
  if (g) {
    var jeton = location.hash.slice(1), STATUT = { a_valider: 'Votre offre est enregistrée. Elle sera visible bientôt.', publiee: 'Votre annonce est en ligne.', fermee: 'Votre annonce est fermée.', refusee: 'Cette annonce n\'a pas été publiée.', expiree: 'Votre annonce est arrivée à sa fin.' };
    // Lien « arrêter » du bilan de la semaine.
    if (new URLSearchParams(location.search).get('bilan') === 'stop' && jeton) api({ action: 'bilan_stop', jeton: jeton }).then(function (x) { g.before(el('p', x.erreur || 'C\'est noté : vous ne recevrez plus le bilan de la semaine.', 'large st-msg' + (x.erreur ? ' ko' : ' ok'))); });
    var seul = function (h, p) { var z = el('div', null, 'large ges simple'); z.append(el('h1', h), el('p', p, 'etat')); g.replaceChildren(z); };
    var charger = async function () {
      if (!/^[0-9a-f]{64}$/.test(jeton)) return seul('Lien incomplet', 'Ouvrez le lien reçu par e-mail en entier.');
      var r = await api({ action: 'ouvrir', jeton: jeton });
      if (r.erreur) return seul('Annonce introuvable', r.erreur);
      var a = r.annonce, z = el('p', '', 'st-msg'), offre = a.sens === 'offre', enligne = a.statut === 'publiee';
      var sc = el('div', null, 'scene fine courte' + (offre ? ' entr' : '')), sl = el('div', null, 'large'), rt = el('a', 'Mon espace', 'retour'); rt.href = '/carriere/compte.html';
      sl.append(rt, el('h1', a.titre), el('p', STATUT[a.statut] + (enligne ? ' Encore ' + Math.max(0, Math.ceil((new Date(a.expire_le) - Date.now()) / 864e5)) + ' jours.' : ''), 'etat')); if (enligne && r.vues) sl.append(el('p', vues(r.vues), 'note')); sc.append(sl);
      var c = el('div', null, 'large ges'), L = [], pan = function () { return el('section', null, 'pan'); }; g.replaceChildren(sc, c);
      if (offre && a.publiee_le) { var zc = pan(); zc.classList.add('candidatures'); zc.id = 'candidatures'; L.push(['cand', 'Candidatures', r.contacts, zc]); candidatures(zc, a, jeton); }
      if (enligne) {
        var eux = pan(); eux.append(el('h2', offre ? 'Profils qui correspondent' : 'Offres qui correspondent')); if (!r.matchs.length) eux.append(el('p', 'Aucune correspondance pour l\'instant. Vous recevrez un e-mail dès qu\'il y en a une.', 'st-aide')); r.matchs.forEach(function (m) { eux.append(proche(a, m)); }); L.push(['proches', offre ? 'Profils proches' : 'Offres proches', r.matchs.length, eux]);
        var pb = pan(), pz = el('div', null, 'st-partage'); pz.dataset.url = location.origin + '/carriere/a/' + a.slug; pz.dataset.titre = (offre ? 'Offre : ' : 'Recherche : ') + a.titre + ', ' + a.ville; partage(pz); pb.append(el('h2', 'Partager'), el('p', offre ? 'Plus votre offre circule, plus vous recevez de candidatures.' : 'Envoyez votre profil à votre réseau.', 'st-aide'), pz, carteImage(a.slug, a.titre)); L.push(['partage', 'Partager', 0, pb]);
      }
      if (enligne || a.statut === 'fermee') {
        var pq = pan(), pc = complet(a); pq.append(el('h2', offre ? 'Compléter mon offre' : 'Compléter mon profil'), el('p', 'Complète à ' + pc + ' %. Plus elle est précise, plus les rapprochements sont justes. Le lien de l\'annonce ne change pas.', 'st-aide'));
        if (T.connecte()) questionner(pq, Object.assign({}, a), jeton, function (x, rep) { if (rep) charger(); }); else pq.append(T.porte('Connectez-vous pour compléter', 'Avec le compte qui a publié l\'annonce.', '/carriere/gerer.html#' + jeton)); L.splice(Math.max(0, L.length - 1), 0, ['completer', 'Compléter', pc < 100 ? pc + ' %' : 0, pq]);
      }
      if (!offre && enligne) { var pj = pan(); pj.append(el('h2', 'Mon CV pour les recruteurs')); if (T.connecte()) cvProfil(pj, jeton); else pj.append(T.porte('Connectez-vous pour joindre votre CV', 'Avec le compte qui a publié le profil.', '/carriere/gerer.html?cv=1#' + jeton)); L.splice(1, 0, ['cv', 'Mon CV', 0, pj]); }
      // Peu de correspondances : on montre aussi le même métier, avec ce qui diffère.
      if (enligne && r.matchs.length < 3) donnees().then(function (x) {
        var l = (x.annonces || []).filter(function (m) { return m.sens !== a.sens && m.metier === a.metier && !r.matchs.some(function (y) { return y.slug === m.slug; }); }).slice(0, 5); if (!l.length) return;
        eux.append(el('h2', 'Même métier, à regarder aussi', 'aussi')); l.forEach(function (m) { var e = ecrire(m, '/carriere/a/' + m.slug), df = [M.zone(m.ville) !== M.zone(a.ville) && 'autre ville', m.type !== a.type && (m.type === 'stage' ? (offre ? 'cherche un stage' : 'c\'est un stage') : (offre ? 'cherche un emploi' : 'c\'est un emploi'))].filter(Boolean).join(', '); if (df) e.querySelector('.corps').append(el('span', 'Différence : ' + df, 'raison')); eux.append(e); });
      });
      var gb = pan(), voirA = el('a', 'Voir comme les visiteurs', 'b c'); gb.append(el('h2', 'Gérer l\'annonce')); L.push(['gerer', 'Gérer', 0, gb]);
      var bs = el('div', null, 'duo'), faire = function (choix, txt, cl, conf) { var b = el('button', txt, 'b ' + cl); b.type = 'button'; b.onclick = async function () { if (conf && !confirm(conf)) return; b.disabled = true; var x = await api({ action: 'modifier', jeton: jeton, choix: choix }); if (x.erreur) { b.disabled = false; return dire(z, x.erreur, true); } if (x.statut === 'supprimee') return seul('Annonce supprimée', 'Vos informations ont été effacées.'); charger(); }; bs.append(b); };
      if (enligne) { voirA.href = '/carriere/a/' + a.slug; bs.append(voirA); faire('fermer', offre ? 'La place est prise' : 'J\'ai trouvé', 'c'); }
      if (a.publiee_le && a.statut !== 'refusee') faire('prolonger', enligne ? 'Prolonger de 45 jours' : 'Remettre en ligne', 'c');
      var du = el('button', 'Publier une annonce semblable', 'b c'); du.type = 'button'; du.onclick = function () { try { sessionStorage.setItem('tafir_copie', JSON.stringify(Object.assign({}, a, { metier: (a.details || {}).poste || a.metier }))); } catch (e) {} location.href = '/carriere/publier.html?type=' + a.sens; }; bs.append(du);
      faire('supprimer', 'Supprimer', 'r', 'Supprimer cette annonce et les informations liées ? C\'est définitif.');
      gb.append(bs, z); c.append(T.onglets(L));
      if (r.neuf) etape('stage-confirme');
      try { var vers = sessionStorage.getItem('tafir_completer') || (new URLSearchParams(location.search).get('cv') && !r.neuf ? 'cv' : ''); if (vers) { sessionStorage.removeItem('tafir_completer'); var bo = $('ong-' + (vers === 'cv' ? 'cv' : 'completer')); if (bo) bo.click(); } } catch (e) {}
    };
    charger();
  }
})();

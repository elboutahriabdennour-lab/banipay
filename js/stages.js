// Tafir — stages.js : filtres, partage, contact, publication et espace de gestion des annonces.
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var T = window.TafirCompte;
  function etape(n) { try { window.va('pageview', { route: '/etape/' + n, path: '/etape/' + n }); } catch (e) {} }
  async function api(corps) {
    var r, d = {};
    var h = { 'Content-Type': 'application/json' }, s = T && await T.session().catch(function () { return null; }); if (s && ['publier', 'inscrire', 'contacter', 'vue', 'compte'].indexOf(corps.action) >= 0) h.Authorization = 'Bearer ' + s.t;
    try { r = await fetch('/api/stages', { method: 'POST', headers: h, body: JSON.stringify(corps) }); d = await r.json(); } catch (e) { return { erreur: 'Connexion impossible. Vérifiez votre réseau puis réessayez.' }; }
    return r.ok ? d : { erreur: d.erreur || 'Un problème est survenu. Réessayez.' };
  }
  function dire(z, t, ko) { z.textContent = t; z.className = 'st-msg ' + (ko ? 'ko' : 'ok'); }
  function el(tag, txt, cl) { var x = document.createElement(tag); if (txt != null) x.textContent = txt; if (cl) x.className = cl; return x; }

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
  function ico(n) { var NS = 'http://www.w3.org/2000/svg', v = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); v.setAttribute('class', 'i'); v.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '/carriere/icones.svg?v=2#' + n); v.append(u); return v; }
  // Même présentation que dans la liste publique (api/stages-page.js, fonction ecriture).
  function ecrire(a, href, lettre) {
    var d = a.details || {}, o = a.sens === 'offre', c = el(href ? 'a' : 'div', null, 'ecr'), k = norme(a.metier).replace(/[^a-z]+/g, '-'); if (href) c.href = href;
    var t = el('span', null, 'tuile m-' + k); t.append(ico(k)); var co = el('span', null, 'corps'), l1 = el('span', null, 'ligne1'), f = el('span', null, 'faits');
    l1.append(el('em', a.type === 'stage' ? 'Stage' : 'Emploi', 'ty ' + a.type));
    [['lieu', a.ville], ['niveau', a.niveau ? M.niveau(a.niveau) + (o ? ' minimum' : '') : (o ? 'Tous niveaux' : '')], ['duree', [a.duree, d.nature].filter(Boolean).join(', ')], ['argent', d.remuneration], ['mode', d.mode], ['experience', d.experience]].forEach(function (x) { if (!x[1]) return; var s = el('span'); s.append(ico(x[0]), x[1]); f.append(s); });
    co.append(l1, el('b', a.titre), el('span', a.nom + ', ' + (d.poste || a.metier).toLowerCase(), 'qui'), f);
    if (d.competences && d.competences.length) { var p = el('span', null, 'puces'); d.competences.slice(0, 3).forEach(function (x) { p.append(el('span', x)); }); if (d.competences.length > 3) p.append(el('span', 'et ' + (d.competences.length - 3) + ' de plus')); co.append(p); }
    c.append(t, co); if (lettre) { var s = el('span', lettre, 'ltr'); s.setAttribute('aria-label', 'Correspondance'); c.append(s); } return c;
  }

  window.TafirEcrire = ecrire; // utilisé aussi par l'atelier de CV et « Mon compte »
  // Ce que deux annonces ont en commun, en mots.
  function commun(a, m) {
    var mc = (a.details || {}).competences || [], com = ((m.details || {}).competences || []).filter(function (x) { return mc.indexOf(x) >= 0; });
    return [m.metier === a.metier && 'même métier', (a.details || {}).contrat && (a.details || {}).contrat === (m.details || {}).contrat && 'même contrat', norme(m.ville) === norme(a.ville) && 'même ville', com.length && com.length + (com.length > 1 ? ' compétences communes' : ' compétence commune')].filter(Boolean).join(', ');
  }
  function proche(a, m, l) { var e = ecrire(m, '/carriere/a/' + m.slug + '#contact', l), r = commun(a, m); if (r) e.querySelector('.corps').append(el('span', 'En commun : ' + r, 'raison')); return e; }
  // « 5 personnes l'ont consultée, dont 2 cette semaine »
  function vues(v) {
    if (!v) return ''; if (!v.total) return 'Pas encore consultée.';
    var q = [v.entreprises && v.entreprises + (v.entreprises > 1 ? ' entreprises' : ' entreprise'), v.candidats && v.candidats + (v.candidats > 1 ? ' candidats' : ' candidat')].filter(Boolean).join(' et ');
    return v.total + (v.total > 1 ? ' personnes l\'ont consultée' : ' personne l\'a consultée') + (q ? ', dont ' + q : '') + (v.semaine === v.total ? '.' : '. ' + (v.semaine ? v.semaine + ' ces 7 derniers jours.' : 'Aucune ces 7 derniers jours.'));
  }
  window.TafirAnnonces = { proche: proche, vues: vues };

  if ($('st-liste')) {
    var choix = { type: '', metier: '' }, param = new URLSearchParams(location.search);
    var presser = function (sel, cle, v) { document.querySelectorAll(sel).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset[cle] === v); }); };
    var filtrer = function () {
      var n = { offre: 0, demande: 0 }, mots = norme($('f-q').value).split(/\s+/).filter(Boolean), vi = $('f-ville').value, co = $('f-contrat') ? $('f-contrat').value : '';
      document.querySelectorAll('#st-liste a.ecr').forEach(function (c) {
        var ok = (!choix.type || c.dataset.type === choix.type) && (!choix.metier || c.dataset.metier === choix.metier) && (!vi || c.dataset.ville === vi) && (!co || c.dataset.c === co) && mots.every(function (m) { return c.dataset.q.indexOf(m) >= 0; });
        c.hidden = !ok; if (ok) n[c.dataset.sens]++;
      });
      ['offre', 'demande'].forEach(function (k) { document.querySelectorAll('[data-n=' + k + ']').forEach(function (x) { x.textContent = n[k]; }); });
      var t = n.offre + n.demande;
      $('st-nb').textContent = t ? t + (t > 1 ? ' annonces' : ' annonce') : 'Rien avec ces critères.';
      $('f-zero').hidden = !(choix.type || choix.metier || vi || co || mots.length);
    };
    var voir = function (v) { $('st-liste').dataset.vue = v; document.querySelectorAll('.onglets button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.vue === v); }); };
    document.querySelectorAll('.seg button').forEach(function (b) { b.onclick = function () { choix.type = b.dataset.t; presser('.seg button', 't', choix.type); filtrer(); }; });
    document.querySelectorAll('.rail button').forEach(function (b) { b.onclick = function () { choix.metier = choix.metier === b.dataset.m ? '' : b.dataset.m; presser('.rail button', 'm', choix.metier || '-'); filtrer(); }; });
    document.querySelectorAll('.onglets button').forEach(function (b) { b.onclick = function () { voir(b.dataset.vue); }; });
    $('f-ville').addEventListener('change', filtrer); if ($('f-contrat')) $('f-contrat').addEventListener('change', filtrer); $('f-q').addEventListener('input', filtrer);
    $('st-cherche').addEventListener('submit', function (e) { e.preventDefault(); filtrer(); $('annonces').scrollIntoView(); });
    $('f-zero').onclick = function () { choix = { type: '', metier: '' }; $('f-q').value = ''; $('f-ville').value = ''; if ($('f-contrat')) $('f-contrat').value = ''; presser('.seg button', 't', ''); presser('.rail button', 'm', '-'); filtrer(); };
    if (param.get('q')) $('f-q').value = param.get('q');
    var pm = param.get('metier'); if (pm && Array.from(document.querySelectorAll('.rail button')).some(function (b) { return b.dataset.m === pm; })) { choix.metier = pm; presser('.rail button', 'm', pm); }
    filtrer();
  }

  // Publier, écrire et recevoir des alertes demandent un compte. Sans connexion, le formulaire laisse la place à l'encart de connexion.
  function reserver(f, titre, texte, retour, suite) {
    if (!f) return; var fermer = function () { f.hidden = true; f.after(T.porte(titre, texte, retour)); };
    if (!T.connecte()) return fermer();
    T.session().catch(function () { return null; }).then(function (s) { if (s) suite(s); else fermer(); });
  }
  function adresse(id, s) { $(id).value = s.u.email; $(id).readOnly = true; }
  var ici0 = location.pathname + location.search;
  reserver($('st-contact'), 'Connectez-vous pour écrire', 'Un compte gratuit suffit. Votre message part ensuite directement à l\'auteur de l\'annonce.', location.pathname + '#contact', function (s) { adresse('c-email', s); if (!$('c-nom').value) $('c-nom').value = T.nom(s.u); });
  reserver($('st-alertes'), 'Connectez-vous pour activer vos alertes', 'Un compte gratuit suffit.', location.pathname + '#alertes', function (s) { adresse('l-email', s); });

  var fc = $('st-contact');
  // Consultation : comptée une fois par personne, quand la page est vraiment regardée quelques secondes.
  if (fc) { var reg = 0, tv = setInterval(function () { if (document.visibilityState !== 'visible') return; if (++reg >= 3) { clearInterval(tv); api({ action: 'vue', slug: fc.dataset.slug }); } }, 1000); }
  if (fc) fc.addEventListener('submit', async function (e) {
    e.preventDefault();
    var b = fc.querySelector('button'), z = $('c-etat'); b.disabled = true; dire(z, 'Envoi en cours…');
    var r = await api({ action: 'contacter', slug: fc.dataset.slug, nom: $('c-nom').value, email: $('c-email').value, message: $('c-msg').value, accord: $('c-ok').checked, site: $('c-site').value });
    if (r.erreur) { b.disabled = false; return dire(z, r.erreur, true); }
    dire(z, 'Message envoyé. La réponse arrivera dans votre boîte e-mail.'); $('c-msg').value = ''; etape('stage-contact');
  });

  function ici(s) { ['offre', 'demande'].forEach(function (k) { var n = $('n-' + k); if (n) { if (k === s) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); } }); }
  var fl = $('st-alertes');
  if (fl) fl.addEventListener('submit', async function (e) {
    e.preventDefault(); var b = fl.querySelector('button'), z = $('l-etat'); b.disabled = true; dire(z, 'Envoi en cours…');
    var r = await api({ action: 'inscrire', sens: fl.dataset.sens, nom: $('l-nom').value, email: $('l-email').value, metier: $('l-metier').value, ville: $('l-ville').value, tel: $('l-tel') ? $('l-tel').value : '', accord: $('l-ok').checked, infos: $('l-infos').checked, site: $('l-site').value });
    b.disabled = false; if (r.erreur) return dire(z, r.erreur, true);
    dire(z, 'Vos alertes sont actives. Vous les retrouvez dans « Mon compte ».'); etape('stage-alerte-active');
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
      var o = sens() === 'offre';
      $('h-espace').textContent = o ? 'Espace entreprises' : 'Espace candidats'; $('h-titre').textContent = o ? 'Publiez votre offre' : 'Publiez votre recherche';
      $('h-sous').textContent = o ? 'Gratuit. Plus elle est détaillée, plus les profils proposés sont justes.' : 'Gratuit. Seul votre prénom sera visible.';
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
    // Brouillon : gardé sur l'appareil pendant la visite, pour ne rien perdre si la page se recharge.
    var CLE = 'tafir_brouillon_' + (t || 'libre'), champs = function () { return Array.from(fp.querySelectorAll('input,select,textarea')).filter(function (x) { return x.id !== 'p-site' && x.id !== 'p-ok' && x.id !== 'p-infos' && x.id !== 'p-autre' && !x.dataset.libre; }); };
    var garder = function () { try { sessionStorage.setItem(CLE, JSON.stringify({ v: champs().map(function (x) { return /radio|checkbox/.test(x.type) ? x.checked : x.value; }), plus: Array.from(fp.querySelectorAll('input[data-libre]:checked')).map(function (x) { return x.value; }) })); } catch (e) {} };
    var oublier = function () { try { sessionStorage.removeItem(CLE); } catch (e) {} };
    try { var bt = JSON.parse(sessionStorage.getItem(CLE) || 'null'), br = bt && bt.v, lc = champs(); if (br && br.length === lc.length && !new URLSearchParams(location.search).get('cv')) { lc.forEach(function (x, i) { if (/radio|checkbox/.test(x.type)) x.checked = br[i]; else x.value = br[i]; }); (bt.plus || []).forEach(ajouterComp); if ($('p-titre').value || $('p-desc').value) $('p-brouillon').hidden = false; } } catch (e) {}
    // Arrivée depuis l'application Tafir : informations déjà connues, utilisées une seule fois.
    try { var ap = JSON.parse(localStorage.getItem('tafir_vers_emploi') || 'null'); localStorage.removeItem('tafir_vers_emploi'); if (ap && t === 'offre' && Date.now() - ap.quand < 18e5) ['nom', 'ville', 'email'].forEach(function (k) { if (ap[k] && !$('p-' + k).value) $('p-' + k).value = String(ap[k]).slice(0, k === 'email' ? 160 : k === 'nom' ? 80 : 50); }); } catch (e) {}
    $('p-vider').onclick = function () { oublier(); location.reload(); };
    reserver(fp, 'Connectez-vous pour publier', 'Un compte gratuit suffit. Ensuite, votre annonce se remplit en quelques minutes.', ici0, function (s) {
      $('p-compte').hidden = false; $('p-compte').append(el('p', 'Vous publiez avec votre compte ' + s.u.email + '.')); adresse('p-email', s);
      if (!$('p-nom').value && sens() === 'demande') $('p-nom').value = T.nom(s.u).split(' ')[0]; apercu();
    });
    var signaler = function (i, m) { var x = $(i), p = el('p', m, 'err'); x.classList.add('manque'); x.setAttribute('aria-invalid', 'true'); p.id = 'e-' + i; x.setAttribute('aria-describedby', p.id); (i === 'p-ok' ? x.closest('label') : x).after(p); };
    var verifier = function () {
      fp.querySelectorAll('.err').forEach(function (x) { x.remove(); }); fp.querySelectorAll('.manque').forEach(function (x) { x.classList.remove('manque'); x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
      var o = sens() === 'offre', v = function (i) { return $(i).value.trim(); }, m = [];
      if (v('p-titre').length < 5) m.push(['p-titre', 'Écrivez un titre d\'au moins 5 lettres.']);
      if (v('p-nom').length < 2) m.push(['p-nom', o ? 'Indiquez le nom du cabinet ou de l\'entreprise.' : 'Indiquez votre prénom.']);
      var em = fp.querySelector('input[name=type]:checked').value === 'emploi';
      if (v('p-metier').length < 2) m.push(['p-metier', 'Écrivez le métier.']);
      if (!em && !v('p-duree-s')) m.push(['p-duree-s', 'Choisissez la durée du stage.']);
      if (em && !v('p-contrat')) m.push(['p-contrat', 'Choisissez le type de contrat.']);
      if (v('p-ville').length < 2) m.push(['p-ville', 'Indiquez une ville.']);
      if (v('p-desc').length < 30) m.push(['p-desc', 'Écrivez une ou deux phrases (30 caractères minimum).']);
      if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v('p-email'))) m.push(['p-email', 'Vérifiez votre adresse e-mail.']);
      if (!$('p-ok').checked) m.push(['p-ok', 'Cochez cette case pour publier.']);
      m.sort(function (x, y) { return $(x[0]).compareDocumentPosition($(y[0])) & 4 ? -1 : 1; });
      m.forEach(function (x) { signaler(x[0], x[1]); });
      if (m.length) { $(m[0][0]).focus({ preventScroll: true }); $(m[0][0]).scrollIntoView({ block: 'center' }); }
      return m.length;
    };
    var tm = new URLSearchParams(location.search).get('metier'); if (tm && !$('p-metier').value) $('p-metier').value = tm;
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
      var nm = verifier(), b = fp.querySelector('button[type=submit]'), z = $('p-etat'); if (nm) return dire(z, nm > 1 ? 'Il manque ' + nm + ' informations, signalées en rouge.' : 'Il manque une information, signalée en rouge.', true); b.disabled = true; dire(z, 'Envoi en cours…');
      var r = await api({ action: 'publier', sens: sens(), type: fp.querySelector('input[name=type]:checked').value, titre: $('p-titre').value, nom: $('p-nom').value, ville: $('p-ville').value, metier: $('p-metier').value, niveau: $('p-niveau').value, duree: enStage() ? $('p-duree-s').value : $('z-duree').hidden ? '' : $('p-duree').value, debut: $('p-debut').value, description: $('p-desc').value, details: details(), infos: $('p-infos').checked, email: $('p-email').value, accord: $('p-ok').checked, site: $('p-site').value });
      if (r.erreur) { b.disabled = false; return dire(z, r.erreur, true); }
      oublier(); etape('stage-publie'); if (r.compte) {
        var off = sens() === 'offre', lg = el('a', 'Gérer mon annonce', 'b'); lg.href = '/carriere/gerer.html#' + r.jeton; $('m-titre').textContent = off ? 'Votre offre est envoyée' : 'Votre recherche est en ligne';
        $('m-texte').textContent = off ? 'Nous la relisons avant de la mettre en ligne. Vous recevrez un e-mail, et vous pouvez la suivre dans « Mon compte ».' : 'Elle est visible pendant 45 jours. Vous recevrez un e-mail quand une offre correspond.'; $('m-rien').replaceChildren(lg);
        api({ action: 'compte' }).then(function (c) {
          var moi = (c.annonces || []).find(function (x) { return x.jeton === r.jeton; }); if (!moi || !moi.proches || !moi.proches.length) return;
          var n = moi.proches.length, zp = $('m-proches'); zp.append(el('h2', off ? (n > 1 ? n + ' profils correspondent déjà' : 'Un profil correspond déjà') : (n > 1 ? n + ' offres correspondent déjà' : 'Une offre correspond déjà')));
          moi.proches.slice(0, 5).forEach(function (m) { zp.append(proche(moi, m)); }); zp.hidden = false;
        });
      } else $('p-mail').textContent = $('p-email').value.trim(); $('st-saisie').hidden = true; $('m-factures').hidden = !(sens() === 'offre' || $('p-contrat').value === 'Freelance ou mission' && !enStage()); $('m-cv').hidden = sens() === 'offre'; $('st-merci').hidden = false; window.scrollTo(0, 0);
    });
  }

  var g = $('st-gerer');
  if (g) {
    var jeton = location.hash.slice(1), STATUT = { a_valider: 'Votre offre est confirmée. Nous la relisons avant de la mettre en ligne, et vous recevrez un e-mail.', publiee: 'Votre annonce est en ligne.', fermee: 'Votre annonce est fermée.', refusee: 'Cette annonce n\'a pas été publiée.', expiree: 'Votre annonce est arrivée à sa fin.' };
    var seul = function (h, p) { var z = el('div', null, 'large ges simple'); z.append(el('h1', h), el('p', p, 'etat')); g.replaceChildren(z); };
    var charger = async function () {
      if (!/^[0-9a-f]{64}$/.test(jeton)) return seul('Lien incomplet', 'Ouvrez le lien reçu par e-mail en entier.');
      var r = await api({ action: 'ouvrir', jeton: jeton });
      if (r.erreur) return seul('Annonce introuvable', r.erreur);
      var a = r.annonce, z = el('p', '', 'st-msg'), offre = a.sens === 'offre', enligne = a.statut === 'publiee';
      var sc = el('div', null, 'scene fine' + (offre ? ' entr' : '')), sl = el('div', null, 'large'); ici(a.sens); sl.append(el('p', offre ? 'Espace entreprises' : 'Espace candidats', 'nature'), el('h1', a.titre), el('p', STATUT[a.statut], 'etat')); sc.append(sl);
      if (enligne) {
        var ch = el('dl', null, 'chiffres'); (r.vues ? [[r.vues.total, r.vues.total > 1 ? 'personnes l\'ont consultée' : 'personne l\'a consultée']] : []).concat([[Math.max(0, Math.ceil((new Date(a.expire_le) - Date.now()) / 864e5)), 'jours restants'], [r.matchs.length, r.matchs.length > 1 ? 'correspondances' : 'correspondance'], [r.contacts || 0, r.contacts > 1 ? 'messages reçus' : 'message reçu']]).forEach(function (x) { var d = el('div'); d.append(el('dt', x[1]), el('dd', String(x[0]))); ch.append(d); }); sl.append(ch);
        if (r.vues && r.vues.total) sl.append(el('p', vues(r.vues), 'note'));
        if (r.contacts) sl.append(el('p', 'Les messages sont dans votre boîte e-mail et dans « Mon compte ».', 'note'));
      } else if (a.statut === 'a_valider') {
        var su = el('ol', null, 'suivi'); [['Annonce reçue', 1], ['E-mail confirmé', 1], ['Relecture', 0], ['En ligne', 0]].forEach(function (x) { su.append(el('li', x[0], x[1] ? 'fait' : '')); }); sl.append(su);
      }
      var c = el('div', null, 'large ges'); g.replaceChildren(sc, c);
      if (enligne) {
        var t = el('div', null, 't'), moi = el('section', null, 'cote'), eux = el('section', null, 'cote');
        moi.append(el('h2', offre ? 'Votre offre' : 'Votre recherche'), ecrire(a, '/carriere/a/' + a.slug, r.matchs.length ? 'A' : ''));
        var th = el('h2', offre ? 'Profils proches ' : 'Offres proches '); th.append(el('span', String(r.matchs.length))); eux.append(th);
        if (!r.matchs.length) { var vd = el('div', null, 'vide'); vd.append(el('p', 'Aucune correspondance pour l\'instant. Vous recevrez un e-mail dès qu\'il y en a une.')); eux.append(vd); }
        r.matchs.forEach(function (m) {
          eux.append(proche(a, m, 'A'));
        });
        t.append(moi, eux); c.append(t);
        var pb = el('div', null, 'bloc'), pz = el('div', null, 'st-partage'); pz.dataset.url = location.origin + '/carriere/a/' + a.slug; pz.dataset.titre = (offre ? 'Offre : ' : 'Recherche : ') + a.titre + ', ' + a.ville; partage(pz);
        pb.append(el('h2', 'Partagez-la pour avoir plus de réponses'), pz); c.append(pb);
      } else c.append(ecrire(a));
      var pont = el('div', null, 'bloc pont'), pl = el('a', offre ? 'Voir Tafir pour les factures' : 'Créer ou adapter mon CV', 'b c'); pl.href = offre ? '/' : '/carriere/cv.html';
      pont.append(el('h2', offre ? 'Et pour vos devis et vos factures ?' : 'Votre CV est-il prêt ?'), el('p', offre ? 'L\'autre partie de Tafir sert à facturer, et votre comptable voit tout. Gratuit pour commencer.' : 'Un CV par métier, en PDF ou en Word, avec les offres qui lui correspondent.'), pl); c.append(pont);
      var gb = el('div', null, 'bloc'); gb.append(el('h2', 'Gérer l\'annonce')); c.append(gb);
      var bs = el('div', null, 'duo'), faire = function (choix, txt, cl, conf) { var b = el('button', txt, 'b ' + cl); b.type = 'button'; b.onclick = async function () { if (conf && !confirm(conf)) return; b.disabled = true; var x = await api({ action: 'modifier', jeton: jeton, choix: choix }); if (x.erreur) { b.disabled = false; return dire(z, x.erreur, true); } if (x.statut === 'supprimee') return seul('Annonce supprimée', 'Vos informations ont été effacées.'); charger(); }; bs.append(b); };
      if (enligne) faire('fermer', offre ? 'La place est prise' : 'J\'ai trouvé', 'c');
      if (a.publiee_le && a.statut !== 'refusee') faire('prolonger', enligne ? 'Prolonger de 45 jours' : 'Remettre en ligne', 'c');
      faire('supprimer', 'Supprimer', 'r', 'Supprimer cette annonce et les informations liées ? C\'est définitif.');
      gb.append(bs, z);
      if (r.neuf) etape('stage-confirme');
    };
    charger();
  }
})();

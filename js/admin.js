// Tafir — tableau de bord administrateur (réservé au propriétaire du produit).
// Les chiffres viennent de la fonction SQL admin_tableau_de_bord(), qui REFUSE tout autre compte et ne renvoie que des totaux
// (aucun nom, aucun email, aucune facture). Ce fichier ne contient aucun secret.
(function () {
  window._estAdmin = false;
  var _essais = 0, _verifie = null, _donnees = null, _chargement = false;

  function e(s) { return escapeHTML(String(s == null ? '' : s)); }
  function nb(n) { return Number(n || 0).toLocaleString('fr-FR'); }
  async function appel(fn, corps, encore) {
    var r = await envoi(fn, corps);
    if (r.status === 401 && !encore && sb.refreshSession) { try { await sb.refreshSession(); } catch (x) { return r; } return appel(fn, corps, true); }
    return r;
  }
  function envoi(fn, corps) {
    return fetch(SUPABASE_URL + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(corps || {})
    });
  }

  // Au chargement, l'application revient seule à l'accueil : on rouvre l'administration pendant dix secondes, sauf si la personne a déjà touché l'écran.
  function tenir() {
    var fin = Date.now() + 10000, touche = false, stop = function () { touche = true; }; ['pointerdown', 'keydown'].forEach(function (x) { window.addEventListener(x, stop, { once: true, capture: true }); });
    goScreen('admin', null);
    var t = setInterval(function () { var a = document.querySelector('.screen.active'); if (touche || Date.now() > fin) return clearInterval(t); if (a && a.id === 'screen-dashboard') goScreen('admin', null); }, 400);
  }
  // Sur l'accueil, l'administrateur voit tout de suite son accès.
  function porte() {
    var a = document.getElementById('dash-admin'), h = document.querySelector('#screen-dashboard .dash-hello'); if (!window._estAdmin) { if (a) a.remove(); return; } if (a || !h) return;
    a = document.createElement('button'); a.type = 'button'; a.id = 'dash-admin'; a.innerHTML = '<span><b>Administration</b><small>Annonces, candidatures, vues et inscrits</small></span><span aria-hidden="true">›</span>'; a.onclick = function () { goScreen('admin', null); }; h.after(a);
  }
  // Vérifie une seule fois par compte si l'utilisateur est administrateur, puis affiche l'entrée de menu.
  async function verifier() {
    if (!sb || !sb.user || !sb.token || _verifie === sb.user.id) return;
    _verifie = sb.user.id;
    window._estAdmin = false;
    try {
      var r = await appel('est_admin'); if (!r.ok) throw 0;
      window._estAdmin = (await r.json()) === true;
    } catch (x) { if (++_essais < 5) _verifie = null; return; } // réseau coupé ou session expirée : on réessaie
    _essais = 0; porte();
    var n = document.getElementById('nav-admin');
    if (n) n.style.display = window._estAdmin ? '' : 'none';
    // Adresse directe tafir.fr/admin : l’écran s’ouvre après la connexion, seulement pour un administrateur.
    try { if (sessionStorage.getItem('tafir_admin')) { sessionStorage.removeItem('tafir_admin'); if (window._estAdmin) tenir(); } } catch (x) {}
  }
  try { if (new URLSearchParams(location.search).get('ecran') === 'admin') sessionStorage.setItem('tafir_admin', '1'); } catch (x) {}
  setInterval(verifier, 2500);

  // ── Onglets : chaque bloc est rangé d’après son titre ──
  var ONGLETS = { jour: 'À traiter', gens: 'Personnes', carriere: 'Carrière', envois: 'Messages', chiffres: 'Chiffres', acces: 'Accès' }, _onglet = 'jour', _afaire = {},
    RANGE = { 'Vue d’ensemble': 'jour', 'À traiter': 'jour', 'Ce qui s’est passé': 'jour', 'Qui utilise quoi': 'gens', 'À faire': 'gens', 'Voir les personnes': 'gens', 'Stages et emplois': 'carriere', 'Entreprises à vérifier': 'carriere', 'Candidats sans CV': 'carriere', 'Mots à vérifier': 'carriere', 'Type d’un compte': 'acces', 'LinkedIn': 'envois', 'E-mails de la plateforme': 'envois', 'Base de contacts': 'envois', 'Prospection par email': 'envois', 'Administrateurs': 'acces' };
  function ranger() {
    var box = document.getElementById('ad-contenu'); if (!box) return;
    box.querySelectorAll('.cx-bloc').forEach(function (b) { var t = b.querySelector('h3'); b.hidden = (RANGE[t && t.textContent] || 'chiffres') !== _onglet; });
    box.querySelectorAll('.ad-grille').forEach(function (b) { b.hidden = _onglet !== 'chiffres'; });
    box.querySelectorAll('[data-onglet]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.onglet === _onglet); });
  }
  function ouvrirOnglet(k) { _onglet = k; ranger(); window.scrollTo(0, 0); }
  // Ce qui attend une décision, avec le bouton qui y mène.
  function aTraiter() {
    var z = document.getElementById('ad-afaire'); if (!z) return;
    var l = [['activer', 'Plateforme Carrière à activer', 'carriere'], ['annonces', 'Offres en attente de publication', 'carriere'], ['entreprises', 'Entreprises à vérifier', 'carriere'], ['sanscv', 'Candidats à qui demander leur CV', 'carriere'], ['emails', 'Limite d’e-mails presque atteinte', 'envois'], ['aider', 'Personnes à aider à démarrer', 'gens'], ['confirmer', 'E-mails jamais confirmés', 'gens'], ['proposer_logiciel', 'Recruteurs à qui proposer le logiciel', 'gens'], ['relancer', 'Personnes à relancer', 'gens']].filter(function (x) { return _afaire[x[0]]; });
    z.innerHTML = '<div class="cx-bloc"><h3>À traiter</h3>' + (l.length ? l.map(function (x) { return '<button class="ad-tache" data-va="' + x[2] + '" data-quoi="' + x[0] + '"><span>' + x[1] + '</span><b>' + nb(_afaire[x[0]]) + '</b></button>'; }).join('') : '<div class="cx-note">Rien ne vous attend.</div>') + '</div>';
    z.querySelectorAll('[data-va]').forEach(function (b) { b.onclick = function () { if (b.dataset.va === 'gens') { _f = { parcours: '', profil: '', suite: b.dataset.quoi }; renderUsage(); } ouvrirOnglet(b.dataset.va); }; });
    ranger();
  }
  async function renderJournal() {
    var z = document.getElementById('ad-journal'), a = document.getElementById('ad-acces'), l = null, q = null; if (!z || !a) return;
    try { var r = await Promise.all([appel('admin_journal'), appel('admin_equipe')]); if (r[0].ok) l = await r[0].json(); if (r[1].ok) q = await r[1].json(); } catch (x) {}
    var quand = function (d) { return d ? new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'jamais'; }, sql = '<div class="cx-note">Lancez le SQL 084 dans Supabase, puis revenez ici.</div>';
    z.innerHTML = '<div class="cx-bloc"><h3>Ce qui s’est passé</h3>' + (!l ? sql : l.length ? l.map(function (x) { return '<div class="ad-ligne"><span style="min-width:0;overflow-wrap:anywhere"><b>' + e(x.quoi) + '</b><br><small>' + e([x.qui, x.detail].filter(Boolean).join(', ')) + '</small></span><small style="white-space:nowrap">' + e(quand(x.le)) + '</small></div>'; }).join('') : '<div class="cx-note">Rien pour l’instant.</div>') + '</div>';
    a.innerHTML = '<div class="cx-bloc"><h3>Administrateurs</h3>' + (!q ? sql : q.map(function (x) { return '<div class="ad-ligne"><span style="overflow-wrap:anywhere"><b>' + e(x.email) + '</b><br><small>Connexion par ' + e(x.connexion) + '</small></span><small style="white-space:nowrap">Dernière connexion<br>' + e(quand(x.vu_le)) + '</small></div>'; }).join('') + '<div class="cx-note" style="margin-top:8px">Ces comptes voient les e-mails des inscrits. Si une adresse vous est inconnue, retirez-la dans Supabase, table « admins ».</div>') + '</div>';
    // Une adresse = un type de compte : l'administrateur peut corriger une erreur.
    var zt = document.createElement('div'); zt.className = 'cx-bloc'; zt.innerHTML = '<h3>Type d’un compte</h3><div class="cx-note">Une adresse sert à un seul type de compte. Corrigez ici quelqu’un qui s’est trompé.</div><input id="ty-mail" type="email" placeholder="adresse@exemple.ma" aria-label="Adresse du compte" autocomplete="off" style="width:100%;box-sizing:border-box;margin:10px 0 8px;padding:12px;border:1px solid #DDE3DA;border-radius:10px;font:inherit"><select id="ty-type" aria-label="Type de compte" style="width:100%;box-sizing:border-box;margin-bottom:8px;padding:12px;border:1px solid #DDE3DA;border-radius:10px;font:inherit;background:#fff"><option value="candidat">Candidat</option><option value="entreprise">Entreprise</option><option value="comptable">Comptable</option></select><button class="ad-maj" id="ty-ok">Enregistrer</button>'; a.append(zt);
    document.getElementById('ty-ok').onclick = async function () { var m = document.getElementById('ty-mail').value.trim(); if (!m) return showToast('❌ Écrivez une adresse', 'error'); this.disabled = true; var r = null; try { var y = await appel('stage_admin_type', { p_email: m, p_type: document.getElementById('ty-type').value }); r = y.ok ? await y.json() : 'ko'; } catch (x) { r = 'ko'; } this.disabled = false; showToast(r === 'ko' ? '❌ Lancez le SQL 094 dans Supabase' : r ? '✅ Compte ' + r : '❌ Aucun compte avec cette adresse', r && r !== 'ko' ? 'success' : 'error'); };
    ranger();
  }

  function barres(serie, couleur) {
    var max = 1; serie.forEach(function (p) { if (p.n > max) max = p.n; });
    var h = '<div class="ad-bars" role="img" aria-label="Évolution sur 14 jours">';
    serie.forEach(function (p) {
      var hauteur = Math.max(p.n ? 8 : 3, Math.round(p.n / max * 64));
      h += '<div class="ad-bar" title="' + e(p.j) + ' : ' + p.n + '"><i style="height:' + hauteur + 'px;background:' + couleur + (p.n ? '' : ';opacity:.25') + '"></i></div>';
    });
    return h + '</div><div class="ad-axe"><span>il y a 14 j</span><span>aujourd’hui</span></div>';
  }
  function tuile(valeur, libelle, note) {
    return '<div class="ad-tuile"><div class="ad-val">' + nb(valeur) + '</div><div class="ad-lib">' + e(libelle) + '</div>' + (note ? '<div class="ad-note">' + e(note) + '</div>' : '') + '</div>';
  }
  function liste(objet, ordre) {
    var h = '';
    ordre.forEach(function (c) { h += '<div class="ad-ligne"><span>' + e(c[1]) + '</span><b>' + nb(objet && objet[c[0]]) + '</b></div>'; });
    return h;
  }

  // ── Stages et emplois : activation, relecture des offres, texte LinkedIn prêt à copier ──
  async function stagesApi(corps) {
    try {
      var r = await fetch('/api/stages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sb.token }, body: JSON.stringify(corps) });
      var d = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(d.erreur || 'Action impossible');
      showToast('✅ C’est fait', 'success');
    } catch (x) { showToast('❌ ' + x.message, 'error'); }
    renderStages();
  }
  async function adminRpc(nom, args) {
    try { var r = await appel(nom, args); if (!r.ok) throw new Error(); showToast('✅ C’est corrigé', 'success'); } catch (x) { showToast('❌ La correction n’a pas été enregistrée', 'error'); }
    renderStages();
  }
  function telechargerBase(l) {
    if (!l.length) { showToast('Aucun contact pour l’instant', 'info'); return; }
    var c = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var t = [['Type', 'Nom', 'E-mail', 'Téléphone', 'Ville', 'Métier', 'Accepte les nouveautés', 'Origine', 'Accord confirmé le', 'Lien de désinscription']].concat(l.map(function (x) { return [x.sens, x.nom, x.email, x.tel, x.ville, x.metier, x.infos ? 'oui' : 'non', x.source, (x.confirme_le || '').slice(0, 10), 'https://tafir.fr/carriere/alertes.html#' + x.jeton]; })).map(function (r) { return r.map(c).join(';'); }).join('\r\n');
    var u = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a'); a.href = u; a.download = 'contacts-tafir-emploi.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  }
  function detailsTexte(a) {
    var d = a.details || {};
    return [['Rémunération', d.remuneration], ['Lieu de travail', d.mode], ['Expérience', d.experience], ['Postes', d.places], ['Compétences', (d.competences || []).join(', ')], ['Langues', (d.langues || []).join(', ')]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ' : ' + x[1]; }).join('\n');
  }
  // Texte LinkedIn : il donne envie de répondre, puis fait connaître Tafir.
  function postLinkedIn(a) {
    var dt = detailsTexte(a), niv = a.niveau ? (window.TafirMetiers ? window.TafirMetiers.niveau(a.niveau) : 'Bac+' + a.niveau) + ' minimum' : '';
    return (a.type === 'stage' ? 'Offre de stage' : 'Offre d’emploi') + ' : ' + a.titre + ', ' + a.ville + '\n\n' + (/^\W*(anonyme?|confidentiel)/i.test(a.nom) ? 'Une entreprise' : a.nom) + (a.verifiee ? ' (entreprise vérifiée)' : '') + ' recrute.\n\n' + ['Durée ou contrat : ' + a.duree, niv && 'Niveau : ' + niv, dt].filter(Boolean).join('\n') + '\n\nPour répondre et joindre votre CV :\nhttps://tafir.fr/carriere/a/' + a.slug + '\n\nVous recrutez aussi ? Publiez votre offre gratuitement : https://tafir.fr/recruter\n\n#Maroc #' + (a.type === 'stage' ? 'Stage' : 'Emploi') + ' #' + String(a.metier).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(^|[^A-Za-z]+)([a-z])/gi, function (x, y, l) { return l.toUpperCase(); }).replace(/[^A-Za-z]/g, '');
  }
  function postSemaine(l) {
    return (l.length > 1 ? l.length + ' offres' : 'Une offre') + ' en comptabilité, finance et audit au Maroc cette semaine :\n\n' + l.map(function (a) { return '• ' + a.titre + ', ' + a.nom + ', ' + a.ville + ' (' + (a.type === 'stage' ? 'stage' : 'emploi') + ', ' + a.duree + ')'; }).join('\n') + '\n\nPour répondre et joindre votre CV :\nhttps://tafir.fr/carriere/candidats\n\nVous recrutez ? Publiez votre offre gratuitement : https://tafir.fr/recruter\n\n#Maroc #Stage #Emploi #Comptabilite';
  }
  var _groupe = 'offre', LIB = { a_valider: 'À publier', publiee: 'En ligne', fermee: 'Fermée', refusee: 'Retirée', expiree: 'Terminée' }, SUITE = { nouveau: 'À traiter', retenu: 'Retenue', attente: 'En attente', refuse: 'Non retenue' };
  function groupe(a) { return a.statut === 'publiee' || a.statut === 'a_valider' ? a.sens : 'fin'; }
  function resume(c) {
    var z = document.getElementById('ad-resume'); if (!z) return;
    var t = function (n, l, note, va, g) { return '<button class="ad-tuile" data-aller="' + va + '" data-g="' + (g || '') + '"><span class="ad-val">' + nb(n) + '</span><span class="ad-lib">' + l + '</span><span class="ad-note">' + note + '</span></button>'; }, u = (_donnees || {}).utilisateurs || {};
    z.innerHTML = '<div class="cx-bloc ad-nu"><h3>Vue d’ensemble</h3>' + (!c ? '<div class="cx-note">Lancez le fichier SQL 092 (tout en un) dans Supabase, puis revenez ici.</div>' : '<div class="ad-tuiles">' + t(c.vues, 'Vues des annonces', nb(c.vues_semaine) + ' ces 7 jours', 'carriere', 'offre') + t(c.candidatures, 'Candidatures', nb(c.candidats) + (c.candidats > 1 ? ' personnes' : ' personne'), 'carriere', 'offre') + t(c.offres, 'Offres en ligne', 'Voir les offres', 'carriere', 'offre') + t(c.profils, 'Profils en ligne', nb(c.cv_joints) + ' avec un CV', 'carriere', 'demande') + t(c.messages, 'Messages de recruteurs', 'reçus par les profils', 'carriere', 'demande') + t(u.total, 'Comptes créés', nb(u.sept_jours) + ' ces 7 jours', 'gens') + '</div><div class="cx-note" style="margin-top:10px">Une personne compte une seule fois par annonce. Vos visites, une fois connecté, ne sont pas comptées.</div>') + '</div>';
    z.querySelectorAll('[data-aller]').forEach(function (b) { b.onclick = function () { if (b.dataset.g) { _groupe = b.dataset.g; trier(); } ouvrirOnglet(b.dataset.aller); }; }); ranger();
  }
  function trier() { document.querySelectorAll('#ad-stages [data-gr]').forEach(function (x) { x.hidden = x.dataset.gr !== _groupe; }); document.querySelectorAll('#ad-stages [data-choix-g]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.choixG === _groupe); }); }
  // CV d'une candidature, si le candidat a accepté que l'équipe Tafir le lise.
  async function voirCv(b) {
    var w = window.open('', '_blank'), x = null; b.disabled = true; try { var r = await appel('stage_admin_cv', { p_id: b.dataset.voirCv }); x = r.ok ? await r.json() : null; } catch (y) {} b.disabled = false;
    if (!x || !x.contenu) { if (w) w.close(); return showToast('❌ Ce CV n’est pas disponible. Le candidat a pu retirer son accord.', 'error'); }
    var o = atob(x.contenu), q = new Uint8Array(o.length); for (var i = 0; i < o.length; i++) q[i] = o.charCodeAt(i); var u = URL.createObjectURL(new Blob([q], { type: 'application/pdf' })); if (w) w.location.href = u; else location.href = u; setTimeout(function () { URL.revokeObjectURL(u); }, 6e5);
  }
  // Pour chaque annonce : qui l'a vue, qui a écrit, et où en est chaque candidature.
  function suivi(a) {
    if (!a.vues) return ''; var of = a.sens === 'offre', v = a.vues, c = function (n, l) { return '<div><b>' + nb(n) + '</b><span>' + l + '</span></div>'; }, jr = function (d) { return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); };
    return '<div class="ad-suivi">' + c(v.total, 'Vues') + c(v.semaine, 'Ces 7 jours') + c(a.contacts, of ? (a.contacts > 1 ? 'Candidatures' : 'Candidature') : (a.contacts > 1 ? 'Messages' : 'Message')) + (of ? c((a.gens || []).filter(function (g) { return g.cv; }).length, 'Avec un CV') : c(a.lectures, 'CV ouvert')) + '</div>' +
      (v.total && (v.entreprises || v.candidats) ? '<div class="cx-note">Parmi les vues : ' + nb(v.entreprises) + ' par des recruteurs, ' + nb(v.candidats) + ' par des candidats.</div>' : '') + (of ? '' : '<div class="cx-note">' + (a.cv ? 'CV joint au profil.' : 'Pas encore de CV.') + '</div>') +
      (a.gens && a.gens.length ? '<details class="ad-gens"><summary>' + (of ? 'Voir qui a postulé' : 'Voir qui a écrit') + ' (' + nb(a.gens.length) + ')</summary>' + a.gens.map(function (g) { return '<div class="ad-ligne"><span style="min-width:0;overflow-wrap:anywhere"><b>' + e(g.nom) + '</b><br><small>' + e(g.email) + '</small>' + (of ? '<br><small>' + (g.cv ? 'Avec CV' : 'Sans CV') + (g.score == null ? '' : ', correspondance ' + nb(g.score) + ' sur 100') + (g.vu ? ', vue par le recruteur' : ', pas encore ouverte') + '</small>' + (g.garde && g.equipe ? '<br><button class="ad-maj" data-voir-cv="' + e(g.id) + '" style="margin-top:6px">Voir le CV</button>' : g.garde ? '<br><small>CV réservé au recruteur' + (g.demande ? ', accord demandé' : '') + '</small>' : '') : '') + '</span><small style="text-align:right;white-space:nowrap">' + e(jr(g.le)) + (of ? '<br>' + e(SUITE[g.statut] || '') : '') + '</small></div>'; }).join('') + '</details>' : '');
  }
  async function renderStages() {
    var z = document.getElementById('ad-stages'); if (!z) return;
    var d = null;
    try { var r = await appel('stage_admin_liste'); if (r.ok) d = await r.json(); } catch (x) {}
    if (!d) { z.innerHTML = '<div class="cx-bloc"><h3>Stages et emplois</h3><div class="cx-note">Pas encore installé : lancez le SQL 071 dans Supabase, puis revenez ici.</div></div>'; ranger(); return; }
    var tt = null; try { var rt = await appel('admin_carriere'); if (rt.ok) tt = await rt.json(); } catch (x) {}
    if (tt) d.annonces = tt.annonces; resume(tt);
    var h = '<div class="cx-bloc"><h3>Stages et emplois</h3>';
    if (!d.actif) h += '<div class="cx-note">Dernière étape : activez la plateforme. À refaire seulement si vous changez la clé Resend.</div><button class="ad-maj" data-st="activer">Activer la plateforme</button>';
    if (!tt) h += '<div class="ad-ligne"><span>Offres en ligne</span><b>' + nb(d.offres) + '</b></div><div class="ad-ligne"><span>Recherches en ligne</span><b>' + nb(d.demandes) + '</b></div><div class="ad-ligne"><span>Prises de contact</span><b>' + nb(d.contacts) + '</b></div>';
    var ng = function (k) { return d.annonces.filter(function (a) { return groupe(a) === k; }).length; };
    h += '<div class="ad-choix">' + [['offre', 'Offres'], ['demande', 'Profils'], ['fin', 'Terminées']].map(function (x) { return '<button class="ftab" data-choix-g="' + x[0] + '">' + x[1] + ' (' + ng(x[0]) + ')</button>'; }).join('') + '</div>' + ['offre', 'demande', 'fin'].filter(function (k) { return !ng(k); }).map(function (k) { return '<div class="cx-note" data-gr="' + k + '">Rien ici pour l’instant.</div>'; }).join('');
    var fam = (window.TafirMetiers || { FAMILLES: [] }).FAMILLES, choixFam = function (v, k) { return '<select ' + k + ' style="padding:8px;border:1px solid #DDE3DA;border-radius:8px;max-width:100%">' + fam.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + e(x) + '</option>'; }).join('') + '</select>'; }, champ = function (v, k, l) { return '<label style="display:block;font-size:12px;margin-top:8px">' + l + '<input ' + k + ' value="' + e(v) + '" style="display:block;width:100%;padding:9px;border:1px solid #DDE3DA;border-radius:8px;font-size:15px"></label>'; };
    d.annonces.forEach(function (a, i) {
      var fini = groupe(a) === 'fin';
      h += '<div data-gr="' + groupe(a) + '" style="border-top:1px solid #DDE3DA;padding:14px 0;margin-top:8px"><b>' + (fini ? e(a.titre) : '<a href="/carriere/a/' + e(a.slug) + '" target="_blank" rel="noopener" style="color:#1B5E4B">' + e(a.titre) + '</a>') + '</b><div class="cx-note">' + (LIB[a.statut] ? LIB[a.statut] + '. ' : '') + (a.sens === 'offre' ? 'Offre' : 'Recherche') + ', ' + e(a.type) + ', ' + e(a.nom) + ', ' + e(a.ville) + ', ' + e(a.email) + (a.vues ? '' : '<br>' + nb(a.matchs) + ' correspondance(s), ' + nb(a.contacts) + ' contact(s)') + '</div>' + suivi(a) +
        (fini ? '</div>' : a.statut === 'a_valider' ? '<div style="white-space:pre-line;font-size:13px;margin:8px 0">' + e([a.description, detailsTexte(a), (a.details || {}).profil && 'Profil : ' + a.details.profil, (a.details || {}).apropos && 'À propos : ' + a.details.apropos].filter(Boolean).join('\n\n')) + '</div><button class="ad-maj" data-st="publier" data-i="' + i + '">Publier</button> <button class="ad-maj" data-st="refuser" data-i="' + i + '">Refuser</button>'
          : (a.sens === 'offre' ? '<button class="ad-maj" data-st="post" data-i="' + i + '">Publier sur LinkedIn</button> <a class="ad-maj" style="display:inline-block;text-decoration:none" href="/api/stages-image?slug=' + e(a.slug) + '&f=carre&fichier=1" download>Télécharger l’image</a> <button class="ad-maj" data-st="lien" data-i="' + i + '">Copier le lien</button> ' : '') + '<button class="ad-maj" data-st="refuser" data-i="' + i + '">Retirer</button>') + (fini ? '' : ' <button class="ad-maj" data-st="corriger" data-i="' + i + '">Corriger</button><div data-corr="' + i + '" hidden>' + champ(a.titre, 'data-k="titre" maxlength="90"', 'Titre') + champ((a.details || {}).poste || a.metier, 'data-k="poste" maxlength="60"', 'Métier affiché') + '<label style="display:block;font-size:12px;margin:8px 0">Domaine<br>' + choixFam(a.metier, 'data-k="metier"') + '</label>' + champ(a.ville, 'data-k="ville" maxlength="50"', 'Ville') + '<button class="ad-maj" data-st="enregistrer" data-i="' + i + '">Enregistrer</button></div></div>');
    });
    var sem = d.annonces.filter(function (a) { return a.sens === 'offre' && a.statut === 'publiee' && Date.now() - new Date(a.publiee_le) < 7 * 864e5; }).slice(0, 12);
    h += '</div><div class="cx-bloc"><h3>LinkedIn</h3><div class="cx-note">« Publier sur LinkedIn » copie le texte, puis ouvre LinkedIn avec l’image de l’offre. Collez le texte, choisissez la page Tafir et publiez.</div>' + (sem.length ? '<button class="ad-maj" data-st="semaine">Publier la sélection de la semaine (' + nb(sem.length) + ')</button>' : '<div class="cx-note">Aucune offre publiée ces 7 derniers jours.</div>');
    var ent = null;
    try { var ren = await appel('stage_admin_entreprises'); if (ren.ok) ent = await ren.json(); } catch (x) {}
    h += '</div><div class="cx-bloc"><h3>Entreprises à vérifier</h3>' + (!ent ? '<div class="cx-note">Lancez le SQL 080 dans Supabase, puis revenez ici.</div>' : '<div class="cx-note">Contrôlez que l’ICE existe et correspond bien au nom, sur un registre officiel ou auprès de l’entreprise, avant de donner le badge.</div>' + (ent.length ? ent.map(function (x) { return '<div style="border-top:1px solid #DDE3DA;padding:10px 0"><b>' + e(x.nom) + '</b><div class="cx-note">ICE ' + e(x.ice) + ', ' + e(x.email) + (x.site ? ', ' + e(x.site) : '') + (/@(gmail|yahoo|hotmail|outlook|live|icloud)\./.test(x.email) ? '<br>Adresse personnelle : demandez une preuve si vous avez un doute.' : '') + (x.doublon ? '<br>Attention : cet ICE est aussi déclaré par un autre compte.' : '') + '<br>' + ({ attente: 'À vérifier', verifiee: 'Vérifiée', refusee: 'Refusée' })[x.statut] + '</div>' + (x.statut !== 'verifiee' ? '<button class="ad-maj" data-st="ent-oui" data-m="' + e(x.email) + '">Donner le badge</button> ' : '') + (x.statut !== 'refusee' ? '<button class="ad-maj" data-st="ent-non" data-m="' + e(x.email) + '">' + (x.statut === 'verifiee' ? 'Retirer le badge' : 'Refuser') + '</button>' : '') + '</div>'; }).join('') : '<div class="cx-note">Aucune demande pour l’instant.</div>'));
    var env = null;
    try { var re = await appel('stage_admin_envois'); if (re.ok) env = await re.json(); } catch (x) {}
    h += '</div><div class="cx-bloc"><h3>E-mails de la plateforme</h3>' + (env ? '<div class="ad-ligne"><span>Envoyés depuis 24 heures</span><b>' + nb(env.jour) + ' sur ' + nb(env.plafond) + '</b></div><div class="cx-note">' + (env.jour >= env.plafond * .8 ? 'Attention, la limite est presque atteinte. Au-delà, les nouvelles annonces sont refusées jusqu’au lendemain. ' : '') + 'L’offre gratuite de Resend s’arrête à 100 e-mails par jour, inscriptions à Tafir comprises. Augmentez cette limite seulement après être passé à l’offre payante.</div>' + champ(env.plafond, 'id="ad-plafond" type="number" min="20" max="5000"', 'Limite par jour') + '<button class="ad-maj" data-st="plafond" style="margin-top:8px">Enregistrer la limite</button>' : '<div class="cx-note">Lancez le SQL 076 dans Supabase, puis revenez ici.</div>');
    var scv = null;
    try { var rs = await appel('stage_admin_sans_cv'); if (rs.ok) scv = await rs.json(); } catch (x) {}
    h += '</div><div class="cx-bloc"><h3>Candidats sans CV</h3>' + (!scv ? '<div class="cx-note">Lancez les SQL 089 et 090 dans Supabase, puis revenez ici.</div>' : scv.length ? '<div class="cx-note">Leur profil est en ligne sans CV. Chaque personne reçoit un seul e-mail, qui propose de joindre son CV ou d’en créer un.</div>' + scv.map(function (x) { return '<div class="ad-ligne"><span>' + e(x.nom) + ', ' + e(x.ville) + '<br><small>' + e(x.email) + '</small></span></div>'; }).join('') + '<button class="ad-maj" data-st="demander-cv" style="margin-top:8px">Demander leur CV (' + nb(scv.length) + ')</button>' : '<div class="cx-note">Personne à relancer : chacun a joint son CV ou a déjà reçu la demande.</div>');
    var base = null;
    try { var rb = await appel('stage_base_liste'); if (rb.ok) base = await rb.json(); } catch (x) {}
    var nbs = function (s) { return nb((base || []).filter(function (c) { return c.sens === s; }).length); };
    h += '</div><div class="cx-bloc"><h3>Base de contacts</h3>' + (base ? '<div class="ad-ligne"><span>Entreprises et cabinets</span><b>' + nbs('entreprise') + '</b></div><div class="ad-ligne"><span>Candidats</span><b>' + nbs('candidat') + '</b></div><div class="ad-ligne"><span>Acceptent vos nouveautés</span><b>' + nb(base.filter(function (c) { return c.infos; }).length) + '</b></div><div class="cx-note">Seules les personnes qui ont donné leur accord et confirmé leur e-mail sont ici. Pour une campagne, écrivez uniquement à celles qui acceptent les nouveautés, et téléchargez la liste à nouveau avant chaque envoi : certaines se désinscrivent.</div><button class="ad-maj" data-st="csv-infos">Télécharger la liste pour une campagne</button> <button class="ad-maj" data-st="csv">Télécharger toute la base</button>' : '<div class="cx-note">Lancez le SQL 074 dans Supabase, puis revenez ici.</div>');
    z.innerHTML = h + '</div>'; trier(); z.querySelectorAll('[data-voir-cv]').forEach(function (b) { b.onclick = function () { voirCv(b); }; }); z.querySelectorAll('[data-choix-g]').forEach(function (b) { b.onclick = function () { _groupe = b.dataset.choixG; trier(); }; });
    _afaire.activer = d.actif ? 0 : 1; _afaire.annonces = d.annonces.filter(function (a) { return a.statut === 'a_valider'; }).length; _afaire.entreprises = (ent || []).filter(function (x) { return x.statut === 'attente'; }).length; _afaire.sanscv = (scv || []).length; _afaire.emails = env && env.jour >= env.plafond * .8 ? 1 : 0;
    aTraiter();
    z.querySelectorAll('[data-st]').forEach(function (b) {
      b.onclick = function () {
        var a = d.annonces[b.dataset.i], q = b.dataset.st;
        if (q === 'plafond') return adminRpc('stage_admin_envois', { p_plafond: Number(document.getElementById('ad-plafond').value) });
        if (q === 'corriger') { var zc = z.querySelector('[data-corr="' + b.dataset.i + '"]'); zc.hidden = !zc.hidden; return; }
        if (q === 'enregistrer') { var o = {}; z.querySelectorAll('[data-corr="' + b.dataset.i + '"] [data-k]').forEach(function (x) { o[x.dataset.k] = x.value; }); return adminRpc('stage_admin_corriger', { p_id: a.id, p: o }); }
        if (q === 'mot-oui' || q === 'mot-non') { var zm = b.closest('[data-mot]'), fz = zm.querySelector('[data-k=famille]'); return adminRpc('stage_admin_mot', { p_id: zm.dataset.mot, p_action: q === 'mot-oui' ? 'valider' : 'ignorer', p_texte: zm.querySelector('[data-k=texte]').value, p_famille: fz ? fz.value : '' }); }
        if (q === 'csv' || q === 'csv-infos') return telechargerBase(base.filter(function (c) { return q === 'csv' || c.infos; }));
        if (q === 'demander-cv') {
          if (!confirm('Envoyer cet e-mail à ' + scv.length + (scv.length > 1 ? ' personnes ?' : ' personne ?'))) return; b.disabled = true; b.textContent = 'Envoi en cours…';
          fetch('/api/stages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sb.token }, body: JSON.stringify({ action: 'demander_cv' }) }).then(function (r) { return r.json(); }).then(function (x) { showToast(x.erreur ? '❌ ' + x.erreur : '✅ ' + x.envoyes + ' e-mail(s) envoyé(s)' + (x.rates ? ', ' + x.rates + ' à refaire' : ''), x.erreur ? 'error' : 'success'); renderStages(); }, function () { showToast('❌ Connexion impossible', 'error'); renderStages(); }); return;
        }
        if (q === 'activer') return stagesApi({ action: 'activer' });
        if (q === 'ent-oui' || q === 'ent-non') return stagesApi({ action: 'verifier', email: b.dataset.m, choix: q === 'ent-oui' ? 'verifiee' : 'refusee' });
        if (q === 'post' || q === 'semaine') {
          var tx = q === 'post' ? postLinkedIn(a) : postSemaine(sem), ur = q === 'post' ? 'https://tafir.fr/carriere/a/' + a.slug : 'https://tafir.fr/carriere/candidats', fe = window.open('about:blank', '_blank');
          navigator.clipboard.writeText(tx).then(function () { showToast('✅ Texte copié : collez-le dans LinkedIn', 'success'); }, function () { window.prompt('Copiez ce texte :', tx); }).then(function () { var li = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(ur); if (fe) { fe.opener = null; fe.location.href = li; } else location.href = li; }); return;
        }
        if (q === 'lien') { navigator.clipboard.writeText('https://tafir.fr/carriere/a/' + a.slug).then(function () { showToast('✅ Copié', 'success'); }); return; }
        if (q === 'refuser' && !confirm('Retirer cette annonce ? Son auteur sera prévenu par e-mail.')) return;
        stagesApi({ action: 'moderer', id: a.id, choix: q });
      };
    });
  }

  // ── Qui utilise quoi : par où chaque personne est entrée, ce qu'elle est, si elle est passée d'une partie à l'autre, quoi lui proposer ──
  var PARCOURS = { logiciel: 'Logiciel seulement', carriere: 'Carrière seulement', logiciel_carriere: 'Logiciel, puis carrière', carriere_logiciel: 'Carrière, puis logiciel', rien: 'Aucune partie ouverte' },
    PROFILS = { entreprise: 'Entreprises', comptable: 'Cabinets comptables', equipe: 'Membres d’une équipe', recruteur: 'Recruteurs', candidat: 'Candidats' }, UN = { entreprise: 'Entreprise', comptable: 'Cabinet comptable', equipe: 'Membre d’équipe', recruteur: 'Recruteur', candidat: 'Candidat' },
    ETATS = { actif: 'Actif', endormi: 'Inactif depuis 30 jours', rien_cree: 'N’a rien créé', non_confirme: 'E-mail non confirmé' },
    SUITES = { proposer_logiciel: 'Lui proposer le logiciel', proposer_recrutement: 'Lui parler du recrutement', aider: 'L’aider à démarrer', relancer: 'La relancer', confirmer: 'E-mail à confirmer' }, AIDE = { proposer_logiciel: 'Recrute, mais ne facture pas encore ici', proposer_recrutement: 'Utilise le logiciel, n’a jamais recruté', aider: 'Compte ouvert, rien créé', relancer: 'Plus vue depuis 30 jours', confirmer: 'N’a pas cliqué sur le lien reçu' }, _f = { parcours: '', profil: '', suite: '' };
  async function renderUsage() {
    var z = document.getElementById('ad-usage'), l = null; if (!z) return;
    try { var r = await appel('admin_inscrits_usage'); if (r.ok) l = await r.json(); } catch (x) {}
    if (!Array.isArray(l) || (l.length && !l[0].parcours)) { z.innerHTML = '<div class="cx-bloc"><h3>Qui utilise quoi</h3><div class="cx-note">Lancez le SQL 083 dans Supabase, puis revenez ici.</div></div>'; ranger(); return; }
    l = l.filter(function (x) { return !x.interne; }); // votre propre compte n'est pas compté
    ['aider', 'confirmer', 'proposer_logiciel', 'relancer'].forEach(function (k) { _afaire[k] = l.filter(function (x) { return x.suite === k; }).length; });
    aTraiter();
    var jour = function (d) { return d ? new Date(d).toLocaleDateString('fr-FR') : ''; }, pl = function (n, un, des) { return n ? n + ' ' + (n > 1 ? des : un) : ''; };
    var faits = function (x) { return [pl(x.documents, 'élément dans le logiciel', 'éléments dans le logiciel'), pl(x.clients_suivis, 'client suivi', 'clients suivis'), pl(x.offres, 'offre', 'offres'), pl(x.recherches, 'recherche', 'recherches'), pl(x.messages, 'message', 'messages'), pl(x.cv, 'CV', 'CV'), pl(x.alertes, 'alerte', 'alertes')].filter(Boolean).join(', '); };
    var garde = function (x, sauf) { return (sauf === 'parcours' || !_f.parcours || x.parcours === _f.parcours) && (sauf === 'profil' || !_f.profil || x.profils.indexOf(_f.profil) >= 0) && (sauf === 'suite' || !_f.suite || x.suite === _f.suite); };
    var choix = function (k, titre, m) { return '<label style="display:block;margin:12px 0 0;font-weight:600">' + titre + '<select data-f="' + k + '" style="display:block;width:100%;min-height:44px;margin-top:6px"><option value="">Tous</option>' + Object.keys(m).map(function (c) { return '<option value="' + c + '"' + (_f[k] === c ? ' selected' : '') + '>' + e(m[c]) + ' (' + l.filter(function (x) { return garde(x, k) && (k === 'profil' ? x.profils.indexOf(c) >= 0 : x[k] === c); }).length + ')</option>'; }).join('') + '</select></label>'; };
    var ligne = function (t, aide, n) { return '<div class="ad-ligne"><span>' + e(t) + (aide ? '<br><small>' + e(aide) + '</small>' : '') + '</span><b>' + nb(n) + '</b></div>'; };
    var dessiner = function () {
      var v = l.filter(function (x) { return garde(x); }), h = '<div class="cx-bloc"><h3>Qui utilise quoi</h3>';
      Object.keys(PARCOURS).forEach(function (k) { h += ligne(PARCOURS[k], '', l.filter(function (x) { return x.parcours === k; }).length); });
      h += '</div><div class="cx-bloc"><h3>À faire</h3>'; Object.keys(SUITES).forEach(function (k) { h += ligne(SUITES[k], AIDE[k], l.filter(function (x) { return x.suite === k; }).length); });
      h += '</div><div class="cx-bloc"><h3>Voir les personnes</h3>' + choix('parcours', 'Parcours', PARCOURS) + choix('profil', 'Profil', PROFILS) + choix('suite', 'À faire', SUITES) + '<div class="cx-note" style="margin:12px 0 4px">' + (v.length > 1 ? v.length + ' personnes' : v.length + ' personne') + '</div>';
      v.slice(0, 100).forEach(function (x) { var f = faits(x); h += '<div class="ad-ligne"><span style="min-width:0;overflow-wrap:anywhere"><b>' + e(x.nom || x.email) + '</b>' + (x.nom ? '<br><small>' + e(x.email) + '</small>' : '') + '<br><small>' + e((x.profils.map(function (p) { return UN[p]; }).join(' et ') || 'Profil inconnu') + '. ' + PARCOURS[x.parcours] + (x.passage_le ? ', passage le ' + jour(x.passage_le) : '') + '. ' + ETATS[x.etat] + '.') + '</small>' + (f ? '<br><small>' + e(f) + '</small>' : '') + (x.suite ? '<br><small style="color:#1B5E4B;font-weight:600">' + e(SUITES[x.suite]) + '</small>' : '') + '</span><small style="text-align:right;white-space:nowrap">Inscrit le<br>' + e(jour(x.inscrit_le)) + '</small></div>'; });
      h += (v.length > 100 ? '<div class="cx-note">Les 100 plus récents sont affichés. Le fichier contient tout.</div>' : '') + '<button class="ad-maj" id="ad-usage-csv">Télécharger cette liste</button><div class="cx-note" style="margin-top:8px">Un CV fait sans compte ne peut pas être compté. Pour une campagne par e-mail, écrivez uniquement aux personnes qui acceptent vos nouveautés.</div></div>'; z.innerHTML = h;
      z.querySelectorAll('[data-f]').forEach(function (s) { s.onchange = function () { _f[s.dataset.f] = s.value; dessiner(); }; });
      ranger();
      document.getElementById('ad-usage-csv').onclick = function () {
        var c = function (t) { t = String(t == null ? '' : t); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
        var t = [['E-mail', 'Nom', 'Profil', 'Parcours', 'Passage le', 'État', 'À faire', 'Connexion', 'Inscrit le', 'Vu le', 'Logiciel depuis', 'Carrière depuis', 'Éléments logiciel', 'Clients suivis', 'Recherches', 'Offres', 'Messages', 'CV', 'Alertes', 'Accepte les nouveautés']].concat(v.map(function (x) { return [x.email, x.nom, x.profils.map(function (p) { return UN[p]; }).join(', '), PARCOURS[x.parcours], jour(x.passage_le), ETATS[x.etat], SUITES[x.suite] || '', x.connexion, jour(x.inscrit_le), jour(x.vu_le), jour(x.logiciel_debut), jour(x.carriere_debut), x.documents, x.clients_suivis, x.recherches, x.offres, x.messages, x.cv, x.alertes, x.nouveautes ? 'oui' : 'non']; }));
        var a = document.createElement('a'), u = URL.createObjectURL(new Blob(['\ufeff' + t.map(function (q) { return q.map(c).join(';'); }).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.href = u; a.download = 'tafir-inscrits.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      };
    };
    dessiner();
  }

  window.renderAdmin = async function () {
    var box = document.getElementById('ad-contenu'); if (!box) return;
    if (!window._estAdmin) { box.innerHTML = '<div class="cx-bloc"><div class="cx-vide">Cet écran est réservé à l’administrateur.</div></div>'; return; }
    if (_chargement) return;
    _chargement = true;
    box.innerHTML = '<div class="cx-bloc"><div class="cx-vide">Chargement…</div></div>';
    try {
      var r = await appel('admin_tableau_de_bord');
      if (!r.ok) throw new Error('refus');
      _donnees = await r.json();
    } catch (x) { _donnees = null; }
    _chargement = false;
    var sansChiffres = !_donnees; _donnees = _donnees || {};
    var u = _donnees.utilisateurs || {}, a = _donnees.activite || {}, p = _donnees.prospection || {}, g = _donnees.usage_jour || {}, i = _donnees.interet || {};
    var h = '<div class="ad-grille">' +
      tuile(u.total, 'Comptes créés', nb(u.confirmes) + ' confirmés') +
      tuile(u.sept_jours, 'Nouveaux (7 jours)', nb(u.trente_jours) + ' sur 30 jours') +
      tuile(a.entreprises_actives, 'Entreprises actives', 'au moins 1 facture') +
      tuile(a.factures_total, 'Factures créées', nb(a.factures_7j) + ' ces 7 jours') + '</div>';
    h += '<div class="cx-bloc"><h3>Inscriptions, 14 derniers jours</h3>' + barres(u.serie || [], '#1B5E4B') + '</div>';
    h += '<div class="cx-bloc"><h3>Factures créées, 14 derniers jours</h3>' + barres(a.serie || [], '#28706F') +
         '<div class="ad-ligne" style="margin-top:10px"><span>Devis (total)</span><b>' + nb(a.devis_total) + '</b></div>' +
         '<div class="ad-ligne"><span>Clients enregistrés (total)</span><b>' + nb(a.clients_total) + '</b></div></div>';
    h += '<div class="cx-bloc"><h3>Prospection par email</h3>' +
         liste(p, [['a_contacter', 'À contacter'], ['email_envoye', 'Email envoyé'], ['repondu', 'Ont répondu'], ['interesse', 'Intéressés'], ['refus', 'Retirés (refus ou adresse inexistante)']]) + '</div>';
    h += '<div class="cx-bloc"><h3>Usage aujourd’hui</h3>' +
         liste(g, [['dictee', 'Dictées'], ['lecture', 'Lectures de documents'], ['rapport', 'Rapports'], ['email', 'Emails envoyés depuis l’application']]) + '</div>';
    h += '<div class="cx-bloc"><h3>Intérêt pour les connecteurs</h3>' +
         liste(i, [['odoo', 'Odoo'], ['sage', 'Sage'], ['sap', 'SAP'], ['d365', 'Dynamics 365'], ['autre', 'Autre']]) +
         '<div class="cx-note" style="margin-top:8px">Seulement les personnes ayant demandé à être prévenues.</div></div>';
    if (sansChiffres) h = '<div class="cx-bloc"><h3>Chiffres</h3><div class="cx-note">Impossible de charger les chiffres. Vérifiez votre connexion, puis touchez Actualiser.</div></div>';
    _afaire = {};
    box.innerHTML = '<div class="ad-onglets">' + Object.keys(ONGLETS).map(function (k) { return '<button class="ftab" data-onglet="' + k + '">' + ONGLETS[k] + '</button>'; }).join('') + '</div><div id="ad-resume"></div><div id="ad-afaire"></div><div id="ad-journal"></div><div id="ad-usage"></div><div id="ad-stages"></div>' + h + '<div id="ad-acces"></div><button class="ad-maj" onclick="renderAdmin()">Actualiser</button>';
    box.querySelectorAll('[data-onglet]').forEach(function (b) { b.onclick = function () { ouvrirOnglet(b.dataset.onglet); }; });
    ranger();
    renderJournal();
    renderUsage();
    renderStages();
  };

  if (typeof enregistrerModule === 'function') {
    enregistrerModule({ id: 'admin', groupe: 'Compte', libelle: 'Administration', icone: 'chart-column', ecran: 'admin', visible: function () { return window._estAdmin === true; } });
  }
})();

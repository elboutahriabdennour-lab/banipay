// Tafir — compte.js : compte de la partie « Stages et emplois » (Google, ou e-mail et mot de passe). C'est le même compte que pour les factures.
(function () {
  var URL_B = 'https://samojsvlfcrhdpspngsp.supabase.co';
  // Clé publique « anon » : déjà visible dans le site, ce n'est pas un secret.
  var CLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhbW9qc3ZsZmNyaGRwc3BuZ3NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyODEwNTgsImV4cCI6MjA5Nzg1NzA1OH0.ulmUmEysD4BYZDFAtWADteuw6UUKwFCkD9ebLxoZS9w';
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) URL_B = 'http://localhost:8801';
  var RETOUR = 'tafir_retour_carriere';
  function lireJ(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function poser(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} }
  // La session de cette partie est à part. À défaut, celle de l'application de factures est reprise, si la personne a choisi d'y rester connectée.
  function lire() {
    var s = lireJ('tafir_compte'); if (s && s.t && s.u) return s;
    try { if (localStorage.getItem('bp_remember_v2') === '1' && localStorage.getItem('bp_t')) { var u = lireJ('bp_u'); if (u && u.email) return { t: localStorage.getItem('bp_t'), r: localStorage.getItem('bp_r'), u: u, app: true }; } } catch (e) {}
    return null;
  }
  function ecrire(d, app) {
    if (app) { poser('bp_t', d.access_token); if (d.refresh_token) poser('bp_r', d.refresh_token); if (d.user) poser('bp_u', d.user); }
    else poser('tafir_compte', { t: d.access_token, r: d.refresh_token, u: { id: d.user.id, email: d.user.email, user_metadata: { nom: nomDe(d.user) } } });
  }
  function nomDe(u) { var m = (u && u.user_metadata) || {}; return String(m.nom || m.given_name || m.full_name || m.name || '').slice(0, 80); }
  function contenu(t) { try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return {}; } }
  async function appel(chemin, corps, jeton, methode) {
    var r, d = {};
    try { r = await fetch(URL_B + '/auth/v1/' + chemin, { method: methode || 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + (jeton || CLE), 'Content-Type': 'application/json' }, body: corps ? JSON.stringify(corps) : undefined }); d = await r.json().catch(function () { return {}; }); }
    catch (e) { return { ko: 'Connexion impossible. Vérifiez votre réseau puis réessayez.', reseau: true }; }
    if (r.ok) return d;
    var m = String(d.error_code || '') + ' ' + String(d.msg || d.message || d.error_description || d.error || '');
    return { statut: r.status, attente: /not.confirmed/i.test(m), ko: /invalid.*credentials/i.test(m) ? 'E-mail ou mot de passe incorrect.' : /not.confirmed/i.test(m) ? 'Votre adresse n\'est pas encore confirmée. Ouvrez l\'e-mail reçu et cliquez sur le lien.' : r.status === 429 || /rate.limit/i.test(m) ? 'Trop de demandes pour le moment. Continuez avec Google, ou réessayez dans une heure.' : /already/i.test(m) ? 'Un compte existe déjà avec cette adresse. Connectez-vous.' : /same.password/i.test(m) ? 'Choisissez un mot de passe différent de l\'ancien.' : /password/i.test(m) ? 'Choisissez un mot de passe plus difficile à deviner.' : /email/i.test(m) ? 'Vérifiez votre adresse e-mail.' : 'Un problème est survenu. Réessayez.' };
  }
  var encours = null;
  // Session prête à l'emploi (renouvelée si besoin), ou null.
  function session() { return encours || (encours = (async function () {
    var s = lire(); if (!s) return null;
    if ((contenu(s.t).exp || 0) * 1000 > Date.now() + 60000) return s;
    var d = s.r ? await appel('token?grant_type=refresh_token', { refresh_token: s.r }) : { ko: 1 };
    if (d.access_token && d.user) { ecrire(d, s.app); return lire(); }
    if (!d.reseau && d.statut !== 429 && !(d.statut >= 500)) oublier(s.app);
    return null;
  })().finally(function () { encours = null; })); }
  function oublier(app) { poser('tafir_compte', null); if (app) ['bp_t', 'bp_r', 'bp_u', 'bp_remember_v2'].forEach(function (k) { poser(k, null); }); }
  function interne(u) { return typeof u === 'string' && /^\/carriere(\/[a-z0-9\/._-]*)?(\?[^#]*)?(#[a-z0-9-]*)?$/i.test(u) ? u : ''; }
  // Google et les e-mails ramènent à app.html, seule adresse déjà autorisée ; app.html renvoie ensuite ici.
  function noterRetour(u) { poser(RETOUR, { u: interne(u), quand: Date.now() }); }
  function adresseRetour() { return encodeURIComponent(location.origin + '/app.html'); }
  function dansAppli() { var m = /(Instagram|FBAN|FBAV|FB_IAB|Messenger|WhatsApp|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp)/i.exec(navigator.userAgent || ''); return !!m; }

  var G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  var JETABLE = /@(?:[^@]*\.)?(?:yopmail|mailinator|guerrillamail|sharklasers|grr\.la|10minutemail|tempmail|temp-mail|throwawaymail|trashmail|getnada|maildrop|dispostable|mohmal|emailondeck|fakeinbox|tempr\.email|mintemail|moakt|mail\.tm|1secmail|minuteinbox|burnermail|spamgourmet)(?:\.|$)/i;
  // Encart « Connectez-vous » : prend la place d'une action réservée aux comptes.
  function porte(titre, texte, u, pour) {
    var d = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p'), a = document.createElement('a'); d.className = 'porte-compte'; h.textContent = titre; p.textContent = texte; d.append(h, p);
    if (!dansAppli()) { var b = document.createElement('button'), t = document.createElement('span'); b.type = 'button'; b.className = 'b c google'; b.innerHTML = G; t.textContent = 'Continuer avec Google'; b.append(t); b.onclick = function () { b.disabled = true; t.textContent = 'Ouverture de Google…'; window.TafirCompte.google(u); }; d.append(b); }
    a.className = 'b' + (dansAppli() ? '' : ' c'); a.href = window.TafirCompte.lien(u, pour); a.textContent = 'Utiliser mon e-mail'; d.append(a); return d;
  }

  // Onglets d'une page personnelle : un sujet à la fois. liste = [identifiant, titre, nombre, contenu].
  function onglets(liste, debut) {
    var z = document.createElement('div'), m = document.createElement('div'); m.className = 'ong'; m.setAttribute('role', 'tablist'); z.append(m);
    var ouvrir = function (k) { liste.forEach(function (x) { var o = x[0] === k; x.b.setAttribute('aria-selected', o); x.b.tabIndex = o ? 0 : -1; x[3].hidden = !o; }); };
    liste.forEach(function (x, i) { var b = x.b = document.createElement('button'); b.type = 'button'; b.id = 'ong-' + x[0]; b.setAttribute('role', 'tab'); b.append(x[1]); if (x[2]) { var n = document.createElement('span'); n.textContent = x[2]; b.append(n); } b.onclick = function () { ouvrir(x[0]); }; b.onkeydown = function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { var y = liste[(i + d + liste.length) % liste.length]; ouvrir(y[0]); y.b.focus(); } }; x[3].setAttribute('role', 'tabpanel'); x[3].setAttribute('aria-labelledby', b.id); m.append(b); z.append(x[3]); });
    ouvrir(debut || liste[0][0]); z.ouvrir = ouvrir; return z;
  }

  // Type du compte, demandé une fois par page. « libre » : aucune restriction (administrateur, ou réponse impossible).
  var leType = null;
  async function demanderType(choix) {
    try { var s = await session(); if (!s) return { libre: true }; var r = await fetch('/api/stages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.t }, body: JSON.stringify({ action: 'type', choix: choix || '' }) }); return r.ok ? await r.json() : { libre: true }; } catch (e) { return { libre: true }; }
  }
  // Action réservée à un autre type de compte : il faut une autre adresse.
  function autreCompte(type, u) {
    var cand = type === 'candidat', d = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p'), b = document.createElement('button'), a = document.createElement('a'); d.className = 'porte-compte autre-compte';
    h.textContent = 'Vous êtes connecté avec un compte ' + type; p.textContent = 'Une adresse e-mail sert à un seul type de compte. Pour ' + (cand ? 'recruter' : 'chercher un poste') + ', créez un compte ' + (cand ? 'entreprise' : 'candidat') + ' avec une autre adresse.';
    b.type = 'button'; b.className = 'b'; b.textContent = 'Utiliser une autre adresse'; b.onclick = async function () { b.disabled = true; await window.TafirCompte.sortir(); location.href = window.TafirCompte.lien(u, cand ? 'recruteur' : 'candidat'); };
    a.className = 'b c'; a.href = '/carriere/compte.html'; a.textContent = 'Revenir à mon espace'; d.append(h, p, b, a); return d;
  }

  window.TafirCompte = {
    type: function (choix) { if (choix) leType = null; return leType || (leType = demanderType(choix)); }, autreCompte: autreCompte,
    // Administrateur : ouvre le CV d'une candidature, si le candidat l'a accepté. Rend un message en cas de refus.
    adminCv: async function (id) {
      var w = window.open('', '_blank'), x = null; try { var s = await session(), r = s && await fetch(URL_B + '/rest/v1/rpc/stage_admin_cv', { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id }) }); x = r && r.ok ? await r.json() : null; } catch (e) {}
      if (!x || !x.contenu) { if (w) w.close(); return 'Ce CV n\'est pas disponible. Le candidat a pu retirer son accord.'; }
      var o = atob(x.contenu), q = new Uint8Array(o.length); for (var i = 0; i < o.length; i++) q[i] = o.charCodeAt(i); var u = URL.createObjectURL(new Blob([q], { type: 'application/pdf' }));
      if (w) w.location.href = u; else { var a = document.createElement('a'); a.href = u; a.download = x.nom; document.body.append(a); a.click(); a.remove(); } setTimeout(function () { URL.revokeObjectURL(u); }, 6e5); return '';
    },
    // Administrateur : résultats des publicités. null si le SQL 099 n'est pas encore lancé.
    adminBase: async function (nom, args) { try { var s = await session(), r = s && await fetch(URL_B + '/rest/v1/rpc/' + nom, { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }); return r && r.ok ? await r.json() : null; } catch (e) { return null; } },
    adminPub: async function () { try { var s = await session(), r = s && await fetch(URL_B + '/rest/v1/rpc/stage_admin_pub', { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: '{}' }); return r && r.ok ? await r.json() : null; } catch (e) { return null; } },
    // Vrai si ce compte ne peut pas faire l'action. voulu : 'candidat' ou 'pro'.
    refuse: function (x, voulu) { return !!(x && !x.libre && x.type && (x.type === 'candidat') !== (voulu === 'candidat')); },
    porte: porte, onglets: onglets, G: G, jetable: function (e) { return JETABLE.test(e); },
    session: session, connecte: function () { return !!lire(); }, nom: nomDe, interne: interne, dansAppli: dansAppli,
    lien: function (u, pour) { return '/carriere/compte.html' + (u ? '?retour=' + encodeURIComponent(u) + (pour ? '&pour=' + pour : '') : ''); },
    google: function (u) { noterRetour(u); location.href = URL_B + '/auth/v1/authorize?provider=google&prompt=select_account&redirect_to=' + adresseRetour(); },
    creer: async function (email, mdp, u) {
      noterRetour(u); var d = await appel('signup?redirect_to=' + adresseRetour(), { email: email, password: mdp, data: { origine: 'carriere' } });
      if (d.ko) return d;
      if (d.access_token) { ecrire(d); return { connecte: true }; }
      var x = d.user || d; if (x.identities && !x.identities.length) return { ko: 'Un compte existe déjà avec cette adresse. Connectez-vous.', existe: true };
      return { ok: true };
    },
    renvoyer: function (email) { return appel('resend?redirect_to=' + adresseRetour(), { type: 'signup', email: email }); },
    entrer: async function (email, mdp) { var d = await appel('token?grant_type=password', { email: email, password: mdp }); if (d.access_token && d.user) { ecrire(d); return { connecte: true }; } return d.ko ? d : { ko: 'Un problème est survenu. Réessayez.' }; },
    oubli: function (email, u) { noterRetour(u); return appel('recover?redirect_to=' + adresseRetour(), { email: email }); },
    // Retour de Google ou d'un lien reçu par e-mail.
    accueillir: async function (jeton, renouvellement) {
      var u = await appel('user', null, jeton, 'GET'); if (u.ko || !u.id || !u.email) return { ko: u.reseau ? u.ko : 'La connexion n\'a pas abouti. Réessayez.' };
      ecrire({ access_token: jeton, refresh_token: renouvellement, user: u });
      var n = lireJ(RETOUR) || {}; poser(RETOUR, null);
      return { connecte: true, retour: Date.now() - (n.quand || 0) < 36e5 ? interne(n.u) : '' };
    },
    motDePasse: async function (mdp) { var s = await session(); return s ? appel('user', { password: mdp }, s.t, 'PUT') : { ko: 'Ce lien a expiré. Demandez-en un nouveau.' }; },
    // Note sur le compte, une seule fois, que la partie carrière a été utilisée (la date seulement).
    marquer: async function (k) {
      try { var s = await session(); if (!s || (k === 'carriere_le' && s.app)) return; var c = 'tafir_marque_' + k, x = lire(), id = (x && x.u && x.u.id) || ''; if (localStorage.getItem(c) === (id || '1')) return; var d = {}; d[k] = new Date().toISOString(); var r = await appel('user', { data: d }, s.t, 'PUT'); if (!r.ko) poser(c, id || '1'); } catch (e) {}
    },
    // Passer au logiciel de factures avec le même compte, sans se reconnecter. Le nom et la ville déjà donnés servent à remplir le profil.
    // Chiffres et candidatures : la base répond seulement à un administrateur, null pour tous les autres.
    adminTout: async function () {
      try { var s = await session(); if (!s) return null; var r = await fetch(URL_B + '/rest/v1/rpc/admin_carriere', { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: '{}' }), d = r.ok ? await r.json() : null; return d && Array.isArray(d.annonces) ? d : null; } catch (e) { return null; }
    },
    // Vrai seulement pour un administrateur de Tafir. La base décide, pas cette page.
    admin: async function () {
      try { var s = await session(); if (!s) return false; var r = await fetch(URL_B + '/rest/v1/rpc/est_admin', { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: '{}' }); return r.ok && (await r.json()) === true; } catch (e) { return false; }
    },
    versLogiciel: async function (nom, ville, page) {
      if (window.tafirPassage) window.tafirPassage('logiciel');
      var s = await session(); if (!s) { location.href = page || '/app.html'; return; }
      if (nom) poser('tafir_vers_logiciel', { nom: String(nom).slice(0, 120), ville: String(ville || '').slice(0, 60), email: s.u.email, quand: Date.now() });
      if (!s.app) {
        var autre = lireJ('bp_u'); if (localStorage.getItem('bp_remember_v2') === '1' && autre && autre.email && autre.email !== s.u.email && !confirm('Le logiciel est déjà ouvert avec ' + autre.email + '. L\'ouvrir avec ' + s.u.email + ' à la place ?')) return;
        var u = await appel('user', null, s.t, 'GET'); if (u.ko || !u.id) { location.href = page || '/app.html'; return; }
        poser('bp_t', s.t); poser('bp_r', s.r); poser('bp_u', u); poser('bp_remember_v2', '1'); poser('tafir_compte', null); // une seule session : sinon les deux s'annulent
      }
      location.href = page || '/app.html';
    },
    sortir: async function () { var s = lire(); var l = lireJ('tafir_cv'); if (Array.isArray(l) && l.some(function (c) { return c && c.compte; })) poser('tafir_cv', l.filter(function (c) { return c && !c.compte; })); // les CV du compte ne restent pas sur un appareil partagé
      if (s) { await appel('logout?scope=local', null, s.t); oublier(s.app); } }
  };
  if (/^\/carriere/.test(location.pathname) && lire()) setTimeout(function () { window.TafirCompte.marquer('carriere_le'); }, 1500);
})();

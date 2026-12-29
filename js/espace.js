// Tafir — espace.js : page « Mon compte » de la partie Stages et emplois.
(function () {
  var z = document.getElementById('compte-app'), T = window.TafirCompte, retour = T.interne(new URLSearchParams(location.search).get('retour') || '');
  function el(t, x, c) { var e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }
  function bt(x, c, f) { var b = el('button', x, 'b ' + c); b.type = 'button'; b.onclick = function () { f(b); }; return b; }
  function lien(x, u, c) { var a = el('a', x, c); a.href = u; return a; }
  function etape(n) { try { window.va('pageview', { route: '/etape/' + n, path: '/etape/' + n }); } catch (e) {} }
  function tete(titre, sous) { document.getElementById('c-titre').textContent = titre; document.getElementById('c-sous').textContent = sous; }
  function msg() { var p = el('p', '', 'st-msg'); p.setAttribute('role', 'status'); p.dire = function (t, ko) { p.textContent = t; p.className = 'st-msg ' + (ko ? 'ko' : 'ok'); }; return p; }
  function champ(id, texte, type, auto) { var l = el('label', texte), i = el('input'); l.htmlFor = i.id = id; i.type = type; i.autocomplete = auto; i.maxLength = 160; return [l, i]; }
  var mailOk = function (e) { return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(e); };
  var mdpKo = function (m) { return m.length < 8 || !/[A-Z]/.test(m) || !/[0-9]/.test(m) ? 'Mot de passe : 8 caractères au moins, avec une majuscule et un chiffre.' : ''; };
  function apres(u) { if (u || retour) location.replace(u || retour); else espace(); }
  var G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

  // Créer un compte ou se connecter
  function entree(mode, alerte, adresse) {
    var neuf = mode !== 'entrer', c = el('div', null, 'large acces'), f = el('form', null, 'boite'), p = msg(); f.noValidate = true;
    tete(neuf ? 'Créez votre compte' : 'Connectez-vous', 'Gratuit. Vos annonces, vos messages et vos alertes au même endroit.');
    var s = el('div', null, 'seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Créer un compte ou se connecter');
    [['Créer un compte', 'creer'], ['Se connecter', 'entrer']].forEach(function (x) { var b = el('button', x[0]); b.type = 'button'; b.setAttribute('aria-pressed', String(x[1] === (neuf ? 'creer' : 'entrer'))); b.onclick = function () { entree(x[1], '', i[1].value); }; s.append(b); });
    f.append(s);
    if (T.dansAppli()) f.append(el('p', 'Vous êtes dans une application. Pour utiliser Google, ouvrez cette page dans Chrome ou Safari. Avec un e-mail, vous pouvez continuer ici.', 'st-aide'));
    else { var g = bt('', 'c google', function (b) { b.disabled = true; b.lastChild.textContent = 'Ouverture de Google…'; T.google(retour); }); g.innerHTML = G; g.append(el('span', 'Continuer avec Google')); f.append(g, el('p', 'ou avec votre e-mail', 'ou-mail')); }
    var i = champ('c-email', 'E-mail', 'email', 'email'), m = champ('c-mdp', 'Mot de passe', 'password', neuf ? 'new-password' : 'current-password'); i[1].value = adresse || '';
    var voir = el('button', 'Afficher', 'voir'); voir.type = 'button'; voir.onclick = function () { var c = m[1].type === 'password'; m[1].type = c ? 'text' : 'password'; voir.textContent = c ? 'Masquer' : 'Afficher'; };
    var bloc = el('div', null, 'mdp'); bloc.append(m[1], voir); f.append(i[0], i[1], m[0], bloc);
    if (neuf) f.append(el('p', '8 caractères au moins, avec une majuscule et un chiffre.', 'st-aide'));
    var ok = el('button', neuf ? 'Créer mon compte' : 'Me connecter', 'b'); ok.type = 'submit'; f.append(ok, p);
    if (alerte) p.dire(alerte, true);
    if (!neuf) { var o = el('button', 'Mot de passe oublié ?', 'texte-b'); o.type = 'button'; o.onclick = async function () { var e = i[1].value.trim(); if (!mailOk(e)) return p.dire('Écrivez d\'abord votre e-mail.', true); o.disabled = true; var r = await T.oubli(e, retour); o.disabled = false; p.dire(r.ko || 'Si un compte existe avec cette adresse, un lien vient de partir. Regardez aussi les indésirables.', !!r.ko); }; f.append(o); }
    var acc = el('p', null, 'st-aide accord'); acc.append(neuf ? 'En créant un compte, vous confirmez avoir 18 ans ou plus et vous acceptez les ' : 'En continuant avec Google pour la première fois, vous confirmez avoir 18 ans ou plus et vous acceptez les ', lien('conditions d\'utilisation', '/carriere/conditions.html'), ' et la ', lien('politique de confidentialité', '/legal.html#stages'), '.'); f.append(acc);
    f.onsubmit = async function (ev) {
      ev.preventDefault(); var e = i[1].value.trim(), w = m[1].value;
      if (!mailOk(e)) { i[1].focus(); return p.dire('Vérifiez votre adresse e-mail.', true); }
      if (neuf && mdpKo(w)) { m[1].focus(); return p.dire(mdpKo(w), true); } if (!w) return p.dire('Écrivez votre mot de passe.', true);
      ok.disabled = true; p.dire(neuf ? 'Création en cours…' : 'Connexion en cours…');
      var r = neuf ? await T.creer(e, w, retour) : await T.entrer(e, w); ok.disabled = false;
      if (r.existe) return entree('entrer', r.ko, e); if (r.attente) return attente(e, r.ko); if (r.ko) return p.dire(r.ko, true);
      if (r.connecte) { etape(neuf ? 'carriere-compte' : 'carriere-connexion'); return apres(); }
      etape('carriere-compte'); attente(e);
    };
    var d = el('div', null, 'pourquoi'), u = el('ul', null, 'conseils'); d.append(el('h2', 'Ce que le compte change'));
    ['Vous publiez sans e-mail de confirmation à chaque annonce.', 'Vous retrouvez vos annonces et les messages reçus.', 'Vous gérez vos alertes.', 'Le même compte sert aux factures et devis de Tafir.'].forEach(function (x) { u.append(el('li', x)); }); d.append(u);
    var sans = el('p', null, 'st-aide'); sans.append('Vous préférez sans compte ? ', lien('Publiez directement', retour || '/carriere/publier.html'), ', avec une confirmation par e-mail.'); d.append(sans);
    c.append(f, d); z.replaceChildren(c);
  }
  function attente(e, t) {
    tete('Regardez vos e-mails', 'Il reste un clic pour ouvrir votre compte.'); var c = el('div', null, 'large ges simple'), p = msg(), d = el('div', null, 'duo');
    c.append(el('p', t || 'Un lien vient de partir à ' + e + '. Cliquez dessus pour confirmer votre adresse.', 'etat'), el('p', 'Rien reçu après quelques minutes ? Regardez dans les indésirables. Avec Google, il n\'y a pas d\'e-mail à confirmer.'));
    d.append(bt('Renvoyer l\'e-mail', 'c', async function (b) { b.disabled = true; var r = await T.renvoyer(e); b.disabled = false; p.dire(r.ko || 'E-mail renvoyé.', !!r.ko); }), bt('Revenir à la connexion', 'c', function () { entree('entrer', '', e); })); c.append(d, p); z.replaceChildren(c);
  }
  function nouveauMdp() {
    tete('Nouveau mot de passe', 'Choisissez-le, puis vous entrez dans votre compte.'); var c = el('div', null, 'large acces'), f = el('form', null, 'boite'), m = champ('c-mdp', 'Nouveau mot de passe', 'password', 'new-password'), p = msg(), ok = el('button', 'Enregistrer', 'b'); ok.type = 'submit'; f.noValidate = true;
    f.append(m[0], m[1], el('p', '8 caractères au moins, avec une majuscule et un chiffre.', 'st-aide'), ok, p);
    f.onsubmit = async function (e) { e.preventDefault(); if (mdpKo(m[1].value)) return p.dire(mdpKo(m[1].value), true); ok.disabled = true; var r = await T.motDePasse(m[1].value); ok.disabled = false; if (r.ko) return p.dire(r.ko, true); apres(); }; c.append(f); z.replaceChildren(c);
  }

  // Mon compte
  async function serveur(s, corps) {
    var r, d = {}; try { r = await fetch('/api/stages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.t }, body: JSON.stringify(corps) }); d = await r.json(); } catch (e) { return { erreur: 'Connexion impossible. Vérifiez votre réseau puis réessayez.' }; }
    return r.ok ? d : { erreur: d.erreur || 'Un problème est survenu. Réessayez.', statut: r.status };
  }
  var ETAT = { a_confirmer: 'À confirmer', a_valider: 'En relecture', publiee: 'En ligne', fermee: 'Fermée', refusee: 'Non publiée', expiree: 'Terminée' };
  function dit(n, un, des) { return n + ' ' + (n > 1 ? des : un); }
  async function espace() {
    var s = await T.session(); if (!s) return entree('entrer');
    var nom = T.nom(s.u).split(' ')[0]; tete(nom ? 'Bonjour ' + nom : 'Mon compte', s.u.email);
    var c = el('div', null, 'large ges'); c.append(el('p', 'Chargement…', 'etat')); z.replaceChildren(c);
    var r = await serveur(s, { action: 'compte' });
    if (r.statut === 401) { await T.sortir(); return entree('entrer', 'Votre connexion a expiré. Reconnectez-vous.'); }
    c.replaceChildren(); var p = msg();
    var pub = el('div', null, 'duo'); pub.append(lien('Publier une recherche', '/carriere/publier.html?type=demande', 'b'), lien('Publier une offre', '/carriere/publier.html?type=offre', 'b c')); c.append(pub);
    if (r.erreur) { var q = el('div', null, 'bloc'); q.append(el('p', r.erreur, 'st-msg ko'), bt('Réessayer', 'c', espace)); c.append(q); }
    else {
      var a = el('section', null, 'bloc'); a.append(el('h2', 'Mes annonces')); c.append(a);
      if (!r.annonces.length) a.append(el('p', 'Vous n\'avez pas encore d\'annonce. Une fois publiée, elle apparaît ici avec les correspondances.', 'st-aide'));
      var mes = [];
      r.annonces.forEach(function (x) {
        var l = lien('', '/carriere/gerer.html#' + x.jeton, 'ma-ligne'), g = el('span'); g.append(el('b', x.titre), el('span', [x.sens === 'offre' ? 'Offre' : 'Recherche', x.ville, x.statut === 'publiee' ? dit(x.matchs, 'correspondance', 'correspondances') : ''].filter(Boolean).join(', ')));
        l.append(g, el('em', ETAT[x.statut] || '', 'st-' + x.statut)); a.append(l); x.messages.forEach(function (k) { mes.push([x, k]); });
      });
      var b = el('section', null, 'bloc'); b.append(el('h2', 'Messages reçus')); c.append(b); mes.sort(function (x, y) { return new Date(y[1].le) - new Date(x[1].le); });
      if (!mes.length) b.append(el('p', 'Aucun message pour l\'instant.', 'st-aide'));
      mes.forEach(function (x) { var k = x[1], d = el('article', null, 'mot'); d.append(el('b', k.nom), el('p', 'Pour « ' + x[0].titre + ' », le ' + new Date(k.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), 'st-aide'), el('p', k.message, 'corps-mot'), lien('Répondre à ' + k.email, 'mailto:' + encodeURIComponent(k.email).replace('%40', '@') + '?subject=' + encodeURIComponent('Votre message pour « ' + x[0].titre + ' »'))); b.append(d); });
      var e = el('section', null, 'bloc'); e.append(el('h2', 'Mes alertes')); c.append(e);
      r.alertes.forEach(function (x) { var l = lien('', '/carriere/alertes.html#' + x.jeton, 'ma-ligne'), g = el('span'); g.append(el('b', x.sens === 'entreprise' ? 'Nouveaux profils' : 'Nouvelles offres'), el('span', (x.metier || 'Tous les métiers') + ', ' + (x.ville || 'toutes les villes'))); l.append(g, el('em', 'Active', 'st-publiee')); e.append(l); });
      if (!r.alertes.length) { var n = el('p', null, 'st-aide'); n.append('Aucune alerte. ', lien('Être prévenu des offres', '/carriere/candidats#alertes'), ' ou ', lien('des nouveaux profils', '/carriere/entreprises#alertes'), '.'); e.append(n); }
    }
    var cv = el('section', null, 'bloc'), nb = 0; try { var v = JSON.parse(localStorage.getItem('tafir_cv') || 'null'); nb = (Array.isArray(v) ? v : (v && v.cvs) || []).length; } catch (e) {}
    cv.append(el('h2', 'Mes CV'), el('p', (nb ? dit(nb, 'CV enregistré', 'CV enregistrés') + ' sur cet appareil. ' : '') + 'Vos CV restent sur votre appareil : ils ne sont pas envoyés à Tafir et n\'apparaissent pas sur un autre téléphone ou ordinateur.', 'st-aide'), lien(nb ? 'Ouvrir mes CV' : 'Créer un CV', '/carriere/cv.html', 'b c')); c.append(cv);
    var f = el('section', null, 'bloc'); f.append(el('h2', 'Mon compte')); var d = el('div', null, 'duo');
    d.append(bt('Me déconnecter', 'c', async function (b) { b.disabled = true; await T.sortir(); location.replace('/carriere'); }));
    if (!r.erreur && (r.annonces.length || r.alertes.length)) d.append(bt('Effacer mes annonces et mes alertes', 'r', async function (b) { if (!confirm('Effacer toutes vos annonces, les messages reçus et vos alertes ? C\'est définitif.')) return; b.disabled = true; var x = await serveur((await T.session()) || s, { action: 'compte_effacer' }); if (x.erreur) { b.disabled = false; return p.dire(x.erreur, true); } espace(); }));
    var sup = el('p', null, 'st-aide'); sup.append('Pour supprimer le compte lui-même, écrivez à ', lien('contact@tafir.fr', 'mailto:contact@tafir.fr?subject=Supprimer%20mon%20compte'), ' depuis cette adresse. Le compte sert aussi aux factures, si vous les utilisez.'); f.append(d, p, sup); c.append(f);
  }

  (async function () {
    var h = new URLSearchParams(location.hash.slice(1)), j = h.get('access_token'), ko = h.get('error') || h.get('error_code');
    if (j || ko) history.replaceState(null, '', location.pathname + location.search);
    if (j) { var r = await T.accueillir(j, h.get('refresh_token') || ''); if (r.ko) return entree('entrer', r.ko); etape('carriere-connexion'); if (r.retour) retour = r.retour; return h.get('type') === 'recovery' ? nouveauMdp() : apres(); }
    if (ko) return entree('entrer', /expired|invalid/i.test(h.get('error_code') + h.get('error_description')) ? 'Ce lien a expiré ou a déjà servi. Connectez-vous, ou demandez un nouveau lien.' : 'La connexion n\'a pas abouti. Réessayez, ou utilisez votre e-mail.');
    if (await T.session()) return espace();
    entree('creer');
  })();
})();

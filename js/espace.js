// Tafir — espace.js : page « Mon compte » de la partie Stages et emplois.
(function () {
  var z = document.getElementById('compte-app'), T = window.TafirCompte, retour = T.interne(new URLSearchParams(location.search).get('retour') || '');
  var pour = new URLSearchParams(location.search).get('pour');
  function el(t, x, c) { var e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }
  function bt(x, c, f) { var b = el('button', x, 'b ' + c); b.type = 'button'; b.onclick = function () { f(b); }; return b; }
  function lien(x, u, c) { var a = el('a', x, c); a.href = u; return a; }
  function etape(n) { try { window.va('pageview', { route: '/etape/' + n, path: '/etape/' + n }); } catch (e) {} }
  function tete(titre, sous) { document.getElementById('c-titre').textContent = titre; document.getElementById('c-sous').textContent = sous; document.getElementById('c-chiffres').hidden = true; }
  function msg() { var p = el('p', '', 'st-msg'); p.setAttribute('role', 'status'); p.dire = function (t, ko) { p.textContent = t; p.className = 'st-msg ' + (ko ? 'ko' : 'ok'); }; return p; }
  function champ(id, texte, type, auto) { var l = el('label', texte), i = el('input'); l.htmlFor = i.id = id; i.type = type; i.autocomplete = auto; i.maxLength = 160; return [l, i]; }
  var mailOk = function (e) { return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(e); };
  var mdpKo = function (m) { return m.length < 8 || !/[A-Z]/.test(m) || !/[0-9]/.test(m) ? 'Mot de passe : 8 caractères au moins, avec une majuscule et un chiffre.' : ''; };
  function apres(u) { if (u || retour) location.replace(u || retour); else espace(); }
  var G = T.G;

  // Créer un compte ou se connecter
  function entree(mode, alerte, adresse) {
    var neuf = mode !== 'entrer', c = el('div', null, 'large acces'), f = el('form', null, 'boite'), p = msg(); f.noValidate = true;
    tete(neuf ? 'Créez votre compte' + (pour === 'candidat' ? ' candidat' : pour === 'recruteur' ? ' recruteur' : '') : 'Connectez-vous', pour === 'candidat' ? 'Gratuit. Vous revenez ensuite à l\'offre pour postuler.' : pour === 'recruteur' ? 'Gratuit. Vous revenez ensuite au profil pour écrire au candidat.' : 'Gratuit. Vos annonces, vos messages et vos alertes au même endroit.');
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
      if (neuf && T.jetable(e)) { i[1].focus(); return p.dire('Les adresses temporaires ne sont pas acceptées. Utilisez votre vraie adresse.', true); }
      if (neuf && mdpKo(w)) { m[1].focus(); return p.dire(mdpKo(w), true); } if (!w) return p.dire('Écrivez votre mot de passe.', true);
      ok.disabled = true; p.dire(neuf ? 'Création en cours…' : 'Connexion en cours…');
      var r = neuf ? await T.creer(e, w, retour) : await T.entrer(e, w); ok.disabled = false;
      if (r.existe) return entree('entrer', r.ko, e); if (r.attente) return attente(e, r.ko); if (r.ko) return p.dire(r.ko, true);
      if (r.connecte) { etape(neuf ? 'carriere-compte' : 'carriere-connexion'); return apres(); }
      etape('carriere-compte'); attente(e);
    };
    var d = el('div', null, 'pourquoi'), u = el('ul', null, 'conseils'); d.append(el('h2', 'À quoi sert le compte'));
    ['Publier une recherche ou une offre.', 'Écrire à un candidat ou à un recruteur.', 'Télécharger vos CV, et les retrouver sur vos appareils.', 'Retrouver vos annonces et vos messages.', 'Le même compte sert aux factures et devis de Tafir.'].forEach(function (x) { u.append(el('li', x)); }); d.append(u);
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
  var ETAT = { a_confirmer: 'À confirmer', a_valider: 'Bientôt en ligne', publiee: 'En ligne', fermee: 'Fermée', refusee: 'Non publiée', expiree: 'Terminée' };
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
      var A = window.TafirAnnonces, tot = { v: 0, m: 0, c: 0 };
      r.annonces.forEach(function (x) {
        var offre = x.sens === 'offre', n = x.matchs, k = el('article', null, 'ma-carte'), l = lien('', '/carriere/gerer.html#' + x.jeton, 'ma-ligne'), g = el('span');
        g.append(el('b', x.titre), el('span', (offre ? 'Offre' : 'Recherche') + ', ' + x.ville)); l.append(g, el('em', ETAT[x.statut] || '', 'st-' + x.statut)); k.append(l);
        if (offre && x.messages.length) { var tc = lien('Voir et traiter ' + (x.messages.length > 1 ? 'les ' + x.messages.length + ' candidatures' : 'la candidature'), '/carriere/gerer.html#' + x.jeton, 'b'); k.append(tc); }
        if (x.vues && x.statut !== 'a_valider' && x.statut !== 'a_confirmer') k.append(el('p', A.vues(x.vues), 'consulte'));
        if (x.proches && x.proches.length) {
          k.append(el('h3', offre ? dit(n, 'profil correspond', 'profils correspondent') : dit(n, 'offre correspond', 'offres correspondent')));
          x.proches.slice(0, 3).forEach(function (m) { k.append(A.proche(x, m)); });
          if (n > 3) k.append(lien('Voir les ' + n + ' correspondances', '/carriere/gerer.html#' + x.jeton));
        } else if (x.statut === 'publiee') k.append(el('p', 'Pas encore de correspondance. Un e-mail vous prévient dès qu\'il y en a une.', 'st-aide'));
        a.append(k); tot.v += (x.vues || {}).total || 0; tot.m += n; tot.c += x.messages.length; x.messages.forEach(function (q) { mes.push([x, q]); });
      });
      if (r.annonces.length) {
        var ch = document.getElementById('c-chiffres'); ch.replaceChildren(); ch.hidden = false;
        (r.annonces[0].vues ? [[tot.v, tot.v > 1 ? 'consultations' : 'consultation']] : []).concat([[tot.m, tot.m > 1 ? 'correspondances' : 'correspondance'], [tot.c, tot.c > 1 ? 'messages reçus' : 'message reçu']]).forEach(function (y) { var d = el('div'); d.append(el('dt', y[1]), el('dd', String(y[0]))); ch.append(d); });
      }
      var b = el('section', null, 'bloc'); b.append(el('h2', 'Messages reçus')); c.append(b); mes.sort(function (x, y) { return new Date(y[1].le) - new Date(x[1].le); });
      if (!mes.length) b.append(el('p', 'Aucun message pour l\'instant.', 'st-aide'));
      mes.forEach(function (x) { var k = x[1], d = el('article', null, 'mot'); d.append(el('b', k.nom), el('p', 'Pour « ' + x[0].titre + ' », le ' + new Date(k.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), 'st-aide'), el('p', k.message, 'corps-mot'), lien('Répondre à ' + k.email, 'mailto:' + encodeURIComponent(k.email).replace('%40', '@') + '?subject=' + encodeURIComponent('Votre message pour « ' + x[0].titre + ' »'))); b.append(d); });
      var e = el('section', null, 'bloc'); e.append(el('h2', 'Mes alertes')); c.append(e);
      r.alertes.forEach(function (x) { var l = lien('', '/carriere/alertes.html#' + x.jeton, 'ma-ligne'), g = el('span'); g.append(el('b', x.sens === 'entreprise' ? 'Nouveaux profils' : 'Nouvelles offres'), el('span', (x.metier || 'Tous les métiers') + ', ' + (x.ville || 'toutes les villes'))); l.append(g, el('em', 'Active', 'st-publiee')); e.append(l); });
      if (!r.alertes.length) { var n = el('p', null, 'st-aide'); n.append('Aucune alerte. ', lien('Être prévenu des offres', '/carriere/candidats#alertes'), ' ou ', lien('des nouveaux profils', '/carriere/entreprises#alertes'), '.'); e.append(n); }
    }
    // Badge « Entreprise vérifiée », pour qui publie des offres.
    if (!r.erreur && (r.annonces.some(function (x) { return x.sens === 'offre'; }) || r.alertes.some(function (x) { return x.sens === 'entreprise'; }))) {
      var re = await serveur(s, { action: 'entreprise' });
      if (!re.erreur) { var en = el('section', null, 'bloc'), E = re.entreprise; en.append(el('h2', 'Badge « Entreprise vérifiée »')); c.append(en);
        if (E && E.statut !== 'refusee') en.append(el('p', E.statut === 'verifiee' ? 'Votre structure « ' + E.nom + ' » est vérifiée. Le badge apparaît sur les offres publiées à ce nom.' : 'Demande reçue pour « ' + E.nom + ' ». Nous contrôlons l\'ICE, puis nous vous écrivons.', 'etat'));
        else {
          var fe = el('form', null, 'st-deux verifier'), ze = msg(), o1 = r.annonces.find(function (x) { return x.sens === 'offre'; }); fe.noValidate = true; if (E) en.append(el('p', 'La vérification n\'a pas abouti. Corrigez les informations et renvoyez-les.', 'st-msg ko'));
          en.append(el('p', 'Un badge rassure les candidats. Il suffit du nom exact et de l\'ICE de votre structure.', 'st-aide'));
          var q = [['e-nom', 'Nom de la structure', 'text', o1 ? o1.nom : ''], ['e-ice', 'ICE (15 chiffres)', 'text', ''], ['e-site', 'Site ou page LinkedIn (facultatif)', 'text', '']].map(function (y) { var d = el('div'), a = champ(y[0], y[1], y[2], 'off'); a[1].value = y[3]; if (y[0] === 'e-ice') a[1].inputMode = 'numeric'; d.append(a[0], a[1]); fe.append(d); return a[1]; }), be = el('button', 'Demander le badge', 'b c'); be.type = 'submit'; var de = el('div', null, 'pleine'); de.append(be, ze); fe.append(de);
          fe.onsubmit = async function (ev) { ev.preventDefault(); be.disabled = true; var x = await serveur((await T.session()) || s, { action: 'entreprise', nom: q[0].value, ice: q[1].value, site: q[2].value }); be.disabled = false; if (x.erreur) return ze.dire(x.erreur, true); espace(); }; en.append(fe);
        } }
    }
    // Passage vers le logiciel : mis en avant pour qui recrute, une ligne discrète pour les candidats.
    var recrute = !r.erreur && (r.annonces.some(function (x) { return x.sens === 'offre'; }) || r.alertes.some(function (x) { return x.sens === 'entreprise'; })), of = !r.erreur && r.annonces.find(function (x) { return x.sens === 'offre'; });
    var ouvrir = function (b) { b.disabled = true; T.versLogiciel(of ? of.nom : '', of ? of.ville : '').finally(function () { b.disabled = false; }); };
    if (recrute) { var lg = el('section', null, 'bloc'); lg.append(el('h2', 'Vos devis et vos factures'), el('p', 'Le même compte ouvre le logiciel Tafir : devis, factures, clients, et un accès pour votre comptable. Rien à recréer.', 'st-aide'), bt('Ouvrir le logiciel', 'c', ouvrir)); c.append(lg); }
    // Mes CV : ceux de cet appareil et ceux enregistrés dans le compte.
    var cv = el('section', null, 'bloc'), lc = []; c.append(cv); try { var v = JSON.parse(localStorage.getItem('tafir_cv') || 'null'); lc = Array.isArray(v) ? v : []; } catch (e) {}
    var rc = await serveur(s, { action: 'cv_liste' }), dist = Array.isArray(rc.cv) ? rc.cv : [], tous = dist.map(function (x) { return { id: x.id, t: x.nom, d: true }; }); lc.forEach(function (x) { if (x && !tous.some(function (y) { return y.id === x.id; })) tous.push({ id: x.id, t: x.titre || x.poste || x.metier, d: false }); });
    cv.append(el('h2', 'Mes CV'), el('p', 'Un CV par métier visé. Chacun reste sur votre appareil, sauf si vous l\'enregistrez dans votre compte.', 'st-aide'));
    tous.forEach(function (x) { var l = lien('', '/carriere/cv.html#' + x.id, 'ma-ligne'), g = el('span'); g.append(el('b', x.t || 'CV')); l.append(g, el('em', x.d ? 'Dans mon compte' : 'Sur cet appareil', x.d ? 'st-publiee' : '')); cv.append(l); });
    cv.append(lien(tous.length ? 'Créer un autre CV' : 'Créer un CV', '/carriere/cv.html', 'b c'));
    var f = el('section', null, 'bloc'); f.append(el('h2', 'Mon compte')); var d = el('div', null, 'duo');
    if (!recrute) d.append(bt('Ouvrir le logiciel de factures', 'c', ouvrir)); d.append(bt('Me déconnecter', 'c', async function (b) { b.disabled = true; await T.sortir(); location.replace('/carriere'); }));
    if (!r.erreur && (r.annonces.length || r.alertes.length || dist.length)) d.append(bt('Effacer mes annonces, alertes et CV', 'r', async function (b) { if (!confirm('Effacer toutes vos annonces, les messages reçus, vos alertes et les CV enregistrés dans votre compte ? C\'est définitif.')) return; b.disabled = true; var x = await serveur((await T.session()) || s, { action: 'compte_effacer' }); if (x.erreur) { b.disabled = false; return p.dire(x.erreur, true); } espace(); }));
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

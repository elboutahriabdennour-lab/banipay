// Tafir — espace.js : page « Mon espace » de la partie Stages et emplois.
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
  async function apres(u) { if (await T.session()) { var x = await T.type(); if (!x.libre && !x.type) return choisir(function () { apres(u); }); } if (u || retour) location.replace(u || retour); else espace(); }
  var TYPES = { candidat: 'Compte candidat', entreprise: 'Compte entreprise', comptable: 'Compte comptable' };
  // Première visite : une adresse e-mail sert à un seul type de compte.
  function choisir(suite, actuel) {
    tete('Vous êtes ?', 'Une adresse e-mail sert à un seul type de compte.'); var c = el('div', null, 'large ges simple'), d = el('div', null, 'departs'), p = msg();
    [['candidat', 'Je cherche un stage ou un emploi', 'Postuler, publier mon profil, créer mon CV.'], ['entreprise', 'J\'ai une entreprise', 'Recruter, faire mes devis et mes factures.'], ['comptable', 'J\'ai un cabinet comptable', 'Recruter, suivre les factures de mes clients.']].forEach(function (x) {
      var b = el('button', null, 'depart'); b.type = 'button'; b.dataset.type = x[0]; if (actuel === x[0]) b.setAttribute('aria-pressed', 'true'); b.append(el('b', x[1]), el('span', x[2])); b.onclick = async function () { d.querySelectorAll('button').forEach(function (y) { y.disabled = true; }); p.dire('Enregistrement…'); var r = await T.type(x[0]); if (!r.libre && !r.type) { d.querySelectorAll('button').forEach(function (y) { y.disabled = false; }); return p.dire('Un problème est survenu. Réessayez.', true); } suite(); }; d.append(b);
    });
    c.append(d, p, el('p', 'Pour un autre usage, créez un autre compte avec une autre adresse.', 'st-aide')); z.replaceChildren(c);
  }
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
    ['Publier une recherche ou une offre.', 'Écrire à un candidat ou à un recruteur.', 'Télécharger vos CV, et les retrouver sur vos appareils.', 'Retrouver vos annonces et vos messages.', 'Une adresse e-mail sert à un seul type de compte : candidat, entreprise ou comptable.'].forEach(function (x) { u.append(el('li', x)); }); d.append(u);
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

  // Badge « Entreprise vérifiée », pour qui publie des offres.
  async function badge(z, s, o1) {
    var re = await serveur(s, { action: 'entreprise' }); if (re.erreur) return; var E = re.entreprise; z.append(el('h3', 'Badge « Entreprise vérifiée »'));
    if (E && E.statut !== 'refusee') return z.append(el('p', E.statut === 'verifiee' ? 'Votre structure « ' + E.nom + ' » est vérifiée. Le badge apparaît sur les offres publiées à ce nom.' : 'Demande reçue pour « ' + E.nom + ' ». Nous contrôlons l\'ICE, puis nous vous écrivons.', 'st-aide'));
    var fe = el('form', null, 'st-deux verifier'), ze = msg(); fe.noValidate = true; if (E) z.append(el('p', 'La vérification n\'a pas abouti. Corrigez les informations et renvoyez-les.', 'st-msg ko'));
    z.append(el('p', 'Il rassure les candidats. Il suffit du nom exact et de l\'ICE de votre structure.', 'st-aide'));
    var q = [['e-nom', 'Nom de la structure', 'text', o1 ? o1.nom : ''], ['e-ice', 'ICE (15 chiffres)', 'text', ''], ['e-site', 'Site ou page LinkedIn (facultatif)', 'text', '']].map(function (y) { var d = el('div'), a = champ(y[0], y[1], y[2], 'off'); a[1].value = y[3]; if (y[0] === 'e-ice') a[1].inputMode = 'numeric'; d.append(a[0], a[1]); fe.append(d); return a[1]; }), be = el('button', 'Demander le badge', 'b c'); be.type = 'submit'; var de = el('div', null, 'pleine'); de.append(be, ze); fe.append(de);
    fe.onsubmit = async function (ev) { ev.preventDefault(); be.disabled = true; var x = await serveur((await T.session()) || s, { action: 'entreprise', nom: q[0].value, ice: q[1].value, site: q[2].value }); be.disabled = false; if (x.erreur) return ze.dire(x.erreur, true); z.replaceChildren(); badge(z, s, o1); }; z.append(fe);
  }

  // Mon compte
  async function serveur(s, corps) {
    var r, d = {}; try { r = await fetch('/api/stages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.t }, body: JSON.stringify(corps) }); d = await r.json(); } catch (e) { return { erreur: 'Connexion impossible. Vérifiez votre réseau puis réessayez.' }; }
    return r.ok ? d : { erreur: d.erreur || 'Un problème est survenu. Réessayez.', statut: r.status };
  }
  var ETAT = { a_confirmer: 'À confirmer', a_valider: 'Bientôt en ligne', publiee: 'En ligne', fermee: 'Fermée', refusee: 'Non publiée', expiree: 'Terminée' };
  function dit(n, un, des) { return n + ' ' + (n > 1 ? des : un); }
  // Administrateur : combien de personnes ont vu et postulé, et qui, annonce par annonce.
  function administrer(d, pan, s) {
    var p = pan('Administration'), t = el('div', null, 'adm-n'), avec = 0, ETAPE = { nouveau: 'À traiter', retenu: 'Retenue', attente: 'En attente', refuse: 'Non retenue' }, jr = function (x) { return new Date(x).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); };
    d.annonces.forEach(function (a) { if (a.sens === 'offre') avec += (a.gens || []).filter(function (g) { return g.cv; }).length; });
    [[d.candidatures, 'Candidatures'], [avec, 'Avec un CV'], [d.vues, 'Vues des annonces'], [d.offres, 'Offres en ligne'], [d.profils, 'Profils en ligne'], [d.messages, 'Messages de recruteurs']].forEach(function (x) { var k = el('div'); k.append(el('b', String(x[0])), el('span', x[1])); t.append(k); }); p.append(t);
    // Publicité : vues, clics et contacts, une fois par personne.
    var zp = el('div', null, 'suivi-r'); zp.append(el('b', 'Publicité sur Tafir'), el('span', 'Chargement…')); p.append(zp);
    T.adminPub().then(function (l) {
      zp.lastChild.remove(); if (!l) return zp.append(el('span', 'Lancez le fichier SQL 099 dans Supabase pour compter les vues et les clics.')); if (!l.length) return zp.append(el('span', 'Personne ne l\'a encore vue depuis le début du compteur.'));
      l.forEach(function (x) { zp.append(el('span', (x.pub === 'comptable-confirme-geeks' ? 'Comptable confirmé, Les Geeks de la Finance' : x.pub) + ' : ' + dit(x.vues, 'personne l\'a vue', 'personnes l\'ont vue') + ', ' + dit(x.clics, 'a cliqué', 'ont cliqué') + (x.vues ? ' (' + Math.min(100, Math.round(x.clics / x.vues * 100)) + ' %)' : '') + ', ' + dit(x.whatsapp, 'a ouvert WhatsApp', 'ont ouvert WhatsApp') + ', ' + dit(x.appels, 'a touché le téléphone', 'ont touché le téléphone') + '. ' + x.clics_semaine + ' clic' + (x.clics_semaine > 1 ? 's' : '') + ' ces 7 derniers jours.')); });
      zp.append(el('span', 'Chaque personne compte une seule fois. Les visites des administrateurs connectés ne comptent pas.', 'st-aide'));
    });
    // Facture gratuite : les contacts laissés avant le PDF.
    var zf = el('div', null, 'suivi-r'); zf.append(el('b', 'Contacts de la facture gratuite'), el('span', 'Chargement…')); p.append(zf);
    T.adminBase('outil_admin_contacts').then(function (x) {
      zf.lastChild.remove(); if (!x) return zf.append(el('span', 'La demande de contact n\'est pas activée. Lancez le fichier SQL 103 dans Supabase pour l\'activer.')); if (!x.total) return zf.append(el('span', 'Aucun contact pour l\'instant.'));
      zf.append(el('span', dit(x.total, 'contact', 'contacts') + ', dont ' + x.accords + ' avec l\'accord pour être contacté.')); var ul = el('ul', null, 'contacts-f');
      x.liste.forEach(function (c) { var li = el('li'), b = bt('Effacer', 'c', async function () { if (!confirm('Effacer ce contact ?')) return; if (await T.adminBase('outil_admin_effacer', { p_id: c.id })) li.remove(); }); b.setAttribute('aria-label', 'Effacer ' + c.contact); li.append(el('b', c.contact), el('span', jr(c.vu_le) + (c.fois > 1 ? ', ' + c.fois + ' fois' : '')), el('span', c.accord ? 'Accepte d\'être contacté' : 'Ne pas contacter', c.accord ? 'oui' : 'non'), b); ul.append(li); }); zf.append(ul);
    });
    // Une seule fois par personne qui cherche un poste : publier son profil, et accepter que Tafir lise son CV.
    var za = el('div', null, 'a-completer'), ma = msg(); za.hidden = true; za.append(el('h3', 'Écrire aux personnes qui cherchent un poste')); p.append(za);
    serveur(s, { action: 'ecrire_candidats', voir: true }).then(function (v) {
      if (v.erreur || (!v.indisponible && !v.total)) return; za.hidden = false;
      if (v.indisponible) return za.append(el('p', 'Lancez le fichier SQL 097 dans Supabase, puis rechargez cette page.'));
      za.append(el('p', [v.profil ? dit(v.profil, 'personne n\'a pas encore de profil : l\'e-mail lui propose de publier sa demande.', 'personnes n\'ont pas encore de profil : l\'e-mail leur propose de publier leur demande.') : '', v.accord ? 'Il demande aussi l\'accord pour lire ' + (v.accord > 1 ? v.accord + ' CV.' : '1 CV.') : '', 'Chaque personne le reçoit une seule fois.'].filter(Boolean).join(' ')),
        bt('Envoyer l\'e-mail (' + v.total + ')', '', async function (b) { if (!confirm('Envoyer cet e-mail à ' + dit(v.total, 'personne', 'personnes') + ' ?')) return; b.disabled = true; ma.dire('Envoi en cours…'); var x = await serveur((await T.session()) || s, { action: 'ecrire_candidats' }); if (x.erreur) { b.disabled = false; return ma.dire(x.erreur, true); } b.remove(); ma.dire(dit(x.envoyes, 'e-mail envoyé.', 'e-mails envoyés.') + (x.rates ? ' ' + x.rates + ' à refaire.' : '') + (x.reste ? ' Rechargez la page pour envoyer les ' + x.reste + ' suivants.' : '')); }), ma);
    });
    var bloc = function (titre, l, vide, of) {
      p.append(el('h3', titre, 'adm-t')); if (!l.length) return p.append(el('p', vide, 'st-aide'));
      l.forEach(function (a) {
        var k = el('article', null, 'ma-fiche'), g = a.gens || [], cv = g.filter(function (x) { return x.cv; }).length, ligne = a.statut === 'publiee', h = el('h3'), n = a.contacts; if (ligne) h.append(lien(a.titre, '/carriere/a/' + a.slug)); else h.textContent = a.titre;
        k.append(h, el('p', [a.nom, a.ville, ligne ? 'en ligne' : 'terminée'].join(', '), 'st-aide'), el('p', of ? (n ? dit(n, 'personne a postulé', 'personnes ont postulé') + ', dont ' + cv + ' avec un CV.' : 'Personne n\'a encore postulé.') : (n ? dit(n, 'recruteur a écrit.', 'recruteurs ont écrit.') : 'Aucun message de recruteur.') + (a.cv ? ' CV joint.' : ' Pas de CV.'), 'ma-m'), el('p', dit(a.vues.total, 'personne a vu cette annonce', 'personnes ont vu cette annonce') + ', dont ' + a.vues.semaine + ' ces 7 derniers jours.', 'st-aide'));
        if (of && g.length) { // où en est le recruteur : ouvertes, décidées, et de quoi le relancer
          var nt = g.filter(function (x) { return x.statut !== 'nouveau'; }).length, vu = g.filter(function (x) { return x.vu || x.statut !== 'nouveau'; }).length, att = g.length - nt, su = el('div', null, 'suivi-r');
          su.append(el('b', !vu ? 'Le recruteur n\'a encore rien ouvert sur Tafir' : !att ? 'Le recruteur a tout traité' : 'Le recruteur a commencé'), el('span', vu + ' sur ' + g.length + (vu > 1 ? ' ouvertes' : ' ouverte') + ', ' + nt + (nt > 1 ? ' traitées' : ' traitée') + (att ? '. Il reçoit aussi les CV par e-mail : il peut les lire sans que Tafir le sache.' : '.')));
          if (att && ligne && a.email) { // on relit l'e-mail avant de l'envoyer
            var mb = msg(), zb = el('div', null, 'apercu-m'); zb.hidden = true;
            su.append(bt('Écrire au recruteur', 'c petit', async function (b) {
              b.disabled = true; var x = await serveur((await T.session()) || s, { action: 'bilan_admin', id: a.id, voir: true }); b.disabled = false; if (x.erreur) return mb.dire(x.erreur, true);
              b.hidden = true; zb.hidden = false; zb.replaceChildren(el('p', 'À : ' + x.a, 'st-aide'), el('b', x.sujet), el('p', x.texte, 'corps-mot'), bt('Envoyer cet e-mail', '', async function (c) { c.disabled = true; mb.dire('Envoi en cours…'); var y = await serveur((await T.session()) || s, { action: 'bilan_admin', id: a.id }); if (y.erreur) { c.disabled = false; return mb.dire(y.erreur, true); } zb.remove(); mb.dire('E-mail envoyé à ' + y.a + '.'); }));
            }), zb, mb);
          }
          k.append(su);
        }
        if (g.length) { var q = el('div', null, 'adm-g'); g.forEach(function (x) { var r = el('div', null, 'ma-ligne'), s = el('span'); s.append(el('b', x.nom), el('span', x.email), el('span', (of ? (x.cv ? 'Avec CV, ' : 'Sans CV, ') : '') + 'le ' + jr(x.le) + (of ? x.vu || x.statut !== 'nouveau' ? ', ouverte par le recruteur' : ', pas encore ouverte' : ''))); if (x.garde && x.equipe) { var mv = msg(); s.append(bt('Voir le CV', 'c petit', async function (b) { b.disabled = true; var t = await T.adminCv(x.id); b.disabled = false; mv.dire(t, !!t); }), mv); } else if (of && x.garde) s.append(el('span', x.demande ? 'Accord demandé, pas encore de réponse' : 'CV réservé au recruteur')); r.append(s); if (of) r.append(el('em', ETAPE[x.statut] || '', x.statut === 'retenu' ? 'st-publiee' : '')); q.append(r); }); k.append(q); }
        p.append(k);
      });
    };
    bloc('Qui a postulé', d.annonces.filter(function (a) { return a.sens === 'offre'; }), 'Aucune offre pour l\'instant.', true); bloc('Profils des candidats', d.annonces.filter(function (a) { return a.sens === 'demande'; }), 'Aucun profil pour l\'instant.', false);
    var b = bt('Ouvrir toute l\'administration', 'c', function () { T.versLogiciel('', '', '/admin'); }); p.append(b); return p;
  }
  async function espace() {
    var s = await T.session(); if (!s) return entree('entrer');
    if (new URLSearchParams(location.search).get('admin')) { history.replaceState(null, '', location.pathname); if (await T.admin()) return T.versLogiciel('', '', '/admin'); }
    var nom = T.nom(s.u).split(' ')[0]; tete(nom ? 'Bonjour ' + nom : 'Mon espace', s.u.email);
    var c = el('div', null, 'large ges'); c.append(el('p', 'Chargement…', 'etat')); z.replaceChildren(c);
    var tout = await Promise.all([serveur(s, { action: 'compte' }), serveur(s, { action: 'mes_candidatures' }), serveur(s, { action: 'cv_liste' }), T.adminTout()]), r = tout[0];
    if (r.statut === 401) { await T.sortir(); return entree('entrer', 'Votre connexion a expiré. Reconnectez-vous.'); }
    c.replaceChildren(); var p = msg(), pan = function (t, aide) { var x = el('section', null, 'pan'); if (t) x.append(el('h2', t)); if (aide) x.append(el('p', aide, 'st-aide')); return x; };
    if (r.erreur) { var q = pan(); q.append(el('p', r.erreur, 'st-msg ko'), bt('Réessayer', 'c', espace)); c.append(q); return; }
    if (!tout[3]) T.admin().then(function (oui) { if (!oui || !c.isConnected) return; var q = el('div', null, 'a-admin'); q.append(el('p', 'Vous êtes administrateur : annonces, candidatures, vues et inscrits.'), bt('Ouvrir l\'administration', '', function () { T.versLogiciel('', '', '/admin'); })); c.prepend(q); });
    var A = window.TafirAnnonces, envoi = Array.isArray(tout[1].candidatures) ? tout[1].candidatures : [], dist = Array.isArray(tout[2].cv) ? tout[2].cv : [], lc = [];
    try { var v = JSON.parse(localStorage.getItem('tafir_cv') || 'null'); lc = Array.isArray(v) ? v : []; } catch (e) {}
    var cvs = dist.map(function (x) { return { id: x.id, t: x.nom, d: true }; }); lc.forEach(function (x) { if (x && !cvs.some(function (y) { return y.id === x.id; })) cvs.push({ id: x.id, t: x.titre || x.poste || x.metier, d: false }); });
    var offres = r.annonces.filter(function (x) { return x.sens === 'offre'; }), dem = r.annonces.filter(function (x) { return x.sens === 'demande'; }), recrute = !!offres.length || r.alertes.some(function (x) { return x.sens === 'entreprise'; }), cherche = !!(dem.length || envoi.length || r.alertes.some(function (x) { return x.sens === 'candidat'; })), L = [];

    var ty = await T.type(); if (!ty.libre && !ty.type) return choisir(espace); var estC = ty.type === 'candidat', estP = !!ty.type && !estC;
    // Rien encore : trois départs possibles, sans autre texte.
    if (!r.annonces.length && !envoi.length) {
      var d0 = pan('Par quoi commencer ?'); d0.append(el('div', null, 'departs')); [['Je cherche un poste', 'Voir les offres et postuler avec mon CV.', '/carriere/candidats'], ['Je publie mon profil', 'Les recruteurs me trouvent, avec mon prénom seulement.', '/carriere/publier.html?type=demande'], ['Je recrute', 'Publier une offre et recevoir des CV.', '/carriere/publier.html?type=offre']].filter(function (x, i) { return estC ? i < 2 : estP ? i === 2 : true; }).forEach(function (x) { var l = lien('', x[2], 'depart'); l.append(el('b', x[0]), el('span', x[1])); d0.lastChild.append(l); }); L.push(['debut', 'Commencer', 0, d0]);
    }
    var fiche = function (x) {
      var offre = x.sens === 'offre', n = x.matchs, k = el('article', null, 'ma-fiche'), h = el('div', null, 'ma-tete'), g = el('div'), u = '/carriere/gerer.html#' + x.jeton, bas = el('div', null, 'duo');
      g.append(el('h3', x.titre), el('p', x.ville + (x.statut === 'publiee' && x.vues ? '. ' + A.vues(x.vues) : ''), 'st-aide')); h.append(g, el('em', ETAT[x.statut] || '', 'st-' + x.statut)); k.append(h);
      if (offre && x.messages.length) bas.append(lien('Traiter ' + (x.messages.length > 1 ? 'les ' + x.messages.length + ' candidatures' : 'la candidature'), u, 'b'));
      else if (offre) k.append(el('p', 'Pas encore de candidature. Un e-mail vous prévient à chaque réponse.', 'st-aide'));
      if (n) k.append(el('p', (offre ? dit(n, 'profil correspond', 'profils correspondent') : dit(n, 'offre correspond', 'offres correspondent')) + ' à cette annonce.', 'ma-m'));
      if (x.statut === 'publiee' && A.complet) { var pc = A.complet(x); if (pc < 100) { var cq = el('div', null, 'a-completer'), jt = el('div', null, 'jauge'), jd = el('div'), ji = el('i'), lq = lien('Compléter en une minute', u, 'b'); ji.style.width = pc + '%'; jd.append(ji); jt.append(jd); lq.onclick = function () { try { sessionStorage.setItem('tafir_completer', '1'); } catch (e) {} }; cq.append(el('p', 'Annonce complète à ' + pc + ' %. Il manque des informations pour bien vous rapprocher.', 'st-aide'), jt, lq); k.append(cq); } }
      if (!offre && x.statut === 'publiee') serveur(s, { action: 'profil_cv', jeton: x.jeton, choix: 'voir' }).then(function (v) { if (v.erreur || v.indisponible || v.nom) return; var q = el('div', null, 'a-completer'), d = el('div', null, 'duo'); d.append(lien('Joindre mon CV', '/carriere/gerer.html?cv=1#' + x.jeton, 'b'), lien('Créer un CV', '/carriere/cv.html', 'b c')); q.append(el('p', 'Votre profil n\'a pas encore de CV. Les recruteurs peuvent l\'ouvrir si vous le joignez.', 'st-aide'), d); h.after(q); lj.remove(); });
      if (!offre && x.statut === 'publiee') { var lj = lien('Joindre ou gérer mon CV', u, 'b c'); lj.onclick = function () { try { sessionStorage.setItem('tafir_completer', 'cv'); } catch (e) {} }; bas.append(lj); }
      bas.append(lien(n && !(offre && x.messages.length) ? (offre ? 'Voir les profils' : 'Voir les offres') : 'Gérer', u, offre && x.messages.length ? 'b c' : 'b')); k.append(bas); return k;
    };
    if (offres.length) { var po = pan('Mes offres'); offres.forEach(function (x) { po.append(fiche(x)); }); po.append(lien('Publier une autre offre', '/carriere/publier.html?type=offre', 'b c')); L.push(['offres', 'Mes offres', offres.length, po]); }
    if (envoi.length) {
      var pe = pan('Mes candidatures', 'Un recruteur peut vous répondre par e-mail à tout moment.'); envoi.forEach(function (x) { var l = lien('', x.enligne ? '/carriere/a/' + x.slug : '#', 'ma-ligne'), g = el('span'); if (!x.enligne) l.removeAttribute('href'); g.append(el('b', x.titre), el('span', [x.chez, x.ville, 'le ' + new Date(x.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })].join(', '))); l.append(g, el('em', x.reponse === 'retenu' ? 'Retenue' : x.reponse === 'refuse' ? 'Non retenue' : x.enligne ? 'Envoyée' : 'Offre terminée', x.reponse === 'retenu' ? 'st-publiee' : '')); pe.append(l); }); L.push(['envoi', 'Mes candidatures', envoi.length, pe]);
    }
    // Accord pour que l'équipe Tafir lise le CV des candidatures.
    var gardes = envoi.filter(function (x) { return x.garde; }), dire1 = async function (b, oui) { b.disabled = true; var x = await serveur((await T.session()) || s, { action: 'cv_partager', oui: oui }); if (x.erreur) { b.disabled = false; return p.dire(x.erreur, true); } espace(); };
    if (gardes.some(function (x) { return !x.equipe; })) { var qa = el('div', null, 'a-admin'); qa.append(el('p', 'Acceptez-vous que l\'équipe Tafir ouvre votre CV, pour vérifier votre profil et vous proposer d\'autres offres ? C\'est facultatif.'), bt('J\'accepte', '', function (b) { dire1(b, true); })); c.append(qa); }
    if (dem.length) { var pr = pan('Mon profil public'); dem.forEach(function (x) { pr.append(fiche(x)); }); L.push(['profil', 'Mon profil', 0, pr]); }
    var mes = []; dem.forEach(function (x) { x.messages.forEach(function (q) { mes.push([x, q]); }); }); mes.sort(function (x, y) { return new Date(y[1].le) - new Date(x[1].le); });
    if (dem.length) {
      var pm = pan('Messages des recruteurs'); if (!mes.length) pm.append(el('p', 'Aucun message pour l\'instant. Vous serez prévenu par e-mail.', 'st-aide'));
      mes.forEach(function (x) { var k = x[1], d = el('article', null, 'mot'); d.append(el('b', k.nom), el('p', 'Le ' + new Date(k.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), 'st-aide'), el('p', k.message, 'corps-mot'), lien('Répondre à ' + k.email, 'mailto:' + encodeURIComponent(k.email).replace('%40', '@') + '?subject=' + encodeURIComponent('Votre message pour « ' + x[0].titre + ' »'))); pm.append(d); }); L.push(['messages', 'Messages', mes.length, pm]);
    }
    if ((!recrute && !estP) || cherche || cvs.length) {
      var pc = pan('Mes CV', 'Un CV par métier visé. Chacun reste sur votre appareil, sauf si vous l\'enregistrez dans votre compte.');
      cvs.forEach(function (x) { var l = lien('', '/carriere/cv.html#' + x.id, 'ma-ligne'), g = el('span'); g.append(el('b', x.t || 'CV')); l.append(g, el('em', x.d ? 'Dans mon compte' : 'Sur cet appareil', x.d ? 'st-publiee' : '')); pc.append(l); });
      pc.append(lien(cvs.length ? 'Créer un autre CV' : 'Créer un CV', '/carriere/cv.html', 'b' + (cvs.length ? ' c' : ''))); L.push(['cv', 'Mes CV', cvs.length, pc]);
    }
    var pa = pan('Mes alertes', 'Un e-mail quand une annonce paraît dans votre métier et votre ville.');
    r.alertes.forEach(function (x) { var l = lien('', '/carriere/alertes.html#' + x.jeton, 'ma-ligne'), g = el('span'); g.append(el('b', x.sens === 'entreprise' ? 'Nouveaux profils' : 'Nouvelles offres'), el('span', (x.metier || 'Tous les métiers') + ', ' + (x.ville || 'toutes les villes'))); l.append(g, el('em', 'Active', 'st-publiee')); pa.append(l); });
    var da = el('div', null, 'duo'); if (!estP && !r.alertes.some(function (x) { return x.sens === 'candidat'; }) && (!recrute || cherche)) da.append(lien('Être prévenu des offres', '/carriere/candidats#alertes', 'b c')); if (!estC && !r.alertes.some(function (x) { return x.sens === 'entreprise'; }) && (recrute || !cherche)) da.append(lien('Être prévenu des profils', '/carriere/entreprises#alertes', 'b c')); pa.append(da); L.push(['alertes', 'Alertes', r.alertes.length, pa]);

    // Réglages : badge, logiciel, déconnexion, effacement
    var f = pan('Réglages'), d = el('div', null, 'duo'), of = offres[0], ouvrir = function (b) { b.disabled = true; T.versLogiciel(of ? of.nom : '', of ? of.ville : '').finally(function () { b.disabled = false; }); };
    if (gardes.some(function (x) { return x.equipe; })) { var zq = el('div', null, 'sous-b'); zq.append(el('h3', 'Mes CV et l\'équipe Tafir'), el('p', 'L\'équipe Tafir peut ouvrir le CV de vos candidatures pour vérifier votre profil et vous proposer d\'autres offres.', 'st-aide'), bt('Retirer mon accord', 'c', function (b) { dire1(b, false); })); f.append(zq); }
    if (recrute) { var zb = el('div', null, 'sous-b'); f.append(zb); badge(zb, s, of); }
    if (ty.type) { var zt = el('div', null, 'sous-b'); zt.append(el('h3', TYPES[ty.type]), el('p', estC ? 'Pour recruter ou faire des factures, créez un autre compte avec une autre adresse.' : 'Pour chercher un poste, créez un compte candidat avec une autre adresse.', 'st-aide')); if (ty.modifiable) zt.append(bt('Changer le type de compte', 'c', function () { choisir(espace, ty.type); })); f.append(zt); }
    var lg = el('div', null, 'sous-b'); if (!estC) lg.append(el('h3', 'Devis et factures'), el('p', 'Le même compte ouvre le logiciel Tafir. Rien à recréer.', 'st-aide'), bt('Ouvrir le logiciel', 'c', ouvrir)); if (!estC) f.append(lg);
    d.append(bt('Me déconnecter', 'c', async function (b) { b.disabled = true; await T.sortir(); location.replace('/carriere'); }));
    if (r.annonces.length || r.alertes.length || dist.length) d.append(bt('Effacer mes annonces, alertes et CV', 'r', async function (b) { if (!confirm('Effacer toutes vos annonces, les messages reçus, vos alertes et les CV enregistrés dans votre compte ? C\'est définitif.')) return; b.disabled = true; var x = await serveur((await T.session()) || s, { action: 'compte_effacer' }); if (x.erreur) { b.disabled = false; return p.dire(x.erreur, true); } espace(); }));
    var sup = el('p', null, 'st-aide'); sup.append('Pour supprimer le compte lui-même, écrivez à ', lien('contact@tafir.fr', 'mailto:contact@tafir.fr?subject=Supprimer%20mon%20compte'), ' depuis cette adresse. Le compte sert aussi aux factures, si vous les utilisez.'); var cp = el('div', null, 'sous-b'); cp.append(el('h3', 'Mon compte'), d, p, sup); f.append(cp); L.push(['reglages', 'Réglages', 0, f]);
    if (tout[3]) L.unshift(['admin', 'Administration', 0, administrer(tout[3], pan, s)]);
    c.append(T.onglets(L));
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

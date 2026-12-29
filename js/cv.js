// Tafir Emploi — cv.js : atelier de CV. Tout reste sur l'appareil (localStorage) : rien n'est envoyé à Tafir.
// Un seul moteur de mise en page produit une liste de tracés, dessinée en SVG (aperçu) et en PDF (fichier) : les deux sont identiques.
(function () {
  var app = document.getElementById('cv-app'); if (!app) return;
  var CLE = 'tafir_cv', MAX = 12;
  var METIERS = ['Comptabilité', 'Audit', 'Finance', 'Contrôle de gestion', 'Fiscalité', 'Paie et social', 'Trésorerie', 'Droit des affaires', 'Assistanat de gestion'];
  var COULEURS = [['#2340D9', 'Bleu cobalt'], ['#14194A', 'Bleu nuit'], ['#A3243B', 'Grenade'], ['#0E6B57', 'Vert'], ['#6A2C70', 'Prune'], ['#3B4252', 'Ardoise']];
  var MODELES = [['mosaique', 'Mosaïque'], ['bandeau', 'Bandeau'], ['registre', 'Classique']];
  // Propositions par métier : des exemples à adapter, jamais insérés sans un clic.
  var IDEES = {
    'Comptabilité': { titre: 'Comptable', profil: ['Diplômé en comptabilité, je tiens les comptes avec rigueur et je respecte les délais de clôture.', 'À l\'aise avec la saisie, les rapprochements et les déclarations, je cherche une équipe où progresser vers la révision des comptes.'], missions: ['Saisie des factures d\'achat et de vente', 'Rapprochements bancaires mensuels', 'Préparation des déclarations de TVA', 'Lettrage des comptes clients et fournisseurs', 'Participation aux travaux de clôture annuelle', 'Classement et contrôle des pièces comptables'], comp: ['Saisie comptable', 'Rapprochement bancaire', 'Déclaration de TVA', 'États de synthèse', 'Excel', 'Sage'] },
    'Audit': { titre: 'Auditeur junior', profil: ['Formé à l\'audit légal et au contrôle interne, j\'aime comprendre une activité et vérifier ses chiffres.', 'Rigoureux et curieux, je documente clairement mes travaux et je signale vite les points sensibles.'], missions: ['Revue des cycles achats, ventes et trésorerie', 'Tests de détail et contrôle des pièces', 'Participation aux inventaires physiques', 'Demandes de confirmation aux tiers', 'Rédaction des feuilles de travail', 'Évaluation des procédures de contrôle interne'], comp: ['Audit légal', 'Contrôle interne', 'États de synthèse', 'IFRS', 'Excel', 'Reporting'] },
    'Finance': { titre: 'Analyste financier junior', profil: ['Formé à l\'analyse financière, je transforme les états financiers en conclusions claires pour décider.', 'À l\'aise avec les modèles sur Excel, je vérifie mes hypothèses avant de présenter un résultat.'], missions: ['Analyse du bilan et du compte de résultat', 'Calcul et suivi des ratios financiers', 'Construction de modèles de prévision sur Excel', 'Préparation de présentations pour la direction', 'Suivi des besoins de financement'], comp: ['Excel', 'Reporting', 'Budget', 'IFRS', 'Power BI', 'États de synthèse'] },
    'Contrôle de gestion': { titre: 'Contrôleur de gestion junior', profil: ['Je relie les chiffres au terrain : budgets, écarts et tableaux de bord utiles aux équipes.', 'Organisé et à l\'aise avec Excel, je sais expliquer un écart simplement à une personne qui n\'est pas de la finance.'], missions: ['Préparation et suivi du budget annuel', 'Analyse des écarts entre budget et réalisé', 'Mise à jour des tableaux de bord mensuels', 'Calcul des coûts de revient', 'Suivi des indicateurs avec les responsables de service', 'Automatisation de fichiers Excel'], comp: ['Budget', 'Reporting', 'Excel', 'Power BI', 'SAP', 'Contrôle interne'] },
    'Fiscalité': { titre: 'Assistant fiscaliste', profil: ['Formé à la fiscalité des entreprises, je suis attentif aux échéances et aux textes en vigueur.', 'Précis et méthodique, je prépare des dossiers complets et faciles à relire.'], missions: ['Préparation des déclarations de TVA, d\'IS et d\'IR', 'Suivi du calendrier fiscal des clients', 'Recherche dans le Code général des impôts', 'Préparation des réponses à l\'administration', 'Veille sur la loi de finances'], comp: ['Déclaration de TVA', 'États de synthèse', 'Excel', 'Rédaction juridique', 'Sage'] },
    'Paie et social': { titre: 'Gestionnaire de paie', profil: ['Rigoureux et discret, je traite la paie dans les délais et je réponds clairement aux salariés.', 'Je connais le cycle de paie, de la collecte des variables aux déclarations sociales.'], missions: ['Collecte et contrôle des variables de paie', 'Établissement des bulletins de paie', 'Déclarations à la CNSS', 'Suivi des entrées, sorties et absences', 'Préparation des soldes de tout compte'], comp: ['Paie', 'CNSS', 'Excel', 'Sage', 'Saisie comptable'] },
    'Trésorerie': { titre: 'Trésorier junior', profil: ['Je suis les encaissements et les paiements au jour le jour pour éviter les mauvaises surprises.', 'Organisé et réactif, j\'anticipe les besoins de trésorerie et je tiens des prévisions simples.'], missions: ['Suivi quotidien des soldes bancaires', 'Prévisions de trésorerie à 13 semaines', 'Préparation des virements fournisseurs', 'Relance des factures clients', 'Rapprochements bancaires'], comp: ['Rapprochement bancaire', 'Relance clients', 'Excel', 'Budget', 'Reporting'] },
    'Droit des affaires': { titre: 'Juriste junior en droit des affaires', profil: ['Formé au droit des sociétés et des contrats, je rédige avec précision et je vérifie mes sources.', 'J\'aime traduire une règle juridique en conseil simple et applicable.'], missions: ['Rédaction de statuts et de procès-verbaux', 'Relecture de contrats commerciaux', 'Suivi des formalités au registre du commerce', 'Recherches juridiques', 'Tenue des registres de la société'], comp: ['Rédaction juridique', 'Contrôle interne', 'Excel'] },
    'Assistanat de gestion': { titre: 'Assistant de gestion', profil: ['Organisé et à l\'écoute, je fais avancer les dossiers et je garde une administration claire.', 'Polyvalent, je passe facilement de la facturation à l\'accueil des clients.'], missions: ['Création des devis et des factures', 'Suivi des paiements et relances clients', 'Classement des pièces pour le comptable', 'Gestion des agendas et du courrier', 'Suivi des commandes et des fournisseurs'], comp: ['Excel', 'Relance clients', 'Saisie comptable', 'Reporting', 'Odoo'] }
  };
  var PUBLIABLES = ['Excel', 'Saisie comptable', 'Rapprochement bancaire', 'Déclaration de TVA', 'États de synthèse', 'Paie', 'CNSS', 'Audit légal', 'Contrôle interne', 'Reporting', 'Budget', 'IFRS', 'Sage', 'SAP', 'Odoo', 'Power BI', 'Relance clients', 'Rédaction juridique'];

  // ── Données ──
  function el(tag, txt, cl) { var x = document.createElement(tag); if (txt != null) x.textContent = txt; if (cl) x.className = cl; return x; }
  function bouton(t, cl, f) { var b = el('button', t, cl); b.type = 'button'; b.onclick = f; return b; }
  function s(v, n) { return typeof v === 'string' ? v.slice(0, n || 200) : ''; }
  function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function propre(c) {
    c = c && typeof c === 'object' ? c : {};
    var liste = function (l, champs) { return (Array.isArray(l) ? l : []).slice(0, 15).map(function (x) { var o = {}; champs.forEach(function (k) { o[k] = s(x && x[k], k === 'missions' ? 1500 : 120); }); return o; }); };
    return { id: s(c.id, 30) || id(), metier: METIERS.indexOf(c.metier) >= 0 ? c.metier : 'Comptabilité', modele: MODELES.some(function (m) { return m[0] === c.modele; }) ? c.modele : 'mosaique', couleur: COULEURS.some(function (m) { return m[0] === c.couleur; }) ? c.couleur : COULEURS[0][0],
      prenom: s(c.prenom, 40), nom: s(c.nom, 50), titre: s(c.titre, 80), email: s(c.email, 120), tel: s(c.tel, 30), ville: s(c.ville, 60), lien: s(c.lien, 120), photo: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(c.photo || '') ? c.photo : '',
      profil: s(c.profil, 900), exp: liste(c.exp, ['poste', 'lieu', 'dates', 'missions']), form: liste(c.form, ['diplome', 'ecole', 'dates']), comp: (Array.isArray(c.comp) ? c.comp : []).map(function (x) { return s(x, 50); }).filter(Boolean).slice(0, 20), langues: s(c.langues, 200), interets: s(c.interets, 200) };
  }
  var cvs = [], actif = 0, stockageOk = true;
  try { cvs = (JSON.parse(localStorage.getItem(CLE)) || []).map(propre).slice(0, MAX); } catch (e) { cvs = []; }
  function garder() { try { localStorage.setItem(CLE, JSON.stringify(cvs)); stockageOk = true; } catch (e) { stockageOk = false; } }

  // ── Mise en page (en millimètres, A4) ──
  var MM = 25.4 / 72, POLICES = { n: ['CVn', 'inter-400'], g: ['CVg', 'inter-700'], t: ['CVt', 'gabarito-800'] }, ctx = document.createElement('canvas').getContext('2d');
  if ('fontKerning' in ctx) ctx.fontKerning = 'none';
  var prets = Promise.all(Object.keys(POLICES).map(function (k) { var f = new FontFace(POLICES[k][0], 'url(/fonts/cv/' + POLICES[k][1] + '.ttf)'); return f.load().then(function (x) { document.fonts.add(x); }); })).catch(function () {});
  function net(t) { return String(t || '').replace(/[\u00a0\u2009\u202f\t]/g, ' ').replace(/\u2011/g, '-').replace(/[^\n\u0020-\u007e\u00a1-\u017e\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/g, ''); }
  function large(t, f, z) { ctx.font = '100px ' + POLICES[f][0]; return ctx.measureText(t).width / 100 * z * MM; }
  function couper(t, f, z, w) {
    var L = [];
    net(t).split('\n').forEach(function (p) {
      var l = '';
      p.split(' ').forEach(function (m) {
        while (large(m, f, z) > w) { var n = m.length; while (n > 1 && large(m.slice(0, n), f, z) > w) n--; if (l) { L.push(l); l = ''; } L.push(m.slice(0, n)); m = m.slice(n); }
        var e = l ? l + ' ' + m : m; if (large(e, f, z) > w) { L.push(l); l = m; } else l = e;
      });
      L.push(l);
    });
    return L;
  }
  function mix(a, b, t) { var p = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }, x = p(a), y = p(b); return '#' + x.map(function (v, i) { return ('0' + Math.round(v + (y[i] - v) * t).toString(16)).slice(-2); }).join(''); }
  function etoile(x, y, r, c) { var p = []; for (var i = 0; i < 16; i++) { var R = i % 2 ? r * .7654 : r, a = i * Math.PI / 8; p.push([x + R * Math.sin(a), y - R * Math.cos(a)]); } return { k: 'p', p: p, c: c }; }

  function composer(cv) {
    var P = [], C = cv.couleur, E = '#14194A', G = '#4A5070', vide = !cv.prenom && !cv.nom;
    var nom = net(vide ? 'Prénom Nom' : (cv.prenom + ' ' + cv.nom).trim()), titre = net(cv.titre || IDEES[cv.metier].titre);
    var contacts = [cv.tel, cv.email, cv.ville, cv.lien].map(net).filter(function (x) { return x.trim(); }); if (!contacts.length) contacts = ['Téléphone', 'E-mail', 'Ville'];
    var decor = function () {};
    function page(n) { while (P.length <= n) { P.push([]); decor(P.length - 1); } return P[n]; }
    function Flux(x, w, y, y2, bas) { this.x = x; this.w = w; this.y = y; this.y2 = y2; this.bas = bas; this.n = 0; }
    Flux.prototype.place = function (h) { if (this.y + h > this.bas && this.y > this.y2) { this.n++; this.y = this.y2; this.bas = 283; } page(this.n); };
    Flux.prototype.texte = function (t, f, z, c, o) {
      o = o || {}; var self = this, ih = z * MM * (o.ih || 1.42), dx = o.dx || 0;
      couper(t, f, z, this.w - dx).forEach(function (l, i) { self.place(ih); if (o.puce && !i) P[self.n].push(etoile(self.x + 1.3, self.y + z * MM * .62, 1.15, o.puce)); P[self.n].push({ k: 't', x: self.x + dx, y: self.y + z * MM * .98, t: l, f: f, z: z, c: c }); self.y += ih; });
      this.y += o.apres || 0;
    };
    var corps = function (F, t) { // rubriques principales
      if (cv.profil.trim()) { t(F, 'Profil'); F.texte(cv.profil.trim(), 'n', 10, E, { apres: 5 }); }
      var ex = cv.exp.filter(function (x) { return x.poste || x.lieu || x.missions.trim(); });
      if (ex.length || vide) t(F, 'Expériences');
      if (!ex.length && vide) F.texte('Vos stages, emplois et missions apparaîtront ici.', 'n', 10, G, { apres: 5 });
      ex.forEach(function (x) {
        F.place(16); if (x.poste) F.texte(x.poste, 'g', 11, E);
        var d = [x.lieu, x.dates].filter(Boolean).join(', '); if (d) F.texte(d, 'n', 9.5, C, { apres: 1 });
        x.missions.split('\n').forEach(function (m) { if (m.trim()) F.texte(m.trim().replace(/^[-•]\s*/, ''), 'n', 10, E, { dx: 5, puce: C, apres: .5 }); }); F.y += 4;
      });
      var fo = cv.form.filter(function (x) { return x.diplome || x.ecole; });
      if (fo.length || vide) t(F, 'Formation');
      if (!fo.length && vide) F.texte('Vos diplômes, du plus récent au plus ancien.', 'n', 10, G, { apres: 5 });
      fo.forEach(function (x) { F.place(11); if (x.diplome) F.texte(x.diplome, 'g', 11, E); var d = [x.ecole, x.dates].filter(Boolean).join(', '); if (d) F.texte(d, 'n', 9.5, G); F.y += 3.5; });
    };
    var cote = function (F, t, c1) {
      if (cv.comp.length) { t(F, 'Compétences'); cv.comp.forEach(function (x) { F.texte(x, 'n', 10, c1, { apres: .8 }); }); F.y += 5; }
      if (cv.langues.trim()) { t(F, 'Langues'); cv.langues.split(/[,;\n]/).forEach(function (x) { if (x.trim()) F.texte(x.trim(), 'n', 10, c1, { apres: .8 }); }); F.y += 5; }
      if (cv.interets.trim()) { t(F, 'Centres d\'intérêt'); F.texte(cv.interets.trim(), 'n', 10, c1); }
    };
    var rubrique = function (taille, c, trait) { return function (F, t) { F.place(20); F.texte(t, 't', taille, c, { ih: 1.25, apres: trait ? 1 : 1.8 }); if (trait) { P[F.n].push({ k: 'r', x: F.x, y: F.y, w: F.w, h: .7, c: c }); F.y += 3; } }; };

    if (cv.modele === 'mosaique') {
      decor = function (n) {
        P[n].push({ k: 'r', x: 0, y: 0, w: 68, h: 297, c: C });
        if (n) return;
        var c1 = mix(C, '#FFFFFF', .16), c2 = mix(C, '#FFFFFF', .32), c3 = mix(C, '#000000', .2);
        for (var i = 0; i < 4; i++) for (var j = 0; j < 2; j++) { var x = i * 17, y = 263 + j * 17, p = (i + j) % 2; P[n].push({ k: 'r', x: x, y: y, w: 17.05, h: 17.05, c: p ? c1 : c3 }); P[n].push(p ? { k: 'p', p: [[x + 8.5, y], [x + 17, y + 8.5], [x + 8.5, y + 17], [x, y + 8.5]], c: c2 } : etoile(x + 8.5, y + 8.5, 7.6, c2)); P[n].push({ k: 'c', x: x + 8.5, y: y + 8.5, r: 2.6, c: p ? c3 : C }); }
      };
      page(0); var S = new Flux(9, 50, 14, 14, 258), F = new Flux(79, 118, 16, 16, 283), blanc = '#FFFFFF';
      if (cv.photo) { P[0].push({ k: 'i', x: 9, y: 14, w: 36, h: 36, d: cv.photo }); S.y = 57; }
      F.texte(nom, 't', 29, E, { ih: 1.08, apres: 1.5 }); F.texte(titre, 'g', 13, C, { apres: 7 });
      var ts = rubrique(13, blanc); ts(S, 'Contact'); contacts.forEach(function (x) { S.texte(x, 'n', 9.5, blanc, { apres: 1 }); }); S.y += 5;
      cote(S, ts, blanc); corps(F, rubrique(15, C));
    } else if (cv.modele === 'bandeau') {
      page(0); var w = cv.photo ? 142 : 178, H = new Flux(16, w, 12, 12, 283);
      var haut = []; P[0] = haut; H.texte(nom, 't', 30, '#FFFFFF', { ih: 1.06, apres: 1 }); H.texte(titre, 'g', 13, '#FFFFFF', { apres: 2.5 }); H.texte(contacts.join('   '), 'n', 9.5, '#FFFFFF');
      var hb = Math.max(H.y + 8, cv.photo ? 52 : 0); haut.unshift({ k: 'r', x: 0, y: 0, w: 210, h: hb, c: C }); if (cv.photo) haut.push({ k: 'i', x: 162, y: (hb - 34) / 2, w: 34, h: 34, d: cv.photo });
      for (var i = 0; i < 21; i++) haut.push({ k: 'r', x: i * 10, y: hb, w: 10.05, h: 5, c: i % 2 ? mix(C, '#FFFFFF', .72) : mix(C, '#FFFFFF', .45) });
      var M = new Flux(16, 116, hb + 14, 16, 283), D = new Flux(144, 52, hb + 14, 16, 283); corps(M, rubrique(15, C)); cote(D, rubrique(13, C), E);
    } else {
      page(0); var R = new Flux(20, cv.photo ? 132 : 170, 16, 18, 283);
      if (cv.photo) P[0].push({ k: 'i', x: 160, y: 16, w: 30, h: 30, d: cv.photo });
      R.texte(nom, 't', 28, E, { ih: 1.08, apres: 1 }); R.texte(titre, 'g', 12.5, C, { apres: 1.5 }); R.texte(contacts.join('   '), 'n', 9.5, G); R.y = Math.max(R.y + 6, cv.photo ? 52 : 0); R.w = 170;
      var tr = rubrique(14, C, true); corps(R, tr);
      var ligne = function (t, x) { if (x) { tr(R, t); R.texte(x, 'n', 10, E, { apres: 5 }); } };
      ligne('Compétences', cv.comp.join(', ')); ligne('Langues', cv.langues.trim()); ligne('Centres d\'intérêt', cv.interets.trim());
    }
    return P;
  }

  // ── Dessin : aperçu SVG et PDF ──
  function dessiner(z) {
    var NS = 'http://www.w3.org/2000/svg', f = function (n, a) { var x = document.createElementNS(NS, n); Object.keys(a).forEach(function (k) { x.setAttribute(k, a[k]); }); return x; };
    z.replaceChildren.apply(z, composer(cvs[actif]).map(function (p, i) {
      var g = f('svg', { viewBox: '0 0 210 297', class: 'cv-page', role: 'img', 'aria-label': 'Aperçu du CV, page ' + (i + 1) });
      p.forEach(function (o) {
        if (o.k === 'r') g.append(f('rect', { x: o.x, y: o.y, width: o.w, height: o.h, fill: o.c }));
        if (o.k === 'c') g.append(f('circle', { cx: o.x, cy: o.y, r: o.r, fill: o.c }));
        if (o.k === 'p') g.append(f('polygon', { points: o.p.map(function (q) { return q.join(','); }).join(' '), fill: o.c }));
        if (o.k === 'i') g.append(f('image', { x: o.x, y: o.y, width: o.w, height: o.h, href: o.d }));
        if (o.k === 't') { var t = f('text', { x: o.x, y: o.y, 'font-size': o.z * MM, 'font-family': POLICES[o.f][0], fill: o.c }); t.textContent = o.t; g.append(t); }
      });
      return g;
    }));
  }
  var charge = {};
  function script(u) { return charge[u] || (charge[u] = new Promise(function (ok, non) { var x = document.createElement('script'); x.src = u; x.onload = ok; x.onerror = function () { delete charge[u]; non(new Error('reseau')); }; document.head.append(x); })); }
  async function base64(u) { var r = await fetch(u); if (!r.ok) throw new Error('reseau'); var b = new Uint8Array(await r.arrayBuffer()), t = ''; for (var i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(t); }
  async function pdf() {
    await prets; await script('/js/vendor/jspdf-4.umd.min.js');
    var cv = cvs[actif], d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    for (var k in POLICES) { d.addFileToVFS(POLICES[k][1] + '.ttf', await base64('/fonts/cv/' + POLICES[k][1] + '.ttf')); d.addFont(POLICES[k][1] + '.ttf', POLICES[k][0], 'normal'); }
    d.setProperties({ title: 'CV ' + (cv.prenom + ' ' + cv.nom).trim(), subject: cv.titre, author: (cv.prenom + ' ' + cv.nom).trim(), creator: 'Tafir' }); d.setLanguage('fr');
    composer(cv).forEach(function (p, i) {
      if (i) d.addPage();
      p.forEach(function (o) {
        if (o.k === 'i') return d.addImage(o.d, 'JPEG', o.x, o.y, o.w, o.h);
        if (o.k === 't') { d.setFont(POLICES[o.f][0], 'normal'); d.setFontSize(o.z); d.setTextColor(o.c); return d.text(o.t, o.x, o.y); }
        d.setFillColor(o.c);
        if (o.k === 'r') d.rect(o.x, o.y, o.w, o.h, 'F'); if (o.k === 'c') d.circle(o.x, o.y, o.r, 'F');
        if (o.k === 'p') d.lines(o.p.slice(1).map(function (q, n) { return [q[0] - o.p[n][0], q[1] - o.p[n][1]]; }), o.p[0][0], o.p[0][1], [1, 1], 'F', true);
      });
    });
    return d.output('blob');
  }

  // ── Word : un .docx est une archive de fichiers XML ──
  function crc(b) { var c = -1; for (var i = 0; i < b.length; i++) { c ^= b[i]; for (var k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return (c ^ -1) >>> 0; }
  function archive(F) {
    var enc = new TextEncoder(), L = [], fin = [], pos = 0;
    F.forEach(function (f) {
      var n = enc.encode(f[0]), b = typeof f[1] === 'string' ? enc.encode(f[1]) : f[1], h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), k = crc(b);
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 33, true); h.setUint32(14, k, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 33, true); c.setUint32(16, k, true); c.setUint32(20, b.length, true); c.setUint32(24, b.length, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
      L.push(h.buffer, n, b); fin.push(c.buffer, n); pos += 30 + n.length + b.length;
    });
    var t = fin.reduce(function (a, x) { return a + x.byteLength; }, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, F.length, true); e.setUint16(10, F.length, true); e.setUint32(12, t, true); e.setUint32(16, pos, true);
    return new Blob(L.concat(fin, [e.buffer]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function word() {
    var cv = cvs[actif], C = cv.couleur.slice(1), x = function (t) { return String(t).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var p = function (t, o) { o = o || {}; return '<w:p><w:pPr>' + (o.st ? '<w:pStyle w:val="' + o.st + '"/>' : '') + (o.suite ? '<w:keepNext/>' : '') + (o.puce ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : '') + '<w:spacing w:before="' + (o.av || 0) + '" w:after="' + (o.ap == null ? 40 : o.ap) + '"/></w:pPr>' + String(t).split('\n').map(function (l, i) { return '<w:r>' + (o.g || o.c || o.z ? '<w:rPr>' + (o.g ? '<w:b/>' : '') + (o.c ? '<w:color w:val="' + o.c + '"/>' : '') + (o.z ? '<w:sz w:val="' + o.z * 2 + '"/>' : '') + '</w:rPr>' : '') + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + x(l) + '</w:t></w:r>'; }).join('') + '</w:p>'; };
    var h = function (t) { return p(t, { st: 'Heading1', av: 240, ap: 80 }); }, b = '';
    b += p((cv.prenom + ' ' + cv.nom).trim() || 'Prénom Nom', { st: 'Title', ap: 20 }) + p(cv.titre || IDEES[cv.metier].titre, { g: 1, c: C, z: 13, ap: 60 }) + p([cv.tel, cv.email, cv.ville, cv.lien].filter(Boolean).join('  |  '), { c: '4A5070', ap: 80 });
    if (cv.profil.trim()) b += h('Profil') + p(cv.profil.trim());
    var ex = cv.exp.filter(function (e) { return e.poste || e.lieu || e.missions.trim(); }), fo = cv.form.filter(function (e) { return e.diplome || e.ecole; });
    if (ex.length) b += h('Expériences') + ex.map(function (e) { return p(e.poste || e.lieu, { g: 1, z: 11, av: 100, ap: 0, suite: 1 }) + p([e.poste ? e.lieu : '', e.dates].filter(Boolean).join(', '), { c: C, ap: 40, suite: 1 }) + e.missions.split('\n').filter(function (m) { return m.trim(); }).map(function (m) { return p(m.trim().replace(/^[-•]\s*/, ''), { puce: 1, ap: 20 }); }).join(''); }).join('');
    if (fo.length) b += h('Formation') + fo.map(function (e) { return p(e.diplome || e.ecole, { g: 1, z: 11, av: 60, ap: 0, suite: 1 }) + p([e.diplome ? e.ecole : '', e.dates].filter(Boolean).join(', '), { c: '4A5070' }); }).join('');
    if (cv.comp.length) b += h('Compétences') + p(cv.comp.join(', ')); if (cv.langues.trim()) b += h('Langues') + p(cv.langues.trim()); if (cv.interets.trim()) b += h('Centres d\'intérêt') + p(cv.interets.trim());
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', T = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', RP = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    return archive([['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + T + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + T + 'styles+xml"/><Override PartName="/word/numbering.xml" ContentType="' + T + 'numbering+xml"/></Types>'],
      ['_rels/.rels', X + RP + '<Relationship Id="rId1" Type="' + R + 'officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', X + RP + '<Relationship Id="rId1" Type="' + R + 'styles" Target="styles.xml"/><Relationship Id="rId2" Type="' + R + 'numbering" Target="numbering.xml"/></Relationships>'],
      ['word/styles.xml', X + '<w:styles ' + W + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:color w:val="14194A"/><w:sz w:val="52"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="2" w:color="' + C + '"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="' + C + '"/><w:sz w:val="28"/></w:rPr></w:style></w:styles>'],
      ['word/numbering.xml', X + '<w:numbering ' + W + '><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'],
      ['word/document.xml', X + '<w:document ' + W + '><w:body>' + b + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="964" w:right="1077" w:bottom="964" w:left="1077" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>']]);
  }

  // ── Fichiers ──
  function fichier(ext) { var c = cvs[actif]; return ('CV ' + c.prenom + ' ' + c.nom + ' ' + c.metier).replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.' + ext; }
  function telecharger(b, n) { var u = URL.createObjectURL(b), a = el('a'); a.href = u; a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
  function etape(n) { try { window.va('pageview', { route: '/etape/' + n, path: '/etape/' + n }); } catch (e) {} }
  var info; function dire(t, ko) { info.textContent = t; info.className = 'st-msg ' + (ko ? 'ko' : 'ok'); }
  function manque() { var c = cvs[actif]; return !c.prenom || !c.nom ? 'Écrivez d\'abord votre prénom et votre nom.' : !c.email && !c.tel ? 'Ajoutez un e-mail ou un téléphone, pour qu\'on puisse vous répondre.' : ''; }
  async function sortir(b, quoi) {
    var m = manque(); if (m) return dire(m, true);
    b.disabled = true; dire('Préparation…');
    try {
      if (quoi === 'word') { telecharger(word(), fichier('docx')); dire('Votre fichier Word est prêt.'); }
      else {
        var x = await pdf();
        if (quoi === 'pdf') { telecharger(x, fichier('pdf')); dire('Votre PDF est prêt.'); }
        else {
          var f = new File([x], fichier('pdf'), { type: 'application/pdf' });
          if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'CV' }); dire('C\'est partagé.'); }
          else { telecharger(x, fichier('pdf')); dire('Votre appareil ne partage pas de fichier depuis une page. Le PDF est téléchargé : joignez-le à votre message.'); }
        }
      }
      etape('cv-' + quoi); alertes();
    } catch (e) { if (e.name === 'AbortError') dire(''); else dire('Le fichier n\'a pas pu être créé. Vérifiez votre connexion, puis réessayez.', true); }
    b.disabled = false;
  }
  // Le formulaire d'alertes, plus bas, reprend le prénom et l'e-mail : la personne reste libre de l'envoyer.
  function alertes() { var c = cvs[actif], p = { 'l-nom': c.prenom, 'l-email': c.email, 'l-metier': c.metier, 'l-ville': c.ville }; Object.keys(p).forEach(function (k) { var x = document.getElementById(k); if (x && !x.value) { x.value = p[k]; if (x.selectedIndex === -1) x.value = ''; } }); }

  // ── Écran ──
  function tuile(m) { var k = m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-'), t = el('span', null, 'tuile m-' + k); t.innerHTML = '<svg class="i" aria-hidden="true"><use href="/stages/icones.svg?v=1#' + k + '"/></svg>'; return t; }
  function choisirMetier(titre, texte, suite, annuler) {
    var z = el('div', null, 'cv-metiers'); METIERS.forEach(function (m) { var b = bouton('', '', function () { suite(m); }); b.append(tuile(m), el('span', m)); z.append(b); });
    app.replaceChildren(el('h2', titre), el('p', texte), z);
    if (annuler) app.append(bouton('Revenir à mes CV', 'petit-b', ecran));
    if (!cvs.length) { var l = el('div', null, 'cv-bas'); l.append(reprendre()); app.append(l); }
  }
  function nouveau(base) {
    if (cvs.length >= MAX) return dire('Vous avez déjà ' + MAX + ' CV. Supprimez-en un pour continuer.', true);
    choisirMetier(base ? 'Copier ce CV pour quel métier ?' : 'Pour quel métier ?', base ? 'Vos informations sont reprises. Vous adaptez ensuite le titre, le profil et les compétences.' : 'Vous pourrez en créer un autre ensuite, sans tout ressaisir.', function (m) {
      var c = base ? propre(JSON.parse(JSON.stringify(base))) : propre({ metier: m, exp: [{}], form: [{}] });
      c.id = id(); c.metier = m; c.titre = IDEES[m].titre; if (base) { c.profil = ''; c.comp = []; }
      cvs.push(c); actif = cvs.length - 1; garder(); ecran(); etape('cv-cree');
    }, cvs.length > 0);
  }
  function reprendre() {
    var i = el('input'); i.type = 'file'; i.accept = '.json,application/json'; i.hidden = true; i.id = 'cv-reprendre';
    i.onchange = async function () { try { var l = JSON.parse(await i.files[0].text()); if (!l || l.format !== 'tafir-cv' || !Array.isArray(l.cv) || !l.cv.length) throw 0; var pris = l.cv.map(propre); pris.forEach(function (c) { var k = cvs.findIndex(function (x) { return x.id === c.id; }); if (k >= 0) cvs[k] = c; else if (cvs.length < MAX) cvs.push(c); }); actif = 0; garder(); ecran(); } catch (e) { window.alert('Ce fichier n\'est pas une sauvegarde de CV Tafir.'); } };
    var b = el('span'); b.append(i, bouton('Ouvrir une sauvegarde', 'petit-b', function () { i.click(); })); return b;
  }

  function ecran() {
    if (!cvs.length) return nouveau();
    if (actif >= cvs.length) actif = 0;
    var cv = cvs[actif], I = IDEES[cv.metier], rendu = el('div'), timer;
    var maj = function () { clearTimeout(timer); timer = setTimeout(function () { garder(); dessiner(rendu); if (!stockageOk) dire('Votre navigateur ne peut pas enregistrer ce CV. Téléchargez-le avant de fermer la page.', true); }, 120); };
    var champ = function (o, k, t, opt) {
      opt = opt || {}; var d = el('div'), l = el('label', t), i = el(opt.lignes ? 'textarea' : 'input'); i.id = 'cv-' + k + (opt.n == null ? '' : '-' + opt.n); l.htmlFor = i.id; if (opt.lignes) i.rows = opt.lignes; else i.type = opt.type || 'text';
      i.maxLength = opt.max || 120; i.value = o[k]; if (opt.ex) i.placeholder = opt.ex; if (opt.auto) i.autocomplete = opt.auto; i.oninput = function () { o[k] = i.value; maj(); }; d.append(l, i); d.champ = i; return d;
    };
    var duo = function () { var d = el('div', null, 'st-deux'); d.append.apply(d, arguments); return d; };
    var rub = function (t, ouvert) { var d = el('details'), c = el('div'); d.open = ouvert; d.append(el('summary', t), c); d.c = c; return d; };
    var idees = function (l, f, enLigne) { var z = el('div', null, 'idees' + (enLigne ? ' large-i' : '')); l.forEach(function (x) { z.append(bouton(x, '', function () { f(x); this.remove(); maj(); })); }); return z; };

    var onglets = el('div', null, 'cv-liste'); cvs.forEach(function (c, i) { var b = bouton('', '', function () { actif = i; ecran(); }); b.setAttribute('aria-pressed', i === actif); b.append(tuile(c.metier), el('span', 'CV ' + c.metier.toLowerCase())); onglets.append(b); }); onglets.append(bouton('Nouveau CV', 'plus', function () { nouveau(); }));

    var S = el('div', null, 'cv-saisie');
    var a = rub('Vous', true); a.c.append(duo(champ(cv, 'prenom', 'Prénom', { max: 40, auto: 'given-name' }), champ(cv, 'nom', 'Nom', { max: 50, auto: 'family-name' }), champ(cv, 'email', 'E-mail', { type: 'email', auto: 'email' }), champ(cv, 'tel', 'Téléphone', { type: 'tel', max: 30, auto: 'tel' }), champ(cv, 'ville', 'Ville', { max: 60 }), champ(cv, 'lien', 'Profil LinkedIn (facultatif)', {})));
    var ph = el('div', null, 'cv-photo'), pi = el('input'); pi.type = 'file'; pi.accept = 'image/*'; pi.hidden = true; pi.id = 'cv-photo';
    pi.onchange = function () { var im = new Image(), u = URL.createObjectURL(pi.files[0]); im.onload = function () { var t = Math.min(im.width, im.height), k = el('canvas'); k.width = k.height = 420; var g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 420, 420); g.drawImage(im, (im.width - t) / 2, (im.height - t) / 4, t, t, 0, 0, 420, 420); cv.photo = k.toDataURL('image/jpeg', .86); URL.revokeObjectURL(u); garder(); ecran(); }; im.onerror = function () { dire('Cette image ne peut pas être lue. Essayez une photo JPG ou PNG.', true); }; im.src = u; };
    if (cv.photo) { var im = el('img'); im.src = cv.photo; im.alt = 'Votre photo'; ph.append(im); } ph.append(pi, bouton(cv.photo ? 'Changer la photo' : 'Ajouter une photo (facultatif)', 'petit-b', function () { pi.click(); })); if (cv.photo) ph.append(bouton('Retirer', 'petit-b r', function () { cv.photo = ''; garder(); ecran(); })); a.c.append(ph);

    var b = rub('Titre et profil', true), pr = champ(cv, 'profil', 'Votre profil en deux phrases', { lignes: 4, max: 900 }); b.c.append(champ(cv, 'titre', 'Titre du CV', { max: 80 }), pr, el('p', 'Des exemples à adapter :', 'st-aide'), idees(I.profil, function (x) { cv.profil = (cv.profil.trim() + ' ' + x).trim(); pr.champ.value = cv.profil; }));

    var blocs = function (R, l, champs, vide, ajout) { l.forEach(function (o, n) { var z = el('div', null, 'cv-bloc'); champs(z, o, n); var ac = el('div', null, 'actions'); if (n) ac.append(bouton('Monter', 'petit-b', function () { l.splice(n - 1, 0, l.splice(n, 1)[0]); garder(); ecran(); })); ac.append(bouton('Supprimer', 'petit-b r', function () { l.splice(n, 1); garder(); ecran(); })); z.append(ac); R.c.append(z); }); if (l.length < 15) R.c.append(bouton(ajout, 'petit-b', function () { l.push(vide()); garder(); ecran(); })); };
    var c = rub('Expériences et stages', true); blocs(c, cv.exp, function (z, o, n) { var mi = champ(o, 'missions', 'Ce que vous avez fait, une ligne par mission', { lignes: 5, max: 1500, n: n }); z.append(champ(o, 'poste', 'Poste', { n: n, ex: 'Exemple : stagiaire en ' + cv.metier.toLowerCase() }), duo(champ(o, 'lieu', 'Structure et ville', { n: n, ex: 'Exemple : cabinet, Rabat' }), champ(o, 'dates', 'Dates', { n: n, ex: 'Exemple : mars à juin 2026' })), mi, idees(I.missions.filter(function (x) { return o.missions.indexOf(x) < 0; }), function (x) { o.missions = (o.missions.trim() ? o.missions.trim() + '\n' : '') + x; mi.champ.value = o.missions; })); }, function () { return { poste: '', lieu: '', dates: '', missions: '' }; }, 'Ajouter une expérience');
    var d = rub('Formation', true); blocs(d, cv.form, function (z, o, n) { z.append(champ(o, 'diplome', 'Diplôme', { n: n, ex: 'Exemple : licence en économie et gestion' }), duo(champ(o, 'ecole', 'École et ville', { n: n }), champ(o, 'dates', 'Année', { n: n, ex: 'Exemple : 2025' }))); }, function () { return { diplome: '', ecole: '', dates: '' }; }, 'Ajouter une formation');

    var e = rub('Compétences et langues', true), cz = { t: cv.comp.join(', ') }, co = champ(cz, 't', 'Compétences, séparées par des virgules', { lignes: 3, max: 900 }); var lire = function () { cv.comp = co.champ.value.split(/[,;\n]/).map(function (x) { return x.trim().slice(0, 50); }).filter(Boolean).slice(0, 20); };
    co.champ.oninput = function () { lire(); maj(); }; e.c.append(co, idees(I.comp.filter(function (x) { return cv.comp.indexOf(x) < 0; }), function (x) { co.champ.value = (co.champ.value.trim().replace(/,$/, '') ? co.champ.value.trim().replace(/,$/, '') + ', ' : '') + x; lire(); }, true), champ(cv, 'langues', 'Langues et niveaux', { max: 200, ex: 'Exemple : arabe langue maternelle, français courant' }), champ(cv, 'interets', 'Centres d\'intérêt (facultatif)', { max: 200 }));
    S.append(a, b, c, d, e);

    var R = el('div', null, 'cv-rendu'), st = el('div', null, 'cv-style'), sg = el('div', null, 'seg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Modèle');
    MODELES.forEach(function (m) { var x = bouton(m[1], '', function () { cv.modele = m[0]; sg.querySelectorAll('button').forEach(function (y) { y.setAttribute('aria-pressed', y === x); }); maj(); }); x.setAttribute('aria-pressed', cv.modele === m[0]); sg.append(x); });
    var pa = el('div', null, 'pastilles'); COULEURS.forEach(function (m) { var x = bouton('', '', function () { cv.couleur = m[0]; pa.querySelectorAll('button').forEach(function (y) { y.setAttribute('aria-pressed', y === x); }); maj(); }); x.style.background = m[0]; x.setAttribute('aria-label', m[1]); x.title = m[1]; x.setAttribute('aria-pressed', cv.couleur === m[0]); pa.append(x); });
    st.append(sg, pa); info = el('p', '', 'st-msg'); info.setAttribute('role', 'status');
    var ac = el('div', null, 'cv-actions'); [['Télécharger en PDF', '', 'pdf'], ['Télécharger en Word', 'c', 'word'], ['Partager le PDF', 'c', 'partage']].forEach(function (x) { var y = bouton(x[0], 'b ' + x[1], function () { sortir(y, x[2]); }); ac.append(y); }); ac.append(bouton('Copier pour un autre métier', 'b c', function () { nouveau(cv); }));
    var su = el('div', null, 'cv-suite'); su.append(el('h3', 'Faites-vous trouver'), el('p', 'Publiez une recherche avec les informations de ce CV. Seul votre prénom sera visible.'), bouton('Publier ma recherche', 'b', function () {
      var f = cv.form.find(function (x) { return x.diplome; });
      try { sessionStorage.setItem('tafir_cv_annonce', JSON.stringify({ titre: cv.titre, nom: cv.prenom, ville: cv.ville.slice(0, 50), metier: cv.metier, desc: cv.profil, formation: f ? [f.diplome, f.ecole].filter(Boolean).join(', ').slice(0, 90) : '', email: cv.email, competences: cv.comp.filter(function (x) { return PUBLIABLES.indexOf(x) >= 0; }).slice(0, 8) })); } catch (x) {}
      location.href = '/stages/publier.html?type=demande&cv=1';
    }));
    var ba = el('div', null, 'cv-bas'); ba.append(bouton('Télécharger une sauvegarde', 'petit-b', function () { telecharger(new Blob([JSON.stringify({ format: 'tafir-cv', cv: cvs })], { type: 'application/json' }), 'sauvegarde-cv-tafir.json'); }), reprendre(), bouton('Supprimer ce CV', 'petit-b r', function () { if (!confirm('Supprimer ce CV de cet appareil ? C\'est définitif.')) return; cvs.splice(actif, 1); actif = 0; garder(); ecran(); }));
    R.append(st, ac, info, rendu, su, ba);

    var G = el('div', null, 'cv-grille'), vues = el('div', null, 'cv-vues seg'); G.dataset.vue = ecran.vue || 'saisie';
    [['saisie', 'Remplir'], ['rendu', 'Voir et télécharger']].forEach(function (x) { var y = bouton(x[1], '', function () { G.dataset.vue = ecran.vue = x[0]; vues.querySelectorAll('button').forEach(function (k) { k.setAttribute('aria-pressed', k === y); }); app.scrollIntoView(); }); y.setAttribute('aria-pressed', G.dataset.vue === x[0]); vues.append(y); });
    G.append(S, R); app.replaceChildren(onglets, el('p', 'Enregistré sur cet appareil. Tafir ne reçoit pas vos CV.', 'st-aide'), vues, G);
    prets.then(function () { dessiner(rendu); });
  }
  ecran(); var nc = document.getElementById('n-cv'); if (nc) nc.setAttribute('aria-current', 'page');
})();

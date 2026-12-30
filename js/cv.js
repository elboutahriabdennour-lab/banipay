// Tafir Emploi — cv.js : atelier de CV. Tout reste sur l'appareil (localStorage) : rien n'est envoyé à Tafir.
// Un seul moteur de mise en page produit une liste de tracés, dessinée en SVG (aperçu) et en PDF (fichier) : les deux sont identiques.
(function () {
  var app = document.getElementById('cv-app');
  var CLE = 'tafir_cv', MAX = 12;
  var TM = window.TafirMetiers, METIERS = TM.FAMILLES;
  var COULEURS = [['#1B5E4B', 'Vert Tafir'], ['#0F1F1A', 'Noir'], ['#2340D9', 'Bleu cobalt'], ['#14194A', 'Bleu nuit'], ['#A3243B', 'Grenade'], ['#0E6B57', 'Vert'], ['#6A2C70', 'Prune'], ['#C2410C', 'Terre'], ['#3B4252', 'Ardoise']];
  var MODELES = window.TafirModeles; // js/cv-modeles.js
  var FAMILLES = { moderne: ['Moderne', 'inter-400', 'inter-700', 'gabarito-800'], ronde: ['Ronde', 'poppins-400', 'poppins-700', 'poppins-700'], nette: ['Nette', 'montserrat-400', 'montserrat-700', 'montserrat-800'], elegante: ['Élégante', 'lora-400', 'lora-700', 'lora-700'], livre: ['Livre', 'garamond-400', 'garamond-700', 'garamond-700'], presse: ['Presse', 'worksans-400', 'worksans-700', 'playfair-700'], douce: ['Douce', 'nunito-400', 'nunito-700', 'nunito-800'], travail: ['Bureau', 'worksans-400', 'worksans-700', 'worksans-700'], etroite: ['Étroite', 'barlow-400', 'barlow-600', 'barlow-800'], slab: ['Machine', 'slab-400', 'slab-700', 'slab-700'] };
  var RUBRIQUES = { profil: 'Profil', exp: 'Expériences', form: 'Formation', comp: 'Compétences', langues: 'Langues', interets: 'Centres d\'intérêt' }, COTE = ['comp', 'langues', 'interets'];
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
    'Assistanat de gestion': { titre: 'Assistant de gestion', profil: ['Organisé et à l\'écoute, je fais avancer les dossiers et je garde une administration claire.', 'Polyvalent, je passe facilement de la facturation à l\'accueil des clients.'], missions: ['Création des devis et des factures', 'Suivi des paiements et relances clients', 'Classement des pièces pour le comptable', 'Gestion des agendas et du courrier', 'Suivi des commandes et des fournisseurs'], comp: ['Excel', 'Relance clients', 'Saisie comptable', 'Reporting', 'Odoo'] },
    'Banque et assurance': { titre: 'Chargé de clientèle', profil: ['À l\'écoute et rigoureux, je conseille les clients et je monte des dossiers complets.', 'Formé à la banque et à l\'assurance, je sais expliquer un produit simplement.'], missions: ['Accueil et conseil des clients', 'Ouverture et suivi des comptes', 'Montage de dossiers de crédit', 'Suivi des contrats et des sinistres', 'Contrôle des pièces et de la conformité'], comp: ['Relation client', 'Analyse de crédit', 'Excel', 'Contrôle interne', 'Reporting'] },
    'Ressources humaines': { titre: 'Chargé de ressources humaines', profil: ['Organisé et discret, j\'accompagne les salariés de l\'embauche au départ.', 'J\'aime le contact et je tiens des dossiers à jour et faciles à retrouver.'], missions: ['Rédaction et diffusion des offres d\'emploi', 'Tri des candidatures et premiers entretiens', 'Préparation des contrats de travail', 'Suivi des congés et des absences', 'Organisation des formations'], comp: ['Recrutement', 'CNSS', 'Paie', 'Excel', 'Droit du travail'] },
    'Achats et logistique': { titre: 'Assistant achats et logistique', profil: ['Je compare, je négocie et je suis les commandes jusqu\'à la livraison.', 'Méthodique, je veille au niveau des stocks et aux délais.'], missions: ['Demandes de prix et comparaison des offres', 'Passation et suivi des commandes', 'Suivi des stocks et inventaires', 'Relation avec les fournisseurs et les transporteurs', 'Contrôle des factures fournisseurs'], comp: ['Gestion de stock', 'Négociation', 'Excel', 'SAP', 'Import-export'] },
    'Informatique de gestion': { titre: 'Consultant ERP junior', profil: ['Je fais le lien entre les équipes finance et les outils informatiques.', 'Curieux et pédagogue, j\'aide les utilisateurs à tirer parti de leur logiciel.'], missions: ['Recueil des besoins des utilisateurs', 'Paramétrage et tests du logiciel', 'Formation et assistance des utilisateurs', 'Création de rapports et de tableaux de bord', 'Contrôle de la qualité des données'], comp: ['SAP', 'Sage', 'Odoo', 'Power BI', 'SQL', 'Excel'] },
    'Autre métier': { titre: '', profil: ['Sérieux et motivé, j\'apprends vite et je respecte les délais.', 'Organisé et à l\'aise en équipe, je cherche un poste où progresser.'], missions: ['Suivi des dossiers au quotidien', 'Relation avec les clients et les partenaires', 'Préparation de documents et de rapports', 'Travail en équipe sur des projets'], comp: ['Excel', 'Word', 'Organisation', 'Travail en équipe', 'Communication'] }
  };
  function metierDe(c) { return c.poste || c.metier; }

  // ── Données ──
  function el(tag, txt, cl) { var x = document.createElement(tag); if (txt != null) x.textContent = txt; if (cl) x.className = cl; return x; }
  function bouton(t, cl, f) { var b = el('button', t, cl); b.type = 'button'; b.onclick = f; return b; }
  function s(v, n) { return typeof v === 'string' ? v.slice(0, n || 200) : ''; }
  function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function propre(c) {
    c = c && typeof c === 'object' ? c : {};
    var liste = function (l, champs) { return (Array.isArray(l) ? l : []).slice(0, 15).map(function (x) { var o = {}; champs.forEach(function (k) { o[k] = s(x && x[k], k === 'missions' ? 1500 : 120); }); return o; }); };
    var m = Object.prototype.hasOwnProperty.call(MODELES, c.modele) ? c.modele : 'zellige', M = MODELES[m], parmi = function (v, l, d) { return l.indexOf(v) >= 0 ? v : d; };
    var o = { id: /^[a-z0-9]{4,30}$/.test(c.id || '') ? c.id : id(), metier: parmi(c.metier, METIERS, 'Comptabilité'), poste: s(c.poste, 60), modele: m, couleur: /^#[0-9a-f]{6}$/i.test(c.couleur || '') ? c.couleur : M.couleur, police: parmi(c.police, Object.keys(FAMILLES), M.police), niv: parmi(c.niv, ['texte', 'points', 'barres'], M.niv), taille: parmi(c.taille, [.92, 1, 1.08], 1), air: parmi(c.air, [.8, 1, 1.25], 1), forme: parmi(c.forme, ['carre', 'rond', 'etoile'], M.photo || 'carre'),
      prenom: s(c.prenom, 40), nom: s(c.nom, 50), titre: s(c.titre, 80), email: s(c.email, 120), tel: s(c.tel, 30), ville: s(c.ville, 60), lien: s(c.lien, 120), photo: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(c.photo || '') ? c.photo : '',
      profil: s(c.profil, 900), exp: liste(c.exp, ['poste', 'lieu', 'dates', 'missions']), form: liste(c.form, ['diplome', 'ecole', 'dates']), langues: s(c.langues, 200), interets: s(c.interets, 200),
      comp: (Array.isArray(c.comp) ? c.comp : []).map(function (x) { return { n: s(typeof x === 'string' ? x : x && x.n, 50), v: Math.min(5, Math.max(1, Math.round(Number(x && x.v)) || 3)) }; }).slice(0, 20),
      libres: (Array.isArray(c.libres) ? c.libres : []).slice(0, 6).map(function (x) { return { id: 'l' + s(x && x.id, 12).replace(/[^a-z0-9]/gi, ''), titre: s(x && x.titre, 50), texte: s(x && x.texte, 1200) }; }), titres: {}, ordre: [], importe: c.importe === true, compte: c.compte === true, maj: Math.max(0, Number(c.maj) || 0) };
    Object.keys(RUBRIQUES).forEach(function (k) { if (c.titres && s(c.titres[k], 40)) o.titres[k] = s(c.titres[k], 40); });
    var toutes = Object.keys(RUBRIQUES).concat(o.libres.map(function (x) { return x.id; }));
    (Array.isArray(c.ordre) ? c.ordre : []).concat(toutes).forEach(function (k) { if (toutes.indexOf(k) >= 0 && o.ordre.indexOf(k) < 0) o.ordre.push(k); });
    return o;
  }
  var cvs = [], actif = 0, stockageOk = true;
  try { cvs = (JSON.parse(localStorage.getItem(CLE)) || []).map(propre).slice(0, MAX); } catch (e) { cvs = []; }
  function garder() { try { localStorage.setItem(CLE, JSON.stringify(cvs)); stockageOk = true; } catch (e) { stockageOk = false; } }

  // ── Mise en page (en millimètres, A4) ──
  var MM = 25.4 / 72, ctx = document.createElement('canvas').getContext('2d'), chargees = {};
  if ('fontKerning' in ctx) ctx.fontKerning = 'none';
  function police(cv, f) { return FAMILLES[cv.police][{ n: 1, g: 2, t: 3 }[f]]; }
  function polices(fam) { return Promise.all(FAMILLES[fam].slice(1).map(function (n) { return chargees[n] || (chargees[n] = new FontFace('CV' + n, 'url(/fonts/cv/' + n + '.ttf)').load().then(function (x) { document.fonts.add(x); }).catch(function () { delete chargees[n]; })); })); }
  var fam = 'moderne'; // famille en cours de mesure
  function net(t) { return String(t || '').replace(/[\u00a0\u2009\u202f\t]/g, ' ').replace(/\u2011/g, '-').replace(/[^\n\u0020-\u007e\u00a1-\u017e\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/g, ''); }
  var OEIL = { livre: 1.1, etroite: 1.05 }; // polices au dessin plus petit
  function large(t, f, z) { ctx.font = '100px CV' + FAMILLES[fam][{ n: 1, g: 2, t: 3 }[f]]; return ctx.measureText(t).width / 100 * z * MM; }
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

  // Couleurs toujours lisibles, même avec une teinte claire choisie librement.
  function clarte(h) { var v = [1, 3, 5].map(function (i) { var x = parseInt(h.substr(i, 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }
  function surFond(h) { return clarte(h) > .22 ? '#14194A' : '#FFFFFF'; }
  function lisible(h) { for (var i = 0; i < 12 && 1.05 / (clarte(h) + .05) < 4.6; i++) h = mix(h, '#14194A', .15); return h; }
  function carreau(p, x, y, t, i, c) { // un carreau de zellige en camaïeu
    var m = t / 2; p.push({ k: 'r', x: x, y: y, w: t + .06, h: t + .06, c: i % 2 ? c[0] : c[1] });
    p.push(i % 2 ? { k: 'p', p: [[x + m, y], [x + t, y + m], [x + m, y + t], [x, y + m]], c: c[2] } : etoile(x + m, y + m, t * .45, c[2])); p.push({ k: 'c', x: x + m, y: y + m, r: t * .15, c: i % 2 ? c[1] : c[3] });
  }

  function composer(cv) {
    fam = cv.police;
    var M = MODELES[cv.modele], P = [], base = cv.couleur, C = lisible(base), E = '#14194A', G = '#4A5070', S = cv.taille * (OEIL[cv.police] || 1), A = cv.air, vide = !cv.prenom && !cv.nom, partie = 'vous';
    var fondCote = M.fond === 'plein' ? base : M.fond === 'nuit' ? '#14194A' : M.fond === 'clair' ? mix(base, '#FFFFFF', .88) : '', encreCote = M.fond === 'plein' ? surFond(base) : M.fond === 'nuit' ? '#FFFFFF' : E;
    var nom = net(vide ? 'Prénom Nom' : (cv.prenom + ' ' + cv.nom).trim()), titre = net(cv.titre || IDEES[cv.metier].titre || metierDe(cv));
    var contacts = [cv.tel, cv.email, cv.ville, cv.lien].map(net).filter(function (x) { return x.trim(); }); if (!contacts.length) contacts = ['Téléphone', 'E-mail', 'Ville'];
    var ton = [mix(base, '#FFFFFF', .16), mix(base, '#000000', .2), mix(base, '#FFFFFF', .36), base];
    var sx = M.cote === 'g' ? 0 : 142, haut = 0, decor = function (n) {
      if (M.papier) mettre(n, { k: 'r', x: 0, y: 0, w: 210, h: 297, c: mix(base, '#FFFFFF', .93) });
      if (M.motif === 'bord') mettre(n, { k: 'r', x: 0, y: 0, w: 7, h: 297, c: base });
      if (M.motif === 'bordzellige') for (var bz = 0; bz < 33; bz++) carreau(P[n], 0, bz * 9, 9, bz, ton);
      if (M.motif === 'pied') for (var pz = 0; pz < 27; pz++) carreau(P[n], pz * 8, 289, 8, pz, ton);
      if (M.motif === 'angle') { mettre(n, { k: 'p', p: [[210, 0], [210, 34], [150, 0]], c: base }); mettre(n, { k: 'p', p: [[210, 0], [210, 18], [178, 0]], c: ton[1] }); mettre(n, { k: 'p', p: [[0, 297], [0, 279], [32, 297]], c: ton[2] }); }
      if (M.motif === 'soleil' && !n) [[34, .7], [26, .45], [18, .2], [10, 0]].forEach(function (q) { mettre(n, { k: 'c', x: 210, y: 0, r: q[0], c: mix(base, '#FFFFFF', q[1]) }); });
      if (M.motif === 'points' && !n) for (var qa = 0; qa < 8; qa++) for (var qb = 0; qb < 5; qb++) mettre(n, { k: 'c', x: 172 + qa * 4.4, y: 7 + qb * 4.4, r: .8, c: mix(base, '#FFFFFF', .35) });
      if (M.motif === 'lignes') [8, 9.8, 11.6].forEach(function (y, i) { mettre(n, { k: 'r', x: 20, y: y, w: 170, h: [1, .5, .25][i], c: C }); mettre(n, { k: 'r', x: 20, y: 297 - y, w: 170, h: [1, .5, .25][i], c: C }); });
      if (M.fond === 'trait2') mettre(n, { k: 'r', x: 72, y: n ? 16 : haut + 8, w: .4, h: n ? 265 : 270 - haut, c: mix(base, '#FFFFFF', .5) });
      if (fondCote) mettre(n, { k: 'r', x: sx, y: n ? 0 : haut, w: 68, h: 297 - (n ? 0 : haut), c: fondCote });
      if (M.fond === 'trait') mettre(n, { k: 'r', x: 141, y: 16, w: .4, h: 265, c: mix(base, '#FFFFFF', .5) });
      if (M.motif === 'colonne' && !n) for (var i = 0; i < 8; i++) carreau(P[0], sx + (i % 4) * 17, 263 + (i > 3 ? 17 : 0), 17, i + (i > 3 ? 1 : 0), ton);
      if (M.motif === 'cadre') { [[7, 7, 196, .5], [7, 289.5, 196, .5]].forEach(function (r) { mettre(n, { k: 'r', x: r[0], y: r[1], w: r[2], h: r[3], c: C }); }); [7, 202.5].forEach(function (x) { mettre(n, { k: 'r', x: x, y: 7, w: .5, h: 283, c: C }); }); [[7, 7], [203, 7], [7, 290], [203, 290]].forEach(function (q) { P[n].push(etoile(q[0], q[1], 4.4, '#FFFFFF'), etoile(q[0], q[1], 3.4, C)); }); }
    };
    function mettre(n, o) { P[n].push(o); }
    function page(n) { while (P.length <= n) { P.push([]); decor(P.length - 1); } return P[n]; }
    function Flux(x, w, y, y2, bas) { this.x = x; this.w = w; this.y = y; this.y2 = y2; this.bas = bas; this.n = 0; }
    Flux.prototype.place = function (h) { if (this.y + h > this.bas && this.y > this.y2) { this.n++; this.y = this.y2; this.bas = 281; } page(this.n); };
    Flux.prototype.texte = function (t, f, z, c, o) {
      o = o || {}; z *= S; var self = this, ih = z * MM * (o.ih || 1.42), dx = o.dx || 0, w = (o.w || this.w) - dx;
      couper(t, f, z, w).forEach(function (l, i) { self.place(ih); if (o.puce && !i) { var bx = self.x + (o.dx - 3.7), by = self.y + z * MM * .62; mettre(self.n, M.puce === 'rond' ? { k: 'c', x: bx, y: by, r: .75 * S, c: o.puce } : M.puce === 'carre' ? { k: 'r', x: bx - .7 * S, y: by - .7 * S, w: 1.4 * S, h: 1.4 * S, c: o.puce } : M.puce === 'tiret' ? { k: 'r', x: bx - 1.1 * S, y: by - .15, w: 2.2 * S, h: .35, c: o.puce } : etoile(bx, by, 1.15 * S, o.puce)); } mettre(self.n, { k: 't', x: self.x + dx + (o.centre ? (w - large(l, f, z)) / 2 : 0), y: self.y + z * MM * .98, t: l, f: f, z: z, c: c, r: partie }); self.y += ih; });
      this.y += (o.apres || 0) * A;
    };
    function photo(x, y, t) { if (cv.photo) mettre(0, { k: 'i', x: x, y: y, w: t, h: t, d: cv.photo, f: cv.forme, r: 'vous' }); }

    // Titres de rubrique
    function rubrique(F, t, cote) {
      var c = cote && fondCote && M.fond !== 'clair' ? encreCote : C, z = cote ? 13 : 15; F.place(20 * S); var y = F.y, n = F.n;
      if (M.titres === 'etiquette') { var h = z * S * MM * 1.55, w = Math.min(F.w, large(net(t), 't', z * S) + 6), f2 = cote && fondCote ? base : C; mettre(n, { k: 'r', x: F.x, y: y, w: w, h: h, c: f2 }); mettre(n, { k: 't', x: F.x + 3, y: y + h * .7, t: net(t), f: 't', z: z * S, c: surFond(f2), r: partie }); F.y = y + h + 2.4 * A; return; }
      if (M.titres === 'barre') { mettre(n, { k: 'r', x: F.x, y: y + .8, w: 1.6, h: z * S * MM * 1.05, c: c }); F.texte(t, 't', z, c, { ih: 1.25, dx: 4.2, apres: 1.8 }); return; }
      if (M.titres === 'etoile') { mettre(n, etoile(F.x + 2.4, y + z * S * MM * .66, 2.4, c)); F.texte(t, 't', z, c, { ih: 1.25, dx: 7, apres: 1.8 }); return; }
      if (M.titres === 'pastille') { mettre(n, { k: 'c', x: F.x + 1.7, y: y + z * S * MM * .66, r: 1.7, c: c }); F.texte(t, 't', z, c, { ih: 1.25, dx: 6, apres: 1.8 }); return; }
      if (M.titres === 'bande') { var hb = z * S * MM * 1.5; mettre(n, { k: 'r', x: F.x, y: y, w: F.w, h: hb, c: cote && fondCote ? mix(base, '#FFFFFF', .7) : mix(base, '#FFFFFF', .86) }); mettre(n, { k: 't', x: F.x + 3, y: y + hb * .7, t: net(t), f: 't', z: z * S, c: C, r: partie }); F.y = y + hb + 2.4 * A; return; }
      if (M.titres === 'encadre') { var he = z * S * MM * 1.55, we = large(net(t), 't', z * S) + 7; [[0, 0, we, .5], [0, he, we + .5, .5], [0, 0, .5, he], [we, 0, .5, he]].forEach(function (q) { mettre(n, { k: 'r', x: F.x + q[0], y: y + q[1], w: q[2], h: q[3], c: c }); }); mettre(n, { k: 't', x: F.x + 3.7, y: y + he * .7, t: net(t), f: 't', z: z * S, c: c, r: partie }); F.y = y + he + 2.8 * A; return; }
      if (M.titres === 'fil') { var wf = large(net(t), 't', z * S) + 4; F.texte(t, 't', z, c, { ih: 1.25, apres: 1.8 }); if (wf < F.w - 6) mettre(n, { k: 'r', x: F.x + wf, y: y + z * S * MM * .68, w: F.w - wf, h: .35, c: c }); return; }
      if (M.titres === 'double') { mettre(n, { k: 'r', x: F.x, y: y, w: F.w, h: .3, c: c }); F.y += 1.2; F.texte(t, 't', z - 1, c, { ih: 1.3, apres: 0 }); mettre(F.n, { k: 'r', x: F.x, y: F.y + .6, w: F.w, h: .3, c: c }); F.y += 3.4 * A; return; }
      if (M.titres === 'capitales') { F.texte(t.toUpperCase(), 't', z - 2, c, { ih: 1.3, apres: 0 }); mettre(F.n, { k: 'r', x: F.x, y: F.y + .4, w: F.w, h: .3, c: c }); F.y += 3 * A; return; }
      if (M.titres === 'souligne') { F.texte(t, 't', z, c, { ih: 1.25, apres: 0 }); mettre(F.n, { k: 'r', x: F.x, y: F.y + .4, w: 13, h: 1.1, c: c }); F.y += 3.8 * A; return; }
      F.texte(t, 't', z, c, { ih: 1.25, apres: M.titres === 'trait' ? 1 : 1.8 });
      if (M.titres === 'trait') { mettre(F.n, { k: 'r', x: F.x, y: F.y, w: F.w, h: .7, c: c }); F.y += 3 * A; }
    }
    function nomDe(k) { var l = cv.libres.find(function (x) { return x.id === k; }); return l ? l.titre || 'Autre rubrique' : cv.titres[k] || RUBRIQUES[k]; }
    function ecrire(F, k, cote) {
      partie = k; var c1 = cote ? encreCote : E, c2 = cote && fondCote && M.fond !== 'clair' ? encreCote : C, tr = function () { rubrique(F, nomDe(k), cote); }, retrait = M.dates === 'marge' && !cote ? 34 : 0, fil = M.frise && !cote && (k === 'exp' || k === 'form') ? 7 : 0;
      var bloc = function (gras, sous, dates) { // une expérience ou un diplôme, avec les dates en marge pour « Agenda »
        F.place(14 * S); if (retrait && dates) { var y = F.y, n = F.n; couper(dates, 'g', 9 * S, 30).slice(0, 3).forEach(function (l, i) { mettre(n, { k: 't', x: F.x, y: y + (3.6 + i * 4.4) * S, t: l, f: 'g', z: 9 * S, c: C, r: k }); }); }
        // Dates à droite, sur la ligne du poste, quand la place suffit.
        var aDroite = M.dates === 'droite' && !cote && dates && gras && large(net(gras), 'g', 11 * S) + large(net(dates), 'n', 9.5 * S) + 8 < F.w - fil;
        if (fil) { mettre(F.n, { k: 'c', x: F.x + 1.6, y: F.y + 11 * S * MM * .62, r: 1.6, c: C }); mettre(F.n, { k: 'c', x: F.x + 1.6, y: F.y + 11 * S * MM * .62, r: .7, c: '#FFFFFF' }); }
        var yg = F.y, ng = F.n; if (gras) F.texte(gras, 'g', 11, c1, { dx: retrait + fil });
        if (aDroite) mettre(ng, { k: 't', x: F.x + F.w - large(net(dates), 'n', 9.5 * S), y: yg + 11 * S * MM * .98, t: net(dates), f: 'n', z: 9.5 * S, c: G, r: k });
        var d = [sous, retrait || aDroite ? '' : dates].filter(Boolean).join(', '); if (d) F.texte(d, 'n', 9.5, retrait ? G : c2, { dx: retrait + fil, apres: 1 });
      };
      var lignes = function (t, dx) { t.split('\n').forEach(function (m) { if (m.trim()) F.texte(m.trim().replace(/^[-•]\s*/, ''), 'n', 10, c1, { dx: dx + 5, puce: c2, apres: .5 }); }); };
      if (k === 'profil') { if (cv.profil.trim()) { tr(); F.texte(cv.profil.trim(), 'n', 10, c1, { dx: retrait, apres: 5 }); } }
      else if (k === 'exp') { var ex = cv.exp.filter(function (x) { return x.poste || x.lieu || x.missions.trim(); }); if (ex.length || vide) tr(); if (!ex.length && vide) F.texte('Vos stages, emplois et missions apparaîtront ici.', 'n', 10, G, { apres: 5 }); ex.forEach(function (x) { bloc(x.poste, x.lieu, x.dates); var y0 = F.y, n0 = F.n; lignes(x.missions, retrait + fil); if (fil && F.n === n0) mettre(n0, { k: 'r', x: F.x + 1.45, y: y0 - 4.6 * S, w: .3, h: Math.max(0, F.y - y0 + 5.6 * S), c: mix(C, '#FFFFFF', .55) }); F.y += 4 * A; }); }
      else if (k === 'form') { var fo = cv.form.filter(function (x) { return x.diplome || x.ecole; }); if (fo.length || vide) tr(); if (!fo.length && vide) F.texte('Vos diplômes, du plus récent au plus ancien.', 'n', 10, G, { apres: 5 }); fo.forEach(function (x) { bloc(x.diplome, x.ecole, x.dates); F.y += 2.5 * A; }); F.y += 1.5 * A; }
      else if (k === 'comp') {
        var co = cv.comp.filter(function (x) { return x.n.trim(); }); if (!co.length) return; tr();
        if (cv.niv === 'texte') { if (cote) co.forEach(function (x) { F.texte(x.n, 'n', 10, c1, { apres: .8 }); }); else F.texte(co.map(function (x) { return x.n; }).join(', '), 'n', 10, c1, { dx: retrait }); F.y += 5 * A; return; }
        var col = cote ? 1 : 2, w = (F.w - retrait - (col - 1) * 10) / col, pale = mix(cote && fondCote ? fondCote : '#FFFFFF', c2, .25), hl = (cv.niv === 'barres' ? 8.6 : 6.4) * S;
        co.forEach(function (x, i) {
          var j = i % col; if (!j) F.place(hl); var X = F.x + retrait + j * (w + 10), y = F.y, t = net(x.n), lt = cv.niv === 'points' ? w - 17 * S : w; while (t.length > 3 && large(t, 'n', 10 * S) > lt) t = t.slice(0, -1);
          mettre(F.n, { k: 't', x: X, y: y + 3.6 * S, t: t, f: 'n', z: 10 * S, c: c1, r: k });
          if (cv.niv === 'points') for (var q = 0; q < 5; q++) mettre(F.n, etoile(X + w - (4 - q) * 3.3 * S - 1.4 * S, y + 2.4 * S, 1.4 * S, q < x.v ? c2 : pale));
          else { mettre(F.n, { k: 'r', x: X, y: y + 5.2 * S, w: w, h: 1.3 * S, c: pale }); mettre(F.n, { k: 'r', x: X, y: y + 5.2 * S, w: w * x.v / 5, h: 1.3 * S, c: c2 }); }
          if (j === col - 1 || i === co.length - 1) F.y += hl;
        }); F.y += 4.5 * A;
      }
      else if (k === 'langues') { if (!cv.langues.trim()) return; tr(); if (cote) cv.langues.split(/[,;\n]/).forEach(function (x) { if (x.trim()) F.texte(x.trim(), 'n', 10, c1, { apres: .8 }); }); else F.texte(cv.langues.trim(), 'n', 10, c1, { dx: retrait }); F.y += 5 * A; }
      else if (k === 'interets') { if (!cv.interets.trim()) return; tr(); F.texte(cv.interets.trim(), 'n', 10, c1, { dx: retrait, apres: 5 }); }
      else { var l = cv.libres.find(function (x) { return x.id === k; }); if (l && l.texte.trim()) { tr(); lignes(l.texte, retrait); F.y += 4 * A; } }
    }

    // En-tête
    var cote = M.cote !== 'n', F, L = null, blanc, mx = !cote ? 20 : M.cote === 'g' ? (fondCote ? 79 : 78) : 16, mw = !cote ? 170 : M.cote === 'g' ? 210 - mx - 14 : 116, lx = M.cote === 'g' ? (fondCote ? 9 : 16) : fondCote ? 151 : 148, lw = M.cote === 'g' ? (fondCote ? 50 : 50) : fondCote ? 50 : 48, basCote = M.motif === 'colonne' ? 258 : 281, mesure = function (f) { var g = P; P = [[]]; var d = decor; decor = function () {}; f(); var h = P[0]; P = g; decor = d; return h; };
    if (M.tete === 'bande') {
      blanc = surFond(base); var y0; var h = mesure(function () { var H = new Flux(16, cv.photo || M.motif === 'coin' ? 136 : 178, 13, 13, 281); H.texte(nom, 't', 30, blanc, { ih: 1.06, apres: 1 }); H.texte(titre, 'g', 13, blanc, { apres: 2.5 }); H.texte(contacts.join('   '), 'n', 9.5, blanc); y0 = H.y; });
      haut = Math.max(y0 + 8, cv.photo ? 54 : 0); page(0); mettre(0, { k: 'r', x: 0, y: 0, w: 210, h: haut, c: base }); if (M.motif === 'coin') { P[0].push(etoile(182, haut / 2, haut * .47, ton[0])); if (!cv.photo) P[0].push(etoile(182, haut / 2, haut * .3, ton[2]), { k: 'c', x: 182, y: haut / 2, r: haut * .11, c: base }); }
      P[0] = P[0].concat(h); if (cv.photo) { var t = M.motif === 'coin' ? 42 : 36; photo(M.motif === 'coin' ? 161 : 160, (haut - t) / 2, t); }
      if (M.motif === 'damier') { for (var i = 0; i < 21; i++) mettre(0, { k: 'r', x: i * 10, y: haut, w: 10.06, h: 5, c: mix(base, '#FFFFFF', i % 2 ? .72 : .45) }); haut += 5; }
      F = new Flux(mx, mw, haut + 10, 16, 281); if (cote) L = new Flux(lx, lw, haut + 10, 16, basCote);
    } else if (M.tete === 'demi') { // bandeau coupé en deux : le nom d'un côté, les coordonnées de l'autre
      blanc = surFond(base); var fonce = mix(base, '#000000', .28), blanc2 = surFond(fonce), px = cv.photo ? 56 : 16, y1, y2, dh = mesure(function () { var H = new Flux(px, 134 - px, 14, 14, 281); H.texte(nom, 't', 28, blanc, { ih: 1.06, apres: 1.5 }); H.texte(titre, 'g', 13, blanc); y1 = H.y; H = new Flux(150, 48, 14, 14, 281); contacts.forEach(function (x) { H.texte(x, 'n', 9.5, blanc2, { apres: 1.2 }); }); y2 = H.y; });
      haut = Math.max(y1 + 9, y2 + 8, cv.photo ? 50 : 40); page(0); mettre(0, { k: 'r', x: 0, y: 0, w: 210, h: haut, c: base }); mettre(0, { k: 'r', x: 142, y: 0, w: 68, h: haut, c: fonce }); P[0] = P[0].concat(dh); photo(14, (haut - 34) / 2, 34);
      F = new Flux(mx, mw, haut + 10, 16, 281); if (cote) L = new Flux(lx, lw, haut + 10, 16, basCote);
    } else if (M.tete === 'fine') { // bandeau fin avec le nom, le reste sur fond blanc
      blanc = surFond(base); var fx = cote ? 16 : 20, fw = 210 - 2 * fx, y3, fh = mesure(function () { var H = new Flux(fx, cv.photo ? fw - 42 : fw, 9, 9, 281); H.texte(nom, 't', 27, blanc, { ih: 1.08 }); y3 = H.y; }); haut = y3 + 6; page(0); mettre(0, { k: 'r', x: 0, y: 0, w: 210, h: haut, c: base }); P[0] = P[0].concat(fh);
      F = new Flux(fx, cv.photo ? fw - 42 : fw, haut + 6, 16, 281); F.texte(titre, 'g', 13, C, { apres: 1 }); F.texte(contacts.join('   '), 'n', 9.5, G); photo(210 - fx - 34, 8, 34); var yf = Math.max(F.y + 7, cv.photo ? 48 : 0); haut = yf - 3;
      if (cote && fondCote) { mettre(0, { k: 'r', x: sx, y: haut, w: 68, h: 297 - haut, c: fondCote }); P[0] = P[0].filter(function (o) { return !(o.k === 'r' && o.w === 68 && o.y < haut - .01 && o.x === sx); }); }
      F = new Flux(mx, mw, yf + (cote ? 6 : 0), 16, 281); if (cote) L = new Flux(lx, lw, yf + 6, 16, basCote);
    } else if (M.tete === 'cartouche') { // nom dans un cadre
      page(0); F = new Flux(20, 170, 21, 18, 281); if (cv.photo) { photo(89, 14, 30); F.y = 52; } var yc = F.y - 5; F.texte(nom, 't', 27, C, { ih: 1.1, apres: .6, centre: 1 }); F.texte(titre, 'g', 12, E, { centre: 1 }); var hc = F.y + 4 - yc, wc = Math.min(170, Math.max(large(nom, 't', 27 * S), large(titre, 'g', 12 * S)) + 26), xc = 105 - wc / 2;
      [[0, 0, wc, .8], [0, hc, wc + .8, .8], [0, 0, .8, hc], [wc, 0, .8, hc]].forEach(function (q) { mettre(0, { k: 'r', x: xc + q[0], y: yc + q[1], w: q[2], h: q[3], c: C }); }); F.y = yc + hc + 5; F.texte(contacts.join('   '), 'n', 9.5, G, { apres: 7, centre: 1 });
    } else if (M.tete === 'centre') {
      page(0); F = new Flux(20, 170, 18, 18, 281); if (cv.photo) { photo(89, 16, 32); F.y = 52; }
      F.texte(nom, 't', 30, E, { ih: 1.1, apres: 1, centre: 1 }); F.texte(titre, 'g', 12.5, C, { apres: 1.5, centre: 1 }); F.texte(contacts.join('   '), 'n', 9.5, G, { apres: 7, centre: 1 });
    } else if (M.tete === 'affiche') {
      page(0); F = new Flux(16, cv.photo ? 134 : 178, 14, 16, 281); photo(158, 16, 36); F.texte(nom, 't', 42, C, { ih: 1, apres: 2 }); F.texte(titre, 'g', 15, E, { apres: 2 }); F.texte(contacts.join('   '), 'n', 9.5, G, { apres: 8 });
      var yb = Math.max(F.y, cv.photo ? 58 : 0); mettre(0, { k: 'r', x: 16, y: yb - 4 * A, w: 178, h: 1.6, c: C }); L = new Flux(lx, lw, yb + 3, 16, basCote); F = new Flux(mx, mw, yb + 3, 16, 281);
    } else {
      page(0); var hy = M.motif === 'lignes' ? 19 : 16; if (M.motif === 'haut') { for (var q = 0; q < 14; q++) carreau(P[0], q * 15, 0, 15, q, ton); hy = 26; }
      F = new Flux(mx, cote ? mw : cv.photo ? 132 : 170, hy, 16, 281);
      if (cote) { L = new Flux(lx, lw, hy, 16, basCote); if (cv.photo) { photo(lx, hy - 1, 40); L.y = hy + 45; } } else photo(158, 16, 32);
      F.texte(nom, 't', M.tete === 'grand' ? 40 : 29, M.tete === 'grand' ? C : E, { ih: M.tete === 'grand' ? 1 : 1.08, apres: 1.5 }); if (M.tete === 'souligne') { mettre(F.n, { k: 'r', x: F.x, y: F.y + .4, w: 26, h: 1.8, c: C }); F.y += 5; } F.texte(titre, 'g', 13, C, { apres: cote ? 7 : 1.5 });
      if (cote) { rubrique(L, 'Contact', true); contacts.forEach(function (x) { L.texte(x, 'n', 9.5, encreCote, { apres: 1 }); }); L.y += 5 * A; }
      else { F.texte(contacts.join('   '), 'n', 9.5, G); F.y = Math.max(F.y + 6, cv.photo ? 53 : 0); F.w = 170; }
    }
    cv.ordre.forEach(function (k) { if (cote && COTE.indexOf(k) >= 0) ecrire(L, k, true); else ecrire(F, k, false); });
    return P;
  }

  // ── Dessin : aperçu SVG et PDF ──
  var NS = 'http://www.w3.org/2000/svg', num = 0;
  function noeud(n, a) { var x = document.createElementNS(NS, n); Object.keys(a).forEach(function (k) { x.setAttribute(k, a[k]); }); return x; }
  function points(o) { return o.p.map(function (q) { return q[0].toFixed(2) + ',' + q[1].toFixed(2); }).join(' '); }
  function vues(cv, max) {
    return composer(cv).slice(0, max || 9).map(function (p, i) {
      var g = noeud('svg', { viewBox: '0 0 210 297', class: 'cv-page', role: 'img', 'aria-label': 'CV, page ' + (i + 1) });
      p.forEach(function (o) {
        var x;
        if (o.k === 'r') x = noeud('rect', { x: o.x, y: o.y, width: o.w, height: o.h, fill: o.c });
        if (o.k === 'c') x = noeud('circle', { cx: o.x, cy: o.y, r: o.r, fill: o.c });
        if (o.k === 'p') x = noeud('polygon', { points: points(o), fill: o.c });
        if (o.k === 'i') { var c = noeud('clipPath', { id: 'cvp' + (++num) }), m = o.w / 2; c.append(o.f === 'rond' ? noeud('circle', { cx: o.x + m, cy: o.y + m, r: m }) : o.f === 'etoile' ? noeud('polygon', { points: points(etoile(o.x + m, o.y + m, m, '')) }) : noeud('rect', { x: o.x, y: o.y, width: o.w, height: o.h })); g.append(c); x = noeud('image', { x: o.x, y: o.y, width: o.w, height: o.h, href: o.d, 'clip-path': 'url(#cvp' + num + ')' }); }
        if (o.k === 't') { x = noeud('text', { x: o.x, y: o.y, 'font-size': o.z * MM, 'font-family': 'CV' + police(cv, o.f), fill: o.c }); x.textContent = o.t; }
        if (o.r) x.dataset.r = o.r; g.append(x);
      });
      return g;
    });
  }
  function dessiner(z) { z.replaceChildren.apply(z, vues(cvs[actif])); }
  var charge = {};
  function script(u) { return charge[u] || (charge[u] = new Promise(function (ok, non) { var x = document.createElement('script'); x.src = u; x.onload = ok; x.onerror = function () { delete charge[u]; non(new Error('reseau')); }; document.head.append(x); })); }
  async function base64(u) { var r = await fetch(u); if (!r.ok) throw new Error('reseau'); var b = new Uint8Array(await r.arrayBuffer()), t = ''; for (var i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(t); }
  async function pdf(cv) {
    cv = cv || cvs[actif]; await polices(cv.police); await script('/js/vendor/jspdf-4.umd.min.js');
    var d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    for (var n of new Set(FAMILLES[cv.police].slice(1))) { d.addFileToVFS(n + '.ttf', await base64('/fonts/cv/' + n + '.ttf')); d.addFont(n + '.ttf', 'CV' + n, 'normal'); }
    var poly = function (p, st) { d.lines(p.slice(1).map(function (q, n) { return [q[0] - p[n][0], q[1] - p[n][1]]; }), p[0][0], p[0][1], [1, 1], st, true); };
    d.setProperties({ title: 'CV ' + (cv.prenom + ' ' + cv.nom).trim(), subject: cv.titre, author: (cv.prenom + ' ' + cv.nom).trim(), creator: 'Tafir' }); d.setLanguage('fr');
    composer(cv).forEach(function (p, i) {
      if (i) d.addPage();
      p.forEach(function (o) {
        if (o.k === 'i') { var m = o.w / 2; if (o.f === 'carre') return d.addImage(o.d, 'JPEG', o.x, o.y, o.w, o.h, 'photo'); d.saveGraphicsState(); if (o.f === 'rond') d.circle(o.x + m, o.y + m, m, null); else poly(etoile(o.x + m, o.y + m, m, '').p, null); d.clip(); d.discardPath(); d.addImage(o.d, 'JPEG', o.x, o.y, o.w, o.h, 'photo'); d.restoreGraphicsState(); return; }
        if (o.k === 't') { d.setFont('CV' + police(cv, o.f), 'normal'); d.setFontSize(o.z); d.setTextColor(o.c); return d.text(o.t, o.x, o.y); }
        d.setFillColor(o.c);
        if (o.k === 'r') d.rect(o.x, o.y, o.w, o.h, 'F'); if (o.k === 'c') d.circle(o.x, o.y, o.r, 'F');
        if (o.k === 'p') poly(o.p, 'F');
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
    var cv = cvs[actif], C = lisible(cv.couleur).slice(1).toUpperCase(), x = function (t) { return String(t).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var p = function (t, o) { o = o || {}; return '<w:p><w:pPr>' + (o.st ? '<w:pStyle w:val="' + o.st + '"/>' : '') + (o.suite ? '<w:keepNext/>' : '') + (o.puce ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : '') + '<w:spacing w:before="' + (o.av || 0) + '" w:after="' + (o.ap == null ? 40 : o.ap) + '"/></w:pPr>' + String(t).split('\n').map(function (l, i) { return '<w:r>' + (o.g || o.c || o.z ? '<w:rPr>' + (o.g ? '<w:b/>' : '') + (o.c ? '<w:color w:val="' + o.c + '"/>' : '') + (o.z ? '<w:sz w:val="' + o.z * 2 + '"/>' : '') + '</w:rPr>' : '') + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + x(l) + '</w:t></w:r>'; }).join('') + '</w:p>'; };
    var h = function (t) { return p(t, { st: 'Heading1', av: 240, ap: 80 }); }, b = '';
    b += p((cv.prenom + ' ' + cv.nom).trim() || 'Prénom Nom', { st: 'Title', ap: 20 }) + p(cv.titre || IDEES[cv.metier].titre || metierDe(cv), { g: 1, c: C, z: 13, ap: 60 }) + p([cv.tel, cv.email, cv.ville, cv.lien].filter(Boolean).join('  |  '), { c: '4A5070', ap: 80 });
    var T1 = function (k) { return h(cv.titres[k] || RUBRIQUES[k]); }, puces = function (t) { return t.split('\n').filter(function (m) { return m.trim(); }).map(function (m) { return p(m.trim().replace(/^[-•]\s*/, ''), { puce: 1, ap: 20 }); }).join(''); };
    cv.ordre.forEach(function (k) {
      if (k === 'profil' && cv.profil.trim()) b += T1(k) + p(cv.profil.trim());
      if (k === 'exp') { var ex = cv.exp.filter(function (e) { return e.poste || e.lieu || e.missions.trim(); }); if (ex.length) b += T1(k) + ex.map(function (e) { return p(e.poste || e.lieu, { g: 1, z: 11, av: 100, ap: 0, suite: 1 }) + p([e.poste ? e.lieu : '', e.dates].filter(Boolean).join(', '), { c: C, ap: 40, suite: 1 }) + puces(e.missions); }).join(''); }
      if (k === 'form') { var fo = cv.form.filter(function (e) { return e.diplome || e.ecole; }); if (fo.length) b += T1(k) + fo.map(function (e) { return p(e.diplome || e.ecole, { g: 1, z: 11, av: 60, ap: 0, suite: 1 }) + p([e.diplome ? e.ecole : '', e.dates].filter(Boolean).join(', '), { c: '4A5070' }); }).join(''); }
      if (k === 'comp') { var co = cv.comp.map(function (e) { return e.n.trim(); }).filter(Boolean); if (co.length) b += T1(k) + p(co.join(', ')); }
      if ((k === 'langues' || k === 'interets') && cv[k].trim()) b += T1(k) + p(cv[k].trim());
      var l = cv.libres.find(function (e) { return e.id === k; }); if (l && l.texte.trim()) b += h(l.titre || 'Autre rubrique') + puces(l.texte);
    });
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', T = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', RP = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    return archive([['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + T + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + T + 'styles+xml"/><Override PartName="/word/numbering.xml" ContentType="' + T + 'numbering+xml"/></Types>'],
      ['_rels/.rels', X + RP + '<Relationship Id="rId1" Type="' + R + 'officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', X + RP + '<Relationship Id="rId1" Type="' + R + 'styles" Target="styles.xml"/><Relationship Id="rId2" Type="' + R + 'numbering" Target="numbering.xml"/></Relationships>'],
      ['word/styles.xml', X + '<w:styles ' + W + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:color w:val="14194A"/><w:sz w:val="52"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="2" w:color="' + C + '"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="' + C + '"/><w:sz w:val="28"/></w:rPr></w:style></w:styles>'],
      ['word/numbering.xml', X + '<w:numbering ' + W + '><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'],
      ['word/document.xml', X + '<w:document ' + W + '><w:body>' + b + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="964" w:right="1077" w:bottom="964" w:left="1077" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>']]);
  }

  // ── CV dans le compte ── Seulement pour les CV que la personne a choisi d'y enregistrer. Le plus récent gagne.
  function api(corps) { return window.TafirApi ? window.TafirApi(corps) : Promise.resolve({ erreur: 'Indisponible' }); }
  async function synchroniser() {
    if (!window.TafirCompte || !window.TafirCompte.connecte() || !window.TafirApi) return false;
    var r = await api({ action: 'cv_liste' }), change = false; if (r.erreur || !Array.isArray(r.cv)) return false;
    r.cv.forEach(function (x) {
      var c = propre(x.donnees); c.id = x.id; c.maj = Number(x.maj) || 0; c.compte = true; var k = cvs.findIndex(function (y) { return y.id === c.id; });
      if (k < 0) { if (cvs.length < MAX) { cvs.push(c); change = true; } } else if (!cvs[k].compte || c.maj > cvs[k].maj) { if (c.maj >= cvs[k].maj) { cvs[k] = c; change = true; } }
    });
    cvs.forEach(function (c) { if (c.compte && !r.cv.some(function (x) { return x.id === c.id; })) { c.compte = false; change = true; } }); // effacé depuis un autre appareil
    if (change) garder(); return change;
  }
  var pret = synchroniser().catch(function () { return false; });

  // Moteur utilisé aussi ailleurs (candidature depuis une annonce) : sans l'atelier, on s'arrête ici.
  window.TafirCV = { pret: pret, liste: function () { return cvs; }, pdf: pdf, propre: propre, modeles: MODELES, vues: vues, polices: polices, exemple: function (m) { return exemple(m); }, metier: metierDe };
  if (!app) return;

  // ── Fichiers ──
  function fichier(ext) { var c = cvs[actif]; return ('CV ' + c.prenom + ' ' + c.nom + ' ' + metierDe(c)).replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.' + ext; }
  function telecharger(b, n) { var u = URL.createObjectURL(b), a = el('a'); a.href = u; a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
  function etape(n) { try { window.va('pageview', { route: '/etape/' + n, path: '/etape/' + n }); } catch (e) {} }
  var info; function dire(t, ko) { info.textContent = t; info.className = 'st-msg ' + (ko ? 'ko' : 'ok'); }
  function manque() { var c = cvs[actif]; return !c.prenom || !c.nom ? 'Écrivez d\'abord votre prénom et votre nom.' : !c.email && !c.tel ? 'Ajoutez un e-mail ou un téléphone, pour qu\'on puisse vous répondre.' : ''; }
  async function sortir(b, quoi) {
    var m = manque(); if (m) return dire(m, true);
    b.disabled = true; dire('Préparation…');
    // Le CV reste sur l'appareil ; le compte est demandé seulement pour le télécharger ou le partager.
    if (!(await window.TafirCompte.session().catch(function () { return null; }))) { b.disabled = false; garder(); dire(''); info.replaceChildren(window.TafirCompte.porte('Connectez-vous pour télécharger votre CV', 'Un compte gratuit suffit. Votre CV est gardé ici, vous le retrouverez au retour.', '/carriere/cv.html')); info.scrollIntoView({ block: 'center' }); return; }
    try {
      if (quoi === 'word') { telecharger(word(), fichier('docx')); dire('Votre fichier Word est prêt.'); }
      else if (quoi === 'ats') { telecharger(await pdf(propre(Object.assign({}, cvs[actif], { modele: 'registre', police: 'moderne', photo: '', niv: 'texte' }))), fichier('pdf').replace('.pdf', '-ATS.pdf')); dire('Votre version ATS est prête : une colonne, sans photo ni dessin.'); }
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
  function tuile(m) { var k = m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-'), t = el('span', null, 'tuile m-' + k); t.innerHTML = '<svg class="i" aria-hidden="true"><use href="/carriere/icones.svg?v=2#' + k + '"/></svg>'; return t; }
  function choisirMetier(titre, texte, suite, annuler) {
    var z = el('div', null, 'cv-metiers'); METIERS.filter(function (m) { return m !== 'Autre métier'; }).forEach(function (m) { var b = bouton('', '', function () { suite(m, ''); }); b.append(tuile(m), el('span', m)); z.append(b); });
    // Métier écrit librement : rangé dans une famille pour les conseils et les offres, mais affiché tel que la personne l'écrit.
    var li = el('form', null, 'cv-libre'), d = el('div'), lb = el('label', 'Écrivez votre métier'), i = el('input'), dl = el('datalist'); lb.htmlFor = i.id = 'cv-metier'; i.maxLength = 60; i.autocomplete = 'off'; i.placeholder = 'Exemple : credit manager'; dl.id = 'cv-metiers-liste'; i.setAttribute('list', dl.id);
    var opts = function (l) { dl.replaceChildren.apply(dl, l.map(function (t) { var o = el('option'); o.value = t; return o; })); }, base = []; METIERS.forEach(function (m) { base = base.concat(TM.POSTES[m]); }); opts(base); publiques().then(function (r) { opts(Array.from(new Set(base.concat(r.mots.filter(function (m) { return m.g === 'metier'; }).map(function (m) { return m.t; }))))); });
    var ok = el('button', 'Continuer', 'b'); d.append(lb, i, dl); li.append(d, ok); li.onsubmit = function (e) { e.preventDefault(); var t = i.value.replace(/\s+/g, ' ').trim(); if (t.length < 2) return i.focus(); publiques().then(function (r) { var n = TM.norme(t), c = r.mots.find(function (m) { return m.g === 'metier' && m.e === n; }), k = TM.connu(t); t = c ? c.t : k ? k.t : t.charAt(0).toUpperCase() + t.slice(1); suite(c && METIERS.indexOf(c.f) >= 0 ? c.f : TM.famille(t), t); }); };
    var im = el('div', null, 'cv-import'), fi = el('input'), et = el('p', '', 'st-msg'); fi.type = 'file'; fi.id = 'cv-fichier'; fi.hidden = true; fi.accept = '.pdf,.docx,image/*,application/pdf'; et.setAttribute('role', 'status');
    var bi = bouton('Importer mon CV', 'b', function () { fi.click(); }); im.append(el('h3', 'Vous avez déjà un CV ?'), el('p', 'Importez-le en PDF, en Word ou en photo. Il est lu sur votre appareil, sans être envoyé, puis remis en page.'), fi, bi, et);
    fi.onchange = async function () {
      if (!fi.files[0]) return; bi.disabled = true; var dit = function (t, ko) { et.textContent = t; et.className = 'st-msg ' + (ko ? 'ko' : 'ok'); };
      try { dit('Lecture du CV…'); if (!window.TafirImport) await script('/js/cv-import.js?v=1'); importer(await window.TafirImport.lire(fi.files[0], dit)); }
      catch (e) { bi.disabled = false; fi.value = ''; dit({ format: 'Ce format n\'est pas lu. Choisissez un PDF, un fichier Word .docx ou une photo.', taille: 'Ce fichier est trop lourd (15 Mo au plus).', vide: 'Le texte n\'est pas lisible. Essayez une photo plus nette, ou remplissez le CV à la main.' }[e.message] || 'Ce fichier n\'a pas pu être lu. Essayez un autre format.', true); }
    };
    app.replaceChildren(el('h2', titre), el('p', texte), li, el('p', 'Ou choisissez un domaine :', 'st-aide'), z); if (!annuler || !/Copier/.test(titre)) app.insertBefore(im, li);
    if (annuler) app.append(bouton('Revenir à mes CV', 'petit-b', ecran));
    if (!cvs.length) { var l = el('div', null, 'cv-bas'); l.append(reprendre()); app.append(l); }
  }
  var publiques = function () { return publiques.p || (publiques.p = fetch('/api/stages-page?donnees=1').then(function (r) { return r.json(); }).catch(function () { return { annonces: [], mots: [] }; })); };
  // Offres pour ce CV : comparées ici, sur l'appareil. Le CV n'est pas envoyé.
  function offresPour(cv, l) {
    var n = TM.norme, miennes = cv.comp.map(function (x) { return n(x.n); }).filter(Boolean), po = n(metierDe(cv)), vi = n(cv.ville);
    return l.filter(function (a) { return a.sens === 'offre'; }).map(function (a) {
      var d = a.details || {}, com = (d.competences || []).filter(function (x) { return miennes.indexOf(n(x)) >= 0; }), meme = n(d.poste || '') === po, fam = a.metier === cv.metier && a.metier !== 'Autre métier', v = vi && (n(a.ville) === vi || /tout le maroc|teletravail/.test(n(a.ville)));
      return { a: a, pts: meme || fam || com.length > 2 ? (meme ? 4 : 0) + (fam ? 4 : 0) + Math.min(3, com.length) + (v ? 2 : 0) : 0, r: [meme || fam ? 'même métier' : '', v ? 'votre ville' : '', com.length ? com.length + (com.length > 1 ? ' compétences communes' : ' compétence commune') : ''].filter(Boolean).join(', ') };
    }).filter(function (x) { return x.pts; }).sort(function (x, y) { return y.pts - x.pts; });
  }
  function nouveau(base) {
    if (cvs.length >= MAX) return dire('Vous avez déjà ' + MAX + ' CV. Supprimez-en un pour continuer.', true);
    choisirMetier(base ? 'Copier ce CV pour quel métier ?' : 'Pour quel métier ?', base ? 'Vos informations et votre modèle sont repris. Vous adaptez ensuite le titre, le profil et les compétences.' : 'Vous pourrez en créer un autre ensuite, sans tout ressaisir.', function (m, nom) {
      var creer = function (modele) {
        var c = propre(base ? JSON.parse(JSON.stringify(base)) : { metier: m, modele: modele, exp: [{}], form: [{}] });
        c.id = id(); c.compte = false; c.metier = m; c.poste = nom || ''; c.titre = nom || IDEES[m].titre; if (base) { c.profil = ''; c.comp = []; }
        cvs.push(c); actif = cvs.length - 1; ecran.volet = 'contenu'; ecran.ouvert = 'vous'; garder(); ecran(); app.scrollIntoView(); etape('cv-cree');
      };
      if (base) return creer(base.modele);
      var g = galerie(exemple(m, nom), '', creer); app.replaceChildren(el('h2', 'Choisissez un modèle'), el('p', 'Vous pourrez en changer à tout moment, sans perdre votre texte. Chaque modèle a ses couleurs et sa police, que vous réglez ensuite.'), g, bouton('Changer de métier', 'petit-b', function () { nouveau(); })); app.scrollIntoView();
    }, cvs.length > 0);
  }
  // CV importé : la personne choisit un modèle, puis vérifie chaque rubrique.
  function importer(o) {
    var c = propre(o); if (!c.titre) c.titre = IDEES[c.metier].titre; if (!c.exp.length) c.exp = [{ poste: '', lieu: '', dates: '', missions: '' }]; if (!c.form.length) c.form = [{ diplome: '', ecole: '', dates: '' }]; c.importe = true;
    var g = galerie(c, '', function (k) { var N = MODELES[k]; c.modele = k; c.couleur = N.couleur; c.police = N.police; c.niv = 'texte'; c.id = id(); cvs.push(c); actif = cvs.length - 1; ecran.volet = 'contenu'; ecran.ouvert = 'vous'; garder(); ecran(); app.scrollIntoView(); etape('cv-importe'); });
    app.replaceChildren(el('h2', 'Votre CV est lu. Choisissez son nouveau modèle'), el('p', 'Vous vérifierez ensuite chaque rubrique : la lecture automatique peut se tromper.'), g, bouton('Recommencer', 'petit-b', function () { nouveau(); })); app.scrollIntoView();
  }
  // Exemple affiché dans la galerie : une personne fictive, clairement sans nom.
  function exemple(m, nom) { var I = IDEES[m]; return propre({ metier: m, prenom: 'Prénom', nom: 'Nom', titre: nom || I.titre || 'Votre métier', email: 'prenom.nom@mail.ma', tel: '+212 6 00 00 00 00', ville: 'Casablanca', profil: I.profil.join(' '), exp: [{ poste: 'Stage de fin d\'études', lieu: 'Cabinet, Casablanca', dates: 'février à juin 2026', missions: I.missions.slice(0, 4).join('\n') }, { poste: 'Stage d\'observation', lieu: 'Entreprise, Rabat', dates: 'été 2025', missions: I.missions.slice(2, 5).join('\n') }], form: [{ diplome: 'Master', ecole: 'École, Casablanca', dates: '2026' }, { diplome: 'Licence', ecole: 'Faculté, Rabat', dates: '2024' }], comp: I.comp.slice(0, 5).map(function (n, i) { return { n: n, v: [5, 4, 4, 3, 3][i] }; }), langues: 'Arabe, français courant, anglais', interets: 'Course à pied, lecture' }); }
  function galerie(source, choisi, suite) {
    var bloc = el('div'), z = el('div', null, 'cv-galerie'), f = el('div', null, 'cv-filtres'), nb = el('p', '', 'st-aide'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Type de modèle'); nb.setAttribute('role', 'status');
    // Un modèle n'est dessiné qu'à l'approche de l'écran : la page reste rapide avec plus de 50 modèles.
    var dessine = function (b) { if (b.fait) return; b.fait = true; var k = b.dataset.k, M = MODELES[k], c = propre(Object.assign({}, source, { modele: k, couleur: M.couleur, police: M.police, niv: M.niv, forme: M.photo || 'carre', taille: 1, air: 1 })), v = b.querySelector('.vignette'); polices(M.police).then(function () { v.replaceChildren.apply(v, vues(c, 1)); }); };
    var io = window.IntersectionObserver && new IntersectionObserver(function (l) { l.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); dessine(x.target); } }); }, { rootMargin: '500px' });
    Object.keys(MODELES).forEach(function (k) {
      var M = MODELES[k], b = bouton('', '', function () { suite(k); }), v = el('span', null, 'vignette'); b.dataset.k = k; b.append(v, el('b', M.nom)); if (M.ats) b.append(el('span', 'ATS', 'ats')); if (choisi) b.setAttribute('aria-pressed', choisi === k); z.append(b); if (io) io.observe(b); else dessine(b);
    });
    var T = [['', 'Tous', function () { return true; }], ['ats', 'ATS', function (M) { return M.ats; }], ['sobre', 'Sobres', function (M) { return M.fond === 'non' && M.motif === 'non' && /corps|centre|souligne|cartouche|grand/.test(M.tete); }], ['couleur', 'Colorés', function (M) { return /plein|nuit/.test(M.fond) || /bande|demi|fine/.test(M.tete); }], ['zellige', 'Zellige et motifs', function (M) { return M.motif !== 'non' || M.titres === 'etoile'; }], ['deux', 'Deux colonnes', function (M) { return M.cote !== 'n'; }]];
    var trier = function (t) { galerie.t = t[0]; var n = 0; z.querySelectorAll('button').forEach(function (b) { b.hidden = !t[2](MODELES[b.dataset.k]); if (!b.hidden) n++; }); f.querySelectorAll('button').forEach(function (b, i) { b.setAttribute('aria-pressed', T[i] === t); }); nb.textContent = n + ' modèles.' + (t[0] === 'ats' ? ' Une seule colonne : les logiciels de recrutement les lisent dans le bon ordre.' : ''); };
    T.forEach(function (t) { f.append(bouton(t[1], '', function () { trier(t); })); }); bloc.append(f, nb, z); trier(T.find(function (t) { return t[0] === galerie.t; }) || T[0]); return bloc;
  }
  function reprendre() {
    var i = el('input'); i.type = 'file'; i.accept = '.json,application/json'; i.hidden = true; i.id = 'cv-reprendre';
    i.onchange = async function () { try { var l = JSON.parse(await i.files[0].text()); if (!l || l.format !== 'tafir-cv' || !Array.isArray(l.cv) || !l.cv.length) throw 0; var pris = l.cv.map(propre); pris.forEach(function (c) { var k = cvs.findIndex(function (x) { return x.id === c.id; }); if (k >= 0) cvs[k] = c; else if (cvs.length < MAX) cvs.push(c); }); actif = 0; garder(); ecran(); } catch (e) { window.alert('Ce fichier n\'est pas une sauvegarde de CV Tafir.'); } };
    var b = el('span'); b.append(i, bouton('Ouvrir une sauvegarde', 'petit-b', function () { i.click(); })); return b;
  }

  // Envoi au compte, un peu après la dernière frappe.
  var attentes = {}, etatCompte = null;
  function enregistrer(cv) { clearTimeout(attentes[cv.id]); attentes[cv.id] = setTimeout(async function () { if (cvs.indexOf(cv) < 0 || !cv.compte) return; var r = await api({ action: 'cv_garder', cv: cv }); if (etatCompte && cvs[actif] === cv) etatCompte.textContent = r.erreur ? 'Pas encore enregistré dans votre compte : ' + r.erreur : 'Enregistré dans votre compte. Vous le retrouvez sur vos autres appareils.'; }, 1800); }
  function blocCompte(cv) {
    var z = el('div', null, 'cv-compte'), t = etatCompte = el('p', cv.compte ? 'Enregistré dans votre compte. Vous le retrouvez sur vos autres appareils.' : 'Enregistré sur cet appareil seulement. Tafir ne reçoit pas ce CV.'); z.append(t);
    z.append(bouton(cv.compte ? 'Le retirer de mon compte' : 'L\'enregistrer dans mon compte', 'petit-b', async function () {
      var b = this; if (!(await window.TafirCompte.session().catch(function () { return null; }))) { garder(); location.href = window.TafirCompte.lien('/carriere/cv.html'); return; }
      b.disabled = true; if (cv.compte) { clearTimeout(attentes[cv.id]); var x = await api({ action: 'cv_effacer', id: cv.id }); if (x.erreur) { b.disabled = false; t.textContent = x.erreur; return; } cv.compte = false; garder(); return ecran(); }
      cv.compte = true; cv.maj = Date.now(); var r = await api({ action: 'cv_garder', cv: cv }); if (r.erreur) { cv.compte = false; b.disabled = false; t.textContent = r.erreur; return; } garder(); ecran();
    })); return z;
  }

  // Contrôle : ce qu'un logiciel de recrutement (ATS) doit retrouver, puis les mots d'une offre précise.
  function texteDe(c) { return [c.titre, c.profil, c.langues, c.interets].concat(c.exp.map(function (x) { return [x.poste, x.lieu, x.missions].join(' '); }), c.form.map(function (x) { return [x.diplome, x.ecole].join(' '); }), c.comp.map(function (x) { return x.n; }), c.libres.map(function (x) { return x.titre + ' ' + x.texte; })).join(' \n '); }
  function points10(cv) {
    var ex = cv.exp.filter(function (x) { return x.poste || x.lieu; }), brut = texteDe(cv) + cv.prenom + cv.nom, perdu = brut.replace(/\s/g, '').length - net(brut).replace(/\s/g, '').length, std = Object.keys(RUBRIQUES).filter(function (k) { return cv.titres[k] && !/^(profil|a propos|resume|experiences?( professionnelles?)?|parcours professionnel|formations?|diplomes?|etudes|competences?( cles?| techniques?)?|langues?|centres? d.interet|loisirs|interets)$/.test(TM.norme(cv.titres[k])); }), pages = 0; try { pages = composer(cv).length; } catch (e) {}
    return [
      [cv.prenom && cv.nom, 'Prénom et nom présents', 'Écrivez votre prénom et votre nom.', 'vous'],
      [/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(cv.email.trim()) && cv.tel.replace(/\D/g, '').length >= 9, 'E-mail et téléphone lisibles', 'Ajoutez un e-mail et un téléphone complets.', 'vous'],
      [cv.titre.trim().length > 3, 'Titre du CV clair', 'Écrivez le métier visé dans le titre du CV.', 'vous'],
      [cv.profil.trim().length > 40, 'Profil rédigé', 'Ajoutez un profil de deux phrases.', 'profil'],
      [ex.length && ex.every(function (x) { return x.dates.trim() && x.poste.trim(); }), 'Chaque expérience a un poste et des dates', ex.length ? 'Ajoutez le poste et les dates de chaque expérience.' : 'Ajoutez au moins une expérience, même un stage court.', 'exp'],
      [ex.length && ex.every(function (x) { return x.missions.trim().length > 20; }), 'Missions décrites', 'Décrivez vos missions, une par ligne.', 'exp'],
      [cv.form.some(function (x) { return x.diplome.trim(); }), 'Formation indiquée', 'Ajoutez votre diplôme.', 'form'],
      [cv.comp.filter(function (x) { return x.n.trim(); }).length >= 5, 'Cinq compétences ou plus', 'Ajoutez des compétences : les logiciels cherchent ces mots.', 'comp'],
      [!std.length, 'Titres de rubrique courants', 'Reprenez un titre courant pour « ' + (cv.titres[std[0]] || '') + ' » : un logiciel peut ne pas le reconnaître.', std[0]],
      [perdu <= 0, 'Caractères lisibles', 'Certains caractères ne s\'affichent pas (lettres arabes, emojis). Écrivez-les en lettres latines.', 'vous'],
      [pages > 0 && pages <= 2, 'Deux pages au plus', 'Votre CV fait ' + pages + ' pages. Raccourcissez-le, ou réduisez la taille dans Style.', 'exp'],
      [MODELES[cv.modele].ats, 'Modèle à une colonne', 'Ce modèle est beau à l\'œil, mais certains logiciels mélangent ses parties. Envoyez la « Version ATS » sur les sites de recrutement, et gardez celui-ci pour vos e-mails.', 'modele']];
  }
  var VIDES = ' avec dans pour vous nous notre votre leur leurs cette elle elles sont sera serez etre avoir plus moins tout tous toute toutes ainsi afin chez entre sous vers sans depuis comme mais donc aussi autres autre poste offre emploi stage stagiaire entreprise cabinet societe recherche recherchons profil missions mission candidat candidate candidature equipe sein travail experience annee annees mois niveau formation minimum maroc casablanca rabat bonne bonnes bon excellent excellente capacite competences connaissance connaissances maitrise requis requise souhaite souhaitee participer assurer realiser effectuer type contrat duree salaire selon lieu date debut merci envoyer rejoindre jour jours heures une des les aux est par sur qui que ';
  function motsOffre(t) {
    var n = ' ' + TM.norme(t).replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ') + ' ', r = [], vus = '';
    TM.COMPETENCES.concat(Object.keys(IDEES).reduce(function (l, k) { return l.concat(IDEES[k].comp); }, [])).forEach(function (c) { var k = TM.norme(c); if (vus.indexOf('|' + k + '|') < 0 && n.indexOf(' ' + k + ' ') >= 0) { vus += '|' + k + '|'; r.push([c, 5]); } });
    var f = {}, forme = {}; t.split(/[^A-Za-z0-9À-ÿ+]+/).forEach(function (m) { var k = TM.norme(m); if (k.length < 4 || /^\d+$/.test(k) || VIDES.indexOf(' ' + k + ' ') >= 0) return; var rac = k.replace(/(es|s|e)$/, ''); f[rac] = (f[rac] || 0) + 1; forme[rac] = forme[rac] || m.toLowerCase(); });
    Object.keys(f).filter(function (k) { return f[k] > 1 && !r.some(function (x) { return TM.norme(x[0]).indexOf(k) >= 0; }); }).sort(function (a, b) { return f[b] - f[a]; }).slice(0, 10).forEach(function (k) { r.push([forme[k], f[k], k]); });
    return r.slice(0, 22);
  }
  function controle(Z, cv, refaire, versAts) {
    var l = points10(cv), bons = l.filter(function (x) { return x[0]; }).length, u = el('ul', null, 'controle');
    Z.append(el('h3', bons + ' points sur ' + l.length), el('p', 'Beaucoup d\'entreprises font lire les CV par un logiciel, appelé ATS, avant le recruteur. Voici ce qu\'il doit retrouver dans le vôtre.', 'st-aide'));
    l.forEach(function (x) { var li = el('li', null, x[0] ? 'bon' : 'faire'); li.append(el('span', x[0] ? x[1] : x[2])); if (!x[0]) li.append(bouton('Corriger', 'petit-b', function () { if (x[3] === 'modele') return versAts(); ecran.volet = 'contenu'; ecran.vue = 'saisie'; refaire(x[3]); })); u.append(li); }); Z.append(u);
    var lb = el('label', 'Comparer avec une offre'), ta = el('textarea'), rz = el('div'); lb.htmlFor = ta.id = 'cv-offre'; ta.rows = 6; ta.maxLength = 8000; ta.placeholder = 'Collez ici le texte de l\'offre, d\'où qu\'elle vienne.'; ta.value = controle.t || '';
    var voir = function () {
      controle.t = ta.value; rz.replaceChildren(); if (ta.value.trim().length < 60) return; var m = motsOffre(ta.value), mien = ' ' + TM.norme(texteDe(cv)).replace(/[^a-z0-9+ ]/g, ' ') + ' ', a = [], b = []; m.forEach(function (x) { (mien.indexOf(x[2] || TM.norme(x[0])) >= 0 ? a : b).push(x[0]); });
      if (!m.length) return rz.append(el('p', 'Aucun mot important trouvé dans ce texte.', 'st-aide'));
      rz.append(el('p', a.length + ' mots de l\'offre sur ' + m.length + ' sont dans votre CV.', 'etat-mots')); var pu = function (t, q, cl) { if (!q.length) return; var p = el('p', null, 'puces ' + cl); q.forEach(function (x) { p.append(el('span', x)); }); rz.append(el('h4', t), p); };
      pu('Déjà présents', a, 'oui'); if (b.length) { rz.append(el('h4', 'Absents')); var z = el('div', null, 'idees large-i'); b.forEach(function (x) { z.append(bouton(x, '', function () { if (cv.comp.length >= 20) return; cv.comp.push({ n: x.charAt(0).toUpperCase() + x.slice(1), v: 3 }); refaire(); })); }); rz.append(z, el('p', 'Un clic ajoute le mot à vos compétences. Ajoutez seulement ce que vous savez vraiment faire.', 'st-aide')); }
    }; ta.oninput = voir; Z.append(lb, el('p', 'La comparaison se fait sur votre appareil. Le texte n\'est pas envoyé.', 'st-aide'), ta, rz); voir();
  }

  function ecran() {
    document.body.classList.toggle('a-des-cv', cvs.length > 0);
    if (!cvs.length) return nouveau();
    if (actif >= cvs.length) actif = 0;
    var cv = cvs[actif], I = IDEES[cv.metier], M = MODELES[cv.modele], rendu = el('div', null, 'cv-feuilles'), timer, volet = ecran.volet || 'contenu', ouvert = ecran.ouvert === undefined ? 'vous' : ecran.ouvert;
    var maj = function () { cv.maj = Date.now(); if (cv.compte) enregistrer(cv); clearTimeout(timer); timer = setTimeout(function () { garder(); offres(); polices(cv.police).then(function () { if (cvs[actif] === cv) dessiner(rendu); }); if (!stockageOk) dire('Votre navigateur ne peut pas enregistrer ce CV. Téléchargez-le avant de fermer la page.', true); }, 110); };
    var refaire = function (r) { cv.maj = Date.now(); if (cv.compte) enregistrer(cv); if (r !== undefined) ecran.ouvert = r; garder(); ecran(); };
    var champ = function (o, k, t, opt) {
      opt = opt || {}; var d = el('div'), l = el('label', t), i = el(opt.lignes ? 'textarea' : 'input'); i.id = 'cv-' + (opt.p || '') + k + (opt.n == null ? '' : '-' + opt.n); l.htmlFor = i.id; if (opt.lignes) i.rows = opt.lignes; else i.type = opt.type || 'text';
      i.maxLength = opt.max || 120; i.value = o[k] || ''; if (opt.ex) i.placeholder = opt.ex; if (opt.auto) i.autocomplete = opt.auto; i.oninput = function () { o[k] = i.value; maj(); }; d.append(l, i); d.champ = i; return d;
    };
    var duo = function () { var d = el('div', null, 'st-deux'); d.append.apply(d, arguments); return d; };
    var idees = function (l, f, enLigne) { var z = el('div', null, 'idees' + (enLigne ? ' large-i' : '')); l.forEach(function (x) { z.append(bouton(x, '', function () { this.remove(); f(x); maj(); })); }); return z; };
    var segment = function (nom, l, v, f) { var z = el('div', null, 'cv-reglage'), g = el('div', null, 'seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', nom); l.forEach(function (x) { var b = bouton(x[1], '', function () { f(x[0]); g.querySelectorAll('button').forEach(function (y) { y.setAttribute('aria-pressed', y === b); }); maj(); }); b.setAttribute('aria-pressed', v === x[0]); g.append(b); }); z.append(el('p', nom), g); return z; };

    var onglets = el('div', null, 'cv-liste'); cvs.forEach(function (c, i) { var b = bouton('', '', function () { actif = i; refaire('vous'); }); b.setAttribute('aria-pressed', i === actif); b.append(tuile(c.metier), el('span', 'CV ' + metierDe(c).toLowerCase())); onglets.append(b); }); onglets.append(bouton('Nouveau CV', 'plus', function () { nouveau(); }));

    // ── Volet de gauche : contenu, modèle, style ──
    var S = el('div', null, 'cv-saisie'), Z = el('div'), vol = el('div', null, 'seg cv-volets'); vol.setAttribute('role', 'group'); vol.setAttribute('aria-label', 'Réglages du CV');
    [['contenu', 'Contenu'], ['modele', 'Modèle'], ['style', 'Style'], ['controle', 'Contrôle']].forEach(function (x) { var b = bouton(x[1], '', function () { ecran.volet = x[0]; ecran(); }); b.setAttribute('aria-pressed', volet === x[0]); vol.append(b); }); S.append(vol, Z);

    var rub = function (k, t, remplir) {
      var d = el('details'), c = el('div'), su = el('summary'); d.dataset.r = k; d.open = ouvert === k; su.append(el('span', t)); d.append(su, c); remplir(c);
      d.addEventListener('toggle', function () { if (!d.open) { if (ecran.ouvert === k) ecran.ouvert = ''; return; } ecran.ouvert = ouvert = k; Z.querySelectorAll('details[open]').forEach(function (y) { if (y !== d) y.open = false; }); });
      if (k !== 'vous') { // déplacer : à la souris, ou avec les boutons
        d.draggable = false; var po = el('span', '', 'poignee'); po.title = 'Glisser pour déplacer'; po.setAttribute('aria-hidden', 'true'); su.prepend(po);
        po.onmousedown = function () { d.draggable = true; }; d.ondragstart = function (e) { if (!d.draggable) return; e.dataTransfer.setData('text/plain', k); e.dataTransfer.effectAllowed = 'move'; d.classList.add('part'); }; d.ondragend = function () { d.draggable = false; d.classList.remove('part'); };
        d.ondragover = function (e) { e.preventDefault(); d.classList.add('cible'); }; d.ondragleave = function () { d.classList.remove('cible'); };
        d.ondrop = function (e) { e.preventDefault(); var q = e.dataTransfer.getData('text/plain'), de = cv.ordre.indexOf(q); if (de < 0 || q === k) return d.classList.remove('cible'); cv.ordre.splice(de, 1); cv.ordre.splice(cv.ordre.indexOf(k) + (de <= cv.ordre.indexOf(k) ? 1 : 0), 0, q); refaire(''); };
        var i = cv.ordre.indexOf(k), bas = el('div', null, 'cv-ligne ranger'), bouger = function (n) { return function () { cv.ordre.splice(i + n, 0, cv.ordre.splice(i, 1)[0]); refaire(k); }; };
        if (i > 0) bas.append(bouton('Monter la rubrique', 'petit-b', bouger(-1))); if (i < cv.ordre.length - 1) bas.append(bouton('Descendre', 'petit-b', bouger(1)));
        if (k[0] === 'l' && k !== 'langues') bas.append(bouton('Supprimer la rubrique', 'petit-b r', function () { cv.libres = cv.libres.filter(function (x) { return x.id !== k; }); cv.ordre.splice(i, 1); refaire(''); }));
        c.append(bas);
      }
      return d;
    };
    var titreRub = function (c, k) { var o = { t: cv.titres[k] || RUBRIQUES[k] }, d = champ(o, 't', 'Nom de la rubrique', { max: 40, p: 'nom-', n: k }); d.champ.oninput = function () { cv.titres[k] = d.champ.value.trim() === RUBRIQUES[k] ? '' : d.champ.value; maj(); }; c.append(d); };
    var blocs = function (c, k, l, champs, vide, ajout) { l.forEach(function (o, n) { var z = el('div', null, 'cv-bloc'); champs(z, o, n); var ac = el('div', null, 'actions'); if (n) ac.append(bouton('Monter', 'petit-b', function () { l.splice(n - 1, 0, l.splice(n, 1)[0]); refaire(k); })); ac.append(bouton('Supprimer', 'petit-b r', function () { l.splice(n, 1); refaire(k); })); z.append(ac); c.append(z); }); if (l.length < 15) c.append(bouton(ajout, 'petit-b', function () { l.push(vide()); refaire(k); })); };

    var FORMES = {
      profil: function (c) { var pr = champ(cv, 'profil', 'Votre profil en deux phrases', { lignes: 4, max: 900 }); c.append(pr, el('p', 'Des exemples à adapter :', 'st-aide'), idees(I.profil, function (x) { cv.profil = (cv.profil.trim() + ' ' + x).trim(); pr.champ.value = cv.profil; })); titreRub(c, 'profil'); },
      exp: function (c) { blocs(c, 'exp', cv.exp, function (z, o, n) { var mi = champ(o, 'missions', 'Ce que vous avez fait, une ligne par mission', { lignes: 5, max: 1500, n: n }); z.append(champ(o, 'poste', 'Poste', { n: n, ex: 'Exemple : stagiaire en ' + metierDe(cv).toLowerCase() }), duo(champ(o, 'lieu', 'Structure et ville', { n: n, ex: 'Exemple : cabinet, Rabat' }), champ(o, 'dates', 'Dates', { n: n, ex: 'Exemple : mars à juin 2026' })), mi, idees(I.missions.filter(function (x) { return o.missions.indexOf(x) < 0; }), function (x) { o.missions = (o.missions.trim() ? o.missions.trim() + '\n' : '') + x; mi.champ.value = o.missions; })); }, function () { return { poste: '', lieu: '', dates: '', missions: '' }; }, 'Ajouter une expérience'); titreRub(c, 'exp'); },
      form: function (c) { blocs(c, 'form', cv.form, function (z, o, n) { z.append(champ(o, 'diplome', 'Diplôme', { n: n, ex: 'Exemple : licence en économie et gestion' }), duo(champ(o, 'ecole', 'École et ville', { n: n }), champ(o, 'dates', 'Année', { n: n, p: 'f-', ex: 'Exemple : 2025' }))); }, function () { return { diplome: '', ecole: '', dates: '' }; }, 'Ajouter une formation'); titreRub(c, 'form'); },
      comp: function (c) {
        c.append(el('p', cv.niv === 'texte' ? 'Pour afficher un niveau, choisissez « Étoiles » ou « Barres » dans Style.' : 'Cliquez sur les étoiles pour régler votre niveau, honnêtement.', 'st-aide'));
        cv.comp.forEach(function (o, n) {
          var z = el('div', null, 'cv-comp'), i = el('input'), e = el('div', null, 'etoiles'); i.value = o.n; i.maxLength = 50; i.setAttribute('aria-label', 'Compétence ' + (n + 1)); i.oninput = function () { o.n = i.value; maj(); }; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Niveau');
          var peindre = function () { e.querySelectorAll('button').forEach(function (b, q) { b.setAttribute('aria-pressed', q + 1 === o.v); b.className = q < o.v ? 'plein' : ''; }); };
          for (var q = 1; q <= 5; q++) (function (q) { var b = bouton('', '', function () { o.v = q; peindre(); maj(); }); b.setAttribute('aria-label', 'Niveau ' + q + ' sur 5'); e.append(b); })(q); peindre();
          var x = bouton('×', 'ote', function () { cv.comp.splice(n, 1); refaire('comp'); }); x.setAttribute('aria-label', 'Retirer ' + o.n); z.append(i, e, x); c.append(z);
        });
        if (cv.comp.length < 20) { c.append(bouton('Ajouter une compétence', 'petit-b', function () { cv.comp.push({ n: '', v: 3 }); refaire('comp'); var l = app.querySelectorAll('.cv-comp input'); l[l.length - 1].focus(); })); var pris = cv.comp.map(function (x) { return x.n; }); c.append(idees(I.comp.filter(function (x) { return pris.indexOf(x) < 0; }), function (x) { cv.comp.push({ n: x, v: 3 }); refaire('comp'); }, true)); } titreRub(c, 'comp');
      },
      langues: function (c) { c.append(champ(cv, 'langues', 'Langues et niveaux, séparés par des virgules', { max: 200, ex: 'Exemple : arabe langue maternelle, français courant' })); titreRub(c, 'langues'); },
      interets: function (c) { c.append(champ(cv, 'interets', 'Centres d\'intérêt (facultatif)', { max: 200 })); titreRub(c, 'interets'); }
    };
    if (volet === 'contenu') {
      if (cv.importe) { var ve = el('div', null, 'cv-avis'); ve.append(el('p', 'CV importé : ouvrez chaque rubrique et corrigez ce qui est mal placé.'), bouton('J\'ai vérifié', 'petit-b', function () { cv.importe = false; refaire(); })); Z.append(ve); }
      else if (!cv.profil.trim() && !cv.comp.length) { var au = el('div', null, 'cv-avis'); au.append(el('p', 'Pour aller vite, partez d\'un profil et de compétences déjà écrits pour ce métier. Gardez seulement ce qui est vrai pour vous.'), bouton('Remplir pour moi', 'petit-b', function () { cv.profil = I.profil[0]; cv.comp = I.comp.slice(0, 5).map(function (x) { return { n: x, v: 3 }; }); refaire('profil'); })); Z.append(au); }
      Z.append(rub('vous', 'Vous', function (c) {
        c.append(champ(cv, 'titre', 'Titre du CV', { max: 80 }), duo(champ(cv, 'prenom', 'Prénom', { max: 40, auto: 'given-name' }), champ(cv, 'nom', 'Nom', { max: 50, auto: 'family-name' }), champ(cv, 'email', 'E-mail', { type: 'email', auto: 'email' }), champ(cv, 'tel', 'Téléphone', { type: 'tel', max: 30, auto: 'tel' }), champ(cv, 'ville', 'Ville', { max: 60 }), champ(cv, 'lien', 'Profil LinkedIn (facultatif)', {})));
        var ph = el('div', null, 'cv-photo'), pi = el('input'); pi.type = 'file'; pi.accept = 'image/*'; pi.hidden = true; pi.id = 'cv-photo';
        pi.onchange = function () { if (!pi.files[0]) return; var im = new Image(), u = URL.createObjectURL(pi.files[0]); im.onload = function () { var t = Math.min(im.width, im.height), k = el('canvas'); k.width = k.height = 420; var g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 420, 420); g.drawImage(im, (im.width - t) / 2, (im.height - t) / 4, t, t, 0, 0, 420, 420); cv.photo = k.toDataURL('image/jpeg', .86); URL.revokeObjectURL(u); refaire('vous'); }; im.onerror = function () { dire('Cette image ne peut pas être lue. Essayez une photo JPG ou PNG.', true); }; im.src = u; };
        if (cv.photo) { var im = el('img'); im.src = cv.photo; im.alt = 'Votre photo'; ph.append(im); } ph.append(pi, bouton(cv.photo ? 'Changer la photo' : 'Ajouter une photo (facultatif)', 'petit-b', function () { pi.click(); })); if (cv.photo) ph.append(bouton('Retirer', 'petit-b r', function () { cv.photo = ''; refaire('vous'); })); c.append(ph);
      }));
      cv.ordre.forEach(function (k) {
        var l = cv.libres.find(function (x) { return x.id === k; });
        Z.append(rub(k, l ? l.titre || 'Autre rubrique' : cv.titres[k] || RUBRIQUES[k], l ? function (c) { c.append(champ(l, 'titre', 'Nom de la rubrique', { max: 50, p: 'libre-', n: k }), champ(l, 'texte', 'Contenu, une ligne par élément', { lignes: 5, max: 1200, p: 'libre-', n: k })); } : FORMES[k]));
      });
      if (cv.libres.length < 6) { var aj = el('div', null, 'cv-ajout'); aj.append(el('p', 'Ajouter une rubrique')); var li = el('div', null, 'cv-ligne'); ['Certifications', 'Projets', 'Associations et bénévolat', 'Logiciels', 'Références', 'Rubrique libre'].forEach(function (t) { li.append(bouton(t, 'petit-b', function () { var x = { id: 'l' + id().slice(-9), titre: t === 'Rubrique libre' ? '' : t, texte: '' }; cv.libres.push(x); cv.ordre.push(x.id); refaire(x.id); })); }); aj.append(li); Z.append(aj); }
    } else if (volet === 'controle') { controle(Z, cv, refaire, function () { ecran.volet = 'modele'; galerie.t = 'ats'; ecran(); });
    } else if (volet === 'modele') {
      Z.append(el('p', 'Cliquez sur un modèle : votre texte se remet en page tout seul.', 'st-aide'), galerie(cv.prenom && (cv.exp[0] || {}).poste ? cv : exemple(cv.metier, cv.poste), cv.modele, function (k) { var N = MODELES[k]; cv.modele = k; cv.couleur = N.couleur; cv.police = N.police; cv.niv = N.niv; cv.forme = N.photo || 'carre'; Z.querySelectorAll('.cv-galerie button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === k); }); maj(); }));
    } else {
      var pal = el('div', null, 'cv-reglage'), pa = el('div', null, 'pastilles'), li2 = el('label', null, 'libre'), ic = el('input'); pal.append(el('p', 'Couleur'));
      var marquer = function () { pa.querySelectorAll('button').forEach(function (y) { y.setAttribute('aria-pressed', y.dataset.c === cv.couleur); }); };
      COULEURS.forEach(function (m) { var x = bouton('', '', function () { cv.couleur = m[0]; ic.value = m[0]; marquer(); maj(); }); x.dataset.c = m[0]; x.style.background = m[0]; x.setAttribute('aria-label', m[1]); x.title = m[1]; pa.append(x); });
      ic.type = 'color'; ic.id = 'cv-couleur'; ic.value = cv.couleur; ic.oninput = function () { cv.couleur = ic.value; marquer(); maj(); }; li2.append(ic, el('span', 'Autre couleur')); pa.append(li2); marquer(); pal.append(pa);
      Z.append(pal, segment('Police', Object.keys(FAMILLES).map(function (k) { return [k, FAMILLES[k][0]]; }), cv.police, function (v) { cv.police = v; }), segment('Taille du texte', [[.92, 'Petite'], [1, 'Normale'], [1.08, 'Grande']], cv.taille, function (v) { cv.taille = v; }), segment('Espace entre les blocs', [[.8, 'Serré'], [1, 'Normal'], [1.25, 'Aéré']], cv.air, function (v) { cv.air = v; }), segment('Niveau des compétences', [['texte', 'Sans'], ['points', 'Étoiles'], ['barres', 'Barres']], cv.niv, function (v) { cv.niv = v; }), segment('Forme de la photo', [['carre', 'Carrée'], ['rond', 'Ronde'], ['etoile', 'Étoile']], cv.forme, function (v) { cv.forme = v; }), el('p', 'Le CV tient sur deux pages ? Essayez une taille petite et un espace serré.', 'st-aide'));
    }

    // ── Aperçu et fichiers ──
    var Rz = el('div', null, 'cv-rendu'); info = el('p', '', 'st-msg'); info.setAttribute('role', 'status');
    var ac = el('div', null, 'cv-actions'); [['Télécharger en PDF', '', 'pdf'], ['Télécharger en Word', 'c', 'word'], ['Version ATS', 'c', 'ats'], ['Partager le PDF', 'c', 'partage']].forEach(function (x) { var y = bouton(x[0], 'b ' + x[1], function () { sortir(y, x[2]); }); ac.append(y); }); ac.append(bouton('Copier pour un autre métier', 'b c', function () { nouveau(cv); }));
    // Un clic sur le CV ouvre la rubrique à modifier.
    rendu.onclick = function (e) { var k = e.target.dataset && e.target.dataset.r; if (!k) return; ecran.volet = 'contenu'; ecran.vue = 'saisie'; refaire(k); var d = app.querySelector('details[data-r="' + k + '"]'); if (d) { d.scrollIntoView({ block: 'center' }); var i = d.querySelector('input:not([hidden]),textarea'); if (i) i.focus({ preventScroll: true }); } };
    var gd = TM.GUIDES[cv.metier], zg = el('section', null, 'cv-guides'); if (gd) { var ug = el('ul', null, 'conseils'); gd.forEach(function (x) { var li = el('li'), a = el('a', x[0]); a.href = x[1]; a.target = '_blank'; a.rel = 'noopener'; li.append(a); ug.append(li); }); zg.append(el('h3', 'Préparer l\'entretien'), ug); }
    var su = el('div', null, 'cv-suite'); su.append(el('h3', 'Faites-vous trouver'), el('p', 'Publiez une recherche avec les informations de ce CV. Seul votre prénom sera visible.'), bouton('Publier ma recherche', 'b', function () {
      var f = cv.form.find(function (x) { return x.diplome; });
      try { sessionStorage.setItem('tafir_cv_annonce', JSON.stringify({ titre: cv.titre, nom: cv.prenom, ville: cv.ville.slice(0, 50), metier: metierDe(cv), desc: cv.profil, niveau: cv.form.reduce(function (m, x) { var t = TM.norme(x.diplome); return Math.max(m, /doctorat|phd/.test(t) ? 8 : /master|ingenieur|dscg|dess|encg|grande ecole|bac ?\+? ?5/.test(t) ? 5 : /maitrise|bac ?\+? ?4/.test(t) ? 4 : /licence|bachelor|dcg|bac ?\+? ?3/.test(t) ? 3 : /\bdts\b|\bbts\b|\bdut\b|deug|technicien specialise|bac ?\+? ?2/.test(t) ? 2 : /\bbac/.test(t) ? 1 : 0); }, 0), formation: f ? [f.diplome, f.ecole].filter(Boolean).join(', ').slice(0, 90) : '', email: cv.email, competences: cv.comp.map(function (x) { return x.n.trim().slice(0, 40); }).filter(Boolean).slice(0, 8) })); } catch (x) {}
      location.href = '/carriere/publier.html?type=demande&cv=1';
    }));
    var ba = el('div', null, 'cv-bas'); ba.append(bouton('Télécharger une sauvegarde', 'petit-b', function () { telecharger(new Blob([JSON.stringify({ format: 'tafir-cv', cv: cvs })], { type: 'application/json' }), 'sauvegarde-cv-tafir.json'); }), reprendre(), bouton('Supprimer ce CV', 'petit-b r', function () { if (!confirm('Supprimer ce CV' + (cv.compte ? ' de cet appareil et de votre compte' : ' de cet appareil') + ' ? C\'est définitif.')) return; if (cv.compte) { clearTimeout(attentes[cv.id]); api({ action: 'cv_effacer', id: cv.id }); } cvs.splice(actif, 1); actif = 0; refaire('vous'); }));
    var zo = el('section', null, 'cv-offres'), offres = function () { publiques().then(function (r) {
      if (cvs[actif] !== cv) return; var l = offresPour(cv, r.annonces); zo.replaceChildren(el('h3', 'Offres pour ce CV'));
      if (!l.length) { var al = el('a', 'Recevoir un e-mail dès qu\'il y en a une', 'b c'); al.href = '#alertes'; al.onclick = function () { ['l-metier', 'l-ville', 'l-nom', 'l-email'].forEach(function (k) { var x = document.getElementById(k); if (x) x.value = ''; }); alertes(); }; zo.append(el('p', 'Aucune offre de « ' + metierDe(cv).toLowerCase() + ' » pour l\'instant.'), al); return; }
      zo.append(el('p', l.length + (l.length > 1 ? ' offres correspondent' : ' offre correspond') + ' à votre CV « ' + metierDe(cv).toLowerCase() + ' ».')); l.slice(0, 4).forEach(function (x) { var e = window.TafirEcrire(x.a, '/carriere/a/' + x.a.slug); e.querySelector('.corps').append(el('span', 'En commun : ' + x.r, 'raison')); zo.append(e); });
      if (l.length > 4) { var t = el('a', 'Voir toutes les offres', 'b c'); t.href = '/carriere/candidats'; zo.append(t); }
    }); }; offres();
    Rz.append(ac, info, rendu, zo, su); if (gd) Rz.append(zg); Rz.append(ba);

    var Gr = el('div', null, 'cv-grille'), vu = el('div', null, 'cv-vues seg'); Gr.dataset.vue = ecran.vue || 'saisie';
    [['saisie', 'Remplir'], ['rendu', 'Voir et télécharger']].forEach(function (x) { var y = bouton(x[1], '', function () { Gr.dataset.vue = ecran.vue = x[0]; vu.querySelectorAll('button').forEach(function (k) { k.setAttribute('aria-pressed', k === y); }); app.scrollIntoView(); }); y.setAttribute('aria-pressed', Gr.dataset.vue === x[0]); vu.append(y); });
    Gr.append(S, Rz); app.replaceChildren(onglets, blocCompte(cv), vu, Gr);
    polices(cv.police).then(function () { if (cvs[actif] === cv) dessiner(rendu); });
  }
  var viser = function () { var k = cvs.findIndex(function (c) { return c.id === location.hash.slice(1); }); if (k >= 0) actif = k; }; viser();
  pret.then(function (change) { if (change && !app.contains(document.activeElement)) { viser(); ecran(); } });
  ecran(); var nc = document.getElementById('n-cv'); if (nc) nc.setAttribute('aria-current', 'page');
})();

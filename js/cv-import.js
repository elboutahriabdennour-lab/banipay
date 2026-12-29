// Tafir Emploi — cv-import.js : lit un CV existant (PDF, Word, photo) sur l'appareil, sans IA et sans envoi, puis le range en rubriques.
(function () {
  var V = '/js/vendor/', n = function (t) { return window.TafirMetiers.norme(t); };
  function script(u) { return new Promise(function (ok, non) { var x = document.createElement('script'); x.src = u; x.onload = ok; x.onerror = function () { non(new Error('reseau')); }; document.head.append(x); }); }

  // ── Texte d'une page PDF, en respectant les CV à deux colonnes ──
  function lignesPdf(items, large) {
    var S = [];
    items.filter(function (i) { return i.str.trim(); }).map(function (i) { return { x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || 10, t: i.str }; }).sort(function (a, b) { return Math.abs(b.y - a.y) > 3 ? b.y - a.y : a.x - b.x; }).forEach(function (i) {
      var d = S[S.length - 1]; if (d && Math.abs(d.y - i.y) <= 3 && i.x - (d.x + d.w) < Math.max(14, i.h * 1.6) && i.x >= d.x) { d.t += (i.x - (d.x + d.w) > i.h * .18 && !/\s$/.test(d.t) ? ' ' : '') + i.t; d.w = i.x + i.w - d.x; } else S.push(i);
    });
    var mieux = null; // meilleure ligne verticale qui sépare deux colonnes
    for (var x = large * .24; x < large * .76; x += 4) { var g = 0, d = 0, c = 0; S.forEach(function (s) { if (s.x + s.w <= x + 1) g++; else if (s.x >= x - 1) d++; else c++; }); if (g > S.length * .14 && d > S.length * .14 && c <= S.length * .12 && (!mieux || c < mieux.c)) mieux = { x: x, c: c }; }
    if (!mieux) return S.map(function (s) { return s.t; });
    var R = [[], [], []]; S.forEach(function (s) { R[s.x + s.w <= mieux.x + 1 ? 1 : s.x >= mieux.x - 1 ? 2 : 0].push(s.t); }); return R[0].concat(['\f'], R[1], ['\f'], R[2]);
  }
  async function ocr(image, dire) {
    if (!window.Tesseract) { dire('Préparation de la lecture. La première fois, cela prend un peu de temps…'); await script(V + 'tesseract/tesseract.min.js'); }
    var w = await window.Tesseract.createWorker('fra', 1, { workerPath: V + 'tesseract/worker.min.js', corePath: V + 'tesseract/tesseract-core-simd-lstm.wasm.js', langPath: V + 'tesseract', workerBlobURL: false, logger: function (m) { if (m.status === 'recognizing text') dire('Lecture du CV : ' + Math.round(m.progress * 100) + ' %'); } });
    try { return (await w.recognize(image)).data.text.split('\n'); } finally { await w.terminate(); }
  }
  async function pdf(f, dire) {
    var P = await import(V + 'pdfjs/pdf.min.mjs'); P.GlobalWorkerOptions.workerSrc = V + 'pdfjs/pdf.worker.min.mjs';
    var d = await P.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise, L = [], N = Math.min(d.numPages, 4), i, p;
    for (i = 1; i <= N; i++) { p = await d.getPage(i); L = L.concat(lignesPdf((await p.getTextContent()).items, p.getViewport({ scale: 1 }).width)); }
    if (L.join('').replace(/\s/g, '').length > 80) return L;
    L = []; for (i = 1; i <= Math.min(N, 2); i++) { p = await d.getPage(i); var v = p.getViewport({ scale: 2.2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; L = L.concat(await ocr(c, dire)); }
    return L;
  }
  // ── Word : on ouvre l'archive et on lit le texte du document ──
  async function word(f) {
    var b = new Uint8Array(await f.arrayBuffer()), v = new DataView(b.buffer), fin = b.length - 22; while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--; if (fin < 0) throw new Error('format');
    var p = v.getUint32(fin + 16, true), nb = v.getUint16(fin + 10, true);
    for (var i = 0; i < nb; i++) {
      var m = v.getUint16(p + 10, true), t = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), nom = new TextDecoder().decode(b.subarray(p + 46, p + 46 + ln)), o = v.getUint32(p + 42, true);
      if (nom === 'word/document.xml') {
        var s = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), z = b.subarray(s, s + t), x = m ? await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(z);
        var D = new DOMParser().parseFromString(x, 'application/xml'), L = [], W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
        Array.from(D.getElementsByTagNameNS(W, 'p')).forEach(function (q) { if (q.getElementsByTagNameNS(W, 'p').length) return; var r = ''; Array.from(q.getElementsByTagNameNS(W, '*')).forEach(function (e) { if (e.localName === 't') r += e.textContent; if (e.localName === 'br') r += '\n'; if (e.localName === 'tab' && e.parentNode.localName === 'r') r += '   '; }); var puce = q.getElementsByTagNameNS(W, 'numPr').length; r.split('\n').forEach(function (l) { L.push((puce && l.trim() ? '• ' : '') + l); }); });
        return L;
      }
      p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    throw new Error('format');
  }

  // ── Rangement en rubriques, par mots-clés ──
  var TITRES = [['contact', /^(contacts?|coordonnees|informations? (personnelles?|de contact)|etat civil)/], ['certif', /^(certificat|certification)/], ['exp', /^(mes |autres )?(experiences?|parcours professionnel|stages?( et|$| professionnels)|emplois?$|work experience|professional experience)/], ['form', /^(ma |mes )?(formations?|education|etudes|diplomes?|cursus|parcours (academique|scolaire|universitaire|d etudes)|academic)/], ['langues', /^(langues?|languages?)/], ['interets', /^(centres? d ?interets?|loisirs|hobb|interets?|activites|interests)/], ['comp', /^(mes )?(competences?|skills|logiciels?|outils|informatique|savoir|bureautique|qualites|atouts|aptitudes)/], ['profil', /^(mon )?(profil|a propos|resume|objectifs?|presentation|qui suis je|about|summary|profile)/]];
  function rubrique(l) { var t = n(l.replace(/[^\p{L}\s'’&]/gu, ' ')); if (!t || t.length > 42 || t.split(' ').length > 5 || /[,;@\d]/.test(l.replace(/:\s*$/, ''))) return ''; var r = TITRES.find(function (x) { return x[1].test(t); }); return r ? r[0] : ''; }
  var MOIS = '(?:janv(?:ier)?|f[ée]v(?:rier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|d[ée]c(?:embre)?|[ée]t[ée]|hiver|printemps|automne|january|february|march|april|may|june|july|august|september|october|november|december|\\d{1,2})[./\\s]*', AN = '(?:19|20)\\d{2}', UN = '(?:' + MOIS + ')?' + AN;
  var DATE = new RegExp('(?:(?:de|du|depuis|from)\\s+)?(?:' + UN + '\\s*(?:-|–|—|à|au|to|/)\\s*(?:' + UN + '|pr[ée]sent|aujourd.hui|ce jour|en cours|actuel\\w*|maintenant|now)|(?:' + MOIS + ')\\s*(?:-|–|—|à|au)\\s*' + UN + '|(?:depuis\\s+)?' + UN + ')', 'i');
  var PUCE = /^\s*[•●▪■◦‣➢➤✓✔*·«o-]\s+/;
  function propre(l) { return l.replace(PUCE, '').replace(/^[\s,;:|–—-]+|[\s,;|–—-]+$/g, '').replace(/\s+/g, ' ').trim(); }
  function casse(t) { return t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); }); }
  var POSTE = /^(stagiaire|stage|assistant|aide|comptable|audit(eur|rice)|contr[oô]leu[rs]|charg[ée]|responsable|chef|consultant|analyste|gestionnaire|tr[ée]sori|juriste|agent|technicien|direct(eur|rice)|collaborat|secr[ée]taire|caissi|commercial|conseill|acheteu|vendeu|employ)/i;
  function blocs(L, champs) { // chaque date ouvre une expérience ou un diplôme
    var R = [], c = null, attente = [];
    L.forEach(function (l) {
      var m = l.match(DATE), puce = PUCE.test(l), r;
      if (m && !(puce && l.length > 90)) {
        r = propre(l.replace(m[0], ' ').replace(/\(\s*\)/, ' ')); c = { dates: propre(m[0]), tete: [], corps: [] }; R.push(c);
        if (attente.length) { c.tete = attente.splice(0); } else if (R.length > 1 && (!r || r.length < 4 || !POSTE.test(r))) { var av = R[R.length - 2], d = av.corps[av.corps.length - 1]; if (d && !d.p && d.t.length < 80 && (!r || r.length < 4 || POSTE.test(d.t))) { av.corps.pop(); c.tete.push(d.t); } }
        if (r) c.tete.push(r); return;
      }
      r = propre(l); if (!r) return; if (!c) return attente.push(r);
      if (c.tete.length < 2 && !puce && !c.corps.length && r.length < 90) c.tete.push(r); else c.corps.push({ t: r, p: puce });
    });
    if (!R.length && attente.length) R.push({ dates: '', tete: attente.slice(0, 2), corps: attente.slice(2).map(function (t) { return { t: t }; }) });
    return R.slice(0, 12).map(champs);
  }
  var VILLES = ['Agadir', 'Al Hoceïma', 'Béni Mellal', 'Berrechid', 'Casablanca', 'El Jadida', 'Essaouira', 'Fès', 'Kénitra', 'Khouribga', 'Laâyoune', 'Larache', 'Marrakech', 'Meknès', 'Mohammedia', 'Nador', 'Oujda', 'Rabat', 'Safi', 'Salé', 'Settat', 'Tanger', 'Témara', 'Tétouan', 'Paris', 'Lyon', 'Marseille', 'Lille'];
  function ranger(brut) {
    var M = window.TafirMetiers, L = brut.map(function (l) { return l.replace(/[\u0000-\u0008\ue000-\uf8ff]/g, ' ').replace(/\u00a0/g, ' ').replace(/ +$/, ''); }), tout = L.join('\n'), B = { tete: [] }, k = 'tete', o = { exp: [], form: [], comp: [], libres: [] };
    L.forEach(function (l) { if (l === '\f') { k = 'tete'; return; } var r = rubrique(l), deux = !r && l.match(/^\s*([\p{L}\s’'&]{4,40})\s*:\s*(.+)$/u), q = deux && rubrique(deux[1]); if (r) { k = r; B[k] = B[k] || []; } else if (q && q !== 'contact') { (B[q] = B[q] || []).push(deux[2]); } else if (l.trim()) (B[k] = B[k] || []).push(l); else if (k !== 'tete' && B[k]) B[k].push(''); });
    o.email = (tout.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [''])[0]; o.tel = ((tout.match(/(?:\+|00)\d{2,3}[\s.\-()]*\d(?:[\s.\-()]*\d){7,9}|\b0[5-8](?:[\s.\-]?\d){8}\b/) || [''])[0]).trim(); o.lien = (tout.match(/(?:www\.)?linkedin\.com\/[\w\-/%.]+/i) || [''])[0];
    var contact = function (l) { return /@|linkedin|https?:|www\.|\d{2}[\s.\-]?\d{2}[\s.\-]?\d{2}/i.test(l) || /^(t[ée]l|e-?mail|mail|adresse|n[ée]e? le|permis|nationalit|mobile|gsm|curriculum|cv$)/i.test(l.trim()); };
    var T = B.tete.concat(B.contact || []).map(propre).filter(Boolean), libre = [], nom = '';
    T.forEach(function (l) { if (contact(l)) return; var mots = l.split(' '); if (!nom && mots.length >= 2 && mots.length <= 4 && /^[\p{L}\s'’.-]+$/u.test(l) && l.length < 40 && M.famille(l) === 'Autre métier' && !VILLES.some(function (v) { return n(v) === n(l); })) { nom = l; return; } libre.push(l); });
    if (!nom && o.email) { var e = o.email.split('@')[0].split(/[._-]+/).filter(function (x) { return /^[a-z]{2,}$/i.test(x); }); if (e.length === 2) nom = e.join(' '); }
    if (nom) { var N = nom.split(' '), maj = N.filter(function (x) { return x.length > 1 && x === x.toUpperCase(); }); if (maj.length && maj.length < N.length) { o.nom = casse(maj.join(' ')); o.prenom = casse(N.filter(function (x) { return maj.indexOf(x) < 0; }).join(' ')); } else { o.prenom = casse(N[0]); o.nom = casse(N.slice(1).join(' ')); } }
    var it = libre.findIndex(function (l) { return l.length < 75 && !/\d{4}/.test(l) && M.famille(l) !== 'Autre métier'; }); if (it < 0) it = libre.findIndex(function (l) { return l.length < 60 && l.split(' ').length > 1 && !/\d/.test(l) && !VILLES.some(function (v) { return n(l).indexOf(n(v)) >= 0; }); }); o.titre = it >= 0 ? libre.splice(it, 1)[0].slice(0, 80) : '';
    if (o.titre && o.titre === o.titre.toUpperCase()) o.titre = o.titre.charAt(0) + o.titre.slice(1).toLowerCase();
    var haut = n(T.join(' ')); o.ville = VILLES.find(function (v) { return new RegExp('\\b' + n(v) + '\\b').test(haut); }) || '';
    o.profil = (B.profil || []).map(propre).filter(Boolean).join(' ').slice(0, 900); if (!o.profil) { var lg = libre.filter(function (l) { return l.length > 60; }); if (lg.length) { o.profil = lg.join(' ').slice(0, 900); libre = libre.filter(function (l) { return l.length <= 60; }); } }
    o.exp = blocs(B.exp || [], function (b) { var c = []; b.corps.forEach(function (x) { if (!x.p && c.length && !/[.;:]$/.test(c[c.length - 1]) && /^[\p{Ll}(]/u.test(x.t)) c[c.length - 1] += ' ' + x.t; else c.push(x.t); }); return { poste: (b.tete[0] || '').slice(0, 120), lieu: (b.tete.slice(1).join(', ')).slice(0, 120), dates: b.dates, missions: c.join('\n').slice(0, 1500) }; });
    o.form = blocs(B.form || [], function (b) { if (b.tete.length === 1 && !b.corps.length) { var v = b.tete[0].match(/^(.{6,}?)(?:,| - | – )\s*(.{3,})$/); if (v) b.tete = [v[1], v[2]]; } return { diplome: (b.tete[0] || '').slice(0, 120), ecole: b.tete.slice(1).concat(b.corps.map(function (x) { return x.t; })).join(', ').slice(0, 120), dates: b.dates }; });
    var vu = {}, C = []; (B.comp || []).join('\n').replace(/\([^)]*\)/g, function (x) { return x.replace(/[,;]/g, ' '); }).split(/[\n,;•●▪|/]+/).map(function (x) { return propre(x.replace(/^[^:]{3,30}:\s*/, '').replace(/[★☆●○■□▪]+|\d+\s*%/g, '')); }).forEach(function (x) { if (x.length > 1 && x.length <= 45 && !vu[n(x)]) { vu[n(x)] = 1; C.push(x); } });
    if (!C.length) { var tn = n(tout); M.COMPETENCES.forEach(function (x) { if (new RegExp('\\b' + n(x) + '\\b').test(tn)) C.push(x); }); } o.comp = C.slice(0, 16);
    o.langues = (B.langues || []).map(function (x) { return propre(x.replace(/\s*[:–—]\s*/g, ' ').replace(/[★☆●○■□]+/g, '')); }).filter(Boolean).join(', ').slice(0, 200); o.interets = (B.interets || []).map(propre).filter(Boolean).join(', ').slice(0, 200);
    if ((B.certif || []).length) o.libres.push({ id: 'certif', titre: 'Certifications', texte: B.certif.map(propre).filter(Boolean).join('\n').slice(0, 1200) });
    libre = libre.filter(function (l) { return n(l) !== n(o.ville) && l.length > 3; }); if (libre.length) o.libres.push({ id: 'aclasser', titre: 'À classer', texte: libre.join('\n').slice(0, 1200) });
    var f = M.famille(o.titre || ''); if (f === 'Autre métier') { var es = o.exp.map(function (x) { return M.famille(x.poste); }).concat(o.form.map(function (x) { return M.famille(x.diplome); })).find(function (x) { return x !== 'Autre métier'; }); f = es || f; } o.metier = f; o.poste = '';
    o.lu = tout.replace(/\s/g, '').length; return o;
  }
  window.TafirImport = {
    ranger: ranger,
    lire: async function (f, dire) {
      if (f.size > 15e6) throw new Error('taille'); dire('Lecture du CV…');
      var L = /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? await pdf(f, dire) : /\.docx$/i.test(f.name) ? await word(f) : /^image\//.test(f.type) ? await ocr(f, dire) : null;
      if (!L) throw new Error('format'); var r = ranger(L); if (r.lu < 60) throw new Error('vide'); return r;
    }
  };
})();

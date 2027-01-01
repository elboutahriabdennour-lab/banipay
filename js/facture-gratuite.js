// Tafir — facture-gratuite.js : une facture ou un devis en PDF, sans compte. Tout est calculé et gardé sur l'appareil.
// Seul le contact laissé avant le premier téléchargement est envoyé (api/stages.js, « facture_contact » ; SQL 103). Sans ce SQL, rien n'est demandé.
(function () {
  var $ = function (i) { return document.getElementById(i); }, CLE = 'tafir_facture_libre', VU = 'tafir_facture_contact';
  var CHAMPS = ['type', 'num', 'date', 'ech', 'paie', 'v-nom', 'v-adr', 'v-ice', 'v-if', 'v-tp', 'v-rc', 'v-tel', 'v-mail', 'c-nom', 'c-adr', 'c-ice', 'note'], VENDEUR = /^v-/;
  var lignes = [], logo = '', demander = false, charge = {};
  function el(t, x, c) { var e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }
  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function noter(p) { try { window.va && window.va('pageview', { route: '/etape/' + p, path: '/etape/' + p }); } catch (e) {} }
  function nb(t) { var s = String(t == null ? '' : t).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'), n = parseFloat(s); return /^-?\d*\.?\d*$/.test(s) && isFinite(n) && n >= 0 && n < 1e10 ? n : 0; }
  function r2(x) { return Math.round((x + Number.EPSILON) * 100) / 100; }
  function f(x) { return r2(x).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u00a0\u202f]/g, ' '); }
  function qte(x) { return String(x).replace('.', ','); }
  function jour(d) { return d ? d.split('-').reverse().join('/') : ''; }
  function v(i) { return $('f-' + i).value.trim(); }

  function total() {
    var ht = 0, par = {}, l = lignes.map(function (x) { var m = r2(nb(x.q) * nb(x.p)); ht += m; par[x.t] = (par[x.t] || 0) + m; return m; }), tva = 0, taux = [];
    ['20', '10', '0'].forEach(function (t) { if (par[t] === undefined) return; var b = r2(par[t]), m = r2(b * t / 100); tva += m; taux.push([t, b, m]); });
    return { l: l, ht: r2(ht), tva: r2(tva), ttc: r2(r2(ht) + r2(tva)), taux: taux };
  }

  // ── Lignes ──
  function dessinerLignes() {
    var z = $('f-lignes'); z.replaceChildren();
    lignes.forEach(function (x, i) {
      var d = el('fieldset', null, 'lig'), n = i + 1; d.append(el('legend', 'Ligne ' + n));
      var ch = function (id, lab, val, cle, mode, cl) { var w = el('div', null, cl), l = el('label', lab), c = el('input'); c.id = l.htmlFor = 'l-' + id + i; c.value = val; c.autocomplete = 'off'; c.maxLength = cle === 'd' ? 160 : 14; if (mode) c.inputMode = mode; if (cle === 'd') c.placeholder = 'Exemple : pose de carrelage'; c.oninput = function () { x[cle] = c.value; montrer(); }; w.append(l, c); return w; };
      d.append(ch('d', 'Désignation', x.d, 'd', '', 'large'), ch('q', 'Quantité', x.q, 'q', 'decimal', ''), ch('p', 'Prix HT', x.p, 'p', 'decimal', ''));
      var w = el('div'), l = el('label', 'TVA'), s = el('select'); s.id = l.htmlFor = 'l-t' + i; [['20', '20 %'], ['10', '10 %'], ['0', '0 %']].forEach(function (o) { var p = el('option', o[1]); p.value = o[0]; s.append(p); }); s.value = x.t; s.onchange = function () { x.t = s.value; montrer(); }; w.append(l, s); d.append(w);
      if (lignes.length > 1) { var b = el('button', 'Supprimer', 'sup'); b.type = 'button'; b.setAttribute('aria-label', 'Supprimer la ligne ' + n); b.onclick = function () { lignes.splice(i, 1); dessinerLignes(); montrer(); $('f-ajout').focus(); }; d.append(b); }
      z.append(d);
    });
  }

  // ── Aperçu ──
  function montrer() {
    var t = total(), dev = v('type') === 'Devis', a = $('apercu'); a.replaceChildren();
    $('lab-ech').textContent = dev ? 'Valable jusqu\'au' : 'À payer avant le';
    var h = el('div', null, 'a-tete'), g = el('div'); if (logo) { var im = el('img'); im.src = logo; im.alt = ''; g.append(im); } g.append(el('b', v('v-nom') || 'Votre entreprise')); [v('v-adr'), v('v-tel'), v('v-mail')].forEach(function (x) { if (x) g.append(el('span', x)); });
    var dr = el('div', null, 'a-num'); dr.append(el('strong', v('type')), el('span', 'N° ' + (v('num') || '…')), el('span', jour(v('date')))); if (v('ech')) dr.append(el('span', (dev ? 'Valable jusqu\'au ' : 'À payer avant le ') + jour(v('ech')))); h.append(g, dr);
    var c = el('div', null, 'a-client'); c.append(el('small', 'Client'), el('b', v('c-nom') || 'Nom du client')); if (v('c-adr')) c.append(el('span', v('c-adr'))); if (v('c-ice')) c.append(el('span', 'ICE : ' + v('c-ice')));
    var tb = el('table'), th = el('tr'); ['Désignation', 'Qté', 'Prix HT', 'TVA', 'Total HT'].forEach(function (x) { th.append(el('th', x)); }); tb.append(th);
    lignes.forEach(function (x, i) { var r = el('tr'); [x.d || '…', qte(nb(x.q)), f(nb(x.p)), x.t + ' %', f(t.l[i])].forEach(function (y) { r.append(el('td', y)); }); tb.append(r); });
    var s = el('div', null, 'a-tot'), li = function (k, m, fort) { var d = el('div', null, fort ? 'fort' : ''); d.append(el('span', k), el('b', f(m) + ' DH')); s.append(d); }; li('Total HT', t.ht); t.taux.forEach(function (x) { if (x[0] !== '0') li('TVA ' + x[0] + ' %', x[2]); }); li('Total TTC', t.ttc, true);
    a.append(h, c, tb, s); if (v('note')) a.append(el('p', v('note'), 'a-note'));
    var id = identifiants(); if (id) a.append(el('p', id, 'a-pied'));
    $('f-rappel').hidden = dev || (v('v-ice') && v('v-if')); $('b-total').textContent = f(t.ttc) + ' DH';
    var o = { lignes: lignes }; CHAMPS.forEach(function (k) { o[k] = v(k); }); if (logo) o.logo = logo; ecrire(CLE, o);
  }
  function identifiants() { return [['ICE', 'v-ice'], ['IF', 'v-if'], ['Taxe professionnelle', 'v-tp'], ['RC', 'v-rc']].filter(function (x) { return v(x[1]); }).map(function (x) { return x[0] + ' : ' + v(x[1]); }).join('   '); }

  // ── PDF ──
  function script(u) { return charge[u] || (charge[u] = new Promise(function (ok, non) { var x = document.createElement('script'); x.src = u; x.onload = ok; x.onerror = function () { delete charge[u]; non(new Error('reseau')); }; document.head.append(x); })); }
  async function base64(u) { var r = await fetch(u); if (!r.ok) throw new Error('reseau'); var b = new Uint8Array(await r.arrayBuffer()), t = ''; for (var i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(t); }
  async function pdf() {
    await Promise.all([script('/js/vendor/jspdf-4.umd.min.js'), script('/js/montant-lettres.js?v=1')]);
    var d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), G = 15, R = 195, y = 20, t = total(), dev = v('type') === 'Devis';
    for (var n of ['inter-400', 'inter-700']) { d.addFileToVFS(n + '.ttf', await base64('/fonts/cv/' + n + '.ttf')); d.addFont(n + '.ttf', n, 'normal'); }
    var pol = function (z, gras) { d.setFont(gras ? 'inter-700' : 'inter-400', 'normal'); d.setFontSize(z); };
    var txt = function (s, x, yy, z, gras, al, c) { pol(z || 9, gras); d.setTextColor(c || '#0F1F1A'); d.text(String(s), x, yy, { align: al || 'left' }); };
    var coupe = function (s, z, w, gras) { pol(z, gras); return d.splitTextToSize(String(s), w); };
    var para = function (s, x, z, w, gras, c, pas) { coupe(s, z, w, gras).forEach(function (k) { txt(k, x, y, z, gras, 'left', c); y += pas || z * .48; }); };
    d.setProperties({ title: v('type') + ' ' + v('num'), author: v('v-nom'), creator: 'Tafir' }); d.setLanguage('fr');
    if (logo) { var p = d.getImageProperties(logo), k = Math.min(45 / p.width, 20 / p.height); d.addImage(logo, 'PNG', G, 12, p.width * k, p.height * k); y = 12 + p.height * k + 7; }
    var haut = 20; txt(v('type'), R, haut, 20, true, 'right', '#1B5E4B'); txt('N° ' + v('num'), R, haut + 7, 10.5, true, 'right'); txt('Date : ' + jour(v('date')), R, haut + 12.5, 9, false, 'right'); if (v('ech')) txt((dev ? 'Valable jusqu\'au ' : 'À payer avant le ') + jour(v('ech')), R, haut + 17.5, 9, false, 'right');
    para(v('v-nom'), G, 13, 105, true, '', 6); [v('v-adr'), v('v-tel'), v('v-mail')].forEach(function (s) { if (s) para(s, G, 9, 105, false, '#3E4E47', 4.6); });
    y = Math.max(y + 4, 46); var y0 = y; y += 6; txt('Client', 110, y, 8.5, false, 'left', '#5B6B64'); y += 5.5; para(v('c-nom'), 110, 11, 80, true, '', 5.2); if (v('c-adr')) para(v('c-adr'), 110, 9, 80, false, '#3E4E47', 4.6); if (v('c-ice')) para('ICE : ' + v('c-ice'), 110, 9, 80, false, '', 4.6);
    d.setDrawColor('#C9D3CB'); d.setLineWidth(.25); d.roundedRect(105, y0, 90, y - y0 + 1, 2, 2); y += 9;
    var X = { q: 122, p: 146, t: 162 }, tete = function () { d.setFillColor('#1B5E4B'); d.rect(G, y, R - G, 8, 'F'); [['Désignation', G + 3, 'left'], ['Qté', X.q, 'right'], ['Prix HT', X.p, 'right'], ['TVA', X.t, 'right'], ['Total HT', R - 3, 'right']].forEach(function (c) { txt(c[0], c[1], y + 5.3, 8.5, true, c[2], '#FFFFFF'); }); y += 8; };
    var place = function (h, avecTete) { if (y + h > 272) { d.addPage(); y = 18; if (avecTete) tete(); } };
    tete();
    lignes.forEach(function (x, i) { var s = coupe(x.d, 9, 88), h = s.length * 4.5 + 4; place(h, true); s.forEach(function (k, j) { txt(k, G + 3, y + 5.2 + j * 4.5, 9); }); txt(qte(nb(x.q)), X.q, y + 5.2, 9, false, 'right'); txt(f(nb(x.p)), X.p, y + 5.2, 9, false, 'right'); txt(x.t + ' %', X.t, y + 5.2, 9, false, 'right'); txt(f(t.l[i]), R - 3, y + 5.2, 9, false, 'right'); y += h; d.setDrawColor('#DDE3DA'); d.line(G, y, R, y); });
    y += 5; place(46); var tl = function (k, m) { txt(k, 125, y + 4, 9.5); txt(f(m) + ' DH', R - 3, y + 4, 9.5, false, 'right'); y += 6.4; }; tl('Total HT', t.ht); t.taux.forEach(function (x) { if (x[0] !== '0') tl('TVA ' + x[0] + ' % sur ' + f(x[1]), x[2]); });
    d.setFillColor('#E7F2EC'); d.rect(120, y + 1, R - 120, 10, 'F'); txt('Total TTC', 125, y + 7.6, 11, true); txt(f(t.ttc) + ' DH', R - 3, y + 7.6, 11.5, true, 'right', '#1B5E4B'); y += 19;
    para((dev ? 'Arrêté le présent devis' : 'Arrêtée la présente facture') + ' à la somme de : ' + window.montantLettres(t.ttc) + ' TTC.', G, 9, 180, false, '', 4.8); y += 3;
    if (v('paie')) { place(8); para('Mode de paiement : ' + v('paie'), G, 9, 180, false, '', 4.8); y += 2; }
    if (v('note')) v('note').split('\n').forEach(function (s) { place(8); para(s || ' ', G, 9, 180, false, '#3E4E47', 4.8); });
    place(28); y += 6; txt(dev ? 'Bon pour accord, date et signature du client' : 'Signature et cachet', dev ? G : 145, y, 9, false, 'left', '#5B6B64');
    var id = coupe(identifiants(), 8, 180), N = d.getNumberOfPages(); for (var q = 1; q <= N; q++) { d.setPage(q); d.setDrawColor('#DDE3DA'); d.line(G, 280, R, 280); id.forEach(function (s, j) { txt(s, 105, 284.5 + j * 3.8, 8, false, 'center', '#3E4E47'); }); txt('Document créé avec tafir.fr' + (N > 1 ? ', page ' + q + ' sur ' + N : ''), 105, 292.5, 7, false, 'center', '#5B6B64'); }
    return d.output('blob');
  }

  // ── Contrôles, contact, téléchargement ──
  function faute(i, m) { var x = $(i), p = el('p', m, 'err'); p.id = 'e-' + i; x.setAttribute('aria-invalid', 'true'); x.setAttribute('aria-describedby', p.id); x.after(p); return x; }
  function verifier() {
    document.querySelectorAll('#f-form .err').forEach(function (x) { x.remove(); }); document.querySelectorAll('[aria-invalid]').forEach(function (x) { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
    var l = []; [['v-nom', 'Écrivez le nom de votre entreprise.'], ['c-nom', 'Écrivez le nom du client.'], ['num', 'Écrivez un numéro.'], ['date', 'Choisissez la date.']].forEach(function (x) { if (!v(x[0])) l.push(faute('f-' + x[0], x[1])); });
    ['v-ice', 'c-ice'].forEach(function (k) { if (v(k) && !/^\d{15}$/.test(v(k).replace(/\s/g, ''))) l.push(faute('f-' + k, 'Un ICE a 15 chiffres.')); });
    lignes.forEach(function (x, i) { if (!x.d.trim()) l.push(faute('l-d' + i, 'Écrivez ce que vous vendez.')); if (!nb(x.q)) l.push(faute('l-q' + i, 'Quantité à écrire.')); if (!nb(x.p)) l.push(faute('l-p' + i, 'Prix à écrire.')); });
    // La police du PDF n'a pas les lettres arabes : mieux vaut le dire que d'imprimer des cases vides.
    if (!l.length && /[\u0590-\u08ff\ufb1d-\ufefc]/.test(CHAMPS.map(v).join(' ') + lignes.map(function (x) { return x.d; }).join(' '))) { $('f-etat').replaceChildren(el('p', 'Le PDF ne sait pas encore écrire l\'arabe. Écrivez les noms en lettres latines.', 'err')); return false; }
    if (l.length) { l.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; }); l[0].focus(); return false; }
    return true;
  }
  async function telecharger() {
    var b = $('f-go'), z = $('f-etat'); b.disabled = true; z.replaceChildren(el('p', 'Préparation du PDF…'));
    try {
      var x = await pdf(), a = el('a'); a.href = URL.createObjectURL(x); a.download = (v('type') + ' ' + v('num') + ' ' + v('c-nom')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]/g, '-').slice(0, 90) + '.pdf'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      z.replaceChildren(el('p', 'Votre PDF est téléchargé.')); $('f-suite').hidden = false; noter('facture-libre-pdf');
    } catch (e) { z.replaceChildren(el('p', 'Le PDF n\'a pas pu être préparé. Vérifiez votre connexion, puis réessayez.', 'err')); } finally { b.disabled = false; }
  }
  async function appel(o) { var r = await fetch('/api/stages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }), d = await r.json().catch(function () { return {}; }); d.statut = r.status; return d; }

  $('f-form').onsubmit = function (e) {
    e.preventDefault(); $('f-etat').replaceChildren(); if (!verifier()) return;
    if (!demander || lire(VU)) return telecharger();
    $('f-contact').hidden = false; $('k-val').focus(); $('f-contact').scrollIntoView({ block: 'center' });
  };
  $('k-form').onsubmit = async function (e) {
    e.preventDefault(); var i = $('k-val'), t = i.value.trim(), z = $('k-etat'), mail = /^[^\s@<>",;]+@[^\s@<>",;]+\.[A-Za-z]{2,}$/.test(t), tel = /^\+?\d{9,14}$/.test(t.replace(/[\s.\-()]/g, '')); z.textContent = '';
    if (!mail && !tel) { z.textContent = 'Écrivez un e-mail ou un numéro WhatsApp complet.'; i.setAttribute('aria-invalid', 'true'); return i.focus(); }
    i.removeAttribute('aria-invalid'); var b = this.querySelector('button'); b.disabled = true;
    // Si l'enregistrement échoue, la personne reçoit quand même sa facture.
    try { var r = await appel({ action: 'facture_contact', contact: t, accord: $('k-ok').checked }); if (r.statut === 400) { z.textContent = r.erreur || 'Vérifiez ce contact.'; return; } if (r.ok) ecrire(VU, 1); } catch (x) {} finally { b.disabled = false; }
    $('f-contact').hidden = true; telecharger();
  };

  $('f-ajout').onclick = function () { if (lignes.length >= 40) return; lignes.push({ d: '', q: '1', p: '', t: lignes.length ? lignes[lignes.length - 1].t : '20' }); dessinerLignes(); montrer(); $('l-d' + (lignes.length - 1)).focus(); };
  $('f-logo').onchange = function () {
    var x = this.files[0]; if (!x) return; var i = new Image(), u = URL.createObjectURL(x);
    i.onload = function () { var k = Math.min(1, 500 / Math.max(i.width, i.height)), c = el('canvas'); c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); logo = c.toDataURL('image/png'); URL.revokeObjectURL(u); $('f-sanslogo').hidden = false; montrer(); };
    i.onerror = function () { URL.revokeObjectURL(u); $('f-etat').replaceChildren(el('p', 'Cette image ne s\'ouvre pas. Essayez un fichier PNG ou JPG.', 'err')); }; i.src = u;
  };
  $('f-sanslogo').onclick = function () { logo = ''; $('f-logo').value = ''; this.hidden = true; montrer(); };
  $('f-nouvelle').onclick = function () { // on garde l'entreprise, on vide le reste
    CHAMPS.forEach(function (k) { if (!VENDEUR.test(k) && k !== 'type' && k !== 'paie') $('f-' + k).value = ''; }); $('f-date').value = auj(); $('f-num').value = ''; lignes = [{ d: '', q: '1', p: '', t: '20' }]; dessinerLignes(); montrer(); $('f-suite').hidden = true; $('f-etat').replaceChildren(); $('f-num').focus();
  };
  $('f-effacer').onclick = function () { try { localStorage.removeItem(CLE); localStorage.removeItem(VU); } catch (e) {} location.reload(); };
  function auj() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  var o = lire(CLE); if (o && Array.isArray(o.lignes)) { CHAMPS.forEach(function (k) { if (typeof o[k] === 'string') $('f-' + k).value = o[k]; }); lignes = o.lignes.slice(0, 40).map(function (x) { return { d: String(x.d || ''), q: String(x.q || ''), p: String(x.p || ''), t: /^(20|10|0)$/.test(x.t) ? x.t : '20' }; }); if (/^data:image\/png;base64,/.test(o.logo || '')) { logo = o.logo; $('f-sanslogo').hidden = false; } }
  if (!lignes.length) lignes = [{ d: '', q: '1', p: '', t: '20' }]; if (!v('date')) $('f-date').value = auj(); if (!o) $('f-num').value = new Date().getFullYear() + '-001';
  if (/^devis$/i.test(new URLSearchParams(location.search).get('type') || '')) $('f-type').value = 'Devis';
  dessinerLignes(); montrer(); $('f-form').addEventListener('input', montrer); $('f-form').addEventListener('change', montrer);
  $('f-form').addEventListener('input', function () { noter('facture-libre-commencee'); }, { once: true });
  appel({ action: 'facture_etat' }).then(function (r) { demander = !!r.actif; }).catch(function () {});
})();

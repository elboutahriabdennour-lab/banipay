// Tafir — salaire.js : page « Salaire brut, net et bulletin de paie ». Tout se passe sur l'appareil : aucune donnée de paie n'est envoyée.
(function () {
  var P = window.TafirPaie, T = window.TafirCompte, $ = function (i) { return document.getElementById(i); }, CLE = 'tafir_paie', LISTE = 'tafir_paie_salaries';
  if (!$('s-form')) return;
  function el(t, x, c) { var e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }
  function nb(v) { v = String(v || '').replace(/[\s\u00a0\u202f]/g, ''); v = /,\d{1,2}$/.test(v) ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, ''); v = parseFloat(v); return isFinite(v) && v > 0 ? Math.min(v, 1e7) : 0; }
  function f(x) { var p = Math.abs(x).toFixed(2).split('.'); return (x < 0 ? '-' : '') + p[0].replace(/\B(?=(\d{3})+$)/g, '\u00a0') + ',' + p[1]; }
  function pc(x) { return String(Math.round(x * 10000) / 100).replace('.', ',') + ' %'; }
  function lire(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function noter(x) { try { window.va('pageview', { route: '/salaire/' + x, path: '/salaire/' + x }); } catch (e) {} }
  var sens = 'brut', CH = ['primes', 'absence', 'h25', 'h50', 'h100', 'retraite', 'transport', 'panier', 'autres', 'avance'], BU = ['ent', 'adr', 'aff', 'nom', 'imm', 'poste', 'emb', 'mois', 'jours', 'heures', 'date', 'mode'];
  function entree() {
    var e = { annee: Number($('s-annee').value), personnes: Number($('s-personnes').value), tauxAnc: Number($('s-anc').value), loin: $('s-loin').checked, jours: nb($('b-jours').value) || 26 };
    CH.forEach(function (k) { e[k] = nb($('s-' + k).value); }); var m = nb($('s-montant').value); e.base = sens === 'brut' ? m : P.depuisNet(e, m); return e;
  }
  function ligne(t, v, c) { var d = el('div', null, c); d.append(el('dt', t), el('dd', v)); return d; }
  function montrer() {
    var e = entree(), l = P.calcul(e), z = $('s-res'), autre = P.calcul(Object.assign({}, e, { annee: l.annee === 2027 ? 2026 : 2027 })); z.replaceChildren();
    var al = $('s-alerte'); al.hidden = !l.sousSmig; if (l.sousSmig) al.textContent = 'C\'est moins que le SMIG pour un temps plein : ' + f(P.TAUX.smig * P.TAUX.heures) + ' DH par mois. C\'est possible seulement pour un temps partiel.';
    if (!e.base) return z.append(el('h2', 'Votre résultat'), el('p', 'Écrivez un salaire pour voir le calcul.'));
    z.append(el('p', sens === 'brut' ? 'Salaire net à payer' : 'Salaire de base brut à prévoir', 'nature'), el('p', f(sens === 'brut' ? l.net : l.base) + ' DH', 'total-s'));
    // De quoi est fait le coût pour l'entreprise
    var parts = [['Net pour le salarié', l.net + l.avance, 'a'], ['Cotisations du salarié', l.cnss + l.amo + l.retraite, 'b'], ['Impôt', l.ir, 'c'], ['Cotisations de l\'employeur', l.patronal, 'd']].filter(function (x) { return x[1] > 0; });
    var b = el('div', null, 'barre-s'), lg = el('ul', null, 'legende-s'); b.setAttribute('aria-hidden', 'true');
    parts.forEach(function (x) { var s = el('span', null, 'p-' + x[2]), li = el('li'); s.style.flexGrow = x[1]; b.append(s); li.append(el('i', null, 'p-' + x[2]), el('span', x[0]), el('b', f(x[1]) + ' DH')); lg.append(li); });
    z.append(b, lg);
    var d = el('dl', null, 'lignes-s'); d.append(ligne('Salaire brut', f(l.brut) + ' DH'), ligne('Salaire net', f(l.net) + ' DH'), ligne('Coût pour l\'employeur', f(l.cout) + ' DH')); z.append(d);
    var ec = l.annee === 2027 ? l.net - autre.net : autre.net - l.net;
    if (Math.abs(ec) >= .01) z.append(el('p', l.annee === 2027 ? 'Avec les règles de 2026, le net serait de ' + f(autre.net) + ' DH. La réforme rapporte ' + f(ec) + ' DH par mois.' : 'À partir de janvier 2027, le net passe à ' + f(autre.net) + ' DH, soit ' + f(ec) + ' DH de plus par mois.', 'gain-s'));
    var dt = el('details'), su = el('summary', 'Voir le détail du calcul'), g = el('dl', null, 'lignes-s'); dt.open = montrer.ouvert === true; dt.ontoggle = function () { montrer.ouvert = dt.open; };
    detail(l).forEach(function (x) { if (x[1] || x[2]) g.append(ligne(x[0], (x[3] || '') + f(x[1]), x[2] ? 'fort' : '')); }); dt.append(su, g); z.append(dt);
    var a = el('a', 'Préparer le bulletin de paie', 'b'); a.href = '#bulletin'; z.append(a);
  }
  function detail(l) {
    return [['Salaire de base', l.base], ['Absence', l.absence, 0, '- '], ['Heures supplémentaires', l.hs25 + l.hs50 + l.hs100], ['Prime d\'ancienneté (' + pc(l.tauxAnc) + ')', l.anciennete], ['Primes', l.primes], ['Indemnités au-delà du plafond', l.exces], ['Indemnités non imposables', l.nonImposable], ['Salaire brut', l.brut, 1],
      ['CNSS (4,48 % de ' + f(l.baseCnss) + ')', l.cnss, 0, '- '], ['AMO (2,26 %)', l.amo, 0, '- '], ['Retraite complémentaire (' + pc(l.tauxRetraite) + ')', l.retraite, 0, '- '], ['Frais professionnels déduits (' + pc(l.tauxFrais) + ', plafonnés)', l.frais], ['Revenu net imposable', l.net_imposable, 1], ['Impôt avant charges de famille (' + pc(l.tauxIr) + ')', l.irBrut], ['Déduction pour ' + l.personnes + ' personne' + (l.personnes > 1 ? 's' : ''), l.famille, 0, '- '], ['Impôt retenu', l.ir, 0, '- '], ['Avance ou autre retenue', l.avance, 0, '- '], ['Salaire net à payer', l.net, 1],
      ['CNSS employeur (8,98 %)', l.pCnss], ['Allocations familiales (6,40 %)', l.pFamille], ['AMO employeur (4,11 %)', l.pAmo], ['Formation professionnelle (1,60 %)', l.pForm], ['Coût pour l\'employeur', l.cout, 1]];
  }
  // ── Champs, brouillon, salariés gardés sur l'appareil ──
  function etat() { var o = { sens: sens, montant: $('s-montant').value, personnes: $('s-personnes').value, anc: $('s-anc').value, annee: $('s-annee').value, loin: $('s-loin').checked }; CH.forEach(function (k) { o[k] = $('s-' + k).value; }); BU.forEach(function (k) { o['b_' + k] = $('b-' + k).value; }); return o; }
  function choisirSens(s) { sens = s === 'net' ? 'net' : 'brut'; document.querySelectorAll('[data-sens]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.sens === sens); }); $('l-montant').textContent = sens === 'brut' ? 'Salaire de base brut par mois, en DH' : 'Salaire net souhaité par mois, en DH'; }
  function remettre(o, garderMois) {
    if (!o || typeof o !== 'object') return; choisirSens(o.sens); ['montant', 'personnes', 'anc', 'annee'].concat(CH).forEach(function (k) { if (o[k] != null) $('s-' + k).value = o[k]; }); $('s-loin').checked = o.loin === true;
    BU.forEach(function (k) { if (o['b_' + k] != null && !(garderMois && (k === 'mois' || k === 'date'))) $('b-' + k).value = o['b_' + k]; });
  }
  function selonMois() { // le mois payé décide des règles, et l'embauche de l'ancienneté
    var m = $('b-mois').value; if (/^\d{4}-\d\d$/.test(m)) $('s-annee').value = Number(m.slice(0, 4)) >= 2027 ? '2027' : '2026';
    var em = $('b-emb').value; if (em && m) $('s-anc').value = String(P.tauxAnciennete(P.ans(em, new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10))));
  }
  function salaries() {
    var z = $('b-liste'), l = lire(LISTE, []); if (!Array.isArray(l)) l = []; z.replaceChildren(); z.hidden = !l.length; if (!l.length) return; z.append(el('span', 'Vos salariés :', 'st-aide'));
    l.forEach(function (o, i) { var b = el('button', o.b_nom || 'Sans nom'); b.type = 'button'; b.onclick = function () { remettre(o, true); selonMois(); montrer(); $('b-etat').replaceChildren(el('p', 'La fiche de ' + o.b_nom + ' est reprise. Vérifiez le mois et la date de paiement.')); }; var x = el('button', 'Retirer'); x.type = 'button'; x.className = 'retirer-s'; x.setAttribute('aria-label', 'Retirer ' + o.b_nom + ' de cet appareil'); x.onclick = function () { l.splice(i, 1); ecrire(LISTE, l); salaries(); }; var g = el('span', null, 'sal-1'); g.append(b, x); z.append(g); });
  }
  // ── Bulletin en PDF ──
  var charge = {};
  function script(u) { return charge[u] || (charge[u] = new Promise(function (ok, non) { var x = document.createElement('script'); x.src = u; x.onload = ok; x.onerror = function () { delete charge[u]; non(new Error('reseau')); }; document.head.append(x); })); }
  async function base64(u) { var r = await fetch(u); if (!r.ok) throw new Error('reseau'); var b = new Uint8Array(await r.arrayBuffer()), t = ''; for (var i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(t); }
  function jour(d) { return d ? d.split('-').reverse().join('/') : ''; }
  function moisFr(m) { return new Date(m + '-01T00:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  async function pdf(l, e, v) {
    await script('/js/vendor/jspdf-4.umd.min.js'); var d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    for (var n of ['inter-400', 'inter-700']) { d.addFileToVFS(n + '.ttf', await base64('/fonts/cv/' + n + '.ttf')); d.addFont(n + '.ttf', n, 'normal'); }
    var G = 15, R = 195, y = 18, txt = function (t, x, yy, z, gras, al, c) { d.setFont(gras ? 'inter-700' : 'inter-400', 'normal'); d.setFontSize(z || 9); d.setTextColor(c || '#0F1F1A'); d.text(String(t).replace(/\u00a0/g, ' '), x, yy, { align: al || 'left' }); };
    var court = function (t, z, w, gras) { d.setFont(gras ? 'inter-700' : 'inter-400', 'normal'); d.setFontSize(z); return d.splitTextToSize(String(t || ''), w); };
    d.setProperties({ title: 'Bulletin de paie, ' + v.nom + ', ' + moisFr(v.mois), author: v.ent, creator: 'Tafir' }); d.setLanguage('fr');
    txt('Bulletin de paie', G, y, 19, true); txt(moisFr(v.mois).replace(/^./, function (c) { return c.toUpperCase(); }), R, y, 12, true, 'right', '#1B5E4B'); y += 7;
    var h = 0, bloc = function (x, titre, lignes) { var yy = y + 6; txt(titre, x + 4, yy, 8.5, false, 'left', '#5B6B64'); yy += 5.5; lignes.forEach(function (t, i) { if (!t) return; court(t, i ? 9 : 10.5, 80, !i).forEach(function (s) { txt(s, x + 4, yy, i ? 9 : 10.5, !i); yy += i ? 4.6 : 5.2; }); }); h = Math.max(h, yy - y); };
    bloc(G, 'Employeur', [v.ent, v.adr, 'Affiliation CNSS : ' + v.aff]); bloc(107, 'Salarié', [v.nom, v.poste, 'Immatriculation CNSS : ' + v.imm, 'Date d\'embauche : ' + jour(v.emb), 'Personnes à charge : ' + l.personnes]);
    d.setDrawColor('#C9D3CB'); d.setLineWidth(.25); d.roundedRect(G, y, 88, h, 2, 2); d.roundedRect(107, y, 88, h, 2, 2); y += h + 6;
    txt('Jours payés : ' + v.jours + '     Heures normales : ' + v.heures + '     Heures supplémentaires : ' + String(Math.round((e.h25 + e.h50 + e.h100) * 100) / 100).replace('.', ','), G, y, 9); y += 5;
    var X = [G, 104, 126, 150, 172, R], tete = function () { d.setFillColor('#1B5E4B'); d.rect(G, y, R - G, 7.5, 'F'); [['Rubrique', X[0] + 2, 'left'], ['Base', X[2] - 1, 'right'], ['Taux', X[3] - 6, 'right'], ['Gains', X[4] - 1, 'right'], ['Retenues', R - 2, 'right']].forEach(function (c) { txt(c[0], c[1], y + 5, 8.5, true, c[2], '#FFFFFF'); }); y += 7.5; };
    var lig = function (t, base, taux, gain, ret, fort) { if (fort) { d.setFillColor('#E7F2EC'); d.rect(G, y, R - G, 6.4, 'F'); } txt(t, X[0] + 2, y + 4.4, 8.8, fort); if (base != null) txt(f(base), X[2] - 1, y + 4.4, 8.8, false, 'right'); if (taux) txt(taux, X[3] - 6, y + 4.4, 8.8, false, 'right'); if (gain != null) txt(f(gain), X[4] - 1, y + 4.4, 8.8, fort, 'right'); if (ret != null) txt(f(ret), R - 2, y + 4.4, 8.8, fort, 'right'); y += 6.4; d.setDrawColor('#DDE3DA'); d.line(G, y, R, y); };
    tete(); lig('Salaire de base', null, null, l.base);
    if (l.absence) lig('Absence', null, null, null, l.absence);
    if (l.hs25) lig('Heures supplémentaires (' + e.h25 + ' h)', null, '+25 %', l.hs25); if (l.hs50) lig('Heures supplémentaires (' + e.h50 + ' h)', null, '+50 %', l.hs50); if (l.hs100) lig('Heures supplémentaires (' + e.h100 + ' h)', null, '+100 %', l.hs100);
    if (l.anciennete) lig('Prime d\'ancienneté', r2(l.base - l.absence + l.hs25 + l.hs50 + l.hs100), pc(l.tauxAnc), l.anciennete); if (l.primes) lig('Primes', null, null, l.primes); if (l.exces) lig('Indemnités, part imposable', null, null, l.exces);
    lig('Salaire brut imposable', null, null, l.imposable, null, true);
    if (l.transport) lig('Indemnité de transport', null, null, l.transport); if (l.panier) lig('Prime de panier', null, null, l.panier); if (l.autres) lig('Remboursement de frais', null, null, l.autres);
    if (l.nonImposable) lig('Salaire brut', null, null, l.brut, null, true);
    lig('CNSS', l.baseCnss, '4,48 %', null, l.cnss); lig('AMO', l.imposable, '2,26 %', null, l.amo); if (l.retraite) lig('Retraite complémentaire', l.imposable, pc(l.tauxRetraite), null, l.retraite);
    lig('Impôt sur le revenu', l.net_imposable, pc(l.tauxIr), null, l.ir); if (l.avance) lig('Avance ou autre retenue', null, null, null, l.avance);
    lig('Total des retenues', null, null, null, r2(l.retenues + l.avance), true); y += 5;
    d.setFillColor('#0F1F1A'); d.roundedRect(G, y, R - G, 14, 2, 2, 'F'); txt('Net à payer', G + 5, y + 9, 12, true, 'left', '#FFFFFF'); txt(f(l.net) + ' DH', R - 5, y + 9.3, 15, true, 'right', '#C8E55A'); y += 20;
    txt('Payé et délivré le ' + jour(v.date) + ', ' + v.mode.toLowerCase() + '.', G, y, 9); y += 7;
    txt('Calcul de l\'impôt : frais professionnels déduits ' + f(l.frais) + ' DH, déduction pour charges de famille ' + f(l.famille) + ' DH.', G, y, 8.2, false, 'left', '#5B6B64'); y += 4.6;
    txt('Cotisations de l\'employeur : CNSS ' + f(l.pCnss) + ', allocations familiales ' + f(l.pFamille) + ', AMO ' + f(l.pAmo) + ', formation ' + f(l.pForm) + ', soit ' + f(l.patronal) + ' DH.', G, y, 8.2, false, 'left', '#5B6B64'); y += 12;
    txt('Signature et cachet de l\'employeur', G, y, 9); txt('Signature du salarié', 125, y, 9);
    txt('Bulletin établi par ' + court(v.ent, 7.5, 90)[0] + ', sous sa responsabilité. Calcul préparé avec tafir.fr, à faire valider par un comptable.', G, 287, 7.5, false, 'left', '#5B6B64');
    return d.output('blob');
  }
  function r2(x) { return Math.round(x * 100) / 100; }
  function erreur(i, m) { var x = $(i), p = el('p', m, 'err'); p.id = 'e-' + i; x.classList.add('manque'); x.setAttribute('aria-invalid', 'true'); x.setAttribute('aria-describedby', p.id); x.after(p); }
  $('b-form').onsubmit = async function (ev) {
    ev.preventDefault(); var z = $('b-etat'), v = {}, bt = this.querySelector('[type=submit]'); z.replaceChildren(); document.querySelectorAll('#b-form .err').forEach(function (x) { x.remove(); }); document.querySelectorAll('#b-form .manque').forEach(function (x) { x.classList.remove('manque'); x.removeAttribute('aria-invalid'); });
    BU.forEach(function (k) { v[k] = $('b-' + k).value.trim(); });
    [['ent', 'Écrivez le nom de l\'entreprise.'], ['adr', 'Écrivez l\'adresse du siège.'], ['aff', 'Écrivez le numéro d\'affiliation CNSS.'], ['nom', 'Écrivez le prénom et le nom.'], ['imm', 'Écrivez le numéro CNSS du salarié.'], ['poste', 'Écrivez le poste.'], ['emb', 'Choisissez la date d\'embauche.'], ['mois', 'Choisissez le mois payé.'], ['date', 'Choisissez la date de paiement.']].forEach(function (x) { if (!v[x[0]]) erreur('b-' + x[0], x[1]); });
    if (v.emb && v.mois && v.emb.slice(0, 7) > v.mois) erreur('b-emb', 'L\'embauche est après le mois payé.');
    var p = document.querySelector('#b-form .manque'); if (p) { p.focus(); return z.append(el('p', 'Il manque des informations obligatoires sur un bulletin de paie.', 'err')); }
    selonMois(); montrer(); var e = entree(), l = P.calcul(e); if (!e.base) { $('s-montant').focus(); return z.append(el('p', 'Écrivez d\'abord le salaire, en haut de la page.', 'err')); }
    if (l.net < 0) return z.append(el('p', 'Les retenues dépassent le salaire. Vérifiez l\'avance et l\'absence.', 'err'));
    ecrire(CLE, etat());
    // Un bulletin est un document d'employeur : il est réservé aux comptes entreprise et comptable.
    if (!T.connecte()) return z.append(T.porte('Connectez-vous pour télécharger le bulletin', 'Un compte entreprise ou comptable gratuit suffit. Vos informations restent sur cet appareil.', '/carriere/salaire.html#bulletin', 'recruteur'));
    bt.disabled = true;
    try {
      var ty = await T.type(); if (T.refuse(ty, 'recruteur')) { z.append(el('p', 'Le bulletin de paie est réservé aux employeurs et aux comptables. Avec un compte candidat, le simulateur reste entièrement ouvert.')); return; }
      var b = await pdf(l, e, v), a = el('a'); a.href = URL.createObjectURL(b); a.download = ('Bulletin de paie ' + v.nom + ' ' + v.mois).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]/g, '') + '.pdf'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      if ($('b-garder').checked) { var li = lire(LISTE, []); if (!Array.isArray(li)) li = []; li = li.filter(function (o) { return o.b_nom !== v.nom || o.b_ent !== v.ent; }); li.unshift(etat()); ecrire(LISTE, li.slice(0, 60)); salaries(); } else { try { localStorage.removeItem(CLE); } catch (x) {} }
      z.append(el('p', 'Le bulletin est téléchargé. Net à payer : ' + f(l.net) + ' DH.')); noter('bulletin');
    } catch (x) { z.append(el('p', 'Le bulletin n\'a pas pu être préparé. Vérifiez votre connexion, puis réessayez.', 'err')); } finally { bt.disabled = false; }
  };
  document.querySelectorAll('[data-sens]').forEach(function (b) { b.onclick = function () { if (b.dataset.sens === sens) return; var l = P.calcul(entree()); choisirSens(b.dataset.sens); $('s-montant').value = f(sens === 'net' ? l.net : l.base).replace(/,00$/, ''); montrer(); }; });
  $('s-form').onsubmit = function (e) { e.preventDefault(); }; $('s-form').addEventListener('input', montrer); $('s-form').addEventListener('change', montrer);
  ['b-mois', 'b-emb'].forEach(function (i) { $(i).addEventListener('change', function () { selonMois(); montrer(); }); }); $('b-jours').addEventListener('input', montrer);
  var au = new Date(), mo = au.getFullYear() + '-' + String(au.getMonth() + 1).padStart(2, '0'); $('b-mois').value = mo; $('b-jours').value = '26'; $('b-heures').value = '191';
  $('b-date').value = mo + '-' + String(new Date(au.getFullYear(), au.getMonth() + 1, 0).getDate()).padStart(2, '0');
  if (location.hash === '#bulletin') remettre(lire(CLE, null)); var q = new URLSearchParams(location.search).get('brut'); if (q && nb(q)) $('s-montant').value = String(nb(q));
  salaries(); montrer();
})();

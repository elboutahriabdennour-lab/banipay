// Tafir — organisation.js : nom de l'écran dans l'en-tête, « À faire » et graphique de l'accueil, paiements reçus, actions de la fiche client.
(function () {
  // ── Chaque écran dit où l'on est ──
  var TITRES = { 'mes-factures': 'Factures', 'devis-list': 'Devis', clients: 'Clients', produits: 'Produits', 'avoir-list': 'Avoirs', brouillons: 'Brouillons', creances: 'À encaisser', 'historique-paiements': 'Paiements reçus', parametres: 'Paramètres', profil: 'Mon entreprise', 'mon-forfait': 'Mon abonnement', support: 'Aide', 'mes-tickets-support': 'Mes demandes d’aide', 'modele-facture': 'Modèle de facture', admin: 'Administration', recherche: 'Rechercher', relances: 'Relances', acomptes: 'Acomptes', 'hub-ventes': 'Ventes', audit: 'Historique', 'qui-sommes-nous': 'À propos' };
  // Titre déjà écrit dans la page : il ferait doublon.
  var DOUBLONS = { 'mes-factures': '.sec-header', 'avoir-list': '', parametres: '.sec-label', 'mon-forfait': '.sec-label', support: '.sec-label', 'mes-tickets-support': '.sec-label', 'modele-facture': '.sec-label', admin: '.sec-label', 'hub-ventes': '.sec-label', brouillons: '.sec-header' };
  function titres() {
    Object.keys(TITRES).forEach(function (k) {
      var s = document.getElementById('screen-' + k), b = s && s.querySelector('.topbar .topbar-brand'); if (!b) return;
      b.removeAttribute('data-brand'); b.textContent = TITRES[k]; b.classList.add('titre-ecran'); b.setAttribute('role', 'heading'); b.setAttribute('aria-level', '1'); b.onclick = null; b.style.cursor = 'default';
      var d = DOUBLONS[k] && s.querySelector(DOUBLONS[k]); if (d) d.classList.add('titre-double');
    });
  }
  titres(); document.addEventListener('DOMContentLoaded', titres);

  var jour = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var reste = function (f) { return Math.max(0, Number(f.ttc || 0) - Number(f.montant_recu || 0)); };
  var mad = function (l) { return !l.some(function (f) { return f.devise && f.devise !== 'MAD'; }); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }

  // ── À faire : seulement ce qui attend vraiment une action ──
  window.accueilAFaire = function () {
    var z = document.getElementById('accueil-afaire'); if (!z) return; z.replaceChildren();
    var fs = STATE.factures || [], a = jour(), ouvertes = fs.filter(function (f) { return ['payee', 'annulee', 'brouillon'].indexOf(f.statut) < 0 && reste(f) > 0.009; });
    var tard = ouvertes.filter(function (f) { return f.statut === 'retard' || (f.echeance && String(f.echeance).slice(0, 10) < a); });
    var dv = (STATE.devis || []).filter(function (d) { return d.statut === 'accepte'; }), somme = function (l) { return mad(l) ? fmt(l.reduce(function (t, f) { return t + reste(f); }, 0)) + ' MAD' : ''; };
    var lignes = [];
    if (tard.length) lignes.push(['ic-triangle-alert', 'urgent', tard.length > 1 ? tard.length + ' factures en retard' : 'Une facture en retard, ' + (tard[0].client || ''), 'Relancer', somme(tard), function () { if (tard.length > 1) goScreen('creances', null); else openDetail(tard[0].id); }]);
    if (dv.length) lignes.push(['ic-file-pen', '', dv.length > 1 ? dv.length + ' devis acceptés' : 'Devis accepté par ' + (dv[0].client || 'votre client'), 'Transformer en facture', mad(dv) ? fmt(dv.reduce(function (t, d) { return t + Number(d.ttc || 0); }, 0)) + ' MAD' : '', function () { if (dv.length > 1) goScreen('devis-list', null); else openDetailDevis(dv[0].id); }]);
    var al = document.getElementById('alerte-bar'); if (al && tard.length) al.classList.add('hidden');
    if (!lignes.length) return;
    z.append(el('div', 'dash-sec-t af-titre', 'À faire'));
    lignes.forEach(function (l) { var b = el('button', 'af-ligne ' + l[1]), i = el('i', 'ic ' + l[0]), m = el('span', 'af-texte'); b.type = 'button'; m.append(el('b', '', l[2]), el('small', '', l[3])); b.append(i, m, el('strong', '', l[4]), el('span', 'af-va', '›')); b.onclick = l[5]; z.append(b); });
  };

  // ── Six derniers mois : ce qui a été facturé, et la part déjà payée ──
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], LONG = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  function court(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' M' : n >= 1e4 ? Math.round(n / 1e3) + ' k' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.', ',').replace(',0', '') + ' k' : String(Math.round(n)); }
  window.accueilGraphique = function () {
    var z = document.getElementById('accueil-graphique'); if (!z) return; z.replaceChildren();
    var fs = (STATE.factures || []).filter(function (f) { return f.statut !== 'brouillon' && f.statut !== 'annulee' && (!f.devise || f.devise === 'MAD') && f.date_emission; }); if (!fs.length) return;
    var d = new Date(), l = []; for (var i = 5; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); l.push({ k: x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2), m: x.getMonth(), an: x.getFullYear(), t: 0, p: 0 }); }
    fs.forEach(function (f) { var c = l.find(function (x) { return x.k === String(f.date_emission).slice(0, 7); }); if (!c) return; var t = Number(f.ttc || 0); c.t += t; c.p += f.statut === 'payee' ? t : Math.min(t, Number(f.montant_recu || 0)); });
    var max = Math.max.apply(null, l.map(function (x) { return x.t; })); if (!max) return;
    var c = el('section', 'gr-carte'), h = el('div', 'gr-tete'), lg = el('div', 'gr-legende'), info = el('p', 'gr-info'), g = el('div', 'gr-barres'); info.setAttribute('role', 'status');
    h.append(el('h2', '', 'Vos six derniers mois')); [['p', 'Payé'], ['r', 'Reste à payer']].forEach(function (x) { var s = el('span'); s.append(el('i', x[0]), x[1]); lg.append(s); }); h.append(lg);
    var dire = function (x, b) { g.querySelectorAll('button').forEach(function (y) { y.setAttribute('aria-pressed', y === b); }); info.textContent = LONG[x.m] + ' ' + x.an + ' : ' + fmt(x.t) + ' MAD facturés, ' + fmt(x.p) + ' MAD payés.'; };
    l.forEach(function (x) {
      var b = el('button', 'gr-mois'), v = el('span', 'gr-val', x.t ? court(x.t) : ''), p = el('span', 'gr-pile'), r = x.t - x.p; b.type = 'button'; b.setAttribute('aria-label', LONG[x.m] + ' ' + x.an + ', ' + fmt(x.t) + ' MAD facturés, ' + fmt(x.p) + ' MAD payés');
      if (r > 0.009) { var rr = el('span', 'r'); rr.style.height = Math.max(3, r / max * 112) + 'px'; p.append(rr); } if (x.p > 0.009) { var pp = el('span', 'p'); pp.style.height = Math.max(3, x.p / max * 112) + 'px'; p.append(pp); }
      b.append(v, p, el('span', 'gr-nom', MOIS[x.m])); b.onclick = b.onfocus = b.onmouseenter = function () { dire(x, b); }; g.append(b);
    });
    c.append(h, g, info); z.append(c); dire(l[5], g.lastChild);
  };

  // ── Paiements reçus, toutes factures confondues (depuis le menu) ──
  window.tousLesPaiements = function (options) {
    if (options !== null) return; // ouvert depuis une facture : son historique est déjà affiché
    var z = document.getElementById('hp-liste'), a = document.getElementById('hp-ajouter'), i = document.getElementById('hp-facture-info'); if (!z) return; if (a) a.style.display = 'none'; if (i) i.textContent = '';
    var l = (STATE.paiements || []).slice().sort(function (x, y) { return String(y.date || '').localeCompare(String(x.date || '')); }); z.replaceChildren();
    if (!l.length) { var v = el('div', 'empty'), im = el('div', 'empty-ico'); im.append(el('i', 'ic ic-banknote')); var b = el('button', 'btn-primary empty-btn', 'Voir ce qui reste à encaisser'); b.onclick = function () { goScreen('creances', null); }; v.append(im, el('div', 'empty-title', 'Aucun paiement enregistré'), el('div', '', 'Ouvrez une facture, puis « Enregistrer un paiement ». Il apparaîtra ici.'), b); z.append(v); return; }
    l.slice(0, 200).forEach(function (p) { var f = (STATE.factures || []).find(function (x) { return x.id === p.facture_id; }), c = el('div', 'card'), ic = el('div', 'card-ico'), m = el('div', 'card-body'), e = el('div', 'card-end'); ic.style.background = '#E7F2EC'; ic.append(el('i', 'ic ic-banknote')); m.append(el('div', 'card-name', f ? f.client : 'Paiement'), el('div', 'card-ref', [f && f.ref, dateCourte(p.date), p.mode].filter(Boolean).join(', '))); e.append(el('div', 'card-amt', fmt(p.montant || 0) + ' ' + ((f && f.devise) || 'MAD'))); c.append(ic, m, e); if (f) c.onclick = function () { openDetail(f.id); }; z.append(c); });
  };

  // ── Fiche client : ce qu'on fait le plus souvent, tout en haut ──
  window.clientActions = function (c) {
    var z = document.getElementById('dc-actions'); if (!z) return; z.replaceChildren();
    var creer = function (ecran, champ) { return function () { goScreen(ecran, null); setTimeout(function () { var x = document.getElementById(champ); if (x) { x.value = c.nom || ''; x.dispatchEvent(new Event('input', { bubbles: true })); } }, 120); }; };
    var t = String(c.tel || '').replace(/[^\d+]/g, ''), w = t.replace(/^\+/, '').replace(/^00/, '').replace(/^0(?=\d{9}$)/, '212');
    [['ic-receipt', 'Facture', creer('nouvelle', 'f-client')], ['ic-file-pen', 'Devis', creer('nouveau-devis', 'd-client')], t && ['ic-phone', 'Appeler', 'tel:' + t], t && ['ic-message-circle', 'WhatsApp', 'https://wa.me/' + w], !t && c.email && ['ic-mail', 'E-mail', 'mailto:' + c.email]].filter(Boolean).forEach(function (x) {
      var lien = typeof x[2] === 'string', b = el(lien ? 'a' : 'button', 'dc-act'); if (lien) { b.href = x[2]; if (/^https/.test(x[2])) { b.target = '_blank'; b.rel = 'noopener'; } } else { b.type = 'button'; b.onclick = x[2]; } b.append(el('i', 'ic ' + x[0]), el('span', '', x[1])); z.append(b);
    });
  };
})();

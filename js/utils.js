// ZELTO — utils.js
function fmt(n) { return Number(n || 0).toLocaleString('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function fmtInt(n) { return Math.round(n || 0).toLocaleString('fr-MA'); }
function today() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
}
function uid6() { return Math.random().toString(36).substr(2, 6).toUpperCase(); }
function getRef(prefix, list) {
  const year = new Date().getFullYear();
  const n = String((list?.length || 0) + 1).padStart(4, '0');
  const custom = STATE.profil?.numerotation;
  // Accepte {annee}/{numero} (affichés en exemple dans le profil) comme {YEAR}/{NUM}. Sans numéro dans le format,
  // toutes les factures auraient le même : on revient alors au format standard.
  if (custom && /\{(NUM|numero)\}/i.test(custom)) return custom.replace(/\{(PREFIX|prefixe)\}/gi, prefix).replace(/\{(YEAR|annee)\}/gi, year).replace(/\{(NUM|numero)\}/gi, n);
  return `${prefix}-${year}-${n}`;
}
function showToast(msg, type) {
  if (!type) type = 'default';
  const t = document.getElementById('toast');
  if (!t) return;
  clearTimeout(_toastTimer);
  t.classList.remove('show');
  void t.offsetWidth;
  t.textContent = msg;
  t.className = 'toast show toast-' + type;
  const duration = msg.startsWith('⏳') ? 4000 : 2500;
  _toastTimer = setTimeout(function() {
    t.classList.remove('show');
    setTimeout(function() { t.className = 'toast'; t.textContent = ''; }, 400);
  }, duration);
  if (!window._toastDeadline) {
    window._toastDeadline = setTimeout(function() {
      const tt = document.getElementById('toast');
      if (tt) { tt.classList.remove('show'); setTimeout(function() { tt.className = 'toast'; tt.textContent = ''; }, 400); }
      window._toastDeadline = null;
    }, 8000);
  }
}
function hideToast() {
  const t = document.getElementById('toast');
  if (!t) return;
  clearTimeout(_toastTimer);
  t.classList.remove('show');
  setTimeout(() => { t.className = 'toast'; }, 350);
}
function escapeHTML(str) {
  if (typeof str !== 'string') return str || '';
  return str.replace(/[&<>'"]/g, tag => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[tag]));
}
function el(id) { return document.getElementById(id); }
function setEl(id, v, prop = 'textContent') { const e = el(id); if (e) e[prop] = v; }
function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
}
function applyDarkMode() {
  document.body.classList.toggle('dark', STATE.darkMode);
}
function toggleDarkMode() {
  STATE.darkMode = !STATE.darkMode;
  localStorage.setItem('bp_dark', STATE.darkMode ? '1' : '0');
  applyDarkMode();
  showToast(STATE.darkMode ? '🌙 Mode sombre activé' : '☀️ Mode clair activé');
}
function togglePwd(inputId, btnId) {
  const inp = el(inputId);
  const btn = el(btnId);
  if (!inp) return;
  // FIX (demande utilisateur) : le singe 🙈 remplacé par un simple œil
  // barré. Un vrai emoji "œil barré" n'est pas fiable d'un appareil à
  // l'autre (rendu très inégal iOS/Android/Windows) — on garde donc le
  // même œil 👁️ et on le barre avec une simple ligne de texte (CSS),
  // fiable partout, sans rien ajouter au DOM.
  if (inp.type === 'password') {
    inp.type = 'text';
    if (btn) { btn.textContent = '👁️'; btn.style.textDecoration = 'line-through'; }
  } else {
    inp.type = 'password';
    if (btn) { btn.textContent = '👁️'; btn.style.textDecoration = 'none'; }
  }
}
function toggleRememberMe() {
  const checked = el('remember-me')?.checked;
  if (checked) {
    const email = el('login-email')?.value;
    if (email) localStorage.setItem('bp_saved_email', email);
  } else {
    localStorage.removeItem('bp_saved_email');
    localStorage.removeItem('bp_saved_pwd');
  }
}
function loadSavedCredentials() {
  const savedEmail = localStorage.getItem('bp_saved_email');
  if (savedEmail) {
    if (el('login-email')) el('login-email').value = savedEmail;
    if (el('remember-me')) el('remember-me').checked = true;
  }
}
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-MA', { day:'2-digit', month:'2-digit', year:'numeric' });
}
function formatDateTime(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-MA') + ' ' + date.toLocaleTimeString('fr-MA', { hour:'2-digit', minute:'2-digit' });
}
function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function isValidPhone(p) { return /^[\+\d\s\-]{8,15}$/.test(p); }
function isOverdue(facture) {
  if (facture.statut === 'payee') return false;
  if (!facture.echeance) return false;
  return new Date(facture.echeance) < new Date();
}
function getDaysLate(facture) {
  if (!facture.echeance || !isOverdue(facture)) return 0;
  const diff = new Date() - new Date(facture.echeance);
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}
async function logAudit(typeDoc, docId, action, details) {
  try {
    const uid = sb.user?.id;
    if (!uid) return;
    // FIX (retour utilisateur) : distingue désormais l'ENTREPRISE
    // concernée (pour que son propriétaire voie toute l'activité, même
    // celle de son équipe) de l'ACTEUR réel (qui a vraiment fait
    // l'action) — auparavant les deux étaient confondus dans "user_id".
    await sb.post('audit_log', {
      user_id: uid,
      entreprise_id: (STATE.entrepriseId || uid),
      acteur_email: sb.user?.email || null,
      type_doc: typeDoc,
      doc_id: docId != null ? String(docId) : null,
      action: action,
      details: details || ''
    });
  } catch(e) {
    console.warn('logAudit:', e);
  }
}
// NOUVEAU (retour utilisateur) : "Historique" — trace toutes les
// opérations, filtrable par type, par acteur (qui a fait quoi dans
// l'équipe), et par date. Interroge désormais par entreprise_id, pas
// par user_id seul — voir le correctif dans logAudit() ci-dessus.
STATE._historiqueData = STATE._historiqueData || [];
STATE.historiqueFiltreActeur = STATE.historiqueFiltreActeur || '';
STATE.historiqueFiltreType = STATE.historiqueFiltreType || '';

// NOUVEAU (retour utilisateur) : vérifie si la personne connectée est
// administratrice de l'entreprise concernée — soit parce qu'elle utilise
// directement son propre compte, soit parce qu'elle a le rôle "admin"
// dans l'équipe. Vraie protection en base (RLS) en complément — voir
// migration_historique_admin.sql — cette fonction n'est qu'un confort
// d'affichage, pas la vraie barrière de sécurité.
async function estAdminEntreprise() {
  const entrepriseId = STATE.entrepriseId || sb.user?.id;
  if (entrepriseId === sb.user?.id) return true;
  try {
    const membres = await sb.get('membres_entreprise', 'entreprise_id=eq.' + entrepriseId + '&user_id=eq.' + sb.user.id + '&statut=eq.actif');
    return !!(membres && membres[0] && membres[0].role === 'admin');
  } catch(e) {
    return false;
  }
}

async function ouvrirHistoriqueSiAdmin() {
  const estAdmin = await estAdminEntreprise();
  if (!estAdmin) {
    showToast('🔒 Seul un administrateur peut consulter l\'historique complet', 'error');
    return;
  }
  renderJournalAudit();
  goScreen('audit', null);
}

async function renderJournalAudit() {
  const list = el('audit-list');
  if (!list) return;
  list.innerHTML = '<div style="text-align:center;padding:30px;color:#66746D">⏳ Chargement...</div>';
  try {
    const entrepriseId = STATE.entrepriseId || sb.user?.id;
    const logs = await sb.get('audit_log', 'entreprise_id=eq.' + entrepriseId + '&order=created_at.desc&limit=500');
    STATE._historiqueData = logs || [];
    remplirFiltreActeurs();
    appliquerFiltresHistorique();
  } catch(e) {
    list.innerHTML = '<div style="text-align:center;padding:30px;color:#B23A2E">Erreur de chargement</div>';
  }
}

// Construit la liste des acteurs distincts déjà présents dans
// l'historique chargé, pour remplir le filtre "Qui" dynamiquement.
function remplirFiltreActeurs() {
  const select = el('historique-filtre-acteur');
  if (!select) return;
  const acteurs = Array.from(new Set((STATE._historiqueData || []).map(function(l) { return l.acteur_email; }).filter(Boolean))).sort();
  select.innerHTML = '<option value="">Tous les membres</option>' + acteurs.map(function(a) {
    return '<option value="' + escapeHTML(a) + '">' + escapeHTML(a) + '</option>';
  }).join('');
}

function appliquerFiltresHistorique() {
  const list = el('audit-list');
  if (!list) return;
  let logs = STATE._historiqueData || [];

  const acteur = el('historique-filtre-acteur')?.value || '';
  const type = el('historique-filtre-type')?.value || '';
  const action = el('historique-filtre-action')?.value || '';
  const recherche = (el('historique-recherche')?.value || '').toLowerCase();
  const dateDebut = el('historique-date-debut')?.value || '';
  const dateFin = el('historique-date-fin')?.value || '';

  if (acteur) logs = logs.filter(function(l) { return l.acteur_email === acteur; });
  if (type) logs = logs.filter(function(l) { return l.type_doc === type; });
  if (action) logs = logs.filter(function(l) { return l.action === action; });
  if (recherche) logs = logs.filter(function(l) { return (l.details || '').toLowerCase().includes(recherche); });
  if (dateDebut) logs = logs.filter(function(l) { return new Date(l.created_at) >= new Date(dateDebut); });
  if (dateFin) logs = logs.filter(function(l) { return new Date(l.created_at) <= new Date(dateFin + 'T23:59:59'); });

  if (!logs.length) {
    list.innerHTML = '<div class="empty"><div class="empty-ico">📋</div><div class="empty-title">Aucune activité trouvée</div></div>';
    return;
  }
  const actionIcons = { creation:'✨', modification:'✏️', suppression:'🗑️', acceptation:'✅', refus:'❌', paiement:'💰', renouvellement:'🔄' };
  const actionLabels = { creation:'Création', modification:'Modification', suppression:'Suppression', acceptation:'Acceptation', refus:'Refus', paiement:'Paiement', renouvellement:'Renouvellement' };
  const typeLabels = { facture:'Facture', devis:'Devis', client:'Client', produit:'Article', achat:'Achat', abonnement:'Abonnement', equipe:'Équipe', annonce:'Annonce marché', rapprochement:'Rapprochement bancaire' };
  list.innerHTML = logs.map(function(l) {
    return '<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #EAE4DA;align-items:flex-start">' +
      '<div style="width:32px;height:32px;border-radius:8px;background:#F5F6F1;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0">' + (actionIcons[l.action] || '📌') + '</div>' +
      '<div style="flex:1">' +
        '<div style="font-size:13px;font-weight:600">' + (typeLabels[l.type_doc] || l.type_doc) + ' — ' + (actionLabels[l.action] || l.action) + '</div>' +
        (l.details ? '<div style="font-size:12px;color:#5B6B64;margin-top:2px">' + escapeHTML(l.details) + '</div>' : '') +
        '<div style="font-size:12px;color:#66746D;margin-top:3px">' + formatDateTime(l.created_at) + (l.acteur_email ? ' · ' + escapeHTML(l.acteur_email) : '') + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function reinitialiserFiltresHistorique() {
  if (el('historique-filtre-acteur')) el('historique-filtre-acteur').value = '';
  if (el('historique-filtre-type')) el('historique-filtre-type').value = '';
  if (el('historique-filtre-action')) el('historique-filtre-action').value = '';
  if (el('historique-recherche')) el('historique-recherche').value = '';
  if (el('historique-date-debut')) el('historique-date-debut').value = '';
  if (el('historique-date-fin')) el('historique-date-fin').value = '';
  appliquerFiltresHistorique();
}

function exporterHistoriqueCSV() {
  const logs = STATE._historiqueData || [];
  if (!logs.length) { showToast('Rien à exporter', 'error'); return; }
  const headers = ['Date', 'Type', 'Action', 'Détails', 'Acteur'];
  const rows = logs.map(function(l) {
    return [formatDateTime(l.created_at), l.type_doc || '', l.action || '', l.details || '', l.acteur_email || ''];
  });
  telechargerCSV('tafir_historique_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
  showToast('✅ Export téléchargé', 'success');
}
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (c === '"' && next === '"') { field += '"'; i++; }
      else if (c === '"') { inQuotes = false; }
      else { field += c; }
    } else {
      if (c === '"') { inQuotes = true; }
      else if (c === ',' || c === ';') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c === '\r') { }
      else { field += c; }
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows[0].map(function(h) { return h.trim().toLowerCase(); });
  return rows.slice(1).filter(function(r) { return r.some(function(v) { return v.trim() !== ''; }); }).map(function(r) {
    const obj = {};
    headers.forEach(function(h, idx) { obj[h] = (r[idx] || '').trim(); });
    return obj;
  });
}
function telechargerCSV(nomFichier, headers, rows) {
  const csv = [headers].concat(rows).map(function(r) {
    return r.map(function(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
  }).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
}
function lireFichierTexte(file) {
  return new Promise(function(resolve, reject) {
    const reader = new FileReader();
    reader.onload = function(e) { resolve(e.target.result); };
    reader.onerror = reject;
    reader.readAsText(file, 'UTF-8');
  });
}
function telechargerFichierBase64(dataUrl, nomSouhaite) {
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    let nom = nomSouhaite || 'fichier';
    if (!/\.[a-zA-Z0-9]+$/.test(nom)) {
      const m = dataUrl.match(/^data:([^;]+);/);
      const mime = m ? m[1] : '';
      const ext = mime.includes('pdf') ? '.pdf' : mime.includes('png') ? '.png' : mime.includes('jpeg') ? '.jpg' : '';
      nom += ext;
    }
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('✅ Téléchargement lancé', 'success');
  } catch(e) {
    showToast('Erreur téléchargement: ' + e.message, 'error');
  }
}
function changerLangueInterface() {
  const langue = el('param-langue')?.value || 'fr';
  localStorage.setItem('bp_langue', langue);
  appliquerLangueInterface();
}
function appliquerLangueInterface() {
  const langue = localStorage.getItem('bp_langue') || 'fr';
  document.documentElement.setAttribute('dir', langue === 'ar' ? 'rtl' : 'ltr');
  document.documentElement.setAttribute('lang', langue);
  const select = el('param-langue');
  if (select) select.value = langue;
}
appliquerLangueInterface();

// FIX (audit) : helper centralisé pour parser en toute sécurité les
// champs qui devraient être des tableaux (lignes de facture/devis/BC/BL,
// transactions bancaires liées...) mais qui, selon comment le document a
// été créé, arrivent parfois en base comme texte JSON brut plutôt que
// comme un vrai tableau — voire comme du texte invalide. Sans ce garde,
// un simple .map()/.reduce() plante et arrête net le reste de la
// fonction appelante (symptôme observé : écran de détail qui s'arrête
// juste après l'en-tête, totaux/lignes/actions jamais affichés).
function parseTableauSecurise(valeur) {
  if (Array.isArray(valeur)) return valeur;
  if (valeur == null || valeur === '') return [];
  if (typeof valeur === 'string') {
    try {
      const parsed = JSON.parse(valeur);
      // Cas rare de double encodage (une chaîne JSON contenant elle-même
      // une chaîne JSON) — on retente une fois.
      if (typeof parsed === 'string') {
        try { return JSON.parse(parsed) || []; } catch (e2) { return []; }
      }
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error('parseTableauSecurise: JSON invalide, valeur ignorée ->', valeur);
      return [];
    }
  }
  return [];
}

// FIX (audit) : plutôt que de corriger chaque écran un par un (approche
// "coup par coup" qui a déjà laissé passer plusieurs bugs identiques
// dans achats.js, devis.js, releve-bancaire-ocr.js...), on normalise
// une bonne fois pour toutes `lignes` et `transactions_bancaires_liees`
// dès que les documents arrivent de Supabase — tous les écrans qui les
// consomment ensuite reçoivent alors toujours de vrais tableaux.
// À appeler juste après chaque chargement (STATE.factures, STATE.achats,
// STATE.devis, STATE.bonsCommande, STATE.bonsLivraison, CPT.currentFactures,
// CPT.currentAchats...) via .map(normaliserTableauxDocument).
function normaliserTableauxDocument(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  if ('lignes' in doc) doc.lignes = parseTableauSecurise(doc.lignes);
  if ('transactions_bancaires_liees' in doc) doc.transactions_bancaires_liees = parseTableauSecurise(doc.transactions_bancaires_liees);
  return doc;
}

// FIX (bug racine trouvé — plusieurs boutons "onclick" injoignables) :
// JSON.stringify() produit des guillemets DOUBLES ("..."), incompatibles
// avec un attribut onclick="..." lui-même délimité par des guillemets
// doubles — le HTML se coupe au premier guillemet rencontré, rendant le
// bouton inutilisable dès que la valeur est une chaîne de caractères
// (nom de client, de produit, référence texte...). Repéré d'abord dans
// releve-bancaire-ocr.js (bouton "Créer une règle"), puis retrouvé à
// l'identique dans marche.js et stats.js. Ce helper centralisé produit
// à la place une chaîne JS entre guillemets SIMPLES, avec échappement
// des guillemets simples et antislashs éventuels dans la valeur.
// Les nombres restent des nombres (pas de guillemets du tout) — un id
// stocké en base comme entier doit rester comparable avec === à un
// autre entier ailleurs dans le code ; le re-quoter en chaîne casserait
// silencieusement ces comparaisons strictes.
function valeurPourOnclick(valeur) {
  if (typeof valeur === 'number' || typeof valeur === 'boolean') return String(valeur);
  // Sécurisé : échappe la valeur pour JavaScript PUIS pour l'attribut HTML (&, <, >, ", retours à la ligne).
  const js = "'" + String(valeur == null ? '' : valeur).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ').replace(/\u2028|\u2029/g, ' ') + "'";
  return js.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// FIX (bug réel signalé — QR code invisible pour l'utilisateur et son
// comptable) : génère le QR entièrement en local via qrcode-generator
// (chargée dans app.html), au lieu de dépendre d'un service tiers
// externe (api.qrserver.com) qui peut être bloqué, lent ou en panne
// sans qu'aucun message d'erreur ne le signale.


// ── Calculs de facturation (TVA par taux, arrondis à 2 décimales) ──
function arrondir2(n) { return Math.round((Number(n) + 1e-9) * 100) / 100; }
function lignesEnTableau(l) {
  if (Array.isArray(l)) return l;
  if (typeof l === 'string') { try { var j = JSON.parse(l || '[]'); return Array.isArray(j) ? j : []; } catch (e) { return []; } }
  return [];
}
function calculerTotauxLignes(lignes) {
  var groupes = {}, ht = 0;
  lignesEnTableau(lignes).forEach(function (l) {
    var lht = arrondir2((Number(l.qte) || 0) * (Number(l.pu) || 0));
    var taux = Number(l.tva) >= 0 ? Number(l.tva) : 20;
    groupes[taux] = (groupes[taux] || 0) + lht;
    ht += lht;
  });
  var parTaux = Object.keys(groupes).map(Number).sort(function (a, b) { return a - b; }).map(function (t) {
    return { taux: t, base: arrondir2(groupes[t]), tva: arrondir2(groupes[t] * t / 100) };
  });
  var tva = parTaux.reduce(function (s, x) { return s + x.tva; }, 0);
  return { ht: arrondir2(ht), tva: arrondir2(tva), ttc: arrondir2(ht + tva), parTaux: parTaux };
}

// ── Montant en lettres (français) ──
function nombreEnLettres(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return 'zéro';
  var U = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  var D = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
  function moinsDeCent(x, fin) {
    if (x < 20) return U[x];
    var d = Math.floor(x / 10), u = x % 10;
    if (d === 7 || d === 9) {
      var base = d === 7 ? 'soixante' : 'quatre-vingt';
      var r = 10 + u;
      if (d === 7) return base + (u === 1 ? ' et onze' : '-' + U[r]);
      return base + '-' + U[r];
    }
    if (d === 8) return u === 0 ? (fin ? 'quatre-vingts' : 'quatre-vingt') : 'quatre-vingt-' + U[u];
    if (u === 0) return D[d];
    if (u === 1) return D[d] + ' et un';
    return D[d] + '-' + U[u];
  }
  function moinsDeMille(x, fin) {
    var c = Math.floor(x / 100), r = x % 100, s = '';
    if (c > 0) {
      s = (c === 1 ? 'cent' : U[c] + ' cent') + (c > 1 && r === 0 && fin ? 's' : '');
      if (r > 0) s += ' ';
    }
    if (r > 0) s += moinsDeCent(r, fin);
    return s;
  }
  var parts = [], milliards = Math.floor(n / 1e9), millions = Math.floor((n % 1e9) / 1e6), milliers = Math.floor((n % 1e6) / 1e3), reste = n % 1e3;
  if (milliards) parts.push(moinsDeMille(milliards, false) + ' milliard' + (milliards > 1 ? 's' : ''));
  if (millions) parts.push(moinsDeMille(millions, false) + ' million' + (millions > 1 ? 's' : ''));
  if (milliers) parts.push(milliers === 1 ? 'mille' : moinsDeMille(milliers, false) + ' mille');
  if (reste) parts.push(moinsDeMille(reste, true));
  return parts.join(' ');
}
function montantEnLettres(montant, devise) {
  var m = arrondir2(montant), ent = Math.floor(m), cts = Math.round((m - ent) * 100);
  var noms = { MAD: ['dirham', 'dirhams', 'centime', 'centimes'], EUR: ['euro', 'euros', 'centime', 'centimes'], USD: ['dollar', 'dollars', 'cent', 'cents'] };
  var n = noms[devise || 'MAD'] || [devise || 'MAD', devise || 'MAD', 'centime', 'centimes'];
  var s = nombreEnLettres(ent) + ' ' + (ent > 1 ? n[1] : n[0]);
  if (cts > 0) s += ' et ' + nombreEnLettres(cts) + ' ' + (cts > 1 ? n[3] : n[2]);
  return s.charAt(0).toUpperCase() + s.slice(1);
}


// Depuis le 1er janvier 2026, seuls 20 %, 10 % et l'exonération existent (les taux 7 % et 14 % ont disparu).
// On garde ces deux taux sélectionnables pour les anciens documents, mais on prévient l'utilisateur.
function avertirAncienTaux(sel) {
  if (sel && (sel.value === '7' || sel.value === '14')) {
    showToast('Le taux ' + sel.value + ' % n\'existe plus depuis le 1er janvier 2026. Vérifiez avec votre comptable.', 'error');
  }
}

// Liste vide : une phrase, un bouton, et les outils de tri cachés tant qu'il n'y a rien à trier.
function videListe(ecran, vide, ico, titre, texte, bouton, cible) {
  var sc = document.getElementById('screen-' + ecran); if (sc) sc.classList.toggle('liste-vide', !!vide);
  return !vide ? '' : '<div class="empty"><div class="empty-ico">' + ico + '</div><div class="empty-title">' + titre + '</div><div>' + texte + '</div><button type="button" class="s-btn blue empty-btn" onclick="goScreen(\'' + cible + '\',null)">' + bouton + '</button></div>';
}

function dateCourte(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (d || ''); }
// Fiche facture ou devis : une action principale, les plus utiles en dessous, le reste replié.
function rangerActions(z, principale) {
  var bs = Array.from(z.querySelectorAll('button.action-item')), txt = function (b) { var c = b.cloneNode(true), i = c.querySelector('.action-ico'); if (i) i.remove(); return c.textContent.trim(); };
  if (bs.length < 5) return;
  var p = bs.find(function (b) { return principale.test(txt(b)); }), utiles = bs.filter(function (b) { return b !== p && /^(Voir PDF|Aperçu PDF|Marquer accepté$|Marquer payée|Enregistrer un paiement|Envoyer)/.test(txt(b)); }), reste = bs.filter(function (b) { return b !== p && utiles.indexOf(b) < 0; });
  var d = document.createElement('details'), s = document.createElement('summary'); d.className = 'autres-actions'; s.textContent = 'Autres actions (' + reste.length + ')'; d.append(s);
  reste.forEach(function (b) { b.style.flex = ''; b.style.marginBottom = ''; d.append(b); });
  Array.from(z.children).forEach(function (e) { if (e.tagName === 'DIV' && !e.textContent.trim()) e.remove(); });
  if (p) { p.classList.add('principale'); z.append(p); } utiles.forEach(function (b) { z.append(b); }); z.append(d);
}

// Fiches des autres entreprises et cabinets : seulement ce qui est public (nom, ville, activité, identifiants légaux,
// et le téléphone ou l'e-mail si la personne les affiche). Avant le SQL 102, on lit comme avant.
async function _fichesPubliques(fonction, args, table, ancien) {
  const h = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + (sb.token || SUPABASE_KEY), 'Content-Type': 'application/json' };
  let r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + fonction, { method: 'POST', headers: h, body: JSON.stringify(args) });
  if (r.status === 404) r = await fetch(SUPABASE_URL + '/rest/v1/' + table + '?' + ancien, { headers: h });
  if (!r.ok) return [];
  return (await r.json()) || [];
}
function entreprisesPubliques(f) {
  const ancien = f.ids ? 'id=in.(' + f.ids.join(',') + ')&select=*' : f.idUnique ? 'id_unique=eq.' + encodeURIComponent(f.idUnique) + '&select=*' : f.q ? 'raison=ilike.*' + encodeURIComponent(f.q) + '*&select=*&limit=10' : 'select=*&raison=not.is.null&order=raison.asc&limit=100';
  return _fichesPubliques('entreprises_publiques', { p_q: f.q || null, p_id_unique: f.idUnique || null, p_ids: f.ids || null }, 'profils_entreprise', ancien);
}
function comptablesPublics(emails) {
  const ancien = emails ? 'email=in.(' + emails.map(function(e) { return encodeURIComponent('"' + e + '"'); }).join(',') + ')&select=email,nom,cabinet' : 'select=nom,cabinet,tel,email,annuaire_contact_visible&nom=not.is.null&order=nom.asc&limit=100';
  return _fichesPubliques('comptables_publics', { p_emails: emails || null }, 'profils_comptable', ancien);
}

// BANIPAY — config.js

const SUPABASE_URL = 'https://samojsvlfcrhdpspngsp.supabase.co';

const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhbW9qc3ZsZmNyaGRwc3BuZ3NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyODEwNTgsImV4cCI6MjA5Nzg1NzA1OH0.ulmUmEysD4BYZDFAtWADteuw6UUKwFCkD9ebLxoZS9w';


const sb = {
  token: null, user: null, refreshTimer: null,

  async req(method, path, body, token) {
    let t = token || sb.token || SUPABASE_KEY;
    let h = {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${t}`,
      'Content-Type': 'application/json',
      'Prefer': (method === 'POST' || method === 'DELETE') ? 'return=representation' : undefined
    };
    Object.keys(h).forEach(k => h[k] === undefined && delete h[k]);
    let r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method, headers: h,
      body: body ? JSON.stringify(body) : undefined
    });
    // 401 - token expiré, on rafraîchit et on rejoue
    if (r.status === 401 && !token) {
      await sb.refreshSession();
      if (!sb.token) { sb.logout(); return null; }
      h['Authorization'] = `Bearer ${sb.token}`;
      r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        method, headers: h,
        body: body ? JSON.stringify(body) : undefined
      });
    }
    if (r.status === 204) return null;
    const d = await r.json();
    if (d && d.code && d.message) throw new Error(d.message);
    return d;
  },

  get: (t, q) => sb.req('GET', `${t}?${q || ''}`),
  post: (t, d) => sb.req('POST', t, d),
  patch: (t, q, d) => sb.req('PATCH', `${t}?${q}`, d),
  del: (t, q) => sb.req('DELETE', `${t}?${q}`),
  // FIX (audit workflow — important) : contrairement à get/post/patch/del
  // (qui passent par req() et vérifient bien les erreurs), upsert()
  // renvoyait le JSON tel quel sans jamais vérifier si la requête avait
  // réussi. Concrètement : chaque écran qui utilise sb.upsert() (profil,
  // logo, paramètres, code comptable...) affichait "✅ Enregistré" même
  // en cas d'échec réel côté serveur. Un seul correctif ici répare tous
  // les appelants d'un coup.
  upsert: async (t, d) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${t}`, {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${sb.token}`, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(d)
    });
    const resultat = await r.json().catch(() => null);
    if (!r.ok || (resultat && resultat.code && resultat.message)) {
      throw new Error((resultat && resultat.message) || 'Erreur lors de l\'enregistrement');
    }
    return resultat;
  },

  // Adresse où Supabase renvoie la personne après un clic dans un e-mail. Lue UNIQUEMENT dans l'URL de la requête :
  // sans elle, le lien de confirmation ramenait sur la page d'accueil du site, déconnecté.
  retour() { return '?redirect_to=' + encodeURIComponent(window.location.origin + '/app.html'); },

  async login(email, pwd) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: pwd })
    });
    const d = await r.json().catch(function() { return {}; });
    // Supabase renvoie ses erreurs sous « msg » / « error_code » (vérifié le 25/12) : on se fie au statut HTTP.
    if (!r.ok || !d.access_token) {
      if (d.error_code === 'email_not_confirmed' || /not confirmed/i.test(d.msg || d.error_description || '')) throw new Error('Email not confirmed');
      if (r.status === 429) throw new Error('Trop d\'essais. Patientez une minute puis réessayez.');
      if (r.status >= 500) throw new Error('Le service ne répond pas. Réessayez dans un instant.');
      throw new Error('Email ou mot de passe incorrect');
    }
    sb._setSession(d);
  },

  async signup(email, pwd, meta) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/signup${sb.retour()}`, {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: pwd, data: meta })
    });
    const d = await r.json().catch(function() { return {}; });
    // FIX (bug trouvé — retour utilisateur) : ne vérifiait que d.error,
    // jamais le vrai statut HTTP (r.ok). Supabase renvoie parfois ses
    // erreurs sous d'autres formes (msg, error_description, code...) —
    // dans ce cas, d.error était vide, et signup() retournait comme si
    // tout s'était bien passé alors que le compte n'était jamais créé.
    // Même correctif déjà appliqué à resendConfirmation() ci-dessous,
    // jamais reporté ici jusqu'à présent.
    if (!r.ok || d.error) {
      throw new Error(d.error?.message || d.error || d.msg || d.error_description || 'Échec de la création du compte');
    }
    return d;
  },

  // FIX (bug trouvé — retour utilisateur) : cette fonction était appelée
  // depuis renvoyerConfirmation() mais n'existait nulle part — chaque
  // clic sur "Renvoyer l'email" déclenchait une TypeError silencieuse,
  // jamais un vrai renvoi. Aucun email n'a donc jamais été réellement
  // renvoyé via ce bouton.
  async resendConfirmation(email) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/resend${sb.retour()}`, {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'signup', email: email })
    });
    const d = await r.json().catch(function() { return {}; });
    if (!r.ok) throw new Error(d.error?.message || d.msg || d.error_description || 'Échec du renvoi');
    return d;
  },

  async refreshSession() {
    const rt = localStorage.getItem('bp_r');
    if (!rt) return;
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: rt })
      });
      const d = await r.json();
      if (d.access_token) sb._setSession(d);
    } catch(e) { console.warn('Refresh failed:', e); }
  },

  _setSession(d) {
    sb.token = d.access_token;
    localStorage.setItem('bp_t', d.access_token);
    if (d.user) { sb.user = d.user; localStorage.setItem('bp_u', JSON.stringify(d.user)); }
    if (d.refresh_token) localStorage.setItem('bp_r', d.refresh_token);
    clearInterval(sb.refreshTimer);
    sb.refreshTimer = setInterval(() => sb.refreshSession(), 45 * 60 * 1000);
  },

  restoreSession() {
    // Seulement si "remember me v2" est activé
    const remembered = localStorage.getItem('bp_remember_v2') === '1';
    if (!remembered) {
      // Pas de remember me → nettoyer les tokens et forcer la connexion
      ['bp_t','bp_u','bp_r'].forEach(k => localStorage.removeItem(k));
      return false;
    }
    const t = localStorage.getItem('bp_t');
    const u = localStorage.getItem('bp_u');
    if (t && u) {
      try {
        const user = JSON.parse(u);
        if (!user || !user.id || !user.email) { sb.logout(); return false; }
        sb.token = t;
        sb.user = user;
        sb.refreshSession().catch(() => {});
        return true;
      } catch(e) { sb.logout(); return false; }
    }
    return false;
  },

  async verifySession() {
    if (!sb.token) return false;
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${sb.token}` }
      });
      if (r.status === 401) {
        await sb.refreshSession();
        return !!sb.token;
      }
      if (r.ok) { const d = await r.json(); sb.user = d; return true; }
      sb.logout(); return false;
    } catch(e) { return !!sb.token; }
  },

  logout() {
    clearInterval(sb.refreshTimer);
    sb.token = null; sb.user = null;
    ['bp_t','bp_u','bp_r','bp_remember_v2','bp_remember'].forEach(function(k) { localStorage.removeItem(k); });
    // Vider STATE et CPT pour éviter le cache entre comptes
    Object.keys(STATE).forEach(function(k) { delete STATE[k]; });
    Object.keys(CPT).forEach(function(k) { delete CPT[k]; });
    // Réinitialiser les valeurs par défaut
    STATE.factures = []; STATE.devis = []; STATE.clients = [];
    STATE.produits = []; STATE.avoirs = []; STATE.achats = [];
    CPT.entreprises = []; CPT.allFactures = []; CPT.allControles = [];
    CPT.role = null; CPT.currentEntrepriseId = null;
  }
};


const STATE = {
  factures: [], devis: [], clients: [], produits: [],
  avoirs: [], paiements: [], profil: {}, notifications: [],
  lignesF: [], lignesD: [], lignesBC: [], lignesBL: [],
  currentFacture: null, currentDevis: null, currentClient: null,
  filterF: 'toutes', filterD: 'tous',
  deviseF: 'MAD', deviseD: 'MAD',
  darkMode: localStorage.getItem('bp_dark') === '1',
};


const CPT = {
  role: null,          // 'entreprise' | 'comptable'
  entreprises: [],     // liste des entreprises accessibles
  currentEntId: null,  // entreprise en cours de visualisation
  currentFactures: [],
  currentProfil: {},
  filterF: 'toutes',
};

let _toastTimer;

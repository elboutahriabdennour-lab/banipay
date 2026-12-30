// ZELTO — auth.js

function switchTab(tab) {
  ['aw-normal','aw-signup','aw-confirm'].forEach(id => {
    const e = el(id); if (e) e.style.display = 'none';
  });
  const target = { login: 'aw-normal', signup: 'aw-signup', confirm: 'aw-confirm' }[tab];
  if (el(target)) el(target).style.display = 'block';
}

async function doForgotPassword() {
  const email = el('login-email')?.value.trim();
  if (!email) { const e = el('login-err'); if(e) e.textContent = 'Entrez votre email'; return; }
  // FIX (audit workflow) : même anti-pattern trouvé partout dans cet audit
  // — sans vérifier r.ok, la personne voyait "Lien envoyé" même en cas
  // d'échec, et attendrait indéfiniment un email qui n'arrive jamais.
  const r = await fetch(`${SUPABASE_URL}/auth/v1/recover${sb.retour()}`, {
    method: 'POST',
    headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
  if (!r.ok) { showToast('❌ Erreur — vérifiez votre email et réessayez', 'error'); return; }
  showToast('✅ Lien envoyé sur ' + email, 'success');
}

function showEmailConfirmScreen(email) {
  window._pendingConfirmEmail = email;
  switchTab('confirm');
  const cEl = el('confirm-email-display');
  if (cEl) cEl.textContent = email;
}

async function renvoyerConfirmation() {
  const email = window._pendingConfirmEmail;
  if (!email) { showToast('Email introuvable', 'error'); return; }
  try {
    await sb.resendConfirmation(email);
    showToast('Email renvoyé !', 'success');
  } catch(e) { showToast('❌ ' + (e.message || 'Erreur envoi'), 'error'); }
}

async function doLogout() {
  localStorage.removeItem('bp_remember_v2');
  sb.logout();
  Object.assign(STATE, { factures:[], devis:[], clients:[], produits:[], avoirs:[], paiements:[], profil:{}, notifications:[], abonnements:[] });
  goScreen('auth');
}

// ============================================================
// DARK MODE
// ============================================================

function selectRole(role) {
  CPT.role = role;
  const entBtn = el('role-entreprise');
  const cptBtn = el('role-comptable');
  const cptFields = el('signup-comptable-fields');
  if (!entBtn || !cptBtn) return;

  if (role === 'entreprise') {
    entBtn.style.border = '2px solid #1B5E4B';
    entBtn.style.background = '#E7F2EC';
    entBtn.style.transform = 'scale(1.02)';
    cptBtn.style.border = '2px solid #DDE3DA';
    cptBtn.style.background = '#F5F6F1';
    cptBtn.style.transform = 'scale(1)';
    if (cptFields) cptFields.style.display = 'none';
  } else {
    cptBtn.style.border = '2px solid #7C5CA6';
    cptBtn.style.background = '#EDE6F0';
    cptBtn.style.transform = 'scale(1.02)';
    entBtn.style.border = '2px solid #DDE3DA';
    entBtn.style.background = '#F5F6F1';
    entBtn.style.transform = 'scale(1)';
    if (cptFields) cptFields.style.display = 'block';
  }
  const roleInput = el('signup-role');
  if (roleInput) roleInput.value = role;
}

// ============================================================
// SIGNUP AVEC ROLE
// ============================================================

// FIX (grand audit) : ces deux fonctions étaient appelées par le HTML
// (oninput="checkPwdStrength()" et oninput="checkPwdMatch()" sur le
// formulaire d'inscription) mais n'existaient nulle part dans le code —
// la barre de force et l'indicateur de correspondance du mot de passe
// ne faisaient donc jamais rien depuis toujours. Mêmes critères que
// doUpdatePassword() plus bas, pour rester cohérent dans toute l'app.
function checkPwdStrength() {
  const pwd = el('signup-password')?.value || '';
  const barre = el('pwd-bar');
  const indice = el('pwd-hint');
  if (!barre || !indice) return;
  if (!pwd) {
    barre.style.width = '0%';
    indice.textContent = '';
    return;
  }
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (pwd.length >= 12) score++;

  const niveaux = [
    { largeur: '25%', couleur: '#B23A2E', texte: 'Faible — 8 caractères min., 1 majuscule, 1 chiffre' },
    { largeur: '50%', couleur: '#B8860B', texte: 'Moyen — ajoutez ce qui manque' },
    { largeur: '75%', couleur: '#6E8F4E', texte: 'Bon' },
    { largeur: '100%', couleur: '#1B5E4B', texte: 'Excellent' },
  ];
  const n = niveaux[Math.max(0, score - 1)] || niveaux[0];
  barre.style.width = n.largeur;
  barre.style.background = n.couleur;
  indice.textContent = n.texte;
  indice.style.color = n.couleur;
  // Revérifie aussi la correspondance si le second champ a déjà une valeur
  if (el('signup-password2')?.value) checkPwdMatch();
}
function checkPwdMatch() {
  const pwd = el('signup-password')?.value || '';
  const pwd2 = el('signup-password2')?.value || '';
  const zone = el('pwd-match');
  if (!zone) return;
  if (!pwd2) { zone.textContent = ''; return; }
  if (pwd === pwd2) {
    zone.textContent = '✅ Les mots de passe correspondent';
    zone.style.color = '#6E8F4E';
  } else {
    zone.textContent = '❌ Les mots de passe ne correspondent pas';
    zone.style.color = '#B23A2E';
  }
}

// NOUVEAU (retour utilisateur) : détecte les fautes de frappe les plus
// courantes sur les domaines email (ex: .con au lieu de .com — cas réel
// trouvé en production) — volontairement une liste courte et sûre,
// jamais de correction automatique silencieuse, juste une proposition
// que la personne doit valider elle-même.
function detecterFauteEmail(email) {
  const corrections = {
    'gmail.con': 'gmail.com', 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmil.com': 'gmail.com',
    'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmaill.com': 'gmail.com',
    'hotmail.con': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.co': 'hotmail.com',
    'yahoo.con': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahoo.co': 'yahoo.com',
    'outlook.con': 'outlook.com', 'outlok.com': 'outlook.com',
  };
  const m = email.match(/@([a-zA-Z0-9.-]+)$/);
  if (!m) return null;
  const domaine = m[1].toLowerCase();
  if (corrections[domaine]) {
    return email.slice(0, email.lastIndexOf('@') + 1) + corrections[domaine];
  }
  return null;
}

async function doSignup() {
  const email = el('signup-email')?.value.trim();
  const nom = el('signup-nom')?.value.trim() || (email || '').split('@')[0];
  const pwd = el('signup-password')?.value;
  const role = el('signup-role')?.value || 'entreprise';
  const cabinet = el('signup-cabinet')?.value.trim() || '';
  const errEl = el('signup-err');
  if (errEl) errEl.textContent = '';
  if (!email || !pwd) { if(errEl) errEl.textContent = 'Écrivez votre e-mail et un mot de passe.'; return; }
  if (pwd.length < 8) { if(errEl) errEl.textContent = '8 caractères minimum'; return; }
  if (!/[A-Z]/.test(pwd)) { if(errEl) errEl.textContent = 'Au moins une majuscule'; return; }
  if (!/[0-9]/.test(pwd)) { if(errEl) errEl.textContent = 'Au moins un chiffre'; return; }
  if (el('signup-cgu') && !el('signup-cgu').checked) { if(errEl) errEl.textContent = 'Veuillez accepter les conditions d\'utilisation et la politique de confidentialité'; return; }
  // NOUVEAU (retour utilisateur) : Supabase ne peut jamais confirmer si
  // un email de confirmation a vraiment été délivré — l'inscription
  // réussit même si l'adresse contient une faute de frappe (ex: .con au
  // lieu de .com), le compte existe alors sans que personne ne reçoive
  // jamais le lien de confirmation. Cette vérification simple attrape
  // les fautes les plus courantes avant même d'essayer.
  const fauteCourante = detecterFauteEmail(email);
  if (fauteCourante) {
    if (errEl) errEl.textContent = '';
    if (!confirm('Vous avez saisi "' + email + '" — vouliez-vous plutôt dire "' + fauteCourante + '" ?\n\nAppuyez sur OK pour corriger, ou Annuler pour continuer tel quel.')) {
      // "Annuler" = la personne confirme vouloir garder son adresse telle quelle
    } else {
      if (el('signup-email')) el('signup-email').value = fauteCourante;
      return; // on laisse la personne relancer elle-même avec l'adresse corrigee
    }
  }
  if (errEl) errEl.textContent = '⏳ Vérification...';
  // NOUVEAU : exclusivité stricte — un email agent support ne peut pas
  // aussi devenir un compte entreprise/comptable.
  try {
    const respAgent = await fetch(SUPABASE_URL + '/rest/v1/rpc/email_est_agent_support', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_email: email })
    });
    const estAgent = respAgent.ok ? await respAgent.json() : false;
    if (estAgent) {
      if (errEl) errEl.textContent = '⛔ Cet email est réservé à l\'équipe support — utilisez un autre email';
      return;
    }
  } catch(eCheck) { /* si la vérification échoue, on laisse continuer normalement */ }
  // NOUVEAU (bug trouvé en test réel) : depuis "Confirm email" activé,
  // Supabase ne renvoie plus JAMAIS d'erreur pour un email déjà utilisé
  // à l'inscription — il renvoie un faux "succès" à la place (protection
  // anti-énumération, documentée officiellement). Sans cette
  // vérification préalable, quelqu'un essayant de créer un compte
  // comptable avec un email déjà utilisé pour un compte entreprise (ou
  // l'inverse) voyait "Email envoyé !" sans qu'aucun compte ne soit
  // réellement créé — aucune indication de ce qui n'allait pas.
  try {
    const respExiste = await fetch(SUPABASE_URL + '/rest/v1/rpc/email_deja_utilise', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_email: email })
    });
    const existeDeja = respExiste.ok ? await respExiste.json() : false;
    if (existeDeja) {
      if (errEl) errEl.textContent = '❌ Cette adresse email est déjà utilisée par un compte Tafir (candidat, entreprise ou comptable). Une adresse sert à un seul type de compte : connectez-vous, ou utilisez une autre adresse.';
      return;
    }
  } catch(eExiste) { /* si la vérification échoue, on laisse continuer normalement */ }
  if (errEl) errEl.textContent = '⏳ Création...';
  try {
    const resultatSignup = await sb.signup(email, pwd, { nom, role, cabinet });
    // FIX: même bug que doLogin() — sb.signup() n'était jamais vérifié,
    // donc un email déjà utilisé (ou toute autre erreur) affichait quand
    // même "Email de confirmation envoyé !" comme si tout s'était bien
    // passé.
    if (resultatSignup && resultatSignup.error) {
      const messageErreur = resultatSignup.error?.message || resultatSignup.error || 'Erreur lors de la création du compte';
      if (errEl) errEl.textContent = '❌ ' + messageErreur;
      return;
    }
    window._pendingConfirmEmail = email;
    if (typeof suivreEtape === 'function') suivreEtape('compte-cree');
    switchTab('confirm');
    const cEl3 = el('confirm-email-display');
    if (cEl3) cEl3.textContent = email;
    if (errEl) errEl.textContent = '';
    showToast('Email de confirmation envoyé !', 'success');
  } catch(e) { if(errEl) errEl.textContent = '❌ ' + (e.message || 'Erreur'); }
}

// ============================================================
// LOGIN — REDIRECTION SELON ROLE
// ============================================================

// Exécute une étape du chargement post-connexion sans jamais bloquer la
// suite si elle échoue (table pas encore migrée, réseau, etc.) — voir le
// commentaire dans doLogin().
async function _essai(fn, nom) {
  try {
    await fn();
  } catch(e) {
    console.warn('Étape post-connexion ignorée (' + nom + '):', e.message || e);
  }
}

async function doLogin() {
  const email = el('login-email')?.value.trim();
  const pwd = el('login-password')?.value;
  const errEl = el('login-err');
  const remember = el('remember-me')?.checked;
  if (errEl) errEl.textContent = '';
  if (!email || !pwd) { if(errEl) errEl.textContent = 'Remplissez tous les champs'; return; }
  if (errEl) errEl.textContent = '⏳ Connexion...';
  try {
    const resultatLogin = await sb.login(email, pwd);
    // FIX MAJEUR: sb.login() n'était jamais vérifié — si les identifiants
    // étaient incorrects (ou toute autre erreur de connexion), le code
    // continuait comme si ça avait marché, avec sb.user vide, jusqu'à
    // planter plus loin de façon confuse au lieu d'afficher clairement
    // "email ou mot de passe incorrect". On vérifie maintenant les deux
    // façons possibles dont une erreur peut être signalée (retournée dans
    // l'objet, ou simplement l'absence d'utilisateur après l'appel).
    if ((resultatLogin && resultatLogin.error) || !sb.user) {
      const messageErreur = resultatLogin?.error?.message || resultatLogin?.error || 'Email ou mot de passe incorrect';
      // NOUVEAU (vérification email obligatoire) : Supabase renvoie le
      // texte fixe (en anglais) "Email not confirmed" pour ce cas précis
      // — plutôt que d'afficher ce message brut et confus, on bascule
      // vers le même écran "vérifiez votre email" que juste après
      // l'inscription, avec le vrai bouton de renvoi (récemment réparé).
      // Concerne aussi bien les nouveaux comptes que les anciens comptes
      // jamais confirmés avant l'activation de cette exigence.
      if (String(messageErreur).toLowerCase().includes('email not confirmed')) {
        window._pendingConfirmEmail = email;
        switchTab('confirm');
        const cEl = el('confirm-email-display');
        if (cEl) cEl.textContent = email;
        if (errEl) errEl.textContent = '';
        return;
      }
      if (errEl) errEl.textContent = '❌ ' + messageErreur;
      return;
    }
    // FIX (chantier vérification email+téléphone) : la confirmation email
    // est réactivée côté Supabase — si l'email n'est pas confirmé,
    // Supabase refuse déjà la connexion en amont (resultatLogin.error),
    // donc rien de plus à faire ici pour l'email. Ajout de la vérification
    // téléphone : si elle n'a jamais été faite, on interrompt la
    // connexion normale et on affiche l'écran de vérification une seule
    // fois — ensuite, les connexions suivantes passent directement.
    // RÉACTIVÉ (demande du 30/09) : l'écran HTML "screen-verification-
    // telephone" existe maintenant (confirmé sur le site en ligne) —
    // le blocage précédent (page blanche faute d'écran) n'a plus lieu
    // d'être. RAPPEL IMPORTANT : ceci nécessite un fournisseur SMS
    // (Twilio, etc.) configuré dans Supabase → Authentication →
    // Providers → Phone, avec un vrai coût par SMS envoyé — sans ça,
    // chaque personne bloquera sur "Erreur lors de l'envoi du code" à sa
    // première connexion, sans pouvoir continuer.
    const verificationTelephoneActive = false; // DÉSACTIVÉ en attendant la configuration Twilio (Supabase → Authentication → Providers → Phone)
    if (verificationTelephoneActive && !sb.user?.phone_confirmed_at) {
      if (errEl) errEl.textContent = '';
      goScreen('verification-telephone', null);
      return;
    }

    await _continuerApresAuthentification(email, errEl, remember);
  } catch(e) {
    // Compte créé mais e-mail pas encore confirmé : on montre l'écran « Vérifiez votre email » avec le bouton de renvoi.
    if (/not confirmed/i.test(e.message || '')) { if (errEl) errEl.textContent = ''; showEmailConfirmScreen(email); return; }
    if (errEl) errEl.textContent = '❌ ' + (e.message || 'Email ou mot de passe incorrect');
  }
}

// FIX (chantier vérification email+téléphone) : logique extraite de
// doLogin() pour être réutilisable après la vérification téléphone
// réussie (voir confirmerCodeVerificationTelephone), sans dupliquer
// toute la détection de rôle et le chargement du bon tableau de bord.
async function _continuerApresAuthentification(email, errEl, remember, silencieux) {
  try {
    // NOUVEAU (chantier parrainage) : si un code de parrainage a été
    // capturé (voir app.js/index.html), on l'enregistre une seule fois
    // ici — le premier moment où une vraie session authentifiée existe
    // après l'inscription. La RPC elle-même est protégée (ON CONFLICT +
    // vérification anti-auto-parrainage côté serveur), donc même si ce
    // code s'exécutait deux fois par accident, aucun risque de doublon.
    const parrainEnAttente = localStorage.getItem('bp_parrain_id');
    if (parrainEnAttente) {
      try {
        await fetch(SUPABASE_URL + '/rest/v1/rpc/enregistrer_parrainage', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_parrain_id_unique: parrainEnAttente, p_filleul_email: email || sb.user?.email || '' })
        });
      } catch(eParrain) { console.warn('enregistrer_parrainage:', eParrain); }
      localStorage.removeItem('bp_parrain_id');
    }

    // NOUVEAU : détection automatique — un seul formulaire de connexion
    // pour tout le monde, pas de choix à faire. On vérifie d'abord si ce
    // compte est un agent support ; si oui, on route directement vers
    // l'espace support, SANS jamais charger ni afficher le dashboard
    // entreprise/comptable (un agent support n'est ni l'un ni l'autre —
    // voir aussi la contrainte d'exclusivité à l'inscription/l'ajout
    // d'agent, qui empêche un même email d'être les deux à la fois).
    try {
      const respAgent = await fetch(SUPABASE_URL + '/rest/v1/rpc/suis_je_agent_support', {
        method: 'POST',
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const estAgent = respAgent.ok ? await respAgent.json() : false;
      if (estAgent) {
        const respRole = await fetch(SUPABASE_URL + '/rest/v1/rpc/mon_role_support', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        STATE.monRoleSupport = respRole.ok ? await respRole.json() : 'agent';
        if (errEl) errEl.textContent = '';
        goScreen('espace-support', null);
        switchOngletSupport('tickets');
        showToast('✅ Bienvenue dans l\'espace support', 'success');
        return;
      }
    } catch(eAgent) { /* si la vérification échoue, on continue normalement — pas d'agent trouvé */ }

    // Se souvenir de l'email
    if (remember) {
      localStorage.setItem('bp_saved_email', email);
      localStorage.setItem('bp_remember_v2', '1');
    } else {
      localStorage.removeItem('bp_saved_email');
      localStorage.removeItem('bp_remember_v2');
    }
    // Compte créé dans la partie carrière et qui ouvre le logiciel pour la première fois : on demande « entreprise ou cabinet »,
    // au lieu de le classer entreprise sans rien dire.
    // Une adresse de candidat n'ouvre pas le logiciel : il faut un autre compte.
    if (sb.user && typeof compteCandidat === 'function' && await compteCandidat(sb.user, sb.token)) { if (errEl) errEl.textContent = ''; return; }
    if (sb.user && typeof compteGoogleANouveau === 'function' && !(sb.user.user_metadata || {}).role && await compteGoogleANouveau(sb.user, sb.token)) await demanderTypeCompte(sb.user, sb.token);
    // Détecter le rôle depuis les metadata (défini à l'inscription)
    const metaRole = sb.user?.user_metadata?.role;
    let role = 'entreprise';

    if (metaRole === 'comptable') {
      // Rôle explicitement défini comme comptable à l'inscription
      role = 'comptable';
    } else if (!metaRole) {
      // Rôle non défini (ancien compte) - vérifier les invitations acceptées
      // MAIS seulement si l'email apparaît comme comptable (pas comme entreprise)
      try {
        const invCheck = await fetch(
          SUPABASE_URL + '/rest/v1/invitations_comptable?comptable_email=eq.' + encodeURIComponent(email.toLowerCase()) + '&statut=eq.acceptee&limit=1',
          { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }
        );
        const invData = await invCheck.json();
        // Vérifier aussi que ce compte n'a PAS de profil entreprise
        const profCheck = await fetch(
          SUPABASE_URL + '/rest/v1/profils_entreprise?id=eq.' + sb.user.id + '&limit=1',
          { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }
        );
        const profData = await profCheck.json();
        if (invData && invData.length > 0 && (!profData || !profData.length)) {
          role = 'comptable';
        }
      } catch(e2) {}
    }

    CPT.role = role;
    noterPremiereOuverture();

    if (role === 'comptable') {
      await _essai(loadComptableApp, 'loadComptableApp');
      // Synchronise l'identité publique du comptable (nom/cabinet) — sans
      // ça, aucun autre utilisateur ne peut jamais voir autre chose que son
      // email brut (ni dans l'annuaire, ni dans les conversations, etc.)
      await _essai(synchroniserProfilComptable, 'synchroniserProfilComptable');
      // Le comptable doit apparaître comme son propre premier "client"
      await _essai(assurerAutoClientComptable, 'assurerAutoClientComptable');
      // FIX: rafraîchissement périodique des notifications (invitations en
      // attente, etc.) — auparavant seulement chargées à l'ouverture du
      // tableau de bord ou de l'onglet notifications.
      setInterval(function() {
        if (sb.user?.id) chargerNotificationsComptable();
      }, 30000);
      if (errEl) errEl.textContent = '';
      goScreen('comptable');
      if (!silencieux) showToast('✅ Bienvenue dans votre espace comptable !', 'success');
    } else {
      // Reset données avant chargement nouveau compte
      STATE.factures = []; STATE.devis = []; STATE.clients = [];
      STATE.produits = []; STATE.avoirs = []; STATE.achats = []; STATE.abonnements = [];
      // NOUVEAU : résout "pour quelle entreprise je travaille" — moi-même
      // si je suis titulaire, ou celui qui m'a invité si je suis un
      // membre d'équipe. DOIT se faire AVANT tous les chargements
      // ci-dessous, sinon un membre invité verrait ses tout premiers
      // chargements (factures, clients...) filtrés par erreur sur son
      // propre compte au lieu de celui de l'entreprise.
      try {
        const rEnt = await fetch(SUPABASE_URL + '/rest/v1/rpc/mon_entreprise_id', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        STATE.entrepriseId = rEnt.ok ? (await rEnt.json()) : sb.user.id;
      } catch(eEnt) { STATE.entrepriseId = sb.user.id; }

      // FIX MAJEUR: chacun de ces chargements passe maintenant par _essai()
      // — avant, si UNE SEULE de ces étapes plantait (par exemple une table
      // pas encore migrée), toute la suite s'arrêtait et l'écran restait
      // bloqué sur la page de connexion, sans jamais atteindre
      // goScreen('dashboard') à la fin. Maintenant, un échec isolé est
      // simplement ignoré (avec un avertissement en console) et la
      // connexion continue quand même.
      await _essai(loadAll, 'loadAll');
      // Chargés en même temps (et non l'un après l'autre) : la connexion est plus rapide.
      const lancer = [[loadAchats, 'loadAchats']];
      if (typeof loadFournisseurs === 'function') lancer.push([loadFournisseurs, 'loadFournisseurs']);
      if (typeof loadBonsCommande === 'function') lancer.push([loadBonsCommande, 'loadBonsCommande']);
      if (typeof loadBonsLivraison === 'function') lancer.push([loadBonsLivraison, 'loadBonsLivraison']);
      if (typeof loadRelancesEnvoyees === 'function') lancer.push([loadRelancesEnvoyees, 'loadRelancesEnvoyees']);
      if (typeof loadRelancesAchatsVues === 'function') lancer.push([loadRelancesAchatsVues, 'loadRelancesAchatsVues']);
      if (typeof loadEmployes === 'function') lancer.push([loadEmployes, 'loadEmployes']);
      if (typeof loadDemandesDevis === 'function') lancer.push([loadDemandesDevis, 'loadDemandesDevis']);
      if (typeof chargerMesFeatures === 'function') lancer.push([chargerMesFeatures, 'chargerMesFeatures']);
      if (typeof loadAbonnements === 'function') lancer.push([loadAbonnements, 'loadAbonnements']);
      await Promise.all(lancer.map(function(x) { return _essai(x[0], x[1]); }));
      if (typeof verifierAbonnements === 'function') await _essai(verifierAbonnements, 'verifierAbonnements');
      // Crée un profil entreprise minimal si absent, pour apparaître
      // immédiatement dans l'annuaire Tafir sans avoir à remplir le profil
      await _essai(assurerProfilEntrepriseMinimal, 'assurerProfilEntrepriseMinimal');

      // Traiter invitation en attente
      if (window._pendingInviteCpt) {
        const inv = window._pendingInviteCpt;
        window._pendingInviteCpt = null;
        try {
          // FIX: cherche l'id de l'invitation d'abord, puis passe par la
          // RPC sécurisée (qui vérifie le plafond de 10 entreprises pour
          // un cabinet gratuit) — un PATCH direct le contournait.
          const rFind = await fetch(SUPABASE_URL + '/rest/v1/invitations_comptable?comptable_email=eq.' + encodeURIComponent(inv.emailCpt) + '&entreprise_email=eq.' + encodeURIComponent(inv.pourEmail) + '&statut=eq.en_attente&select=id', {
            headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token }
          });
          const trouve = (await rFind.json()) || [];
          if (trouve[0]?.id) {
            const respAccept = await fetch(SUPABASE_URL + '/rest/v1/rpc/repondre_invitation_entreprise', {
              method: 'POST',
              headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
              body: JSON.stringify({ p_invitation_id: trouve[0].id, p_reponse: 'acceptee' })
            });
            if (respAccept.ok) {
              showToast('✅ Invitation acceptée ! Votre comptable a maintenant accès.', 'success');
            } else {
              showToast('⚠️ Le cabinet comptable a atteint son plafond — contactez-le directement.', 'error');
            }
          }
        } catch(e2) {}
      }

      if (errEl) errEl.textContent = '';
      // NOUVEAU (retour utilisateur) : profil entreprise obligatoire —
      // raison sociale, secteur, RC, IF et ICE doivent être renseignés
      // avant de pouvoir utiliser l'app normalement. Redéclenché à
      // chaque connexion tant que ce n'est pas complet, pas seulement
      // une fois à l'inscription.
      // Connexion : on arrive TOUJOURS sur l'accueil. Si les informations légales (raison sociale, secteur, RC, IF, ICE)
      // sont incomplètes, un bandeau sur l'accueil le rappelle (js/bandeau-profil.js) et la création d'une facture est bloquée
      // tant qu'elles ne sont pas remplies (voir goScreen dans js/nav.js).
      {
        goScreen('dashboard');
        if (!silencieux) showToast('✅ Bienvenue !', 'success');
        // Les premiers pas sont affichés sur l'accueil, sans fenêtre qui bloque (js/parcours.js).
      }
    }
  } catch(e) {
    if (errEl) errEl.textContent = '❌ ' + (e.message || 'Erreur lors du chargement du compte');
  }
}

// ============================================================
// VÉRIFICATION TÉLÉPHONE (une seule fois, par SMS)
// ============================================================
// PÉRIMÈTRE : ceci ne remplace PAS la connexion habituelle (email +
// mot de passe reste le seul moyen de se connecter). Le téléphone est
// vérifié UNE SEULE FOIS, juste après la toute première connexion
// réussie (une fois l'email lui-même confirmé), pour qu'il puisse
// ensuite servir de moyen de récupération/support en cas de problème.
//
// POURQUOI PAS PENDANT L'INSCRIPTION ELLE-MÊME : Supabase ne renvoie
// aucune session active tant que l'email n'est pas confirmé (avec la
// vérification email obligatoire déjà en place) — sans session, aucun
// appel authentifié (donc aucun envoi de code par SMS) n'est possible.
// La première connexion réussie, juste après confirmation de l'email,
// est le tout premier moment technique où c'est réalisable. C'est
// pourquoi le compte reste bloqué ici tant que ce n'est pas fait —
// dans les faits, ça revient au même que si c'était fait "dès le
// début" : impossible d'utiliser le compte sans passer par cette étape.
//
// CONTRAINTE TECHNIQUE IMPORTANTE : ceci nécessite qu'un fournisseur SMS
// (Twilio, MessageBird...) soit configuré dans Supabase → Authentication
// → Providers → Phone. Sans ça, l'envoi du code échouera. C'est une
// configuration à faire manuellement dans le tableau de bord Supabase
// (avec un vrai coût par SMS envoyé) — aucun code ne peut s'y substituer.
//
// Utilise le mécanisme natif de Supabase (updateUser + verifyOtp avec
// type=phone_change) : le téléphone est rattaché et vérifié sur le MÊME
// compte, sans jamais devenir un second identifiant de connexion.
window._telephoneEnAttente = null;

async function envoyerCodeVerificationTelephone() {
  const tel = (el('verif-tel-numero')?.value || '').trim();
  const errEl = el('verif-tel-err');
  if (errEl) errEl.textContent = '';
  if (!tel || tel.length < 8) {
    if (errEl) errEl.textContent = 'Entrez un numéro valide (avec indicatif, ex: +212...)';
    return;
  }
  // Format international minimal — on n'impose pas un pays précis, mais
  // on exige le "+" pour éviter les numéros locaux ambigus.
  const telFormate = tel.startsWith('+') ? tel : '+' + tel.replace(/^0+/, '212');
  if (errEl) errEl.textContent = '⏳ Envoi du code...';
  try {
    const r = await fetch(SUPABASE_URL + '/auth/v1/user', {
      method: 'PUT',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: telFormate })
    });
    const d = await r.json();
    if (!r.ok) {
      if (errEl) errEl.textContent = '❌ ' + (d.msg || d.error_description || d.message || 'Erreur lors de l\'envoi du code');
      return;
    }
    window._telephoneEnAttente = telFormate;
    if (errEl) errEl.textContent = '';
    document.getElementById('verif-tel-etape-numero') && (document.getElementById('verif-tel-etape-numero').style.display = 'none');
    document.getElementById('verif-tel-etape-code') && (document.getElementById('verif-tel-etape-code').style.display = 'block');
    showToast('✅ Code envoyé par SMS au ' + telFormate, 'success');
  } catch(e) {
    if (errEl) errEl.textContent = '❌ ' + (e.message || 'Erreur réseau');
  }
}

async function confirmerCodeVerificationTelephone() {
  const code = (el('verif-tel-code')?.value || '').trim();
  const errEl = el('verif-tel-err');
  if (errEl) errEl.textContent = '';
  if (!code || code.length < 4) {
    if (errEl) errEl.textContent = 'Entrez le code reçu par SMS';
    return;
  }
  if (!window._telephoneEnAttente) {
    if (errEl) errEl.textContent = '❌ Recommencez — aucun numéro en attente de vérification';
    return;
  }
  if (errEl) errEl.textContent = '⏳ Vérification...';
  try {
    const r = await fetch(SUPABASE_URL + '/auth/v1/verify', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'phone_change', phone: window._telephoneEnAttente, token: code })
    });
    const d = await r.json();
    if (!r.ok) {
      if (errEl) errEl.textContent = '❌ ' + (d.msg || d.error_description || d.message || 'Code incorrect');
      return;
    }
    // Le téléphone est maintenant confirmé côté Supabase. On rafraîchit
    // sb.user localement pour que phone_confirmed_at soit à jour, puis on
    // reprend exactement là où doLogin() s'était arrêté.
    if (d.access_token) {
      sb._setSession(d);
    } else {
      await sb.refreshSession();
    }
    window._telephoneEnAttente = null;
    if (errEl) errEl.textContent = '';
    showToast('✅ Téléphone vérifié !', 'success');
    const emailPourSuite = el('login-email')?.value.trim() || sb.user?.email || '';
    const remember = el('remember-me')?.checked;
    await _continuerApresAuthentification(emailPourSuite, errEl, remember);
  } catch(e) {
    if (errEl) errEl.textContent = '❌ ' + (e.message || 'Erreur réseau');
  }
}

// Appelée depuis app.js après un clic sur le lien de confirmation
// d'inscription (type=signup) — établit la session puis enchaîne soit
// sur la vérification téléphone (première fois), soit directement sur le
// tableau de bord (comptes déjà vérifiés, cas rare pour ce chemin précis).
async function apresConnexionVerifierTelephone() {
  // RÉACTIVÉ (demande du 30/09) — voir le commentaire complet au-dessus
  // de envoyerCodeVerificationTelephone() pour le détail.
  const verificationTelephoneActive = false; // DÉSACTIVÉ en attendant la configuration Twilio (Supabase → Authentication → Providers → Phone)
  if (verificationTelephoneActive && !sb.user?.phone_confirmed_at) {
    goScreen('verification-telephone', null);
    return;
  }
  // true : la personne reste connectée. Avant, elle était déconnectée dès qu'elle actualisait la page.
  await _continuerApresAuthentification(sb.user?.email || '', null, true);
}

// ============================================================
// IDENTITÉ PUBLIQUE — ANNUAIRE, NOM/CABINET PARTOUT
// ============================================================

// Note sur le compte, une seule fois, la date de première ouverture du logiciel (pour savoir par où les personnes arrivent).
async function noterPremiereOuverture() {
  try {
    const u = sb.user, cle = 'tafir_marque_logiciel_le'; if (!u || (u.user_metadata || {}).logiciel_le || localStorage.getItem(cle) === u.id) return;
    const r = await fetch(SUPABASE_URL + '/auth/v1/user', { method: 'PUT', headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: { logiciel_le: new Date().toISOString() } }) });
    if (r.ok) localStorage.setItem(cle, u.id);
  } catch (e) {}
}

// Crée ou met à jour la fiche publique du comptable (nom/cabinet) à partir
// des métadonnées d'inscription. Idempotent — appelé à chaque connexion.
async function synchroniserProfilComptable() {
  const user = sb.user;
  if (!user) return;
  const meta = user.user_metadata || {};
  const h = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' };
  const donnees = { email: user.email, nom: meta.nom || user.email.split('@')[0], cabinet: meta.cabinet || '' };
  try {
    // FIX annuaire : la table n'a pas de contrainte d'unicité sur id (l'upsert
    // échouait en silence, erreur 42P10). On fait donc : lire → modifier ou créer.
    const rGet = await fetch(SUPABASE_URL + '/rest/v1/profils_comptable?email=eq.' + encodeURIComponent(user.email) + '&select=id,nom,cabinet&limit=1', { headers: h });
    const rows = rGet.ok ? ((await rGet.json()) || []) : [];
    let resp;
    if (rows.length) {
      // On ne remplace pas un nom/cabinet déjà personnalisé par la valeur par défaut
      const maj = { email: user.email };
      if (!rows[0].nom) maj.nom = donnees.nom;
      if (!rows[0].cabinet && donnees.cabinet) maj.cabinet = donnees.cabinet;
      resp = await fetch(SUPABASE_URL + '/rest/v1/profils_comptable?email=eq.' + encodeURIComponent(user.email), { method: 'PATCH', headers: h, body: JSON.stringify(maj) });
    } else {
      resp = await fetch(SUPABASE_URL + '/rest/v1/profils_comptable', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ id: user.id, user_id: user.id }, donnees)) });
    }
    if (!resp.ok) {
      const detail = await resp.text().catch(function() { return ''; });
      console.warn('synchroniserProfilComptable:', resp.status, detail);
      showToast('⚠️ Profil comptable non enregistré (code ' + resp.status + ')', 'error');
    }
  } catch(e) { console.warn('synchroniserProfilComptable:', e); }
}

// S'assure qu'une entreprise a au moins un profil minimal (raison sociale)
// dès la première connexion, pour apparaître dans l'annuaire Tafir sans
// attendre que l'utilisateur remplisse son profil manuellement.
async function assurerProfilEntrepriseMinimal() {
  if (STATE.profil && STATE.profil.raison) return; // déjà rempli
  const user = sb.user;
  if (!user) return;
  const meta = user.user_metadata || {};
  const choisie = window._societeChoisie || {};
  const raisonPlaceholder = choisie.nom || (typeof meta.nom === 'string' && meta.nom) || (user.email || '').split('@')[0];
  const fiche = Object.assign({ raison: raisonPlaceholder }, choisie.ville ? { ville: choisie.ville } : {});
  // FIX annuaire : on n'utilise plus sb.upsert (échec silencieux observé :
  // 5 comptes confirmés sur 8 n'avaient aucun nom de profil). Requêtes directes,
  // avec vérification de la réponse du serveur.
  const h = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' };
  try {
    const rGet = await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise?id=eq.' + user.id + '&select=id,raison&limit=1', { headers: h });
    const rows = rGet.ok ? ((await rGet.json()) || []) : [];
    if (rows.length && rows[0].raison) {
      STATE.profil = STATE.profil || {};
      STATE.profil.raison = rows[0].raison;
      return;
    }
    const rEcr = rows.length
      ? await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise?id=eq.' + user.id, { method: 'PATCH', headers: h, body: JSON.stringify(fiche) })
      : await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ id: user.id }, fiche)) });
    if (rEcr.ok) {
      STATE.profil = STATE.profil || {};
      STATE.profil.raison = raisonPlaceholder;
      if (choisie.ville) STATE.profil.ville = choisie.ville;
    } else {
      const detail = await rEcr.text().catch(function() { return ''; });
      console.warn('assurerProfilEntrepriseMinimal:', rEcr.status, detail);
      showToast('⚠️ Profil annuaire non créé (code ' + rEcr.status + ')', 'error');
    }
  } catch(e) { console.warn('assurerProfilEntrepriseMinimal:', e); }
}

// Le comptable doit voir sa propre entité comme premier "client" de son
// portefeuille — crée une invitation auto-acceptée vers lui-même si absente.
async function assurerAutoClientComptable() {
  const user = sb.user;
  if (!user) return;
  try {
    const existe = await fetch(
      SUPABASE_URL + '/rest/v1/invitations_comptable?comptable_email=eq.' + encodeURIComponent(user.email.toLowerCase()) + '&entreprise_email=eq.' + encodeURIComponent(user.email.toLowerCase()) + '&limit=1',
      { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }
    ).then(function(r) { return r.json(); });
    if (existe && existe.length) return; // déjà créé

    await fetch(SUPABASE_URL + '/rest/v1/invitations_comptable', {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + sb.token,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({
        comptable_email: user.email,
        entreprise_email: user.email,
        entreprise_id: user.id,
        statut: 'acceptee',
        sens: 'auto_soi_meme'
      })
    });
    // Recharger pour que ce "client" apparaisse immédiatement
    await loadComptableApp();
  } catch(e) { console.warn('assurerAutoClientComptable:', e); }
}

// ============================================================
// LOAD COMPTABLE APP
// ============================================================



// Accepter invitation depuis modal (ancien système)
async function accepterInvitation() {
  closeAllModals();
  await doLogin();
}

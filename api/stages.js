// Tafir — api/stages.js : actions de la plateforme « Stages et emplois » (publier, gérer, contacter, modérer).
// Les adresses e-mail ne sortent jamais d'ici : elles servent uniquement à envoyer les messages (Resend).
// Le secret partagé avec la base est dérivé de RESEND_API_KEY ; seule son empreinte est enregistrée en base (bouton « Activer » de l'administration).
const crypto = require('crypto');
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://samojsvlfcrhdpspngsp.supabase.co';
// Clé publique « anon » : déjà visible dans le site, ce n'est pas un secret.
const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhbW9qc3ZsZmNyaGRwc3BuZ3NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyODEwNTgsImV4cCI6MjA5Nzg1NzA1OH0.ulmUmEysD4BYZDFAtWADteuw6UUKwFCkD9ebLxoZS9w';
const SITE = 'https://tafir.fr';
const EXPEDITEUR = 'Tafir Stages et emplois <stages@tafir.fr>', CONTACT = 'contact@tafir.fr';
const M = require('../js/metiers.js'), METIERS = M.FAMILLES, O = require('./_orthographe.js'), C = require('./_candidature.js');
const VILLES = ['Agadir', 'Al Hoceïma', 'Béni Mellal', 'Berrechid', 'Casablanca', 'El Jadida', 'Essaouira', 'Fès', 'Kénitra', 'Khouribga', 'Laâyoune', 'Larache', 'Marrakech', 'Meknès', 'Mohammedia', 'Nador', 'Oujda', 'Rabat', 'Safi', 'Salé', 'Settat', 'Tanger', 'Témara', 'Tétouan', 'Tout le Maroc', 'Télétravail'];
// « casablanca » ou « Fes » deviennent « Casablanca » et « Fès », pour des filtres propres.
function sansAccent(t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function ville(t) { const x = ligne(t, 50); return VILLES.find(function (v) { return sansAccent(v) === sansAccent(x); }) || x.charAt(0).toUpperCase() + x.slice(1); }
const LANGUES = ['Arabe', 'Français', 'Anglais', 'Espagnol'], MODES = ['Sur place', 'Hybride', 'À distance'], EXPERIENCES = ['Débutant accepté', '1 à 2 ans', '3 à 5 ans', 'Plus de 5 ans'];
function parmi(l, choix, max) { return Array.isArray(l) ? choix.filter(function (c) { return l.indexOf(c) >= 0; }).slice(0, max) : []; }
// Texte libre : première lettre en majuscule, puis corrections déjà validées dans l'administration.
function beau(t, max) { const x = ligne(t, max); return x.charAt(0).toUpperCase() + x.slice(1); }
function corrige(mots, genre, t) { const n = M.norme(t), m = (mots || []).find(function (x) { return x.g === genre && (x.e === n || M.norme(x.t) === n); }); return m || null; }
function competences(l, mots) {
  const r = [];
  (Array.isArray(l) ? l : []).slice(0, 20).forEach(function (t) { let x = beau(t, 40); if (x.length < 2) return; const c = corrige(mots, 'competence', x), k = M.COMPETENCES.find(function (y) { return M.norme(y) === M.norme(x); }); x = c ? c.t : k || x; if (!r.some(function (y) { return M.norme(y) === M.norme(x); })) r.push(x); });
  return r.slice(0, 8);
}
function details(b, sens, type, mots) {
  const x = b.details && typeof b.details === 'object' ? b.details : {}, d = {};
  const poser = function (k, v) { if (v && (!Array.isArray(v) || v.length)) d[k] = v; };
  poser('competences', competences(x.competences, mots)); poser('langues', parmi(x.langues, LANGUES, 4));
  poser('mode', MODES.indexOf(x.mode) >= 0 ? x.mode : ''); poser('remuneration', ligne(x.remuneration, 50));
  if (type === 'stage') poser('nature', M.NATURES.indexOf(x.nature) >= 0 ? x.nature : ''); else poser('contrat', M.CONTRATS.indexOf(x.contrat) >= 0 ? x.contrat : '');
  if (type === 'emploi') poser('experience', EXPERIENCES.indexOf(x.experience) >= 0 ? x.experience : '');
  if (sens === 'demande') { poser('mobile', x.mobile === 'oui' ? 'oui' : ''); poser('ouvert', x.ouvert === 'oui' ? 'oui' : ''); }
  if (sens === 'offre') { poser('profil', O.corriger(bloc(x.profil, 900)).slice(0, 900)); poser('apropos', O.corriger(bloc(x.apropos, 500)).slice(0, 500)); const n = parseInt(x.places, 10); if (n >= 2 && n <= 50) d.places = n; }
  else poser('formation', O.corriger(ligne(x.formation, 90)).slice(0, 90));
  return d;
}

function secret() { return crypto.createHmac('sha256', process.env.RESEND_API_KEY).update('tafir-stages-v1').digest('hex'); }
function empreinte(s) { return crypto.createHash('sha256').update(s).digest('hex'); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ligne(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
function bloc(s, max) { return String(s == null ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f<>]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max); }
// Une date réelle, pas plus vieille qu'un mois ni à plus de deux ans.
function dateOk(d) { if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false; const t = new Date(d + 'T00:00:00Z'); return !isNaN(t) && t.toISOString().slice(0, 10) === d && t > Date.now() - 31 * 864e5 && t < Date.now() + 731 * 864e5; }
function emailOk(e) { return typeof e === 'string' && e.length <= 160 && /^[^\s@<>",;]+@[^\s@<>",;]+\.[A-Za-z]{2,}$/.test(e); }
// Une annonce publique ne doit contenir ni adresse, ni téléphone, ni lien : on passe par le bouton « Contacter ».
function coordonnees(t) { return /[^\s@]+@[^\s@]+\.[a-z]{2,}|https?:\/\/|www\.|wa\.me|(?:\+|00)?\d(?:[\s.\-]?\d){8,}/i.test(t); }

async function rpc(nom, args, jeton) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + nom, { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + (jeton || SUPABASE_ANON), 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  const d = await r.json().catch(function () { return null; });
  if (!r.ok) { const e = new Error((d && d.message) || 'base'); e.statut = r.status; throw e; }
  return d;
}
async function envoyer(a, sujet, lignes, bouton, reponse, pieces) {
  lignes = lignes.filter(Boolean);
  const texte = lignes.join('\n\n') + (bouton ? '\n\n' + bouton[0] + ' : ' + bouton[1] : '') + '\n\nTafir, stages et emplois en comptabilité, finance et métiers de l\'entreprise';
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#14241F;max-width:560px">' +
    lignes.map(function (l) { return '<p style="margin:0 0 14px;white-space:pre-line">' + esc(l) + '</p>'; }).join('') +
    (bouton ? '<p style="margin:18px 0"><a href="' + esc(bouton[1]) + '" style="background:#1B5E4B;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;display:inline-block;font-weight:bold">' + esc(bouton[0]) + '</a></p>' : '') +
    '<p style="margin:22px 0 0;font-size:12px;color:#5B6B64">Tafir, stages et emplois en comptabilité, finance et métiers de l\'entreprise. Si ce message ne vous concerne pas, ignorez-le.</p></div>';
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: EXPEDITEUR, to: [a], reply_to: reponse || CONTACT, subject: ligne(sujet, 150), text: texte, html: html, attachments: pieces }) });
  return r.ok;
}
function lienGerer(j) { return SITE + '/carriere/gerer.html#' + j; }
function lienAlertes(j) { return SITE + '/carriere/alertes.html#' + j; }
function inscription(sens, b, source) { return { sens: sens, email: String(b.email || '').trim(), nom: ligne(b.nom, 80), tel: ligne(b.tel, 30), ville: b.ville ? ville(b.ville) : '', metier: b.metier ? M.famille(b.metier) : '', infos: b.infos === true, source: source }; }
// Mots encore inconnus : ils attendent une correction dans l'administration.
function nouveaux(a, mots) { const d = a.details || {}, r = []; if (d.poste && !M.connu(d.poste) && !corrige(mots, 'metier', d.poste)) r.push({ genre: 'metier', texte: d.poste, famille: a.metier }); (d.competences || []).forEach(function (c) { if (M.COMPETENCES.indexOf(c) < 0 && !corrige(mots, 'competence', c)) r.push({ genre: 'competence', texte: c }); }); return r; }
// Personnes inscrites aux alertes (base de contacts).
async function prevenirAbonnes(id, a) {
  try {
    const l = (await rpc('stage_abonnes', { p_secret: secret(), p_id: id })) || [];
    for (const p of l) await envoyer(p.email, (a.sens === 'offre' ? 'Nouvelle offre : ' : 'Nouveau profil : ') + a.titre, ['Bonjour,', a.sens === 'offre' ? 'Une offre vient de paraître dans votre recherche.' : 'Un candidat vient de publier sa recherche.', a.titre + '\n' + [a.nom, a.ville, a.metier].filter(Boolean).join(', '), 'Vous recevez ce message car vous avez demandé ces alertes. Pour les arrêter : ' + lienAlertes(p.jeton)], ['Voir l\'annonce', SITE + '/carriere/a/' + a.slug]);
  } catch (e) { console.error('stages abonnes', e.message); }
}
async function alerter(id) {
  try {
    const l = (await rpc('stage_alertes', { p_secret: secret(), p_id: id })) || [];
    for (const p of l) await envoyer(p.email, 'Une nouvelle annonce correspond à la vôtre', ['Bonjour,', 'Une annonce qui correspond à « ' + p.titre + ' » vient d\'être publiée.', 'Vous pouvez la voir et prendre contact depuis votre espace. Si vous avez déjà trouvé, fermez votre annonce au même endroit : vous ne recevrez plus d\'alerte.'], ['Voir les annonces qui correspondent', lienGerer(p.jeton)]);
  } catch (e) { console.error('stages alertes', e.message); }
}

// ── Bilan d'une annonce : vues, candidatures ou messages ──
function pl(n, un, des) { return n + ' ' + (n > 1 ? des : un); }
function chiffres(a) {
  const v = a.vues || {}, of = a.sens === 'offre';
  return [v.total ? '• ' + pl(v.total, 'personne a vu ', 'personnes ont vu ') + (of ? 'l\'offre' : 'votre profil') + ', dont ' + (v.semaine || 0) + ' ces 7 derniers jours' : '',
    of ? '• ' + pl(a.contacts, 'candidature reçue', 'candidatures reçues') + (a.semaine ? ', dont ' + a.semaine + ' ces 7 derniers jours' : '') : '• ' + pl(a.contacts, 'message reçu', 'messages reçus'),
    of && a.attente ? '• ' + pl(a.attente, 'candidature attend', 'candidatures attendent') + ' votre réponse' : ''].filter(Boolean).join('\n');
}
function bilanRecruteur(a) {
  return { sujet: 'Votre offre « ' + a.titre + ' » a reçu ' + pl(a.contacts, 'candidature', 'candidatures'), lignes: ['Bonjour,', 'Votre offre « ' + a.titre + ' » à ' + a.ville + ' a reçu ' + pl(a.contacts, 'candidature', 'candidatures') + ' pour le moment' + (a.avec ? ', dont ' + a.avec + ' avec un CV' : '') + '.', chiffres(a),
    'Dans votre espace, les candidatures sont classées selon leur correspondance avec l\'offre. Ouvrez un CV, puis choisissez : retenir, mettre en attente ou refuser. Tafir peut prévenir le candidat pour vous.', 'Vous avez déjà trouvé, ou répondu par e-mail ? Fermez l\'offre dans votre espace, ou répondez simplement à ce message.'], bouton: ['Voir les candidatures', SITE + '/carriere/compte.html'] };
}
// Chaque lundi (vercel.json, « crons »). La base réserve les envois : relancer cette adresse n'envoie rien de plus dans la semaine.
async function bilans() {
  const l = await rpc('stage_bilans', { p_secret: secret(), p_max: 20 }); let n = 0;
  for (const p of l) {
    const a = p.annonces[0], of = p.annonces.some(function (x) { return x.sens === 'offre'; }), att = p.annonces.reduce(function (s, x) { return s + (x.sens === 'offre' ? x.attente : 0); }, 0);
    const lignes = ['Bonjour,', p.annonces.length > 1 ? 'Voici le bilan de vos annonces sur Tafir.' : 'Voici le bilan de votre ' + (of ? 'offre' : 'profil') + ' sur Tafir.'].concat(p.annonces.slice(0, 5).map(function (x) { return x.titre + ', ' + x.ville + '\n' + chiffres(x); }));
    lignes.push(of ? (att ? 'Une réponse, même courte, compte beaucoup pour les candidats. Vous pouvez les prévenir en un clic depuis votre espace.' : 'Vous avez trouvé ? Fermez votre offre au même endroit.') : p.annonces.some(function (x) { return x.sens === 'demande' && !x.cv; }) ? 'Votre profil n\'a pas encore de CV. Joignez-le depuis votre espace : les recruteurs vous connaîtront mieux.' : 'Vous avez trouvé ? Fermez votre profil depuis votre espace.');
    lignes.push('Vous recevez ce bilan une fois par semaine au plus, tant que votre annonce est en ligne. Pour l\'arrêter : ' + SITE + '/carriere/gerer.html?bilan=stop#' + a.jeton);
    if (await envoyer(p.email, of ? att ? pl(att, 'candidature attend', 'candidatures attendent') + ' votre réponse sur Tafir' : 'Le bilan de votre offre sur Tafir' : 'Le bilan de votre profil sur Tafir', lignes, ['Ouvrir mon espace', SITE + '/carriere/compte.html']).catch(function () { return false; })) n++;
    await new Promise(function (r) { setTimeout(r, 550); });
  }
  return n;
}

// Adresses jetables : refusées, pour que chaque compte soit celui d'une vraie personne.
const JETABLE = /@(?:[^@]*\.)?(?:yopmail|mailinator|guerrillamail|sharklasers|grr\.la|10minutemail|tempmail|temp-mail|throwawaymail|trashmail|getnada|maildrop|dispostable|mohmal|emailondeck|fakeinbox|tempr\.email|mintemail|moakt|mail\.tm|1secmail|minuteinbox|burnermail|spamgourmet)(?:\.|$)/i;
const CONNEXION = 'Connectez-vous à votre compte Tafir pour continuer.';
// Personne connectée à son compte Tafir, avec une adresse vérifiée. Sinon null.
async function titulaire(jeton) {
  if (!jeton || jeton === SUPABASE_ANON) return null;
  const r = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + jeton } });
  const u = r.ok ? await r.json().catch(function () { return null; }) : null;
  return u && u.id && emailOk(u.email) && !JETABLE.test(u.email) && (u.email_confirmed_at || u.confirmed_at) ? { email: u.email.toLowerCase() } : null;
}

// Une adresse = un seul type de compte. Rend null si l'action est permise, sinon la réponse à renvoyer. Le premier usage fixe le type.
async function reserve(t, voulu) {
  const r = await rpc('stage_type', { p_secret: secret(), p_email: t.email, p_choix: null }).catch(function (e) { if (e.statut === 404) return null; throw e; });
  if (!r || r.libre) return null;
  if (!r.type) { await rpc('stage_type', { p_secret: secret(), p_email: t.email, p_choix: voulu === 'candidat' ? 'candidat' : 'entreprise' }); return null; }
  if ((r.type === 'candidat') === (voulu === 'candidat')) return null;
  return [403, voulu === 'candidat' ? 'Cette adresse est celle d\'un compte ' + (r.type === 'comptable' ? 'comptable' : 'entreprise') + '. Pour chercher un poste, créez un compte candidat avec une autre adresse e-mail.' : 'Cette adresse est celle d\'un compte candidat. Pour recruter, créez un compte avec une autre adresse e-mail.'];
}

// Mêmes contrôles pour publier et pour compléter. Rend { p } ou [code, message].
async function controler(b) {
    const sens = b.sens === 'offre' ? 'offre' : b.sens === 'demande' ? 'demande' : null, type = b.type === 'emploi' ? 'emploi' : b.type === 'stage' ? 'stage' : null;
    const p = { sens: sens, type: type, titre: O.corriger(ligne(b.titre, 90)).slice(0, 90), nom: O.nom(ligne(b.nom, 80), sens), ville: ville(b.ville), metier: null, niveau: M.NIVEAUX.indexOf(Number(b.niveau)) >= 0 ? Number(b.niveau) : 0, duree: ligne(b.duree, 60), debut: dateOk(b.debut) ? b.debut : '', description: O.corriger(bloc(b.description, 1500)).slice(0, 1500), email: String(b.email || '').trim() };
    const mots = await rpc('stage_mots_publics').catch(function () { return []; });
    p.details = details(b, sens, type, mots);
    const ecrit = beau(b.metier, 60), cm = corrige(mots, 'metier', ecrit), km = M.connu(ecrit);
    if (ecrit.length >= 2) { p.metier = cm && METIERS.indexOf(cm.f) >= 0 ? cm.f : M.famille(ecrit); p.details.poste = cm ? cm.t : km ? km.t : ecrit; }
    if (type === 'emploi' && p.details.contrat) p.duree = p.details.contrat + (M.TEMPORAIRES.indexOf(p.details.contrat) >= 0 && ligne(b.duree, 25) ? ', ' + ligne(b.duree, 25) : '');
    if (!p.duree) return [400, type === 'stage' ? 'Choisissez la durée du stage.' : 'Choisissez le type de contrat.'];
    if (!sens || !type || !p.metier || p.titre.length < 5 || p.nom.length < 2 || p.ville.length < 2) return [400, 'Complétez tous les champs demandés.'];
    if (p.description.length < 30) return [400, 'Décrivez votre annonce en une ou deux phrases (30 caractères minimum).'];
    if (!emailOk(p.email)) return [400, 'Vérifiez votre adresse e-mail.'];
    if (b.accord !== true) return [400, 'Cochez la case d\'accord pour publier.'];
    if ([p.titre, p.nom, p.duree, p.description, p.details.remuneration, p.details.profil, p.details.apropos, p.details.formation, p.details.poste].concat(p.details.competences || []).some(function (t) { return t && coordonnees(t); })) return [400, 'Retirez les adresses e-mail, numéros de téléphone et liens : on vous contactera par le bouton de l\'annonce.'];
    if (O.suspecte([p.titre, p.description, p.details.profil, p.details.apropos].join('\n'))) return [400, 'Cette annonce parle d\'argent demandé au candidat ou d\'un gain facile. Ces annonces sont interdites sur Tafir. Retirez ce passage pour publier.'];
    return { p: p };
}

// Un vrai PDF, de 1,5 Mo au plus. Renvoie un texte si le fichier est refusé.
function pdfJoint(cv) {
  const c = cv && typeof cv.contenu === 'string' ? cv.contenu : '';
  if (c.length > 2.1e6) return 'Ce CV est trop lourd (1,5 Mo au plus).';
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(c) || Buffer.from(c.slice(0, 16), 'base64').toString('latin1').slice(0, 5) !== '%PDF-') return 'Le CV doit être un fichier PDF.';
  return { nom: (ligne(cv.nom, 80).replace(/\.pdf$/i, '').replace(/[^A-Za-z0-9 _-]/g, '') || 'CV') + '.pdf', contenu: c };
}

const ACTIONS = {
  // Type du compte connecté : candidat, entreprise ou comptable. Avec « choix », la personne le choisit.
  async type(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const r = await rpc('stage_type', { p_secret: secret(), p_email: t.email, p_choix: ['candidat', 'entreprise', 'comptable'].indexOf(b.choix) >= 0 ? b.choix : null }).catch(function (e) { if (e.statut === 404) return { type: null, libre: true, ancien: true }; throw e; });
    return [200, r];
  },
  // CV joint au profil public, par le candidat lui-même.
  async profil_cv(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const choix = ['mettre', 'retirer'].indexOf(b.choix) >= 0 ? b.choix : 'voir'; let f = null;
    if (choix === 'mettre') { if (b.accord !== true) return [400, 'Cochez la case d\'accord pour montrer votre CV.']; f = pdfJoint(b.cv); if (typeof f === 'string') return [400, f]; }
    const r = await rpc('stage_profil_cv', { p_secret: secret(), p_jeton: String(b.jeton || ''), p_email: t.email, p_action: choix, p_nom: f && f.nom, p_contenu: f && f.contenu }).catch(function (e) { if (e.statut === 404) return 'ancien'; throw e; });
    if (r === 'ancien') return choix === 'voir' ? [200, { indisponible: true }] : [503, 'Cette fonction sera disponible dans quelques minutes.'];
    return r ? [200, r] : [403, 'Ce profil a été publié avec un autre compte.'];
  },
  async profil_cv_lire(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION]; const no = await reserve(t, 'pro'); if (no) return no;
    const r = await rpc('stage_profil_cv_lire', { p_secret: secret(), p_slug: String(b.slug || '').slice(0, 120), p_email: t.email, p_lecteur: empreinte(secret() + '|cv|' + t.email).slice(0, 32) }).catch(function (e) { if (e.statut === 404) return null; throw e; });
    return r ? [200, r] : [404, 'Ce CV n\'est plus disponible.'];
  },
  async compte(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, 'Connexion requise.'];
    return [200, await rpc('stage_compte', { p_secret: secret(), p_email: t.email })];
  },
  async mes_candidatures(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, 'Connexion requise.'];
    const l = await rpc('stage_mes_candidatures', { p_secret: secret(), p_email: t.email }).catch(function (e) { if (e.statut === 404) return []; throw e; });
    return [200, { candidatures: l.map(function (x) { return Object.assign(x, { chez: O.nom(x.chez, 'offre'), titre: O.corriger(x.titre) }); }) }];
  },
  // Une personne a regardé une annonce. Les empreintes changent d'une annonce à l'autre : elles ne permettent pas de suivre quelqu'un.
  async vue(b, ip, jeton, agent) {
    if (!agent || /bot|crawl|spider|preview|headless|facebookexternalhit|whatsapp\//i.test(agent)) return [200, { ok: true }];
    const slug = String(b.slug || '').slice(0, 120), t = await titulaire(jeton).catch(function () { return null; }), cle = function (x) { return empreinte(secret() + '|vue|' + slug + '|' + x).slice(0, 32); };
    await rpc('stage_vue', { p_secret: secret(), p_slug: slug, p_visiteur: cle(ip + agent), p_reseau: cle(ip), p_compte: t ? cle(t.email) : '', p_email: t ? t.email : '' }).catch(function (e) { if (e.statut !== 404) console.error('stages vue', e.message); });
    return [200, { ok: true }];
  },
  // Publicité : combien de personnes l'ont vue, touchée, et ont contacté l'annonceur. Sans nom, une fois par personne.
  async pub(b, ip, jeton, agent) {
    if (!agent || /bot|crawl|spider|preview|headless|facebookexternalhit|whatsapp\//i.test(agent)) return [200, { ok: true }];
    const id = String(b.pub || ''), g = String(b.geste || ''); if (!/^[a-z0-9-]{3,60}$/.test(id) || ['vue', 'clic', 'whatsapp', 'appel'].indexOf(g) < 0) return [400, 'Demande incorrecte.'];
    const t = await titulaire(jeton).catch(function () { return null; }), cle = function (x) { return empreinte(secret() + '|pub|' + id + '|' + x).slice(0, 32); };
    await rpc('stage_pub', { p_secret: secret(), p_pub: id, p_geste: g, p_visiteur: cle(ip + agent), p_reseau: cle(ip), p_lieu: ligne(b.lieu, 60), p_email: t ? t.email : '' }).catch(function (e) { if (e.statut !== 404) console.error('stages pub', e.message); });
    return [200, { ok: true }];
  },
  // Facture gratuite sans compte : le contact laissé avant le PDF. Sans le SQL 103, la page ne demande rien.
  async facture_etat() { const ok = await rpc('outil_contact_etat', { p_secret: secret() }).catch(function () { return false; }); return [200, { actif: ok === true }]; },
  async facture_contact(b, ip, jeton, agent) {
    if (!agent || /bot|crawl|spider|preview|headless/i.test(agent)) return [200, { ok: true }];
    const t = ligne(b.contact, 120), n = t.replace(/[\s.\-()]/g, ''), mail = emailOk(t); if (!mail && !/^\+?\d{9,14}$/.test(n)) return [400, 'Écrivez un e-mail ou un numéro WhatsApp complet.'];
    const ok = await rpc('outil_contact', { p_secret: secret(), p_genre: mail ? 'email' : 'telephone', p_contact: mail ? t.toLowerCase() : n, p_accord: b.accord === true, p_reseau: empreinte(secret() + '|outil|' + ip).slice(0, 32) });
    return [200, { ok: ok === true }];
  },
  // CV enregistrés dans le compte, seulement à la demande de la personne.
  // Badge « Entreprise vérifiée » : la personne donne l'ICE, l'administrateur contrôle.
  async entreprise(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    let p = null;
    if (b.nom !== undefined) {
      const no = await reserve(t, 'pro'); if (no) return no;
      p = { nom: ligne(b.nom, 80), ice: String(b.ice || '').replace(/\D/g, ''), site: ligne(b.site, 120) };
      if (p.nom.length < 2) return [400, 'Indiquez le nom de votre structure.']; if (p.ice.length !== 15) return [400, 'L\'ICE contient 15 chiffres.'];
    }
    const r = await rpc('stage_entreprise', { p_secret: secret(), p_email: t.email, p: p });
    // Aucun e-mail à l'administrateur : la demande l'attend dans l'administration.
    return [200, { entreprise: r }];
  },
  async verifier(b, ip, jeton) {
    if (!jeton) return [401, 'Connexion requise.'];
    const a = b.choix === 'verifiee' || b.choix === 'refusee' ? b.choix : null; if (!a) return [400, 'Demande incorrecte.'];
    const r = await rpc('stage_admin_entreprise', { p_email: String(b.email || ''), p_action: a }, jeton); if (!r) return [404, 'Entreprise introuvable.'];
    if (a === 'verifiee') await envoyer(r.email, 'Votre entreprise est vérifiée', ['Bonjour,', 'Le badge « Entreprise vérifiée » apparaît maintenant sur les offres que vous publiez au nom de ' + r.nom + '.'], ['Publier une offre', SITE + '/recruter']).catch(function () {});
    return [200, { ok: true }];
  },
  async cv_liste(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    return [200, { cv: await rpc('stage_cv_liste', { p_secret: secret(), p_email: t.email }) }];
  },
  async cv_garder(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const c = b.cv; if (!c || typeof c !== 'object' || Array.isArray(c) || !/^[a-z0-9]{4,30}$/.test(String(c.id || ''))) return [400, 'CV illisible.'];
    await rpc('stage_cv_garder', { p_secret: secret(), p_email: t.email, p_id: c.id, p_nom: ligne(c.titre || c.poste || c.metier, 80), p_maj: Math.min(Date.now() + 6e4, Math.max(0, Math.round(Number(c.maj)) || 0)), p_donnees: c });
    return [200, { ok: true }];
  },
  async cv_effacer(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    await rpc('stage_cv_effacer', { p_secret: secret(), p_email: t.email, p_id: String(b.id || '').slice(0, 30) });
    return [200, { ok: true }];
  },
  async compte_effacer(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, 'Connexion requise.'];
    await rpc('stage_compte_effacer', { p_secret: secret(), p_email: t.email });
    return [200, { ok: true }];
  },
  // Compléter une annonce déjà publiée : quelques réponses à la fois, sans changer son lien.
  async completer(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const c = await rpc('stage_compte', { p_secret: secret(), p_email: t.email }), a = ((c || {}).annonces || []).find(function (x) { return x.jeton === b.jeton; }); if (!a) return [403, 'Cette annonce a été publiée avec un autre compte.'];
    const n = b.champs && typeof b.champs === 'object' ? b.champs : {}, dx = Object.assign({}, a.details, n.details && typeof n.details === 'object' ? n.details : {});
    const v = await controler({ sens: a.sens, type: a.type, titre: a.titre, nom: n.nom || a.nom, ville: a.ville, metier: (a.details || {}).poste || a.metier, niveau: n.niveau != null ? n.niveau : a.niveau, duree: n.duree || a.duree, debut: n.debut || a.debut || '', description: n.description || a.description, details: dx, email: t.email, accord: true });
    if (Array.isArray(v)) return v;
    const r = await rpc('stage_completer', { p_secret: secret(), p_jeton: a.jeton, p_email: t.email, p: v.p }).catch(function (e) { if (e.statut === 404) return 'ancien'; throw e; });
    if (r === 'ancien') return [503, 'Cette fonction sera disponible dans quelques minutes.']; if (!r) return [404, 'Annonce introuvable.'];
    if (b.fin === true && r.statut === 'publiee') await alerter(r.id); // les annonces devenues proches sont prévenues, une fois par jour au plus
    delete r.id; return [200, { annonce: r }];
  },
  async publier(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION]; b.email = t.email;
    const v = await controler(b); if (Array.isArray(v)) return v; const p = v.p, sens = p.sens, no = await reserve(t, sens === 'offre' ? 'pro' : 'candidat'); if (no) return no;
    // Avec un compte, l'adresse est déjà vérifiée : pas d'e-mail de confirmation.
    const c = await rpc('stage_creer_compte', { p_secret: secret(), p_ip: ip, p: p }).catch(function (e) { if (e.statut === 404) return null; throw e; });
    if (c) {
      if (b.infos === true) await rpc('stage_inscrire', { p_secret: secret(), p_ip: ip, p: inscription(sens === 'offre' ? 'entreprise' : 'candidat', b, 'annonce') }).catch(function (e) { console.error('stages base', e.message); });
      const o = await ACTIONS.ouvrir({ jeton: c.jeton, email: t.email });
      return o[0] === 200 ? [200, { ok: true, compte: true, jeton: c.jeton, statut: o[1].annonce && o[1].annonce.statut }] : o;
    }
    const r = await rpc('stage_creer', { p_secret: secret(), p_ip: ip, p: p });
    const ok = await envoyer(r.email, 'Confirmez votre annonce', ['Bonjour,', 'Vous avez préparé cette annonce sur Tafir : « ' + r.titre + ' ».', 'Cliquez sur le bouton pour la confirmer. Gardez cet e-mail : le même lien permet de voir les annonces qui correspondent, de prolonger ou de supprimer la vôtre.', 'Si vous n\'êtes pas à l\'origine de cette annonce, ne faites rien. Elle ne sera pas publiée.'], ['Confirmer mon annonce', lienGerer(r.jeton)]);
    if (b.infos === true) await rpc('stage_inscrire', { p_secret: secret(), p_ip: ip, p: inscription(sens === 'offre' ? 'entreprise' : 'candidat', b, 'annonce') }).catch(function (e) { console.error('stages base', e.message); });
    return ok ? [200, { ok: true }] : [502, 'L\'e-mail de confirmation n\'a pas pu être envoyé. Réessayez dans un instant.'];
  },
  async ouvrir(b, ip) {
    if (ip) delete b.email; // l'adresse vient seulement de la publication, jamais du navigateur
    const r = await rpc('stage_ouvrir', { p_secret: secret(), p_jeton: String(b.jeton || '') });
    if (!r) return [404, 'Ce lien n\'est plus valable.'];
    if (r.neuf) { const l = nouveaux(r.annonce, await rpc('stage_mots_publics').catch(function () { return []; })); if (l.length) await rpc('stage_mots_noter', { p_secret: secret(), p: l }).catch(function () {}); }
    if (r.neuf && r.annonce.statut === 'publiee' && b.email) { const of = r.annonce.sens === 'offre'; await envoyer(b.email, of ? 'Votre offre est en ligne' : 'Votre profil est en ligne', ['Bonjour,', '« ' + r.annonce.titre + ' » est en ligne pour 45 jours.', of ? 'À chaque candidature, vous recevez un e-mail avec le message et le CV. Vous retrouvez tout au même endroit, classé selon la correspondance avec votre offre.' : 'Vous recevez un e-mail quand un recruteur vous écrit, ou quand une offre correspond. Pensez à joindre votre CV : ouvrez votre profil, puis « Mon CV ».', r.matchs.length ? r.matchs.length + (of ? ' profil' : ' offre') + (r.matchs.length > 1 ? 's correspondent' : ' correspond') + ' déjà.' : '', 'Il manque des précisions ? Répondez à quelques questions dans l\'onglet « Compléter » : les rapprochements seront plus justes.'], [of ? 'Ouvrir mon offre' : 'Ouvrir mon profil', lienGerer(b.jeton)]).catch(function () {}); }
    // Une offre est en ligne tout de suite : les contrôles sont faits à la publication, sans relecture.
    if (r.neuf && r.annonce.sens === 'offre' && r.annonce.statut === 'publiee') { await alerter(r.annonce.id); await prevenirAbonnes(r.annonce.id, r.annonce); }
    if (r.neuf) await rpc('stage_base_annonce', { p_secret: secret(), p_jeton: String(b.jeton) }).catch(function () {});
    if (r.neuf && r.annonce.sens === 'demande') { await alerter(r.annonce.id); await prevenirAbonnes(r.annonce.id, r.annonce); }
    delete r.annonce.id;
    r.vues = await rpc('stage_vues_de', { p_secret: secret(), p_jeton: String(b.jeton) }).catch(function () { return null; });
    return [200, r];
  },
  async inscrire(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION]; b.email = t.email;
    const sens = b.sens === 'entreprise' ? 'entreprise' : b.sens === 'candidat' ? 'candidat' : null, p = inscription(sens, b, 'compte');
    if (!sens || p.nom.length < 2) return [400, sens === 'entreprise' ? 'Indiquez le nom de votre structure.' : 'Indiquez votre prénom.'];
    if (!emailOk(p.email)) return [400, 'Vérifiez votre adresse e-mail.'];
    if (b.accord !== true) return [400, 'Cochez la première case pour recevoir les alertes.'];
    const no = await reserve(t, sens === 'candidat' ? 'candidat' : 'pro'); if (no) return no;
    const r = await rpc('stage_inscrire', { p_secret: secret(), p_ip: ip, p: p });
    await rpc('stage_inscription', { p_secret: secret(), p_jeton: r.jeton, p_choix: 'voir' });
    return [200, { ok: true, actif: true }];
  },
  async inscription(b) {
    const c = ['voir', 'infos_oui', 'infos_non', 'effacer'].indexOf(b.choix) >= 0 ? b.choix : 'voir';
    const r = await rpc('stage_inscription', { p_secret: secret(), p_jeton: String(b.jeton || ''), p_choix: c });
    return r ? [200, r] : [404, 'Ce lien n\'est plus valable.'];
  },
  async modifier(b) {
    const a = ['fermer', 'prolonger', 'supprimer'].indexOf(b.choix) >= 0 ? b.choix : null;
    if (!a) return [400, 'Demande incorrecte.'];
    const r = await rpc('stage_modifier', { p_secret: secret(), p_jeton: String(b.jeton || ''), p_action: a });
    return r ? [200, { statut: r }] : [404, 'Ce lien n\'est plus valable.'];
  },
  async contacter(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const nom = ligne(b.nom, 80), email = t.email, message = bloc(b.message, 1200);
    if (nom.length < 2 || message.length < 20) return [400, 'Écrivez votre nom et un message d\'au moins 20 caractères.'];
    if (b.accord !== true) return [400, 'Cochez la case d\'accord pour envoyer.'];
    // CV joint : un vrai PDF, de 1,5 Mo au plus. Il part avec l'e-mail et n'est pas gardé.
    let pieces;
    if (b.cv) {
      const c = typeof b.cv.contenu === 'string' ? b.cv.contenu : '';
      if (c.length > 2.1e6) return [400, 'Ce CV est trop lourd (1,5 Mo au plus).'];
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(c) || Buffer.from(c.slice(0, 16), 'base64').toString('latin1').slice(0, 5) !== '%PDF-') return [400, 'Le CV doit être un fichier PDF.'];
      pieces = [{ filename: (ligne(b.cv.nom, 80).replace(/\.pdf$/i, '').replace(/[^A-Za-z0-9 _-]/g, '') || 'CV') + '.pdf', content: c }];
    }
    const slug = String(b.slug || '').slice(0, 120), a = O.annonce(await rpc('stages_detail', { p_slug: slug }).catch(function () { return null; })), offre = a && a.sens === 'offre';
    if (a) { const no = await reserve(t, offre ? 'candidat' : 'pro'); if (no) return no; }
    const x = offre ? C.comparer(a, bloc((b.cv && b.cv.texte) || '', 15000)) : { score: null, bilan: {} };
    let r = null;
    if (offre) r = await rpc('stage_candidater', { p_secret: secret(), p_ip: ip, p_slug: slug, p_nom: nom, p_email: email, p_message: message, p_cv_nom: pieces ? pieces[0].filename : null, p_cv: pieces ? pieces[0].content : null, p_bilan: x.bilan, p_score: x.score }).catch(function (e) { if (e.statut === 404) return 'ancien'; throw e; });
    const classe = offre && r !== 'ancien';
    if (!classe) r = await rpc('stage_contacter', { p_secret: secret(), p_ip: ip, p_slug: slug, p_nom: nom, p_email: email, p_message: message + (pieces ? '\n\n(CV joint à l\'e-mail : ' + pieces[0].filename + ')' : '') });
    if (!r) return [404, 'Cette annonce n\'est plus en ligne.'];
    // Accord donné dans le formulaire : seulement pour cette candidature.
    if (classe && pieces && b.equipe === true) await rpc('stage_cv_partager', { p_secret: secret(), p_email: email, p_oui: true, p_slug: slug }).catch(function (e) { if (e.statut !== 404) console.error('stages accord', e.message); });
    const ok = offre
      ? await envoyer(r.email, 'Candidature de ' + nom + ' : ' + r.titre + (x.score == null ? '' : ' (' + C.degre(x.score).toLowerCase() + ')'), ['Bonjour,', nom + ' postule à votre offre « ' + r.titre + ' ».', x.score == null ? '' : 'Comparaison avec votre offre : ' + C.degre(x.score).toLowerCase() + '\n' + x.bilan.points.map(function (p) { return (p[0] === true ? '✓ ' : p[0] === false ? '✗ ' : '? ') + p[1]; }).join('\n'), 'Son message :\n' + message, pieces ? 'Son CV est joint à cet e-mail.' : 'Aucun CV n\'est joint.', 'Pour lui écrire, répondez à cet e-mail : votre réponse ira à ' + email + '.'], [classe ? 'Traiter les candidatures' : 'Gérer mon annonce', lienGerer(r.jeton)], email, pieces)
      : await envoyer(r.email, 'Réponse à votre annonce « ' + r.titre + ' »', ['Bonjour,', nom + ' répond à votre annonce « ' + r.titre + ' » :', message, 'Répondez directement à cet e-mail : votre réponse ira à ' + email + '.', 'Prudence : ne versez jamais d\'argent pour un stage ou un emploi.'], ['Gérer mon annonce', lienGerer(r.jeton)], email);
    if (!ok && !classe) return [502, 'Le message n\'a pas pu être envoyé. Réessayez dans un instant.'];
    if (!ok) console.error('stages candidature : e-mail non parti'); // la candidature est gardée dans le compte du recruteur
    return [200, { ok: true }];
  },
  // Candidatures d'une offre : seulement pour le compte qui l'a publiée.
  async candidatures(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const l = await rpc('stage_candidatures', { p_secret: secret(), p_jeton: String(b.jeton || ''), p_email: t.email }).catch(function (e) { if (e.statut === 404) return 'ancien'; throw e; });
    if (l === 'ancien') return [200, { indisponible: true }]; if (!l) return [403, 'Cette offre a été publiée avec un autre compte. Connectez-vous avec le bon e-mail pour voir les candidatures.'];
    l.forEach(function (c) { c.degre = c.cv || c.score != null ? C.degre(c.score) : 'Sans CV'; });
    return [200, { candidatures: l }];
  },
  async candidature_cv(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const r = /^[0-9a-f-]{36}$/.test(String(b.id)) ? await rpc('stage_candidature_cv', { p_secret: secret(), p_jeton: String(b.jeton || ''), p_email: t.email, p_id: b.id }) : null;
    return r ? [200, r] : [404, 'Ce CV n\'est plus disponible. Il est effacé 90 jours après son envoi.'];
  },
  async candidature_etat(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    const r = /^[0-9a-f-]{36}$/.test(String(b.id)) ? await rpc('stage_candidature_etat', { p_secret: secret(), p_jeton: String(b.jeton || ''), p_email: t.email, p_id: b.id, p_statut: String(b.statut || ''), p_prevenir: b.prevenir === true }) : null;
    if (!r) return [404, 'Candidature introuvable.'];
    if (r.envoyer) await envoyer(r.email, (r.statut === 'retenu' ? 'Bonne nouvelle pour votre candidature : ' : 'Votre candidature : ') + r.titre, ['Bonjour ' + r.nom + ',', r.statut === 'retenu' ? 'Votre candidature « ' + r.titre + ' » a retenu l\'attention de ' + O.nom(r.chez, 'offre') + '. Le recruteur vous écrira pour la suite.' : O.nom(r.chez, 'offre') + ' a étudié votre candidature « ' + r.titre + ' » et ne la retient pas pour ce poste. Merci de l\'intérêt que vous lui avez porté.', r.statut === 'retenu' ? 'Ne versez jamais d\'argent pour un stage ou un emploi.' : 'D\'autres offres paraissent sur Tafir. Votre recherche peut aussi être visible des recruteurs.'], r.statut === 'retenu' ? ['Préparer mon CV', SITE + '/carriere/cv.html'] : ['Voir les offres', SITE + '/carriere/candidats'], t.email);
    return [200, { statut: r.statut, prevenu: r.envoyer }];
  },
  // Administration : demande leur CV, une seule fois, aux candidats dont le profil en ligne n'en a pas.
  // Administration : une seule fois par personne qui cherche un poste, propose de publier son profil et demande l'accord pour lire le CV.
  async ecrire_candidats(b, ip, jeton) {
    if (!jeton) return [401, 'Connexion requise.'];
    const l = await rpc('stage_admin_candidats', {}, jeton).catch(function (e) { if (e.statut === 404) return null; throw e; });
    if (!l) return b.voir ? [200, { indisponible: true }] : [503, 'Lancez le fichier SQL 097 dans Supabase.'];
    if (b.voir) return [200, { total: l.length, profil: l.filter(function (p) { return p.sans_profil; }).length, accord: l.filter(function (p) { return p.sans_accord; }).length }];
    let n = 0, rates = 0;
    for (const p of l.slice(0, 15)) { // 15 par clic : l'envoi doit finir en 30 secondes
      if (!(await rpc('stage_admin_ecrire', { p_email: p.email, p_oui: true, p_accord: p.sans_accord }, jeton))) continue;
      const espace = SITE + '/carriere/compte.html', lignes = [p.nom ? 'Bonjour ' + p.nom + ',' : 'Bonjour,', p.titre ? 'Merci d\'avoir postulé à l\'offre « ' + p.titre + ' » sur Tafir.' : 'Merci d\'utiliser Tafir pour votre recherche de stage ou d\'emploi.'];
      if (p.sans_profil) lignes.push('Vous pouvez ' + (p.titre ? 'aussi ' : '') + 'publier votre propre demande de stage ou d\'emploi, gratuitement. Les recruteurs la voient et peuvent vous écrire, même pour des postes qui ne sont pas encore annoncés.', 'Indiquez le poste, la ville et vos compétences, puis joignez votre CV. Seul votre prénom apparaît sur la page publique.');
      if (p.sans_accord) lignes.push((p.sans_profil ? 'Autre question' : 'Une question') + ' : acceptez-vous que l\'équipe Tafir lise le CV envoyé avec votre candidature, pour vérifier votre niveau et vous proposer d\'autres offres ? Si oui, touchez « J\'accepte » dans votre espace' + (p.sans_profil ? ' : ' + espace : '.'));
      lignes.push('C\'est facultatif' + (p.titre ? ', et votre candidature continue dans tous les cas' : '') + '. Vous recevez ce message une seule fois.');
      const ok = await envoyer(p.email, p.sans_profil ? 'Publiez votre demande de stage ou d\'emploi sur Tafir' : 'Votre candidature : nous autorisez-vous à voir votre CV ?', lignes, p.sans_profil ? ['Publier ma demande', SITE + '/carriere/publier.html?type=demande'] : ['Répondre', espace]).catch(function () { return false; });
      if (ok) n++; else { rates++; await rpc('stage_admin_ecrire', { p_email: p.email, p_oui: false, p_accord: p.sans_accord }, jeton).catch(function () {}); }
      await new Promise(function (r) { setTimeout(r, 550); });
    }
    return [200, { envoyes: n, rates: rates, reste: Math.max(0, l.length - 15) }];
  },
  // Le candidat accepte que l'équipe Tafir ouvre ses CV, ou retire son accord.
  async cv_partager(b, ip, jeton) {
    const t = await titulaire(jeton); if (!t) return [401, CONNEXION];
    await rpc('stage_cv_partager', { p_secret: secret(), p_email: t.email, p_oui: b.oui === true, p_slug: null }); return [200, { ok: true }];
  },
  async demander_cv(b, ip, jeton) {
    if (!jeton) return [401, 'Connexion requise.'];
    const l = (await rpc('stage_admin_sans_cv', {}, jeton)).slice(0, 15); // 15 par clic : l'envoi doit finir en 30 secondes
    let n = 0, rates = 0;
    for (const p of l) {
      if (!(await rpc('stage_admin_cv_demande', { p_id: p.id, p_oui: true }, jeton))) continue;
      const ok = await envoyer(p.email, 'Ajoutez votre CV à votre profil', ['Bonjour ' + p.nom + ',', 'Votre profil « ' + p.titre + ' » est en ligne sur Tafir, mais il n\'a pas encore de CV. Un recruteur vous connaît mieux quand il peut l\'ouvrir.', 'Vous avez déjà un CV en PDF ? Touchez le bouton, connectez-vous avec le même compte, puis joignez-le.', 'Vous n\'en avez pas ? Créez-le gratuitement, en PDF ou en Word : ' + SITE + '/carriere/cv.html\nIl vous sera ensuite proposé au moment de le joindre.', 'C\'est facultatif, et vous pouvez le retirer quand vous voulez. Les personnes connectées à Tafir pourront l\'ouvrir.', 'Vous recevez cette demande une seule fois, car votre profil est en ligne.'], ['Joindre mon CV', SITE + '/carriere/gerer.html?cv=1#' + p.jeton]).catch(function () { return false; });
      if (ok) n++; else { rates++; await rpc('stage_admin_cv_demande', { p_id: p.id, p_oui: false }, jeton).catch(function () {}); }
      await new Promise(function (r) { setTimeout(r, 550); }); // deux e-mails par seconde au plus chez Resend
    }
    return [200, { envoyes: n, rates: rates }];
  },
  async activer(b, ip, jeton) {
    if (!jeton) return [401, 'Connexion requise.'];
    await rpc('stage_definir_secret', { p_hash: empreinte(secret()) }, jeton);
    return [200, { ok: true }];
  },
  // L'administrateur envoie au recruteur le point sur son offre. Avec « voir », rend seulement le texte.
  async bilan_admin(b, ip, jeton) {
    if (!jeton) return [401, 'Connexion requise.'];
    const d = await rpc('admin_carriere', {}, jeton), a = ((d && d.annonces) || []).find(function (x) { return x.id === b.id && x.sens === 'offre' && x.statut === 'publiee'; }); if (!a) return [404, 'Offre introuvable ou terminée.'];
    const g = a.gens || [], t = O.annonce(a); if (!g.length) return [400, 'Cette offre n\'a pas encore de candidature.'];
    const m = bilanRecruteur({ sens: 'offre', titre: t.titre, ville: a.ville, vues: a.vues, contacts: a.contacts, avec: g.filter(function (x) { return x.cv; }).length, semaine: g.filter(function (x) { return Date.now() - new Date(x.le) < 7 * 864e5; }).length, attente: g.filter(function (x) { return x.statut === 'nouveau'; }).length });
    if (b.voir) return [200, { a: a.email, sujet: m.sujet, texte: m.lignes.join('\n\n') }];
    const libre = await rpc('stage_admin_bilan', { p_id: a.id }, jeton).catch(function (e) { if (e.statut === 404) return true; throw e; }); if (!libre) return [429, 'Un bilan est déjà parti ces dernières 24 heures.'];
    if (!(await envoyer(a.email, m.sujet, m.lignes, m.bouton).catch(function () { return false; }))) return [502, 'L\'e-mail n\'est pas parti. Réessayez dans un instant.'];
    return [200, { ok: true, a: a.email }];
  },
  async bilan_stop(b) {
    const ok = await rpc('stage_bilan_stop', { p_secret: secret(), p_jeton: String(b.jeton || '').slice(0, 80) }); return ok ? [200, { ok: true }] : [404, 'Ce lien n\'est plus valable.'];
  },
  async moderer(b, ip, jeton) {
    if (!jeton) return [401, 'Connexion requise.'];
    const a = b.choix === 'publier' ? 'publier' : b.choix === 'refuser' ? 'refuser' : null;
    if (!a) return [400, 'Demande incorrecte.'];
    const r = await rpc('stage_admin_moderer', { p_id: b.id, p_action: a }, jeton);
    if (!r) return [404, 'Annonce introuvable ou déjà traitée.'];
    if (a === 'publier') {
      await envoyer(r.email, 'Votre offre est en ligne', ['Bonjour,', 'Votre offre « ' + r.titre + ' » est publiée pour 45 jours.', 'Depuis votre espace, vous pouvez la partager, voir les profils qui correspondent et la fermer quand la place est prise.'], ['Ouvrir mon espace', lienGerer(r.jeton)]).catch(function () {});
      await alerter(r.id);
      const d = await rpc('stages_detail', { p_slug: r.slug }).catch(function () { return null; });
      if (d) await prevenirAbonnes(r.id, d);
    } else {
      await envoyer(r.email, 'Votre annonce n\'a pas été publiée', ['Bonjour,', 'Votre annonce « ' + r.titre + ' » n\'est pas en ligne, car elle ne correspond pas à nos règles de publication.', 'Répondez à cet e-mail si vous pensez qu\'il s\'agit d\'une erreur.']).catch(function () {});
    }
    return [200, { ok: true }];
  }
};

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET' && (req.query || {}).planifie === 'bilan' && process.env.RESEND_API_KEY) {
    try { return res.status(200).json({ envoyes: await bilans() }); } catch (e) { console.error('stages bilans', e.message); return res.status(200).json({ envoyes: 0 }); }
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ erreur: 'Méthode non autorisée.' }); }
  if (!process.env.RESEND_API_KEY) return res.status(503).json({ erreur: 'Le service n\'est pas encore ouvert.' });
  let b; try { b = req.body; } catch (e) { b = null; } // corps illisible : refusé proprement
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== 'object' || !Object.prototype.hasOwnProperty.call(ACTIONS, b.action)) return res.status(400).json({ erreur: 'Demande incorrecte.' });
  if (b.site) return res.status(200).json({ ok: true }); // champ piège invisible : rempli seulement par des robots
  const ip = empreinte(secret() + String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0]).slice(0, 24);
  const jeton = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try {
    const r = await ACTIONS[b.action](b, ip, jeton, String(req.headers['user-agent'] || '').slice(0, 300));
    return res.status(r[0]).json(typeof r[1] === 'string' ? { erreur: r[1] } : r[1]);
  } catch (e) {
    if (/limite_compte/.test(e.message)) return res.status(429).json({ erreur: 'Vous avez atteint la limite de 10 annonces. Fermez ou supprimez une annonce dans « Mon espace ».' });
    if (/ice_invalide/.test(e.message)) return res.status(400).json({ erreur: 'Vérifiez le nom et l\'ICE (15 chiffres).' });
    if (/cv_lectures/.test(e.message)) return res.status(429).json({ erreur: 'Vous avez ouvert 20 CV aujourd\'hui. Revenez demain pour en voir d\'autres.' });
    if (/cv_limite/.test(e.message)) return res.status(429).json({ erreur: 'Votre compte garde déjà 12 CV. Retirez-en un pour continuer.' });
    if (/cv_invalide/.test(e.message)) return res.status(400).json({ erreur: 'Ce CV est trop lourd pour être enregistré. Essayez une photo plus légère.' });
    if (/trop_attente/.test(e.message)) return res.status(429).json({ erreur: 'Trois annonces attendent déjà votre confirmation. Ouvrez les e-mails reçus et cliquez sur le lien, en regardant aussi dans les indésirables.' });
    if (/trop/.test(e.message)) return res.status(429).json({ erreur: 'Beaucoup de demandes sont arrivées aujourd\'hui. Réessayez demain : votre texte reste enregistré sur cet appareil tant que cette page est ouverte.' });
    if (/acces_refuse|permission denied|JWT/i.test(e.message) && jeton) return res.status(403).json({ erreur: 'Réservé à l\'administrateur.' });
    if (e.statut === 404 || /acces_refuse/.test(e.message)) return res.status(503).json({ erreur: 'Le service n\'est pas encore ouvert. Revenez bientôt.' });
    console.error('stages', b.action, e.message);
    return res.status(500).json({ erreur: 'Un problème est survenu. Réessayez dans un instant.' });
  }
};

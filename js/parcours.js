// Tafir — parcours.js : premiers pas d'un nouveau client.
// 1) ouvre directement l'inscription quand on vient d'un bouton « Commencer »  (?inscription=entreprise ou comptable)
// 2) affiche une petite liste « Pour démarrer » sur l'accueil tant qu'aucune facture n'est émise
// 3) compte les étapes (inscription ouverte, compte créé, facture créée) sans aucune donnée personnelle

// Étapes déjà comptées pendant cette visite.
var _etapesVues = {};
function suivreEtape(nom) {
  if (_etapesVues[nom]) return;
  _etapesVues[nom] = true;
  try { if (typeof window.va === 'function') window.va('pageview', { route: '/etape/' + nom, path: '/etape/' + nom }); } catch (e) {}
}

// Mentions indispensables sur une facture. Vérifiées au moment d'ÉMETTRE, jamais avant de commencer.
function identiteEmetteurIncomplete() {
  var p = (typeof STATE !== 'undefined' && STATE.profil) || {};
  var v = function (x) { return String(x || '').trim(); };
  return !v(p.raison) || !/^\d{15}$/.test(v(p.ice)) || !v(p.adresse) || !v(p.identifiant_fiscal) ||
    (p.forme !== 'Auto-entrepreneur' && !v(p.rc));
}

function ouvrirInscriptionDepuisLien() {
  var q = new URLSearchParams(window.location.search), type = q.get('inscription');
  if (!type || (typeof sb !== 'undefined' && sb.user)) return;
  switchTab('signup');
  selectRole(type === 'comptable' ? 'comptable' : 'entreprise');
  var mail = q.get('email'), champ = document.getElementById('signup-email');
  if (mail && champ && !champ.value) champ.value = mail;
}

function comptableInviteCle() { return 'bp_cpt_invite_' + ((typeof sb !== 'undefined' && sb.user && sb.user.id) || ''); }

function majDemarrage() {
  var sc = document.getElementById('screen-dashboard');
  if (!sc) return;
  var ancien = document.getElementById('demarrage'); if (ancien) ancien.remove();
  if (typeof CPT !== 'undefined' && CPT.role === 'comptable') return;
  var emise = (STATE.factures || []).some(function (f) { return f.statut !== 'brouillon'; });
  if (emise) return;
  var identite = !identiteEmetteurIncomplete(), invite = false;
  try { invite = localStorage.getItem(comptableInviteCle()) === '1'; } catch (e) {}
  var etapes = [
    { t: 'Créez votre première facture', s: 'Un client, une ligne, un prix. Vous voyez le résultat tout de suite.', ok: false, f: function () { goScreen('nouvelle', null); } },
    { t: 'Ajoutez les infos de votre entreprise', s: 'ICE, IF, adresse. Demandées une seule fois.', ok: identite, f: function () { demanderIdentiteEmetteur(function () { showToast('✅ Informations enregistrées', 'success'); majDemarrage(); }); } },
    { t: 'Invitez votre comptable', s: 'Facultatif et gratuit pour lui.', ok: invite, f: function () { inviterComptable(); } }
  ];
  var d = document.createElement('section');
  d.id = 'demarrage'; d.setAttribute('aria-label', 'Pour démarrer');
  d.innerHTML = '<div class="dm-tete"><b>Pour démarrer</b><span>' + etapes.filter(function (e) { return e.ok; }).length + ' sur 3</span></div>';
  etapes.forEach(function (e, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'dm-etape' + (e.ok ? ' fait' : '') + (i === 0 ? ' principale' : '');
    b.innerHTML = '<span class="dm-num">' + (e.ok ? '✓' : (i + 1)) + '</span><span class="dm-txt"><b>' + e.t + '</b><small>' + e.s + '</small></span><span class="dm-fl" aria-hidden="true">›</span>';
    b.onclick = e.f;
    d.appendChild(b);
  });
  var apres = sc.querySelector('.dash-hello');
  if (apres && apres.parentNode) apres.parentNode.insertBefore(d, apres.nextSibling);
}

document.addEventListener('DOMContentLoaded', function () { setTimeout(ouvrirInscriptionDepuisLien, 0); });

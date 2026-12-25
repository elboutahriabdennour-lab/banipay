// Tafir — bandeau-profil.js
// Rappel sur l'accueil si une mention obligatoire manque alors que des factures existent déjà.
// Pour un compte sans facture, la liste « Pour démarrer » (js/parcours.js) suffit.
function majBandeauProfil() {
  var sc = document.getElementById('screen-dashboard');
  if (!sc) return;
  var ancien = document.getElementById('bandeau-profil');
  if (ancien) ancien.remove();
  if (typeof CPT !== 'undefined' && CPT.role === 'comptable') return;
  if (!(STATE.factures || []).some(function (f) { return f.statut !== 'brouillon'; })) return;
  if (!identiteEmetteurIncomplete()) return;
  var b = document.createElement('div');
  b.id = 'bandeau-profil';
  b.setAttribute('role', 'status');
  b.innerHTML = '<div class="bp-txt"><b>Informations à compléter</b><span>ICE, IF, RC et adresse doivent figurer sur vos factures.</span></div>' +
    '<button type="button" class="bp-btn">Compléter</button>';
  b.querySelector('.bp-btn').onclick = function () { demanderIdentiteEmetteur(function () { showToast('✅ Informations enregistrées', 'success'); majBandeauProfil(); }); };
  var apres = sc.querySelector('.dash-hello');
  if (apres && apres.parentNode) apres.parentNode.insertBefore(b, apres.nextSibling);
}

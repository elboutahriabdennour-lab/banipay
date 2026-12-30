// ZELTO — rh.js — Registre du personnel
// ============================================================
// PÉRIMÈTRE : un registre simple (fiche employé, poste, date d'entrée,
// salaire mensuel, jours de travail). Ce n'est PAS un système de paie —
// pas de bulletin de paie légal, pas de calcul de cotisations CNSS/AMO ni
// de retenue à la source IR. Juste un carnet d'informations pour
// l'entreprise, pas un outil de déclaration officielle.
STATE.employes = STATE.employes || [];
async function loadEmployes() {
  try {
    STATE.employes = (await sb.get('employes', 'user_id=eq.' + (STATE.entrepriseId || sb.user.id) + '&order=date_entree.desc')) || [];
  } catch(e) { STATE.employes = []; }
  renderEmployes();
}
function renderEmployes() {
  const container = el('employes-liste');
  if (!container) return;
  const employes = STATE.employes || [];
  // AJOUT (audit — généralisation recherche) : recherche locale par nom
  // ou poste.
  const q = (el('employes-recherche')?.value || '').trim().toLowerCase();
  const employesAffiches = (q ? employes.filter(function(e) { return (e.nom||'').toLowerCase().includes(q) || (e.poste||'').toLowerCase().includes(q); }) : employes).slice();
  // AJOUT (demande utilisateur — organiser comme l'accueil) : tri. Le
  // .slice() ci-dessus est important : sans lui, employesAffiches
  // pointe directement vers STATE.employes quand la recherche est vide,
  // et .sort() modifierait les données en mémoire au lieu de juste
  // l'affichage.
  const tri = el('employes-tri')?.value || 'defaut';
  if (tri === 'salaire-desc') employesAffiches.sort(function(a, b) { return (Number(b.salaire_mensuel)||0) - (Number(a.salaire_mensuel)||0); });
  else employesAffiches.sort(function(a, b) { return (a.nom||'').localeCompare(b.nom||'', 'fr'); });
  const actifs = employes.filter(function(e) { return e.statut === 'actif'; });
  const masseSalariale = actifs.reduce(function(s, e) { return s + (Number(e.salaire_mensuel) || 0); }, 0);
  const resume = el('employes-resume');
  if (resume) {
    resume.innerHTML =
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">' +
        '<div style="background:#E7F2EC;border-radius:12px;padding:12px"><div style="font-size:12px;color:#1B5E4B;font-weight:600">👥 Effectif actif</div><div style="font-size:18px;font-weight:800;color:#1B5E4B">' + actifs.length + '</div></div>' +
        '<div style="background:#E7F2EC;border-radius:12px;padding:12px"><div style="font-size:12px;color:#134436;font-weight:600">💰 Masse salariale/mois</div><div style="font-size:18px;font-weight:800;color:#134436">' + fmt(masseSalariale) + ' MAD</div></div>' +
      '</div>';
  }
  container.innerHTML = !employesAffiches.length
    ? '<div class="empty"><div class="empty-ico">👥</div><div class="empty-title">' + (q ? 'Aucun résultat pour cette recherche' : 'Aucun employé enregistré') + '</div></div>'
    : employesAffiches.map(function(e) {
        const statutColor = e.statut === 'actif' ? '#6E8F4E' : '#66746D';
        const statutLabel = e.statut === 'actif' ? 'Actif' : 'Inactif';
        return '<div class="card" onclick="ouvrirFicheEmploye(' + e.id + ')">' +
          '<div class="card-ico" style="background:#E7F2EC">🧑‍💼</div>' +
          '<div class="card-body"><div class="card-name">' + escapeHTML(e.nom||'') + '</div>' +
          '<div class="card-ref">' + escapeHTML(e.poste||'') + (e.date_entree ? ' · depuis ' + e.date_entree : '') + '</div>' +
          '<span style="font-size:11px;font-weight:600;color:' + statutColor + '">' + statutLabel + '</span></div>' +
          '<div class="card-end"><div class="card-amount">' + fmt(e.salaire_mensuel||0) + ' MAD</div></div>' +
        '</div>';
      }).join('');
}
function initNouvelEmploye() {
  STATE._employeEnEdition = null;
  el('emp-nom') && (el('emp-nom').value = '');
  el('emp-cin') && (el('emp-cin').value = '');
  el('emp-cnss') && (el('emp-cnss').value = '');
  el('emp-date-naissance') && (el('emp-date-naissance').value = '');
  el('emp-adresse') && (el('emp-adresse').value = '');
  el('emp-poste') && (el('emp-poste').value = '');
  el('emp-tel') && (el('emp-tel').value = '');
  el('emp-date-entree') && (el('emp-date-entree').value = today());
  el('emp-salaire') && (el('emp-salaire').value = '');
  el('emp-notes') && (el('emp-notes').value = '');
  document.querySelectorAll('.emp-jour').forEach(function(cb) { cb.checked = false; });
  const titre = el('emp-form-titre');
  if (titre) titre.textContent = 'Nouvel employé';
}
function ouvrirFicheEmploye(id) {
  const e = (STATE.employes || []).find(function(x) { return x.id === id; });
  if (!e) return;
  STATE._employeEnEdition = id;
  el('emp-nom') && (el('emp-nom').value = e.nom || '');
  el('emp-cin') && (el('emp-cin').value = e.cin || '');
  el('emp-cnss') && (el('emp-cnss').value = e.cnss || '');
  el('emp-date-naissance') && (el('emp-date-naissance').value = e.date_naissance || '');
  el('emp-adresse') && (el('emp-adresse').value = e.adresse || '');
  el('emp-poste') && (el('emp-poste').value = e.poste || '');
  el('emp-tel') && (el('emp-tel').value = e.telephone || '');
  el('emp-date-entree') && (el('emp-date-entree').value = e.date_entree || '');
  el('emp-salaire') && (el('emp-salaire').value = e.salaire_mensuel || '');
  el('emp-notes') && (el('emp-notes').value = e.notes || '');
  el('emp-statut') && (el('emp-statut').value = e.statut || 'actif');
  const joursActifs = (e.jours_travail || '').split(',');
  document.querySelectorAll('.emp-jour').forEach(function(cb) { cb.checked = joursActifs.includes(cb.value); });
  const titre = el('emp-form-titre');
  if (titre) titre.textContent = 'Fiche employé';
  goScreen('nouvel-employe', null);
}
async function sauvegarderEmploye() {
  const nom = (el('emp-nom')?.value || '').trim();
  if (!nom) { showToast('Le nom est obligatoire', 'error'); return; }
  // NOUVEAU (retour utilisateur) : même validation déjà éprouvée pour le
  // CNSS de l'entreprise elle-même — chiffres uniquement.
  const cnss = el('emp-cnss')?.value.trim() || '';
  if (cnss && !/^\d+$/.test(cnss)) { showToast('❌ Le numéro CNSS ne doit contenir que des chiffres', 'error'); return; }
  // AJOUT (fonction déjà codée, jamais utilisée) : isValidPhone().
  const telEmploye = el('emp-tel')?.value.trim() || '';
  if (telEmploye && !isValidPhone(telEmploye)) { showToast('❌ Numéro de téléphone invalide', 'error'); return; }
  const joursCoches = Array.from(document.querySelectorAll('.emp-jour:checked')).map(function(cb) { return cb.value; });
  const data = {
    user_id: (STATE.entrepriseId || sb.user.id),
    nom: nom,
    cin: el('emp-cin')?.value.trim() || '',
    cnss: cnss,
    date_naissance: el('emp-date-naissance')?.value || null,
    adresse: el('emp-adresse')?.value.trim() || '',
    poste: el('emp-poste')?.value.trim() || '',
    telephone: el('emp-tel')?.value.trim() || '',
    date_entree: el('emp-date-entree')?.value || null,
    salaire_mensuel: parseFloat(el('emp-salaire')?.value) || 0,
    jours_travail: joursCoches.join(','),
    statut: el('emp-statut')?.value || 'actif',
    notes: el('emp-notes')?.value.trim() || '',
  };
  try {
    if (STATE._employeEnEdition) {
      await sb.patch('employes', 'id=eq.' + STATE._employeEnEdition + '&user_id=eq.' + (STATE.entrepriseId || sb.user.id), data);
      const idx = STATE.employes.findIndex(function(x) { return x.id === STATE._employeEnEdition; });
      if (idx > -1) Object.assign(STATE.employes[idx], data);
      showToast('✅ Fiche mise à jour', 'success');
    } else {
      const r = await sb.post('employes', data);
      STATE.employes.unshift((r && r[0]) || data);
      showToast('✅ Employé ajouté', 'success');
    }
    goScreen('employes', null);
  } catch(e) {
    showToast('Erreur: ' + e.message, 'error');
  }
}
async function supprimerEmploye() {
  if (!STATE._employeEnEdition) return;
  if (!confirm('Retirer cet employé du registre ?')) return;
  try {
    await sb.del('employes', 'id=eq.' + STATE._employeEnEdition + '&user_id=eq.' + (STATE.entrepriseId || sb.user.id));
    STATE.employes = STATE.employes.filter(function(x) { return x.id !== STATE._employeEnEdition; });
    showToast('Employé retiré', 'success');
    goScreen('employes', null);
  } catch(e) {
    showToast('Erreur: ' + e.message, 'error');
  }
}

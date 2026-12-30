// ZELTO — factures.js

// FIX MAJEUR: renderDashboard() n'existait nulle part alors que nav.js
// l'appelle à CHAQUE navigation vers le dashboard — ce qui provoquait une
// ReferenceError silencieuse et empêchait absolument tout de se mettre à
// jour : total à recevoir, compteurs payées/attente/retard, barre
// d'objectif mensuel, bandeau d'alerte, liste des factures elle-même à
// l'ouverture. C'est la cause racine derrière "rien ne s'affiche/se met à
// jour sur l'accueil".
// FIX MAJEUR: renderTVA() n'existait nulle part alors que nav.js
// l'appelle en référence nue dans l'objet actions de goScreen() — une
// référence non définie dans cet objet fait planter la construction de
// TOUT l'objet (JS s'arrête à la première erreur), ce qui cassait la
// navigation vers N'IMPORTE QUEL écran, pas seulement TVA, à chaque appel
// de goScreen(). Un des bugs les plus larges trouvés dans l'audit.
function renderTVA() {
  const tbody = el('tva-body');
  if (!tbody) return;
  const parMois = {};
  (STATE.factures || []).filter(function(f) { return f.statut === 'payee'; }).forEach(function(f) {
    const mois = (f.date_emission || '').substring(0, 7);
    if (!mois) return;
    if (!parMois[mois]) parMois[mois] = { ht: 0, tva: 0, ttc: 0 };
    parMois[mois].ht += Number(f.ht) || 0;
    parMois[mois].tva += Number(f.tva) || 0;
    parMois[mois].ttc += Number(f.ttc) || 0;
  });
  if (typeof caisseJours === 'function') caisseJours().forEach(function(j) {
    const mois = j.date.substring(0, 7);
    if (!parMois[mois]) parMois[mois] = { ht: 0, tva: 0, ttc: 0 };
    parMois[mois].ht += j.ht; parMois[mois].tva += j.tva; parMois[mois].ttc += j.ttc;
  });
  const moisTries = Object.keys(parMois).sort().reverse();
  tbody.innerHTML = moisTries.length
    ? moisTries.map(function(m) {
        const d = parMois[m];
        return '<tr style="border-bottom:1px solid #F5F6F1">' +
          '<td style="padding:10px 12px;font-size:12px">' + m + '</td>' +
          '<td style="padding:10px 12px;font-size:12px;text-align:right">' + fmt(d.ht) + '</td>' +
          '<td style="padding:10px 12px;font-size:12px;text-align:right;color:#6E8F4E;font-weight:700">' + fmt(d.tva) + '</td>' +
          '<td style="padding:10px 12px;font-size:12px;text-align:right;font-weight:700">' + fmt(d.ttc) + '</td>' +
        '</tr>';
      }).join('')
    : '<tr><td colspan="4" style="padding:20px;text-align:center;color:#66746D;font-size:12px">Aucune facture payée pour l\'instant</td></tr>';
}

function renderDashboard() {
  const factures = STATE.factures || [];

  const facturesActives = factures.filter(function(f) {
    return f.statut !== 'payee' && f.statut !== 'annulee' && f.statut !== 'brouillon';
  });
  const totalARecevoir = facturesActives.reduce(function(s, f) {
    return s + Math.max(0, Number(f.ttc || 0) - Number(f.montant_recu || 0));
  }, 0);

  setEl('hero-total', fmt(totalARecevoir) + ' MAD');
  setEl('hero-sub', facturesActives.length + ' facture' + (facturesActives.length > 1 ? 's' : '') + ' active' + (facturesActives.length > 1 ? 's' : ''));

  const nbPayee = factures.filter(function(f) { return f.statut === 'payee'; }).length;
  const nbAttente = factures.filter(function(f) { return f.statut === 'attente' || f.statut === 'envoyee'; }).length;
  const nbRetard = factures.filter(function(f) { return f.statut === 'retard'; }).length;
  setEl('stat-payee', nbPayee);
  setEl('stat-attente', nbAttente);
  setEl('stat-retard', nbRetard);

  const alerteBar = el('alerte-bar');
  if (alerteBar) {
    if (nbRetard > 0) {
      alerteBar.classList.remove('hidden');
      setEl('alerte-text', nbRetard + ' facture' + (nbRetard > 1 ? 's' : '') + ' en retard');
    } else {
      alerteBar.classList.add('hidden');
    }
  }

  const avatar = el('user-avatar');
  if (avatar) {
    const raison = STATE.profil?.raison || sb.user?.email || 'AB';
    const mots = raison.trim().split(/\s+/);
    const initiales = mots.length > 1 ? (mots[0][0] + mots[1][0]) : raison.substring(0, 2);
    avatar.textContent = initiales.toUpperCase();
  }

  renderObjectifMensuel();
  renderFactureList();

  const carteAchats = el('dashboard-achats-resume');
  if (carteAchats) {
    const achatsEnAttente = (STATE.achats || []).filter(function(a) { return a.statut !== 'payee'; });
    if (achatsEnAttente.length) {
      const totalAchats = achatsEnAttente.reduce(function(s, a) { return s + (Number(a.ttc) || 0); }, 0);
      carteAchats.style.display = 'flex';
      setEl('dashboard-achats-montant', fmt(totalAchats) + ' MAD (' + achatsEnAttente.length + ')');
    } else {
      carteAchats.style.display = 'none';
    }
  }

  if (typeof genNotifications === 'function') genNotifications();
}

function renderObjectifMensuel() {
  const mois = new Date().getMonth();
  const annee = new Date().getFullYear();
  const caM = STATE.factures
    .filter(f => f.statut === 'payee' && new Date(f.date_emission).getMonth() === mois && new Date(f.date_emission).getFullYear() === annee)
    .reduce((s,f) => s + Number(f.ttc), 0);
  setEl('ca-mois-txt', fmt(caM) + ' MAD');
}

function renderFactureList() {
  const list = el('facture-list');
  if (!list) return;
  let data = STATE.filterF === 'toutes' ? STATE.factures : STATE.factures.filter(f => {
    if (STATE.filterF === 'attente') return ['attente','envoyee'].includes(f.statut);
    return f.statut === STATE.filterF;
  });
  // AJOUT (demande utilisateur) : recherche locale par référence ou
  // client, en plus des onglets de statut déjà présents.
  const q = (el('facture-recherche')?.value || '').trim().toLowerCase();
  if (q) data = data.filter(f => (f.ref||'').toLowerCase().includes(q) || (f.client||'').toLowerCase().includes(q));
  // AJOUT (demande utilisateur — organiser comme l'accueil) : tri de la
  // liste, en plus des onglets de statut et de la recherche déjà là.
  const tri = el('facture-tri')?.value || 'defaut';
  if (tri !== 'defaut') {
    data = data.slice().sort(function(a, b) {
      if (tri === 'date-asc') return new Date(a.date_emission||0) - new Date(b.date_emission||0);
      if (tri === 'montant-desc') return (Number(b.ttc)||0) - (Number(a.ttc)||0);
      if (tri === 'montant-asc') return (Number(a.ttc)||0) - (Number(b.ttc)||0);
      if (tri === 'client-asc') return (a.client||'').localeCompare(b.client||'', 'fr');
      return 0;
    });
  } else {
    data = data.slice().sort(function(a, b) { return new Date(b.date_emission||0) - new Date(a.date_emission||0); });
  }
  const rienF = videListe('mes-factures', !STATE.factures.length, '📋', 'Aucune facture pour l\'instant', 'Un client, une ligne, un prix : c\'est prêt.', 'Créer une facture', 'nouvelle');
  if (rienF) { list.innerHTML = rienF; return; }
  if (!data.length) {
    list.innerHTML = `<div class="empty"><div class="empty-ico">📋</div><div class="empty-title">Aucune facture</div><div>${q ? 'Aucun résultat pour cette recherche' : 'Rien dans cette catégorie'}</div></div>`;
    return;
  }
  const icons = { attente:'🧱', retard:'⚠️', payee:'✅', envoyee:'📤' };
  const bgs   = { attente:'#F7EFDC', retard:'#F5E4E1', payee:'#EEF3E4', envoyee:'#E7F2EC' };
  list.innerHTML = data.map(f => {
    const recu = Number(f.montant_recu || 0);
    const pct = f.ttc > 0 ? Math.round(recu / f.ttc * 100) : 0;
    const enSelection = typeof estEnSelection === 'function' && estEnSelection('factures');
    return `
    <div class="card" onclick="${enSelection ? 'toggleSelectionItem(\'' + f.id + '\')' : 'openDetail(' + f.id + ')'}">
      ${typeof checkboxSelection === 'function' ? checkboxSelection('factures', f.id) : ''}
      <div class="card-ico" style="background:${bgs[f.statut]||'#EAE4DA'}">${icons[f.statut]||'📄'}</div>
      <div class="card-body">
        <div class="card-name">${escapeHTML(f.client)}</div>
        <div class="card-ref">${escapeHTML(f.ref)}<br>${dateCourte(f.date_emission)}</div>
        ${recu > 0 && f.statut !== 'payee' ? `<div style="margin-top:4px;height:3px;background:#DDE3DA;border-radius:2px;overflow:hidden"><div style="height:100%;width:${pct}%;background:#6E8F4E;border-radius:2px"></div></div>` : ''}
        ${(function() {
          const n = (STATE._compteursNotesFactures || {})[f.id];
          if (!n) return '';
          return '<div style="margin-top:4px;font-size:12px;color:#1B5E4B;background:#E7F2EC;display:inline-block;padding:2px 7px;border-radius:8px">💬 ' + n.nb_notes + '</div>';
        })()}
      </div>
      <div class="card-end">
        <div class="card-amt">${fmt(f.ttc)} ${f.devise||'MAD'}</div>
        <div class="badge b-${f.statut}">${badgeF(f.statut)}</div>
        ${(function() {
          // FIX (règle métier confirmée) : une facture rapprochée
          // TOTALEMENT est une facture payée — le badge distingue
          // maintenant rapprochement partiel (reste à recevoir) de
          // rapprochement total (payée), au lieu de traiter les deux
          // pareil dès qu'un seul lien bancaire existe.
          const aDesLiens = (f.transactions_bancaires_liees||[]).length > 0;
          const estTotal = f.statut === 'payee';
          const libelle = estTotal ? 'Rapprochée' : (aDesLiens ? 'Partiel' : 'Rapprocher');
          const couleurFond = estTotal ? '#1B5E4B' : (aDesLiens ? '#E7F2EC' : '#E7F2EC');
          const couleurTexte = estTotal ? '#fff' : (aDesLiens ? '#96751B' : '#1B5E4B');
          return `<button onclick="event.stopPropagation();ouvrirRapprochementDepuisFacture(${f.id},'facture')" title="Rapprocher avec une transaction bancaire" style="font-size:11px;color:${couleurTexte};background:${couleurFond};border:none;border-radius:4px;padding:2px 6px;cursor:pointer;margin-top:3px;font-family:inherit;font-weight:600">🏦 ${libelle}</button>`;
        })()}
        ${!enSelection ? `<button onclick="event.stopPropagation();creerAvoirDepuisFacture(${f.id})" style="font-size:12px;background:#EDE6F0;color:#7C5CA6;border:none;border-radius:4px;padding:2px 6px;cursor:pointer;margin-top:3px;font-family:inherit">↩️ Avoir</button>` : ''}
      </div>
    </div>`;
  }).join('');
}

function setFilter(f, btn) {
  STATE.filterF = f;
  // FIX (audit) : les onglets de filtre vivent dans #screen-mes-factures
  // depuis le déménagement de cet écran hors du dashboard — l'ancien
  // sélecteur ne trouvait donc plus jamais ces boutons, et .active
  // n'était jamais retiré de l'onglet précédent (filtres "collés").
  document.querySelectorAll('#screen-mes-factures .ftab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderFactureList();
}

function initNouvelle(prefill) {
  const _dl = document.getElementById('client-datalist');
  if (_dl && STATE.clients) {
    _dl.innerHTML = STATE.clients.map(function(c){return '<option value="'+escapeHTML(c.nom||'')+'">'+escapeHTML(c.nom||'')+'</option>';}).join('');
  }
  // FIX (audit) : `[...prefill.lignes]` plantait silencieusement en un
  // tableau de caractères si `lignes` arrivait en JSON texte brut (cas
  // du bug racine déjà documenté) — même garde que partout ailleurs.
  STATE.lignesF = prefill?.lignes
    ? (typeof prefill.lignes === 'string' ? JSON.parse(prefill.lignes || '[]') : [...prefill.lignes])
    : [];
  STATE.deviseF = prefill?.devise || 'MAD';
  el('f-client') && (el('f-client').value = prefill?.client || '');
  el('f-chantier') && (el('f-chantier').value = prefill?.chantier || '');
  el('f-date') && (el('f-date').value = prefill?.date_emission || today());
  el('f-ref') && (el('f-ref').value = prefill?.ref || getRef('FAC', STATE.factures));
  el('f-paiement') && (el('f-paiement').value = prefill?.paiement || 'virement');
  el('f-statut') && (el('f-statut').value = prefill?.statut || 'envoyee');
  el('f-echeance') && (el('f-echeance').value = prefill?.echeance || '');
  el('f-note') && (el('f-note').value = prefill?.note || '');
  document.querySelectorAll('.devise-btn-f').forEach(b => b.classList.toggle('active', b.dataset.devise === STATE.deviseF));
  updateClientDatalist();
  renderLignesF();
}

function setDeviseF(devise, btn) {
  STATE.deviseF = devise;
  document.querySelectorAll('.devise-btn-f').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateTotauxF();
}

function renderLignesF() {
  const c = el('lignes-container');
  if (!c) return;
  c.innerHTML = STATE.lignesF.map((l, i) => `
    <div class="ligne-item">
      <div class="ligne-body">
        <div class="ligne-desc">${escapeHTML(l.desc)}</div>
        <div class="ligne-meta">${l.qte} ${l.unite||'u'} × ${fmt(l.pu)} ${STATE.deviseF} · TVA ${Number(l.tva) >= 0 ? Number(l.tva) : 20} %</div>
      </div>
      <div class="ligne-amt">${fmt(l.qte * l.pu)} ${STATE.deviseF}</div>
      <button class="ligne-del" onclick="supprimerLigneF(${i})">×</button>
    </div>`).join('');
  updateTotauxF();
}

function supprimerLigneF(i) { STATE.lignesF.splice(i, 1); renderLignesF(); }

function updateTotauxF() {
  const t = calculerTotauxLignes(STATE.lignesF);
  setEl('total-ht', fmt(t.ht) + ' ' + STATE.deviseF);
  setEl('total-tva', fmt(t.tva) + ' ' + STATE.deviseF);
  setEl('total-ttc', fmt(t.ttc) + ' ' + STATE.deviseF);
}

function chercherHistoriquePrixClient(clientNom, description) {
  if (!clientNom || !description || description.trim().length < 3) return null;
  const descNorm = description.trim().toLowerCase();
  const tousDocs = []
    .concat((STATE.factures || []).map(function(f) { return { doc: f, source: 'facture' }; }))
    .concat((STATE.devis || []).map(function(d) { return { doc: d, source: 'devis' }; }))
    .filter(function(x) { return x.doc.client === clientNom; })
    .sort(function(a, b) { return new Date(b.doc.date_emission||0) - new Date(a.doc.date_emission||0); });

  for (const { doc, source } of tousDocs) {
    const lignes = typeof doc.lignes === 'string' ? JSON.parse(doc.lignes||'[]') : (doc.lignes||[]);
    for (const l of lignes) {
      const ldesc = (l.desc || l.designation || '').trim().toLowerCase();
      if (!ldesc) continue;
      const correspond = ldesc === descNorm ||
        (ldesc.length > 3 && descNorm.indexOf(ldesc) !== -1) ||
        (descNorm.length > 3 && ldesc.indexOf(descNorm) !== -1);
      if (correspond) {
        return { prix: Number(l.pu)||0, date: doc.date_emission, ref: doc.ref, source: source };
      }
    }
  }
  return null;
}
function afficherSuggestionPrixClient(clientElId, descElId) {
  const clientNom = (el(clientElId)?.value || '').trim();
  const description = (el(descElId)?.value || '').trim();
  const trouve = chercherHistoriquePrixClient(clientNom, description);
  if (trouve) {
    showToast('💡 Dernier prix pour ' + clientNom + ' : ' + fmt(trouve.prix) + ' MAD (' + trouve.source + ' ' + trouve.ref + ', ' + formatDate(trouve.date) + ')', 'default');
  }
}

function openAddLigne() {
  el('ml-desc') && (el('ml-desc').value = '');
  el('ml-qte') && (el('ml-qte').value = '1');
  el('ml-pu') && (el('ml-pu').value = '');
  el('ml-unite') && (el('ml-unite').value = 'u');
  el('modal-ligne')?.classList.add('active');
  setTimeout(() => el('ml-desc')?.focus(), 100);
  const champDesc = el('ml-desc');
  if (champDesc && !champDesc.dataset.suggestionPrixAttachee) {
    champDesc.addEventListener('blur', function() { afficherSuggestionPrixClient('f-client', 'ml-desc'); });
    champDesc.dataset.suggestionPrixAttachee = '1';
  }
}

function confirmerLigne() {
  const desc = el('ml-desc')?.value.trim();
  const qte = parseFloat(el('ml-qte')?.value.replace(',','.')) || 1;
  const pu = parseFloat(el('ml-pu')?.value.replace(',','.')) || 0;
  const unite = el('ml-unite')?.value || 'u';
  if (!desc) { showToast('Entrez une description', 'error'); return; }
  if (pu <= 0) { showToast('Entrez un prix', 'error'); return; }
  const tvaL = parseFloat(el('ml-tva')?.value);
  STATE.lignesF.push({ desc, qte, pu, unite, tva: tvaL >= 0 ? tvaL : 20 });
  closeAllModals();
  renderLignesF();
}

function openCatalogue() {
  el('search-produit') && (el('search-produit').value = '');
  filtrerProduits();
  el('modal-produits')?.classList.add('active');
}

function filtrerProduits() {
  const q = (el('search-produit')?.value || '').toLowerCase();
  const filtered = STATE.produits.filter(p => p.nom.toLowerCase().includes(q) || (p.description||'').toLowerCase().includes(q) || (p.reference||'').toLowerCase().includes(q) || (p.code_barre||'').toLowerCase().includes(q));
  const picker = el('produits-picker');
  if (!picker) return;
  picker.innerHTML = filtered.length ? filtered.map(p => `
    <div class="produit-picker-item" onclick="ajouterDepuisCatalogue(${p.id})">
      <div>
        <div style="font-size:13px;font-weight:600;color:#14241F">${escapeHTML(p.nom)}</div>
        <div style="font-size:12px;color:#66746D">${p.unite||'u'} · ${fmt(p.prix_ht)} MAD HT</div>
      </div>
      <div style="color:#1B5E4B;font-size:22px;font-weight:300">＋</div>
    </div>`).join('') : '<div style="text-align:center;padding:20px;color:#66746D">Aucun article</div>';
}

function ajouterDepuisCatalogue(id) {
  if (typeof ajouterDepuisCatalogueAchatSiActif === 'function' && ajouterDepuisCatalogueAchatSiActif(id)) return;
  const p = STATE.produits.find(x => x.id === id);
  if (!p) return;
  STATE.lignesF.push({ desc: p.nom, qte: 1, pu: p.prix_ht, unite: p.unite || 'u', produit_id: p.id, tva: [0,7,10,14,20].indexOf(Number(p.tva_rate)) >= 0 ? Number(p.tva_rate) : 20 });
  closeAllModals();
  renderLignesF();
  showToast('✅ ' + p.nom + ' ajouté');
}

async function sauvegarderFacture(isDraft = false) {
  if (window._factureEnCours) return; // double appui : une seule facture
  if (!isDraft && typeof verifierConnexionRequise === 'function' && !verifierConnexionRequise()) return;
  const client = el('f-client')?.value.trim();
  if (!client) { showToast('Entrez le nom du client', 'error'); return; }
  if (!STATE.lignesF.length) { showToast('Ajoutez au moins une ligne', 'error'); return; }
  const dateEmissionF = el('f-date')?.value;
  const echeanceF = el('f-echeance')?.value;
  if (dateEmissionF && echeanceF && echeanceF < dateEmissionF) {
    showToast('⚠️ L\'échéance ne peut pas être avant la date d\'émission', 'error');
    return;
  }
  const tot = calculerTotauxLignes(STATE.lignesF);
  const ht = tot.ht;
  if (!isDraft) {
    if (identiteEmetteurIncomplete()) {
      demanderIdentiteEmetteur(function () { sauvegarderFacture(false); });
      return;
    }
  }
  const statut = isDraft ? 'brouillon' : (el('f-statut')?.value || 'envoyee');
  showToast('⏳ Sauvegarde...');
  window._factureEnCours = true;
  try {
    const clientConnu = (STATE.clients || []).find(function(c) { return c.nom === client; });
    const body = {
      user_id: (STATE.entrepriseId || sb.user.id),
      cree_par: sb.user.id,
      ref: el('f-ref')?.value,
      client, chantier: el('f-chantier')?.value.trim(),
      date_emission: el('f-date')?.value,
      echeance: el('f-echeance')?.value || null,
      paiement: el('f-paiement')?.value,
      note: el('f-note')?.value.trim(),
      bc_id: el('f-bc-lie')?.value ? parseInt(el('f-bc-lie').value) : null,
      statut, ht, tva: tot.tva, ttc: tot.ttc,
      lignes: STATE.lignesF,
      devise: STATE.deviseF,
      montant_recu: 0,
      destinataire_id: clientConnu?.reference_id || null,
    };
    const r = await sb.post('factures', body);
    if (r && r.length > 0) { STATE.factures.unshift(r[0]); } else { throw new Error("Erreur serveur"); }
    autoAddClient(client);
    showToast(isDraft ? '📋 Brouillon sauvegardé' : '✅ Facture ' + (r[0].ref || '') + ' enregistrée !', 'success');
    if (!isDraft && tot.tva > 0 && clientConnu && !/^\d{15}$/.test(String(clientConnu.ice || '').trim())) {
      setTimeout(function () { showToast('ICE du client manquant : il ne pourra pas déduire la TVA. Ajoutez-le dans sa fiche.'); }, 2200);
    }
    logAudit('facture', r[0].id, 'creation', (r[0].ref || '') + ' — ' + client + ' — ' + fmt(body.ttc) + ' MAD');
    if (!isDraft) await decrementerStockDepuisLignes(STATE.lignesF, r[0].ref);
    if (!isDraft && typeof suivreEtape === 'function') suivreEtape('facture-creee');
    // On ouvre la facture créée : l'étape suivante, c'est de l'envoyer.
    if (isDraft) setTimeout(() => goScreen('dashboard'), 800); else openDetail(r[0].id);
  } catch(e) { showToast('❌ ' + e.message, 'error'); }
  finally { window._factureEnCours = false; }
}

async function dupliquerFacture(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (!f) return;
  // FIX (audit) : on ne peut plus appeler initNouvelle(prefill) directement
  // ici — goScreen('nouvelle') le rappelle ensuite sans argument et
  // effaçait tout. On dépose le prefill sur STATE, goScreen se charge
  // de l'appliquer une seule fois (voir nav.js).
  STATE._prefillNouvelle = { ...f, ref: getRef('FAC', STATE.factures), statut: 'envoyee', date_emission: today(), montant_recu: 0 };
  goScreen('nouvelle');
  showToast('📋 Facture dupliquée');
}

async function resoudreManuellementFacture(id, nouvelleReponse) {
  const f = STATE.factures.find(function(x) { return x.id === id; });
  if (!f) return;
  const libelle = nouvelleReponse === 'acceptee' ? 'acceptée' : 'refusée';
  if (!confirm('Marquer cette facture comme ' + libelle + ' ?')) return;
  try {
    await sb.patch('factures', 'id=eq.' + id + '&user_id=eq.' + (STATE.entrepriseId || sb.user.id), { reponse_client: nouvelleReponse });
    f.reponse_client = nouvelleReponse;
    showToast('✅ Facture marquée ' + libelle, 'success');
    if (typeof logAudit === 'function') logAudit('facture', id, nouvelleReponse === 'acceptee' ? 'acceptation' : 'refus', (f.ref||'') + ' (manuel)');
    openDetail(id);
  } catch(e) {
    showToast('Erreur: ' + e.message, 'error');
  }
}

function openDetail(id) {
  STATE.currentFacture = STATE.factures.find(f => f.id === id);
  if (!STATE.currentFacture) return;
  renderDetail();
  goScreen('detail');
  if (typeof ouvrirNotesFacture === 'function') ouvrirNotesFacture(id);
}

function renderDetail() {
  const f = STATE.currentFacture;
  if (!f) return;
  const dv = f.devise || 'MAD';
  const recu = Number(f.montant_recu || 0);
  const restant = Math.max(0, Number(f.ttc) - recu);
  const pct = f.ttc > 0 ? Math.min(100, Math.round(recu / f.ttc * 100)) : 0;

  const clientTrouve = (STATE.clients || []).find(function(c) { return c.nom === f.client; });
  const detailClientEl = document.getElementById('detail-client');
  if (detailClientEl) {
    if (clientTrouve) {
      detailClientEl.style.cursor = 'pointer';
      detailClientEl.style.textDecoration = 'underline';
      detailClientEl.onclick = function() { openDetailClient(clientTrouve.id); };
    } else {
      detailClientEl.style.cursor = '';
      detailClientEl.style.textDecoration = '';
      detailClientEl.onclick = null;
    }
  }
  setEl('detail-client', f.client);
  setEl('detail-amount', fmt(f.ttc) + ' ' + dv + ' TTC');
  const metaParts = [f.ref, dateCourte(f.date_emission), f.echeance ? 'échéance ' + dateCourte(f.echeance) : '', f.paiement||''].filter(Boolean);
  setEl('detail-ref', metaParts.join(', '));

  const prog = el('detail-paiement-prog');
  if (prog && recu > 0) {
    prog.style.display = 'block';
    setEl('detail-recu', fmt(recu) + ' ' + dv);
    setEl('detail-restant', fmt(restant) + ' ' + dv);
    const bar = el('detail-prog-bar');
    if (bar) bar.style.width = pct + '%';
  } else if (prog) prog.style.display = 'none';

  const lignesEl = el('detail-lignes');
  // FIX (bug réel trouvé via capture d'écran) : si les lignes d'une
  // facture sont stockées en base comme texte JSON brut plutôt qu'un
  // vrai tableau (arrive avec certaines données plus anciennes ou
  // importées), (f.lignes||[]).map(...) plantait ici avec une
  // exception JavaScript — qui arrêtait tout le reste de la fonction
  // net : montant/totaux/actions ne s'affichaient alors jamais, seul
  // ce qui avait déjà été affiché avant ce point (client/montant/réf)
  // restait visible. Même bug reproduit avec un JSON invalide/imbriqué
  // (le JSON.parse lui-même plantait) : on passe maintenant par
  // parseTableauSecurise() (utils.js) + try/catch, pour que même une
  // donnée totalement corrompue n'empêche plus le reste de l'écran de
  // s'afficher.
  try {
    const lignesFacture = parseTableauSecurise(f.lignes);
    if (lignesEl) lignesEl.innerHTML = lignesFacture.map(l => `
    <div class="d-ligne">
      <div>
        <div style="font-size:13px;font-weight:500">${escapeHTML(l.desc)}</div>
        <div style="font-size:12px;color:#66746D">${l.qte} ${l.unite||'u'} × ${fmt(l.pu)} ${dv}</div>
      </div>
      <div style="font-size:13px;font-weight:600">${fmt(l.qte*l.pu)} ${dv}</div>
    </div>`).join('');
  } catch (eLignes) {
    console.error('renderDetail: erreur affichage lignes (facture ' + (f.ref||f.id) + ')', eLignes);
    if (lignesEl) lignesEl.innerHTML = '';
  }

  const totEl = el('detail-totals');
  const avoirsLies = (STATE.avoirs || []).filter(function(a) { return a.facture_origine_ref === f.ref; });
  const totalAvoirs = avoirsLies.reduce(function(s, a) { return s + (Number(a.ttc) || 0); }, 0);
  if (totEl) totEl.innerHTML = `
    <div class="d-tot-row"><span>Sous-total HT</span><span>${fmt(f.ht)} ${dv}</span></div>
    ${_lignesTVAHtml(f, dv)}
    ${recu > 0 ? `<div class="d-tot-row"><span>Déjà reçu</span><span style="color:#6E8F4E">-${fmt(recu)} ${dv}</span></div>` : ''}
    <div class="d-tot-row main"><span>Total TTC</span><span>${fmt(f.ttc)} ${dv}</span></div>
    ${restant > 0 && recu > 0 ? `<div class="d-tot-row" style="color:#B23A2E"><span>Solde restant</span><span>${fmt(restant)} ${dv}</span></div>` : ''}
    ${totalAvoirs > 0 ? `<div class="d-tot-row" style="color:#7C5CA6"><span>Avoir(s) émis (${avoirsLies.length})</span><span>-${fmt(totalAvoirs)} ${dv}</span></div>
    <div class="d-tot-row" style="font-weight:700"><span>Net après avoir</span><span>${fmt(Math.max(0, f.ttc - totalAvoirs))} ${dv}</span></div>` : ''}`;

  const noteEl = el('detail-note');
  if (noteEl) {
    // FIX (même bug racine que detail-chantier ci-dessous) : detail-note
    // est aussi un enfant direct de .d-body — parentElement visait donc
    // .d-body entier, pas un wrapper dédié à la note. Sans note (cas le
    // plus fréquent), tout le corps de la facture disparaissait.
    if (f.note) { noteEl.textContent = f.note; noteEl.style.display = 'block'; }
    else { noteEl.style.display = 'none'; }
  }

  const docsLiesEl = el('detail-docs-lies');
  if (docsLiesEl) {
    const liens = [];
    if (f.devis_ref) {
      const devisTrouve = (STATE.devis || []).find(function(d) { return d.ref === f.devis_ref; });
      liens.push({ icone: '📝', label: 'Devis', ref: f.devis_ref, action: devisTrouve ? 'openDetailDevis(' + devisTrouve.id + ')' : null });
    }
    if (f.bc_id) {
      const bcTrouve = (STATE.bonsCommande || []).find(function(b) { return b.id === f.bc_id; });
      if (bcTrouve) liens.push({ icone: '📋', label: 'Bon de commande', ref: bcTrouve.ref, action: 'voirBonCommande(' + bcTrouve.id + ')' });
    }
    const blTrouve = (STATE.bonsLivraison || []).find(function(bl) { return bl.facture_id === f.id; });
    if (blTrouve) liens.push({ icone: '📦', label: 'Bon de livraison', ref: blTrouve.ref, action: 'voirBonLivraison(' + blTrouve.id + ')' });

    docsLiesEl.innerHTML = !liens.length ? '' :
      '<div style="font-size:12px;font-weight:700;color:#66746D;text-transform:uppercase;margin-bottom:6px">🔗 Documents liés</div>' +
      liens.map(function(l) {
        return '<div ' + (l.action ? 'onclick="' + l.action + '" style="cursor:pointer"' : '') + ' style="background:#fff;border:1px solid #DDE3DA;border-radius:10px;padding:10px 12px;margin-bottom:6px;display:flex;align-items:center;gap:10px' + (l.action ? ';cursor:pointer' : '') + '">' +
          '<span style="font-size:18px">' + l.icone + '</span>' +
          '<div style="flex:1"><div style="font-size:12px;color:#66746D">' + l.label + '</div><div style="font-size:13px;font-weight:600">' + escapeHTML(l.ref||'') + '</div></div>' +
          (l.action ? '<span style="color:#66746D">→</span>' : '') +
        '</div>';
      }).join('');
  }

  // AJOUT (chantier — lettrage facture ↔ avoir, détection d'écart) :
  // liste des avoirs déjà émis contre cette facture, avec le solde net
  // et une alerte visuelle si leur total dépasse le montant de la
  // facture (anomalie à corriger plutôt qu'à laisser passer en
  // silence).
  const lettrageEl = el('detail-lettrage-avoirs');
  if (lettrageEl) {
    const avoirsLies = (STATE.avoirs || []).filter(function(a) { return String(a.facture_origine_id) === String(f.id); });
    if (!avoirsLies.length) {
      lettrageEl.innerHTML = '';
    } else {
      const totalAvoirs = avoirsLies.reduce(function(s, a) { return s + (Number(a.ttc) || 0); }, 0);
      const solde = Number(f.ttc || 0) - totalAvoirs;
      const ecart = totalAvoirs > Number(f.ttc || 0) + 0.01;
      lettrageEl.innerHTML =
        '<div style="font-size:12px;font-weight:700;color:#66746D;text-transform:uppercase;margin-bottom:6px">↩️ Avoirs liés (lettrage)</div>' +
        avoirsLies.map(function(a) {
          return '<div onclick="exportAvoirPDF(\'' + a.id + '\')" style="background:#fff;border:1px solid #DDE3DA;border-radius:10px;padding:10px 12px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center">' +
            '<div><div style="font-size:12px;color:#66746D">' + escapeHTML(a.motif||'') + '</div><div style="font-size:13px;font-weight:600">' + escapeHTML(a.ref||'') + '</div></div>' +
            '<div style="font-size:13px;font-weight:700;color:#8E2E24">-' + fmt(a.ttc) + ' MAD</div>' +
          '</div>';
        }).join('') +
        '<div style="background:' + (ecart ? '#F5E4E1' : '#F5F6F1') + ';border-radius:10px;padding:10px 12px;margin-top:4px;display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:' + (ecart ? '#B23A2E' : '#0F1F1A') + '">' +
          '<span>' + (ecart ? '⚠️ Écart — avoirs > facture' : 'Solde après avoirs') + '</span><span>' + fmt(solde) + ' MAD</span>' +
        '</div>';
    }
  }

  // NOUVEAU (retour utilisateur) : historique des transactions bancaires
  // déjà rapprochées avec cette facture — visible directement ici,
  // chaque ligne rappelant sa date, son libellé et le montant appliqué.
  // FIX (bug réel trouvé via capture d'écran) : exactement le même bug
  // racine que les lignes ci-dessus, mais sur ce champ-ci —
  // transactions_bancaires_liees arrivait en texte JSON brut, et
  // .length/.map() sur une chaîne plantait ici, juste APRÈS l'affichage
  // des lignes/totaux, coupant tout ce qui suit (documents liés,
  // chantier, boutons d'action). C'est ce qui produisait un écran de
  // détail visuellement "coupé" juste après l'en-tête ou les totaux.
  const rapprochementsEl = el('detail-rapprochements');
  if (rapprochementsEl) {
    try {
      const transactionsLiees = parseTableauSecurise(f.transactions_bancaires_liees);
      if (!transactionsLiees.length) {
        rapprochementsEl.innerHTML = '';
      } else {
        rapprochementsEl.innerHTML =
          '<div style="font-size:12px;font-weight:700;color:#66746D;text-transform:uppercase;margin-bottom:6px">🏦 Rapprochements bancaires (' + transactionsLiees.length + ')</div>' +
          transactionsLiees.map(function(ref) {
            const parts = String(ref).split('|');
            return '<div style="background:#EEF3E4;border-radius:10px;padding:8px 12px;margin-bottom:6px;font-size:12px">' +
              '<div style="display:flex;justify-content:space-between"><span style="color:#5B6B64">' + escapeHTML(parts[0]||'') + '</span><span style="font-weight:700;color:#55702E">' + fmt(Math.abs(parseFloat(parts[1])||0)) + ' MAD</span></div>' +
              (parts[2] ? '<div style="font-size:12px;color:#66746D;margin-top:2px">' + escapeHTML(parts[2]) + '</div>' : '') +
            '</div>';
          }).join('');
      }
    } catch (eRappr) {
      console.error('renderDetail: erreur affichage rapprochements (facture ' + (f.ref||f.id) + ')', eRappr);
      rapprochementsEl.innerHTML = '';
    }
  }

  const chantEl = el('detail-chantier');
  if (chantEl) {
    // FIX (bug racine trouvé via diagnostic navigateur) : detail-chantier
    // est un enfant DIRECT de .d-body (pas dans un wrapper dédié) —
    // chantEl.parentElement visait donc .d-body lui-même, pas une div
    // spécifique au chantier. Résultat : dès qu'une facture n'a pas de
    // chantier renseigné (le cas le plus courant), TOUT le bloc .d-body
    // (lignes, totaux, actions, documents liés, rapprochements...) était
    // mis en display:none — l'écran de détail semblait vide juste après
    // l'en-tête, alors que le HTML était bien généré. C'est le bug
    // derrière toutes les captures d'écran "facture vide" de cette
    // conversation. On bascule maintenant le display de l'élément
    // lui-même, jamais celui de son parent.
    if (f.chantier) { chantEl.textContent = f.chantier; chantEl.style.display = 'block'; }
    else { chantEl.style.display = 'none'; }
  }
  const actEl = el('detail-actions');
  if (!actEl) return;
  const actions = [];

  const reponseLabels = { acceptee: '✅ Client : Accepté', refusee: '❌ Client : Refusé', en_attente: '⏳ Client : En attente' };
  const reponseColors = { acceptee: '#6E8F4E', refusee: '#8E2E24', en_attente: '#B8860B' };
  if (f.reponse_client && reponseLabels[f.reponse_client]) {
    actions.push(`<div style="background:${reponseColors[f.reponse_client]}20;border-left:3px solid ${reponseColors[f.reponse_client]};border-radius:0 8px 8px 0;padding:8px 12px;font-size:12px;font-weight:600;color:${reponseColors[f.reponse_client]};margin-bottom:4px">${reponseLabels[f.reponse_client]}</div>`);
  }
  if (!f.reponse_client || f.reponse_client === 'en_attente') {
    actions.push(`<div style="display:flex;gap:8px;margin-bottom:4px">
      <button class="action-item success" style="flex:1;margin-bottom:0" onclick="resoudreManuellementFacture(${f.id},'acceptee')"><div class="action-ico" style="background:#EEF3E4">✅</div>Marquer acceptée</button>
      <button class="action-item danger" style="flex:1;margin-bottom:0" onclick="resoudreManuellementFacture(${f.id},'refusee')"><div class="action-ico" style="background:#F5E4E1">❌</div>Marquer refusée</button>
    </div>`);
  }

  actions.push(`<button class="action-item" style="color:#1B5E4B;border-left-color:#1B5E4B" onclick="ouvrirModalEnvoi('facture',${f.id})"><div class="action-ico" style="background:#E7F2EC">📨</div>Envoyer</button>`);
  // FIX (fonction déjà codée, jamais reliée) : ouvrirHistoriquePaiements()
  // et son écran dédié existaient déjà, sans aucun bouton pour y accéder.
  actions.push(`<button class="action-item" style="color:#5B6B64;border-left-color:#5B6B64" onclick="ouvrirHistoriquePaiements(${f.id})"><div class="action-ico" style="background:#F5F6F1">🧾</div>Historique des paiements</button>`);
  if (f.statut !== 'payee') {
    actions.push(`<button class="action-item success" onclick="marquerPayee(${f.id})"><div class="action-ico" style="background:#EEF3E4">✅</div>Marquer payée</button>`);
    actions.push(`<button class="action-item" onclick="ouvrirPaiementPartiel(${f.id})"><div class="action-ico" style="background:#E7F2EC">💰</div>Enregistrer un paiement</button>`);
    // NOUVEAU (retour utilisateur) : accès direct au rapprochement
    // bancaire depuis la facture elle-même — jusqu'ici, cette
    // fonctionnalité n'existait que côté relevé, sans aucun bouton
    // visible ici pour la déclencher.
    actions.push(`<button class="action-item" style="color:#1B5E4B;border-left-color:#1B5E4B" onclick="typeof ouvrirRapprochementDepuisFacture==='function' && ouvrirRapprochementDepuisFacture(${f.id},'facture')"><div class="action-ico" style="background:#E7F2EC">🏦</div>Rapprocher avec un relevé bancaire</button>`);
    if (['attente','envoyee'].includes(f.statut))
      actions.push(`<button class="action-item" style="color:#B8860B;border-left-color:#B8860B" onclick="marquerRetard(${f.id})"><div class="action-ico" style="background:#F7EFDC">⚠️</div>Marquer en retard</button>`);
  }
  actions.push(`<button class="action-item" onclick="exportPDF(${f.id})"><div class="action-ico" style="background:#E7F2EC">👁️</div>Aperçu PDF</button>`);
  actions.push(`<button class="action-item" style="color:#B8860B;border-left-color:#B8860B" onclick="typeof telechargerXMLUBLFacture==='function' && telechargerXMLUBLFacture(${f.id})"><div class="action-ico" style="background:#F7EFDC">🧬</div>Export XML UBL (préparation DGI)${typeof htmlBadgeVerrou === 'function' ? htmlBadgeVerrou('export_ubl') : ''}</button>`);
  actions.push(`<button class="action-item" onclick="enregistrerPDFFacture(${f.id})"><div class="action-ico" style="background:#E7F2EC">💾</div>Enregistrer PDF</button>`);
  actions.push(`<button class="action-item whatsapp" onclick="relancerWhatsApp(${f.id})"><div class="action-ico" style="background:#EEF3E4">📱</div>Relance WhatsApp</button>`);
  actions.push(`<button class="action-item" style="color:#7C5CA6;border-left-color:#7C5CA6" onclick="creerAvoirDepuisFacture(${f.id})"><div class="action-ico" style="background:#EDE6F0">↩️</div>Créer un avoir</button>`);
  actions.push(`<button class="action-item" style="color:#55702E;border-left-color:#55702E" onclick="creerBonLivraisonDepuisFacture(${f.id})"><div class="action-ico" style="background:#EEF3E4">📦</div>Créer un bon de livraison</button>`);
  actions.push(`<button class="action-item" onclick="ouvrirAcomptes(${f.id})"><div class="action-ico" style="background:#EEF3E4">💰</div>Versements & acomptes</button>`);
  actions.push(`<button class="action-item" onclick="genRecuPaiement(${f.id})"><div class="action-ico" style="background:#EEF3E4">🧾</div>Reçu de paiement</button>`);
  actions.push(`<button class="action-item" onclick="dupliquerFacture(${f.id})"><div class="action-ico" style="background:#EDE6F0">📋</div>Dupliquer</button>`);
  actions.push(`<button class="action-item danger" onclick="supprimerFacture(${f.id})"><div class="action-ico" style="background:#F5E4E1">🗑️</div>Supprimer</button>`);
  actEl.innerHTML = actions.join('');
  rangerActions(actEl, /^Envoyer/);
  if (typeof pdfSigneMontrer === 'function') pdfSigneMontrer(actEl, 'facture', f);
  if (typeof _afficherApercuFacture === 'function') _afficherApercuFacture(f);
}

async function marquerPayee(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (!f) return;
  await sb.patch('factures', `id=eq.${id}&user_id=eq.${(STATE.entrepriseId || sb.user.id)}`, { statut: 'payee', montant_recu: f.ttc });
  f.statut = 'payee'; f.montant_recu = f.ttc;
  STATE.currentFacture = f;
  renderDetail();
  showToast('✅ Facture payée !', 'success');
  logAudit('facture', id, 'paiement', (f.ref || '') + ' — ' + fmt(f.ttc) + ' MAD (solde)');
}

async function marquerRetard(id) {
  await sb.patch('factures', `id=eq.${id}&user_id=eq.${(STATE.entrepriseId || sb.user.id)}`, { statut: 'retard' });
  const f = STATE.factures.find(x => x.id === id);
  if (f) { f.statut = 'retard'; STATE.currentFacture = f; renderDetail(); }
  showToast('Statut mis à jour');
}

async function supprimerFacture(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (f && f.statut !== 'brouillon') {
    showToast('Une facture émise ne peut pas être supprimée (conservation légale). Annulez-la ou créez un avoir.', 'error');
    return;
  }
  if (!confirm('Supprimer ce brouillon ?')) return;
  try {
    const res = await sb.del('factures', `id=eq.${id}&user_id=eq.${(STATE.entrepriseId || sb.user.id)}`);
    if (Array.isArray(res) && res.length === 0) { showToast('La base a refusé la suppression.', 'error'); return; }
  } catch (e) { showToast('Suppression impossible : ' + (e.message || 'erreur'), 'error'); return; }
  STATE.factures = STATE.factures.filter(x => x.id !== id);
  showToast('Facture supprimée');
  logAudit('facture', id, 'suppression', f?.ref || '');
  goScreen('dashboard');
}

function ouvrirPaiementPartiel(id) {
  STATE.currentFacture = STATE.factures.find(f => f.id === id);
  if (!STATE.currentFacture) return;
  const f = STATE.currentFacture;
  const dv = f.devise || 'MAD';
  setEl('pp-total', fmt(f.ttc) + ' ' + dv);
  setEl('pp-recu', fmt(f.montant_recu || 0) + ' ' + dv);
  setEl('pp-restant', fmt(Math.max(0, f.ttc - (f.montant_recu||0))) + ' ' + dv);
  el('pp-montant') && (el('pp-montant').value = '');
  el('pp-date') && (el('pp-date').value = today());
  el('modal-paiement')?.classList.add('active');
}

async function confirmerPaiement() {
  const f = STATE.currentFacture;
  if (!f) return;
  const montant = parseFloat(el('pp-montant')?.value) || 0;
  if (montant <= 0) { showToast('Entrez un montant', 'error'); return; }
  const newRecu = Math.min(Number(f.ttc), (Number(f.montant_recu||0) + montant));
  const newStatut = newRecu >= Number(f.ttc) ? 'payee' : f.statut;
  await sb.patch('factures', `id=eq.${f.id}&user_id=eq.${(STATE.entrepriseId || sb.user.id)}`, { montant_recu: newRecu, statut: newStatut });
  f.montant_recu = newRecu; f.statut = newStatut;
  let paiementEnregistre = true;
  try {
    await sb.post('paiements', { user_id: (STATE.entrepriseId || sb.user.id), facture_id: f.id, montant, date: el('pp-date')?.value, mode: el('pp-mode')?.value || 'virement' });
  } catch(e) { paiementEnregistre = false; console.warn('Enregistrement paiement (historique):', e); }
  closeAllModals();
  renderDetail();
  if (paiementEnregistre) {
    showToast(`✅ ${fmt(montant)} MAD enregistré !`, 'success');
  } else {
    showToast(`⚠️ Solde mis à jour, mais l'historique de ce paiement n'a pas pu être enregistré`, 'error');
  }
}

function genRecuPaiement(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (!f) return;
  const p = STATE.profil;
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Reçu ${escapeHTML(f.ref)}<\/title>
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,sans-serif;max-width:420px;margin:40px auto;padding:20px}
.card{border:1px solid #DDE3DA;border-radius:16px;overflow:hidden}
.header{background:#6E8F4E;color:#fff;padding:24px;text-align:center}
.body{padding:20px}
.row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #EAE4DA;font-size:14px}
.total{display:flex;justify-content:space-between;padding:14px 0;font-size:20px;font-weight:700;color:#6E8F4E}
.btn{display:block;width:100%;background:#6E8F4E;color:#fff;border:none;border-radius:10px;padding:14px;font-size:14px;font-weight:600;cursor:pointer;margin-top:16px}
@media print{.btn{display:none}}<\/style><\/head><body>
<div class="card">
  <div class="header"><div style="font-size:40px;margin-bottom:8px">✅</div><h2>Reçu de paiement</h2><div style="opacity:0.8;margin-top:4px">${escapeHTML(f.ref)}</div></div>
  <div class="body">
    <div class="row"><span style="color:#5B6B64">Client</span><strong>${escapeHTML(f.client)}</strong></div>
    <div class="row"><span style="color:#5B6B64">Date</span><span>${new Date().toLocaleDateString('fr-MA')}</span></div>
    <div class="row"><span style="color:#5B6B64">Mode</span><span>${f.paiement||'Virement'}</span></div>
    <div class="row"><span style="color:#5B6B64">Référence</span><span>${escapeHTML(f.ref)}</span></div>
    ${f.chantier ? `<div class="row"><span style="color:#5B6B64">Projet</span><span>${escapeHTML(f.chantier)}</span></div>` : ''}
    <div class="total"><span>Montant reçu</span><span>${fmt(f.ttc)} ${f.devise||'MAD'}</span></div>
    <div style="font-size:12px;color:#66746D;text-align:center;margin-top:12px;padding-top:12px;border-top:1px solid #EAE4DA">
      ${escapeHTML(p.raison||'')} · ${escapeHTML(p.tel||'')} · ${escapeHTML(p.email||'')}
    </div>
  </div>
</div>
<button class="btn" onclick="window.print()">🖨️ Imprimer</button>


<\/html>`;
  ouvrirPDFViewer(html, f.ref);
}

function exporterTout() {
  if (!STATE.factures.length) { showToast('Aucune facture', 'error'); return; }
  const rows = [['Ref','Client','Date','Échéance','Statut','HT','TVA','TTC','Devise','Mode','Reçu','Restant']];
  STATE.factures.forEach(f => rows.push([
    f.ref, f.client, f.date_emission||'', f.echeance||'', f.statut,
    Number(f.ht).toFixed(2), Number(f.tva).toFixed(2), Number(f.ttc).toFixed(2),
    f.devise||'MAD', f.paiement||'', Number(f.montant_recu||0).toFixed(2),
    Math.max(0, Number(f.ttc) - Number(f.montant_recu||0)).toFixed(2)
  ]));
  const csv = rows.map(r => r.map(v => '"'+String(v||'').replace(/"/g,'""')+'"').join(',')).join('\n');
  const b = new Blob(['\uFEFF'+csv], {type:'text/csv'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = `zelto_${today()}.csv`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  showToast('📊 CSV téléchargé !', 'success');
}

function relancerWhatsApp(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (!f) return;
  const p = STATE.profil;
  const restant = Math.max(0, Number(f.ttc) - Number(f.montant_recu||0));
  const lienProfil = window.location.origin + window.location.pathname + '?profil=' + (STATE.profil.id_unique||'');
  const msg = encodeURIComponent(
    'Bonjour,\n\n' +
    'Nous vous contactons au sujet de votre facture *' + f.ref + '*.\n\n' +
    '\u{1F4CB} *D\u00e9tails :*\n' +
    '\u2022 Client : ' + (f.client||'') + '\n' +
    '\u2022 Montant total : *' + fmt(f.ttc) + ' ' + (f.devise||'MAD') + ' TTC*\n' +
    (restant < Number(f.ttc) ? '\u2022 D\u00e9j\u00e0 r\u00e9gl\u00e9 : ' + fmt(Number(f.ttc)-restant) + ' ' + (f.devise||'MAD') + '\n' : '') +
    '\u2022 *Solde restant : ' + fmt(restant) + ' ' + (f.devise||'MAD') + '*\n' +
    '\u2022 Date : ' + (f.date_emission||'') + '\n' +
    (f.echeance ? '\u2022 \u00c9ch\u00e9ance : ' + f.echeance + '\n' : '') +
    (f.chantier ? '\u2022 Projet : ' + f.chantier + '\n' : '') +
    '\n' +
    '\u{1F517} *Notre profil :*\n' + lienProfil + '\n\n' +
    'Merci de r\u00e9gulariser dans les meilleurs d\u00e9lais.\n\n' +
    'Cordialement,\n' + (p.raison||'') + '\n\u{1F4DE} ' + (p.tel||'') + (p.email ? '\n\u2709\ufe0f ' + p.email : '')
  );
  window.open('https://wa.me/?text=' + msg, '_blank');
}

async function partagerDoc(type, id) {
  const p = STATE.profil;
  let doc, titre, texte;
  if (type === 'facture') {
    doc = STATE.factures.find(f => f.id === id);
    titre = `Facture ${doc?.ref}`;
    texte = `*Facture ${doc?.ref}*\nClient: ${doc?.client}\nMontant: ${fmt(doc?.ttc)} ${doc?.devise||'MAD'} TTC\nDate: ${doc?.date_emission||''}\n\n${p.raison||''}\n${p.tel||''} · ${p.email||''}`;
  } else {
    doc = STATE.devis.find(d => d.id === id);
    titre = `Devis ${doc?.ref}`;
    texte = `*Devis ${doc?.ref}*\nClient: ${doc?.client}\nMontant: ${fmt(doc?.ttc)} ${doc?.devise||'MAD'} TTC\nValidité: ${doc?.validite||30} jours\n\n${p.raison||''}\n${p.tel||''} · ${p.email||''}`;
  }
  if (!doc) return;
  if (navigator.share) {
    try { await navigator.share({ title: titre, text: texte }); showToast('✅ Partagé !', 'success'); return; }
    catch(e) { if (e.name === 'AbortError') return; }
  }
  navigator.clipboard?.writeText(texte).then(() => showToast('✅ Copié !', 'success'));
}

function autoAddClient(nom) {
  if (!nom || STATE.clients.find(c => c.nom.toLowerCase() === nom.toLowerCase())) return;
  if (STATE.limiteClients != null && (STATE.clients || []).length >= STATE.limiteClients) return;
  sb.post('clients', { user_id: (STATE.entrepriseId || sb.user.id), nom }).then(r => {
    if (r && r.length > 0) { STATE.clients.push(r[0]); }
  }).catch(() => {});
}

function updateClientDatalist() {
  const dl = el('client-datalist');
  if (dl) dl.innerHTML = STATE.clients.map(c => `<option value="${escapeHTML(c.nom)}">`).join('');
}


// ===== DEVIS.JS =====
// ============================================================
// ZELTO — Devis, Avoir, BC, BL
// ============================================================

function creerAvoirDepuisFacture(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (!f) return;
  goScreen('avoir');
  setTimeout(() => {
    el('av-client') && (el('av-client').value = f.client);
    el('av-date') && (el('av-date').value = today());
    el('av-ref') && (el('av-ref').value = getRef('AV', STATE.avoirs));
    el('av-montant') && (el('av-montant').value = Number(f.ht).toFixed(2));
    const sel = el('av-facture-origine');
    if (sel) {
      sel.innerHTML = '<option value="">Sélectionner...</option>' +
        STATE.factures.map(fx => '<option value="' + fx.id + '"' + (fx.id===f.id?' selected':'') + '>' + escapeHTML(fx.ref) + ' — ' + escapeHTML(fx.client) + ' — ' + fmt(fx.ttc) + ' MAD</option>').join('');
    }
    if (typeof _appliquerTauxFactureAvoir === 'function') _appliquerTauxFactureAvoir(f);
    updateAvoirTotal();
  }, 100);
  showToast('↩️ Avoir pré-rempli depuis ' + f.ref);
}

function enregistrerPDFFacture(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (!f) return;
  // Vrai fichier PDF (avant : un fichier .html à ouvrir puis imprimer)
  telechargerPDFDepuisHTML(buildPDFHTML(f), f.ref);
}

async function partagerFacturePDF(id) {
  const f = STATE.factures.find(x => x.id === id);
  if (!f) return;
  const texteCourt = f.ref + ' — ' + f.client + ' — ' + fmt(f.ttc) + ' ' + (f.devise||'MAD') + ' TTC';
  // Partage du vrai PDF ; sur ordinateur (pas de partage de fichier) il est téléchargé
  const ok = await partagerPDFDepuisHTML(buildPDFHTML(f), f.ref, 'Facture ' + f.ref, texteCourt);
  if (ok !== undefined) return;
  const p = STATE.profil;
  const texte = [
    'Facture ' + f.ref,
    'Client: ' + escapeHTML(f.client),
    'Montant: ' + fmt(f.ttc) + ' ' + (f.devise||'MAD') + ' TTC',
    'Date: ' + (f.date_emission||''),
    f.echeance ? 'Échéance: ' + f.echeance : '',
    '',
    p.raison||'', p.tel||'', p.email||''
  ].filter(Boolean).join('\n');
  if (navigator.share) {
    try { await navigator.share({ title: 'Facture ' + f.ref, text: texte }); return; } catch(e) {}
  }
  navigator.clipboard?.writeText(texte).then(() => showToast('✅ Infos copiées !', 'success'));
}

function buildPDFHTML(f) {
  return exportPDFString(f);
}

function exportPDFString(factureOrId) {
  const f = typeof factureOrId === 'object' ? factureOrId : STATE.factures.find(x => x.id === factureOrId);
  if (!f) return '';
  return construireHTMLDoc(optionsPDFFacture(f));
}

function calculerSoldeFacture(factureId) {
  const f = STATE.factures.find(x => x.id === factureId);
  if (!f) return { total: 0, paye: 0, restant: 0 };
  const total = Number(f.ttc);
  const paye = Number(f.montant_recu || 0);
  return { total, paye, restant: Math.max(0, total - paye) };
}

function ouvrirNouvelAcompte() {
  el('ac-montant') && (el('ac-montant').value = '');
  el('ac-date') && (el('ac-date').value = today());
  el('ac-ref') && (el('ac-ref').value = '');
  el('modal-acompte')?.classList.add('active');
}

async function confirmerAcompte() {
  const f = STATE.currentFacture;
  if (!f) return;
  const montant = parseFloat(el('ac-montant')?.value.replace(',','.')) || 0;
  if (montant <= 0) { showToast('Entrez un montant valide', 'error'); return; }
  const solde = calculerSoldeFacture(f.id);
  if (montant > solde.restant + 0.01) {
    showToast('Montant supérieur au solde restant (' + fmt(solde.restant) + ' MAD)', 'error');
    return;
  }
  const newRecu = Math.min(Number(f.ttc), (Number(f.montant_recu || 0) + montant));
  const newStatut = newRecu >= Number(f.ttc) - 0.01 ? 'payee' : f.statut;
  showToast('⏳ Enregistrement...');
  try {
    await sb.patch('factures', `id=eq.${f.id}&user_id=eq.${(STATE.entrepriseId || sb.user.id)}`, {
      montant_recu: newRecu, statut: newStatut
    });
    await sb.post('paiements', {
      user_id: (STATE.entrepriseId || sb.user.id),
      facture_id: f.id,
      montant,
      date: el('ac-date')?.value,
      mode: el('ac-mode')?.value || 'virement',
      type: el('ac-type')?.value || 'acompte',
      reference: el('ac-ref')?.value.trim() || null,
    });
    f.montant_recu = newRecu;
    f.statut = newStatut;
    closeAllModals();
    renderAcomptes(f.id);
    renderDetail();
    showToast('✅ ' + fmt(montant) + ' MAD enregistré !', 'success');
  } catch(e) { showToast('❌ ' + e.message, 'error'); }
}

async function renderAcomptes(factureId) {
  const f = STATE.factures.find(x => x.id === factureId);
  if (!f) return;
  STATE.currentFacture = f;
  const solde = calculerSoldeFacture(f.id);
  setEl('ac-facture-ref', escapeHTML(f.ref) + ' — ' + escapeHTML(f.client));
  setEl('ac-total', fmt(solde.total) + ' MAD');
  setEl('ac-paye', fmt(solde.paye) + ' MAD');
  setEl('ac-restant', fmt(solde.restant) + ' MAD');
  const liste = el('ac-liste');
  if (!liste) return;
  try {
    const pays = await sb.get('paiements', `facture_id=eq.${factureId}&order=created_at.desc`);
    if (!pays || !pays.length) {
      liste.innerHTML = '<div class="empty"><div>Aucun versement enregistré</div></div>';
      return;
    }
    const icons = { acompte:'💰', paiement:'💳', solde:'✅' };
    liste.innerHTML = pays.map(p => `
      <div class="card">
        <div class="card-ico" style="background:#EEF3E4">${icons[p.type] || '💰'}</div>
        <div class="card-body">
          <div class="card-name">${fmt(p.montant)} MAD</div>
          <div class="card-ref">${p.mode || ''} · ${formatDate(p.date)} ${p.reference ? '· Réf: '+escapeHTML(p.reference) : ''}</div>
        </div>
        <div class="badge" style="background:#EEF3E4;color:#6E8F4E">${p.type || 'paiement'}</div>
      </div>`).join('');
  } catch(e) { liste.innerHTML = '<div class="empty"><div>Erreur de chargement</div></div>'; }
}

function ouvrirAcomptes(id) {
  STATE.currentFacture = STATE.factures.find(x => x.id === id);
  renderAcomptes(id);
  goScreen('acomptes');
}

async function renderHistoriquePaiements(factureId) {
  const f = STATE.factures.find(x => x.id === factureId);
  var ajout = el('hp-ajouter'); if (ajout) ajout.style.display = f ? '' : 'none';
  if (!f) return;
  setEl('hp-facture-info', escapeHTML(f.ref) + ' — ' + escapeHTML(f.client) + ' — ' + fmt(f.ttc) + ' MAD');
  const liste = el('hp-liste');
  if (!liste) return;
  try {
    const pays = await sb.get('paiements', `facture_id=eq.${factureId}&order=date.desc`);
    if (!pays?.length) {
      liste.innerHTML = '<div class="empty"><div class="empty-ico">📋</div><div class="empty-title">Aucun paiement</div></div>';
      return;
    }
    liste.innerHTML = pays.map(p => `
      <div class="card">
        <div class="card-ico" style="background:#EEF3E4">💰</div>
        <div class="card-body">
          <div class="card-name">${fmt(p.montant)} MAD</div>
          <div class="card-ref">${formatDate(p.date)} · ${p.mode || 'virement'}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">
          <div class="badge" style="background:#EEF3E4;color:#6E8F4E">${p.type || 'paiement'}</div>
          <button onclick="supprimerPaiement(${p.id},'${factureId}')" style="font-size:12px;color:#B23A2E;background:none;border:none;cursor:pointer">🗑️</button>
        </div>
      </div>`).join('');
  } catch(e) { liste.innerHTML = '<div class="empty"><div>Erreur de chargement</div></div>'; }
}

function ouvrirHistoriquePaiements(factureId) {
  STATE.currentFacture = STATE.factures.find(x => x.id === factureId);
  renderHistoriquePaiements(factureId);
  goScreen('historique-paiements');
}

async function supprimerPaiement(paiementId, factureId) {
  if (!confirm('Supprimer ce paiement ?')) return;
  const f = STATE.factures.find(x => x.id === parseInt(factureId));
  if (!f) return;
  try {
    const p = await sb.get('paiements', `id=eq.${paiementId}`);
    if (p?.[0]) {
      const newRecu = Math.max(0, Number(f.montant_recu) - Number(p[0].montant));
      await sb.del('paiements', `id=eq.${paiementId}`);
      await sb.patch('factures', `id=eq.${f.id}&user_id=eq.${(STATE.entrepriseId || sb.user.id)}`, {
        montant_recu: newRecu,
        statut: newRecu >= Number(f.ttc) - 0.01 ? 'payee' : 'envoyee'
      });
      f.montant_recu = newRecu;
      f.statut = newRecu >= Number(f.ttc) - 0.01 ? 'payee' : 'envoyee';
    }
    renderHistoriquePaiements(parseInt(factureId));
    showToast('Paiement supprimé', 'success');
  } catch(e) { showToast('❌ Erreur', 'error'); }
}

function renderRelances() {
  const retard = STATE.factures.filter(f => f.statut === 'retard');
  const attente = STATE.factures.filter(f => ['attente','envoyee'].includes(f.statut));
  const all = [...retard, ...attente];
  const totalImpaye = all.reduce((s,f) => s + Math.max(0, Number(f.ttc) - Number(f.montant_recu||0)), 0);
  setEl('relances-total', fmt(totalImpaye) + ' MAD');
  setEl('relances-count', retard.length + ' facture(s) en retard');
  filterRelances('toutes', null);
}

function filterRelances(filter, btn) {
  document.querySelectorAll('#screen-relances .ftab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const list = el('relances-list');
  if (!list) return;
  let data = filter === 'retard' ? STATE.factures.filter(f => f.statut==='retard') :
             filter === 'attente' ? STATE.factures.filter(f => ['attente','envoyee'].includes(f.statut)) :
             STATE.factures.filter(f => !['payee','brouillon'].includes(f.statut));
  if (!data.length) {
    list.innerHTML = '<div class="empty"><div class="empty-ico">🎉</div><div class="empty-title">Aucune relance nécessaire !</div></div>';
    return;
  }
  list.innerHTML = data.map(f => {
    const restant = Math.max(0, Number(f.ttc) - Number(f.montant_recu||0));
    const jours = getDaysLate(f);
    return `
    <div class="card">
      <div class="card-ico" style="background:${f.statut==='retard'?'#F5E4E1':'#F7EFDC'}">${f.statut==='retard'?'⚠️':'🧱'}</div>
      <div class="card-body">
        <div class="card-name">${escapeHTML(f.client)}</div>
        <div class="card-ref">${escapeHTML(f.ref)} ${jours > 0 ? '· <span style="color:#B23A2E">'+jours+' jours de retard</span>' : '· '+formatDate(f.echeance)}</div>
      </div>
      <div class="card-end">
        <div style="font-size:13px;font-weight:700;color:#B23A2E">${fmt(restant)} MAD</div>
        <button onclick="relancerWhatsApp(${f.id})" style="font-size:12px;background:#EEF3E4;color:#55702E;border:none;border-radius:6px;padding:3px 8px;cursor:pointer;margin-top:3px;font-family:inherit">📱 WhatsApp</button>
      </div>
    </div>`;
  }).join('');
}

function relancerTousWhatsApp() {
  const factures = STATE.factures.filter(f => !['payee','brouillon'].includes(f.statut));
  if (!factures.length) { showToast('Aucune facture à relancer', 'error'); return; }
  const p = STATE.profil;
  const lignes = factures.map(f => {
    const restant = Math.max(0, Number(f.ttc) - Number(f.montant_recu||0));
    return `• ${f.ref} — ${f.client} : ${fmt(restant)} MAD`;
  }).join('\n');
  const msg = encodeURIComponent(
    `Bonjour,

Voici le récapitulatif de nos factures impayées :

${lignes}

Merci de régulariser dans les meilleurs délais.

Cordialement,
${p.raison||''}
${p.tel||''}`
  );
  window.open(`https://wa.me/?text=${msg}`, '_blank');
}

// ═════════════════════════════════════════════════════════════
// ZELTO — pdf-reel.js
// Produit de VRAIS fichiers .pdf (avant : un fichier .html à ouvrir puis imprimer).
// À charger APRÈS js/pdf.js : remplace le visualiseur ouvrirPDFViewer(html, ref)
// et ajoute telechargerPDFDepuisHTML() / partagerPDFDepuisHTML().
// Le PDF est généré dans le navigateur (aucun envoi de données à un serveur).

(function () {
  var URL_HTML2CANVAS = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
  var URL_JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
  var _promesseLibs = null;

  function _chargerScript(url) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Chargement impossible : ' + url)); };
      document.head.appendChild(s);
    });
  }
  function _chargerLibsPDF() {
    if (window.html2canvas && window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    if (_promesseLibs) return _promesseLibs;
    _promesseLibs = Promise.all([
      window.html2canvas ? Promise.resolve() : _chargerScript(URL_HTML2CANVAS),
      (window.jspdf && window.jspdf.jsPDF) ? Promise.resolve() : _chargerScript(URL_JSPDF)
    ]).catch(function (e) { _promesseLibs = null; throw e; });
    return _promesseLibs;
  }

  // Cherche, près de la fin de la page, une ligne de pixels "vide" (fond uni)
  // pour couper entre deux lignes de texte plutôt qu'au milieu d'un mot.
  function _trouverCoupe(ctx, largeur, yIdeal, yMin) {
    for (var y = yIdeal; y > yMin; y -= 2) {
      var data = ctx.getImageData(0, y, largeur, 1).data;
      var r0 = data[0], g0 = data[1], b0 = data[2], uni = true;
      for (var x = 4; x < data.length; x += 16) {
        if (Math.abs(data[x] - r0) > 6 || Math.abs(data[x + 1] - g0) > 6 || Math.abs(data[x + 2] - b0) > 6) { uni = false; break; }
      }
      if (uni) return y;
    }
    return yIdeal;
  }

  // HTML complet (string) -> Blob PDF (A4, plusieurs pages si nécessaire)
  window.htmlVersPDFBlob = async function (html) {
    await _chargerLibsPDF();
    var iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;background:#fff';
    document.body.appendChild(iframe);
    try {
      await new Promise(function (resolve) { iframe.onload = resolve; iframe.srcdoc = html; });
      var doc = iframe.contentDocument;
      doc.querySelectorAll('button, .no-print, script').forEach(function (n) { n.remove(); });
      var imgs = Array.prototype.slice.call(doc.images || []);
      await Promise.all(imgs.map(function (img) {
        return img.complete ? Promise.resolve() : new Promise(function (r) { img.onload = img.onerror = r; });
      }));
      if (doc.fonts && doc.fonts.ready) { try { await doc.fonts.ready; } catch (e) {} }
      var racine = doc.documentElement;
      var hauteur = Math.max(racine.scrollHeight, doc.body.scrollHeight, 1123);
      iframe.style.height = hauteur + 'px';
      var canvas = await window.html2canvas(racine, {
        scale: 2, useCORS: true, backgroundColor: '#ffffff',
        width: 794, height: hauteur, windowWidth: 794, windowHeight: hauteur, logging: false
      });
      var jsPDF = window.jspdf.jsPDF;
      var pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
      var largeurMm = 210, hauteurPageMm = 297;
      var hauteurPagePx = Math.floor(canvas.width * hauteurPageMm / largeurMm);
      var ctx = canvas.getContext('2d');
      var y = 0, page = 0;
      while (y < canvas.height - 2) {
        var fin = Math.min(y + hauteurPagePx, canvas.height);
        if (fin < canvas.height) fin = _trouverCoupe(ctx, canvas.width, fin, y + Math.floor(hauteurPagePx * 0.75));
        var hTranche = fin - y;
        var tranche = document.createElement('canvas');
        tranche.width = canvas.width; tranche.height = hTranche;
        var tctx = tranche.getContext('2d');
        tctx.fillStyle = '#ffffff'; tctx.fillRect(0, 0, tranche.width, tranche.height);
        tctx.drawImage(canvas, 0, y, canvas.width, hTranche, 0, 0, canvas.width, hTranche);
        if (page > 0) pdf.addPage();
        pdf.addImage(tranche.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, largeurMm, hTranche * largeurMm / canvas.width);
        y = fin; page++;
        if (page > 30) break; // garde-fou
      }
      return pdf.output('blob');
    } finally {
      iframe.remove();
    }
  };

  function _nomFichierPDF(ref) {
    return String(ref || 'document').replace(/[\\/:*?"<>|]+/g, '-').trim() + '.pdf';
  }
  function _toast(msg, type) { if (typeof showToast === 'function') showToast(msg, type); }

  window.telechargerPDFDepuisHTML = async function (html, ref) {
    _toast('⏳ Création du PDF...');
    try {
      var blob = await window.htmlVersPDFBlob(html);
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = _nomFichierPDF(ref);
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      _toast('✅ PDF téléchargé', 'success');
      return true;
    } catch (e) {
      console.warn('telechargerPDFDepuisHTML:', e);
      _toast('❌ PDF impossible (' + (e && e.message ? e.message : 'erreur') + ') — vérifiez la connexion', 'error');
      return false;
    }
  };

  window.partagerPDFDepuisHTML = async function (html, ref, titre, texte) {
    _toast('⏳ Création du PDF...');
    try {
      var blob = await window.htmlVersPDFBlob(html);
      var fichier = new File([blob], _nomFichierPDF(ref), { type: 'application/pdf' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [fichier] })) {
        try {
          await navigator.share({ title: titre || String(ref || ''), text: texte || '', files: [fichier] });
          _toast('✅ Partagé !', 'success');
          return true;
        } catch (e) { if (e && e.name === 'AbortError') return false; }
      }
      // Pas de partage de fichier possible (ordinateur) : on télécharge le PDF
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = _nomFichierPDF(ref);
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      _toast('✅ PDF téléchargé', 'success');
      return true;
    } catch (e) {
      console.warn('partagerPDFDepuisHTML:', e);
      _toast('❌ PDF impossible (' + (e && e.message ? e.message : 'erreur') + ')', 'error');
      return false;
    }
  };

  // Visualiseur plein écran : même contrat que l'ancien (id #pdf-fullscreen,
  // iframe en dessous d'une barre) car d'autres modules y ajoutent leurs barres.
  var _viewerReel = function (htmlContent, ref) {
    var ancien = document.getElementById('pdf-fullscreen');
    if (ancien) ancien.remove();
    var blobHtml = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    var urlHtml = URL.createObjectURL(blobHtml);
    var ov = document.createElement('div');
    ov.id = 'pdf-fullscreen';
    ov.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;background:#F5F6F1;display:flex;flex-direction:column';
    var barre = document.createElement('div');
    barre.style.cssText = 'background:linear-gradient(135deg,#0F1F1A,#1B5E4B);padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;display:flex;align-items:center;gap:8px;flex-shrink:0';
    var btnStyle = 'background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:8px;padding:8px 12px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit';
    barre.innerHTML =
      '<button type="button" class="pdfv-retour" style="' + btnStyle + '" aria-label="Retour">← Retour</button>' +
      '<div style="flex:1;font-size:13px;font-weight:700;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" class="pdfv-titre"></div>' +
      '<button type="button" class="pdfv-dl" style="' + btnStyle + ';background:#1B5E4B" aria-label="Télécharger le PDF">⬇️ Télécharger PDF</button>' +
      '<button type="button" class="pdfv-share" style="' + btnStyle + '" aria-label="Partager">📤</button>';
    barre.querySelector('.pdfv-titre').textContent = ref || 'Document';
    var cadre = document.createElement('iframe');
    cadre.title = String(ref || 'Document');
    cadre.style.cssText = 'flex:1;width:100%;border:0;background:#fff';
    cadre.src = urlHtml;
    ov.appendChild(barre); ov.appendChild(cadre);
    document.body.appendChild(ov);
    barre.querySelector('.pdfv-retour').onclick = function () {
      try { URL.revokeObjectURL(urlHtml); } catch (e) {}
      ov.remove();
      document.getElementById('pdf-cpt-controls')?.remove();
    };
    barre.querySelector('.pdfv-dl').onclick = async function () {
      var ok = await window.telechargerPDFDepuisHTML(htmlContent, ref);
      if (!ok) {
        // Repli : si la création du PDF échoue (bibliothèques non chargées), on ouvre l'impression
        // du navigateur -> choisir « Enregistrer au format PDF ».
        _toast('ℹ️ Choisissez « Enregistrer au format PDF » dans la fenêtre d\'impression');
        try { cadre.contentWindow.focus(); cadre.contentWindow.print(); } catch (e) {}
      }
    };
    barre.querySelector('.pdfv-share').onclick = function () { window.partagerPDFDepuisHTML(htmlContent, ref, String(ref || ''), ''); };
  };

  window.ouvrirPDFViewer = _viewerReel;
  window.addEventListener('load', function () { window.ouvrirPDFViewer = _viewerReel; });
})();


// Lignes de TVA par taux pour l'écran détail (« TVA 20 % », « TVA 10 % »…).
function _lignesTVAHtml(f, dv) {
  const t = calculerTotauxLignes(f.lignes);
  if (!t.parTaux.length || Math.abs(t.tva - Number(f.tva || 0)) > 0.02) {
    return '<div class="d-tot-row"><span>TVA</span><span>' + fmt(f.tva) + ' ' + dv + '</span></div>';
  }
  return t.parTaux.map(function (x) {
    return '<div class="d-tot-row"><span>' + (x.taux === 0 ? 'TVA 0 % (exonéré)' : 'TVA ' + x.taux + ' %') + '</span><span>' + fmt(x.tva) + ' ' + dv + '</span></div>';
  }).join('');
}


// Première facture : on demande les mentions légales ici, en une seule fenêtre (au lieu de renvoyer vers le profil).
function demanderIdentiteEmetteur(apres) {
  const p = STATE.profil || {};
  let ov = document.getElementById('modal-identite');
  if (ov) ov.remove();
  ov = document.createElement('div');
  ov.className = 'modal-overlay active';
  ov.id = 'modal-identite';
  ov.innerHTML = '<div class="modal">' +
    '<div class="modal-handle"></div>' +
    '<div class="modal-title">Avant votre première facture</div>' +
    '<div style="font-size:12px;color:#5B6B64;margin-bottom:10px">Ces informations sont obligatoires sur une facture au Maroc. Elles sont enregistrées dans votre profil, une seule fois.</div>' +
    '<label class="a-lbl">Nom de l\'entreprise</label><input class="m-inp" id="idn-raison" value="' + escapeHTML(p.raison || '') + '">' +
    '<label class="a-lbl">ICE (15 chiffres)</label><input class="m-inp" id="idn-ice" inputmode="numeric" maxlength="15" value="' + escapeHTML(p.ice || '') + '">' +
    '<label class="a-lbl">Adresse</label><input class="m-inp" id="idn-adresse" value="' + escapeHTML(p.adresse || '') + '">' +
    '<label class="a-lbl">Ville</label><input class="m-inp" id="idn-ville" value="' + escapeHTML(p.ville || '') + '">' +
    '<label class="a-lbl">Identifiant fiscal (IF)</label><input class="m-inp" id="idn-if" value="' + escapeHTML(p.identifiant_fiscal || '') + '">' +
    '<label class="a-lbl">RC (registre de commerce)</label><input class="m-inp" id="idn-rc" value="' + escapeHTML(p.rc || '') + '">' +
    '<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0 12px;cursor:pointer"><input type="checkbox" id="idn-ae"' + (p.forme === 'Auto-entrepreneur' ? ' checked' : '') + ' style="width:18px;height:18px;flex:none">Je suis auto-entrepreneur (pas de RC)</label>' +
    '<button class="m-btn" id="idn-ok">Enregistrer et continuer</button>' +
    '<button class="m-btn-sec" id="idn-non">Annuler</button></div>';
  document.body.appendChild(ov);
  document.getElementById('idn-non').onclick = function () { ov.remove(); };
  document.getElementById('idn-ok').onclick = async function () {
    const v = function (id) { return (document.getElementById(id).value || '').trim(); };
    const ice = v('idn-ice'), adresse = v('idn-adresse');
    if (!/^\d{15}$/.test(ice)) { showToast('L\'ICE doit contenir exactement 15 chiffres', 'error'); return; }
    if (!adresse) { showToast('Entrez votre adresse', 'error'); return; }
    if (!v('idn-raison')) { showToast('Entrez le nom de l\'entreprise', 'error'); return; }
    if (!v('idn-if')) { showToast('Entrez votre identifiant fiscal (IF)', 'error'); return; }
    const ae = document.getElementById('idn-ae').checked;
    if (!ae && !v('idn-rc')) { showToast('Entrez votre RC, ou cochez « auto-entrepreneur »', 'error'); return; }
    const data = { id: (STATE.entrepriseId || sb.user.id), raison: v('idn-raison'), ice: ice, adresse: adresse, ville: v('idn-ville'), identifiant_fiscal: v('idn-if'), rc: v('idn-rc') };
    if (ae) data.forme = 'Auto-entrepreneur'; else if (p.forme === 'Auto-entrepreneur') data.forme = '';
    try {
      await sb.upsert('profils_entreprise', data);
      STATE.profil = STATE.profil || {};
      if ('forme' in data) STATE.profil.forme = data.forme;
      Object.assign(STATE.profil, { raison: data.raison, ice: ice, adresse: adresse, ville: data.ville, identifiant_fiscal: data.identifiant_fiscal, rc: data.rc });
      ov.remove();
      if (typeof apres === 'function') apres();
    } catch (e) { showToast('Erreur : ' + e.message, 'error'); }
  };
}


// Ordinateur : la facture telle qu'elle sera envoyée s'affiche à droite de ses informations.
function _afficherApercuFacture(f) {
  var body = document.querySelector('#screen-detail .d-body');
  if (!body) return;
  var z = document.getElementById('detail-apercu');
  if (window.innerWidth < 1000) { if (z) z.remove(); return; }
  try {
    var html = buildPDFHTML(f);
    if (!html) { if (z) z.remove(); return; }
    if (!z) { z = document.createElement('div'); z.id = 'detail-apercu'; body.appendChild(z); }
    z.innerHTML = '<div style="font-size:12px;font-weight:700;color:#14241F;margin-bottom:8px">📄 Aperçu de la facture</div><div class="da-cadre"><iframe title="Aperçu de la facture" sandbox="" scrolling="no"></iframe></div>';
    var cadre = z.querySelector('.da-cadre'), fr = z.querySelector('iframe');
    var ajuster = function () {
      var k = Math.min(1, (cadre.clientWidth || 560) / 794);
      fr.style.cssText = 'width:794px;height:1123px;border:0;background:#fff;transform:scale(' + k + ');transform-origin:0 0';
      cadre.style.height = Math.round(1123 * k) + 'px';
    };
    ajuster();
    if (window.ResizeObserver) { try { new ResizeObserver(ajuster).observe(cadre); } catch (e) {} }
    else setTimeout(ajuster, 300);
    fr.srcdoc = html;
  } catch (e) { if (z) z.remove(); }
}

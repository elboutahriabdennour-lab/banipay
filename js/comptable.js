// ZELTO — comptable.js — Espace Comptable Professionnel

const SEUIL_ACTION = 0.3;
const SEUIL_EN_COURS = 0.95;

async function loadComptableApp() {
  const uid = sb.user?.id;
  const email = sb.user?.email;
  if (!uid || !email) return;
  const diag = [];
  diag.push('Compte comptable : ' + email);
  // Statut d'accès (essai 6 mois / 20 clients) : sert au bandeau d'information de la liste des entreprises.
  if (typeof chargerStatutOffre === 'function') { try { await chargerStatutOffre(); } catch (e) {} }
  // AJOUT (accès limité collaborateur) : si je suis un collaborateur
  // d'un autre cabinet (pas titulaire), je dois voir LE PORTEFEUILLE DU
  // TITULAIRE, pas un portefeuille vide sous mon propre email — d'où le
  // choix de l'email utilisé pour la requête juste en dessous.
  // ⚠️ Ça suppose que la politique RLS de la table invitations_comptable
  // autorise déjà un collaborateur actif à lire les lignes du titulaire
  // (voir migration_role_cabinet.sql) — sans ça, cette requête renverra
  // toujours une liste vide pour un collaborateur, même une fois son
  // rôle correctement détecté ici.
  await chargerMonRoleCabinet();
  const emailPourPortefeuille = (!CPT.estTitulaireCabinet && CPT.titulaireCabinet?.email) ? CPT.titulaireCabinet.email : email;
  try {
    const invResp = await fetch(
      SUPABASE_URL + '/rest/v1/invitations_comptable?comptable_email=eq.' + encodeURIComponent(emailPourPortefeuille.toLowerCase()) + '&statut=eq.acceptee&select=*',
      { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }
    );
    const invitations = invResp.ok ? await invResp.json() : [];
    CPT.entreprises = invitations || [];
    // AJOUT (chantier — attribution d'entreprises par collaborateur) :
    // un collaborateur (pas titulaire) ne voit que les entreprises qui
    // lui ont été explicitement attribuées, pas tout le portefeuille du
    // cabinet. Nécessite migration_attribution_cabinet.sql — sans elle,
    // la RPC échoue et le comportement reste "voit tout" par défaut
    // (pas de régression, mais pas encore la restriction voulue non plus).
    if (!CPT.estTitulaireCabinet) {
      try {
        const respAttrib = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_mes_entreprises_attribuees', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        if (respAttrib.ok) {
          const attribuees = (await respAttrib.json()) || [];
          const idsAttribues = new Set(attribuees.map(function(a) { return a.entreprise_id; }));
          if (attribuees.length > 0) {
            CPT.entreprises = CPT.entreprises.filter(function(inv) { return idsAttribues.has(inv.entreprise_id); });
          }
        }
      } catch (eAttrib) { console.warn('attributions cabinet:', eAttrib); }
    }
    if (CPT.entreprises.length === 0) {
      renderComptableDashboard();
      chargerNotificationsComptable();
      return;
    }
    const ids = CPT.entreprises.map(function(i) { return i.entreprise_id; }).filter(function(id) { return id && id !== 'null'; });
    if (!ids.length) {
      renderComptableDashboard();
      chargerNotificationsComptable();
      return;
    }
    const profils = await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise?id=in.(' + ids.join(',') + ')&select=*',
      { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }).then(function(r) { return r.json(); }).catch(function(){ return []; });

    let toutesFactures = [];
    CPT.erreursFactures = [];
    for (const eid of ids) {
      try {
        const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_factures_entreprise', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_entreprise_id: eid })
        });
        let liste = null;
        if (r.ok) { liste = (await r.json()) || []; }
        // Repli : si la fonction du serveur échoue ou ne renvoie rien, on lit directement
        // les factures de l'entreprise (autorisé par la règle d'accès « comptable invité »).
        if (!r.ok || !liste || !liste.length) {
          try {
            const direct = await sb.get('factures', 'user_id=eq.' + encodeURIComponent(eid) + '&select=*&order=date_emission.desc&limit=5000');
            if (Array.isArray(direct) && direct.length) { liste = direct; (CPT.reperes = CPT.reperes || []).push('repli:' + eid); }
          } catch (eDir) { CPT.erreursFactures = (CPT.erreursFactures || []).concat([eid + ' direct ' + (eDir && eDir.message || eDir)]); }
        }
        if (!r.ok) { CPT.erreursFactures = (CPT.erreursFactures || []).concat([eid + ' rpc ' + r.status]); }
        toutesFactures = toutesFactures.concat(liste || []);
      } catch(eRpc) { CPT.erreursFactures = (CPT.erreursFactures || []).concat([eid + ' rpc ' + (eRpc && eRpc.message || eRpc)]); }
    }
    let tousControles = [];
    for (const eid of ids) {
      try {
        const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_controles_entreprise', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_entreprise_id: eid })
        });
        if (r.ok) { tousControles = tousControles.concat((await r.json()) || []); }
      } catch(eRpc) {}
    }
    let tousAchats = [];
    let tousControlesAchats = [];
    for (const eid of ids) {
      try {
        const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_achats_entreprise', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_entreprise_id: eid })
        });
        if (r.ok) { tousAchats = tousAchats.concat((await r.json()) || []); }
      } catch(eRpc) {}
      try {
        const r2 = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_controles_achats_entreprise', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_entreprise_id: eid })
        });
        if (r2.ok) { tousControlesAchats = tousControlesAchats.concat((await r2.json()) || []); }
      } catch(eRpc2) {}
    }

    CPT.entreprises.forEach(function(inv) {
      inv.profil = (profils || []).find(function(p) { return p.id === inv.entreprise_id; }) || {};
      inv._factures = (toutesFactures || []).filter(function(f) { return f.user_id === inv.entreprise_id; });
      inv._controles = (tousControles || []).filter(function(c) { return c.entreprise_id === inv.entreprise_id; });
      inv._achats = (tousAchats || []).filter(function(a) { return a.user_id === inv.entreprise_id; });
      inv._controlesAchats = (tousControlesAchats || []).filter(function(c) { return c.entreprise_id === inv.entreprise_id; });
      inv._etat = calculerEtat(inv);
    });

    CPT.allFactures = [];
    CPT.allControles = [];
    // FIX (grand audit - correctif 2): agregats globaux des achats,
    // manquaient totalement alors qu'ils existent deja par entreprise
    // (inv._achats, inv._controlesAchats). Necessaires pour que le
    // tableau de bord principal et le tri par lettrage/TVA refletent
    // aussi les achats, coherent avec calculerEtat() et les fiches
    // entreprise individuelles (qui, elles, incluaient deja les achats).
    CPT.allAchats = [];
    CPT.allControlesAchats = [];
    CPT.entreprises.forEach(function(inv) {
      CPT.allFactures = CPT.allFactures.concat(inv._factures || []);
      CPT.allControles = CPT.allControles.concat(inv._controles || []);
      CPT.allAchats = CPT.allAchats.concat(inv._achats || []);
      CPT.allControlesAchats = CPT.allControlesAchats.concat(inv._controlesAchats || []);
    });

    renderComptableDashboard();
    majBadgeATraiter();
  } catch(e) {
    console.error('loadComptableApp:', e);
    showToast('Erreur chargement', 'error');
  }
}

function nomEntreprise(entrepriseId, entrepriseEmailFallback) {
  const inv = (CPT.entreprises || []).find(function(e) {
    return e.entreprise_id === entrepriseId || (entrepriseEmailFallback && e.entreprise_email === entrepriseEmailFallback);
  });
  if (inv && inv.profil && inv.profil.raison) return inv.profil.raison;
  return entrepriseEmailFallback || 'Entreprise';
}

function calculerEtat(inv) {
  const factures = inv._factures || [];
  const achats = inv._achats || [];
  const controlesBruts = inv._controles || [];
  const controlesAchatsBruts = inv._controlesAchats || [];
  const totalDocuments = factures.length + achats.length;
  if (!totalDocuments) return 'vert';
  const idsFacturesExistantes = factures.map(function(f) { return String(f.id); });
  const idsAchatsExistants = achats.map(function(a) { return String(a.id); });
  const controlesF = controlesBruts.filter(function(c) { return idsFacturesExistantes.includes(String(c.facture_id)); });
  const controlesA = controlesAchatsBruts.filter(function(c) { return idsAchatsExistants.includes(String(c.facture_id)); });
  const total = totalDocuments;
  const lettres = controlesF.filter(function(c) { return c.lettre; }).length + controlesA.filter(function(c) { return c.lettre; }).length;
  const tvaVerif = controlesF.filter(function(c) { return c.tva_verifie; }).length + controlesA.filter(function(c) { return c.tva_verifie; }).length;
  const consultes = controlesF.filter(function(c) { return c.consulte; }).length + controlesA.filter(function(c) { return c.consulte; }).length;
  const txLettrage = total > 0 ? lettres / total : 1;
  const txTVA = total > 0 ? tvaVerif / total : 1;
  const txConsulte = total > 0 ? consultes / total : 1;
  const txGlobal = (txLettrage + txTVA + txConsulte) / 3;
  if (txGlobal >= SEUIL_EN_COURS) return 'vert';
  if (txGlobal >= SEUIL_ACTION) return 'orange';
  return 'rouge';
}

function etatLabel(etat) {
  if (etat === 'vert') return '🟢 A jour';
  if (etat === 'orange') return '🟠 En cours';
  return '🔴 Action requise';
}
function etatColor(etat) {
  if (etat === 'vert') return '#6E8F4E';
  if (etat === 'orange') return '#B8860B';
  return '#B23A2E';
}

function renderListeEntreprises(filtre) {
  const list = el('cpt-entreprises-list');
  if (!list) return;
  let ents = CPT.entreprises;
  if (filtre === 'action') ents = ents.filter(function(e) { return e._etat === 'rouge'; });
  if (filtre === 'orange') ents = ents.filter(function(e) { return e._etat === 'orange'; });
  // NOUVEAU (retour utilisateur) : recherche par nom d'entreprise sur le
  // tableau de bord principal du comptable — jusqu'ici, cette recherche
  // n'existait que dans le détail d'UNE entreprise déjà ouverte (pour ses
  // factures/achats), jamais pour retrouver rapidement UNE entreprise
  // précise parmi toutes celles du portefeuille.
  //
  // FIX (autotest) : ignore les accents des deux côtés de la comparaison
  // — sans ça, taper "batir" ne trouvait pas "Bâtir Maroc", un cas très
  // probable puisque beaucoup de gens tapent sans accents par habitude.
  function _sansAccents(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  const q = _sansAccents((CPT.rechercheEntreprise || '').trim().toLowerCase());
  if (q) {
    ents = ents.filter(function(e) {
      const nom = _sansAccents((e.profil?.raison || e.entreprise_email || '').toLowerCase());
      return nom.includes(q);
    });
  }
  if (!ents.length) {
    list.innerHTML = q
      ? '<div class="empty"><div class="empty-ico">🔍</div><div class="empty-title">Aucune entreprise pour "' + escapeHTML(q) + '"</div></div>'
      : '<div class="empty"><div class="empty-ico">🏢</div><div class="empty-title">Aucune entreprise</div><div>Invitez vos clients à vous donner accès</div></div>';
    return;
  }
  const _infoOffre = (typeof texteStatutOffre === 'function' && texteStatutOffre())
    ? '<div style="background:#EAF3EE;border:1px solid #BFD8C9;color:#1B5E4B;border-radius:12px;padding:12px 14px;margin-bottom:10px;font-size:13px">' + escapeHTML(texteStatutOffre()) + '</div>'
    : '';
  const _avert = _infoOffre + ((CPT.erreursFactures && CPT.erreursFactures.length)
    ? '<div style="background:#FFF4E5;border:1px solid #E8B96A;color:#7A4B00;border-radius:12px;padding:12px 14px;margin-bottom:10px;font-size:13px">⚠️ Certaines factures n\'ont pas pu être chargées. Rechargez la page ; si le problème reste, contactez le support Tafir (code : ' + escapeHTML(CPT.erreursFactures.join(' | ').slice(0, 160)) + ').</div>'
    : '');
  list.innerHTML = _avert + ents.map(function(inv) {
    const p = inv.profil || {};
    const f = inv._factures || [];
    const a = inv._achats || [];
    const idsExistants = f.map(function(fac) { return String(fac.id); });
    const idsAchatsExistants = a.map(function(ac) { return String(ac.id); });
    const c = (inv._controles || []).filter(function(x) { return idsExistants.includes(String(x.facture_id)); });
    const cAchats = (inv._controlesAchats || []).filter(function(x) { return idsAchatsExistants.includes(String(x.facture_id)); });
    const total = f.length + a.length;
    const lettres = c.filter(function(x) { return x.lettre; }).length + cAchats.filter(function(x) { return x.lettre; }).length;
    const tvaOk = c.filter(function(x) { return x.tva_verifie; }).length + cAchats.filter(function(x) { return x.tva_verifie; }).length;
    const txL = total > 0 ? Math.round(lettres / total * 100) : 100;
    const txT = total > 0 ? Math.round(tvaOk / total * 100) : 100;
    const etat = inv._etat || 'vert';
    const nomAffiche = p.raison || inv.entreprise_email || 'Entreprise';
    const initiales = (nomAffiche || '?').split(' ').slice(0, 2).map(function(w) { return w[0] || ''; }).join('').toUpperCase() || '?';
    return '<div onclick="ouvrirEntreprise(\'' + inv.entreprise_id + '\')" style="background:#fff;border-radius:16px;padding:16px;margin-bottom:10px;border:1px solid #DDE3DA;cursor:pointer">' +
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px">' +
        '<div style="width:44px;height:44px;border-radius:12px;background:#E7F2EC;color:#1B5E4B;font-weight:800;font-size:15px;display:flex;align-items:center;justify-content:center;flex-shrink:0">' + initiales + '</div>' +
        '<div style="flex:1">' +
          '<div style="font-size:13px;font-weight:700;color:#14241F">' + escapeHTML(nomAffiche) + '</div>' +
          '<div style="font-size:12px;color:#5B6B64">' + (p.secteur || '') + (p.ville ? ' · ' + p.ville : '') + '</div>' +
        '</div>' +
        '<button onclick="event.stopPropagation();messagerAvecEntreprise(' + valeurPourOnclick(inv.entreprise_id) + ',' + valeurPourOnclick(inv.entreprise_email||'') + ')" title="Ecrire a cette entreprise" style="background:#E7F2EC;color:#1B5E4B;border:none;border-radius:8px;width:32px;height:32px;font-size:14px;cursor:pointer;flex-shrink:0">💬</button>' +
        '<div style="font-size:12px;font-weight:700;color:' + etatColor(etat) + '">' + etatLabel(etat) + '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">' +
        '<div style="text-align:center;background:#F5F6F1;border-radius:8px;padding:6px">' +
          '<div style="font-size:12px;font-weight:700;color:#14241F">' + total + '</div>' +
          '<div style="font-size:11px;color:#66746D">Documents</div>' +
        '</div>' +
        '<div style="text-align:center;background:#F7EFDC;border-radius:8px;padding:6px">' +
          '<div style="font-size:12px;font-weight:700;color:#B8860B">' + txL + '%</div>' +
          '<div style="font-size:11px;color:#66746D">Lettrage</div>' +
        '</div>' +
        '<div style="text-align:center;background:#EDE6F0;border-radius:8px;padding:6px">' +
          '<div style="font-size:12px;font-weight:700;color:#7C5CA6">' + txT + '%</div>' +
          '<div style="font-size:11px;color:#66746D">TVA</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function filtrerParKPI(filtre) {
  if (filtre === 'entreprises' || filtre === 'action') {
    renderListeEntreprises(filtre === 'action' ? 'action' : null);
    el('cpt-entreprises-list')?.scrollIntoView({ behavior: 'smooth' });
  }
}

async function ouvrirEntreprise(entrepriseId) {
  CPT.currentEntrepriseId = entrepriseId;
  const inv = CPT.entreprises.find(function(e) { return e.entreprise_id === entrepriseId; });
  if (!inv) return;
  CPT.currentProfil = inv.profil || {};
  CPT.currentFactures = (inv._factures || []).map(normaliserTableauxDocument);
  CPT.currentDevis = [];
  CPT.currentControles = inv._controles || {};
  CPT.currentAchats = (inv._achats || []).map(normaliserTableauxDocument);
  CPT.currentControlesAchats = inv._controlesAchats || [];
  CPT.currentPaiements = [];
  try {
    const rp = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_paiements_entreprise', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_entreprise_id: entrepriseId })
    });
    if (rp.ok) CPT.currentPaiements = (await rp.json()) || [];
  } catch(ePaie) {}
  CPT.currentAvoirs = [];
  try {
    const ra = await sb.get('avoirs', 'user_id=eq.' + encodeURIComponent(entrepriseId) + '&select=*&limit=2000');
    if (Array.isArray(ra)) CPT.currentAvoirs = ra;
  } catch(eAv) {}
  CPT.currentCaisse = [];
  try {
    const rc = await sb.get('ventes_caisse', 'user_id=eq.' + encodeURIComponent(entrepriseId) + '&select=id,numero,lignes,total_ht,total_tva,total_ttc,mode_paiement,created_at,facture_ref&order=created_at.desc&limit=5000');
    if (Array.isArray(rc)) CPT.currentCaisse = rc;
  } catch(eCa) {}
  CPT.currentBonsCommande = [];
  CPT.currentBonsLivraison = [];
  try {
    const rBC = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_bons_commande_entreprise', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_entreprise_id: entrepriseId })
    });
    if (rBC.ok) CPT.currentBonsCommande = (await rBC.json()) || [];
  } catch(eBC) {}
  try {
    const rBL = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_bons_livraison_entreprise', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_entreprise_id: entrepriseId })
    });
    if (rBL.ok) CPT.currentBonsLivraison = (await rBL.json()) || [];
  } catch(eBL) {}
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_devis_entreprise', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_entreprise_id: entrepriseId })
    });
    CPT.currentDevis = r.ok ? ((await r.json()) || []) : [];
  } catch(e) { CPT.currentDevis = []; }
  renderFicheEntreprise();
  goScreen('cpt-entreprise');
}

function toggleEntrepriseDropdownCpt(event) {
  if (event) event.stopPropagation();
  const existant = document.getElementById('entreprise-dropdown-cpt');
  if (existant) { existant.remove(); document.removeEventListener('click', _fermerEntrepriseDropdownCptSiExterieur, true); return; }
  const panel = document.createElement('div');
  panel.id = 'entreprise-dropdown-cpt';
  panel.style.cssText = 'position:fixed;top:66px;left:12px;right:12px;max-width:380px;background:#fff;border-radius:14px;box-shadow:0 12px 40px rgba(42,36,32,0.3);z-index:9999;max-height:60vh;overflow-y:auto;border:1px solid #DDE3DA';
  panel.innerHTML = (CPT.entreprises || []).map(function(inv) {
    const p = inv.profil || {};
    const nom = p.raison || inv.entreprise_email || 'Entreprise';
    const actif = inv.entreprise_id === CPT.currentEntrepriseId;
    return '<div class="item-entreprise-dropdown" data-eid="' + inv.entreprise_id + '" style="display:flex;align-items:center;gap:10px;padding:12px 16px;cursor:pointer;border-bottom:1px solid #F5F6F1;background:' + (actif ? '#E7F2EC' : '#fff') + '">' +
      (p.logo ? '<img src="' + p.logo + '" style="width:32px;height:32px;border-radius:8px;object-fit:cover;flex-shrink:0">' : '<div style="width:32px;height:32px;border-radius:8px;background:#EAE4DA;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#5B6B64;flex-shrink:0">' + (nom[0]||'?').toUpperCase() + '</div>') +
      '<div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:700;color:#14241F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escapeHTML(nom) + '</div><div style="font-size:12px;color:#66746D">' + etatLabel(inv._etat) + '</div></div>' +
      (actif ? '<span style="color:#1B5E4B;font-size:14px">✓</span>' : '') +
    '</div>';
  }).join('');
  document.body.appendChild(panel);
  panel.addEventListener('click', function(e) {
    const item = e.target.closest('.item-entreprise-dropdown');
    if (item) {
      panel.remove();
      document.removeEventListener('click', _fermerEntrepriseDropdownCptSiExterieur, true);
      ouvrirEntreprise(item.dataset.eid);
    }
  });
  setTimeout(function() { document.addEventListener('click', _fermerEntrepriseDropdownCptSiExterieur, true); }, 50);
}
function _fermerEntrepriseDropdownCptSiExterieur(e) {
  const panel = document.getElementById('entreprise-dropdown-cpt');
  if (panel && !panel.contains(e.target)) {
    panel.remove();
    document.removeEventListener('click', _fermerEntrepriseDropdownCptSiExterieur, true);
  }
}

function renderFicheEntreprise() {
  const p = CPT.currentProfil || {};
  const f = CPT.currentFactures || [];
  const c = CPT.currentControles || [];
  const inv = CPT.entreprises.find(function(e) { return e.entreprise_id === CPT.currentEntrepriseId; });
  const etat = inv ? inv._etat : 'vert';
  el('cpt-ent-nom') && (el('cpt-ent-nom').innerHTML = escapeHTML(p.raison || inv?.entreprise_email || 'Entreprise') + ' <span style="font-size:12px;opacity:0.6">▾</span>');
  const logoEl = el('cpt-ent-logo');
  if (logoEl) {
    if (p.logo) { logoEl.src = p.logo; logoEl.style.display = 'block'; }
    else logoEl.style.display = 'none';
  }
  setEl('cpt-ent-sub', (p.secteur || '') + (p.ville ? ' · ' + p.ville : ''));
  const idsExistants = f.map(function(fac) { return String(fac.id); });
  const achatsCourants = CPT.currentAchats || [];
  const idsAchatsExistants = achatsCourants.map(function(ac) { return String(ac.id); });
  const controlesAchats = CPT.currentControlesAchats || [];
  const cValides = c.filter(function(x) { return idsExistants.includes(String(x.facture_id)); });
  const cAchatsValides = controlesAchats.filter(function(x) { return idsAchatsExistants.includes(String(x.facture_id)); });
  const total = f.length + achatsCourants.length;
  const lettres = cValides.filter(function(x) { return x.lettre; }).length + cAchatsValides.filter(function(x) { return x.lettre; }).length;
  const nonLettres = Math.max(0, total - lettres);
  const tvaOk = cValides.filter(function(x) { return x.tva_verifie; }).length + cAchatsValides.filter(function(x) { return x.tva_verifie; }).length;
  const tvaKo = Math.max(0, total - tvaOk);
  const txL = total > 0 ? Math.round(lettres / total * 100) : 100;
  const txT = total > 0 ? Math.round(tvaOk / total * 100) : 100;
  const txG = Math.round((txL + txT) / 2);
  const kpis = el('cpt-ent-kpis');
  if (kpis) kpis.innerHTML =
    '<div style="padding:16px">' +
      '<div style="background:' + etatColor(etat) + '20;border-radius:12px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between">' +
        '<span style="font-size:13px;font-weight:700;color:' + etatColor(etat) + '">' + etatLabel(etat) + '</span>' +
        '<span style="font-size:12px;color:#5B6B64">Controle global: ' + txG + '%</span>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px">' +
        '<div style="background:#E7F2EC;border-radius:12px;padding:12px;text-align:center">' +
          '<div style="font-size:20px;font-weight:800;color:#1B5E4B">' + total + '</div>' +
          '<div style="font-size:12px;color:#1B5E4B">Factures</div>' +
        '</div>' +
        '<div style="background:#F7EFDC;border-radius:12px;padding:12px;text-align:center">' +
          '<div style="font-size:20px;font-weight:800;color:#B8860B">' + nonLettres + '</div>' +
          '<div style="font-size:12px;color:#B8860B">Non lettrées</div>' +
        '</div>' +
        '<div style="background:#EDE6F0;border-radius:12px;padding:12px;text-align:center">' +
          '<div style="font-size:20px;font-weight:800;color:#7C5CA6">' + tvaKo + '</div>' +
          '<div style="font-size:12px;color:#7C5CA6">TVA à vérifier</div>' +
        '</div>' +
      '</div>' +
      '<div style="margin-bottom:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:#5B6B64;margin-bottom:4px"><span>Lettrage</span><span style="font-weight:700">' + txL + '%</span></div>' +
        '<div style="height:8px;background:#EAE4DA;border-radius:4px"><div style="height:100%;background:#B8860B;border-radius:4px;width:' + txL + '%"></div></div>' +
      '</div>' +
      '<div style="margin-bottom:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:#5B6B64;margin-bottom:4px"><span>Verification TVA</span><span style="font-weight:700">' + txT + '%</span></div>' +
        '<div style="height:8px;background:#EAE4DA;border-radius:4px"><div style="height:100%;background:#7C5CA6;border-radius:4px;width:' + txT + '%"></div></div>' +
      '</div>' +
      '<div>' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:#5B6B64;margin-bottom:4px"><span>Controle global</span><span style="font-weight:700">' + txG + '%</span></div>' +
        '<div style="height:8px;background:#EAE4DA;border-radius:4px"><div style="height:100%;background:#1B5E4B;border-radius:4px;width:' + txG + '%"></div></div>' +
      '</div>' +
    '</div>';
  cptEntTab('factures');
}

// AJOUT (simplification — onglets repliés)
function cptEntTogglePlus() {
  const rangee = el('cpt-tabs-plus-rangee');
  if (rangee) rangee.style.display = rangee.style.display === 'none' ? 'flex' : 'none';
}

function cptEntTab(tab) {
  CPT.currentTab = tab;
  ['factures', 'devis', 'achats', 'avoirs', 'documents', 'extraction', 'infos', 'releves'].forEach(function(t) {
    const btn = el('cpt-tab-' + t);
    if (btn) {
      btn.style.background = t === tab ? '#1B5E4B' : '#EAE4DA';
      btn.style.color = t === tab ? '#fff' : '#5B6B64';
    }
  });
  // AJOUT (simplification — onglets repliés) : si l'onglet choisi fait
  // partie de la rangée repliée, on la déplie automatiquement — sinon
  // l'onglet actif serait mis en avant dans une rangée invisible.
  const ongletsReplies = ['devis', 'documents', 'extraction', 'infos'];
  const rangeePlus = el('cpt-tabs-plus-rangee');
  if (rangeePlus && ongletsReplies.includes(tab)) rangeePlus.style.display = 'flex';
  if (tab === 'factures') renderCptFactures();
  else if (tab === 'devis') renderCptDevis();
  else if (tab === 'achats') renderCptAchats();
  else if (tab === 'avoirs') renderCptTVA();
  else if (tab === 'documents') renderCptDocuments();
  else if (tab === 'extraction') renderCptExtraction();
  else if (tab === 'infos') renderCptInfos();
  else if (tab === 'releves') renderCptReleves();
}

CPT.filtres = { lettrage: null, tva: null, statut: null };

function appliquerFiltreCpt(type, val) {
  CPT.filtres[type] = CPT.filtres[type] === val ? null : val;
  renderCptFactures();
}

function creerFiltreRechercheCpt(cle, valeurActuelle, placeholder, fonctionRerender) {
  return '<div style="padding:8px 16px;background:#fff;border-bottom:1px solid #EAE4DA">' +
    '<input value="' + escapeHTML(valeurActuelle || '') + '" oninput="CPT.filtres[\'' + cle + '\']=this.value;' + fonctionRerender + '()" placeholder="' + placeholder + '" style="width:100%;padding:8px 12px;border:1.5px solid #DDE3DA;border-radius:8px;font-size:12px;font-family:inherit;color:#14241F;background:#F5F6F1;box-sizing:border-box">' +
  '</div>';
}
function creerFiltreStatutCpt(cle, valeurs, labels, fonctionRerender) {
  const actuel = CPT.filtres[cle] || '';
  return '<div style="display:flex;gap:6px;padding:8px 16px;background:#fff;border-bottom:1px solid #EAE4DA;overflow-x:auto">' +
    [''].concat(valeurs).map(function(v) {
      const label = v === '' ? 'Tous' : (labels[v] || v);
      const actif = actuel === v;
      return '<button onclick="CPT.filtres[\'' + cle + '\']=\'' + v + '\';' + fonctionRerender + '()" style="padding:5px 12px;border:none;border-radius:16px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit;background:' + (actif ? '#1B5E4B' : '#EAE4DA') + ';color:' + (actif ? '#fff' : '#5B6B64') + '">' + label + '</button>';
    }).join('') +
  '</div>';
}
function creerFiltreMoisCpt(cle, documents, champDate) {
  const mois = Array.from(new Set((documents || []).map(function(d) { return (d[champDate] || '').substring(0, 7); }).filter(Boolean))).sort().reverse();
  if (!mois.length) return '';
  const actuel = CPT.filtres[cle] || '';
  return '<div style="padding:8px 16px;background:#fff;border-bottom:1px solid #EAE4DA">' +
    '<select onchange="CPT.filtres[\'' + cle + '\']=this.value;' + (cle === 'moisFactures' ? 'renderCptFactures()' : 'renderCptAchats()') + '" style="width:100%;padding:8px;border:1.5px solid #DDE3DA;border-radius:8px;font-size:12px;font-family:inherit;color:#14241F;background:#F5F6F1">' +
      '<option value="">Tous les mois</option>' +
      mois.map(function(m) { return '<option value="' + m + '"' + (m === actuel ? ' selected' : '') + '>' + m + '</option>'; }).join('') +
    '</select>' +
  '</div>';
}
function creerFiltreCpt() {
  const btns = [
    { label: '☐ Non lettrées', key: 'lettrage', val: 'false', bg: '#F7EFDC', color: '#B8860B' },
    { label: '☐ TVA non verifiee', key: 'tva', val: 'false', bg: '#EDE6F0', color: '#7C5CA6' },
    { label: '📝 Avec remarque', key: 'remarque', val: 'true', bg: '#F5E4E1', color: '#B23A2E' },
  ];
  const boutonsHtml = btns.map(function(b) {
    const active = (b.val === 'false' ? CPT.filtres[b.key] === false : CPT.filtres[b.key]);
    return '<button class="btn-filtre-cpt" data-key="' + b.key + '" data-val="' + b.val + '" style="padding:5px 10px;border:none;border-radius:16px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit;background:' + (active ? b.bg : '#EAE4DA') + ';color:' + (active ? b.color : '#5B6B64') + '">' + b.label + '</button>';
  }).join('');
  const boutonTous = '<button class="btn-filtre-cpt-tous" style="padding:5px 10px;border:none;border-radius:16px;font-size:12px;cursor:pointer;font-family:inherit;background:#EAE4DA;color:#5B6B64">Tous</button>';
  return '<div style="padding:10px 16px;display:flex;gap:8px;overflow-x:auto;border-bottom:1px solid #EAE4DA;background:#fff">' + boutonsHtml + boutonTous + '</div>';
}

// Ventes de caisse de l'entreprise (lecture seule) : un total par jour, tickets déjà facturés exclus.
function blocCaisseCpt() {
  const src = CPT.currentCaisse || [];
  if (!src.length || typeof caisseJours !== 'function') return '';
  const mois = CPT.filtres.moisFactures || '';
  const jours = caisseJours(mois ? mois + '-01' : null, mois ? mois + '-31' : null, src).reverse();
  if (!jours.length) return '';
  const tot = jours.reduce(function(s, j) { return s + j.ttc; }, 0), tva = jours.reduce(function(s, j) { return s + j.tva; }, 0);
  return '<div style="padding:10px 16px;background:#E7F2EC;border-bottom:1px solid #DDE3DA">' +
    '<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#134436"><span>🛒 Ventes de caisse' + (mois ? ' (' + mois + ')' : '') + '</span><span>' + fmt(tot) + ' MAD TTC</span></div>' +
    '<div style="font-size:12px;color:#134436;margin:2px 0 6px">dont TVA ' + fmt(tva) + ' MAD · tickets déjà transformés en facture non comptés ici</div>' +
    jours.slice(0, 31).map(function(j) {
      return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:2px 0;color:#14241F"><span>' + escapeHTML(j.date) + ' · ' + j.n + ' ticket' + (j.n > 1 ? 's' : '') + '</span><span>' + fmt(j.ttc) + '</span></div>';
    }).join('') + '</div>';
}

function renderCptFactures() {
  const list = el('cpt-ent-content');
  if (!list) return;
  let f = CPT.currentFactures || [];
  if (CPT.filtres.moisFactures) { f = f.filter(function(fac) { return (fac.date_emission || '').substring(0, 7) === CPT.filtres.moisFactures; }); }
  if (CPT.filtres.rechercheClient) { const q = CPT.filtres.rechercheClient.toLowerCase(); f = f.filter(function(fac) { return (fac.client || '').toLowerCase().includes(q); }); }
  if (CPT.filtres.statutFacture) { f = f.filter(function(fac) { return fac.statut === CPT.filtres.statutFacture; }); }
  if (CPT.filtres.lettrage === false) {
    const lettres = (CPT.currentControles || []).filter(function(c) { return c.lettre; }).map(function(c) { return c.facture_id; });
    f = f.filter(function(fac) { return !lettres.includes(String(fac.id)); });
  }
  if (CPT.filtres.tva === false) {
    const tvaOk = (CPT.currentControles || []).filter(function(c) { return c.tva_verifie; }).map(function(c) { return c.facture_id; });
    f = f.filter(function(fac) { return !tvaOk.includes(String(fac.id)); });
  }
  if (CPT.filtres.remarque) {
    const avecRemarque = (CPT.currentRemarques || []).filter(function(r) { return r.statut === 'ouverte'; }).map(function(r) { return r.facture_id; });
    f = f.filter(function(fac) { return avecRemarque.includes(String(fac.id)); });
  }
  const statutBg = { payee:'#EEF3E4', attente:'#F7EFDC', retard:'#F5E4E1', brouillon:'#EAE4DA', envoyee:'#E7F2EC', annulee:'#EAE4DA' };
  const statutColor = { payee:'#6E8F4E', attente:'#B8860B', retard:'#B23A2E', brouillon:'#66746D', envoyee:'#1B5E4B', annulee:'#66746D' };
  const statutLabel = { payee:'Payee', attente:'En attente', retard:'En retard', brouillon:'Brouillon', envoyee:'Envoyee', annulee:'Annulee' };
  const caTotal = f.reduce(function(s, fac) { return s + (Number(fac.ttc) || 0); }, 0);
  const caPaye = f.filter(function(fac) { return fac.statut === 'payee'; }).reduce(function(s, fac) { return s + (Number(fac.ttc) || 0); }, 0);
  list.innerHTML =
    '<div style="padding:12px 16px;background:#EEF3E4;display:flex;justify-content:space-between;align-items:center">' +
      '<span style="font-size:12px;color:#55702E;font-weight:600">💰 Chiffre d affaires' + (CPT.filtres.moisFactures ? ' (' + CPT.filtres.moisFactures + ')' : '') + '</span>' +
      '<span style="font-size:15px;font-weight:800;color:#55702E">' + fmt(caTotal) + ' MAD</span>' +
    '</div>' +
    '<div style="padding:6px 16px;background:#EEF3E4;font-size:12px;color:#55702E;border-bottom:1px solid #DDE3DA">dont ' + fmt(caPaye) + ' MAD encaisse(s)</div>' +
    blocCaisseCpt() +
    creerFiltreMoisCpt('moisFactures', CPT.currentFactures, 'date_emission') +
    creerFiltreRechercheCpt('rechercheClient', CPT.filtres.rechercheClient, 'Rechercher un client...', 'renderCptFactures') +
    creerFiltreStatutCpt('statutFacture', ['envoyee','attente','payee','retard','annulee'], { envoyee:'Envoyee', attente:'En attente', payee:'Payee', retard:'En retard', annulee:'Annulee' }, 'renderCptFactures') +
    creerFiltreCpt() +
    '<div style="display:grid;grid-template-columns:1fr 34px 34px 34px 34px;padding:8px 16px;background:#F5F6F1;border-bottom:1px solid #EAE4DA">' +
      '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#66746D">Facture</div>' +
      '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#66746D;text-align:center">Voir</div>' +
      '<div style="font-size:12px;font-weight:800;color:#1B5E4B;text-align:center">🏦</div>' +
      '<div style="font-size:12px;font-weight:800;color:#6E8F4E;text-align:center">L</div>' +
      '<div style="font-size:12px;font-weight:800;color:#7C5CA6;text-align:center">T</div>' +
    '</div>' +
    (f.length ? f.map(function(fac) {
      const ctrl = (CPT.currentControles || []).find(function(c) { return String(c.facture_id) === String(fac.id); }) || {};
      const remarques = (CPT.currentRemarques || []).filter(function(r) { return String(r.facture_id) === String(fac.id) && r.statut === 'ouverte'; });
      // FIX (demande) : signe visuel "rapprochée" dès qu'une transaction
      // bancaire est liée à cette facture (transactions_bancaires_liees
      // non vide), + bouton dédié pour lancer un rapprochement depuis
      // cette facture précise (réutilise ouvrirRapprochementDepuisFacture,
      // déjà câblé sur _collectionActuelle donc sur les bonnes données
      // client côté comptable).
      // FIX (règle métier confirmée) : une facture rapprochée
      // TOTALEMENT est une facture payée — distingue maintenant le
      // rapprochement partiel du total.
      const aDesLiens = (fac.transactions_bancaires_liees || []).length > 0;
      const estRapprochee = fac.statut === 'payee';
      return '<div style="display:grid;grid-template-columns:1fr 34px 34px 34px 34px;padding:12px 16px;border-bottom:1px solid #F5F6F1;align-items:center">' +
        '<div class="fac-row-click" data-fid="' + fac.id + '" style="cursor:pointer">' +
          '<div style="font-size:12px;font-weight:700">' + escapeHTML(fac.ref || '') + '</div>' +
          '<div style="font-size:12px;color:#5B6B64">' + escapeHTML(fac.client || '') + ' · ' + fmt(fac.ttc || 0) + ' MAD</div>' +
          '<div style="display:flex;gap:6px;margin-top:3px;align-items:center">' +
            '<span style="background:' + (statutBg[fac.statut] || '#EAE4DA') + ';color:' + (statutColor[fac.statut] || '#5B6B64') + ';font-size:11px;font-weight:600;padding:2px 6px;border-radius:4px">' + (statutLabel[fac.statut] || '') + '</span>' +
            (estRapprochee ? '<span style="font-size:11px;color:#1B5E4B;background:#E7F2EC;font-weight:600;padding:2px 6px;border-radius:4px">🏦 Rapprochée</span>' : (aDesLiens ? '<span style="font-size:11px;color:#96751B;background:#E7F2EC;font-weight:600;padding:2px 6px;border-radius:4px">🏦 Partiel</span>' : '')) +
            (remarques.length ? '<span style="font-size:11px;color:#B23A2E;font-weight:600">📝 ' + remarques.length + ' remarque(s)</span>' : '') +
            '<span style="font-size:12px;font-weight:800;width:18px;height:18px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;background:' + (ctrl.lettre ? '#6E8F4E' : '#DDE3DA') + ';color:' + (ctrl.lettre ? '#fff' : '#66746D') + '">L</span>' +
            '<span style="font-size:12px;font-weight:800;width:18px;height:18px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;background:' + (ctrl.tva_verifie ? '#7C5CA6' : '#DDE3DA') + ';color:' + (ctrl.tva_verifie ? '#fff' : '#66746D') + '">T</span>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-voir-facture" onclick="voirFactureComptable(\'' + fac.id + '\')" title="Visualiser la facture" style="width:30px;height:30px;border-radius:8px;border:1.5px solid #CFE3E2;background:#E7F2EC;color:#1B5E4B;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit">👁️</button>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-rapprocher-facture-cpt" onclick="event.stopPropagation();ouvrirRapprochementDepuisFacture(\'' + fac.id + '\',\'facture\')" title="Rapprocher avec une transaction bancaire" style="width:30px;height:30px;border-radius:8px;border:none;background:' + (estRapprochee ? '#1B5E4B' : (aDesLiens ? '#E7F2EC' : '#EAE4DA')) + ';font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;color:' + (estRapprochee ? '#fff' : '#5B6B64') + '">🏦</button>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-lettr" data-facid="' + fac.id + '" data-lettre="' + (ctrl.lettre ? '1' : '0') + '" style="width:30px;height:30px;border-radius:8px;border:none;background:' + (ctrl.lettre ? '#6E8F4E' : '#EAE4DA') + ';font-size:13px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;color:' + (ctrl.lettre ? '#fff' : '#BFCBBF') + '">L</button>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-tva" data-facid="' + fac.id + '" data-tva="' + (ctrl.tva_verifie ? '1' : '0') + '" style="width:30px;height:30px;border-radius:8px;border:none;background:' + (ctrl.tva_verifie ? '#7C5CA6' : '#EAE4DA') + ';font-size:13px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;color:' + (ctrl.tva_verifie ? '#fff' : '#BFCBBF') + '">T</button>' +
        '</div>' +
      '</div>';
    }).join('') : '<div class="empty"><div class="empty-ico">🧾</div><div class="empty-title">Aucune facture</div></div>');
  if (list.dataset.clickBound !== '1') {
    list.dataset.clickBound = '1';
    list.addEventListener('click', function(e) {
      const row = e.target.closest('.fac-row-click');
      if (row) {
        const facId = row.dataset.fid;
        const fac = (CPT.currentFactures || []).find(function(f) { return String(f.id) === String(facId); });
        if (fac) {
          ouvrirPDFComptable(fac, CPT.currentProfil || {});
          setTimeout(function() { attacherControlsToViewer(facId); }, 300);
        }
        return;
      }
      const btnL = e.target.closest('.btn-lettr');
      if (btnL) { toggleLettrageRapide(btnL.dataset.facid, btnL); return; }
      const btnT = e.target.closest('.btn-tva');
      if (btnT) { toggleTVARapide(btnT.dataset.facid, btnT); return; }
      const btnFiltre = e.target.closest('.btn-filtre-cpt');
      if (btnFiltre) { appliquerFiltreCpt(btnFiltre.dataset.key, btnFiltre.dataset.val === 'true'); return; }
      const btnTous = e.target.closest('.btn-filtre-cpt-tous');
      if (btnTous) { CPT.filtres = {lettrage:null,tva:null,statut:null,remarque:null}; renderCptFactures(); return; }
    });
  }
}

async function toggleLettrageRapide(factureId, btn) {
  if (!verifierPermissionEcritureCabinet()) return;
  const isLettree = btn.dataset.lettre === '1';
  const nom = sb.user?.user_metadata?.nom || sb.user?.email?.split('@')[0] || 'Comptable';
  if (isLettree) {
    if (!confirm('Retirer le lettrage ?')) return;
    await sauvegarderControle(factureId, { lettre: false, lettre_at: null, lettre_par: null });
    btn.dataset.lettre = '0';
    btn.textContent = 'L'; btn.style.background = '#EAE4DA'; btn.style.color = '#BFCBBF';
  } else {
    await sauvegarderControle(factureId, { lettre: true, lettre_at: new Date().toISOString(), lettre_par: nom });
    btn.dataset.lettre = '1';
    btn.textContent = 'L'; btn.style.background = '#6E8F4E'; btn.style.color = '#fff';
  }
  ajouterHistorique(isLettree ? 'Lettrage retire — ' : 'Lettrage effectue — ', factureId);
  showToast('Lettrage mis a jour', 'success');
  const inv = CPT.entreprises.find(function(e) { return e.entreprise_id === CPT.currentEntrepriseId; });
  if (inv) { inv._etat = calculerEtat(inv); }
}
async function toggleTVARapide(factureId, btn) {
  if (!verifierPermissionEcritureCabinet()) return;
  const isTVA = btn.dataset.tva === '1';
  const nom = sb.user?.user_metadata?.nom || sb.user?.email?.split('@')[0] || 'Comptable';
  if (isTVA) {
    await sauvegarderControle(factureId, { tva_verifie: false, tva_verifie_at: null, tva_verifie_par: null });
    btn.dataset.tva = '0';
    btn.textContent = 'T'; btn.style.background = '#EAE4DA'; btn.style.color = '#BFCBBF';
  } else {
    await sauvegarderControle(factureId, { tva_verifie: true, tva_verifie_at: new Date().toISOString(), tva_verifie_par: nom });
    btn.dataset.tva = '1';
    btn.textContent = 'T'; btn.style.background = '#7C5CA6'; btn.style.color = '#fff';
  }
  ajouterHistorique(isTVA ? 'TVA non verifiee — ' : 'TVA verifiee — ', factureId);
  showToast('TVA mise a jour', 'success');
}

function renderCptAchats() {
  const list = el('cpt-ent-content');
  if (!list) return;
  let achats = CPT.currentAchats || [];
  if (CPT.filtres.moisAchats) { achats = achats.filter(function(a) { return (a.date_achat || '').substring(0, 7) === CPT.filtres.moisAchats; }); }
  if (CPT.filtres.statutAchat) { achats = achats.filter(function(a) { return a.statut === CPT.filtres.statutAchat; }); }
  if (CPT.filtres.rechercheFournisseur) { const q = CPT.filtres.rechercheFournisseur.toLowerCase(); achats = achats.filter(function(a) { return (a.fournisseur || '').toLowerCase().includes(q); }); }
  const statutBg = { payee: '#EEF3E4', attente: '#F7EFDC' };
  const statutColor = { payee: '#55702E', attente: '#B8860B' };
  const statutLabel = { payee: 'Payee', attente: 'En attente' };
  const totalAchats = achats.reduce(function(s, a) { return s + (Number(a.ttc) || 0); }, 0);
  const totalTvaAchats = achats.reduce(function(s, a) { return s + (Number(a.tva) || 0); }, 0);
  const filtreStatutHtml =
    '<div style="display:flex;gap:6px;padding:8px 16px;background:#fff;border-bottom:1px solid #EAE4DA;overflow-x:auto">' +
      ['', 'attente', 'payee'].map(function(s) {
        const label = s === '' ? 'Tous' : (statutLabel[s] || s);
        const actif = (CPT.filtres.statutAchat || '') === s;
        return '<button onclick="CPT.filtres.statutAchat=\'' + s + '\';renderCptAchats()" style="padding:5px 12px;border:none;border-radius:16px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit;background:' + (actif ? '#B23A2E' : '#EAE4DA') + ';color:' + (actif ? '#fff' : '#5B6B64') + '">' + label + '</button>';
      }).join('') +
    '</div>';
  if (!achats.length) {
    list.innerHTML =
      '<div style="padding:12px 16px;background:#F5E4E1"><span style="font-size:12px;color:#8E2E24;font-weight:600">Total achats : 0 MAD</span></div>' +
      creerFiltreMoisCpt('moisAchats', CPT.currentAchats, 'date_achat') +
      creerFiltreRechercheCpt('rechercheFournisseur', CPT.filtres.rechercheFournisseur, 'Rechercher un fournisseur...', 'renderCptAchats') +
      filtreStatutHtml +
      '<div class="empty"><div class="empty-ico">🛒</div><div class="empty-title">Aucun achat' + (CPT.filtres.moisAchats || CPT.filtres.statutAchat ? ' pour ce filtre' : '') + '</div></div>';
    return;
  }
  list.innerHTML =
    '<div style="padding:12px 16px;background:#F5E4E1;display:flex;justify-content:space-between;align-items:center">' +
      '<span style="font-size:12px;color:#8E2E24;font-weight:600">Total achats' + (CPT.filtres.moisAchats ? ' (' + CPT.filtres.moisAchats + ')' : '') + '</span>' +
      '<span style="font-size:15px;font-weight:800;color:#8E2E24">' + fmt(totalAchats) + ' MAD</span>' +
    '</div>' +
    '<div style="padding:6px 16px;background:#F5E4E1;font-size:12px;color:#8E2E24;border-bottom:1px solid #E0B6AC">dont TVA deductible : ' + fmt(totalTvaAchats) + ' MAD</div>' +
    creerFiltreMoisCpt('moisAchats', CPT.currentAchats, 'date_achat') +
    creerFiltreRechercheCpt('rechercheFournisseur', CPT.filtres.rechercheFournisseur, 'Rechercher un fournisseur...', 'renderCptAchats') +
    filtreStatutHtml +
    '<div style="display:grid;grid-template-columns:1fr 34px 34px 34px 34px;padding:8px 16px;background:#F8FAFC;border-bottom:1px solid #F5F6F1">' +
      '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#66746D">Achat</div>' +
      '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#66746D;text-align:center">Voir</div>' +
      '<div style="font-size:12px;font-weight:800;color:#1B5E4B;text-align:center">🏦</div>' +
      '<div style="font-size:12px;font-weight:800;color:#6E8F4E;text-align:center">L</div>' +
      '<div style="font-size:12px;font-weight:800;color:#7C5CA6;text-align:center">T</div>' +
    '</div>' +
    achats.map(function(a) {
      const ctrl = (CPT.currentControlesAchats || []).find(function(c) { return String(c.facture_id) === String(a.id); }) || {};
      // FIX (règle métier confirmée) : un achat rapproché TOTALEMENT est
      // un achat payé — distingue maintenant rapprochement partiel du
      // total, au lieu de traiter les deux pareil.
      const aDesLiens = (a.transactions_bancaires_liees || []).length > 0;
      const estRapprochee = a.statut === 'payee';
      return '<div style="display:grid;grid-template-columns:1fr 34px 34px 34px 34px;padding:12px 16px;border-bottom:1px solid #F5F6F1;align-items:center">' +
        '<div>' +
          '<div style="font-size:12px;font-weight:700">' + escapeHTML(a.fournisseur || '') + '</div>' +
          '<div style="font-size:12px;color:#5B6B64">' + (a.ref_fournisseur || '') + ' · ' + fmt(a.ttc || 0) + ' MAD · ' + (a.date_achat || '') + '</div>' +
          '<div style="display:flex;gap:6px;margin-top:3px;align-items:center">' +
            '<span style="background:' + (statutBg[a.statut] || '#EAE4DA') + ';color:' + (statutColor[a.statut] || '#5B6B64') + ';font-size:11px;font-weight:600;padding:2px 6px;border-radius:4px">' + (statutLabel[a.statut] || '') + '</span>' +
            (estRapprochee ? '<span style="font-size:11px;color:#1B5E4B;background:#E7F2EC;font-weight:600;padding:2px 6px;border-radius:4px">🏦 Rapprochée</span>' : (aDesLiens ? '<span style="font-size:11px;color:#96751B;background:#E7F2EC;font-weight:600;padding:2px 6px;border-radius:4px">🏦 Partiel</span>' : '')) +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-voir-achat" data-achatid="' + a.id + '" title="Visualiser l achat" style="width:30px;height:30px;border-radius:8px;border:1.5px solid #E0B6AC;background:#F5E4E1;color:#8E2E24;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit">👁️</button>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-rapprocher-achat-cpt" onclick="event.stopPropagation();ouvrirRapprochementDepuisFacture(\'' + a.id + '\',\'achat\')" title="Rapprocher avec une transaction bancaire" style="width:30px;height:30px;border-radius:8px;border:none;background:' + (estRapprochee ? '#1B5E4B' : (aDesLiens ? '#E7F2EC' : '#EAE4DA')) + ';font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;color:' + (estRapprochee ? '#fff' : '#5B6B64') + '">🏦</button>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-lettr-achat" data-achatid="' + a.id + '" data-lettre="' + (ctrl.lettre ? '1' : '0') + '" style="width:30px;height:30px;border-radius:8px;border:none;background:' + (ctrl.lettre ? '#6E8F4E' : '#EAE4DA') + ';font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;color:' + (ctrl.lettre ? '#fff' : '#BFCBBF') + '">L</button>' +
        '</div>' +
        '<div style="display:flex;justify-content:center">' +
          '<button class="btn-tva-achat" data-achatid="' + a.id + '" data-tva="' + (ctrl.tva_verifie ? '1' : '0') + '" style="width:30px;height:30px;border-radius:8px;border:none;background:' + (ctrl.tva_verifie ? '#7C5CA6' : '#EAE4DA') + ';font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;color:' + (ctrl.tva_verifie ? '#fff' : '#BFCBBF') + '">T</button>' +
        '</div>' +
      '</div>';
    }).join('');
  if (list.dataset.clickBoundAchat !== '1') {
    list.dataset.clickBoundAchat = '1';
    list.addEventListener('click', function(e) {
      const btnVoir = e.target.closest('.btn-voir-achat');
      if (btnVoir) { ouvrirAchatComptable(btnVoir.dataset.achatid); return; }
      const btnL = e.target.closest('.btn-lettr-achat');
      if (btnL) { toggleControleAchatRapide(btnL.dataset.achatid, 'lettre', btnL); return; }
      const btnT = e.target.closest('.btn-tva-achat');
      if (btnT) { toggleControleAchatRapide(btnT.dataset.achatid, 'tva_verifie', btnT); return; }
    });
  }
}

// NOUVEAU (retour utilisateur) : jusqu'ici, rien ne permettait jamais de
// marquer un achat comme "consulté" — contrairement aux factures (voir
// ouvrirFactureComptable), qui ont un vrai écran de détail déclenchant
// automatiquement cette case au premier affichage. Résultat concret :
// les achats restaient éternellement comptés dans "À contrôler" au
// tableau de bord, quoi que le comptable fasse. Ce nouvel écran suit
// exactement le même principe que celui des factures.
async function ouvrirAchatComptable(achatId) {
  const a = (CPT.currentAchats || []).find(function(x) { return String(x.id) === String(achatId); });
  if (!a) { showToast('❌ Achat introuvable', 'error'); return; }
  let ctrl = (CPT.currentControlesAchats || []).find(function(c) { return String(c.facture_id) === String(achatId); }) || {};
  if (!ctrl.consulte) {
    try {
      const resp = await fetch(SUPABASE_URL + '/rest/v1/rpc/toggle_controle_achat', {
        method: 'POST',
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_achat_id: String(achatId), p_entreprise_id: CPT.currentEntrepriseId, p_champ: 'consulte', p_valeur: true })
      });
      if (resp.ok) {
        const resultat = await resp.json();
        if (resultat) {
          ctrl = resultat;
          const local = (CPT.currentControlesAchats || []).find(function(c) { return String(c.facture_id) === String(achatId); });
          if (local) { Object.assign(local, resultat); } else { CPT.currentControlesAchats = CPT.currentControlesAchats || []; CPT.currentControlesAchats.push(resultat); }
          const inv = CPT.entreprises.find(function(e) { return e.entreprise_id === CPT.currentEntrepriseId; });
          if (inv) {
            const lc = (inv._controlesAchats || []).find(function(c) { return String(c.facture_id) === String(achatId); });
            if (lc) { Object.assign(lc, resultat); } else { inv._controlesAchats = inv._controlesAchats || []; inv._controlesAchats.push(resultat); }
            inv._etat = calculerEtat(inv);
          }
          const globalCtrl = (CPT.allControlesAchats || []).find(function(c) { return String(c.facture_id) === String(achatId); });
          if (globalCtrl) { Object.assign(globalCtrl, resultat); } else { CPT.allControlesAchats = CPT.allControlesAchats || []; CPT.allControlesAchats.push(resultat); }
        }
      }
      // Si la RPC refuse 'consulte' comme champ valide (pas encore mis à
      // jour côté base), on continue quand même — l'achat s'affiche
      // normalement, seul le comptage "À contrôler" restera imprécis
      // pour cet achat jusqu'à la mise à jour de la fonction SQL.
    } catch(e) { console.warn('ouvrirAchatComptable (consulte):', e); }
  }
  const overlay = document.createElement('div');
  overlay.id = 'achat-comptable-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9999;background:#F5F6F1;overflow-y:auto;font-family:inherit';
  overlay.innerHTML =
    '<div style="background:linear-gradient(135deg,#0F1F1A,#8E2E24);padding:14px 20px;display:flex;align-items:center;gap:12px;position:sticky;top:0;z-index:10">' +
      '<button class="close-achat-overlay" style="background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:8px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">←</button>' +
      '<div style="flex:1"><div style="font-size:14px;font-weight:700;color:#fff">' + escapeHTML(a.ref_fournisseur || 'Achat') + '</div><div style="font-size:12px;color:rgba(255,255,255,0.5)">' + escapeHTML(a.fournisseur || '') + '</div></div>' +
    '</div>' +
    '<div style="margin:14px;background:#fff;border-radius:14px;padding:14px;border:1px solid #DDE3DA">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:10px">' +
        '<div><div style="font-size:12px;color:#66746D">Date</div><div style="font-size:12px;font-weight:600">' + (a.date_achat || '') + '</div></div>' +
        '<div><div style="font-size:12px;color:#66746D">TTC</div><div style="font-size:18px;font-weight:800">' + fmt(a.ttc || 0) + ' MAD</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:8px">' +
        '<div style="flex:1;background:#F5F6F1;border-radius:8px;padding:8px;text-align:center"><div style="font-size:12px;color:#66746D">HT</div><div style="font-size:12px;font-weight:600">' + fmt(a.ht || 0) + '</div></div>' +
        '<div style="flex:1;background:#EDE6F0;border-radius:8px;padding:8px;text-align:center"><div style="font-size:12px;color:#7C5CA6">TVA</div><div style="font-size:12px;font-weight:600;color:#7C5CA6">' + fmt(a.tva || 0) + '</div></div>' +
      '</div>' +
    '</div>' +
    '<div style="margin:0 14px 14px;background:#fff;border-radius:14px;padding:14px;border:1px solid #DDE3DA">' +
      '<div style="font-size:13px;font-weight:700;margin-bottom:12px">Checklist</div>' +
      '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #EAE4DA">' +
        '<div><div style="font-size:12px;font-weight:600">Lettrage</div></div>' +
        '<button class="btn-lettr-achat-ov" data-achatid="' + a.id + '" data-lettre="' + (ctrl.lettre ? '1' : '0') + '" style="width:32px;height:32px;border-radius:8px;border:2px solid ' + (ctrl.lettre ? '#B8860B' : '#DDE3DA') + ';background:' + (ctrl.lettre ? '#F7EFDC' : '#fff') + ';font-size:16px;cursor:pointer;font-family:inherit">' + (ctrl.lettre ? '☑' : '☐') + '</button>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #EAE4DA">' +
        '<div><div style="font-size:12px;font-weight:600">TVA verifiee</div></div>' +
        '<button class="btn-tva-achat-ov" data-achatid="' + a.id + '" data-tva="' + (ctrl.tva_verifie ? '1' : '0') + '" style="width:32px;height:32px;border-radius:8px;border:2px solid ' + (ctrl.tva_verifie ? '#7C5CA6' : '#DDE3DA') + ';background:' + (ctrl.tva_verifie ? '#EDE6F0' : '#fff') + ';font-size:16px;cursor:pointer;font-family:inherit">' + (ctrl.tva_verifie ? '☑' : '☐') + '</button>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0">' +
        '<div><div style="font-size:12px;font-weight:600">Rapprochement bancaire</div><div style="font-size:12px;color:#66746D">' + ((a.transactions_bancaires_liees||[]).length ? (a.transactions_bancaires_liees||[]).length + ' transaction(s) liée(s)' : 'Aucune transaction liée') + '</div></div>' +
        '<button class="btn-rapprocher-achat-ov" onclick="ouvrirRapprochementDepuisFacture(\'' + a.id + '\',\'achat\')" style="padding:7px 12px;border-radius:8px;border:none;background:' + ((a.transactions_bancaires_liees||[]).length ? '#1B5E4B' : '#E7F2EC') + ';color:' + ((a.transactions_bancaires_liees||[]).length ? '#fff' : '#1B5E4B') + ';font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">🏦 Rapprocher</button>' +
      '</div>' +
    '</div>' +
    '<div style="height:40px"></div>';
  document.body.appendChild(overlay);
  overlay.querySelector('.close-achat-overlay').onclick = function() { overlay.remove(); };
  // FIX (autotest) : toggleControleAchatRapide() est asynchrone — sans
  // l'attendre, la mise à jour visuelle ci-dessous lisait l'ancienne
  // valeur (avant que le vrai changement soit connu), affichant parfois
  // l'état inverse de la réalité jusqu'au prochain rendu.
  const btnLOv = overlay.querySelector('.btn-lettr-achat-ov');
  if (btnLOv) btnLOv.onclick = async function() {
    await toggleControleAchatRapide(achatId, 'lettre', btnLOv);
    btnLOv.textContent = btnLOv.dataset.lettre === '1' ? '☑' : '☐';
    btnLOv.style.borderColor = btnLOv.dataset.lettre === '1' ? '#B8860B' : '#DDE3DA';
    btnLOv.style.background = btnLOv.dataset.lettre === '1' ? '#F7EFDC' : '#fff';
  };
  const btnTOv = overlay.querySelector('.btn-tva-achat-ov');
  if (btnTOv) btnTOv.onclick = async function() {
    await toggleControleAchatRapide(achatId, 'tva_verifie', btnTOv);
    btnTOv.textContent = btnTOv.dataset.tva === '1' ? '☑' : '☐';
    btnTOv.style.borderColor = btnTOv.dataset.tva === '1' ? '#7C5CA6' : '#DDE3DA';
    btnTOv.style.background = btnTOv.dataset.tva === '1' ? '#EDE6F0' : '#fff';
  };
}

async function toggleControleAchatRapide(achatId, champ, btn) {
  const cle = champ === 'lettre' ? 'lettre' : 'tva';
  const actuel = btn.dataset[cle] === '1';
  const nouvelleValeur = !actuel;
  try {
    const resp = await fetch(SUPABASE_URL + '/rest/v1/rpc/toggle_controle_achat', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_achat_id: String(achatId), p_entreprise_id: CPT.currentEntrepriseId, p_champ: champ, p_valeur: nouvelleValeur })
    });
    if (!resp.ok) { showToast('❌ Erreur lors de la mise a jour', 'error'); return; }
    const resultat = await resp.json();
    if (!resultat) return;
    btn.dataset[cle] = nouvelleValeur ? '1' : '0';
    if (champ === 'lettre') { btn.style.background = nouvelleValeur ? '#6E8F4E' : '#EAE4DA'; btn.style.color = nouvelleValeur ? '#fff' : '#BFCBBF'; }
    else { btn.style.background = nouvelleValeur ? '#7C5CA6' : '#EAE4DA'; btn.style.color = nouvelleValeur ? '#fff' : '#BFCBBF'; }
    const local = (CPT.currentControlesAchats || []).find(function(c) { return String(c.facture_id) === String(achatId); });
    if (local) { Object.assign(local, resultat); }
    else { CPT.currentControlesAchats = CPT.currentControlesAchats || []; CPT.currentControlesAchats.push(resultat); }
    showToast(champ === 'lettre' ? 'Lettrage mis a jour' : 'TVA mise a jour', 'success');
  } catch(e) { showToast('❌ Erreur lors de la mise a jour', 'error'); }
}

function renderCptDevis() {
  const list = el('cpt-ent-content');
  if (!list) return;
  const d = CPT.currentDevis || [];
  if (!d.length) { list.innerHTML = '<div class="empty"><div class="empty-ico">📝</div><div class="empty-title">Aucun devis</div></div>'; return; }
  const statutColor = { envoye: '#B8860B', accepte: '#6E8F4E', refuse: '#B23A2E', brouillon: '#66746D' };
  const statutLabel = { envoye: 'Envoye', accepte: 'Accepte', refuse: 'Refuse', brouillon: 'Brouillon' };
  list.innerHTML = d.map(function(dv) {
    return '<div style="padding:14px 16px;border-bottom:1px solid #F5F6F1">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px">' +
        '<span style="font-size:13px;font-weight:700">' + escapeHTML(dv.ref || '') + '</span>' +
        '<span style="font-size:13px;font-weight:700">' + fmt(dv.ttc || 0) + ' MAD</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between">' +
        '<span style="font-size:12px;color:#5B6B64">' + escapeHTML(dv.client || '') + ' · ' + (dv.date_emission || '') + '</span>' +
        '<span style="font-size:12px;font-weight:600;color:' + (statutColor[dv.statut] || '#5B6B64') + '">' + (statutLabel[dv.statut] || dv.statut || '') + '</span>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderCptTVA() {
  const list = el('cpt-ent-content');
  if (!list) return;
  const f = CPT.currentFactures || [];
  const byMonth = {};
  f.filter(function(x) { return x.statut === 'payee'; }).forEach(function(fac) {
    const key = (fac.date_emission || '').substring(0, 7);
    if (!key) return;
    if (!byMonth[key]) byMonth[key] = { ht: 0, tva: 0, ttc: 0, count: 0, tvaAchats: 0, achatsCount: 0 };
    byMonth[key].ht += Number(fac.ht) || 0;
    byMonth[key].tva += Number(fac.tva) || 0;
    byMonth[key].ttc += Number(fac.ttc) || 0;
    byMonth[key].count++;
  });
  const achats = CPT.currentAchats || [];
  achats.filter(function(x) { return x.statut === 'payee'; }).forEach(function(a) {
    const key = (a.date_achat || '').substring(0, 7);
    if (!key) return;
    if (!byMonth[key]) byMonth[key] = { ht: 0, tva: 0, ttc: 0, count: 0, tvaAchats: 0, achatsCount: 0 };
    byMonth[key].tvaAchats += Number(a.tva) || 0;
    byMonth[key].achatsCount++;
  });
  const totalTVACollectee = Object.values(byMonth).reduce(function(s, m) { return s + m.tva; }, 0);
  const totalTVADeductible = Object.values(byMonth).reduce(function(s, m) { return s + m.tvaAchats; }, 0);
  const totalTVANette = totalTVACollectee - totalTVADeductible;
  list.innerHTML = '<div style="padding:16px">' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">' +
      '<div style="background:#EDE6F0;border-radius:12px;padding:12px">' +
        '<div style="font-size:12px;font-weight:600;color:#7C5CA6">TVA collectee</div>' +
        '<div style="font-size:16px;font-weight:800;color:#7C5CA6">' + fmt(totalTVACollectee) + ' MAD</div>' +
      '</div>' +
      '<div style="background:#F5E4E1;border-radius:12px;padding:12px">' +
        '<div style="font-size:12px;font-weight:600;color:#B23A2E">TVA deductible (achats)</div>' +
        '<div style="font-size:16px;font-weight:800;color:#B23A2E">' + fmt(totalTVADeductible) + ' MAD</div>' +
      '</div>' +
    '</div>' +
    '<div style="background:#0F1F1A;border-radius:12px;padding:14px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center">' +
      '<div style="font-size:12px;font-weight:600;color:#fff">TVA nette a payer</div>' +
      '<div style="font-size:20px;font-weight:800;color:' + (totalTVANette >= 0 ? '#9CBB7A' : '#D98177') + '">' + fmt(totalTVANette) + ' MAD</div>' +
    '</div>' +
    Object.keys(byMonth).sort().reverse().map(function(m) {
      const d = byMonth[m];
      const net = d.tva - d.tvaAchats;
      return '<div style="padding:12px 0;border-bottom:1px solid #EAE4DA">' +
        '<div style="display:flex;justify-content:space-between">' +
          '<div><div style="font-size:12px;font-weight:600">' + m + '</div><div style="font-size:12px;color:#66746D">' + d.count + ' facture(s) · ' + d.achatsCount + ' achat(s)</div></div>' +
          '<div style="text-align:right"><div style="font-size:12px;color:#5B6B64">Collectee: ' + fmt(d.tva) + ' · Deductible: ' + fmt(d.tvaAchats) + '</div><div style="font-size:13px;font-weight:700;color:' + (net >= 0 ? '#7C5CA6' : '#B23A2E') + '">Nette: ' + fmt(net) + ' MAD</div></div>' +
        '</div>' +
      '</div>';
    }).join('') +
    '<div style="display:flex;gap:8px;margin-top:16px">' +
        '<button onclick="declarerTVAMois()" style="flex:1;padding:12px;background:#6E8F4E;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">✅ Declarer TVA du mois</button>' +
        '<button onclick="exportCptTVA()" style="flex:1;padding:12px;background:#7C5CA6;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">📥 Export CSV</button>' +
      '</div>' +
    '<button onclick="typeof exporterEcrituresComptables===\'function\' && exporterEcrituresComptables(CPT.currentFactures, CPT.currentAchats, CPT.currentPaiements, CPT.currentProfil, {caisse: CPT.currentCaisse || [], avoirs: CPT.currentAvoirs || []})" style="width:100%;margin-top:8px;padding:12px;background:#0F1F1A;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">📤 Export comptable (plan comptable marocain)</button>' +
  '</div>';
}

CPT.extraction = { type: 'factures', mois: '', statut: '' };

function renderCptExtraction() {
  const list = el('cpt-ent-content');
  if (!list) return;
  const ex = CPT.extraction;
  const source = ex.type === 'factures' ? (CPT.currentFactures||[]) : ex.type === 'achats' ? (CPT.currentAchats||[]) : (CPT.currentDevis||[]);
  const champDate = ex.type === 'achats' ? 'date_achat' : 'date_emission';
  const moisDisponibles = Array.from(new Set(source.map(function(d) { return (d[champDate]||'').substring(0,7); }).filter(Boolean))).sort().reverse();
  list.innerHTML = '<div style="padding:16px">' +
    '<div style="font-size:13px;font-weight:700;margin-bottom:12px">📤 Extraction CSV</div>' +
    '<div class="f-lbl">Type de document</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:12px">' +
      [['factures','Ventes'],['achats','Achats'],['devis','Devis']].map(function(t) {
        const actif = ex.type === t[0];
        return '<button onclick="CPT.extraction.type=\'' + t[0] + '\';renderCptExtraction()" style="flex:1;padding:8px;border:none;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;background:' + (actif?'#1B5E4B':'#EAE4DA') + ';color:' + (actif?'#fff':'#5B6B64') + '">' + t[1] + '</button>';
      }).join('') +
    '</div>' +
    '<div class="f-lbl">Mois</div>' +
    '<select onchange="CPT.extraction.mois=this.value;renderCptExtraction()" style="width:100%;padding:8px;border:1.5px solid #DDE3DA;border-radius:8px;font-size:12px;font-family:inherit;background:#F5F6F1;margin-bottom:12px">' +
      '<option value="">Tous les mois</option>' +
      moisDisponibles.map(function(m) { return '<option value="' + m + '"' + (m===ex.mois?' selected':'') + '>' + m + '</option>'; }).join('') +
    '</select>' +
    (ex.type !== 'devis' ? (
      '<div class="f-lbl">Statut</div>' +
      '<select onchange="CPT.extraction.statut=this.value;renderCptExtraction()" style="width:100%;padding:8px;border:1.5px solid #DDE3DA;border-radius:8px;font-size:12px;font-family:inherit;background:#F5F6F1;margin-bottom:12px">' +
        '<option value="">Tous les statuts</option>' +
        (ex.type === 'factures'
          ? ['envoyee','attente','payee','retard','annulee'].map(function(s){return '<option value="'+s+'"'+(s===ex.statut?' selected':'')+'>'+({envoyee:'Envoyee',attente:'En attente',payee:'Payee',retard:'En retard',annulee:'Annulee'}[s])+'</option>';}).join('')
          : ['attente','payee'].map(function(s){return '<option value="'+s+'"'+(s===ex.statut?' selected':'')+'>'+({attente:'En attente',payee:'Payee'}[s])+'</option>';}).join('')
        ) +
      '</select>'
    ) : '') +
    '<div style="background:#F5F6F1;border-radius:10px;padding:12px;margin-bottom:14px;font-size:12px;color:#5B6B64">' + calculerApercuExtractionCpt() + ' ligne(s) correspondent a ce filtre</div>' +
    '<button onclick="extraireCSVCpt()" style="width:100%;padding:12px;background:#0F1F1A;color:#fff;border:none;border-radius:12px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">📥 Extraire le CSV</button>' +
  '</div>';
}
function _filtrerExtractionCpt() {
  const ex = CPT.extraction;
  const source = ex.type === 'factures' ? (CPT.currentFactures||[]) : ex.type === 'achats' ? (CPT.currentAchats||[]) : (CPT.currentDevis||[]);
  const champDate = ex.type === 'achats' ? 'date_achat' : 'date_emission';
  return source.filter(function(d) {
    if (ex.mois && (d[champDate]||'').substring(0,7) !== ex.mois) return false;
    if (ex.statut && d.statut !== ex.statut) return false;
    return true;
  });
}
function calculerApercuExtractionCpt() { return _filtrerExtractionCpt().length; }
function extraireCSVCpt() {
  const ex = CPT.extraction;
  const lignes = _filtrerExtractionCpt();
  if (!lignes.length) { showToast('Aucune ligne a extraire', 'error'); return; }
  let headers, rows;
  if (ex.type === 'factures') {
    headers = ['Reference','Client','Date','Echeance','HT','TVA','TTC','Statut'];
    rows = lignes.map(function(f) { return [f.ref, f.client, f.date_emission, f.echeance||'', (f.ht||0).toFixed(2), (f.tva||0).toFixed(2), (f.ttc||0).toFixed(2), f.statut]; });
  } else if (ex.type === 'achats') {
    headers = ['Fournisseur','Reference','Date','HT','TVA','TTC','Statut'];
    rows = lignes.map(function(a) { return [a.fournisseur, a.ref_fournisseur||'', a.date_achat, (a.ht||0).toFixed(2), (a.tva||0).toFixed(2), (a.ttc||0).toFixed(2), a.statut]; });
  } else {
    headers = ['Reference','Client','Date','Validite','HT','TVA','TTC','Statut'];
    rows = lignes.map(function(d) { return [d.ref, d.client, d.date_emission, d.validite||'', (d.ht||0).toFixed(2), (d.tva||0).toFixed(2), (d.ttc||0).toFixed(2), d.statut]; });
  }
  const csv = [headers].concat(rows).map(function(r) { return r.map(function(v) { return '"' + String(v==null?'':v).replace(/"/g,'""') + '"'; }).join(','); }).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const nomEnt = (CPT.currentProfil?.raison || 'entreprise').replace(/\s+/g,'_');
  a.download = ex.type + '_' + nomEnt + (ex.mois ? '_'+ex.mois : '') + '.csv';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
  showToast('✅ CSV extrait (' + lignes.length + ' ligne(s))', 'success');
}

function renderCptDocuments() {
  const list = el('cpt-ent-content');
  if (!list) return;
  const bcs = CPT.currentBonsCommande || [];
  const bls = CPT.currentBonsLivraison || [];
  const statutLabelBC = { brouillon: 'Brouillon', envoye: 'Envoye', confirme: '✅ Confirme', refuse: '❌ Refuse' };
  const statutColorBC = { brouillon: '#66746D', envoye: '#B8860B', confirme: '#6E8F4E', refuse: '#B23A2E' };
  list.innerHTML =
    '<div style="padding:10px 16px;font-size:12px;font-weight:700;color:#66746D;text-transform:uppercase">📋 Bons de commande (' + bcs.length + ')</div>' +
    (bcs.length ? bcs.map(function(bc) {
      const ht = (typeof bc.lignes === 'string' ? JSON.parse(bc.lignes || '[]') : (bc.lignes||[])).reduce(function(s,l){return s+(l.qte||1)*(l.pu||0);},0);
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #F5F6F1">' +
        '<div><div style="font-size:12px;font-weight:700">' + escapeHTML(bc.fournisseur||'') + '</div><div style="font-size:12px;color:#66746D">' + (bc.ref||'') + ' · ' + (bc.date_commande||'') + '</div></div>' +
        '<div style="text-align:right"><div style="font-size:12px;font-weight:700">' + fmt(ht*1.2) + ' MAD</div><div style="font-size:12px;font-weight:600;color:' + (statutColorBC[bc.statut]||'#66746D') + '">' + (statutLabelBC[bc.statut]||bc.statut) + '</div></div>' +
      '</div>';
    }).join('') : '<div style="text-align:center;padding:16px;color:#66746D;font-size:12px">Aucun bon de commande</div>') +
    '<div style="padding:14px 16px 10px;font-size:12px;font-weight:700;color:#66746D;text-transform:uppercase">📦 Bons de livraison (' + bls.length + ')</div>' +
    (bls.length ? bls.map(function(bl) {
      const facture = bl.facture_id ? (CPT.currentFactures || []).find(function(f) { return f.id === bl.facture_id; }) : null;
      return '<div style="padding:12px 16px;border-bottom:1px solid #F5F6F1">' +
        '<div style="font-size:12px;font-weight:700">' + escapeHTML(bl.client||'') + '</div>' +
        '<div style="font-size:12px;color:#66746D">' + (bl.ref||'') + ' · ' + (bl.date_livraison||'') + (facture ? ' · 🔗 ' + escapeHTML(facture.ref) : '') + '</div>' +
      '</div>';
    }).join('') : '<div style="text-align:center;padding:16px;color:#66746D;font-size:12px">Aucun bon de livraison</div>');
}

function renderCptInfos() {
  const list = el('cpt-ent-content');
  if (!list) return;
  const p = CPT.currentProfil || {};
  const fields = [
    ['Secteur', p.secteur], ['Forme juridique', p.forme], ['RC', p.rc],
    ['Identifiant fiscal', p.identifiant_fiscal], ['ICE', p.ice],
    ['Patente', p.patente], ['CNSS', p.cnss],
    ['Adresse', p.adresse ? p.adresse + (p.ville ? ', ' + p.ville : '') : null],
    ['Tel', p.tel], ['Email', p.email],
    ['Banque', p.banque], ['RIB', p.rib],
  ].filter(function(x) { return x[1]; });
  list.innerHTML = '<div style="padding:16px">' +
    '<div style="background:#fff;border-radius:16px;border:1px solid #DDE3DA;padding:16px;margin-bottom:16px">' +
      '<div style="font-size:16px;font-weight:700;margin-bottom:14px">' + escapeHTML(p.raison || '—') + '</div>' +
      fields.map(function(x) {
        return '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #F5F6F1;font-size:12px">' +
          '<span style="color:#5B6B64">' + x[0] + '</span>' +
          '<span style="font-weight:600">' + escapeHTML(String(x[1])) + '</span>' +
        '</div>';
      }).join('') +
    '</div>' +
    '<button onclick="retirerEntrepriseComptable(' + valeurPourOnclick((CPT.entreprises.find(function(e){return e.entreprise_id===CPT.currentEntrepriseId;})||{}).id) + ',' + valeurPourOnclick(p.raison||'cette entreprise') + ')" style="width:100%;padding:12px;background:none;color:#B23A2E;border:1px solid #F5E4E1;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">✕ Retirer cette entreprise</button>' +
  '</div>';
}

function exportCptTVA() {
  const f = CPT.currentFactures || [];
  const p = CPT.currentProfil || {};
  const payees = f.filter(function(x) { return x.statut === 'payee'; });
  if (!payees.length) { showToast('Aucune facture payee', 'error'); return; }
  const headers = ['Mois', 'Reference', 'Client', 'HT', 'TVA', 'TTC'];
  const rows = payees.map(function(fac) {
    return [(fac.date_emission || '').substring(0, 7), fac.ref || '', fac.client || '',
      (Number(fac.ht) || 0).toFixed(2), (Number(fac.tva) || 0).toFixed(2), (Number(fac.ttc) || 0).toFixed(2)];
  });
  const csv = [headers].concat(rows).map(function(r) { return r.map(function(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tva_' + (p.raison || 'entreprise').replace(/\s+/g, '_') + '_' + new Date().toISOString().split('T')[0] + '.csv';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
  showToast('✅ Export TVA telecharge !', 'success');
}

function quitterComptable() { if (confirm('Se deconnecter ?')) { sb.logout(); goScreen('auth'); } }

async function renderVueATraiter() {
  const list = el('cpt-ent-content');
  if (!list) return;
  const items = [];
  CPT.entreprises.forEach(function(inv) {
    const p = inv.profil || {};
    const facs = inv._factures || [];
    const ctrls = inv._controles || [];
    const rems = inv._remarques || [];
    const nomAffiche = p.raison || inv.entreprise_email || 'Entreprise';
    const lettresIds = ctrls.filter(function(c) { return c.lettre; }).map(function(c) { return String(c.facture_id); });
    const nonLettrees = facs.filter(function(f) { return !lettresIds.includes(String(f.id)); });
    if (nonLettrees.length) { items.push({ entreprise: nomAffiche, type: 'lettrage', count: nonLettrees.length, eid: inv.entreprise_id, label: nonLettrees.length + ' facture(s) non lettree(s)', color: '#B8860B', bg: '#F7EFDC' }); }
    const tvaIds = ctrls.filter(function(c) { return c.tva_verifie; }).map(function(c) { return String(c.facture_id); });
    const tvaKo = facs.filter(function(f) { return !tvaIds.includes(String(f.id)); });
    if (tvaKo.length) { items.push({ entreprise: nomAffiche, type: 'tva', count: tvaKo.length, eid: inv.entreprise_id, label: tvaKo.length + ' TVA non verifiee(s)', color: '#7C5CA6', bg: '#EDE6F0' }); }
    const remsOuvertes = rems.filter(function(r) { return r.statut === 'ouverte'; });
    if (remsOuvertes.length) { items.push({ entreprise: nomAffiche, type: 'remarque', count: remsOuvertes.length, eid: inv.entreprise_id, label: remsOuvertes.length + ' remarque(s) ouverte(s)', color: '#B23A2E', bg: '#F5E4E1' }); }
  });
  const totalLettrage = items.filter(function(i) { return i.type === 'lettrage'; }).reduce(function(s, i) { return s + i.count; }, 0);
  const totalTVA = items.filter(function(i) { return i.type === 'tva'; }).reduce(function(s, i) { return s + i.count; }, 0);
  const totalRem = items.filter(function(i) { return i.type === 'remarque'; }).reduce(function(s, i) { return s + i.count; }, 0);
  list.innerHTML =
    '<div style="padding:16px">' +
      '<div style="font-size:14px;font-weight:700;color:#14241F;margin-bottom:12px">📥 A traiter</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:20px">' +
        '<div style="background:#F7EFDC;border-radius:12px;padding:12px;text-align:center"><div style="font-size:22px;font-weight:800;color:#B8860B">' + totalLettrage + '</div><div style="font-size:12px;color:#B8860B">Non lettrées</div></div>' +
        '<div style="background:#EDE6F0;border-radius:12px;padding:12px;text-align:center"><div style="font-size:22px;font-weight:800;color:#7C5CA6">' + totalTVA + '</div><div style="font-size:12px;color:#7C5CA6">TVA à vérifier</div></div>' +
        '<div style="background:#F5E4E1;border-radius:12px;padding:12px;text-align:center"><div style="font-size:22px;font-weight:800;color:#B23A2E">' + totalRem + '</div><div style="font-size:12px;color:#B23A2E">Remarques</div></div>' +
      '</div>' +
      (items.length ?
        '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#66746D;margin-bottom:10px">Par entreprise</div>' +
        items.map(function(item) {
          return '<div style="background:#fff;border-radius:12px;padding:14px;border:1px solid ' + item.bg.replace('F', 'E') + ';margin-bottom:8px;display:flex;align-items:center;justify-content:space-between">' +
            '<div><div style="font-size:12px;font-weight:700">' + escapeHTML(item.entreprise) + '</div><div style="font-size:12px;color:' + item.color + ';font-weight:600;margin-top:2px">' + item.label + '</div></div>' +
            '<button data-eid="' + item.eid + '" data-filtre="' + item.type + '" class="btn-voir-ent" style="background:' + item.bg + ';color:' + item.color + ';border:none;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">Voir →</button>' +
          '</div>';
        }).join('') :
        '<div style="text-align:center;padding:40px;color:#66746D"><div style="font-size:40px;margin-bottom:12px">✅</div><div style="font-size:14px;font-weight:600">Tout est a jour !</div></div>'
      ) +
    '</div>';
  if (list.dataset.clickBound !== '1') {
    list.dataset.clickBound = '1';
    list.addEventListener('click', function(e) {
      const btn = e.target.closest('.btn-voir-ent');
      if (btn) {
        const eid = btn.dataset.eid;
        const filtre = btn.dataset.filtre;
        ouvrirEntreprise(eid).then(function() {
          CPT.filtres = { lettrage: filtre === 'lettrage' ? false : null, tva: filtre === 'tva' ? false : null, remarque: filtre === 'remarque' || null };
          setTimeout(renderCptFactures, 300);
        });
      }
    });
  }
}

function ajouterHistorique(action, factureId) {
  if (!CPT.historique) CPT.historique = [];
  const fac = (CPT.currentFactures || []).find(function(f) { return String(f.id) === String(factureId); });
  const ref = fac ? fac.ref : factureId;
  const nom = sb.user?.user_metadata?.nom || sb.user?.email?.split('@')[0] || 'Comptable';
  CPT.historique.unshift({
    date: new Date().toLocaleDateString('fr-FR') + ' a ' + new Date().toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'}),
    action: action + ref,
    comptable: nom
  });
  if (CPT.historique.length > 100) CPT.historique = CPT.historique.slice(0, 100);
}

function renderHistorique() {
  const list = el('cpt-ent-content');
  if (!list) return;
  const hist = CPT.historique || [];
  list.innerHTML = '<div style="padding:16px">' +
    '<div style="font-size:14px;font-weight:700;color:#14241F;margin-bottom:14px">📋 Historique des actions</div>' +
    (hist.length ? hist.map(function(h) {
      return '<div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #F5F6F1;align-items:flex-start">' +
        '<div style="width:6px;height:6px;border-radius:50%;background:#1B5E4B;margin-top:5px;flex-shrink:0"></div>' +
        '<div><div style="font-size:12px;font-weight:600;color:#14241F">' + escapeHTML(h.action) + '</div><div style="font-size:12px;color:#66746D;margin-top:2px">' + h.date + ' · ' + escapeHTML(h.comptable) + '</div></div>' +
      '</div>';
    }).join('') : '<div style="text-align:center;color:#66746D;padding:40px">Aucune action enregistree</div>') +
  '</div>';
}

CPT.triActuel = 'action';

async function retirerEntrepriseComptable(invitationId, nomEntreprise) {
  if (!confirm('Retirer "' + nomEntreprise + '" de votre portefeuille ? Vous perdrez l acces a ses documents.')) return;
  try {
    const resp = await fetch(SUPABASE_URL + '/rest/v1/rpc/retirer_entreprise_comptable', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_invitation_id: invitationId })
    });
    if (!resp.ok) {
      const erreur = await resp.json().catch(function() { return {}; });
      showToast('❌ ' + (erreur.message || 'Erreur lors du retrait'), 'error');
      return;
    }
    CPT.entreprises = (CPT.entreprises || []).filter(function(e) { return e.id !== invitationId; });
    renderListeEntreprises();
    showToast('✅ ' + nomEntreprise + ' retiree', 'success');
    goScreen('comptable', null);
  } catch(e) { showToast('Erreur: ' + e.message, 'error'); }
}

function trierEntreprises(critere) {
  CPT.triActuel = critere;
  const sorted = CPT.entreprises.slice().sort(function(a, b) {
    const etatOrder = { rouge: 0, orange: 1, vert: 2 };
    if (critere === 'action') return (etatOrder[a._etat] || 2) - (etatOrder[b._etat] || 2);
    if (critere === 'lettrage') { const txA = txLettrage(a); const txB = txLettrage(b); return txA - txB; }
    if (critere === 'tva') { const txA = txTVA(a); const txB = txTVA(b); return txA - txB; }
    if (critere === 'nom') return (a.profil?.raison || a.entreprise_email || '').localeCompare(b.profil?.raison || b.entreprise_email || '');
    return 0;
  });
  CPT.entreprises = sorted;
  renderListeEntreprises();
}

// FIX (correctif - grand audit): txLettrage()/txTVA() ne comptaient que
// les factures de vente (inv._factures/inv._controles), alors que le tri
// s'appuie dessus pour classer "par lettrage"/"par TVA" - incoherent avec
// calculerEtat() et les cartes affichees, qui incluent deja les achats
// depuis un correctif precedent. Sans ce correctif, trier "par lettrage"
// classait les entreprises sur un pourcentage different de celui
// reellement affiche sur leur carte.
function txLettrage(inv) {
  const f = inv._factures || []; const a = inv._achats || [];
  const c = inv._controles || []; const cA = inv._controlesAchats || [];
  const total = f.length + a.length;
  if (!total) return 1;
  const lettres = c.filter(function(x){return x.lettre;}).length + cA.filter(function(x){return x.lettre;}).length;
  return lettres / total;
}
function txTVA(inv) {
  const f = inv._factures || []; const a = inv._achats || [];
  const c = inv._controles || []; const cA = inv._controlesAchats || [];
  const total = f.length + a.length;
  if (!total) return 1;
  const tvaOk = c.filter(function(x){return x.tva_verifie;}).length + cA.filter(function(x){return x.tva_verifie;}).length;
  return tvaOk / total;
}

async function ouvrirGestionEntreprises() {
  if (!verifierPermissionEcritureCabinet()) return;
  const email = sb.user?.email;
  if (!email) return;
  let invites = [];
  try {
    invites = await fetch(
      SUPABASE_URL + '/rest/v1/invitations_comptable?comptable_email=eq.' + encodeURIComponent(email.toLowerCase()) + '&order=created_at.desc&select=*',
      { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }
    ).then(function(r) { return r.json(); }) || [];
  } catch(e) {}
  const overlay = document.createElement('div');
  overlay.id = 'gestion-ent-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9999;background:rgba(0,0,0,0.7);display:flex;align-items:flex-end';
  const box = document.createElement('div');
  box.style.cssText = 'background:#fff;border-radius:20px 20px 0 0;padding:24px;width:100%;max-height:85vh;overflow-y:auto';
  const statutColor = { en_attente:'#B8860B', acceptee:'#6E8F4E', refusee:'#B23A2E', revoquee:'#66746D', archivee:'#66746D' };
  const statutLabel = { en_attente:'⏳ En attente', acceptee:'✅ Active', refusee:'❌ Refusee', revoquee:'🚫 Revoquee', archivee:'📦 Archivee' };
  box.innerHTML = '<div style="width:40px;height:4px;background:#DDE3DA;border-radius:2px;margin:0 auto 20px"></div>' +
    '<div style="font-size:17px;font-weight:700;margin-bottom:16px">🏢 Mes entreprises</div>' +
    '<div style="background:#E7F2EC;border-radius:14px;padding:16px;margin-bottom:16px">' +
      '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#1B5E4B;margin-bottom:10px">Inviter une entreprise</div>' +
      '<input id="invite-ent-email" style="width:100%;padding:10px;border:1.5px solid #E8D9AE;border-radius:10px;font-size:13px;font-family:inherit;box-sizing:border-box;margin-bottom:8px" type="text" placeholder="Lien Tafir, nom de l entreprise, ou email">' +
      '<button id="btn-send-invite-ent" style="width:100%;padding:11px;background:#1B5E4B;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">📧 Envoyer l invitation</button>' +
    '</div>' +
    '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#66746D;margin-bottom:10px">Portefeuille (' + invites.length + ')</div>' +
    invites.map(function(inv) {
      const nomAffiche = nomEntreprise(inv.entreprise_id, inv.entreprise_email);
      return '<div style="background:#fff;border-radius:12px;border:1px solid #EAE4DA;padding:14px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center">' +
        '<div><div style="font-size:13px;font-weight:600">' + escapeHTML(nomAffiche) + '</div><div style="font-size:12px;margin-top:2px;color:' + (statutColor[inv.statut] || '#5B6B64') + ';font-weight:600">' + (statutLabel[inv.statut] || inv.statut) + '</div></div>' +
        (inv.statut === 'acceptee' ?
          '<button data-inv="' + inv.id + '" data-action="archiver" class="btn-inv-action" style="background:#EAE4DA;color:#5B6B64;border:none;border-radius:8px;padding:6px 10px;font-size:12px;cursor:pointer;font-family:inherit">Archiver</button>' :
          inv.statut === 'en_attente' ?
          '<button data-inv="' + inv.id + '" data-action="revoquer" class="btn-inv-action" style="background:#F5E4E1;color:#B23A2E;border:none;border-radius:8px;padding:6px 10px;font-size:12px;cursor:pointer;font-family:inherit">Annuler</button>' : ''
        ) +
      '</div>';
    }).join('') +
    '<button id="btn-close-gestion" style="width:100%;margin-top:12px;padding:12px;background:#EAE4DA;color:#5B6B64;border:none;border-radius:10px;font-size:13px;cursor:pointer;font-family:inherit">Fermer</button>';
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  document.getElementById('btn-close-gestion').onclick = function() { overlay.remove(); };
  document.getElementById('btn-send-invite-ent').onclick = function() { envoyerInvitationEntreprise(); };
  box.addEventListener('click', function(e) {
    const btn = e.target.closest('.btn-inv-action');
    if (btn) {
      const action = btn.dataset.action;
      const invId = btn.dataset.inv;
      if (action === 'archiver' && confirm('Archiver cette entreprise ?')) { mettreAJourInvitation(invId, 'archivee'); }
      else if (action === 'revoquer' && confirm('Annuler cette invitation ?')) { mettreAJourInvitation(invId, 'revoquee'); }
    }
  });
}

async function envoyerInvitationEntreprise() {
  const saisie = (document.getElementById('invite-ent-email')?.value || '').trim();
  if (!saisie) { showToast('Renseignez un lien, un nom, ou un email', 'error'); return; }
  const emailCpt = sb.user?.email;
  let emailEnt = null;
  if (saisie.includes('@') && !saisie.includes('http') && !saisie.includes('?')) {
    emailEnt = saisie.toLowerCase();
  } else if (saisie.includes('http') || saisie.includes('?profil=') || saisie.includes('?portail=')) {
    try {
      const url = new URL(saisie.startsWith('http') ? saisie : 'https://x.com?' + saisie);
      const idUnique = url.searchParams.get('profil') || url.searchParams.get('portail');
      if (idUnique) {
        const r = await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise?id_unique=eq.' + encodeURIComponent(idUnique) + '&select=email', {
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token }
        });
        const data = (await r.json()) || [];
        emailEnt = data[0]?.email || null;
      }
    } catch(eLien) {}
    if (!emailEnt) { showToast('Lien invalide ou entreprise introuvable', 'error'); return; }
  } else {
    try {
      const r = await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise?raison=ilike.*' + encodeURIComponent(saisie) + '*&select=email,raison&limit=1', {
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token }
      });
      const data = (await r.json()) || [];
      emailEnt = data[0]?.email || null;
    } catch(eNom) {}
    if (!emailEnt) { showToast('Aucune entreprise trouvee avec ce nom — essayez son email ou son lien Tafir', 'error'); return; }
  }
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/invitations_comptable', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ comptable_email: emailCpt, entreprise_email: emailEnt, statut: 'en_attente', sens: 'comptable_vers_entreprise' })
    });
    if (r.ok || r.status === 201) {
      const inviteUrl = window.location.origin + window.location.pathname + '?invite_cpt=' + encodeURIComponent(emailCpt) + '&pour=' + encodeURIComponent(emailEnt);
      if (navigator.share) {
        try { await navigator.share({ title: 'Invitation Tafir', text: 'Invitation comptable Tafir: ' + inviteUrl }); }
        catch(e2) { navigator.clipboard?.writeText(inviteUrl); }
      } else { navigator.clipboard?.writeText(inviteUrl); }
      showToast('✅ Invitation envoyee !', 'success');
      document.getElementById('gestion-ent-overlay')?.remove();
    }
  } catch(e) { showToast('Erreur: ' + e.message, 'error'); }
}

async function mettreAJourInvitation(invId, statut) {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/changer_statut_invitation', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_invitation_id: invId, p_statut: statut })
    });
    if (!r.ok) { showToast('❌ Erreur lors de la mise a jour', 'error'); return; }
    showToast('Mis a jour', 'success');
    document.getElementById('gestion-ent-overlay')?.remove();
    await loadComptableApp();
  } catch(e) { showToast('Erreur', 'error'); }
}

function _cptEmptyState() {
  return '<div style="margin:16px;background:#E7F2EC;border-radius:16px;padding:20px;text-align:center">' +
    '<div style="font-size:32px;margin-bottom:10px">🤝</div>' +
    '<div style="font-size:14px;font-weight:700;color:#1B5E4B;margin-bottom:6px">Aucune entreprise</div>' +
    '<div style="font-size:12px;color:#5B6B64;margin-bottom:14px">Invitez vos clients depuis votre profil</div>' +
    '<button class="btn-go-profil-cpt" style="padding:11px 20px;background:#1B5E4B;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">Inviter</button>' +
  '</div>';
}

// Pastille rouge sur l'onglet « À traiter » : nombre de documents qui attendent encore le comptable
// (factures non lettrées + TVA non vérifiée + remarques ouvertes), pour savoir d'un coup d'œil s'il y a du travail.
function majBadgeATraiter() {
  var btn = document.getElementById('cpt-nav-traiter');
  if (!btn || !CPT || !CPT.entreprises) return;
  var total = 0;
  CPT.entreprises.forEach(function(inv) {
    var facs = inv._factures || [], ctrls = inv._controles || [], rems = inv._remarques || [];
    var lettres = ctrls.filter(function(c) { return c.lettre; }).map(function(c) { return String(c.facture_id); });
    var tvaOk = ctrls.filter(function(c) { return c.tva_verifie; }).map(function(c) { return String(c.facture_id); });
    total += facs.filter(function(f) { return lettres.indexOf(String(f.id)) < 0; }).length;
    total += facs.filter(function(f) { return tvaOk.indexOf(String(f.id)) < 0; }).length;
    total += rems.filter(function(r) { return r.statut === 'ouverte'; }).length;
  });
  var pastille = btn.querySelector('.cpt-badge');
  if (!pastille) {
    pastille = document.createElement('span');
    pastille.className = 'cpt-badge';
    btn.appendChild(pastille);
  }
  pastille.textContent = total > 99 ? '99+' : String(total);
  pastille.style.display = total > 0 ? 'inline-flex' : 'none';
}

function switchCptNav(tab) {
  try { majBadgeATraiter(); } catch (e) {}
  ['dashboard','entreprises','traiter','historique','activite','notifs'].forEach(function(t) {
    const btn = document.getElementById('cpt-nav-' + t);
    if (!btn) return;
    btn.classList.toggle('on', t === tab);
    if (t === tab) { btn.style.background = 'rgba(255,255,255,0.9)'; btn.style.color = '#1B5E4B'; }
    else { btn.style.background = 'rgba(255,255,255,0.15)'; btn.style.color = 'rgba(255,255,255,0.7)'; }
  });
  const content = el('cpt-main-content');
  if (!content) return;
  if (tab === 'dashboard') {
    // FIX (correctif - grand audit): les indicateurs du tableau de bord
    // principal ne comptaient toujours que les factures de vente
    // (CPT.allFactures/CPT.allControles), pas coherent avec calculerEtat()
    // et les fiches entreprise, qui incluent deja les achats. Les memes
    // agregats globaux pour les achats (CPT.allAchats/CPT.allControlesAchats),
    // desormais construits dans loadComptableApp(), sont utilises ici.
    const idsFacturesExistantes = (CPT.allFactures || []).map(function(fac) { return String(fac.id); });
    const idsAchatsExistants = (CPT.allAchats || []).map(function(a) { return String(a.id); });
    const controlesValides = (CPT.allControles || []).filter(function(c) { return idsFacturesExistantes.includes(String(c.facture_id)); });
    const controlesAchatsValides = (CPT.allControlesAchats || []).filter(function(c) { return idsAchatsExistants.includes(String(c.facture_id)); });
    const totalFac = (CPT.allFactures || []).length;
    const totalAch = (CPT.allAchats || []).length;
    const totalDocs = totalFac + totalAch;
    const lettresTotal = controlesValides.filter(function(c){return c.lettre;}).length + controlesAchatsValides.filter(function(c){return c.lettre;}).length;
    const tvaOkTotal = controlesValides.filter(function(c){return c.tva_verifie;}).length + controlesAchatsValides.filter(function(c){return c.tva_verifie;}).length;
    const consultesTotal = controlesValides.filter(function(c){return c.consulte;}).length + controlesAchatsValides.filter(function(c){return c.consulte;}).length;
    const nonLettres = Math.max(0, totalDocs - lettresTotal);
    const tvaKo = Math.max(0, totalDocs - tvaOkTotal);
    const docsAControler = Math.max(0, totalDocs - consultesTotal);
    // AJOUT (chantier "dashboard cabinet multi-clients") : 2 indicateurs
    // demandés dans la proposition mais absents jusqu'ici — factures en
    // retard et rapprochements non traités, agrégés tous clients
    // confondus, avec la même logique déjà utilisée par
    // _appliquerAllocationRapprochement()/le badge de liste (rapproché
    // "totalement" = payée).
    const facturesEnRetard = (CPT.allFactures || []).filter(function(f) { return f.statut === 'retard'; }).length;
    const nonRapprochees = (CPT.allFactures || []).filter(function(f) { return f.statut !== 'payee' && f.statut !== 'annulee' && f.statut !== 'brouillon'; }).length
      + (CPT.allAchats || []).filter(function(a) { return a.statut !== 'payee'; }).length;
    const nbEnts = (CPT.entreprises||[]).length;
    content.innerHTML =
      '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;padding:16px 16px 8px">' +
        kpiBox(nbEnts, 'Entreprises', '#1B5E4B', '#E7F2EC', 'entreprises') +
        kpiBox(docsAControler, 'À contrôler', '#1B5E4B', '#E7F2EC', 'action') +
        kpiBox(nonLettres, 'Non lettrées', '#B8860B', '#F7EFDC', 'action') +
        kpiBox(tvaKo, 'TVA à vérifier', '#7C5CA6', '#EDE6F0', 'action') +
        kpiBox(facturesEnRetard, 'Factures en retard', '#B23A2E', '#F5E4E1', 'action') +
        kpiBox(nonRapprochees, 'À rapprocher', '#1B5E4B', '#E7F2EC', 'action') +
      '</div>' +
      (nbEnts === 0 ? _cptEmptyState() : '') +
      (nbEnts > 0 ? '<div style="padding:0 16px 8px;text-align:right"><span onclick="exporterRapportMultiClients()" style="font-size:12px;color:#1B5E4B;text-decoration:underline;cursor:pointer">📊 Exporter le portefeuille (CSV)</span></div>' : '') +
      '<div style="padding:0 16px 8px">' +
        '<input id="cpt-recherche-entreprise" class="f-inp" placeholder="🔍 Rechercher une entreprise..." oninput="CPT.rechercheEntreprise=this.value;renderListeEntreprises()" value="' + escapeHTML(CPT.rechercheEntreprise || '') + '">' +
      '</div>' +
      '<div style="padding:0 16px 4px;display:flex;justify-content:space-between;align-items:center">' +
        '<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#66746D">Mes entreprises</div>' +
        '<div style="display:flex;gap:6px">' +
          '<button class="btn-tri-action" style="font-size:12px;padding:4px 8px;border:none;border-radius:8px;background:#E7F2EC;color:#1B5E4B;cursor:pointer;font-family:inherit;font-weight:600">Priorité</button>' +
          '<button class="btn-tri-lettrage" style="font-size:12px;padding:4px 8px;border:none;border-radius:8px;background:#EAE4DA;color:#5B6B64;cursor:pointer;font-family:inherit">Lettrage</button>' +
          '<button class="btn-tri-nom" style="font-size:12px;padding:4px 8px;border:none;border-radius:8px;background:#EAE4DA;color:#5B6B64;cursor:pointer;font-family:inherit">Nom</button>' +
        '</div>' +
      '</div>' +
      '<div id="cpt-entreprises-list" style="padding:0 16px"></div>';
    renderListeEntreprises();
    content.addEventListener('click', function(e) {
      if (e.target.closest('.btn-go-profil-cpt')) { renderComptableProfil(); if (typeof chargerEquipeCabinet === 'function') chargerEquipeCabinet(); if (typeof chargerMesInvitationsCabinet === 'function') chargerMesInvitationsCabinet(); goScreen('comptable-profil', null); }
      if (e.target.closest('.btn-tri-action')) { trierEntreprises('action'); }
      if (e.target.closest('.btn-tri-lettrage')) { trierEntreprises('lettrage'); }
      if (e.target.closest('.btn-tri-nom')) { trierEntreprises('nom'); }
    });
  } else if (tab === 'entreprises') {
    content.innerHTML =
      '<div style="padding:16px">' +
        '<input id="cpt-recherche-entreprise-2" class="f-inp" placeholder="🔍 Rechercher une entreprise..." oninput="CPT.rechercheEntreprise=this.value;renderListeEntreprises()" value="' + escapeHTML(CPT.rechercheEntreprise || '') + '" style="margin-bottom:12px">' +
        '<div style="display:flex;gap:8px;margin-bottom:14px">' +
          '<button onclick="trierEntreprises(\'action\')" style="flex:1;padding:8px;border:none;border-radius:10px;background:#E7F2EC;color:#1B5E4B;cursor:pointer;font-size:12px;font-weight:600;font-family:inherit">🔴 Priorite</button>' +
          '<button onclick="trierEntreprises(\'lettrage\')" style="flex:1;padding:8px;border:none;border-radius:10px;background:#F7EFDC;color:#B8860B;cursor:pointer;font-size:12px;font-weight:600;font-family:inherit">Lettrage ↑</button>' +
          '<button onclick="trierEntreprises(\'tva\')" style="flex:1;padding:8px;border:none;border-radius:10px;background:#EDE6F0;color:#7C5CA6;cursor:pointer;font-size:12px;font-weight:600;font-family:inherit">TVA ↑</button>' +
          '<button onclick="trierEntreprises(\'nom\')" style="flex:1;padding:8px;border:none;border-radius:10px;background:#EAE4DA;color:#5B6B64;cursor:pointer;font-size:12px;font-weight:700;font-family:inherit">A-Z</button>' +
        '</div>' +
      '</div>' +
      '<div id="cpt-entreprises-list" style="padding:0 16px"></div>' +
      '<div style="padding:12px 16px">' +
        '<button onclick="ouvrirGestionEntreprises()" style="width:100%;padding:12px;background:#1B5E4B;color:#fff;border:none;border-radius:12px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">➕ Inviter une entreprise</button>' +
      '</div>';
    renderListeEntreprises();
  } else if (tab === 'traiter') {
    const tmp = document.createElement('div'); tmp.id = 'cpt-ent-content'; content.innerHTML = ''; content.appendChild(tmp); renderVueATraiter();
  } else if (tab === 'historique') {
    const tmp = document.createElement('div'); tmp.id = 'cpt-ent-content'; content.innerHTML = ''; content.appendChild(tmp); renderHistorique();
  } else if (tab === 'activite') {
    const tmp = document.createElement('div'); tmp.id = 'cpt-ent-content'; content.innerHTML = ''; content.appendChild(tmp); renderActiviteClients();
  } else if (tab === 'notifs') {
    renderNotificationsComptable();
  }
}

function kpiBox(val, label, color, bg, filtre) {
  // FIX (fonction déjà codée, jamais utilisée) : filtrerParKPI() existe
  // depuis le début pour permettre de cliquer une case et zoomer sur les
  // entreprises concernées — mais rien ici ne l'appelait, ces cases
  // étaient visuellement des indicateurs sans aucune action au clic.
  return '<div onclick="filtrerParKPI(' + valeurPourOnclick(filtre || 'entreprises') + ')" style="background:' + bg + ';border-radius:14px;padding:14px;text-align:center;border:1px solid ' + color + '20;cursor:pointer">' +
    '<div style="font-size:26px;font-weight:900;color:' + color + '">' + val + '</div>' +
    '<div style="font-size:12px;color:' + color + ';font-weight:600;margin-top:2px">' + label + '</div>' +
  '</div>';
}

// AJOUT (chantier "dashboard cabinet multi-clients") : export CSV d'un
// coup d'œil sur tout le portefeuille — un comptable qui gère 30
// entreprises n'a plus besoin d'ouvrir chaque dossier pour savoir
// lesquels ont besoin d'intervention.
function exporterRapportMultiClients() {
  const lignes = [['Entreprise', 'Etat', 'Factures', 'Achats', 'Non lettrées', 'TVA à vérifier', 'En retard', 'À rapprocher']];
  (CPT.entreprises || []).forEach(function(inv) {
    const factures = inv._factures || [];
    const achats = inv._achats || [];
    const controlesF = inv._controles || [];
    const controlesA = inv._controlesAchats || [];
    const total = factures.length + achats.length;
    const lettres = controlesF.filter(function(c) { return c.lettre; }).length + controlesA.filter(function(c) { return c.lettre; }).length;
    const tvaOk = controlesF.filter(function(c) { return c.tva_verifie; }).length + controlesA.filter(function(c) { return c.tva_verifie; }).length;
    const enRetard = factures.filter(function(f) { return f.statut === 'retard'; }).length;
    const aRapprocher = factures.filter(function(f) { return f.statut !== 'payee' && f.statut !== 'annulee' && f.statut !== 'brouillon'; }).length
      + achats.filter(function(a) { return a.statut !== 'payee'; }).length;
    lignes.push([
      inv.profil?.raison || inv.entreprise_email || 'Entreprise',
      etatLabel(inv._etat || 'vert').replace(/[🟢🟠🔴]/g, '').trim(),
      String(factures.length), String(achats.length),
      String(Math.max(0, total - lettres)), String(Math.max(0, total - tvaOk)),
      String(enRetard), String(aRapprocher)
    ]);
  });
  const csv = lignes.map(function(l) { return l.map(function(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'portefeuille_clients_' + today() + '.csv';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('✅ Export téléchargé', 'success');
}

function renderComptableDashboard() {
  const email = sb.user?.email || '';
  const nom = sb.user?.user_metadata?.nom || email.split('@')[0] || 'Comptable';
  const cabinet = sb.user?.user_metadata?.cabinet || '';
  const av = el('comptable-avatar');
  if (av) av.textContent = nom.split(' ').slice(0, 2).map(function(w){return w[0]||'';}).join('').toUpperCase() || 'C';
  setEl('cpt-nom-display', nom + (cabinet ? ' · ' + cabinet : ''));
  setEl('cpt-email-display', email);
  setEl('cpt-nb-entreprises', (CPT.entreprises||[]).length + ' entreprise(s)');
  chargerNotificationsComptable();
  CPT.entreprises.forEach(function(inv) { inv._remarques = inv._remarques || []; });
  switchCptNav('dashboard');
}

async function basculerModeEntreprise() {
  const visiteEntrepriseClient = !!CPT.currentEntrepriseId;
  CPT.modeEntreprise = true;
  if (visiteEntrepriseClient) { STATE.entrepriseId = CPT.currentEntrepriseId; }
  else { STATE.entrepriseId = null; }
  showToast('⏳ Chargement...', 'success');
  await loadAll();
  if (typeof chargerMesFeatures === 'function') await chargerMesFeatures();
  appendModeBanner();
  goScreen('dashboard');
}

function revenirEspaceComptable() {
  CPT.modeEntreprise = false;
  STATE.entrepriseId = null;
  document.getElementById('cpt-mode-pill')?.remove();
  document.getElementById('cpt-mode-style')?.remove();
  document.getElementById('mode-entreprise-banner')?.remove();
  STATE.factures = []; STATE.devis = []; STATE.clients = [];
  STATE.produits = []; STATE.avoirs = []; STATE.achats = [];
  goScreen('comptable');
}

async function renderActiviteClients() {
  const list = el('cpt-ent-content');
  if (!list) return;
  list.innerHTML = '<div style="padding:16px"><div style="font-size:14px;font-weight:700;color:#14241F;margin-bottom:14px">🔴 Activite recente</div><div style="text-align:center;padding:20px;color:#66746D">⏳ Chargement...</div></div>';
  try {
    const ids = (CPT.entreprises || []).map(function(e) { return e.entreprise_id; });
    if (!ids.length) { list.innerHTML = '<div class="empty"><div class="empty-ico">📡</div><div class="empty-title">Aucune entreprise</div></div>'; return; }
    const dateLimit = new Date();
    dateLimit.setDate(dateLimit.getDate() - 7);
    const dateLimitStr = dateLimit.toISOString().split('T')[0];
    const [recentFac, recentDev] = await Promise.all([
      fetch(SUPABASE_URL + '/rest/v1/factures?user_id=in.(' + ids.join(',') + ')&created_at=gte.' + dateLimitStr + '&order=created_at.desc&limit=50&select=*',
        { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }).then(function(r) { return r.json(); }),
      fetch(SUPABASE_URL + '/rest/v1/devis?user_id=in.(' + ids.join(',') + ')&created_at=gte.' + dateLimitStr + '&order=created_at.desc&limit=30&select=*',
        { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } }).then(function(r) { return r.json(); }),
    ]);
    const events = [];
    (recentFac || []).forEach(function(f) {
      const inv = (CPT.entreprises || []).find(function(e) { return e.entreprise_id === f.user_id; });
      const entreprise = inv?.profil?.raison || inv?.entreprise_email || 'Entreprise';
      events.push({ date: f.created_at, type: 'facture', icon: '🧾', label: 'Nouvelle facture ' + (f.ref || ''), sous: f.client || '', montant: fmt(f.ttc || 0) + ' MAD', entreprise: entreprise, statut: f.statut, eid: f.user_id });
    });
    (recentDev || []).forEach(function(d) {
      const inv = (CPT.entreprises || []).find(function(e) { return e.entreprise_id === d.user_id; });
      const entreprise = inv?.profil?.raison || inv?.entreprise_email || 'Entreprise';
      events.push({ date: d.created_at, type: 'devis', icon: '📝', label: 'Nouveau devis ' + (d.ref || ''), sous: d.client || '', montant: fmt(d.ttc || 0) + ' MAD', entreprise: entreprise, statut: d.statut, eid: d.user_id });
    });
    events.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });
    if (!events.length) { list.innerHTML = '<div class="empty"><div class="empty-ico">📡</div><div class="empty-title">Aucune activite recente</div><div>Rien de nouveau ces 7 derniers jours</div></div>'; return; }
    const statutColor = { payee: '#6E8F4E', attente: '#B8860B', retard: '#B23A2E', brouillon: '#66746D', envoyee: '#1B5E4B', accepte: '#6E8F4E', refuse: '#B23A2E' };
    const statutLabel = { payee: 'Payee', attente: 'En attente', retard: 'En retard', brouillon: 'Brouillon', envoyee: 'Envoyee', accepte: 'Accepte', refuse: 'Refuse' };
    list.innerHTML = '<div style="padding:16px">' +
      '<div style="font-size:14px;font-weight:700;color:#14241F;margin-bottom:4px">📡 Activite recente</div>' +
      '<div style="font-size:12px;color:#66746D;margin-bottom:14px">7 derniers jours · ' + events.length + ' evenement(s)</div>' +
      events.map(function(ev) {
        const dateStr = new Date(ev.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        return '<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #F5F6F1;align-items:flex-start">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#F5F6F1;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0">' + ev.icon + '</div>' +
          '<div style="flex:1">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start">' +
              '<div><div style="font-size:12px;font-weight:700;color:#14241F">' + escapeHTML(ev.label) + '</div><div style="font-size:12px;color:#5B6B64;margin-top:1px">' + escapeHTML(ev.entreprise) + ' · ' + escapeHTML(ev.sous) + '</div></div>' +
              '<div style="text-align:right;flex-shrink:0"><div style="font-size:12px;font-weight:700;color:#14241F">' + ev.montant + '</div><div style="font-size:11px;color:' + (statutColor[ev.statut] || '#66746D') + ';font-weight:600">' + (statutLabel[ev.statut] || ev.statut || '') + '</div></div>' +
            '</div>' +
            '<div style="font-size:12px;color:#66746D;margin-top:3px">' + dateStr + '</div>' +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';
  } catch(e) { list.innerHTML = '<div style="text-align:center;padding:40px;color:#B23A2E">Erreur: ' + e.message + '</div>'; }
}

async function declarerTVAMois(mois) {
  if (!mois) { const now = new Date(); mois = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0'); }
  if (!confirm('Declarer la TVA verifiee pour ' + mois + ' ? L entreprise sera notifiee.')) return;
  const nom = sb.user?.user_metadata?.nom || sb.user?.email?.split('@')[0] || 'Comptable';
  try {
    const facsMois = (CPT.currentFactures || []).filter(function(f) { return (f.date_emission || '').startsWith(mois); });
    for (let i = 0; i < facsMois.length; i++) {
      const fac = facsMois[i];
      await sauvegarderControle(fac.id, { tva_verifie: true, tva_verifie_at: new Date().toISOString(), tva_verifie_par: nom });
    }
    const tvaTotale = facsMois.filter(function(f) { return f.statut === 'payee'; }).reduce(function(s, f) { return s + (Number(f.tva) || 0); }, 0);
    const inv = CPT.entreprises.find(function(e) { return e.entreprise_id === CPT.currentEntrepriseId; });
    const destinataireEmail = inv?.entreprise_email || '';
    await fetch(SUPABASE_URL + '/rest/v1/rpc/envoyer_notification', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + (sb.token || SUPABASE_KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_user_id: CPT.currentEntrepriseId,
        p_destinataire_email: destinataireEmail || '',
        p_type: 'tva_declaree',
        p_titre: 'TVA verifiee — ' + mois,
        p_corps: 'Votre comptable ' + nom + ' a verifie la TVA de ' + mois + '. TVA collectee : ' + fmt(tvaTotale) + ' MAD sur ' + facsMois.length + ' facture(s).'
      })
    });
    ajouterHistorique('TVA declaree — ' + mois + ' (' + facsMois.length + ' factures)', '');
    showToast('✅ TVA ' + mois + ' declaree et entreprise notifiee !', 'success');
    renderCptTVA();
  } catch(e) { showToast('Erreur: ' + e.message, 'error'); }
}

async function renderCptReleves() {
  const list = el('cpt-ent-content');
  if (!list) return;
  list.innerHTML = '<div style="padding:20px;text-align:center;color:#66746D">Chargement...</div>';
  try {
    const resp = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_releves_entreprise', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_entreprise_id: CPT.currentEntrepriseId })
    });
    if (!resp.ok) { list.innerHTML = '<div style="text-align:center;padding:40px;color:#B23A2E">Erreur de chargement</div>'; return; }
    const releves = (await resp.json()) || [];
    const moisLabels = ['','Janvier','Fevrier','Mars','Avril','Mai','Juin','Juillet','Aout','Septembre','Octobre','Novembre','Decembre'];
    if (!releves.length) { list.innerHTML = '<div class="empty"><div class="empty-ico">🏦</div><div class="empty-title">Aucun releve</div><div>Aucun releve partage</div></div>'; return; }
    list.innerHTML = '<div style="padding:16px">' +
      '<div style="font-size:14px;font-weight:700;margin-bottom:14px">🏦 Releves bancaires</div>' +
      releves.map(function(rv) {
        return '<div style="background:#fff;border-radius:14px;padding:14px;border:1px solid #DDE3DA;margin-bottom:10px">' +
          '<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">' +
            '<div style="width:44px;height:44px;border-radius:12px;background:#EEF3E4;display:flex;align-items:center;justify-content:center;font-size:22px">🏦</div>' +
            '<div style="flex:1"><div style="font-size:13px;font-weight:700">' + (moisLabels[parseInt(rv.mois)] || rv.mois) + ' ' + rv.annee + '</div><div style="font-size:12px;color:#5B6B64">' + escapeHTML(rv.banque || '') + '</div></div>' +
            '<span data-rid="' + rv.id + '" class="badge-releve" style="font-size:12px;padding:2px 8px;border-radius:6px;font-weight:600;cursor:pointer;background:' + (rv.vu_par_comptable ? '#EEF3E4' : '#F7EFDC') + ';color:' + (rv.vu_par_comptable ? '#6E8F4E' : '#B8860B') + '">' + (rv.vu_par_comptable ? 'Vu' : 'Marquer vu') + '</span>' +
          '</div>' +
          '<button class="btn-telecharger-releve" data-rid="' + rv.id + '" style="width:100%;padding:8px;background:#F5F6F1;color:#5B6B64;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;margin-bottom:6px">📥 Telecharger</button>' +
          '<button class="btn-rapprocher-releve" data-rid="' + rv.id + '" style="width:100%;padding:8px;background:#E7F2EC;color:#1B5E4B;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">🔍 Consulter et rapprocher</button>' +
        '</div>';
      }).join('') +
    '</div>';
    window._releves_cpt_cache = releves;
    list.addEventListener('click', async function handler(ev) {
      const badge = ev.target.closest('.badge-releve');
      if (badge && badge.textContent !== 'Vu') {
        const rid = badge.dataset.rid;
        const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/marquer_releve_vu', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_releve_id: String(rid), p_entreprise_id: CPT.currentEntrepriseId })
        });
        if (r.ok) { badge.textContent = 'Vu'; badge.style.background = '#EEF3E4'; badge.style.color = '#6E8F4E'; showToast('Releve marque comme vu', 'success'); }
        else { showToast('Erreur : ' + r.status, 'error'); }
        return;
      }
      const btnDl = ev.target.closest('.btn-telecharger-releve');
      if (btnDl) {
        const rv = (window._releves_cpt_cache || []).find(function(x) { return String(x.id) === String(btnDl.dataset.rid); });
        if (rv && rv.data) telechargerFichierBase64(rv.data, rv.nom_fichier || ('releve_' + rv.mois + '_' + rv.annee));
        else showToast('Fichier introuvable', 'error');
        return;
      }
      // FIX (audit) : point d'entrée manquant — le moteur de rapprochement
      // (analyserReleve/renderTransactionsReleve, déjà conscient de
      // CPT.currentFactures/Achats via _collectionActuelle) n'était
      // jamais atteignable depuis l'espace comptable.
      const btnRappr = ev.target.closest('.btn-rapprocher-releve');
      if (btnRappr) {
        if (!CPT.currentFactures || !CPT.currentFactures.length) {
          if (!CPT.currentAchats || !CPT.currentAchats.length) {
            showToast('⚠️ Aucune facture/achat chargé pour cette entreprise — impossible de proposer un rapprochement', 'error');
            return;
          }
        }
        analyserReleve(btnRappr.dataset.rid);
      }
    });
  } catch(ex) { list.innerHTML = '<div style="text-align:center;padding:40px;color:#B23A2E">Erreur: ' + ex.message + '</div>'; }
}

async function ouvrirFactureComptable(factureId) {
  const fac = (CPT.currentFactures || []).find(function(f) { return String(f.id) === String(factureId); });
  if (!fac) { showToast('Facture introuvable — recharge la page', 'error'); return; }
  CPT.currentFactureId = factureId;
  const ctrl = (CPT.currentControles || []).find(function(c2) { return String(c2.facture_id) === String(factureId); }) || {};
  // Le marquage "consulté" ne doit JAMAIS bloquer l'affichage (réseau lent = écran vide)
  if (!ctrl.consulte) { sauvegarderControle(factureId, { consulte: true, consulte_at: new Date().toISOString() }).catch(function(){}); }
  const ctrlFresh = (CPT.currentControles || []).find(function(c3) { return String(c3.facture_id) === String(factureId); }) || {};
  const overlay = document.createElement('div');
  overlay.id = 'fac-comptable-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9999;background:#F5F6F1;overflow-y:auto;font-family:inherit';
  overlay.innerHTML =
    '<div style="background:linear-gradient(135deg,#0F1F1A,#1B5E4B);padding:14px 20px;display:flex;align-items:center;gap:12px;position:sticky;top:0;z-index:10">' +
      '<button class="close-fac-overlay" style="background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:8px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">←</button>' +
      '<div style="flex:1"><div style="font-size:14px;font-weight:700;color:#fff">' + escapeHTML(fac.ref || '') + '</div><div style="font-size:12px;color:rgba(255,255,255,0.5)">' + escapeHTML(fac.client || '') + '</div></div>' +
      '<button class="btn-voir-pdf-cpt" style="background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">📄 PDF</button>' +
    '</div>' +
    '<div style="margin:14px;background:#fff;border-radius:14px;padding:14px;border:1px solid #DDE3DA">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:10px">' +
        '<div><div style="font-size:12px;color:#66746D">Date</div><div style="font-size:12px;font-weight:600">' + (fac.date_emission || '') + '</div></div>' +
        '<div><div style="font-size:12px;color:#66746D">TTC</div><div style="font-size:18px;font-weight:800">' + fmt(fac.ttc || 0) + ' MAD</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:8px">' +
        '<div style="flex:1;background:#F5F6F1;border-radius:8px;padding:8px;text-align:center"><div style="font-size:12px;color:#66746D">HT</div><div style="font-size:12px;font-weight:600">' + fmt(fac.ht || 0) + '</div></div>' +
        '<div style="flex:1;background:#EDE6F0;border-radius:8px;padding:8px;text-align:center"><div style="font-size:12px;color:#7C5CA6">TVA</div><div style="font-size:12px;font-weight:600;color:#7C5CA6">' + fmt(fac.tva || 0) + '</div></div>' +
      '</div>' +
    '</div>' +
    '<div style="margin:0 14px 14px;background:#fff;border-radius:14px;padding:14px;border:1px solid #DDE3DA">' +
      '<div style="font-size:13px;font-weight:700;margin-bottom:12px">Checklist</div>' +
      '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #EAE4DA">' +
        '<div><div style="font-size:12px;font-weight:600">Lettrage</div></div>' +
        '<button id="btn-lettrage-ov" class="btn-lettr-ov" style="width:32px;height:32px;border-radius:8px;border:2px solid ' + (ctrlFresh.lettre ? '#B8860B' : '#DDE3DA') + ';background:' + (ctrlFresh.lettre ? '#F7EFDC' : '#fff') + ';font-size:16px;cursor:pointer;font-family:inherit">' + (ctrlFresh.lettre ? '☑' : '☐') + '</button>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #EAE4DA">' +
        '<div><div style="font-size:12px;font-weight:600">TVA verifiee</div></div>' +
        '<button id="btn-tva-ov" class="btn-tva-ov" style="width:32px;height:32px;border-radius:8px;border:2px solid ' + (ctrlFresh.tva_verifie ? '#7C5CA6' : '#DDE3DA') + ';background:' + (ctrlFresh.tva_verifie ? '#EDE6F0' : '#fff') + ';font-size:16px;cursor:pointer;font-family:inherit">' + (ctrlFresh.tva_verifie ? '☑' : '☐') + '</button>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0">' +
        '<div><div style="font-size:12px;font-weight:600">Rapprochement bancaire</div><div style="font-size:12px;color:#66746D">' + ((fac.transactions_bancaires_liees||[]).length ? (fac.transactions_bancaires_liees||[]).length + ' transaction(s) liée(s)' : 'Aucune transaction liée') + '</div></div>' +
        '<button class="btn-rapprocher-ov" onclick="ouvrirRapprochementDepuisFacture(\'' + factureId + '\',\'facture\')" style="padding:7px 12px;border-radius:8px;border:none;background:' + ((fac.transactions_bancaires_liees||[]).length ? '#1B5E4B' : '#E7F2EC') + ';color:' + ((fac.transactions_bancaires_liees||[]).length ? '#fff' : '#1B5E4B') + ';font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">🏦 Rapprocher</button>' +
      '</div>' +
    '</div>' +
    '<div style="margin:0 14px 14px" id="notes-facture-zone"></div>' +
    '<div style="height:40px"></div>';
  document.body.appendChild(overlay);
  overlay.querySelector('.close-fac-overlay').onclick = function() { overlay.remove(); };
  overlay.querySelector('.btn-voir-pdf-cpt').onclick = function() { ouvrirPDFComptable(fac, CPT.currentProfil || {}); };
  var _btnL = overlay.querySelector('.btn-lettr-ov');
  if (_btnL) _btnL.onclick = function() { toggleLettrage(factureId); };
  var _btnT = overlay.querySelector('.btn-tva-ov');
  if (_btnT) _btnT.onclick = function() { toggleTVA(factureId); };
  if (typeof ouvrirNotesFacture === 'function') ouvrirNotesFacture(factureId);
}

async function sauvegarderControle(factureId, data) {
  const uid = sb.user?.id;
  if (!uid) return;
  const champ = ('lettre' in data) ? 'lettre' : ('tva_verifie' in data) ? 'tva_verifie' : ('consulte' in data) ? 'consulte' : null;
  if (!champ) return;
  const valeur = !!data[champ];
  try {
    const resp = await fetch(SUPABASE_URL + '/rest/v1/rpc/toggle_controle_facture', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_facture_id: String(factureId), p_entreprise_id: CPT.currentEntrepriseId, p_champ: champ, p_valeur: valeur })
    });
    if (!resp.ok) {
      if (resp.status === 404) { showToast('⛔ Fonction non disponible — contacte le support', 'error'); }
      else { showToast('❌ Erreur lors de l enregistrement', 'error'); }
      return;
    }
    const resultat = await resp.json();
    if (!resultat) { showToast('⚠️ Aucune confirmation recue — verifie en base', 'error'); return; }
    if (!CPT.currentControles) CPT.currentControles = [];
    const local = CPT.currentControles.find(function(c2) { return String(c2.facture_id) === String(factureId); });
    if (local) { Object.assign(local, resultat); } else { CPT.currentControles.push(resultat); }
    const inv = CPT.entreprises.find(function(e) { return e.entreprise_id === CPT.currentEntrepriseId; });
    if (inv) {
      if (!inv._controles) inv._controles = [];
      const lc = inv._controles.find(function(c3) { return String(c3.facture_id) === String(factureId); });
      if (lc) { Object.assign(lc, resultat); } else { inv._controles.push(resultat); }
      inv._etat = calculerEtat(inv);
    }
    if (!CPT.allControles) CPT.allControles = [];
    const globalCtrl = CPT.allControles.find(function(c4) { return String(c4.facture_id) === String(factureId); });
    if (globalCtrl) { Object.assign(globalCtrl, resultat); } else { CPT.allControles.push(resultat); }
  } catch(e) { showToast('Erreur sauvegarde: ' + e.message, 'error'); }
}

async function toggleLettrage(factureId) {
  if (!verifierPermissionEcritureCabinet()) return;
  const ctrl = (CPT.currentControles || []).find(function(c2) { return String(c2.facture_id) === String(factureId); }) || {};
  const nom = sb.user?.user_metadata?.nom || sb.user?.email?.split('@')[0] || 'Comptable';
  if (ctrl.lettre) {
    if (!confirm('Voulez-vous retirer le lettrage de cette facture ?')) return;
    await sauvegarderControle(factureId, { lettre: false, lettre_at: null, lettre_par: null });
    const btn = document.getElementById('btn-lettrage-ov');
    if (btn) { btn.textContent = '☐'; btn.style.borderColor = '#DDE3DA'; btn.style.background = '#fff'; }
    ajouterHistorique('Lettrage retire — ', factureId);
    showToast('Lettrage retire', 'success');
  } else {
    const now = new Date().toISOString();
    await sauvegarderControle(factureId, { lettre: true, lettre_at: now, lettre_par: nom });
    const btn = document.getElementById('btn-lettrage-ov');
    if (btn) { btn.textContent = '☑'; btn.style.borderColor = '#B8860B'; btn.style.background = '#F7EFDC'; }
    ajouterHistorique('Lettrage effectue — ', factureId);
    showToast('☑ Lettrage enregistre', 'success');
  }
}
async function toggleTVA(factureId) {
  const ctrl = (CPT.currentControles || []).find(function(c2) { return String(c2.facture_id) === String(factureId); }) || {};
  const nom = sb.user?.user_metadata?.nom || sb.user?.email?.split('@')[0] || 'Comptable';
  if (ctrl.tva_verifie) {
    await sauvegarderControle(factureId, { tva_verifie: false, tva_verifie_at: null, tva_verifie_par: null });
    const btn = document.getElementById('btn-tva-ov');
    if (btn) { btn.textContent = '☐'; btn.style.borderColor = '#DDE3DA'; btn.style.background = '#fff'; }
    ajouterHistorique('TVA non verifiee — ', factureId);
    showToast('TVA non verifiee', 'success');
  } else {
    const now = new Date().toISOString();
    await sauvegarderControle(factureId, { tva_verifie: true, tva_verifie_at: now, tva_verifie_par: nom });
    const btn = document.getElementById('btn-tva-ov');
    if (btn) { btn.textContent = '☑'; btn.style.borderColor = '#7C5CA6'; btn.style.background = '#EDE6F0'; }
    ajouterHistorique('TVA verifiee — ', factureId);
    showToast('☑ TVA verifiee', 'success');
  }
}

async function ouvrirEditionComptable() {
  const email = sb.user?.email;
  let p = {};
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/profils_comptable?email=eq.' + encodeURIComponent(email) + '&limit=1', {
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token }
    });
    const data = await r.json();
    p = (data && data[0]) || {};
  } catch(e) {}
  el('ec-nom') && (el('ec-nom').value = p.nom || sb.user?.user_metadata?.nom || '');
  el('ec-cabinet') && (el('ec-cabinet').value = p.cabinet || '');
  el('ec-tel') && (el('ec-tel').value = p.tel || '');
  el('ec-specialite') && (el('ec-specialite').value = p.specialite || '');
  el('modal-edition-comptable')?.classList.add('active');
}
async function sauvegarderEditionComptable() {
  const nom = el('ec-nom')?.value.trim();
  if (!nom) { showToast('Le nom est obligatoire', 'error'); return; }
  try {
    await fetch(SUPABASE_URL + '/rest/v1/profils_comptable', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ id: sb.user.id, email: sb.user.email, nom: nom, cabinet: el('ec-cabinet')?.value.trim() || '', tel: el('ec-tel')?.value.trim() || '', specialite: el('ec-specialite')?.value.trim() || '' })
    });
    closeAllModals();
    showToast('✅ Profil mis a jour', 'success');
    renderComptableProfil();
  } catch(e) { showToast('Erreur: ' + e.message, 'error'); }
}

function renderComptableProfil() {
  const user = sb.user;
  if (!user) return;
  // AJOUT (accès limité collaborateur — défense en profondeur) : le
  // bouton "Mon Cabinet" est déjà masqué pour un non-titulaire, mais on
  // bloque aussi l'écran lui-même au cas où il y accéderait autrement
  // (historique du navigateur, lien direct...).
  if (CPT.monRole && !CPT.estTitulaireCabinet) {
    showToast('🔒 Cette section est réservée au titulaire du cabinet', 'error');
    goScreen('comptable', null);
    return;
  }
  const meta = user.user_metadata || {};
  const nom = meta.nom || user.email?.split('@')[0] || 'Comptable';
  const cabinet = meta.cabinet || '';
  const email = user.email || '';
  const uid = user.id || '';
  const av = el('cpt-profil-av');
  if (av) av.textContent = nom.split(' ').slice(0,2).map(function(w){return w[0]||'';}).join('').toUpperCase() || 'C';
  setEl('cpt-profil-nom', nom);
  setEl('cpt-profil-cabinet', cabinet ? '🏛️ ' + cabinet : 'Comptable Tafir');
  setEl('cpt-profil-email', email);
  const lienId = 'CPT-' + uid.substr(0,8).toUpperCase();
  const lien = window.location.origin + window.location.pathname + '?comptable=' + lienId;
  setEl('cpt-lien-display', lien);
  const infos = el('cpt-profil-infos');
  if (infos) {
    const rows = [['Nom', nom], ['Cabinet', cabinet], ['Email', email], ['Specialite', meta.specialite || ''], ['Telephone', meta.tel || '']].filter(function(r) { return r[1]; });
    infos.innerHTML = rows.map(function(r) {
      return '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #F5F6F1;font-size:12px"><span style="color:#66746D">' + r[0] + '</span><span style="font-weight:600">' + escapeHTML(String(r[1])) + '</span></div>';
    }).join('');
  }
  window._cptLien = lien;
}

function partagerProfilComptable() {
  const lien = window._cptLien || el('cpt-lien-display')?.textContent;
  if (!lien) return;
  const nom = sb.user?.user_metadata?.nom || 'Comptable';
  if (navigator.share) {
    navigator.share({ title: nom + ' — Tafir Comptable', text: 'Voici le profil de votre comptable Tafir : ' + nom, url: lien })
      .catch(function() { navigator.clipboard?.writeText(lien); showToast('Lien copie !', 'success'); });
  } else { navigator.clipboard?.writeText(lien); showToast('✅ Lien copie !', 'success'); }
}
function copierLienComptable() {
  const lien = window._cptLien || el('cpt-lien-display')?.textContent;
  if (!lien) return;
  navigator.clipboard?.writeText(lien);
  showToast('✅ Lien copie !', 'success');
}

async function envoyerInvitationDepuisProfil() {
  const emailEnt = (document.getElementById('cpt-invite-email')?.value || '').trim().toLowerCase();
  if (!emailEnt || !emailEnt.includes('@')) { showToast('Email invalide', 'error'); return; }
  const emailCpt = sb.user?.email;
  const nomCpt = sb.user?.user_metadata?.nom || emailCpt;
  try {
    await fetch(SUPABASE_URL + '/rest/v1/invitations_comptable', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ comptable_email: emailCpt, entreprise_email: emailEnt, statut: 'en_attente', sens: 'comptable_vers_entreprise' })
    });
    await fetch(SUPABASE_URL + '/rest/v1/rpc/envoyer_notification', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + (sb.token || SUPABASE_KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user_id: sb.user?.id, p_destinataire_email: emailEnt, p_type: 'invitation_comptable', p_titre: 'Invitation de votre comptable', p_corps: nomCpt + ' souhaite acceder a vos documents Tafir en tant que comptable.', p_meta: JSON.stringify({ comptable_email: emailCpt, nom_comptable: nomCpt }) })
    });
    if (document.getElementById('cpt-invite-email')) document.getElementById('cpt-invite-email').value = '';
    showToast('✅ Invitation envoyee ! L entreprise sera notifiee.', 'success');
  } catch(e) { showToast('Erreur: ' + e.message, 'error'); }
}

function basculerModeDevis() {
  CPT.modeEntreprise = true;
  if (!STATE.devis || !STATE.devis.length) { loadAll().then(function() { appendModeBanner(); goScreen('devis-list'); }); }
  else { appendModeBanner(); goScreen('devis-list'); }
}

function appendModeBanner() {
  document.getElementById('cpt-mode-pill')?.remove();
  document.getElementById('cpt-mode-style')?.remove();
  const style = document.createElement('style');
  style.id = 'cpt-mode-style';
  style.textContent = '.screen.active{top:30px !important}';
  document.head.appendChild(style);
  const pill = document.createElement('div');
  pill.id = 'cpt-mode-pill';
  pill.style.cssText = 'position:fixed;top:0;left:0;right:0;height:30px;z-index:99999;background:#1B5E4B;color:#fff;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;gap:6px;border-bottom:2px solid #1B5E4B;box-sizing:border-box';
  pill.innerHTML = '📊 Espace comptable';
  pill.onclick = revenirEspaceComptable;
  document.body.appendChild(pill);
}

async function chargerNotificationsComptable() {
  const email = sb.user?.email;
  if (!email) return;
  try {
    const url = SUPABASE_URL + '/rest/v1/invitations_comptable?comptable_email=eq.' + encodeURIComponent(email.toLowerCase()) + '&statut=eq.en_attente&order=created_at.desc';
    const resp = await fetch(url, { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } });
    const invitations = await resp.json() || [];
    for (const inv of invitations) {
      if (!inv.entreprise_id) continue;
      try {
        const respProfil = await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise?id=eq.' + inv.entreprise_id + '&select=raison,secteur,ville,tel', { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } });
        const profils = respProfil.ok ? ((await respProfil.json()) || []) : [];
        if (profils[0]) inv._profil = profils[0];
      } catch(eProfil) {}
    }
    const respN = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_mes_notifications_comptable', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + (sb.token || SUPABASE_KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_email: email })
    });
    const notifs = respN.ok ? ((await respN.json()) || []) : [];
    CPT.invitationsEnAttente = invitations;
    CPT.notifications = notifs;
    const total = invitations.length + notifs.length;
    const badge = document.getElementById('cpt-notif-badge');
    if (badge) { badge.textContent = total > 0 ? total : ''; badge.style.display = total > 0 ? 'flex' : 'none'; }
    return { invitations, notifs };
  } catch(e) { return { invitations: [], notifs: [] }; }
}

async function renderNotificationsComptable() {
  const content = document.getElementById('cpt-main-content');
  if (!content) return;
  const { invitations, notifs } = await chargerNotificationsComptable();
  const aMarquer = notifs.filter(function(n) { return n.id && !n.lue; });
  for (const n of aMarquer) {
    try {
      await fetch(SUPABASE_URL + '/rest/v1/rpc/marquer_notification_lue', {
        method: 'POST',
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + (sb.token || SUPABASE_KEY), 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_id: n.id })
      });
    } catch(eMarq) {}
  }
  const badgeCpt = document.getElementById('cpt-notif-badge');
  if (badgeCpt && aMarquer.length) { badgeCpt.textContent = ''; badgeCpt.style.display = 'none'; }
  content.innerHTML =
    '<div style="padding:16px">' +
      '<div style="font-size:16px;font-weight:700;margin-bottom:16px">🔔 Notifications</div>' +
      (invitations.length ? '<div style="font-size:12px;font-weight:700;color:#1B5E4B;text-transform:uppercase;margin-bottom:10px">Invitations en attente</div>' +
        invitations.map(function(inv) {
          const p = inv._profil || {};
          return '<div style="background:#E7F2EC;border-radius:14px;padding:16px;margin-bottom:10px;border:1px solid #E8D9AE" id="inv-cpt-carte-' + inv.id + '">' +
            '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">' +
              '<div style="font-size:24px">🏢</div>' +
              '<div><div style="font-size:13px;font-weight:700">' + escapeHTML(p.raison || inv.entreprise_email || '') + '</div>' +
                '<div style="font-size:12px;color:#5B6B64">' + [p.secteur, p.ville].filter(Boolean).map(escapeHTML).join(' · ') + '</div>' +
                (p.tel ? '<div style="font-size:12px;color:#5B6B64">📞 ' + escapeHTML(p.tel) + '</div>' : '') +
                '<div style="font-size:12px;color:#66746D;margin-top:2px">' + escapeHTML(inv.entreprise_email || '') + '</div>' +
              '</div>' +
            '</div>' +
            '<div style="display:flex;gap:6px">' +
              '<button class="btn-accept-inv" data-id="' + inv.id + '" data-eid="' + (inv.entreprise_id||'') + '" style="flex:1;padding:10px 4px;background:#6E8F4E;color:#fff;border:none;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit">✅ Accepter</button>' +
              '<button class="btn-plus-tard-inv" data-id="' + inv.id + '" style="flex:1;padding:10px 4px;background:#EAE4DA;color:#5B6B64;border:none;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">⏳ Plus tard</button>' +
              '<button class="btn-reject-inv" data-id="' + inv.id + '" style="flex:1;padding:10px 4px;background:#F5E4E1;color:#B23A2E;border:none;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">❌ Refuser</button>' +
            '</div>' +
          '</div>';
        }).join('') : '') +
      (notifs.length ? '<div style="font-size:12px;font-weight:700;color:#66746D;text-transform:uppercase;margin:14px 0 10px">Autres notifications</div><div id="cpt-autres-notifs"></div>' : '') +
      (!invitations.length && !notifs.length ? '<div style="text-align:center;padding:40px;color:#66746D"><div style="font-size:40px;margin-bottom:12px">✅</div><div style="font-size:14px;font-weight:600">Aucune notification</div></div>' : '') +
    '</div>';
  const zoneAutres = document.getElementById('cpt-autres-notifs');
  if (zoneAutres && typeof htmlListeNotifications === 'function') {
    const enveloppees = notifs.map(function(n) { return { type: 'info', icon: '🔔', title: n.titre || '', body: n.corps || '', id: n.id, raw: n }; });
    zoneAutres.innerHTML = htmlListeNotifications(enveloppees);
    if (zoneAutres.dataset.clickBound !== '1') {
      zoneAutres.dataset.clickBound = '1';
      zoneAutres.addEventListener('click', function(e) { if (typeof gererClicNotification === 'function') gererClicNotification(e); });
    }
  }
  if (content.dataset.notifClickBound !== '1') {
    content.dataset.notifClickBound = '1';
    content.addEventListener('click', async function(e) {
      const btnAccept = e.target.closest('.btn-accept-inv');
      if (btnAccept) { await accepterInvitationComptable(btnAccept.dataset.id, btnAccept.dataset.eid); return; }
      const btnReject = e.target.closest('.btn-reject-inv');
      if (btnReject) { await refuserInvitationComptable(btnReject.dataset.id); return; }
      const btnPlusTard = e.target.closest('.btn-plus-tard-inv');
      if (btnPlusTard) {
        const carte = document.getElementById('inv-cpt-carte-' + btnPlusTard.dataset.id);
        if (carte) carte.style.display = 'none';
        showToast('Vous pourrez decider plus tard — l invitation reste en attente', 'default');
      }
    });
  }
}
async function accepterInvitationComptable(invId, entrepriseId) {
  try {
    const resp = await fetch(SUPABASE_URL + '/rest/v1/rpc/repondre_invitation_comptable', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_invitation_id: invId, p_reponse: 'acceptee' })
    });
    if (!resp.ok) {
      const err = await resp.json().catch(function(){return{};});
      const estPlafond = (err.message || '').includes('Plafond');
      showToast(estPlafond ? '⛔ Plafond de 10 entreprises atteint (cabinet gratuit)' : '❌ ' + (err.message || 'Erreur'), 'error');
      return;
    }
    if (entrepriseId) { await ajouterEntrepriseCommeClient(entrepriseId); }
    showToast('✅ Invitation acceptee ! Entreprise ajoutee a vos clients.', 'success');
    await loadComptableApp();
    switchCptNav('dashboard');
  } catch(e) { showToast('Erreur: ' + e.message, 'error'); }
}
async function refuserInvitationComptable(invId) {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/repondre_invitation_comptable', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_invitation_id: invId, p_reponse: 'refusee' })
    });
    if (!r.ok) { showToast('Erreur lors du refus', 'error'); return; }
    showToast('Invitation refusee', 'success');
    renderNotificationsComptable();
  } catch(e) { showToast('Erreur', 'error'); }
}

function voirFactureComptable(facId) {
  try {
    const fac = (CPT.currentFactures || []).find(function(f) { return String(f.id) === String(facId); });
    if (!fac) { showToast('❌ Facture introuvable', 'error'); return; }
    ouvrirPDFComptable(fac, CPT.currentProfil || {});
    setTimeout(function() { attacherControlsToViewer(facId); }, 300);
  } catch(e) { showToast('❌ Erreur lors de l ouverture de la facture', 'error'); }
}

function ouvrirPDFComptable(fac, profil) {
  const lignes = typeof fac.lignes === 'string' ? JSON.parse(fac.lignes || '[]') : (fac.lignes || []);
  genDocPDF({
    type: 'FACTURE', ref: fac.ref, color: '#1B5E4B', emetteur: profil,
    destinataire: { nom: fac.client, chantier: fac.chantier },
    date: fac.date_emission, echeance: fac.echeance, paiement: fac.paiement, statut: fac.statut,
    lignes: lignes, note: fac.note || '', ht: fac.ht, tva: fac.tva, ttc: fac.ttc, devise: fac.devise || 'MAD',
    montant_recu: fac.montant_recu || 0, showStamp: fac.statut === 'payee', doc_id: fac.id,
    signatureClient: fac.signature_data || null,
    doc_url: window.location.origin + window.location.pathname + '?doc=' + fac.id + '&t=' + (fac.token_public||''),
    badge_lettre: !!(CPT.currentControles || []).find(function(c) { return String(c.facture_id) === String(fac.id) && c.lettre; }),
    badge_tva: !!(CPT.currentControles || []).find(function(c) { return String(c.facture_id) === String(fac.id) && c.tva_verifie; }),
  });
}

async function ajouterEntrepriseCommeClient(entrepriseId) {
  try {
    const resp = await fetch(SUPABASE_URL + '/rest/v1/profils_entreprise?id=eq.' + entrepriseId + '&select=*', { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } });
    const profils = await resp.json() || [];
    const profil = profils[0];
    if (!profil) return;
    const existResp = await fetch(SUPABASE_URL + '/rest/v1/clients?user_id=eq.' + (STATE.entrepriseId || sb.user.id) + '&reference_id=eq.' + entrepriseId + '&limit=1', { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token } });
    const exist = await existResp.json() || [];
    if (exist.length > 0) return;
    await fetch(SUPABASE_URL + '/rest/v1/clients', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
      body: JSON.stringify({
        user_id: (STATE.entrepriseId || sb.user.id), nom: profil.raison || profil.email || '', email: profil.email || '',
        tel: profil.tel || '', adresse: profil.adresse || '', ville: profil.ville || '', ice: profil.ice || '', rc: profil.rc || '',
        note: 'Client Tafir · ' + (profil.secteur || ''), reference_id: entrepriseId, type: 'entreprise_banipay'
      })
    });
  } catch(e) {}
}

function attacherControlsToViewer(factureId) {
  const viewer = document.getElementById('pdf-fullscreen');
  if (!viewer) return;
  document.getElementById('pdf-cpt-controls')?.remove();
  const ctrl = (CPT.currentControles || []).find(function(c) { return String(c.facture_id) === String(factureId); }) || {};
  const bar = document.createElement('div');
  bar.id = 'pdf-cpt-controls';
  bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#fff;border-top:1px solid #DDE3DA;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));display:flex;gap:10px;align-items:center;box-shadow:0 -4px 20px rgba(0,0,0,0.1),0 200px 0 #fff';
  // FIX (grand audit - correctif 1): les 2 boutons n'avaient jamais leur
  // etat initial (data-lettre/data-tva) - toggleLettrageRapide()/
  // toggleTVARapide() lisent justement cet attribut pour savoir s'il faut
  // cocher ou decocher. Sans lui, undefined !== '1' est toujours vrai:
  // le premier clic sur une facture DEJA lettree la "relettrait" au lieu
  // de la de-lettrer (comportement inverse), un second clic etait
  // necessaire pour revenir a un comportement normal.
  bar.innerHTML =
    '<button class="btn-l-ctrl" data-fid="' + factureId + '" data-lettre="' + (ctrl.lettre ? '1' : '0') + '" style="width:44px;height:44px;border-radius:10px;border:none;background:' + (ctrl.lettre ? '#6E8F4E' : '#EAE4DA') + ';color:' + (ctrl.lettre ? '#fff' : '#66746D') + ';font-size:18px;font-weight:900;cursor:pointer;font-family:inherit">L</button>' +
    '<div style="flex:1"><div style="font-size:12px;font-weight:700" id="pdf-ctrl-lettre-txt">' + (ctrl.lettre ? '✓ Lettre' : 'Non lettre') + '</div><div style="font-size:12px;color:#66746D">' + (ctrl.lettre_at ? new Date(ctrl.lettre_at).toLocaleDateString('fr-FR') : '') + '</div></div>' +
    '<button class="btn-t-ctrl" data-fid="' + factureId + '" data-tva="' + (ctrl.tva_verifie ? '1' : '0') + '" style="width:44px;height:44px;border-radius:10px;border:none;background:' + (ctrl.tva_verifie ? '#7C5CA6' : '#EAE4DA') + ';color:' + (ctrl.tva_verifie ? '#fff' : '#66746D') + ';font-size:18px;font-weight:900;cursor:pointer;font-family:inherit">T</button>' +
    '<div style="flex:1"><div style="font-size:12px;font-weight:700" id="pdf-ctrl-tva-txt">' + (ctrl.tva_verifie ? '✓ TVA ok' : 'TVA non verifiee') + '</div><div style="font-size:12px;color:#66746D">' + (ctrl.tva_verifie_at ? new Date(ctrl.tva_verifie_at).toLocaleDateString('fr-FR') : '') + '</div></div>' +
    '<button class="btn-rapprocher-ctrl" onclick="ouvrirRapprochementDepuisFacture(\'' + factureId + '\',\'facture\')" title="Rapprocher avec une transaction bancaire" style="width:44px;height:44px;border-radius:10px;border:none;background:#1B5E4B;color:#fff;font-size:18px;cursor:pointer;font-family:inherit">🏦</button>' +
    '<button class="btn-open-remarques" style="padding:8px 12px;background:#0F1F1A;color:#fff;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">📝 Remarques</button>';
  viewer.appendChild(bar);
  bar.querySelector('.btn-l-ctrl').onclick = async function() {
    await toggleLettrageRapide(factureId, this);
    const txt = document.getElementById('pdf-ctrl-lettre-txt');
    if (txt) txt.textContent = this.dataset.lettre === '1' ? '✓ Lettre' : 'Non lettre';
  };
  bar.querySelector('.btn-t-ctrl').onclick = async function() {
    await toggleTVARapide(factureId, this);
    const txt = document.getElementById('pdf-ctrl-tva-txt');
    if (txt) txt.textContent = this.dataset.tva === '1' ? '✓ TVA ok' : 'TVA non verifiee';
  };
  var btnRem = bar.querySelector('.btn-open-remarques');
  if (btnRem) btnRem.onclick = function() {
    document.getElementById('pdf-fullscreen')?.remove();
    document.getElementById('pdf-cpt-controls')?.remove();
    ouvrirFactureComptable(factureId);
  };
}

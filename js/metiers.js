// Tafir Emploi — metiers.js : listes communes au site et au serveur (métiers, compétences, durées, contrats).
// La personne écrit son métier librement ; « famille » le range pour les filtres, la couleur et les correspondances.
(function (racine) {
  var POSTES = {
    'Comptabilité': ['Comptable', 'Aide-comptable', 'Comptable général', 'Comptable unique', 'Comptable fournisseurs', 'Comptable clients', 'Collaborateur comptable', 'Chef comptable', 'Expert-comptable stagiaire', 'Réviseur comptable'],
    'Audit': ['Auditeur junior', 'Auditeur financier', 'Auditeur interne', 'Auditeur externe', 'Commissaire aux comptes stagiaire', 'Contrôleur interne', 'Risk manager'],
    'Finance': ['Analyste financier', 'Responsable financier', 'Directeur administratif et financier', 'Consolideur', 'Chargé de reporting', 'Consultant en finance'],
    'Contrôle de gestion': ['Contrôleur de gestion', 'Contrôleur de gestion industriel', 'Contrôleur budgétaire', 'Analyste des coûts', 'Business analyst'],
    'Fiscalité': ['Fiscaliste', 'Assistant fiscaliste', 'Consultant fiscal', 'Chargé des déclarations fiscales'],
    'Paie et social': ['Gestionnaire de paie', 'Responsable paie', 'Chargé des déclarations sociales'],
    'Trésorerie': ['Trésorier', 'Credit manager', 'Chargé de recouvrement', 'Caissier', 'Assistant trésorerie'],
    'Banque et assurance': ['Chargé de clientèle bancaire', 'Conseiller en assurance', 'Analyste crédit', 'Back-office bancaire', 'Gestionnaire de sinistres'],
    'Droit des affaires': ['Juriste', 'Juriste en droit des sociétés', 'Assistant juridique', 'Clerc de notaire'],
    'Ressources humaines': ['Chargé de ressources humaines', 'Chargé de recrutement', 'Assistant RH', 'Responsable formation'],
    'Assistanat de gestion': ['Assistant de gestion', 'Assistant administratif', 'Assistant de direction', 'Secrétaire', 'Office manager', 'Chargé de facturation'],
    'Achats et logistique': ['Acheteur', 'Assistant achats', 'Gestionnaire de stock', 'Approvisionneur', 'Assistant import-export', 'Responsable logistique'],
    'Informatique de gestion': ['Consultant ERP', 'Consultant SAP', 'Analyste de données', 'Administrateur Sage', 'Chef de projet systèmes financiers'],
    'Autre métier': []
  };
  // Mots qui permettent de ranger ce qui est écrit, même avec une faute. L'ordre compte : du plus précis au plus général.
  var MOTS = [['Contrôle de gestion', /controle?u?r?s? (de|du) gestion|control.* gestion|budget|analyste des couts|business analyst/], ['Paie et social', /\bpaie|\bpaye\b|payroll|social/], ['Fiscalité', /fiscal|impot|\btax/], ['Trésorerie', /tresor|recouvrement|credit manager|caissi/], ['Informatique de gestion', /\berp\b|\bsap\b|\bsage\b|odoo|informati|data|donnees|developpeu|systeme/], ['Audit', /audit|commissaire aux comptes|controle?u?r? interne|risk|risque/], ['Banque et assurance', /banqu|bancair|assuranc|sinistre|analyste credit/], ['Comptabilité', /compta|\bcompt\b|expert.?compt/], ['Droit des affaires', /jurist|juridi|droit|avocat|notai/], ['Ressources humaines', /ressources humaines|\brh\b|recrut|formation/], ['Achats et logistique', /achat|achet|stock|logisti|approvision|import|export|supply|magasin/], ['Finance', /financ|consolid|reporting|\bdaf\b|investiss/], ['Assistanat de gestion', /assistant|secretair|administrati|office|gestion|factur/]];
  function norme(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’\-]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function connu(t) { var n = norme(t), r = null; Object.keys(POSTES).forEach(function (f) { if (norme(f) === n) r = { t: f, f: f }; POSTES[f].forEach(function (p) { if (norme(p) === n) r = { t: p, f: f }; }); }); return r; }
  var M = {
    POSTES: POSTES, FAMILLES: Object.keys(POSTES), norme: norme, connu: connu,
    famille: function (t) { var c = connu(t), n = norme(t); if (c) return c.f; for (var i = 0; i < MOTS.length; i++) if (MOTS[i][1].test(n)) return MOTS[i][0]; return 'Autre métier'; },
    COMPETENCES: ['Excel', 'Saisie comptable', 'Rapprochement bancaire', 'Déclaration de TVA', 'États de synthèse', 'Paie', 'CNSS', 'Audit légal', 'Contrôle interne', 'Reporting', 'Budget', 'IFRS', 'Sage', 'SAP', 'Odoo', 'Power BI', 'Relance clients', 'Rédaction juridique'],
    NATURES: ['Stage de fin d\'études (PFE)', 'Stage d\'application', 'Stage d\'observation', 'Stage d\'été', 'Stage de préembauche', 'Alternance'],
    DUREES: ['Moins d\'un mois', '1 mois', '2 mois', '3 mois', '4 mois', '5 mois', '6 mois', 'Plus de 6 mois', 'Durée à convenir'],
    CONTRATS: ['CDI', 'CDD', 'Contrat ANAPEC (insertion)', 'Freelance ou mission', 'Temps partiel', 'Contrat à convenir'],
    NIVEAUX: [0, 1, 2, 3, 4, 5, 8], niveau: function (n) { return n === 8 ? 'Doctorat' : n === 1 ? 'Bac' : n ? 'Bac+' + n : ''; },
    TEMPORAIRES: ['CDD', 'Contrat ANAPEC (insertion)', 'Freelance ou mission']
  };
  if (typeof module === 'object' && module.exports) module.exports = M; else racine.TafirMetiers = M;
})(this);

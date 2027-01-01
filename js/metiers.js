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
    'Informatique de gestion': ['Consultant ERP', 'Consultant SAP', 'Administrateur Sage', 'Chef de projet systèmes financiers'],
    'Commercial et vente': ['Commercial', 'Commercial terrain', 'Technico-commercial', 'Assistant commercial', 'Responsable commercial', 'Conseiller de vente', 'Chargé de clientèle', 'Téléconseiller', 'Administrateur des ventes', 'Responsable de magasin'],
    'Marketing et communication': ['Assistant marketing', 'Chargé de marketing', 'Chef de produit', 'Community manager', 'Chargé de communication', 'Responsable marketing digital', 'Rédacteur web', 'Graphiste', 'Chargé d\'événementiel'],
    'Informatique et data': ['Développeur web', 'Développeur mobile', 'Développeur full stack', 'Analyste de données', 'Data scientist', 'Data engineer', 'Ingénieur en intelligence artificielle', 'Technicien support informatique', 'Administrateur systèmes et réseaux', 'Testeur logiciel', 'Chef de projet informatique'],
    'Autre métier': []
  };
  // Mots qui permettent de ranger ce qui est écrit, même avec une faute. L'ordre compte : du plus précis au plus général.
  var MOTS = [['Marketing et communication', /marketing|communicat|community|reseaux sociaux|social media|\bseo\b|graphis|infograph|designer|redacteur web|publicit|evenementiel|chef de produit/], ['Contrôle de gestion', /controle?u?r?s? (de|du) gestion|control.* gestion|budget|analyste des couts|business analyst/], ['Paie et social', /\bpaie|\bpaye\b|payroll|social/], ['Fiscalité', /fiscal|impot|\btax/], ['Trésorerie', /tresor|recouvrement|credit manager|caissi/], ['Informatique de gestion', /\berp\b|\bsap\b|\bsage\b|odoo|informatique de gestion|systemes? financ/], ['Informatique et data', /informati|\bdata\b|donnees|developpeu|developpement (web|mobile|informatique|logiciel)|full ?stack|front ?end|back ?end|devops|cyber|intelligence artificielle|machine learning|\bia\b|logiciel|reseaux?\b|systeme/], ['Audit', /audit|commissaire aux comptes|controle?u?r? interne|risk|risque/], ['Banque et assurance', /banqu|bancair|assuranc|sinistre|analyste credit/], ['Comptabilité', /compta|\bcompt\b|expert.?compt/], ['Droit des affaires', /jurist|juridi|droit|avocat|notai/], ['Commercial et vente', /commercia|\bventes?\b|vendeu|teleconseill|televente|business develop|account manager|clientele|relation client|responsable de magasin/], ['Ressources humaines', /ressources humaines|\brh\b|recrut|formation/], ['Achats et logistique', /achat|achet|stock|logisti|approvision|import|export|supply|magasin/], ['Finance', /financ|consolid|reporting|\bdaf\b|investiss/], ['Assistanat de gestion', /assistant|secretair|administrati|office|gestion|factur/]];
  // Guides de Tafir utiles pour préparer un entretien, selon le métier.
  var GUIDES = {
  'Comptabilité': [['Préparer son entretien', '/comptabilite/entretien-comptable-maroc.html'], ['Le plan comptable marocain', '/comptabilite/plan-comptable-marocain-classes.html'], ['Le rapprochement bancaire', '/comptabilite/rapprochement-bancaire-maroc.html'], ['Suivi de TVA sur Excel', '/modeles/suivi-tva-mensuel-excel-maroc.html']],
  'Audit': [['Préparer son entretien', '/comptabilite/entretien-comptable-maroc.html'], ['Le bilan et le CPC', '/comptabilite/etats-de-synthese-bilan-cpc-maroc.html'], ['Le rapprochement bancaire', '/comptabilite/rapprochement-bancaire-maroc.html'], ['La normalisation comptable', '/comptabilite/cgnc-normalisation-comptable-maroc.html']],
  'Contrôle de gestion': [['Le contrôle de gestion', '/comptabilite/controle-de-gestion-petite-entreprise-maroc.html'], ['Les indicateurs à connaître', '/comptabilite/kpi-indicateurs-petite-entreprise-maroc.html'], ['Tableau de bord Excel', '/modeles/tableau-de-bord-indicateurs-excel-maroc.html']],
  'Trésorerie': [['BFR et trésorerie', '/comptabilite/bfr-tresorerie-petite-entreprise-maroc.html'], ['Les délais de paiement', '/comptabilite/delais-de-paiement-maroc.html'], ['Budget de trésorerie Excel', '/modeles/budget-tresorerie-excel-maroc.html']],
  'Fiscalité': [['Calculer la TVA', '/outils/calculateur-tva-maroc.html'], ['Suivi de TVA sur Excel', '/modeles/suivi-tva-mensuel-excel-maroc.html'], ['Les obligations comptables', '/comptabilite/obligations-comptables-petite-entreprise-maroc.html']]
};
GUIDES.Finance = [GUIDES['Trésorerie'][0], GUIDES.Audit[0], ['Tableau d\'amortissement', '/outils/tableau-amortissement-en-ligne.html']];
  GUIDES['Banque et assurance'] = [['Le bilan et le CPC', '/comptabilite/etats-de-synthese-bilan-cpc-maroc.html'], ['Les indicateurs à connaître', '/comptabilite/kpi-indicateurs-petite-entreprise-maroc.html'], ['Tableau d\'amortissement', '/outils/tableau-amortissement-en-ligne.html']];
  GUIDES['Achats et logistique'] = [['Valoriser un stock', '/comptabilite/stock-valorisation-inventaire-maroc.html'], ['Bon de commande et de livraison', '/ressources/bon-de-livraison-bon-de-commande-maroc.html'], ['Les délais de paiement', '/comptabilite/delais-de-paiement-maroc.html']];
  GUIDES['Assistanat de gestion'] = [['Les mentions d\'une facture', '/ressources/mentions-obligatoires-facture-maroc.html'], ['Relancer une facture impayée', '/ressources/relancer-facture-impayee-maroc.html'], ['Suivi des factures sur Excel', '/modeles/suivi-factures-clients-excel-maroc.html']];
  GUIDES['Commercial et vente'] = [['Les mentions d\'une facture', '/ressources/mentions-obligatoires-facture-maroc.html'], ['Les délais de paiement', '/comptabilite/delais-de-paiement-maroc.html'], ['Les indicateurs à connaître', '/comptabilite/kpi-indicateurs-petite-entreprise-maroc.html']];
  GUIDES['Ressources humaines'] = [['Calculer un salaire net et un bulletin de paie', '/carriere/salaire.html']];
  GUIDES['Paie et social'] = [['Calculer un salaire net et un bulletin de paie', '/carriere/salaire.html'], ['Les obligations comptables', '/comptabilite/obligations-comptables-petite-entreprise-maroc.html'], ['Le plan comptable marocain', '/comptabilite/plan-comptable-marocain-classes.html']];
  function norme(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’\-]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function connu(t) { var n = norme(t), r = null; Object.keys(POSTES).forEach(function (f) { if (norme(f) === n) r = { t: f, f: f }; POSTES[f].forEach(function (p) { if (norme(p) === n) r = { t: p, f: f }; }); }); return r; }
  // Villes voisines et métiers voisins : mêmes règles que dans la base (SQL 079).
  var ZONES = [['casablanca', 'mohammedia', 'berrechid'], ['rabat', 'sale', 'temara', 'kenitra'], ['fes', 'meknes'], ['tanger', 'tetouan']];
  function zone(v) { var n = norme(v), z = ZONES.find(function (x) { return x.indexOf(n) >= 0; }); return z ? z[0] : n; }
  // Phrases proposées pour écrire une annonce plus vite : la personne garde ce qui est vrai.
  var MISSIONS = {
    'Comptabilité': ['Saisie des factures d\'achat et de vente', 'Rapprochements bancaires mensuels', 'Préparation des déclarations de TVA', 'Lettrage des comptes clients et fournisseurs', 'Participation aux travaux de clôture annuelle', 'Classement et contrôle des pièces comptables'],
    'Audit': ['Revue des cycles achats, ventes et trésorerie', 'Tests de détail et contrôle des pièces', 'Participation aux inventaires physiques', 'Demandes de confirmation aux tiers', 'Rédaction des feuilles de travail', 'Évaluation des procédures de contrôle interne'],
    'Finance': ['Analyse du bilan et du compte de résultat', 'Calcul et suivi des ratios financiers', 'Construction de modèles de prévision sur Excel', 'Préparation de présentations pour la direction', 'Suivi des besoins de financement'],
    'Contrôle de gestion': ['Préparation et suivi du budget annuel', 'Analyse des écarts entre budget et réalisé', 'Mise à jour des tableaux de bord mensuels', 'Calcul des coûts de revient', 'Suivi des indicateurs avec les responsables de service', 'Automatisation de fichiers Excel'],
    'Fiscalité': ['Préparation des déclarations de TVA, d\'IS et d\'IR', 'Suivi du calendrier fiscal des clients', 'Recherche dans le Code général des impôts', 'Préparation des réponses à l\'administration', 'Veille sur la loi de finances'],
    'Paie et social': ['Collecte et contrôle des variables de paie', 'Établissement des bulletins de paie', 'Déclarations à la CNSS', 'Suivi des entrées, sorties et absences', 'Préparation des soldes de tout compte'],
    'Trésorerie': ['Suivi quotidien des soldes bancaires', 'Prévisions de trésorerie à 13 semaines', 'Préparation des virements fournisseurs', 'Relance des factures clients', 'Rapprochements bancaires'],
    'Droit des affaires': ['Rédaction de statuts et de procès-verbaux', 'Relecture de contrats commerciaux', 'Suivi des formalités au registre du commerce', 'Recherches juridiques', 'Tenue des registres de la société'],
    'Assistanat de gestion': ['Création des devis et des factures', 'Suivi des paiements et relances clients', 'Classement des pièces pour le comptable', 'Gestion des agendas et du courrier', 'Suivi des commandes et des fournisseurs'],
    'Banque et assurance': ['Accueil et conseil des clients', 'Ouverture et suivi des comptes', 'Montage de dossiers de crédit', 'Suivi des contrats et des sinistres', 'Contrôle des pièces et de la conformité'],
    'Ressources humaines': ['Rédaction et diffusion des offres d\'emploi', 'Tri des candidatures et premiers entretiens', 'Préparation des contrats de travail', 'Suivi des congés et des absences', 'Organisation des formations'],
    'Achats et logistique': ['Demandes de prix et comparaison des offres', 'Passation et suivi des commandes', 'Suivi des stocks et inventaires', 'Relation avec les fournisseurs et les transporteurs', 'Contrôle des factures fournisseurs'],
    'Informatique de gestion': ['Recueil des besoins des utilisateurs', 'Paramétrage et tests du logiciel', 'Formation et assistance des utilisateurs', 'Création de rapports et de tableaux de bord', 'Contrôle de la qualité des données'],
    'Commercial et vente': ['Prospection de nouveaux clients', 'Suivi d\'un portefeuille de clients', 'Préparation des devis et des offres', 'Négociation et conclusion des ventes', 'Suivi des commandes et des paiements', 'Compte rendu des visites et des résultats'],
    'Marketing et communication': ['Animation des réseaux sociaux', 'Rédaction de contenus pour le site et les réseaux', 'Création de visuels et de supports', 'Préparation des campagnes et suivi des résultats', 'Étude du marché et des concurrents', 'Organisation d\'événements'],
    'Informatique et data': ['Développement de nouvelles fonctions', 'Correction des anomalies et tests', 'Analyse et préparation des données', 'Création de rapports et de tableaux de bord', 'Assistance aux utilisateurs', 'Rédaction de la documentation technique'],
    'Autre métier': ['Suivi des dossiers au quotidien', 'Relation avec les clients et les partenaires', 'Préparation de documents et de rapports', 'Travail en équipe sur des projets']
  };
  // Compétences proposées selon le métier. Pour les métiers de la comptabilité et de la finance : la liste commune.
  var BASE = ['Excel', 'Saisie comptable', 'Rapprochement bancaire', 'Déclaration de TVA', 'États de synthèse', 'Paie', 'CNSS', 'Audit légal', 'Contrôle interne', 'Reporting', 'Budget', 'IFRS', 'Sage', 'SAP', 'Odoo', 'Power BI', 'Relance clients', 'Rédaction juridique'];
  var PAR = {
    'Commercial et vente': ['Prospection', 'Négociation', 'Relation client', 'Vente en magasin', 'Téléprospection', 'Préparation de devis', 'Suivi de portefeuille', 'CRM', 'Relance clients', 'Reporting', 'Excel', 'Permis B'],
    'Marketing et communication': ['Réseaux sociaux', 'Rédaction web', 'Marketing digital', 'Canva', 'Photoshop', 'Montage vidéo', 'Google Ads', 'Meta Ads', 'SEO', 'Étude de marché', 'Événementiel', 'Excel'],
    'Informatique et data': ['Python', 'SQL', 'JavaScript', 'Java', 'PHP', 'React', 'Laravel', 'Machine learning', 'Power BI', 'Git', 'Réseaux', 'Support utilisateurs'],
    'Ressources humaines': ['Recrutement', 'Entretiens', 'Paie', 'CNSS', 'Droit du travail', 'Formation du personnel', 'Reporting', 'Excel'],
    'Achats et logistique': ['Gestion de stock', 'Négociation', 'Import-export', 'Transport', 'Inventaire', 'Approvisionnement', 'SAP', 'Excel'],
    'Banque et assurance': ['Relation client', 'Analyse de crédit', 'Conformité', 'Gestion des sinistres', 'Reporting', 'Excel'],
    'Assistanat de gestion': ['Excel', 'Word', 'Accueil', 'Classement', 'Préparation de devis', 'Relance clients', 'Saisie comptable', 'Odoo', 'Reporting', 'Organisation']
  };
  var TOUTES = BASE.slice(); Object.keys(PAR).forEach(function (f) { PAR[f].forEach(function (c) { if (TOUTES.indexOf(c) < 0) TOUTES.push(c); }); });
  var M = {
    competencesDe: function (f) { return PAR[f] || BASE; },
    MISSIONS: MISSIONS,
    zone: zone, voisines: function (v) { var n = norme(v); return ZONES.some(function (x) { return x.indexOf(n) >= 0; }); },
    POSTES: POSTES, GUIDES: GUIDES, FAMILLES: Object.keys(POSTES), norme: norme, connu: connu,
    famille: function (t) { var c = connu(t), n = norme(t); if (c) return c.f; for (var i = 0; i < MOTS.length; i++) if (MOTS[i][1].test(n)) return MOTS[i][0]; return 'Autre métier'; },
    COMPETENCES: TOUTES,
    NATURES: ['Stage de fin d\'études (PFE)', 'Stage d\'application', 'Stage d\'observation', 'Stage d\'été', 'Stage de préembauche', 'Alternance'],
    DUREES: ['Moins d\'un mois', '1 mois', '2 mois', '3 mois', '4 mois', '5 mois', '6 mois', 'Plus de 6 mois', 'Durée à convenir'],
    CONTRATS: ['CDI', 'CDD', 'Contrat ANAPEC (insertion)', 'Freelance ou mission', 'Temps partiel', 'Contrat à convenir'],
    NIVEAUX: [0, 1, 2, 3, 4, 5, 8], niveau: function (n) { return n === 8 ? 'Doctorat' : n === 1 ? 'Bac' : n ? 'Bac+' + n : ''; },
    TEMPORAIRES: ['CDD', 'Contrat ANAPEC (insertion)', 'Freelance ou mission']
  };
  if (typeof module === 'object' && module.exports) module.exports = M; else racine.TafirMetiers = M;
})(this);

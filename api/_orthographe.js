// Tafir — api/_orthographe.js : corrections automatiques des annonces (espaces, majuscules, accents, fautes courantes, phrases répétées).
// Des règles simples et sûres : un mot qui n'est pas dans la liste n'est jamais changé, et les noms propres ne sont pas touchés.
const MOTS = {
  comptabilite: 'comptabilité', comptablite: 'comptabilité', 'comptablité': 'comptabilité', 'comptabilté': 'comptabilité', compta: 'comptabilité', societe: 'société', societes: 'sociétés', experience: 'expérience', experiences: 'expériences', experimente: 'expérimenté', 'experimentee': 'expérimentée', controle: 'contrôle', controles: 'contrôles', controleur: 'contrôleur', tresorerie: 'trésorerie', declaration: 'déclaration', declarations: 'déclarations', cloture: 'clôture', 'clotures': 'clôtures', generale: 'générale', general: 'général', etudes: 'études', etude: 'étude', etudiant: 'étudiant', etudiante: 'étudiante', equipe: 'équipe', equipes: 'équipes', qualite: 'qualité', qualites: 'qualités', capacite: 'capacité', maitrise: 'maîtrise', maitriser: 'maîtriser', remuneration: 'rémunération', diplome: 'diplôme', diplomes: 'diplômes', stagaire: 'stagiaire', stagiere: 'stagiaire', stagere: 'stagiaire', excell: 'Excel', excel: 'Excel', francais: 'français', serieux: 'sérieux', serieuse: 'sérieuse', etat: 'état', etats: 'états', periode: 'période', immediatement: 'immédiatement', disponibilite: 'disponibilité', responsabilite: 'responsabilité', responsabilites: 'responsabilités', fiscalite: 'fiscalité', activite: 'activité', activites: 'activités', negociation: 'négociation', developpement: 'développement', competence: 'compétence', competences: 'compétences', piece: 'pièce', pieces: 'pièces', operation: 'opération', operations: 'opérations', procedure: 'procédure', procedures: 'procédures', securite: 'sécurité', 'tva': 'TVA', cnss: 'CNSS', cdi: 'CDI', cdd: 'CDD', erp: 'ERP', sap: 'SAP', rh: 'RH', reglement: 'règlement', reglements: 'règlements', regulierement: 'régulièrement', plusieur: 'plusieurs', aupres: 'auprès', apres: 'après', tres: 'très', specialise: 'spécialisé', specialisee: 'spécialisée', specialite: 'spécialité', economie: 'économie', economique: 'économique', economiques: 'économiques', superieur: 'supérieur', superieure: 'supérieure', annee: 'année', annees: 'années', motivee: 'motivée', prealable: 'préalable', necessaire: 'nécessaire', necessaires: 'nécessaires', interet: 'intérêt', ecole: 'école', universite: 'université', methode: 'méthode', idealement: 'idéalement', integrer: 'intégrer', integrez: 'intégrez', etablissement: 'établissement'
};
const SIGLES = /^(TVA|CNSS|AMO|ICE|IF|IS|IR|RC|CDI|CDD|ERP|SAP|RH|SARL|SA|SAS|PME|TPE|BTP|IFRS|DUT|BTS|OFPPT|ENCG|ISCAE|FSJES|EST|CPC|ESG|CCA|DGI|DAF|HT|TTC|MAD|DH|CIMR|ANAPEC|IA|IT|SEO|SQL|PHP|CRM|HTML|CSS|UX|UI|PFE)$/;
const AV = '(?<![\\p{L}\\p{N}])', AP = '(?![\\p{L}\\p{N}])';
const REMPLACE = [
  [new RegExp(AV + '(comptabilité)\\s+(?:ste|sté|société)\\s+(?=\\p{L})', 'giu'), '$1 d’une société '], [new RegExp(AV + '(?:STE|Sté|Ste|sté|ste)\\s+(?=\\p{L})', 'gu'), 'société '],
  [new RegExp(AV + 'AGRICOLE' + AP, 'gu'), 'agricole'], [new RegExp(AV + 'INDUSTRIELLE' + AP, 'gu'), 'industrielle'], [new RegExp(AV + 'COMMERCIALE' + AP, 'gu'), 'commerciale'],
  [new RegExp(AV + '([Tt])enu (?=de la|de l|des|du|d[’\'])', 'gu'), '$1enue '], [new RegExp(AV + 'a (?=convenir|distance|temps|plein temps|partir|l[’\']aise|mi-temps|pourvoir)', 'gu'), 'à '], [new RegExp(AV + 'pr[eé] ?-?embauche' + AP, 'giu'), 'préembauche'],
  [new RegExp(AV + 'rapprochement bancaires' + AP, 'gu'), 'rapprochements bancaires'], [new RegExp(AV + 'Rapprochement bancaires' + AP, 'gu'), 'Rapprochements bancaires']
];
function casse(modele, mot) { return /^\p{Lu}/u.test(modele) ? mot.charAt(0).toUpperCase() + mot.slice(1) : mot; }
function corriger(t) {
  if (!t) return t;
  const vues = {};
  return String(t).split('\n').map(function (x) {
    x = x.replace(/[ \t\u00a0]+/g, ' ').trim(); if (!x) return x;
    const lettres = x.replace(/[^\p{L}]/gu, '');
    if (lettres.length > 11 && lettres === lettres.toUpperCase()) x = x.split(' ').map(function (m) { return SIGLES.test(m.replace(/[^\p{L}]/gu, '')) ? m : m.toLowerCase(); }).join(' ');
    x = x.replace(/[\p{L}]+/gu, function (m, i, tout) { const k = m.toLowerCase(), c = Object.prototype.hasOwnProperty.call(MOTS, k) && MOTS[k]; if (!c || (m === m.toUpperCase() && m.length > 1 && !SIGLES.test(m) && SIGLES.test(c) === false)) return m; return /^[A-Z]{2}/.test(c) ? (c) : casse(m, c); });
    REMPLACE.forEach(function (r) { x = x.replace(r[0], r[1]); });
    x = x.replace(/ +([,.])/g, '$1').replace(/([,;])(?=\p{L})/gu, '$1 ').replace(/(\p{Ll}{2}[.!?])(?=\p{L})(?!(?:js|net|com|fr|ma|org)(?!\p{L}))/gu, '$1 ').replace(/,{2,}/g, ',').replace(/\.{4,}/g, '…');
    x = x.replace(/(^|[.!?…] )([•\-–*] ?)?(\p{Ll})/gu, function (m, a, b, c) { return a + (b || '') + c.toUpperCase(); });
    // Une phrase déjà écrite plus haut n'est pas répétée.
    return x.split(/(?<=[.!?]) (?=\p{Lu})/u).filter(function (p) { const k = p.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); if (k.length > 14 && vues[k]) return false; vues[k] = 1; return true; }).join(' ');
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const CACHE = /^\W*(anonyme?|anonymous|confidentiel(le)?|inconnue?|non communiqu[ée]e?|n\/?a|x{2,}|test)\W*$/i;
function nom(t, sens) { return sens === 'offre' && CACHE.test(t || '') ? 'Entreprise confidentielle' : String(t || '').replace(/\s+/g, ' ').trim(); }
// Une annonce prête à afficher. Le texte gardé en base n'est pas modifié.
function annonce(a) {
  if (!a || !a.titre) return a; const d = Object.assign({}, a.details); ['profil', 'apropos', 'formation'].forEach(function (k) { if (d[k]) d[k] = corriger(d[k]); });
  return Object.assign({}, a, { titre: corriger(a.titre), nom: nom(a.nom, a.sens), description: corriger(a.description), details: d });
}
// Signes d'une fausse offre : on demande de l'argent au candidat, ou une promesse de gain facile.
function suspecte(t) {
  const x = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
  return /frais (de|d) ?(dossier|inscription|candidature|recrutement|reservation|formation) (a|sont a|est a) |(payer|verser|envoyer|regler) (d abord |au prealable )?(des |les |une |la |vos )?(frais|avance|caution|somme|argent)\b.{0,40}(postuler|candidat|commencer|dossier|inscription|entretien|poste)|(payer|verser|regler).{0,25}(pour|avant).{0,15}(postuler|candidater|l entretien|de commencer)|argent facile|gagne[rz]? .{0,25}(par jour|facilement)|western union|moneygram|escort|(copie|photo) de (votre )?(cin|carte nationale|carte bancaire)/.test(x);
}
module.exports = { corriger: corriger, nom: nom, annonce: annonce, suspecte: suspecte };

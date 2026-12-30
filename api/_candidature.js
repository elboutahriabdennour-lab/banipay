// Tafir — api/_candidature.js : compare un CV à une offre, avec des règles simples et visibles. Aucune décision n'est prise à la place du recruteur.
// Le texte du CV sert au calcul et n'est pas enregistré : seul le résultat l'est.
const M = require('../js/metiers.js');
const VILLES = ['Agadir', 'Al Hoceïma', 'Béni Mellal', 'Berrechid', 'Casablanca', 'El Jadida', 'Essaouira', 'Fès', 'Kénitra', 'Khouribga', 'Laâyoune', 'Larache', 'Marrakech', 'Meknès', 'Mohammedia', 'Nador', 'Oujda', 'Rabat', 'Safi', 'Salé', 'Settat', 'Tanger', 'Témara', 'Tétouan'];
// Mots sans accent ni pluriel, pour que « Rapprochements bancaires » retrouve « rapprochement bancaire ».
function mots(t) { return ' ' + M.norme(t).replace(/[^a-z0-9+]+/g, ' ').trim().split(' ').map(function (m) { return m.length > 3 ? m.replace(/[sx]$/, '') : m; }).join(' ') + ' '; }
const SYNONYMES = { 'Déclaration de TVA': ['TVA'], 'Saisie comptable': ['saisie'], 'États de synthèse': ['bilan et cpc', 'liasse fiscale'], 'Relance clients': ['relance', 'recouvrement'], 'Paie': ['bulletin de paie'], 'Contrôle interne': ['procédures internes'], 'Reporting': ['tableaux de bord'] };
function contient(t, x) { return [x].concat(SYNONYMES[x] || []).some(function (y) { const m = mots(y).trim(); return m.length > 1 && t.indexOf(' ' + m + ' ') >= 0; }); }
function niveau(t) { return /\bdoctorat|\bphd\b/.test(t) ? 8 : /\bmaster|\bingenieur|\bdscg\b|\bdess\b|\bencg\b|\biscae\b|bac ?\+ ?5/.test(t) ? 5 : /\bmaitrise (en|de|es)\b|bac ?\+ ?4/.test(t) ? 4 : /\blicence|\bbachelor|\bdcg\b|bac ?\+ ?3/.test(t) ? 3 : /\bdts\b|\bbts\b|\bdut\b|\bdeug\b|\bofppt\b|technicien specialise|bac ?\+ ?2/.test(t) ? 2 : /\bbaccalaureat|\bbac\b/.test(t) ? 1 : 0; }
// Compétences demandées, ou à défaut celles citées dans le texte de l'offre.
function attendues(o) { const d = o.details || {}; if ((d.competences || []).length) return d.competences; const t = mots([o.titre, o.description, d.profil].join(' ')); return M.COMPETENCES.filter(function (c) { return contient(t, c); }).slice(0, 8); }
function comparer(o, texte) {
  const t = mots(texte), r = { points: [], sans_cv: false }; if (t.trim().length < 60) return { score: null, bilan: { points: [], sans_cv: true } };
  let pt = 0, max = 0; const noter = function (ok, poids, part, texte) { max += poids; pt += poids * part; r.points.push([ok, texte]); };
  // Métier : les mots du métier dans le CV
  const d = o.details || {}, poste = d.poste || o.metier, reg = (M.POSTES[o.metier] || []).concat([poste, o.metier]), racine = mots(o.metier).trim().split(' ')[0].slice(0, 6), fois = o.metier === 'Autre métier' ? 0 : t.split(' ' + racine).length - 1, direct = reg.some(function (x) { return contient(t, x); });
  noter(direct || fois > 1, 35, direct ? 1 : fois > 1 ? .7 : fois ? .4 : 0, direct || fois > 1 ? 'Le CV parle du métier : ' + poste.toLowerCase() : 'Le CV parle peu du métier : ' + poste.toLowerCase());
  const at = attendues(o); if (at.length) { const a = at.filter(function (c) { return contient(t, c); }); noter(a.length * 2 >= at.length, 35, a.length / at.length, a.length ? a.length + ' sur ' + at.length + ' compétence' + (at.length > 1 ? 's' : '') + ' : ' + a.join(', ') : 'Aucune des compétences demandées n\'est écrite dans le CV'); }
  if (o.niveau) { const n = niveau(M.norme(texte)); if (n) noter(n >= o.niveau, 15, n >= o.niveau ? 1 : n === o.niveau - 1 ? .5 : 0, 'Niveau lu : ' + M.niveau(n) + ', demandé : ' + M.niveau(o.niveau)); else r.points.push([null, 'Niveau d\'études non trouvé dans le CV']); }
  if (!/^(Tout le Maroc|Télétravail)$/.test(o.ville)) { const v = VILLES.filter(function (x) { return contient(t, x); }), p = v.find(function (x) { return M.zone(x) === M.zone(o.ville); }); if (v.length) noter(!!p, 15, p ? 1 : 0, p ? (M.norme(p) === M.norme(o.ville) ? 'Ville citée : ' + p : 'Ville voisine : ' + p) : 'Ville citée : ' + v.slice(0, 2).join(', ') + ', poste à ' + o.ville); else r.points.push([null, 'Ville non trouvée dans le CV']); }
  if ((d.langues || []).length) { const l = d.langues.filter(function (x) { return contient(t, x); }); r.points.push([l.length === d.langues.length, l.length ? 'Langues : ' + l.join(', ') : 'Langues demandées non trouvées']); }
  return { score: Math.round(pt / max * 100), bilan: r };
}
function degre(s) { return s == null ? 'CV à lire' : s >= 75 ? 'Très proche' : s >= 50 ? 'Proche' : 'À regarder'; }
module.exports = { comparer: comparer, degre: degre };

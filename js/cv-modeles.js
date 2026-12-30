// Tafir Emploi — cv-modeles.js : les modèles de CV. Un modèle est une combinaison, tous passent par le même moteur (js/cv.js, composer).
// cote : colonne (g, d, n = aucune) ; fond : fond de colonne ; tete : en-tête ; titres : titres de rubrique ; motif : décor ; dates : marge ou droite ; frise : ligne du temps.
// ats : true seulement si trois lecteurs de PDF différents retrouvent chaque rubrique dans l'ordre (voir le contrôle avant publication).
(function () {
  var L = [
    // Une colonne : la lecture la plus sûre
    ['registre', 'Registre', { titres: 'trait', police: 'nette', couleur: '#0F1F1A' }],
    ['calame', 'Calame', { tete: 'souligne', titres: 'souligne', police: 'moderne', couleur: '#3B4252', dates: 'droite' }],
    ['bilan', 'Bilan', { titres: 'bande', police: 'travail', couleur: '#14352C', dates: 'droite' }],
    ['medina', 'Médina', { tete: 'centre', titres: 'trait', motif: 'cadre', police: 'elegante', couleur: '#28706F' }],
    ['fes', 'Fès', { tete: 'fine', titres: 'souligne', police: 'livre', couleur: '#1B5E4B', dates: 'droite' }],
    ['essaouira', 'Essaouira', { tete: 'fine', titres: 'fil', motif: 'pied', police: 'douce', couleur: '#0F1F1A' }],
    ['chefchaouen', 'Chefchaouen', { motif: 'bordzellige', titres: 'simple', police: 'douce', couleur: '#3B4252', puce: 'rond' }],
    ['ifrane', 'Ifrane', { titres: 'capitales', police: 'travail', couleur: '#14352C', puce: 'tiret' }],
    ['parchemin', 'Parchemin', { tete: 'cartouche', titres: 'double', police: 'livre', couleur: '#28706F', puce: 'tiret' }],
    ['toubkal', 'Toubkal', { motif: 'bord', titres: 'barre', police: 'nette', couleur: '#1B5E4B', dates: 'droite', puce: 'carre' }],
    ['encre', 'Encre', { tete: 'grand', titres: 'fil', police: 'etroite', couleur: '#0F1F1A', puce: 'carre' }],
    ['jasmin', 'Jasmin', { tete: 'centre', titres: 'souligne', police: 'presse', couleur: '#3B4252', puce: 'rond' }],
    ['comptoir', 'Comptoir', { tete: 'fine', titres: 'bande', police: 'slab', couleur: '#14352C', puce: 'carre' }],
    ['tanger', 'Tanger', { titres: 'pastille', motif: 'soleil', police: 'moderne', couleur: '#28706F', dates: 'droite', puce: 'rond' }],
    ['volubilis', 'Volubilis', { tete: 'centre', titres: 'double', motif: 'lignes', police: 'livre', couleur: '#1B5E4B', puce: 'tiret' }],
    ['merzouga', 'Merzouga', { frise: true, titres: 'simple', motif: 'angle', police: 'ronde', couleur: '#0F1F1A', puce: 'rond' }],
    ['hassan', 'Hassan', { tete: 'souligne', titres: 'encadre', police: 'travail', couleur: '#3B4252', puce: 'carre' }],
    ['olivier', 'Olivier', { frise: true, tete: 'fine', titres: 'souligne', police: 'moderne', couleur: '#14352C', puce: 'rond' }],
    ['cedre', 'Cèdre', { motif: 'pied', titres: 'etoile', police: 'elegante', couleur: '#28706F' }],
    ['faience1', 'Azulejo', { motif: 'haut', titres: 'trait', police: 'moderne', couleur: '#1B5E4B' }],
    ['dakhla', 'Dakhla', { motif: 'points', titres: 'souligne', police: 'ronde', couleur: '#0F1F1A', dates: 'droite', puce: 'rond' }],
    ['ecriture', 'Grand livre', { tete: 'souligne', titres: 'capitales', motif: 'lignes', police: 'slab', couleur: '#3B4252', dates: 'droite', puce: 'tiret' }],
    ['corail', 'Corail', { tete: 'grand', titres: 'etiquette', police: 'nette', couleur: '#14352C', puce: 'carre' }],
    ['amandier', 'Amandier', { papier: true, tete: 'centre', titres: 'fil', police: 'presse', couleur: '#28706F', puce: 'rond' }],
    ['asilah', 'Asilah', { papier: true, titres: 'barre', motif: 'bord', police: 'douce', couleur: '#1B5E4B', puce: 'rond' }],
    ['kasbah', 'Kasbah', { tete: 'bande', titres: 'etiquette', police: 'etroite', couleur: '#0F1F1A', puce: 'carre' }],
    ['oudaya', 'Oudaya', { tete: 'bande', titres: 'simple', motif: 'damier', police: 'travail', couleur: '#3B4252', dates: 'droite' }],
    ['meknes', 'Meknès', { tete: 'bande', titres: 'fil', motif: 'coin', police: 'elegante', couleur: '#14352C' }],
    ['tetouan', 'Tétouan', { frise: true, tete: 'cartouche', titres: 'pastille', police: 'moderne', couleur: '#28706F', puce: 'rond' }],
    ['sommaire', 'Sommaire', { titres: 'capitales', tete: 'centre', police: 'moderne', couleur: '#1B5E4B', dates: 'droite', puce: 'tiret' }],
    // Dates en marge
    ['agenda', 'Agenda', { titres: 'barre', police: 'moderne', couleur: '#0F1F1A', dates: 'marge' }],
    ['echeance', 'Échéance', { tete: 'fine', titres: 'capitales', police: 'etroite', couleur: '#3B4252', dates: 'marge', puce: 'carre' }],
    ['almanach', 'Almanach', { tete: 'centre', titres: 'double', police: 'livre', couleur: '#14352C', dates: 'marge', puce: 'tiret' }],
    // Deux colonnes
    ['zellige', 'Zellige', { cote: 'g', fond: 'plein', motif: 'colonne', police: 'moderne', couleur: '#28706F', niv: 'points' }],
    ['rabat', 'Rabat', { cote: 'd', fond: 'non', tete: 'bande', motif: 'damier', police: 'moderne', couleur: '#1B5E4B', niv: 'barres' }],
    ['atlas', 'Atlas', { cote: 'd', fond: 'clair', titres: 'barre', police: 'ronde', couleur: '#0F1F1A', niv: 'barres' }],
    ['majorelle', 'Majorelle', { cote: 'g', fond: 'clair', tete: 'bande', titres: 'etoile', police: 'ronde', couleur: '#3B4252', niv: 'points' }],
    ['khatam', 'Khatam', { cote: 'g', fond: 'non', tete: 'bande', titres: 'etoile', motif: 'coin', police: 'moderne', couleur: '#14352C', niv: 'points', photo: 'etoile' }],
    ['contraste', 'Contraste', { cote: 'd', fond: 'nuit', titres: 'etiquette', motif: 'colonne', police: 'nette', couleur: '#28706F', niv: 'barres' }],
    ['sobre', 'Sobre', { cote: 'd', fond: 'trait', police: 'elegante', couleur: '#1B5E4B' }],
    ['faience', 'Faïence', { cote: 'd', fond: 'non', titres: 'trait', motif: 'haut', police: 'moderne', couleur: '#0F1F1A', niv: 'points' }],
    ['affiche', 'Affiche', { cote: 'g', fond: 'non', tete: 'affiche', titres: 'etiquette', police: 'nette', couleur: '#3B4252', niv: 'barres' }],
    ['agadir', 'Agadir', { cote: 'g', fond: 'plein', titres: 'souligne', police: 'douce', couleur: '#14352C', niv: 'barres', photo: 'rond', puce: 'rond' }],
    ['bahia', 'Bahia', { cote: 'g', fond: 'clair', titres: 'trait', motif: 'colonne', police: 'elegante', couleur: '#28706F', niv: 'points', photo: 'rond' }],
    ['menara', 'Ménara', { cote: 'd', fond: 'plein', titres: 'simple', police: 'presse', couleur: '#1B5E4B', niv: 'texte', photo: 'rond', puce: 'rond' }],
    ['riad', 'Riad', { cote: 'd', fond: 'clair', tete: 'fine', titres: 'souligne', police: 'livre', couleur: '#0F1F1A', niv: 'texte', puce: 'tiret' }],
    ['ouarzazate', 'Ouarzazate', { cote: 'g', fond: 'nuit', titres: 'barre', police: 'travail', couleur: '#3B4252', niv: 'barres', puce: 'carre' }],
    ['moucharabieh', 'Moucharabieh', { cote: 'g', fond: 'trait2', tete: 'bande', titres: 'fil', motif: 'damier', police: 'travail', couleur: '#14352C', niv: 'points' }],
    ['caravane', 'Caravane', { cote: 'd', fond: 'non', tete: 'demi', titres: 'simple', police: 'ronde', couleur: '#28706F', niv: 'barres', frise: true, puce: 'rond' }],
    ['boussole', 'Boussole', { cote: 'g', fond: 'non', tete: 'demi', titres: 'souligne', police: 'moderne', couleur: '#1B5E4B', niv: 'points' }],
    ['oasis', 'Oasis', { cote: 'd', fond: 'clair', tete: 'demi', titres: 'pastille', police: 'douce', couleur: '#0F1F1A', niv: 'barres', puce: 'rond' }],
    ['palmeraie', 'Palmeraie', { cote: 'd', fond: 'trait', tete: 'affiche', titres: 'capitales', police: 'etroite', couleur: '#3B4252', niv: 'texte', puce: 'carre' }],
    ['tadelakt', 'Tadelakt', { cote: 'g', fond: 'clair', papier: false, titres: 'bande', police: 'slab', couleur: '#14352C', niv: 'texte', puce: 'carre' }],
    ['henne', 'Henné', { cote: 'd', fond: 'clair', frise: true, titres: 'etoile', police: 'presse', couleur: '#28706F', niv: 'points', photo: 'etoile' }],
    ['souk', 'Souk', { cote: 'd', fond: 'plein', tete: 'fine', titres: 'etiquette', police: 'nette', couleur: '#1B5E4B', niv: 'barres', puce: 'carre' }],
    ['safran', 'Safran', { cote: 'g', fond: 'plein', titres: 'fil', motif: 'colonne', police: 'nette', couleur: '#0F1F1A', niv: 'barres', photo: 'rond' }]
  ], R = {};
  // Pages horizontales : page = h (une page) ou dossier (couverture, puis une page par partie).
  var H = [
    ['panorama', 'Panorama', { page: 'h', forme: 'panneau', cote: 'g', fond: 'plein', titres: 'souligne', police: 'moderne', couleur: '#1B5E4B', niv: 'points', photo: 'rond' }],
    ['horizon', 'Horizon', { page: 'h', forme: 'bandeau', cote: 'g', fond: 'clair', motif: 'damier', titres: 'barre', police: 'travail', couleur: '#0F1F1A', niv: 'barres', photo: 'arrondi', puce: 'carre' }],
    ['corniche', 'Corniche', { page: 'h', forme: 'epure', titres: 'capitales', police: 'etroite', couleur: '#14352C', niv: 'texte', puce: 'tiret' }],
    ['terrasse', 'Terrasse', { page: 'h', forme: 'panneau', cote: 'd', fond: 'clair', motif: 'bordzellige', titres: 'trait', police: 'elegante', couleur: '#28706F', niv: 'points', photo: 'portrait' }],
    ['galerie', 'Galerie', { page: 'dossier', couv: 'photo', inte: 'fil', titres: 'souligne', police: 'moderne', couleur: '#1B5E4B', niv: 'barres', puce: 'rond' }],
    ['prestige', 'Prestige', { page: 'dossier', couv: 'plein', inte: 'cote', titres: 'simple', police: 'presse', couleur: '#14352C', niv: 'points', photo: 'rond', puce: 'rond' }],
    ['edition', 'Édition', { page: 'dossier', couv: 'edition', inte: 'fil', titres: 'fil', police: 'livre', couleur: '#0F1F1A', niv: 'texte', photo: 'portrait', puce: 'tiret' }],
    ['mosaique', 'Mosaïque', { page: 'dossier', couv: 'zellige', inte: 'zellige', titres: 'etoile', police: 'douce', couleur: '#1B5E4B', niv: 'points', photo: 'arrondi' }]
  ];
  // Ordre de la galerie : une et deux colonnes en alternance.
  var une = L.filter(function (m) { return !m[2].cote; }), deux = L.filter(function (m) { return m[2].cote; }), O = []; une.forEach(function (m, i) { O.push(m); if (deux[i]) O.push(deux[i]); });
  O.concat(H).forEach(function (m) { R[m[0]] = Object.assign({ nom: m[1], cote: 'n', fond: 'non', tete: 'corps', titres: 'simple', motif: 'non', police: 'moderne', niv: 'texte', dates: '', puce: 'etoile' }, m[2]); R[m[0]].ats = R[m[0]].cote === 'n' && R[m[0]].dates !== 'marge' && !R[m[0]].page; });
  window.TafirModeles = R;
})();

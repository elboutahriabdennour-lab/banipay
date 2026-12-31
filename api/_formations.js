// Tafir — api/_formations.js : formations présentées sur /carriere/formations, avec l'accord écrit de l'organisme.
// Une formation disparaît seule après « jusquau ». Accord des Geeks de la Finance reçu le 31 décembre 2026.
module.exports = [{
  id: 'comptable-confirme-geeks', titre: 'Formation pratique : comptable confirmé', organisme: 'Les Geeks de la Finance',
  ville: 'Casablanca', adresse: 'Galerie Al Amirat, Sidi Maarouf, Casablanca',
  debut: '2027-01-02T15:00:00+01:00', debutTexte: 'Samedi 2 janvier 2027', jusquau: '2027-01-31T23:59:59+01:00',
  duree: '3 mois', horaires: 'Samedi et dimanche, de 15 h à 18 h', prix: '750 DH par mois', essai: 'Première séance gratuite',
  remis: 'Attestation de formation', programme: ['Saisie comptable', 'TVA', 'Arrêté des comptes', 'IS et IR', 'Fiscalité marocaine', 'Sage 100', 'Cas réels'],
  tel: '0666364645', banniere: '/carriere/banniere-comptable-confirme.jpg', affiche: '/carriere/affiche-comptable-confirme.jpg', l: 580, h: 788
}];

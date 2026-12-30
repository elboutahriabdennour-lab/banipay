// ZELTO — releve-bancaire-ocr.js — Lecture et rapprochement des relevés
// ============================================================
// PÉRIMÈTRE HONNÊTE : les relevés bancaires marocains ont des mises en
// page très différentes d'une banque à l'autre — contrairement aux
// factures d'achat (assez similaires entre elles), il n'existe pas de
// format universel. Plutôt que d'écrire des règles séparées pour chaque
// banque (risqué sans avoir de vrais relevés de chacune pour les
// valider), l'heuristique générique ci-dessous reconnaît désormais un
// vocabulaire élargi couvrant les termes les plus courants employés par
// les banques marocaines sur leurs relevés (français, parfois anglais
// pour les comptes en devises). Chaque suggestion reste à vérifier —
// rien n'est jamais lié automatiquement sans confirmation.

// Liste des banques marocaines proposées dans le sélecteur — stockée
// avec chaque relevé importé, pour affichage et pour affiner la lecture
// au fil du temps si des retours précis remontent sur une banque donnée.
const BANQUES_MAROCAINES = [
  'Attijariwafa Bank', 'Bank of Africa (BOA)', 'Banque Populaire',
  'Société Générale Maroc', 'BMCI', 'CIH Bank', 'Crédit Agricole du Maroc',
  'Al Barid Bank', 'CFG Bank', 'Crédit du Maroc', 'Bank Al Yousr',
  'Bank Assafa', 'Umnia Bank', 'Autre / non listée',
];

function remplirSelecteurBanques() {
  const select = el('releve-banque');
  if (!select) return;
  select.innerHTML = '<option value="">Sélectionner votre banque...</option>' +
    BANQUES_MAROCAINES.map(function(b) { return '<option value="' + escapeHTML(b) + '">' + escapeHTML(b) + '</option>'; }).join('');
}

// FIX (retour utilisateur) : n'acceptait que les PDF — beaucoup de
// banques marocaines proposent aussi (ou uniquement) un export Excel du
// relevé, généralement bien plus fiable à lire qu'un PDF scanné
// puisque les colonnes (date, libellé, montant) sont déjà séparées
// proprement, contrairement à un texte brut à deviner par regex.
// Détecte maintenant le type de fichier reçu et redirige vers la bonne
// méthode de lecture — le reste de l'app (rapprochement, affichage,
// confirmation) ne change pas, quel que soit le format d'origine.
// FIX (bug réel signalé — "Aucune transaction reconnue" trompeur) :
// le formulaire d'import promet "PDF, image ou Excel", mais le
// routage ci-dessous n'a jamais su distinguer une IMAGE d'un PDF —
// tout ce qui n'était pas explicitement reconnu comme Excel partait
// vers le lecteur PDF, qui échoue silencieusement sur une photo (ce
// n'est pas un PDF), donnant ce message qui laisse croire à tort que
// c'est la mise en page de la banque qui pose problème.
async function lireReleveBancaire(fichierDataUrl) {
  STATE._derniereErreurLectureReleve = null;
  const mime = (fichierDataUrl.match(/^data:([^;]+);base64,/) || [])[1] || '';
  if (/^image\//.test(mime)) {
    return await _lireReleveBancaireImage(fichierDataUrl);
  }
  const estExcel = /^application\/(vnd\.openxmlformats-officedocument\.spreadsheetml|vnd\.ms-excel)/.test(mime);
  if (estExcel) {
    return await _lireReleveBancaireExcel(fichierDataUrl);
  }
  return await _lireReleveBancairePdf(fichierDataUrl);
}

// AJOUT : lecture d'un relevé pris en photo ou scanné en image — réutilise
// Tesseract.js, déjà chargé ailleurs dans l'app pour l'OCR des factures
// d'achat (voir ocr-achats.js), pas de nouvelle dépendance. Le texte
// reconnu passe ensuite par les mêmes heuristiques que le PDF.
async function _lireReleveBancaireImage(imageDataUrl) {
  try {
    if (typeof _chargerTesseract === 'function') await _chargerTesseract();
  } catch (e) {
    console.warn('Tesseract.js indisponible — lecture automatique de la photo impossible');
    STATE._derniereErreurLectureReleve = 'La bibliothèque de reconnaissance de texte (Tesseract.js) n\'a pas pu être chargée — vérifiez votre connexion internet et réessayez.';
    return null;
  }
  if (typeof Tesseract === 'undefined') return null;
  try {
    const resultat = await Tesseract.recognize(imageDataUrl, 'fra', { logger: function() {} });
    return _extraireTransactionsReleve(resultat.data.text || '');
  } catch (e) {
    console.warn('_lireReleveBancaireImage:', e);
    STATE._derniereErreurLectureReleve = 'Photo/scan illisible : ' + (e && e.message || 'erreur inconnue');
    return null;
  }
}

// Lecture PDF (comportement historique, inchangé) — extraction du texte
// brut, puis mêmes heuristiques regex qu'avant.
async function _lireReleveBancairePdf(pdfDataUrl) {
  try {
    await _chargerPdfJs();
  } catch(e) {
    console.warn('PDF.js indisponible — lecture automatique du relevé impossible');
    STATE._derniereErreurLectureReleve = 'La bibliothèque de lecture PDF (PDF.js) n\'a pas pu être chargée — vérifiez votre connexion internet et réessayez.';
    return null;
  }
  try {
    const base64 = pdfDataUrl.split(',')[1];
    const binaire = atob(base64);
    const octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
    const doc = await pdfjsLib.getDocument({ data: octets, isEvalSupported: false }).promise;
    let texte = '';
    const nbPages = Math.min(doc.numPages, 20);
    for (let p = 1; p <= nbPages; p++) {
      const page = await doc.getPage(p);
      const contenu = await page.getTextContent();
      texte += contenu.items.map(function(it) { return it.str; }).join(' ') + '\n';
    }
    return _extraireTransactionsReleve(texte);
  } catch(e) {
    console.warn('_lireReleveBancairePdf:', e);
    STATE._derniereErreurLectureReleve = 'PDF illisible : ' + (e && e.message || 'erreur inconnue');
    return null;
  }
}

// NOUVEAU : lecture d'un relevé au format Excel (.xlsx/.xls) — réutilise
// SheetJS, déjà chargée ailleurs dans l'app pour l'export comptable
// (voir _chargerSheetJS() dans finance.js), pas de nouvelle dépendance.
// Plus fiable que le PDF : les colonnes sont déjà séparées par la
// banque, on n'a pas besoin de deviner où finit la date et où commence
// le montant dans une seule ligne de texte brut.
async function _lireReleveBancaireExcel(excelDataUrl) {
  try {
    if (typeof _chargerSheetJS === 'function') await _chargerSheetJS();
    if (typeof XLSX === 'undefined') {
      console.warn('SheetJS indisponible — lecture automatique du relevé Excel impossible');
      STATE._derniereErreurLectureReleve = 'La bibliothèque de lecture Excel (SheetJS) n\'a pas pu être chargée — vérifiez votre connexion internet et réessayez.';
      return null;
    }
    const base64 = excelDataUrl.split(',')[1];
    const binaire = atob(base64);
    const octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
    const classeur = XLSX.read(octets, { type: 'array', cellDates: true });
    const premierOnglet = classeur.Sheets[classeur.SheetNames[0]];
    const lignes = XLSX.utils.sheet_to_json(premierOnglet, { defval: '' });
    return _extraireTransactionsReleveExcel(lignes);
  } catch(e) {
    console.warn('_lireReleveBancaireExcel:', e);
    STATE._derniereErreurLectureReleve = 'Excel illisible : ' + (e && e.message || 'erreur inconnue');
    return null;
  }
}

// Heuristique sur les en-têtes de colonnes — volontairement tolérante,
// puisque chaque banque nomme ses colonnes différemment (Date/Date
// opération/Date valeur, Libellé/Description/Intitulé, un seul montant
// signé OU deux colonnes Débit/Crédit séparées).
function _extraireTransactionsReleveExcel(lignes) {
  const transactions = [];
  // AJOUT (bug réel signalé — message d'échec sans piste, cas Excel) :
  // conserve les en-têtes de colonnes trouvées, pour diagnostiquer si
  // l'heuristique de reconnaissance ne couvre juste pas les intitulés
  // utilisés par cette banque.
  STATE._dernieresColonnesReleveBrut = lignes && lignes[0] ? Object.keys(lignes[0]) : [];

  function valeurColonne(ligne, cles) {
    const clesLigne = Object.keys(ligne);
    for (const cle of clesLigne) {
      const cleNormalisee = cle.toLowerCase().trim();
      if (cles.some(function(k) { return cleNormalisee.includes(k); })) {
        return ligne[cle];
      }
    }
    return '';
  }

  lignes.forEach(function(ligne) {
    // Vocabulaire élargi — couvre les intitulés de colonnes les plus
    // courants observés chez les banques marocaines (Attijariwafa,
    // BOA, Banque Populaire, CIH, SGMA, BMCI, CAM, Al Barid Bank...),
    // en français et parfois en anglais pour les comptes en devises.
    const brutDate = valeurColonne(ligne, [
      'date opération', 'date operation', 'date opé', 'date ope',
      'date valeur', 'date comptable', 'date exécution', 'date execution',
      'transaction date', 'value date', 'date',
    ]);
    const description = String(valeurColonne(ligne, [
      'libellé', 'libelle', 'description', 'intitulé', 'intitule',
      'objet', 'nature', 'nature opération', 'nature operation',
      'détail', 'detail', 'motif', 'référence', 'reference',
      'narrative', 'particulars',
    ])).trim();
    if (!description) return;

    let dateBrute = '';
    if (brutDate instanceof Date) {
      dateBrute = String(brutDate.getDate()).padStart(2,'0') + '/' + String(brutDate.getMonth()+1).padStart(2,'0') + '/' + brutDate.getFullYear();
    } else if (brutDate) {
      dateBrute = String(brutDate).trim();
    }

    // FIX (retour utilisateur) : le montant est maintenant SIGNÉ
    // directement — négatif pour une sortie d'argent (débit), positif
    // pour une entrée (crédit) — comme sur un vrai relevé bancaire.
    // Avant, Math.abs() effaçait cette information, avec un risque réel
    // de confondre un paiement fournisseur et un encaissement client au
    // même montant.
    const montantUnique = valeurColonne(ligne, ['montant', 'amount', 'somme']);
    const debit = valeurColonne(ligne, ['débit', 'debit', 'sortie', 'retrait', 'withdrawal']);
    const credit = valeurColonne(ligne, ['crédit', 'credit', 'entrée', 'entree', 'dépôt', 'depot', 'deposit']);

    let montant = null;
    if (String(debit).trim() && !isNaN(parseFloat(String(debit).replace(/\s/g,'').replace(',','.'))) && parseFloat(String(debit).replace(/\s/g,'').replace(',','.')) !== 0) {
      montant = -Math.abs(parseFloat(String(debit).replace(/\s/g,'').replace(',','.')));
    } else if (String(credit).trim() && !isNaN(parseFloat(String(credit).replace(/\s/g,'').replace(',','.'))) && parseFloat(String(credit).replace(/\s/g,'').replace(',','.')) !== 0) {
      montant = Math.abs(parseFloat(String(credit).replace(/\s/g,'').replace(',','.')));
    } else if (String(montantUnique).trim()) {
      const val = parseFloat(String(montantUnique).replace(/\s/g,'').replace(',','.'));
      if (!isNaN(val) && val !== 0) montant = val; // déjà signé si la colonne l'était
    }
    if (montant === null || Math.abs(montant) > 10000000) return;

    transactions.push({ dateBrute: dateBrute, description: description.slice(0, 80), montant: montant });
  });

  return transactions;
}

// FIX (retour utilisateur) : élargi pour couvrir plus de mises en page
// bancaires marocaines — certaines banques utilisent un tiret bas ou un
// espace comme séparateur de milliers dans le montant (ex: "1 234,50"
// ou "1_234.50"), et certaines affichent la date en fin de ligne plutôt
// qu'en début (date valeur après le libellé). Deux motifs sont
// désormais essayés — date en début, puis date en fin — pour couvrir
// les deux mises en page les plus fréquentes.
function _extraireTransactionsReleve(texte) {
  // AJOUT (bug réel signalé — message d'échec sans aucune piste) :
  // conserve le texte brut lu, succès ou échec, pour pouvoir le montrer
  // à l'utilisateur si aucune transaction n'est reconnue — jusqu'ici,
  // ce texte était juste jeté, obligeant à deviner pourquoi ça échouait.
  STATE._dernierTexteReleveBrut = texte;
  const transactions = [];
  const lignes = texte.split('\n').map(function(l) { return l.trim(); }).filter(Boolean);

  // FIX (autotest) : le premier motif doit être ancré en tout début de
  // ligne (^) — sans cet ancrage, une date présente n'importe où dans une
  // ligne "description d'abord, date ensuite" était quand même happée
  // par ce motif en premier (l'ordre de test étant motif 1 puis motif 2),
  // en coupant le montant au mauvais endroit et en le rendant invalide.
  const motifsLigne = [
    // Date en tout début de ligne, montant en fin (mise en page la plus courante)
    /^\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}).{3,80}?([\d\s_]{1,9}[.,]\d{2})\s*$/,
    // Date en fin de ligne (certaines banques affichent le libellé puis
    // la date valeur juste avant le montant)
    /^(.{3,80}?)(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}).{0,20}?([\d\s_]{1,9}[.,]\d{2})\s*$/,
  ];

  for (const ligne of lignes) {
    let dateBrute = null, montantBrutTexte = null, descriptionBrute = ligne;

    const m1 = ligne.match(motifsLigne[0]);
    if (m1) {
      dateBrute = m1[1];
      montantBrutTexte = m1[2];
      descriptionBrute = ligne.replace(m1[1], '').replace(m1[2], '');
    } else {
      const m2 = ligne.match(motifsLigne[1]);
      if (m2) {
        descriptionBrute = m2[1];
        dateBrute = m2[2];
        montantBrutTexte = m2[3];
      }
    }
    if (!dateBrute || !montantBrutTexte) continue;

    const montantBrut = montantBrutTexte.replace(/[\s_]/g, '').replace(',', '.');
    let montant = parseFloat(montantBrut);
    if (isNaN(montant) || montant <= 0 || montant > 10000000) continue;

    const description = descriptionBrute
      .replace(/[|;]/g, ' ')
      .trim()
      .slice(0, 80);
    if (description.length < 3) continue;

    // NOUVEAU (retour utilisateur) : montant signé — négatif pour une
    // sortie d'argent, positif pour une entrée — comme sur un vrai
    // relevé. Moins fiable qu'en Excel (pas de vraies colonnes séparées
    // dans du texte brut), mais deux indices restent exploitables : un
    // signe moins explicite juste avant le montant, ou des mots-clés
    // typiques du libellé. Si aucun des deux ne permet de trancher, le
    // montant reste positif par défaut plutôt que d'inventer une réponse
    // — dans ce cas, le rapprochement cherchera des deux côtés (voir
    // suggererRapprochements).
    const positionMontant = ligne.lastIndexOf(montantBrutTexte);
    if (positionMontant > 0 && ligne[positionMontant - 1] === '-') {
      montant = -montant;
    } else {
      const descNorm = _sansAccents(description.toLowerCase());
      const motsSortie = ['vir emis', 'virement emis', 'prlv', 'prelevement', 'retrait', 'paiement carte', 'cheque emis', 'frais'];
      if (motsSortie.some(function(m) { return descNorm.includes(m); })) montant = -montant;
    }

    transactions.push({ dateBrute: dateBrute, description: description, montant: montant });
  }
  return transactions;
}

// FIX (retour utilisateur) : ne cherchait auparavant que du côté des
// factures de vente (encaissements clients) — un virement SORTANT vers
// un fournisseur, même correspondant exactement à un achat déjà
// enregistré, s'affichait toujours comme "aucune correspondance",
// puisque STATE.achats n'était jamais consulté. Cherche désormais des
// deux côtés, et marque chaque correspondance par son type (_type)
// pour que l'affichage et la confirmation sachent quelle table mettre
// à jour.
//
// FIX (retour utilisateur) : en pratique, aucun des 3 critères n'est
// jamais parfaitement exact — le montant peut différer (frais bancaires,
// règlement partiel, arrondi), le nom peut être tronqué/mal orthographié
// par la banque, et la date d'opération bancaire tombe souvent plusieurs
// jours après la date de la facture (délai de traitement, weekend...).
// Exiger une correspondance exacte sur l'un de ces 3 critères pour
// même APPARAÎTRE dans la liste ratait donc trop de vrais rapprochements.
//
// Refait ici avec un vrai score de similarité sur chacun des 3 critères
// (tolérance large sur le montant, distance de Levenshtein sur le nom,
// tolérance élargie sur la date), combinés en un score global — une
// facture apparaît dès qu'elle a un minimum de signaux cohérents, pas
// besoin qu'un seul critère soit parfait. Toujours des suggestions à
// vérifier soi-même, jamais un lien automatique.
function _sansAccents(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Transforme une date de relevé (JJ/MM/AAAA, JJ-MM-AAAA...) en objet
// Date exploitable — tolérant sur le séparateur, comme le reste de la
// lecture de relevé.
function _parserDateReleve(dateBrute) {
  const m = String(dateBrute || '').match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (!m) return null;
  const jour = parseInt(m[1], 10), mois = parseInt(m[2], 10) - 1;
  let annee = parseInt(m[3], 10);
  if (annee < 100) annee += 2000;
  const d = new Date(annee, mois, jour);
  return isNaN(d.getTime()) ? null : d;
}

// Distance de Levenshtein classique (nombre minimal de modifications
// pour passer d'une chaîne à l'autre) — permet de détecter un nom mal
// orthographié ou tronqué par la banque, pas seulement une correspondance
// exacte ou une sous-chaîne.
function _distanceLevenshtein(a, b) {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const ligne = new Array(n + 1);
  for (let j = 0; j <= n; j++) ligne[j] = j;
  for (let i = 1; i <= m; i++) {
    let precedent = ligne[0];
    ligne[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = ligne[j];
      ligne[j] = a[i-1] === b[j-1] ? precedent : 1 + Math.min(precedent, ligne[j], ligne[j-1]);
      precedent = temp;
    }
  }
  return ligne[n];
}

// Similarité de 0 (rien en commun) à 1 (identique) entre un nom connu
// (client/fournisseur) et le libellé brut de la transaction — combine
// une recherche de sous-chaîne/mots (rapide, gère l'ordre différent des
// mots) et la distance de Levenshtein (gère les fautes de frappe/troncatures).
function _similariteNom(nomDoc, descriptionTransaction) {
  const nomNorm = _sansAccents(String(nomDoc || '').toLowerCase()).trim();
  const descNorm = _sansAccents(String(descriptionTransaction || '').toLowerCase());
  if (!nomNorm || nomNorm.length < 2) return 0;

  if (descNorm.includes(nomNorm)) return 1; // nom complet retrouvé tel quel

  const motsNom = nomNorm.split(/\s+/).filter(function(m) { return m.length >= 3; });
  const motsDesc = descNorm.split(/\s+/).filter(function(m) { return m.length >= 3; });
  if (!motsNom.length) return 0;

  // Pour chaque mot du nom, cherche le meilleur mot correspondant dans la
  // description (sous-chaîne, ou Levenshtein tolérant ~30% de différence
  // pour absorber une faute de frappe/troncature de la banque).
  let scoreMots = 0;
  motsNom.forEach(function(mot) {
    let meilleur = 0;
    motsDesc.forEach(function(motDesc) {
      if (motDesc.includes(mot) || mot.includes(motDesc)) { meilleur = Math.max(meilleur, 1); return; }
      const dist = _distanceLevenshtein(mot, motDesc);
      const sim = 1 - dist / Math.max(mot.length, motDesc.length);
      meilleur = Math.max(meilleur, sim);
    });
    scoreMots += meilleur >= 0.7 ? meilleur : 0; // ignore les correspondances trop faibles
  });
  return Math.min(1, scoreMots / motsNom.length);
}

// Score de montant : compare au SOLDE RESTANT dû (pas au montant total de
// la facture) — indispensable pour les acomptes et paiements en
// plusieurs fois. Une transaction plus petite que le solde restant reste
// un candidat plausible (paiement partiel), avec un score modéré plutôt
// qu'une exclusion — impossible de deviner à l'avance le montant exact
// d'un acompte.
function _scoreMontant(montantRestant, montantTransaction) {
  const restant = Number(montantRestant) || 0;
  const trans = Number(montantTransaction) || 0;
  if (restant <= 0 || trans <= 0) return 0;
  const ecart = Math.abs(restant - trans);
  const ecartPct = ecart / restant;
  // Solde complet (avec tolérance pour frais bancaires/arrondis)
  if (ecart < 1) return 1;
  if (ecartPct <= 0.02) return 0.9;
  if (ecartPct <= 0.05) return 0.7;
  if (ecartPct <= 0.10) return 0.5;
  if (ecartPct <= 0.20) return 0.25;
  // Paiement partiel plausible : transaction plus petite que le solde
  // restant (acompte, tranche) — jamais exclu, score modéré.
  if (trans < restant) {
    const proportion = trans / restant;
    return proportion >= 0.10 ? 0.4 : 0.15;
  }
  return 0; // transaction nettement plus grande que ce qui est encore dû
}

// Score de date : dégressif selon l'écart en jours — une opération
// bancaire tombe souvent plusieurs jours après la date de la facture
// (délai de traitement, weekend, virement programmé...), tolérance donc
// plus large qu'un simple "même jour".
function _scoreDate(dateDoc, dateTransactionBrute) {
  const dDoc = dateDoc ? new Date(dateDoc) : null;
  const dTrans = _parserDateReleve(dateTransactionBrute);
  if (!dDoc || !dTrans || isNaN(dDoc.getTime())) return 0;
  const ecartJours = Math.abs((dTrans - dDoc) / 86400000);
  if (ecartJours <= 2) return 1;
  if (ecartJours <= 7) return 0.7;
  if (ecartJours <= 15) return 0.4;
  if (ecartJours <= 30) return 0.15;
  return 0;
}

// NOUVEAU (retour utilisateur) : les règles apprises sont chargées une
// fois par session et gardées en mémoire — évite de refaire un appel
// réseau à chaque transaction analysée. STATE.reglesRapprochement est un
// tableau de { motif, nom_cible, type }.
async function chargerReglesRapprochement() {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/regles_rapprochement?user_id=eq.' + (STATE.entrepriseId || sb.user?.id), {
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token }
    });
    STATE.reglesRapprochement = r.ok ? ((await r.json()) || []) : [];
  } catch(e) { STATE.reglesRapprochement = []; }
}

// Cherche si une règle apprise correspond au libellé de la transaction —
// retourne le nom cible enregistré si oui, sinon null. Recherche
// insensible aux accents/casse, comme le reste du système.
function _regleCorrespondante(descriptionTransaction, type) {
  const descNorm = _sansAccents(String(descriptionTransaction || '').toLowerCase());
  const regles = STATE.reglesRapprochement || [];
  const trouvee = regles.find(function(r) {
    return r.type === type && descNorm.includes(_sansAccents(String(r.motif || '').toLowerCase()));
  });
  return trouvee || null;
}

// NOUVEAU (retour utilisateur) : détecte si la référence de la facture/
// de l'achat (ex: "FAC-2026-001") apparaît telle quelle dans le libellé
// bancaire — arrive quand le client indique la référence en communication
// du virement. Signal très fiable quand présent, quasiment jamais un
// hasard vu la précision d'une référence de facture.
function _scoreReference(refDoc, descriptionTransaction) {
  const refNorm = _sansAccents(String(refDoc || '').toLowerCase()).replace(/\s/g, '');
  const descNorm = _sansAccents(String(descriptionTransaction || '').toLowerCase()).replace(/\s/g, '');
  if (refNorm && refNorm.length >= 4 && descNorm.includes(refNorm)) return 1;
  return 0;
}

// Score global pondéré et EXPLICABLE — chaque composante est renvoyée en
// détail, affichable pour que l'entreprise comprenne pourquoi une
// proposition est classée où elle l'est (pas une boîte noire).
// Une règle apprise ou une référence retrouvée dans le libellé sont des
// signaux quasi certains — ils dominent largement le score final dès
// qu'ils sont présents, même si montant/nom/date sont imparfaits.
function _scoreGlobalCorrespondance(montantDoc, montantTransaction, nomDoc, descriptionTransaction, dateDoc, dateTransactionBrute, refDoc, type) {
  const sMontant = _scoreMontant(montantDoc, montantTransaction);
  const sNom = _similariteNom(nomDoc, descriptionTransaction);
  const sDate = _scoreDate(dateDoc, dateTransactionBrute);
  const sReference = _scoreReference(refDoc, descriptionTransaction);
  const regle = _regleCorrespondante(descriptionTransaction, type);
  // Une règle apprise dit explicitement "ce libellé = ce client/fournisseur"
  // — mais le NOM CIBLE de la règle doit encore correspondre au document
  // évalué (une règle sert à plusieurs factures du même client, pas à en
  // désigner une seule) : le score de règle ne s'applique que si le nom du
  // document correspond au nom_cible de la règle trouvée.
  const sRegle = (regle && _sansAccents(String(nomDoc||'').toLowerCase()).includes(_sansAccents(String(regle.nom_cible||'').toLowerCase()))) ? 1 : 0;

  // FIX (retour utilisateur) : "la première règle à prendre : nom du
  // fournisseur/client = nom du libellé de paiement" — le NOM est
  // maintenant le signal prioritaire, pas le montant. Un même nom
  // clairement retrouvé dans le libellé est en soi un très bon indice,
  // même si le montant ne correspond pas exactement (accompte, écart de
  // frais...). Le montant reste important mais vient renforcer le nom,
  // pas l'inverse.
  const base = sNom * 0.40 + sMontant * 0.30 + sDate * 0.15 + sReference * 0.15;
  // Référence et règle sont des signaux quasi certains : s'ils sont
  // présents, on relève fortement le plancher du score plutôt que de le
  // simplement additionner — pour qu'une référence exacte l'emporte
  // même face à un montant très différent (règlement partiel imprévu).
  // Un nom parfaitement identique fait de même : c'est le critère
  // prioritaire demandé, il doit pouvoir porter le score seul si besoin.
  const total = Math.max(base, sReference >= 1 ? 0.85 : 0, sRegle >= 1 ? 0.8 : 0, sNom >= 1 ? 0.7 : 0);

  return {
    total: total,
    detail: { montant: sMontant, nom: sNom, date: sDate, reference: sReference, regle: sRegle > 0 }
  };
}

function suggererRapprochements(transactions) {
  // FIX (retour utilisateur) : une facture reste candidate tant qu'il lui
  // reste un solde à recevoir — pas seulement tant qu'elle n'a jamais
  // reçu aucun paiement. Indispensable pour les acomptes et paiements en
  // plusieurs fois : une facture ayant déjà reçu un premier acompte doit
  // continuer à apparaître pour le paiement suivant.
  // FIX (audit) : utilisait STATE.factures/achats en dur — toujours les
  // documents de l'entreprise CONNECTÉE, jamais ceux du client consulté
  // par un comptable. _collectionActuelle() existait déjà pour ça mais
  // n'était appelée nulle part dans ce fichier avant ce correctif.
  const facturesCandidates = _collectionActuelle('facture').filter(function(f) {
    if (f.statut === 'refusee' || f.statut === 'annulee' || f.statut === 'brouillon') return false;
    return (Number(f.ttc) || 0) - (Number(f.montant_recu) || 0) > 0.5;
  });
  const achatsCandidats = _collectionActuelle('achat').filter(function(a) {
    return (Number(a.ttc) || 0) - (Number(a.montant_recu) || 0) > 0.5;
  });
  // Seuil minimal pour même apparaître comme proposition — évite de
  // noyer l'entreprise sous des dizaines de factures sans aucun rapport
  // réel, tout en restant assez large pour capter un règlement partiel
  // avec un nom mal reconnu, par exemple.
  const SEUIL_MINIMAL = 0.15;

  return transactions.map(function(t) {
    // NOUVEAU (retour utilisateur) : ne cherche du côté factures que si
    // la transaction est une ENTRÉE d'argent (ou si le sens n'a pas pu
    // être détecté — mieux vaut chercher un peu trop large que rater un
    // vrai rapprochement à cause d'une détection de sens imparfaite),
    // et du côté achats que si c'est une SORTIE. Empêche par exemple un
    // paiement fournisseur de se faire proposer contre une facture de
    // vente au même montant, par pur hasard.
    // NOUVEAU (retour utilisateur) : le sens se lit directement sur le
    // signe du montant — négatif = sortie, positif = entrée. Plus de
    // champ séparé à maintenir en double.
    const chercherFactures = t.montant >= 0;
    const chercherAchats = t.montant <= 0;
    const montantAbs = Math.abs(t.montant);

    const correspondancesFactures = !chercherFactures ? [] : facturesCandidates.map(function(f) {
      const soldeRestant = (Number(f.ttc) || 0) - (Number(f.montant_recu) || 0);
      const s = _scoreGlobalCorrespondance(soldeRestant, montantAbs, f.client, t.description, f.echeance || f.date_emission, t.dateBrute, f.ref, 'facture');
      // NOUVEAU (retour utilisateur) : nombre de transactions déjà liées
      // à cette facture (acomptes précédents) — information utile, pas
      // un blocage, puisqu'un paiement en plusieurs fois est normal.
      const dejaLiees = (f.transactions_bancaires_liees || []).length;
      return { id: f.id, ref: f.ref, client: f.client, _type: 'facture', _score: s.total, _detail: s.detail, _soldeRestant: soldeRestant, _dejaLiees: dejaLiees };
    }).filter(function(c) { return c._score >= SEUIL_MINIMAL; });

    const correspondancesAchats = !chercherAchats ? [] : achatsCandidats.map(function(a) {
      const soldeRestant = (Number(a.ttc) || 0) - (Number(a.montant_recu) || 0);
      const s = _scoreGlobalCorrespondance(soldeRestant, montantAbs, a.fournisseur, t.description, a.echeance || a.date_achat, t.dateBrute, a.ref_fournisseur, 'achat');
      const dejaLiees = (a.transactions_bancaires_liees || []).length;
      return { id: a.id, ref: a.ref_fournisseur || '', client: a.fournisseur || '', _type: 'achat', _score: s.total, _detail: s.detail, _soldeRestant: soldeRestant, _dejaLiees: dejaLiees };
    }).filter(function(c) { return c._score >= SEUIL_MINIMAL; });

    // Meilleur score global en premier — toujours une proposition,
    // jamais un choix imposé.
    const toutes = correspondancesFactures.concat(correspondancesAchats).sort(function(a, b) { return b._score - a._score; });
    return Object.assign({}, t, { correspondances: toutes });
  });
}

// FIX (retour utilisateur) : STATE._transactionsReleveActuel n'existait
// qu'en mémoire vive — changer d'écran ne le viderait normalement pas,
// mais recharger la page (ou une session qui se réinitialise) faisait
// tout disparaître, y compris les transactions déjà traitées, obligeant
// à tout ré-analyser depuis zéro. Sauvegardé maintenant dans le
// stockage local du navigateur, par relevé — restauré automatiquement
// si ce même relevé est réanalysé plus tard, sans perdre l'état déjà
// confirmé.
function _cleStockageReleve(releveId) {
  return 'bp_releve_transactions_' + releveId;
}
function _sauvegarderTransactionsReleveLocal(releveId, transactions) {
  try {
    localStorage.setItem(_cleStockageReleve(releveId), JSON.stringify(transactions));
  } catch(e) { console.warn('Sauvegarde locale du relevé impossible:', e); }
}
function _sauvegarderResumeReleveLocal(releveId, resume) {
  try { localStorage.setItem(_cleStockageReleve(releveId) + '_resume', JSON.stringify(resume || null)); } catch (e) {}
}
function _chargerResumeReleveLocal(releveId) {
  try { var b = localStorage.getItem(_cleStockageReleve(releveId) + '_resume'); return b ? JSON.parse(b) : null; } catch (e) { return null; }
}
// Bandeau des soldes : solde initial, mouvements, solde final, et contrôle du calcul.
function _htmlResumeReleve() {
  var tr = STATE._transactionsReleveActuel || [];
  if (!tr.length) return '';
  var r = STATE._resumeReleve || {};
  var deb = 0, cre = 0;
  tr.forEach(function (t) { if (t.montant < 0) deb += -t.montant; else cre += t.montant; });
  deb = Math.round(deb * 100) / 100; cre = Math.round(cre * 100) / 100;
  var m = function (n) { return fmt(n) + ' MAD'; };
  var carte = function (lib, val, coul) { return '<div class="rl-carte"><div class="rl-lib">' + lib + '</div><div class="rl-val" style="color:' + (coul || '#14241F') + '">' + val + '</div></div>'; };
  var haut = '';
  var ok = r.soldeInitial != null && r.soldeFinal != null;
  haut += carte('Solde initial', r.soldeInitial != null ? m(r.soldeInitial) : '—');
  haut += carte('Total débits', '-' + m(deb), '#B23A2E');
  haut += carte('Total crédits', '+' + m(cre), '#55702E');
  haut += carte('Solde final', r.soldeFinal != null ? m(r.soldeFinal) : '—');
  var verdict;
  if (ok) {
    var ecart = Math.round((r.soldeInitial + cre - deb - r.soldeFinal) * 100) / 100;
    verdict = Math.abs(ecart) < 0.01
      ? '<div class="rl-verdict rl-ok">✅ Solde vérifié : ' + m(r.soldeInitial) + ' + ' + m(cre) + ' − ' + m(deb) + ' = ' + m(r.soldeFinal) + '</div>'
      : '<div class="rl-verdict rl-ko">⚠️ Écart de ' + m(Math.abs(ecart)) + ' : au moins une ligne est mal lue ou manquante. Comparez avec le relevé avant de rapprocher.</div>';
  } else {
    verdict = '<div class="rl-verdict rl-info">ℹ️ Soldes non lus sur ce relevé. Mouvement net : ' + m(cre - deb) + '</div>';
  }
  return '<div class="rl-resume">' + haut + '</div>' + verdict;
}
function _chargerTransactionsReleveLocal(releveId) {
  try {
    const brut = localStorage.getItem(_cleStockageReleve(releveId));
    return brut ? JSON.parse(brut) : null;
  } catch(e) { return null; }
}

// FIX (audit) : l'écran de rapprochement est partagé entre entreprise et
// comptable, mais son bouton retour était codé en dur vers 'releves'
// (écran entreprise) — un comptable natif (hors "mode entreprise") qui
// l'utilisait se retrouvait donc éjecté vers un écran qui n'a pas de
// sens pour lui. Ce correctif est ciblé à cet écran ; le chantier plus
// large de tous les boutons retour de l'app reste à faire séparément.
function retourApresRapprochementReleve() {
  if (typeof CPT !== 'undefined' && CPT.role === 'comptable' && !CPT.modeEntreprise) {
    goScreen('cpt-entreprise', null);
  } else {
    goScreen('releves', null);
  }
}

async function analyserReleve(releveId, skipNavigation) {
  // FIX (audit) : point d'entrée manquant côté comptable — le moteur de
  // rapprochement (_collectionActuelle, plus bas) savait déjà distinguer
  // CPT.currentFactures/Achats du contexte entreprise, mais cette
  // fonction, elle, ne cherchait le relevé QUE dans STATE.releves (les
  // relevés de l'entreprise connectée). Un comptable consultant un
  // relevé partagé par un client (via renderCptReleves(), qui les
  // stocke dans window._releves_cpt_cache) tombait donc toujours sur
  // "relevé introuvable".
  const estComptable = typeof CPT !== 'undefined' && CPT.role === 'comptable' && !CPT.modeEntreprise;
  const releve = estComptable
    ? (window._releves_cpt_cache || []).find(function(r) { return String(r.id) === String(releveId); })
    : (STATE.releves || []).find(function(r) { return String(r.id) === String(releveId); });
  if (!releve) { showToast('Relevé introuvable', 'error'); return; }

  // Restaure directement depuis le stockage local si ce relevé a déjà
  // été analysé auparavant — évite de tout refaire, et conserve l'état
  // de ce qui était déjà confirmé.
  const dejaAnalyse = _chargerTransactionsReleveLocal(releveId);
  if (dejaAnalyse && dejaAnalyse.length) {
    STATE._transactionsReleveActuel = dejaAnalyse;
    STATE._releveActuelId = releveId;
    STATE._resumeReleve = _chargerResumeReleveLocal(releveId);
    renderTransactionsReleve();
    if (!skipNavigation) goScreen('rapprochement-releve', null);
    return true;
  }

  // Photo ou PDF = lecture automatique (OCR) : module payant. Excel, CSV, OFX... restent ouverts.
  const _mimeReleve = ((releve.data || '').match(/^data:([^;]+);base64,/) || [])[1] || '';
  if ((/^image\//.test(_mimeReleve) || _mimeReleve === 'application/pdf') && typeof verifierAccesFeature === 'function' && !verifierAccesFeature('ocr_releves', 'Lecture des relevés bancaires (OCR)')) return;
  showToast('🔍 Lecture du relevé en cours...');
  // NOUVEAU (retour utilisateur) : charge les règles de rapprochement
  // apprises avant de lancer le matching — sans ça, une règle enregistrée
  // lors d'une session précédente ne serait jamais prise en compte.
  if (!STATE.reglesRapprochement) await chargerReglesRapprochement();
  const transactions = await lireReleveBancaire(releve.data, releve.nom_fichier);
  if (!transactions || !transactions.length) {
    // FIX (bug réel signalé — message trompeur, sans piste concrète) :
    // au lieu d'un simple toast qui laisse deviner, on montre
    // directement ce que la lecture a trouvé (texte brut du PDF/photo,
    // ou en-têtes de colonnes pour un Excel) — de quoi comprendre
    // immédiatement si le fichier est illisible, vide, ou juste dans un
    // format que les motifs de reconnaissance ne couvrent pas encore.
    _afficherDiagnosticEchecLectureReleve();
    return false;
  }
  // NOUVEAU (retour utilisateur) : le titulaire valide la lecture (en-têtes
  // ignorés, 1ère → dernière opération, contrôle des soldes) avant tout rapprochement.
  let transactionsValidees = transactions;
  if (typeof window._validerLectureReleve === 'function') {
    transactionsValidees = await window._validerLectureReleve(transactions, STATE._resumeReleve);
    if (!transactionsValidees || !transactionsValidees.length) {
      showToast('Import annulé — rien n\'a été enregistré', 'error');
      return false;
    }
  }
  const avecSuggestions = suggererRapprochements(transactionsValidees);
  STATE._transactionsReleveActuel = avecSuggestions;
  STATE._releveActuelId = releveId;
  _sauvegarderTransactionsReleveLocal(releveId, avecSuggestions);
  _sauvegarderResumeReleveLocal(releveId, STATE._resumeReleve);
  renderTransactionsReleve();
  if (!skipNavigation) goScreen('rapprochement-releve', null);
  return true;
}

// AJOUT (retour utilisateur — comptable bloqué) : jusqu'ici, rapprocher
// une facture depuis sa fiche exigeait d'être d'abord passé par l'écran
// "Relevés" pour ouvrir et analyser manuellement un relevé — sans ça,
// le bouton "🏦 Rapprocher" se contentait d'un message d'erreur. Cette
// fonction va chercher elle-même, en arrière-plan, la liste des relevés
// disponibles (celle du client consulté pour un comptable, la sienne
// pour une entreprise), sans que l'utilisateur ait besoin de s'y rendre.
async function _assurerListeReleves() {
  const estComptable = typeof CPT !== 'undefined' && CPT.role === 'comptable' && !CPT.modeEntreprise;
  if (estComptable) {
    if (window._releves_cpt_cache && window._releves_cpt_cache.length) return window._releves_cpt_cache;
    try {
      const resp = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_releves_entreprise', {
        method: 'POST',
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_entreprise_id: CPT.currentEntrepriseId })
      });
      const releves = resp.ok ? ((await resp.json()) || []) : [];
      window._releves_cpt_cache = releves;
      return releves;
    } catch (e) { return []; }
  }
  if (STATE.releves && STATE.releves.length) return STATE.releves;
  if (typeof loadReleves === 'function') await loadReleves();
  return STATE.releves || [];
}

// NOUVEAU (retour utilisateur) : force une vraie relecture du fichier,
// en ignorant la version sauvegardée localement — utile si le relevé a
// changé, ou en cas de doute sur la fiabilité de ce qui est affiché.
async function reanalyserReleveDepuisZero(releveId) {
  try { localStorage.removeItem(_cleStockageReleve(releveId)); } catch(e) {}
  await analyserReleve(releveId);
}

// FIX (retour utilisateur) : "4000" et "4000.00" désignaient la même
// transaction mais étaient deux chaînes DIFFÉRENTES pour la détection
// "déjà rapprochée" — un montant sans décimales fixes ici, un autre
// avec .toFixed(2) dans _appliquerAllocationRapprochement(). Résultat
// concret : une facture déjà rapprochée réapparaissait comme "à
// rapprocher" à chaque nouvel import du même relevé, obligeant à tout
// refaire. Format maintenant strictement identique partout dans ce
// fichier — voir aussi _appliquerAllocationRapprochement().
// NOUVEAU (retour utilisateur) : centralise la question "où chercher ce
// document" — côté entreprise (STATE.factures/achats) ou côté comptable
// en train de consulter un client précis (CPT.currentFactures/Achats).
// Réutilisée partout dans ce fichier pour éviter que chaque fonction
// refasse ce choix elle-même et l'oublie côté comptable, comme c'était
// le cas avant ce correctif.
function _collectionActuelle(type) {
  const estComptable = typeof CPT !== 'undefined' && CPT.role === 'comptable';
  if (estComptable) return type === 'achat' ? (CPT.currentAchats || []) : (CPT.currentFactures || []);
  return type === 'achat' ? (STATE.achats || []) : (STATE.factures || []);
}

// FIX (bug racine trouvé — bouton "Créer une règle" injoignable) :
// JSON.stringify() produit des guillemets DOUBLES ("..."), incompatibles
// avec un attribut onclick="..." lui-même délimité par des guillemets
// doubles — le HTML se coupait au premier guillemet rencontré, rendant
// le bouton inutilisable (silencieusement, ou avec une erreur JS
// "Unexpected end of input" selon le navigateur). Ce helper produit à la
// place une chaîne JS entre guillemets SIMPLES, avec échappement des
// guillemets simples et des antislashs éventuels dans la valeur elle-même
// (ex : un nom de client avec une apostrophe).
function _valeurPourOnclick(valeur) {
  return valeurPourOnclick(valeur == null ? '' : String(valeur));
}

function _construireRefTransaction(t) {
  return (t.dateBrute || '') + '|' + Math.abs(Number(t.montant) || 0).toFixed(2) + '|' + (t.description || '').slice(0, 60);
}

// NOUVEAU (retour utilisateur) : filtres sur l'écran de rapprochement —
// statut de liaison, montant, nom d'entreprise associée, recherche libre
// dans le libellé, et niveau de confiance. Les filtres se combinent tous
// entre eux (ET logique), comme les filtres déjà en place ailleurs dans
// l'app (écran Stats).
STATE._filtreReleveStatut = STATE._filtreReleveStatut || 'tous';
STATE._filtreReleveRecherche = STATE._filtreReleveRecherche || '';
STATE._filtreReleveMontantMin = STATE._filtreReleveMontantMin || null;
STATE._filtreReleveMontantMax = STATE._filtreReleveMontantMax || null;
STATE._filtreReleveConfiance = STATE._filtreReleveConfiance || 'tous';

// Retrouve, pour une transaction donnée, le document déjà lié s'il y en
// a un — réutilisé à la fois par le filtre "Liées/Non liées" et par le
// rendu de chaque ligne, pour ne calculer ça qu'une seule fois par appel.
function _documentLieATransaction(t) {
  const refTransaction = _construireRefTransaction(t);
  return _collectionActuelle('facture').find(function(f) { return (f.transactions_bancaires_liees || []).includes(refTransaction); })
    || _collectionActuelle('achat').find(function(a) { return (a.transactions_bancaires_liees || []).includes(refTransaction); });
}

function _appliquerFiltresReleve(transactionsAvecIndex) {
  const q = _sansAccents(STATE._filtreReleveRecherche.toLowerCase().trim());
  return transactionsAvecIndex.filter(function(item) {
    const t = item.t;
    const estLiee = !!(t._traitee || _documentLieATransaction(t));

    if (STATE._filtreReleveStatut === 'liees' && !estLiee) return false;
    if (STATE._filtreReleveStatut === 'non-liees' && estLiee) return false;

    // AJOUT (demande utilisateur) : filtrer par sens — utile vu que
    // chaque ligne affiche déjà ce signal (montant en vert/rouge), mais
    // impossible jusqu'ici d'isoler uniquement les entrées ou sorties.
    if (STATE._filtreReleveSens === 'entrees' && t.montant < 0) return false;
    if (STATE._filtreReleveSens === 'sorties' && t.montant >= 0) return false;

    // AJOUT (demande utilisateur) : filtrer par période — chaque ligne
    // affiche déjà sa date, mais aucun moyen de restreindre à une plage.
    // Les transactions n'ont qu'une date texte brute (dateBrute,
    // format banque variable) — on la parse avec _parserDateReleve(),
    // déjà utilisée ailleurs pour le score de correspondance.
    if (STATE._filtreReleveDateDebut || STATE._filtreReleveDateFin) {
      const dParsed = _parserDateReleve(t.dateBrute);
      if (!dParsed) return false;
      const dISO = dParsed.getFullYear() + '-' + String(dParsed.getMonth()+1).padStart(2,'0') + '-' + String(dParsed.getDate()).padStart(2,'0');
      if (STATE._filtreReleveDateDebut && dISO < STATE._filtreReleveDateDebut) return false;
      if (STATE._filtreReleveDateFin && dISO > STATE._filtreReleveDateFin) return false;
    }

    if (q && !_sansAccents((t.description||'').toLowerCase()).includes(q)) return false;

    const montantAbs = Math.abs(t.montant);
    if (STATE._filtreReleveMontantMin != null && montantAbs < STATE._filtreReleveMontantMin) return false;
    if (STATE._filtreReleveMontantMax != null && montantAbs > STATE._filtreReleveMontantMax) return false;

    if (STATE._filtreReleveConfiance !== 'tous' && !estLiee) {
      const meilleurScore = (t.correspondances && t.correspondances.length) ? t.correspondances[0]._score : 0;
      if (STATE._filtreReleveConfiance === 'forte' && meilleurScore < 0.75) return false;
      if (STATE._filtreReleveConfiance === 'probable' && (meilleurScore < 0.5 || meilleurScore >= 0.75)) return false;
      if (STATE._filtreReleveConfiance === 'faible' && meilleurScore >= 0.5) return false;
      if (STATE._filtreReleveConfiance === 'aucune' && (t.correspondances && t.correspondances.length > 0)) return false;
    }
    return true;
  });
}

// FIX (retour utilisateur — perte de focus) : ces changements ne
// doivent rafraîchir QUE le tableau des lignes, jamais reconstruire la
// barre de filtres elle-même (qui contient le champ de recherche en
// cours de frappe) — voir _rafraichirLignesReleve() plus haut.
function changerFiltreReleveStatut(valeur) { STATE._filtreReleveStatut = valeur; _rafraichirLignesReleve(); }
function changerFiltreReleveConfiance(valeur) { STATE._filtreReleveConfiance = valeur; _rafraichirLignesReleve(); }
function changerFiltreReleveSens(valeur) { STATE._filtreReleveSens = valeur; _rafraichirLignesReleve(); }
function rechercherDansReleve(valeur) { STATE._filtreReleveRecherche = valeur; _rafraichirLignesReleve(); }
function appliquerFiltreMontantReleve() {
  const min = el('releve-filtre-montant-min')?.value;
  const max = el('releve-filtre-montant-max')?.value;
  STATE._filtreReleveMontantMin = min ? parseFloat(min) : null;
  STATE._filtreReleveMontantMax = max ? parseFloat(max) : null;
  _rafraichirLignesReleve();
}
function appliquerFiltreDateReleve() {
  STATE._filtreReleveDateDebut = el('releve-filtre-date-debut')?.value || null;
  STATE._filtreReleveDateFin = el('releve-filtre-date-fin')?.value || null;
  _rafraichirLignesReleve();
}
function effacerFiltresReleve() {
  STATE._filtreReleveStatut = 'tous';
  STATE._filtreReleveRecherche = '';
  STATE._filtreReleveMontantMin = null;
  STATE._filtreReleveMontantMax = null;
  STATE._filtreReleveSens = 'tous';
  STATE._filtreReleveDateDebut = null;
  STATE._filtreReleveDateFin = null;
  STATE._filtreReleveConfiance = 'tous';
  STATE._triReleve = 'defaut';
  el('releve-filtre-recherche') && (el('releve-filtre-recherche').value = '');
  el('releve-filtre-montant-min') && (el('releve-filtre-montant-min').value = '');
  el('releve-filtre-montant-max') && (el('releve-filtre-montant-max').value = '');
  el('releve-filtre-statut') && (el('releve-filtre-statut').value = 'tous');
  el('releve-filtre-confiance') && (el('releve-filtre-confiance').value = 'tous');
  el('releve-tri') && (el('releve-tri').value = 'defaut');
  _rafraichirLignesReleve();
}

// AJOUT (demande utilisateur) : tri par date ou par montant, dans les
// deux sens. S'applique APRÈS les filtres, sur ce qui reste affiché.
function changerTriReleve(valeur) { STATE._triReleve = valeur; _rafraichirLignesReleve(); }

function _appliquerTriReleve(items) {
  const tri = STATE._triReleve || 'defaut';
  if (tri === 'defaut') return items;
  const copie = items.slice();
  copie.sort(function(a, b) {
    if (tri === 'date-desc' || tri === 'date-asc') {
      const da = _parserDateReleve(a.t.dateBrute);
      const db = _parserDateReleve(b.t.dateBrute);
      const va = da ? da.getTime() : 0;
      const vb = db ? db.getTime() : 0;
      return tri === 'date-desc' ? vb - va : va - vb;
    }
    if (tri === 'montant-desc') return Math.abs(b.t.montant) - Math.abs(a.t.montant);
    if (tri === 'montant-asc') return Math.abs(a.t.montant) - Math.abs(b.t.montant);
    // AJOUT (demande utilisateur) : tri alphabétique sur le libellé,
    // déclenché en cliquant sur l'en-tête de colonne "Libellé".
    if (tri === 'libelle-asc') return (a.t.description||'').localeCompare(b.t.description||'', 'fr');
    if (tri === 'libelle-desc') return (b.t.description||'').localeCompare(a.t.description||'', 'fr');
    return 0;
  });
  return copie;
}

// AJOUT (demande utilisateur) : tri directement en cliquant sur l'en-tête
// de colonne (Date / Libellé / Débit / Crédit), en plus du menu
// déroulant — bascule croissant/décroissant à chaque clic sur la même
// colonne.
function trierParColonneReleve(colonne) {
  const tri = STATE._triReleve;
  if (colonne === 'date') STATE._triReleve = (tri === 'date-desc') ? 'date-asc' : 'date-desc';
  else if (colonne === 'montant') STATE._triReleve = (tri === 'montant-desc') ? 'montant-asc' : 'montant-desc';
  else if (colonne === 'libelle') STATE._triReleve = (tri === 'libelle-asc') ? 'libelle-desc' : 'libelle-asc';
  _rafraichirLignesReleve();
}

function _barreFiltresReleve() {
  return '<div style="padding:0 20px 10px">' +
    // NOUVEAU (retour utilisateur) : accès direct à la gestion des
    // règles apprises — jusqu'ici, aucun écran ne permettait de les
    // revoir ou d'en supprimer une une fois créées.
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px">' +
      '<span onclick="ouvrirGestionRegles()" style="font-size:12px;color:#1B5E4B;text-decoration:underline;cursor:pointer">🔒 Gérer mes règles (' + (STATE.reglesRapprochement||[]).length + ')</span>' +
      // AJOUT (fonction déjà codée, jamais affichée) : reanalyserReleveDepuisZero()
      // existait pour relancer le rapprochement automatique depuis zéro
      // (utile après avoir créé une nouvelle règle ou ajouté des
      // factures) — sans bouton nulle part pour le déclencher.
      (STATE._releveActuelId ? '<span onclick="if(confirm(' + valeurPourOnclick('Relancer analyse depuis zéro ? Les correspondances déjà proposées seront recalculées.') + '))reanalyserReleveDepuisZero(' + valeurPourOnclick(STATE._releveActuelId) + ')" style="font-size:12px;color:#5B6B64;text-decoration:underline;cursor:pointer">🔄 Réanalyser</span>' : '') +
      // AJOUT (demande utilisateur) : les deux exports comptables
      // existaient déjà en code mais n'étaient déclenchables depuis
      // AUCUN bouton nulle part dans l'app — rendus accessibles ici,
      // là où on vient justement de faire les rapprochements.
      '<span style="display:flex;gap:10px">' +
        '<span onclick="exporterRapprochementComptable()" style="font-size:12px;color:#5B6B64;text-decoration:underline;cursor:pointer">📄 Export résumé</span>' +
        '<span onclick="exporterEcrituresRapprochement()" style="font-size:12px;color:#1B5E4B;text-decoration:underline;cursor:pointer;font-weight:600">📊 Export écritures (partie double)</span>' +
      '</span>' +
    '</div>' +
    '<input id="releve-filtre-recherche" class="f-inp" placeholder="🔍 Rechercher dans le libellé..." value="' + escapeHTML(STATE._filtreReleveRecherche) + '" oninput="rechercherDansReleve(this.value)" style="margin-bottom:8px">' +
    '<div style="display:flex;gap:8px;margin-bottom:8px">' +
      '<select id="releve-filtre-statut" class="f-inp" style="flex:1" onchange="changerFiltreReleveStatut(this.value)">' +
        '<option value="tous"' + (STATE._filtreReleveStatut==='tous'?' selected':'') + '>Toutes</option>' +
        '<option value="liees"' + (STATE._filtreReleveStatut==='liees'?' selected':'') + '>Déjà liées</option>' +
        '<option value="non-liees"' + (STATE._filtreReleveStatut==='non-liees'?' selected':'') + '>Non liées</option>' +
      '</select>' +
      '<select id="releve-filtre-confiance" class="f-inp" style="flex:1" onchange="changerFiltreReleveConfiance(this.value)">' +
        '<option value="tous"' + (STATE._filtreReleveConfiance==='tous'?' selected':'') + '>Toute confiance</option>' +
        '<option value="forte"' + (STATE._filtreReleveConfiance==='forte'?' selected':'') + '>✓✓ Forte</option>' +
        '<option value="probable"' + (STATE._filtreReleveConfiance==='probable'?' selected':'') + '>✓ Probable</option>' +
        '<option value="faible"' + (STATE._filtreReleveConfiance==='faible'?' selected':'') + '>? À vérifier</option>' +
        '<option value="aucune"' + (STATE._filtreReleveConfiance==='aucune'?' selected':'') + '>Aucune correspondance</option>' +
      '</select>' +
    '</div>' +
    // AJOUT (demande utilisateur) : filtre par sens — la couleur du
    // montant indique déjà entrée/sortie, mais rien ne permettait de
    // n'afficher que l'un ou l'autre.
    '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">' +
      '<input type="number" id="releve-filtre-montant-min" class="f-inp" placeholder="Montant min" value="' + (STATE._filtreReleveMontantMin!=null?STATE._filtreReleveMontantMin:'') + '" onchange="appliquerFiltreMontantReleve()" style="flex:1">' +
      '<span style="font-size:12px;color:#66746D">à</span>' +
      '<input type="number" id="releve-filtre-montant-max" class="f-inp" placeholder="Montant max" value="' + (STATE._filtreReleveMontantMax!=null?STATE._filtreReleveMontantMax:'') + '" onchange="appliquerFiltreMontantReleve()" style="flex:1">' +
      '<select id="releve-filtre-sens" class="f-inp" style="flex:1" onchange="changerFiltreReleveSens(this.value)">' +
        '<option value="tous"' + ((STATE._filtreReleveSens||'tous')==='tous'?' selected':'') + '>Entrées et sorties</option>' +
        '<option value="entrees"' + (STATE._filtreReleveSens==='entrees'?' selected':'') + '>Entrées seulement</option>' +
        '<option value="sorties"' + (STATE._filtreReleveSens==='sorties'?' selected':'') + '>Sorties seulement</option>' +
      '</select>' +
    '</div>' +
    // AJOUT (demande utilisateur) : filtre par période.
    '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">' +
      '<input type="date" id="releve-filtre-date-debut" class="f-inp" value="' + (STATE._filtreReleveDateDebut||'') + '" onchange="appliquerFiltreDateReleve()" style="flex:1">' +
      '<span style="font-size:12px;color:#66746D">à</span>' +
      '<input type="date" id="releve-filtre-date-fin" class="f-inp" value="' + (STATE._filtreReleveDateFin||'') + '" onchange="appliquerFiltreDateReleve()" style="flex:1">' +
    '</div>' +
    // AJOUT (demande utilisateur) : tri par date ou par montant.
    '<div style="margin-bottom:8px">' +
      '<select id="releve-tri" class="f-inp" onchange="changerTriReleve(this.value)">' +
        '<option value="defaut"' + ((STATE._triReleve||'defaut')==='defaut'?' selected':'') + '>Trier par... (ordre du relevé)</option>' +
        '<option value="date-desc"' + (STATE._triReleve==='date-desc'?' selected':'') + '>📅 Date — plus récent d\'abord</option>' +
        '<option value="date-asc"' + (STATE._triReleve==='date-asc'?' selected':'') + '>📅 Date — plus ancien d\'abord</option>' +
        '<option value="montant-desc"' + (STATE._triReleve==='montant-desc'?' selected':'') + '>💰 Montant — du plus grand au plus petit</option>' +
        '<option value="montant-asc"' + (STATE._triReleve==='montant-asc'?' selected':'') + '>💰 Montant — du plus petit au plus grand</option>' +
        '<option value="libelle-asc"' + (STATE._triReleve==='libelle-asc'?' selected':'') + '>🔤 Libellé — A à Z</option>' +
        '<option value="libelle-desc"' + (STATE._triReleve==='libelle-desc'?' selected':'') + '>🔤 Libellé — Z à A</option>' +
      '</select>' +
    '</div>' +
    ((STATE._filtreReleveStatut!=='tous'||STATE._filtreReleveRecherche||STATE._filtreReleveMontantMin!=null||STATE._filtreReleveMontantMax!=null||STATE._filtreReleveConfiance!=='tous'||(STATE._filtreReleveSens&&STATE._filtreReleveSens!=='tous')||STATE._filtreReleveDateDebut||STATE._filtreReleveDateFin||(STATE._triReleve&&STATE._triReleve!=='defaut'))
      ? '<span onclick="effacerFiltresReleve()" style="font-size:12px;color:#66746D;text-decoration:underline;cursor:pointer">Effacer les filtres</span>'
      : '') +
  '</div>';
}

// FIX (demande utilisateur — écran jugé trop chargé) : simplifié.
// Le zébrage entre lignes a été retiré (fond blanc partout — la bordure
// suffit à séparer les lignes). Les boutons de correspondance
// facture/achat n'ont plus chacun leur propre couleur de fond (vert vs
// rouge, qui créait un effet "feu tricolore" à côté du montant déjà
// coloré) — un seul fond neutre, le type se lit via l'icône + le texte.
// Les badges de confiance sont passés de pastilles pleines en couleur à
// un simple point + texte, moins envahissant visuellement tout en
// gardant l'information.
function renderTransactionsReleve() {
  const zone = el('rapprochement-releve-content');
  if (!zone) return;
  // FIX (retour utilisateur — perte de focus sur la recherche) : tout
  // était reconstruit d'un bloc à chaque frappe dans le champ de
  // recherche (barre de filtres ET tableau), ce qui détruisait et
  // recréait le <input> lui-même — le focus sautait après chaque
  // lettre, obligeant à recliquer dans le champ à chaque caractère.
  // La barre de filtres est maintenant construite UNE SEULE fois (elle
  // ne dépend plus du contenu qui change), dans son propre conteneur ;
  // seul le tableau des lignes est reconstruit à chaque changement de
  // filtre/tri/recherche, dans un second conteneur séparé.
  if (!el('releve-filtres-bar-conteneur')) {
    zone.innerHTML = '<div id="releve-resume-conteneur"></div><div id="releve-filtres-bar-conteneur"></div><div id="releve-lignes-conteneur"></div>';
    el('releve-filtres-bar-conteneur').innerHTML = _barreFiltresReleve();
  }
  var rc = el('releve-resume-conteneur'); if (rc) rc.innerHTML = _htmlResumeReleve();
  _rafraichirLignesReleve();
}

// AJOUT (fix focus) : partie qui bouge réellement à chaque frappe/clic
// de filtre — séparée du rendu ci-dessus pour ne jamais toucher au
// <input> de recherche pendant que l'utilisateur y tape.
function _rafraichirLignesReleve() {
  const conteneur = el('releve-lignes-conteneur');
  if (!conteneur) return;
  const transactions = STATE._transactionsReleveActuel || [];
  if (!transactions.length) {
    conteneur.innerHTML = '<div class="empty"><div class="empty-ico">🏦</div><div class="empty-title">Aucune transaction</div></div>';
    return;
  }

  // FIX (retour utilisateur) : on garde l'INDICE D'ORIGINE de chaque
  // transaction avant de filtrer — indispensable puisque les boutons
  // "Lier"/"Répartir" appellent confirmerRapprochementReleve(id, type,
  // index) avec cet indice dans le tableau complet STATE._transactionsReleveActuel,
  // pas dans la liste filtrée affichée à l'écran.
  const avecIndex = transactions.map(function(t, i) { return { t: t, indexOriginal: i }; });
  const filtrees = _appliquerTriReleve(_appliquerFiltresReleve(avecIndex));

  // REFONTE (demande utilisateur) : passage d'une liste de cartes à un
  // vrai tableau compact (Date / Libellé / Montant / Statut) — plus
  // rapide à parcourir des yeux sur une longue liste. Le détail complet
  // (correspondances, actions) n'est plus affiché en permanence sous
  // chaque ligne : il passe dans une bulle qui s'ouvre au clic sur la
  // ligne (voir ouvrirBulleTransaction), pour garder le tableau lisible.
  conteneur.innerHTML =
    '<div style="padding:0 20px 10px;font-size:12px;color:#66746D">Lecture automatique — à vérifier avant de confirmer. Touchez une ligne pour la traiter.' +
      (filtrees.length !== transactions.length ? ' · <strong>' + filtrees.length + '</strong> sur ' + transactions.length + ' affichée(s)' : '') +
    '</div>' +
    (!filtrees.length ? '<div class="empty"><div class="empty-ico">🔍</div><div class="empty-title">Aucune transaction ne correspond à ces filtres</div></div>' :
    (function() {
      const tri = STATE._triReleve || 'defaut';
      const flecheDate = tri === 'date-desc' ? ' ↓' : tri === 'date-asc' ? ' ↑' : '';
      const flecheLibelle = tri === 'libelle-asc' ? ' ↓' : tri === 'libelle-desc' ? ' ↑' : '';
      const flecheMontant = tri === 'montant-desc' ? ' ↓' : tri === 'montant-asc' ? ' ↑' : '';
      // AJOUT (demande utilisateur) : en-têtes cliquables pour trier —
      // Date, Libellé (alphabétique) et Débit/Crédit (montant), avec
      // une flèche indiquant le sens du tri actif.
      return '<div class="rl-grid rl-head" style="padding:6px 20px;background:#F5F6F1;position:sticky;top:0;z-index:1">' +
        '<div onclick="trierParColonneReleve(\'date\')" style="font-size:11px;font-weight:700;text-transform:uppercase;color:#66746D;cursor:pointer">Date' + flecheDate + '</div>' +
        '<div onclick="trierParColonneReleve(\'libelle\')" style="font-size:11px;font-weight:700;text-transform:uppercase;color:#66746D;cursor:pointer">Libellé' + flecheLibelle + '</div>' +
        '<div onclick="trierParColonneReleve(\'montant\')" style="font-size:11px;font-weight:700;text-transform:uppercase;color:#B23A2E;text-align:right;cursor:pointer">Débit' + flecheMontant + '</div>' +
        '<div onclick="trierParColonneReleve(\'montant\')" style="font-size:11px;font-weight:700;text-transform:uppercase;color:#55702E;text-align:right;cursor:pointer">Crédit' + flecheMontant + '</div>' +
        '<div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#66746D;text-align:center">Statut</div>' +
      '</div>';
    })() +
    filtrees.map(function(item, position) {
      const t = item.t;
      const i = item.indexOriginal;

      const refTransaction = _construireRefTransaction(t);
      const dejaLieeAvec = _collectionActuelle('facture').find(function(f) { return (f.transactions_bancaires_liees || []).includes(refTransaction); })
        || _collectionActuelle('achat').find(function(a) { return (a.transactions_bancaires_liees || []).includes(refTransaction); });

      // FIX (retour utilisateur) : le zébrage alternait juste blanc/orange
      // pour séparer les lignes visuellement, sans dire rien sur
      // l'opération elle-même. Remplacé par un fond qui reflète le sens
      // réel de la transaction — vert clair pour une entrée (crédit),
      // rose clair pour une sortie (débit) — mêmes teintes déjà utilisées
      // ailleurs dans l'app pour "positif"/"négatif" (achats, avoirs...),
      // donc cohérent plutôt qu'une couleur inventée. Une ligne déjà
      // rapprochée garde un vert plus soutenu pour rester distincte.
      const fondZebre = (t._traitee || dejaLieeAvec) ? '#DCE8C7' : (t.montant >= 0 ? '#EEF3E4' : '#F5E4E1');

      // AJOUT (demande utilisateur) : montant en deux colonnes distinctes
      // Débit/Crédit, présentation comptable classique, plutôt qu'une
      // seule colonne avec signe +/-.
      // FIX (retour utilisateur) : garder le signe "-" dans la colonne
      // Débit — fmt() gère déjà le signe nativement (toLocaleString),
      // pas besoin de passer par Math.abs().
      const colDebit = t.montant < 0 ? '<div style="text-align:right;font-weight:800;font-size:12px;color:#B23A2E">' + fmt(t.montant) + '</div>' : '<div></div>';
      const colCredit = t.montant >= 0 ? '<div style="text-align:right;font-weight:800;font-size:12px;color:#55702E">' + fmt(t.montant) + '</div>' : '<div></div>';

      // Colonne "Statut" : un coup d'œil suffit pour savoir où en est
      // chaque ligne, sans avoir à l'ouvrir.
      let statutIcone, statutTitre;
      if (t._traitee || dejaLieeAvec) {
        statutIcone = '✅'; statutTitre = 'Déjà rapprochée' + (dejaLieeAvec ? ' — ' + escapeHTML(dejaLieeAvec.ref || dejaLieeAvec.ref_fournisseur || '') : '');
      } else if (t.correspondances && t.correspondances.length) {
        const meilleur = t.correspondances[0]._score;
        if (meilleur >= 0.75) { statutIcone = '🎯'; statutTitre = 'Forte correspondance trouvée'; }
        else if (meilleur >= 0.5) { statutIcone = '🔍'; statutTitre = 'Correspondance probable'; }
        else { statutIcone = '❔'; statutTitre = 'Correspondance à vérifier'; }
      } else {
        statutIcone = '—'; statutTitre = 'Aucune correspondance';
      }

      return '<div onclick="ouvrirBulleTransaction(' + i + ')" class="rl-grid rl-row" style="align-items:center;gap:4px;background:' + fondZebre + ';padding:10px 20px;border-bottom:1px solid #DDE3DA;border-left:4px solid ' + (t._traitee||dejaLieeAvec ? '#6E8F4E' : (t.montant>=0?'#1B5E4B':'#B23A2E')) + ';cursor:pointer">' +
        '<div style="font-size:12px;font-weight:700;color:#66746D;line-height:1.3">' + escapeHTML((t.dateBrute||'').slice(0,5)) + '</div>' +
        '<div style="font-size:12px;font-weight:600;color:#14241F;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:6px">' + escapeHTML(t.description) + '</div>' +
        colDebit +
        colCredit +
        '<div style="text-align:center;font-size:14px" title="' + escapeHTML(statutTitre) + '">' + statutIcone + '</div>' +
      '</div>';
    }).join(''));
}

// AJOUT (demande utilisateur) : bulle d'actions ouverte au clic sur une
// ligne du tableau — regroupe tout ce qui était avant affiché en
// permanence sous chaque transaction (correspondances, "Créer une
// règle", "Répartir sur plusieurs", "Annuler ce lien"), pour garder le
// tableau lisible tout en gardant les mêmes actions disponibles.
function ouvrirBulleTransaction(indexTransaction) {
  const t = STATE._transactionsReleveActuel && STATE._transactionsReleveActuel[indexTransaction];
  if (!t) return;
  const i = indexTransaction;

  const refTransaction = _construireRefTransaction(t);
  const dejaLieeAvec = _collectionActuelle('facture').find(function(f) { return (f.transactions_bancaires_liees || []).includes(refTransaction); })
    || _collectionActuelle('achat').find(function(a) { return (a.transactions_bancaires_liees || []).includes(refTransaction); });
  const couleurMontant = t.montant >= 0 ? '#55702E' : '#B23A2E';

  const overlay = document.createElement('div');
  overlay.id = 'bulle-transaction-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.6);display:flex;align-items:flex-end;justify-content:center';
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });

  let corps;
  if (t._traitee || dejaLieeAvec) {
    const doc = dejaLieeAvec || {};
    const typeDoc = doc.fournisseur ? 'achat' : 'facture';
    corps = '<div style="font-size:13px;color:#55702E;font-weight:600;margin-bottom:12px">✅ Déjà rapprochée' + (doc.ref || doc.ref_fournisseur ? ' — ' + escapeHTML(doc.ref || doc.ref_fournisseur) : '') + (doc.client||doc.fournisseur ? ' (' + escapeHTML(doc.client||doc.fournisseur) + ')' : '') + '</div>' +
      (doc.id ? '<button onclick="annulerRapprochement(\'' + doc.id + '\',\'' + typeDoc + '\',' + i + ');document.getElementById(\'bulle-transaction-overlay\').remove()" style="width:100%;padding:11px;background:none;color:#B23A2E;border:1px solid #E0B6AC;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">↩️ Annuler ce lien</button>' : '');
  } else {
    const aDesCorrespondances = t.correspondances && t.correspondances.length > 0;
    corps = (aDesCorrespondances
      ? t.correspondances.map(function(f) {
          const estAchat = f._type === 'achat';
          const libelle = estAchat ? 'l\'achat' : 'la facture';
          const icone = estAchat ? '🛒' : '🧾';
          const pointCouleur = f._score >= 0.75 ? '#1B5E4B' : f._score >= 0.5 ? '#1B5E4B' : '#66746D';
          const texteConfiance = f._score >= 0.75 ? 'Forte correspondance' : f._score >= 0.5 ? 'Correspondance probable' : 'À vérifier';
          const badge = '<span style="color:' + pointCouleur + ';font-size:12px;font-weight:700;margin-left:6px">● ' + texteConfiance + '</span>';
          const detailScore = f._detail
            ? '<div style="font-size:12px;color:#66746D;margin-top:3px">nom ' + Math.round((f._detail.nom||0)*100) + '% · montant ' + Math.round((f._detail.montant||0)*100) + '% · date ' + Math.round((f._detail.date||0)*100) + '%' + (f._detail.regle ? ' · 🔒 règle' : '') + (f._detail.reference >= 1 ? ' · 🎯 référence' : '') + '</div>'
            : '';
          const infoAcompte = f._dejaLiees > 0
            ? '<div style="font-size:12px;color:#1B5E4B;margin-top:3px">ℹ️ ' + f._dejaLiees + ' paiement(s) déjà lié(s) — solde restant : ' + fmt(f._soldeRestant) + ' MAD</div>'
            : (f._soldeRestant - Math.abs(t.montant) > 1 ? '<div style="font-size:12px;color:#66746D;margin-top:3px">Paiement partiel — resterait ' + fmt(f._soldeRestant - Math.abs(t.montant)) + ' MAD après ce lien</div>' : '');
          return '<div style="margin-bottom:8px">' +
            '<button onclick="confirmerRapprochementReleve(\'' + f.id + '\',\'' + f._type + '\',' + i + ');document.getElementById(\'bulle-transaction-overlay\').remove()" style="width:100%;padding:11px;background:#F8F6F2;color:#14241F;border:1px solid #EAE4DA;border-radius:10px 10px 0 0;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;text-align:left">' + icone + ' Lier à ' + libelle + ' ' + escapeHTML(f.ref || '') + ' — ' + escapeHTML(f.client || '') + badge + detailScore + infoAcompte + '</button>' +
            '<button onclick="ouvrirCreationRegle(' + i + ',' + _valeurPourOnclick(f.client || '') + ',' + _valeurPourOnclick(f._type) + ')" style="width:100%;padding:6px;background:#F5F6F1;color:#5B6B64;border:1px solid #EAE4DA;border-top:none;border-radius:0 0 10px 10px;font-size:12px;cursor:pointer;font-family:inherit;text-align:left">🔒 Créer une règle pour reconnaître ' + escapeHTML(f.client || 'ce nom') + ' automatiquement</button>' +
          '</div>';
        }).join('')
      : '<div style="font-size:12px;color:#66746D;margin-bottom:10px">Aucune correspondance trouvée</div>' +
        '<button onclick="ouvrirCreationRegle(' + i + ',\'\',' + _valeurPourOnclick(t.montant >= 0 ? 'facture' : 'achat') + ')" style="width:100%;padding:9px;background:#F5F6F1;color:#5B6B64;border:1px solid #EAE4DA;border-radius:10px;font-size:12px;cursor:pointer;font-family:inherit;text-align:left;margin-bottom:8px">🔒 Créer une règle pour reconnaître ce virement</button>') +
      '<button onclick="document.getElementById(\'bulle-transaction-overlay\').remove();ouvrirRapprochementMultipleTransaction(' + i + ')" style="width:100%;padding:10px;background:none;color:#1B5E4B;border:1px dashed #1B5E4B;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;margin-top:2px">🔗 Répartir sur plusieurs factures/achats</button>';
  }

  overlay.innerHTML =
    '<div style="background:#fff;border-radius:20px 20px 0 0;padding:20px;max-width:480px;width:100%;max-height:80vh;overflow-y:auto">' +
      '<div style="width:36px;height:4px;background:#DDE3DA;border-radius:2px;margin:0 auto 16px"></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px">' +
        '<div>' +
          '<div style="font-size:12px;color:#66746D;font-weight:700;margin-bottom:2px">📅 ' + escapeHTML(t.dateBrute) + '</div>' +
          '<div style="font-size:15px;font-weight:700;color:#14241F;line-height:1.35">' + escapeHTML(t.description) + '</div>' +
        '</div>' +
        '<div style="font-weight:800;font-size:17px;color:' + couleurMontant + ';white-space:nowrap;margin-left:12px">' + (t.montant >= 0 ? '+' : '') + fmt(t.montant) + ' MAD</div>' +
      '</div>' +
      corps +
      '<button onclick="document.getElementById(\'bulle-transaction-overlay\').remove()" style="width:100%;padding:10px;background:none;color:#66746D;border:none;font-size:12px;cursor:pointer;font-family:inherit;margin-top:10px">Fermer</button>' +
    '</div>';
  document.body.appendChild(overlay);
}

// FIX (retour utilisateur) : gère maintenant correctement les paiements
// en plusieurs fois (acompte + solde, ou plusieurs tranches) — au lieu
// de marquer la facture payée dès le premier lien, cumule le montant
// reçu et ne marque payée que si le solde restant est bien couvert.
// Chaque transaction liée s'ajoute à la liste (transactions_bancaires_liees),
// aucune n'écrase les précédentes.
async function confirmerRapprochementReleve(id, type, indexTransaction) {
  const t = STATE._transactionsReleveActuel && STATE._transactionsReleveActuel[indexTransaction];
  if (!t) return;
  const collection = _collectionActuelle(type);
  const doc = collection.find(function(x) { return String(x.id) === String(id); });
  if (!doc) { showToast('Document introuvable', 'error'); return; }

  // FIX (retour utilisateur) : passe maintenant par la même fonction
  // partagée que le rapprochement multiple — une seule logique
  // d'allocation dans tout le fichier, avec la même détection d'écart
  // partout plutôt que deux implémentations qui pouvaient diverger.
  const ecart = await _appliquerAllocationRapprochement(id, type, Math.abs(t.montant), t);
  const soldeCouvert = (Number(doc.ttc) || 0) - (Number(doc.montant_recu) || 0) <= 0.5;

  if (STATE._transactionsReleveActuel && STATE._transactionsReleveActuel[indexTransaction]) {
    STATE._transactionsReleveActuel[indexTransaction].correspondances = [];
    STATE._transactionsReleveActuel[indexTransaction]._traitee = true;
  }
  // FIX (retour utilisateur) : sans cette sauvegarde, l'état "déjà
  // rapprochée" ne survivait pas à un changement de page ou un
  // rechargement — il fallait tout refaire à chaque fois.
  if (STATE._releveActuelId) _sauvegarderTransactionsReleveLocal(STATE._releveActuelId, STATE._transactionsReleveActuel);
  renderTransactionsReleve();

  if (ecart) {
    showToast('⚠️ Écart détecté : ce paiement dépasse de ' + fmt(ecart) + ' MAD ce qu\'il restait à payer — vérifiez si une autre facture est concernée', 'error');
  } else {
    showToast(soldeCouvert
      ? (type === 'achat' ? '✅ Achat soldé' : '✅ Facture soldée')
      : '✅ Paiement partiel enregistré — reste ' + fmt((Number(doc.ttc)||0) - (Number(doc.montant_recu)||0)) + ' MAD', 'success');
  }
}

// ============================================================
// NOUVEAU (retour utilisateur) : rapprochement lancé DEPUIS la facture
// (pas seulement depuis l'écran de relevé) — cherche parmi TOUS les
// relevés déjà importés et analysés en mémoire cette session, propose
// les transactions qui correspondent le mieux à cette facture précise.
// ============================================================
// NOUVEAU (retour utilisateur) : montre désormais TOUTES les
// transactions bancaires disponibles pour cette facture, pas seulement
// celles au-dessus d'un seuil de score — l'entreprise peut ainsi choisir
// elle-même une transaction que l'algorithme aurait mal classée, plutôt
// que de ne jamais la voir du tout. Le détail du score (montant/nom/
// date/référence/règle) est affiché pour chaque ligne, pas une boîte
// noire.
async function ouvrirRapprochementDepuisFacture(factureId, type) {
  const doc = type === 'achat'
    ? _collectionActuelle('achat').find(function(x) { return String(x.id) === String(factureId); })
    : _collectionActuelle('facture').find(function(x) { return String(x.id) === String(factureId); });
  if (!doc) return;

  // FIX (retour utilisateur — comptable bloqué) : au lieu d'exiger que
  // l'utilisateur soit d'abord allé ouvrir et analyser un relevé
  // manuellement, on va chercher nous-mêmes le relevé le plus récent
  // disponible et on l'analyse en arrière-plan si besoin.
  let transactionsDisponibles = STATE._transactionsReleveActuel || [];
  if (!transactionsDisponibles.length) {
    const releves = await _assurerListeReleves();
    if (!releves.length) {
      showToast('⚠️ Aucun relevé bancaire disponible — importez-en un d\'abord depuis l\'écran Relevés', 'error');
      return;
    }
    // Le plus récent en premier (année puis mois décroissants) — on
    // trie nous-mêmes, l'ordre renvoyé par l'API n'est pas garanti.
    const parAncienneteDesc = releves.slice().sort(function(a, b) {
      return (Number(b.annee)||0) - (Number(a.annee)||0) || (Number(b.mois)||0) - (Number(a.mois)||0);
    });
    const succes = await analyserReleve(parAncienneteDesc[0].id, true);
    if (!succes) return;
    transactionsDisponibles = STATE._transactionsReleveActuel || [];
    if (!transactionsDisponibles.length) return;
  }

  const nomDoc = type === 'achat' ? doc.fournisseur : doc.client;
  const soldeRestant = (Number(doc.ttc) || 0) - (Number(doc.montant_recu) || 0);
  const dateDoc = doc.echeance || doc.date_emission || doc.date_achat;

  // FIX (retour utilisateur) : plus AUCUN seuil de score ici — toute
  // transaction du relevé ouvert est listée, même avec un score de 0.
  // Le seuil de suggererRapprochements() reste utile pour ne pas noyer
  // l'écran de rapprochement automatique, mais ici l'entreprise a
  // délibérément ouvert cette liste pour UNE facture précise — elle
  // doit tout voir.
  const candidats = transactionsDisponibles.map(function(t, idx) {
    // FIX (retour utilisateur) : le montant est signé (négatif=sortie,
    // positif=entrée) — on compare toujours la valeur absolue pour le
    // score, mais on vérifie aussi la cohérence du sens (une facture de
    // vente attend une entrée, un achat attend une sortie).
    const sensAttendu = type === 'achat' ? t.montant <= 0 : t.montant >= 0;
    const s = _scoreGlobalCorrespondance(soldeRestant, Math.abs(t.montant), nomDoc, t.description, dateDoc, t.dateBrute, doc.ref || doc.ref_fournisseur, type || 'facture');
    return { t: t, idx: idx, score: sensAttendu ? s.total : 0, detail: s.detail, sensIncoherent: !sensAttendu };
  }).sort(function(a, b) { return b.score - a.score; });

  const overlay = document.createElement('div');
  overlay.id = 'rapprochement-depuis-facture-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.6);display:flex;align-items:flex-end;justify-content:center';
  overlay.innerHTML =
    '<div style="background:#fff;border-radius:20px 20px 0 0;padding:20px;max-width:460px;width:100%;max-height:78vh;overflow-y:auto">' +
      '<div style="width:40px;height:4px;background:#DDE3DA;border-radius:2px;margin:0 auto 14px"></div>' +
      '<div style="font-size:15px;font-weight:700;margin-bottom:4px">🏦 Toutes les opérations bancaires</div>' +
      '<div style="font-size:12px;color:#66746D;margin-bottom:14px">' + escapeHTML(doc.ref || doc.ref_fournisseur || '') + ' — solde restant : ' + fmt(soldeRestant) + ' MAD</div>' +
      candidats.map(function(c) {
        const badge = c.sensIncoherent ? '⚠️ Sens incohérent' : c.detail.regle ? '🔒 Règle' : c.detail.reference >= 1 ? '🎯 Réf. trouvée' : c.score >= 0.75 ? '✓✓ Forte' : c.score >= 0.5 ? '✓ Probable' : c.score >= 0.15 ? '? Faible' : '— Aucun signal';
        const couleurBadge = c.sensIncoherent ? '#B23A2E' : c.detail.regle || c.detail.reference >= 1 ? '#1B5E4B' : c.score >= 0.75 ? '#1B5E4B' : c.score >= 0.5 ? '#1B5E4B' : '#66746D';
        const couleurMontant = c.t.montant >= 0 ? '#55702E' : '#B23A2E';
        return '<div style="border:1px solid #DDE3DA;border-radius:10px;padding:10px;margin-bottom:8px">' +
          '<div style="display:flex;justify-content:space-between;margin-bottom:4px">' +
            '<span style="font-size:12px;color:#5B6B64">' + escapeHTML(c.t.dateBrute) + '</span>' +
            '<span style="font-size:11px;font-weight:700;color:#fff;background:' + couleurBadge + ';padding:1px 6px;border-radius:6px">' + badge + '</span>' +
          '</div>' +
          '<div style="font-size:12px;margin-bottom:6px">' + escapeHTML(c.t.description) + ' — <strong style="color:' + couleurMontant + '">' + (c.t.montant >= 0 ? '+' : '') + fmt(c.t.montant) + ' MAD</strong></div>' +
          '<div style="display:flex;gap:6px">' +
            '<button onclick="confirmerRapprochementReleve(\'' + factureId + '\',\'' + (type||'facture') + '\',' + c.idx + ');document.getElementById(\'rapprochement-depuis-facture-overlay\').remove()" style="flex:1;padding:7px;background:#EEF3E4;color:#55702E;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">✅ Lier</button>' +
            '<button onclick="ouvrirCreationRegle(' + c.idx + ',' + _valeurPourOnclick(nomDoc) + ',' + _valeurPourOnclick(type||'facture') + ')" style="padding:7px 10px;background:#F5F6F1;color:#5B6B64;border:none;border-radius:8px;font-size:12px;cursor:pointer;font-family:inherit">🔒 Créer une règle</button>' +
          '</div>' +
        '</div>';
      }).join('') +
      // NOUVEAU (retour utilisateur) : accès direct au réglage en
      // plusieurs virements (acompte + solde, tranches...) depuis cette
      // même liste.
      '<button onclick="document.getElementById(\'rapprochement-depuis-facture-overlay\').remove();ouvrirRapprochementMultipleFacture(\'' + factureId + '\',\'' + (type||'facture') + '\')" style="width:100%;padding:10px;background:none;color:#1B5E4B;border:1px dashed #1B5E4B;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;margin-top:8px;margin-bottom:6px">🔗 Régler avec plusieurs virements (acompte + solde...)</button>' +
      '<button onclick="document.getElementById(\'rapprochement-depuis-facture-overlay\').remove()" style="width:100%;padding:11px;background:none;color:#66746D;border:none;font-size:13px;cursor:pointer;font-family:inherit">Fermer</button>' +
    '</div>';
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

// NOUVEAU (retour utilisateur) : ouvre une petite fenêtre pour confirmer
// le mot-clé à mémoriser comme règle — pré-rempli avec un extrait du
// libellé de la transaction, modifiable avant d'enregistrer. Une règle
// dit "quand ce mot apparaît dans un virement, c'est toujours ce
// client/fournisseur" — utile quand la banque affiche un nom très
// différent de la raison sociale enregistrée (nom du gérant, ancien
// nom, abréviation...).
function ouvrirCreationRegle(indexTransaction, nomCible, type) {
  const t = STATE._transactionsReleveActuel && STATE._transactionsReleveActuel[indexTransaction];
  if (!t) return;
  const motifSuggere = (t.description || '').trim();

  // FIX (retour utilisateur) : nomCible n'était éditable que lorsqu'une
  // correspondance avait déjà été trouvée automatiquement — impossible
  // de créer une règle quand justement rien n'était détecté (le cas où
  // une règle sert le plus). nomCible et le type sont maintenant
  // toujours modifiables : champ texte + liste des clients/fournisseurs
  // existants en suggestion, et un choix Facture/Achat.
  const suggestions = (type === 'achat' ? _collectionActuelle('achat') : _collectionActuelle('facture'))
    .map(function(d) { return d.client || d.fournisseur || ''; })
    .filter(function(v, idx, arr) { return v && arr.indexOf(v) === idx; });

  const overlay = document.createElement('div');
  overlay.id = 'creation-regle-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;padding:20px';
  overlay.innerHTML =
    '<div style="background:#fff;border-radius:16px;padding:20px;max-width:380px;width:100%">' +
      '<div style="font-size:14px;font-weight:700;margin-bottom:6px">🔒 Créer une règle de rapprochement</div>' +
      '<div style="font-size:12px;color:#66746D;margin-bottom:12px">Quand un virement contient ce mot, il sera automatiquement proposé pour le client/fournisseur choisi ci-dessous.</div>' +
      '<label style="font-size:12px;font-weight:600;color:#5B6B64;display:block;margin-bottom:4px">Mot-clé à reconnaître</label>' +
      '<input id="regle-motif-input" class="f-inp" value="' + escapeHTML(motifSuggere) + '" style="margin-bottom:12px">' +
      '<label style="font-size:12px;font-weight:600;color:#5B6B64;display:block;margin-bottom:4px">Pour quel client/fournisseur ?</label>' +
      '<input id="regle-cible-input" class="f-inp" value="' + escapeHTML(nomCible || '') + '" list="regle-cible-datalist" placeholder="Nom du client ou fournisseur" style="margin-bottom:12px">' +
      '<datalist id="regle-cible-datalist">' + suggestions.map(function(s) { return '<option value="' + escapeHTML(s) + '">'; }).join('') + '</datalist>' +
      '<label style="font-size:12px;font-weight:600;color:#5B6B64;display:block;margin-bottom:4px">Type de document</label>' +
      '<select id="regle-type-input" class="f-inp" style="margin-bottom:12px">' +
        '<option value="facture"' + (type !== 'achat' ? ' selected' : '') + '>🧾 Facture (client)</option>' +
        '<option value="achat"' + (type === 'achat' ? ' selected' : '') + '>🛒 Achat (fournisseur)</option>' +
      '</select>' +
      '<div style="display:flex;gap:8px">' +
        '<button onclick="document.getElementById(\'creation-regle-overlay\').remove()" style="flex:1;padding:11px;background:#F5F6F1;color:#5B6B64;border:none;border-radius:10px;font-size:13px;cursor:pointer;font-family:inherit">Annuler</button>' +
        '<button onclick="confirmerCreationRegle()" style="flex:1;padding:11px;background:#1B5E4B;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">Enregistrer</button>' +
      '</div>' +
    '</div>';
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  setTimeout(function() { el('regle-motif-input')?.focus(); }, 100);
}

async function confirmerCreationRegle() {
  const motif = (el('regle-motif-input')?.value || '').trim();
  const nomCible = (el('regle-cible-input')?.value || '').trim();
  const type = el('regle-type-input')?.value || 'facture';
  if (!motif || motif.length < 3) { showToast('Entrez au moins 3 caractères pour le mot-clé', 'error'); return; }
  if (!nomCible) { showToast('Indiquez le client ou fournisseur concerné', 'error'); return; }
  try {
    // FIX (bug réel signalé) : le succès s'affichait quoi qu'il arrive —
    // .then(...) était lancé mais jamais attendu (pas de "await" devant),
    // et son résultat (r.ok) n'était vérifié qu'à L'INTÉRIEUR du .then,
    // trop tard pour empêcher le toast de succès et la fermeture de la
    // fenêtre juste en dessous. Concrètement : si l'enregistrement
    // échouait (droits, table, réseau...), l'utilisateur voyait quand
    // même "✅ Règle enregistrée" — la règle n'existait pourtant jamais.
    const r = await fetch(SUPABASE_URL + '/rest/v1/regles_rapprochement', {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: JSON.stringify({ user_id: (STATE.entrepriseId || sb.user.id), motif: motif, nom_cible: nomCible, type: type })
    });
    if (!r.ok) {
      const errTxt = await r.text().catch(function() { return ''; });
      console.error('confirmerCreationRegle: échec', r.status, errTxt);
      showToast('❌ Échec de l\'enregistrement (' + r.status + ') — règle non créée', 'error');
      return;
    }
    const data = await r.json();
    STATE.reglesRapprochement = (STATE.reglesRapprochement || []).concat(data);
    document.getElementById('creation-regle-overlay')?.remove();
    showToast('✅ Règle enregistrée — "' + motif + '" sera reconnu automatiquement', 'success');
  } catch(e) {
    showToast('Erreur: ' + e.message, 'error');
  }
}

// ============================================================
// RAPPROCHEMENT MULTIPLE (retour utilisateur) — deux scénarios réels
// pris en charge, chacun avec son propre outil dédié :
//
//   A) UN virement couvre PLUSIEURS factures (un client règle 3
//      factures d'un coup dans un seul paiement) —
//      ouvrirRapprochementMultipleTransaction()
//
//   B) UNE facture est réglée en PLUSIEURS virements dans le temps
//      (acompte ce mois, solde le mois prochain, éventuellement une
//      troisième tranche encore après) —
//      ouvrirRapprochementMultipleFacture()
//
// Dans les deux cas : sélection multiple avec case à cocher, total
// affiché en temps réel comparé à ce qui est attendu, indicateur clair
// "✅ Équilibré" / "⚠️ Écart de X MAD" — impossible de confirmer tant
// que ce n'est pas cohérent (ou explicitement accepté comme partiel).
// Toujours des suggestions à vérifier, rien n'est automatique.
// ============================================================

STATE._selectionRapprochementMultiple = STATE._selectionRapprochementMultiple || {};

// ------------------------------------------------------------
// SCÉNARIO A : un virement -> plusieurs factures/achats
// ------------------------------------------------------------
function ouvrirRapprochementMultipleTransaction(indexTransaction) {
  const t = STATE._transactionsReleveActuel && STATE._transactionsReleveActuel[indexTransaction];
  if (!t) return;
  const montantTransaction = Math.abs(t.montant);
  const estEntree = t.montant >= 0;

  // Ne propose que le bon côté selon le sens du virement — une entrée ne
  // peut régler que des factures de vente, une sortie que des achats.
  const candidats = estEntree
    ? _collectionActuelle('facture').filter(function(f) { return (Number(f.ttc)||0) - (Number(f.montant_recu)||0) > 0.5; })
        .map(function(f) { return { id: f.id, type: 'facture', nom: f.client, ref: f.ref, solde: (Number(f.ttc)||0) - (Number(f.montant_recu)||0) }; })
    : _collectionActuelle('achat').filter(function(a) { return (Number(a.ttc)||0) - (Number(a.montant_recu)||0) > 0.5; })
        .map(function(a) { return { id: a.id, type: 'achat', nom: a.fournisseur, ref: a.ref_fournisseur, solde: (Number(a.ttc)||0) - (Number(a.montant_recu)||0) }; });

  STATE._selectionRapprochementMultiple = { indexTransaction: indexTransaction, montantTransaction: montantTransaction, coches: {} };

  const overlay = document.createElement('div');
  overlay.id = 'rapprochement-multiple-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.6);display:flex;align-items:flex-end;justify-content:center';
  overlay.innerHTML =
    '<div style="background:#fff;border-radius:20px 20px 0 0;padding:20px;max-width:460px;width:100%;max-height:80vh;overflow-y:auto">' +
      '<div style="width:40px;height:4px;background:#DDE3DA;border-radius:2px;margin:0 auto 14px"></div>' +
      '<div style="font-size:15px;font-weight:700;margin-bottom:4px">🔗 Rapprochement multiple</div>' +
      '<div style="font-size:12px;color:#66746D;margin-bottom:6px">' + escapeHTML(t.description) + ' — ' + (estEntree?'+':'') + fmt(t.montant) + ' MAD</div>' +
      '<div style="font-size:12px;color:#5B6B64;margin-bottom:14px">Cochez une ou plusieurs ' + (estEntree?'factures':'achats') + ' à régler avec ce virement.</div>' +
      '<div id="rapprochement-multiple-liste">' +
        (candidats.length ? candidats.map(function(c) {
          return '<label style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #DDE3DA;border-radius:10px;margin-bottom:6px;cursor:pointer">' +
            '<input type="checkbox" onchange="_toggleSelectionRapprochementMultiple(\'' + c.id + '\',\'' + c.type + '\',' + c.solde + ',this.checked)" style="width:18px;height:18px">' +
            '<div style="flex:1"><div style="font-size:12px;font-weight:600">' + escapeHTML(c.ref||'') + ' — ' + escapeHTML(c.nom||'') + '</div>' +
            '<div style="font-size:12px;color:#66746D">Solde restant : ' + fmt(c.solde) + ' MAD</div></div>' +
          '</label>';
        }).join('') : '<div style="text-align:center;padding:20px;color:#66746D;font-size:12px">Aucune ' + (estEntree?'facture':'achat') + ' avec un solde restant à régler.</div>') +
      '</div>' +
      '<div id="rapprochement-multiple-total" style="margin-top:12px;padding:12px;border-radius:10px;background:#F5F6F1;font-size:13px;font-weight:700;text-align:center">Sélectionné : 0 MAD / ' + fmt(montantTransaction) + ' MAD</div>' +
      '<button id="rapprochement-multiple-confirmer" onclick="confirmerRapprochementMultipleTransaction()" disabled style="width:100%;margin-top:12px;padding:12px;background:#EAE4DA;color:#66746D;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:not-allowed;font-family:inherit">✅ Confirmer le rapprochement</button>' +
      '<button onclick="document.getElementById(\'rapprochement-multiple-overlay\').remove()" style="width:100%;padding:11px;background:none;color:#66746D;border:none;font-size:13px;cursor:pointer;font-family:inherit;margin-top:6px">Fermer</button>' +
    '</div>';
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function _toggleSelectionRapprochementMultiple(id, type, solde, coche) {
  const sel = STATE._selectionRapprochementMultiple;
  if (coche) sel.coches[type + ':' + id] = { id: id, type: type, solde: solde };
  else delete sel.coches[type + ':' + id];
  _majAffichageTotalMultiple();
}

// Calcule le total sélectionné et met à jour l'indicateur — vert si le
// montant total sélectionné correspond au virement (à 1 MAD près, pour
// les arrondis), orange s'il reste un écart mais dans un sens qui reste
// plausible (ex: virement plus grand que la somme sélectionnée), rouge
// si la sélection dépasse le montant du virement (impossible à répartir
// sans dépasser ce qui a réellement été reçu/payé).
function _majAffichageTotalMultiple() {
  const sel = STATE._selectionRapprochementMultiple;
  const zone = el('rapprochement-multiple-total');
  const btn = el('rapprochement-multiple-confirmer');
  if (!zone || !sel) return;
  const totalSelectionne = Object.values(sel.coches).reduce(function(s, c) { return s + Math.min(c.solde, sel.montantTransaction); }, 0);
  const ecart = sel.montantTransaction - totalSelectionne;

  let couleur, texte, peutConfirmer;
  if (Math.abs(ecart) < 1) {
    couleur = '#EEF3E4'; texte = '✅ Équilibré — ' + fmt(totalSelectionne) + ' / ' + fmt(sel.montantTransaction) + ' MAD'; peutConfirmer = true;
    zone.style.color = '#55702E';
  } else if (ecart > 0) {
    couleur = '#E7F2EC'; texte = '⚠️ Reste ' + fmt(ecart) + ' MAD non affecté — ' + fmt(totalSelectionne) + ' / ' + fmt(sel.montantTransaction) + ' MAD'; peutConfirmer = totalSelectionne > 0;
    zone.style.color = '#134436';
  } else {
    couleur = '#F5E4E1'; texte = '❌ Dépasse le virement de ' + fmt(-ecart) + ' MAD — décochez une ligne'; peutConfirmer = false;
    zone.style.color = '#8E2E24';
  }
  zone.style.background = couleur;
  zone.textContent = texte;
  if (btn) {
    btn.disabled = !peutConfirmer;
    btn.style.background = peutConfirmer ? '#1B5E4B' : '#EAE4DA';
    btn.style.color = peutConfirmer ? '#fff' : '#66746D';
    btn.style.cursor = peutConfirmer ? 'pointer' : 'not-allowed';
  }
}

// Applique la répartition : chaque facture/achat coché reçoit au
// maximum son propre solde restant, prélevé sur le montant du virement,
// dans l'ordre où elles ont été cochées — jusqu'à épuisement du
// virement ou couverture complète de la sélection.
async function confirmerRapprochementMultipleTransaction() {
  const sel = STATE._selectionRapprochementMultiple;
  if (!sel) return;
  const t = STATE._transactionsReleveActuel[sel.indexTransaction];
  let restantAAffecter = sel.montantTransaction;

  for (const cle in sel.coches) {
    const c = sel.coches[cle];
    if (restantAAffecter <= 0.5) break;
    const montantAlloue = Math.min(c.solde, restantAAffecter);
    await _appliquerAllocationRapprochement(c.id, c.type, montantAlloue, t);
    restantAAffecter -= montantAlloue;
  }

  if (STATE._transactionsReleveActuel[sel.indexTransaction]) {
    STATE._transactionsReleveActuel[sel.indexTransaction].correspondances = [];
    STATE._transactionsReleveActuel[sel.indexTransaction]._traitee = true;
  }
  if (STATE._releveActuelId) _sauvegarderTransactionsReleveLocal(STATE._releveActuelId, STATE._transactionsReleveActuel);
  document.getElementById('rapprochement-multiple-overlay')?.remove();
  renderTransactionsReleve();
  showToast('✅ Rapprochement multiple confirmé', 'success');
}

// Fonction partagée par les deux scénarios — applique une allocation
// (potentiellement partielle) d'un virement vers UN document précis, et
// journalise cette allocation dans son historique.
// FIX (retour utilisateur) : le montant reçu était plafonné en silence
// (Math.min) dès qu'une allocation dépassait ce qu'il restait à payer —
// exactement le cas signalé : facture de 3, deux paiements de 2 chacun
// (total 4) — le deuxième paiement était tronqué sans jamais dire que
// 1 MAD ne correspond à rien de connu. Ça peut vouloir dire : ce
// paiement couvre en fait DEUX factures (dont une pas encore
// enregistrée ou pas rapprochée), ou c'est un trop-perçu réel.
// Détecté maintenant explicitement, avec un écart mémorisé sur le
// document — visible, mais jamais bloquant : la liaison se fait quand
// même, l'entreprise vérifie et corrige à son rythme.
// FIX (retour utilisateur) : côté comptable, une écriture directe sur
// factures/factures_achat serait bloquée par les règles de sécurité
// (cohérent avec le reste de l'app — lettrage, TVA passent déjà tous
// par des fonctions dédiées, jamais par une modification directe).
// Bascule donc automatiquement sur la fonction sécurisée côté base
// quand c'est un comptable qui rapproche, sans rien changer côté
// entreprise (qui garde son chemin direct habituel).
async function _appliquerAllocationRapprochement(id, type, montantAlloue, transaction) {
  const estComptable = typeof CPT !== 'undefined' && CPT.role === 'comptable';
  const collection = _collectionActuelle(type);
  const doc = collection.find(function(x) { return String(x.id) === String(id); });
  if (!doc) return null;

  const refAllocation = (transaction.dateBrute||'') + '|' + montantAlloue.toFixed(2) + '|' + (transaction.description||'').slice(0,60);

  if (estComptable) {
    try {
      const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/comptable_appliquer_rapprochement', {
        method: 'POST',
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_entreprise_id: CPT.currentEntrepriseId, p_doc_id: String(id), p_type: type, p_montant_alloue: montantAlloue, p_ref_transaction: refAllocation })
      });
      if (!r.ok) { showToast('⚠️ Rapprochement refusé — vérifiez votre accès à cette entreprise', 'error'); return null; }
      const resultat = (await r.json())[0] || {};
      doc.montant_recu = resultat.nouveau_montant_recu;
      doc.statut = resultat.statut_final;
      doc.transactions_bancaires_liees = (doc.transactions_bancaires_liees || []).concat([refAllocation]);
      if (resultat.ecart_detecte) doc.ecart_rapprochement = resultat.ecart_detecte;
      // AJOUT (demande utilisateur) : chaque rapprochement, qu'il soit
      // créé côté comptable ou entreprise, doit rester tracé dans
      // l'historique — même si annulé plus tard, l'action d'origine ne
      // doit jamais disparaître sans laisser de trace.
      logAudit('rapprochement', id, 'creation', 'Virement "' + (transaction.description||'') + '" (' + fmt(montantAlloue) + ' MAD) lié à ' + (type==='achat'?'l\'achat':'la facture') + ' ' + (doc.ref||doc.ref_fournisseur||''));
      return resultat.ecart_detecte || null;
    } catch(e) { showToast('Erreur: ' + e.message, 'error'); return null; }
  }

  const montantRecuActuel = Number(doc.montant_recu) || 0;
  const soldeAvantAllocation = (Number(doc.ttc) || 0) - montantRecuActuel;
  const ecartDetecte = montantAlloue - soldeAvantAllocation; // > 0 = dépasse ce qu'il restait
  const nouveauMontantRecu = Math.min(Number(doc.ttc) || 0, montantRecuActuel + montantAlloue);
  const soldeCouvert = (Number(doc.ttc) || 0) - nouveauMontantRecu <= 0.5;
  const listeTransactions = (doc.transactions_bancaires_liees || []).concat([refAllocation]);
  const table = type === 'achat' ? 'factures_achat' : 'factures';

  const maj = { montant_recu: nouveauMontantRecu, transactions_bancaires_liees: listeTransactions, statut_paiement_detail: soldeCouvert ? 'payee' : (nouveauMontantRecu > 0 ? 'partielle' : 'impayee') };
  if (soldeCouvert) maj.statut = 'payee';
  // Écart mémorisé sur le document lui-même — reste visible tant que
  // personne ne l'a explicitement effacé (voir ignorerEcartRapprochement).
  if (ecartDetecte >= 1) maj.ecart_rapprochement = ecartDetecte;

  try {
    await sb.patch(table, 'id=eq.' + id + '&user_id=eq.' + (STATE.entrepriseId || sb.user.id), maj);
    Object.assign(doc, maj);
    logAudit('rapprochement', id, 'creation', 'Virement "' + (transaction.description||'') + '" (' + fmt(montantAlloue) + ' MAD) lié à ' + (type==='achat'?'l\'achat':'la facture') + ' ' + (doc.ref||doc.ref_fournisseur||''));
  } catch(e) { console.warn('_appliquerAllocationRapprochement:', e); }

  return ecartDetecte >= 1 ? ecartDetecte : null;
}

// Statut de paiement lisible pour l'affichage — dérivé directement du
// montant reçu, jamais stocké séparément pour éviter toute
// désynchronisation entre les deux.
function _statutPaiementLisible(doc) {
  const ttc = Number(doc.ttc) || 0;
  const recu = Number(doc.montant_recu) || 0;
  if (recu <= 0.5) return { libelle: 'Impayée', couleur: '#B23A2E', fond: '#F5E4E1' };
  if (ttc - recu <= 0.5) return { libelle: 'Payée', couleur: '#55702E', fond: '#EEF3E4' };
  return { libelle: 'Payée partiellement', couleur: '#134436', fond: '#E7F2EC' };
}

// Efface un écart signalé une fois que l'entreprise l'a vérifié et
// jugé normal (ex: un vrai trop-perçu accepté, ou une erreur déjà
// corrigée ailleurs).
async function ignorerEcartRapprochement(id, type) {
  const table = type === 'achat' ? 'factures_achat' : 'factures';
  const collection = _collectionActuelle(type);
  const doc = collection.find(function(x) { return String(x.id) === String(id); });
  if (!doc) return;
  try {
    await sb.patch(table, 'id=eq.' + id + '&user_id=eq.' + (STATE.entrepriseId || sb.user.id), { ecart_rapprochement: null });
    doc.ecart_rapprochement = null;
    showToast('✅ Écart marqué comme vérifié', 'success');
  } catch(e) { showToast('Erreur: ' + e.message, 'error'); }
}

// ------------------------------------------------------------
// SCÉNARIO B : une facture -> plusieurs virements (acompte, tranches,
// solde) — sélection multiple en une fois, plutôt que de confirmer
// chaque virement séparément l'un après l'autre.
// ------------------------------------------------------------
function ouvrirRapprochementMultipleFacture(factureId, type) {
  const doc = type === 'achat'
    ? _collectionActuelle('achat').find(function(x) { return String(x.id) === String(factureId); })
    : _collectionActuelle('facture').find(function(x) { return String(x.id) === String(factureId); });
  if (!doc) return;
  const transactionsDisponibles = STATE._transactionsReleveActuel || [];
  if (!transactionsDisponibles.length) {
    showToast('⚠️ Ouvrez d\'abord un relevé et cliquez "Analyser"', 'error');
    return;
  }
  const soldeRestant = (Number(doc.ttc) || 0) - (Number(doc.montant_recu) || 0);
  // Ne propose que les transactions du bon sens : une facture de vente
  // attend des entrées, un achat attend des sorties.
  const candidats = transactionsDisponibles.map(function(t, idx) { return { t: t, idx: idx }; })
    .filter(function(c) { return type === 'achat' ? c.t.montant <= 0 : c.t.montant >= 0; });

  STATE._selectionRapprochementMultipleFacture = { factureId: factureId, type: type, soldeRestant: soldeRestant, coches: {} };

  const overlay = document.createElement('div');
  overlay.id = 'rapprochement-multiple-facture-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.6);display:flex;align-items:flex-end;justify-content:center';
  overlay.innerHTML =
    '<div style="background:#fff;border-radius:20px 20px 0 0;padding:20px;max-width:460px;width:100%;max-height:80vh;overflow-y:auto">' +
      '<div style="width:40px;height:4px;background:#DDE3DA;border-radius:2px;margin:0 auto 14px"></div>' +
      '<div style="font-size:15px;font-weight:700;margin-bottom:4px">🔗 Régler avec plusieurs virements</div>' +
      '<div style="font-size:12px;color:#66746D;margin-bottom:14px">' + escapeHTML(doc.ref || doc.ref_fournisseur || '') + ' — solde restant : ' + fmt(soldeRestant) + ' MAD</div>' +
      '<div style="font-size:12px;color:#5B6B64;margin-bottom:10px">Utile pour un acompte suivi d\'un solde, ou plusieurs tranches — cochez tout ce qui doit être appliqué à cette facture.</div>' +
      (candidats.length ? candidats.map(function(c) {
        const signe = c.t.montant >= 0 ? '+' : '';
        return '<label style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #DDE3DA;border-radius:10px;margin-bottom:6px;cursor:pointer">' +
          '<input type="checkbox" onchange="_toggleSelectionRapprochementMultipleFacture(' + c.idx + ',' + Math.abs(c.t.montant) + ',this.checked)" style="width:18px;height:18px">' +
          '<div style="flex:1"><div style="font-size:12px">' + escapeHTML(c.t.dateBrute) + ' · ' + escapeHTML(c.t.description) + '</div>' +
          '<div style="font-size:12px;font-weight:700;color:' + (c.t.montant>=0?'#55702E':'#B23A2E') + '">' + signe + fmt(c.t.montant) + ' MAD</div></div>' +
        '</label>';
      }).join('') : '<div style="text-align:center;padding:20px;color:#66746D;font-size:12px">Aucune transaction du bon sens disponible dans le relevé actuellement ouvert.</div>') +
      '<div id="rapprochement-multiple-facture-total" style="margin-top:12px;padding:12px;border-radius:10px;background:#F5F6F1;font-size:13px;font-weight:700;text-align:center">Sélectionné : 0 MAD / ' + fmt(soldeRestant) + ' MAD restant</div>' +
      '<button id="rapprochement-multiple-facture-confirmer" onclick="confirmerRapprochementMultipleFacture()" disabled style="width:100%;margin-top:12px;padding:12px;background:#EAE4DA;color:#66746D;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:not-allowed;font-family:inherit">✅ Confirmer</button>' +
      '<button onclick="document.getElementById(\'rapprochement-multiple-facture-overlay\').remove()" style="width:100%;padding:11px;background:none;color:#66746D;border:none;font-size:13px;cursor:pointer;font-family:inherit;margin-top:6px">Fermer</button>' +
    '</div>';
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function _toggleSelectionRapprochementMultipleFacture(idxTransaction, montant, coche) {
  const sel = STATE._selectionRapprochementMultipleFacture;
  if (coche) sel.coches[idxTransaction] = montant;
  else delete sel.coches[idxTransaction];

  const zone = el('rapprochement-multiple-facture-total');
  const btn = el('rapprochement-multiple-facture-confirmer');
  const total = Object.values(sel.coches).reduce(function(s, m) { return s + m; }, 0);
  const ecart = sel.soldeRestant - total;
  let peutConfirmer;
  if (Math.abs(ecart) < 1) {
    zone.style.background = '#EEF3E4'; zone.style.color = '#55702E';
    zone.textContent = '✅ Équilibré — ' + fmt(total) + ' / ' + fmt(sel.soldeRestant) + ' MAD'; peutConfirmer = true;
  } else if (ecart > 0) {
    zone.style.background = '#E7F2EC'; zone.style.color = '#134436';
    zone.textContent = '⚠️ Restera ' + fmt(ecart) + ' MAD après ces virements — ' + fmt(total) + ' / ' + fmt(sel.soldeRestant) + ' MAD'; peutConfirmer = total > 0;
  } else {
    zone.style.background = '#F5E4E1'; zone.style.color = '#8E2E24';
    zone.textContent = '❌ Dépasse le solde restant de ' + fmt(-ecart) + ' MAD'; peutConfirmer = false;
  }
  if (btn) {
    btn.disabled = !peutConfirmer;
    btn.style.background = peutConfirmer ? '#1B5E4B' : '#EAE4DA';
    btn.style.color = peutConfirmer ? '#fff' : '#66746D';
    btn.style.cursor = peutConfirmer ? 'pointer' : 'not-allowed';
  }
}

async function confirmerRapprochementMultipleFacture() {
  const sel = STATE._selectionRapprochementMultipleFacture;
  if (!sel) return;
  let dernierEcart = null;
  for (const idxStr in sel.coches) {
    const idx = parseInt(idxStr);
    const t = STATE._transactionsReleveActuel[idx];
    if (!t) continue;
    const ecart = await _appliquerAllocationRapprochement(sel.factureId, sel.type, Math.abs(t.montant), t);
    if (ecart) dernierEcart = ecart;
    t.correspondances = [];
    t._traitee = true;
  }
  if (STATE._releveActuelId) _sauvegarderTransactionsReleveLocal(STATE._releveActuelId, STATE._transactionsReleveActuel);
  document.getElementById('rapprochement-multiple-facture-overlay')?.remove();
  renderTransactionsReleve();
  if (dernierEcart) {
    showToast('⚠️ Écart détecté : ' + fmt(dernierEcart) + ' MAD en trop par rapport au solde — vérifiez si une autre facture est concernée', 'error');
  } else {
    showToast('✅ Rapprochement multiple confirmé', 'success');
  }
}

// ============================================================
// EXPORT COMPTABLE (retour utilisateur) — extraction des factures/achats
// avec leur historique complet de paiements, prête à ouvrir dans un
// tableur ou à importer dans un logiciel de comptabilité. Une ligne par
// paiement lié, pas juste une ligne par facture, pour que l'écart
// éventuel entre montant facturé et montant réellement encaissé/payé
// reste visible ligne par ligne.
// ============================================================
function exporterRapprochementComptable() {
  const lignes = [['Type', 'Référence', 'Client/Fournisseur', 'Date facture', 'Montant facture', 'Statut', 'Date paiement', 'Montant payé', 'Libellé banque', 'Écart détecté']];

  function ajouterDocs(docs, type) {
    (docs || []).forEach(function(doc) {
      const nom = type === 'achat' ? doc.fournisseur : doc.client;
      const ref = type === 'achat' ? doc.ref_fournisseur : doc.ref;
      const statut = _statutPaiementLisible(doc).libelle;
      const transactionsLiees = doc.transactions_bancaires_liees || [];
      if (!transactionsLiees.length) {
        lignes.push([type, ref||'', nom||'', doc.date_emission||doc.date_achat||'', fmt(doc.ttc||0), statut, '', '', '', doc.ecart_rapprochement ? fmt(doc.ecart_rapprochement) : '']);
      } else {
        transactionsLiees.forEach(function(refTrans, i) {
          const parts = String(refTrans).split('|');
          lignes.push([
            type, ref||'', nom||'',
            i === 0 ? (doc.date_emission||doc.date_achat||'') : '',
            i === 0 ? fmt(doc.ttc||0) : '',
            i === 0 ? statut : '',
            parts[0]||'', fmt(Math.abs(parseFloat(parts[1])||0)), parts[2]||'',
            i === 0 && doc.ecart_rapprochement ? fmt(doc.ecart_rapprochement) : ''
          ]);
        });
      }
    });
  }

  ajouterDocs(_collectionActuelle('facture'), 'facture');
  ajouterDocs(_collectionActuelle('achat'), 'achat');

  const csv = lignes.map(function(ligne) {
    return ligne.map(function(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
  }).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'rapprochement_bancaire_' + new Date().toISOString().split('T')[0] + '.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
  showToast('✅ Export téléchargé — une ligne par paiement, prêt pour la comptabilité', 'success');
}

// ============================================================
// NOUVEAU (retour utilisateur) : possibilité d'annuler un rapprochement
// déjà confirmé, si c'était une erreur — retire le montant précédemment
// ajouté, retire la transaction de l'historique, recalcule le statut
// (payée / partielle / impayée), et efface un éventuel écart signalé
// pour le recalculer proprement au prochain rapprochement.
// ============================================================
// FIX (retour utilisateur) : même bascule que pour l'allocation — passe
// par la fonction sécurisée côté base si c'est un comptable qui annule.
async function annulerRapprochement(docId, type, indexTransaction) {
  if (!confirm('Annuler ce rapprochement ? La facture repassera dans son état précédent.')) return;

  const estComptable = typeof CPT !== 'undefined' && CPT.role === 'comptable';
  const collection = _collectionActuelle(type);
  const doc = collection.find(function(x) { return String(x.id) === String(docId); });
  if (!doc) { showToast('Document introuvable', 'error'); return; }

  const t = STATE._transactionsReleveActuel && STATE._transactionsReleveActuel[indexTransaction];
  if (!t) { showToast('Transaction introuvable', 'error'); return; }
  const refTransaction = _construireRefTransaction(t);

  const listeActuelle = doc.transactions_bancaires_liees || [];
  if (!listeActuelle.includes(refTransaction)) {
    showToast('⚠️ Ce lien précis n\'a pas été retrouvé dans l\'historique — annulation impossible', 'error');
    return;
  }
  const montantAnnule = Math.abs(t.montant);

  if (estComptable) {
    try {
      const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/comptable_annuler_rapprochement', {
        method: 'POST',
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_entreprise_id: CPT.currentEntrepriseId, p_doc_id: String(docId), p_type: type, p_montant_a_retirer: montantAnnule, p_ref_transaction: refTransaction })
      });
      if (!r.ok) { showToast('⚠️ Annulation refusée — vérifiez votre accès à cette entreprise', 'error'); return; }
      doc.montant_recu = Math.max(0, (Number(doc.montant_recu)||0) - montantAnnule);
      doc.transactions_bancaires_liees = listeActuelle.filter(function(ref) { return ref !== refTransaction; });
      doc.ecart_rapprochement = null;
      // AJOUT (demande utilisateur) : un rapprochement peut être
      // supprimé, mais l'annulation elle-même doit être enregistrée
      // dans l'historique — jamais un simple retrait silencieux.
      logAudit('rapprochement', docId, 'suppression', 'Annulation du lien avec le virement "' + (t.description||'') + '" (' + fmt(montantAnnule) + ' MAD) — ' + (type==='achat'?'achat':'facture') + ' ' + (doc.ref||doc.ref_fournisseur||''));
    } catch(e) { showToast('Erreur: ' + e.message, 'error'); return; }
  } else {
    const table = type === 'achat' ? 'factures_achat' : 'factures';
    const nouvelleListe = listeActuelle.filter(function(ref) { return ref !== refTransaction; });
    const nouveauMontantRecu = Math.max(0, (Number(doc.montant_recu) || 0) - montantAnnule);
    const maj = {
      montant_recu: nouveauMontantRecu,
      transactions_bancaires_liees: nouvelleListe,
      statut: nouveauMontantRecu >= (Number(doc.ttc)||0) - 0.5 ? 'payee' : (type === 'achat' ? 'attente' : 'envoyee'),
      ecart_rapprochement: null,
    };
    try {
      await sb.patch(table, 'id=eq.' + docId + '&user_id=eq.' + (STATE.entrepriseId || sb.user.id), maj);
      Object.assign(doc, maj);
      logAudit('rapprochement', docId, 'suppression', 'Annulation du lien avec le virement "' + (t.description||'') + '" (' + fmt(montantAnnule) + ' MAD) — ' + (type==='achat'?'achat':'facture') + ' ' + (doc.ref||doc.ref_fournisseur||''));
    } catch(e) { showToast('Erreur: ' + e.message, 'error'); return; }
  }

  // La transaction redevient disponible pour un nouveau rapprochement —
  // on recalcule ses correspondances pour qu'elle réapparaisse
  // correctement dans la liste (pas juste "vide").
  t._traitee = false;
  t.correspondances = suggererRapprochements([t])[0].correspondances;
  if (STATE._releveActuelId) _sauvegarderTransactionsReleveLocal(STATE._releveActuelId, STATE._transactionsReleveActuel);
  renderTransactionsReleve();
  showToast('✅ Rapprochement annulé — ' + fmt(montantAnnule) + ' MAD retiré(s)', 'success');
}

// ============================================================
// NOUVEAU (retour utilisateur) : les règles apprises n'étaient
// accessibles nulle part une fois créées — aucun écran pour les revoir
// ou en supprimer une. Ce petit écran liste toutes les règles actuelles,
// avec suppression possible.
// ============================================================
function ouvrirGestionRegles() {
  const regles = STATE.reglesRapprochement || [];
  const overlay = document.createElement('div');
  overlay.id = 'gestion-regles-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,0.6);display:flex;align-items:flex-end;justify-content:center';
  overlay.innerHTML =
    '<div style="background:#fff;border-radius:20px 20px 0 0;padding:20px;max-width:460px;width:100%;max-height:75vh;overflow-y:auto">' +
      '<div style="width:40px;height:4px;background:#DDE3DA;border-radius:2px;margin:0 auto 14px"></div>' +
      '<div style="font-size:15px;font-weight:700;margin-bottom:14px">🔒 Mes règles de rapprochement (' + regles.length + ')</div>' +
      (regles.length ? regles.map(function(r, i) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;border:1px solid #DDE3DA;border-radius:10px;padding:10px 12px;margin-bottom:6px">' +
          '<div><div style="font-size:12px;font-weight:600">"' + escapeHTML(r.motif) + '"</div>' +
          '<div style="font-size:12px;color:#66746D">→ ' + escapeHTML(r.nom_cible) + ' (' + (r.type==='achat'?'achat':'facture') + ')</div></div>' +
          '<button onclick="supprimerRegleRapprochement(' + r.id + ')" style="background:#F5E4E1;color:#B23A2E;border:none;border-radius:8px;padding:6px 10px;font-size:12px;cursor:pointer;font-family:inherit">🗑️</button>' +
        '</div>';
      }).join('') : '<div style="text-align:center;padding:20px;color:#66746D;font-size:12px">Aucune règle créée pour l\'instant — vous pouvez en créer une depuis l\'écran de rapprochement, bouton "🔒 Créer une règle".</div>') +
      '<button onclick="document.getElementById(\'gestion-regles-overlay\').remove()" style="width:100%;padding:11px;background:none;color:#66746D;border:none;font-size:13px;cursor:pointer;font-family:inherit;margin-top:10px">Fermer</button>' +
    '</div>';
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

async function supprimerRegleRapprochement(regleId) {
  try {
    await fetch(SUPABASE_URL + '/rest/v1/regles_rapprochement?id=eq.' + regleId + '&user_id=eq.' + (STATE.entrepriseId || sb.user.id), {
      method: 'DELETE',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sb.token }
    });
    STATE.reglesRapprochement = (STATE.reglesRapprochement || []).filter(function(r) { return r.id !== regleId; });
    document.getElementById('gestion-regles-overlay')?.remove();
    ouvrirGestionRegles();
    showToast('✅ Règle supprimée', 'success');
  } catch(e) {
    showToast('Erreur: ' + e.message, 'error');
  }
}

// ============================================================
// NOUVEAU (retour utilisateur) : export au format écritures comptables
// en partie double (Journal, Date, Compte, Libellé, Débit, Crédit) —
// compatible avec la plupart des logiciels de comptabilité, contrairement
// à l'export simple précédent (exporterRapprochementComptable) qui
// n'était qu'un tableau récapitulatif, pas de vraies écritures.
//
// Numéros de comptes standards utilisés par défaut (plan comptable
// marocain / CGNC) : 5141 Banque, 3421 Clients, 4411 Fournisseurs.
// Reste un point de départ générique — chaque cabinet peut avoir sa
// propre numérotation ; à ajuster si besoin après import.
// ============================================================
const COMPTES_CGNC_DEFAUT = { banque: '5141', clients: '3421', fournisseurs: '4411' };

// FIX (bug réel trouvé — collision de noms) : cette fonction s'appelait
// exporterEcrituresComptables() à l'origine, exactement comme une AUTRE
// fonction déjà existante dans finance.js (export des écritures de
// vente/achat générales, appelée par deux vrais boutons — un côté
// entreprise, un côté comptable). À cause de l'ordre de chargement des
// scripts, celle-ci écrasait silencieusement l'originale : les deux
// boutons existants appelaient donc CETTE fonction-ci par erreur, qui
// lit STATE.factures/STATE.achats au lieu des paramètres qu'on leur
// passait — côté comptable en particulier, ça exportait les données de
// la MAUVAISE entreprise (les siennes, pas celles du client consulté).
// Renommée pour lever l'ambiguïté ; le bouton du rapprochement bancaire
// (juste en dessous) est mis à jour en conséquence.
function exporterEcrituresRapprochement() {
  const lignes = [['Journal', 'Date', 'N° Compte', 'Libellé compte', 'Libellé écriture', 'Débit', 'Crédit', 'Référence pièce']];

  _collectionActuelle('facture').forEach(function(f) {
    (f.transactions_bancaires_liees || []).forEach(function(refTrans) {
      const parts = String(refTrans).split('|');
      const dateEcriture = parts[0] || f.date_emission || '';
      const montant = Math.abs(parseFloat(parts[1]) || 0);
      const libelleEcriture = 'Règlement facture ' + (f.ref||'') + ' — ' + (f.client||'');
      lignes.push(['BQ', dateEcriture, COMPTES_CGNC_DEFAUT.banque, 'Banque', libelleEcriture, montant.toFixed(2), '0.00', f.ref||'']);
      lignes.push(['BQ', dateEcriture, COMPTES_CGNC_DEFAUT.clients, 'Clients — ' + (f.client||''), libelleEcriture, '0.00', montant.toFixed(2), f.ref||'']);
    });
  });

  _collectionActuelle('achat').forEach(function(a) {
    (a.transactions_bancaires_liees || []).forEach(function(refTrans) {
      const parts = String(refTrans).split('|');
      const dateEcriture = parts[0] || a.date_achat || '';
      const montant = Math.abs(parseFloat(parts[1]) || 0);
      const libelleEcriture = 'Règlement achat ' + (a.ref_fournisseur||'') + ' — ' + (a.fournisseur||'');
      lignes.push(['BQ', dateEcriture, COMPTES_CGNC_DEFAUT.fournisseurs, 'Fournisseurs — ' + (a.fournisseur||''), libelleEcriture, montant.toFixed(2), '0.00', a.ref_fournisseur||'']);
      lignes.push(['BQ', dateEcriture, COMPTES_CGNC_DEFAUT.banque, 'Banque', libelleEcriture, '0.00', montant.toFixed(2), a.ref_fournisseur||'']);
    });
  });

  if (lignes.length <= 1) {
    showToast('⚠️ Aucun rapprochement bancaire à exporter pour l\'instant', 'error');
    return;
  }

  const csv = lignes.map(function(ligne) {
    return ligne.map(function(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
  }).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ecritures_comptables_' + new Date().toISOString().split('T')[0] + '.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
  showToast('✅ Écritures comptables exportées — ' + (lignes.length-1) + ' ligne(s), en partie double', 'success');
}

// AJOUT (bug réel signalé — message d'échec sans piste concrète) :
// affiche ce que la lecture automatique a réellement trouvé, avec un
// bouton pour copier le texte et le transmettre en cas de souci —
// remplace le message générique qui ne permettait aucun diagnostic.
function _afficherDiagnosticEchecLectureReleve() {
  const texteBrut = STATE._dernierTexteReleveBrut || '';
  const colonnes = STATE._dernieresColonnesReleveBrut || [];
  const erreur = STATE._derniereErreurLectureReleve || '';
  let contenuDiag;
  if (erreur) {
    contenuDiag = '❌ ' + erreur;
  } else if (colonnes.length) {
    contenuDiag = 'Colonnes trouvées dans le fichier Excel :\n' + colonnes.join(' | ');
  } else if (texteBrut.trim()) {
    contenuDiag = texteBrut.slice(0, 3000);
  } else {
    contenuDiag = '(aucun texte n\'a pu être extrait — le fichier est peut-être vide, corrompu, ou dans un format non pris en charge)';
  }
  const ancien = document.getElementById('diag-releve-overlay');
  if (ancien) ancien.remove();
  const overlay = document.createElement('div');
  overlay.id = 'diag-releve-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(36,31,27,0.55);z-index:9999;display:flex;align-items:flex-end';
  overlay.innerHTML =
    '<div style="background:#fff;border-radius:20px 20px 0 0;padding:20px;width:100%;max-height:80vh;display:flex;flex-direction:column">' +
      '<div style="font-size:15px;font-weight:700;color:#B23A2E;margin-bottom:8px">⚠️ Aucune transaction reconnue</div>' +
      '<div style="font-size:12px;color:#5B6B64;margin-bottom:14px">La mise en page de cette banque n\'est peut-être pas encore prise en charge. Voici ce que la lecture a trouvé — copiez-le et transmettez-le au support pour qu\'on l\'ajoute :</div>' +
      '<textarea readonly style="flex:1;min-height:200px;background:#F5F6F1;border:1px solid #DDE3DA;border-radius:10px;padding:12px;font-size:12px;font-family:monospace;white-space:pre-wrap;resize:none" id="diag-releve-texte"></textarea>' +
      '<div style="display:flex;gap:8px;margin-top:14px">' +
        '<button onclick="document.getElementById(\'diag-releve-overlay\').remove()" style="flex:1;padding:11px;background:#F5F6F1;color:#5B6B64;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">Fermer</button>' +
        '<button onclick="navigator.clipboard.writeText(document.getElementById(\'diag-releve-texte\').value).then(()=>showToast(\'✅ Copié !\',\'success\'))" style="flex:1.4;padding:11px;background:#1B5E4B;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">📋 Copier</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);
  document.getElementById('diag-releve-texte').value = contenuDiag;
}

// ═════════════════════════════════════════════════════════════
// ZELTO — releve-formats.js
// Lecture des relevés bancaires dans TOUS les formats courants.
// À charger APRÈS js/releve-bancaire-ocr.js : remplace lireReleveBancaire().
//
// Formats pris en charge :
//   PDF texte, PDF scanné (OCR), photo / scan (JPG, PNG, WEBP, BMP, GIF),
//   Excel (.xlsx .xls .xlsm .xlsb .ods), CSV / TSV / TXT (séparateur et
//   encodage détectés), OFX / QFX, QIF, MT940 (.sta .mt940 .swi), HTML.
//
// Tout est lu dans le navigateur ; les transactions sont renvoyées dans le
// même format qu'avant : { dateBrute, description, montant } (montant signé).

(function () {
  function _octetsDepuisDataUrl(dataUrl) {
    var base64 = String(dataUrl).split(',')[1] || '';
    var bin = atob(base64);
    var octets = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
    return octets;
  }

  // UTF-8 si valide, sinon Windows-1252 (cas fréquent des exports bancaires)
  function _texteDepuisOctets(octets) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(octets).replace(/^﻿/, ''); }
    catch (e) { return new TextDecoder('windows-1252').decode(octets); }
  }

  function _extension(nom) {
    var m = String(nom || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }

  function _nombre(valeur) {
    var s = String(valeur == null ? '' : valeur).trim();
    if (!s) return NaN;
    var negatif = /^\(.*\)$/.test(s) || /-\s*$/.test(s) || /^-/.test(s);
    s = s.replace(/[()\s_ A-Za-z€$]/g, '').replace(/^-|-$/g, '');
    // 1.234,56 (FR/MA) ou 1,234.56 (EN)
    if (s.indexOf(',') > -1 && s.indexOf('.') > -1) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (s.indexOf(',') > -1) {
      s = s.replace(',', '.');
    }
    var n = parseFloat(s);
    return isNaN(n) ? NaN : (negatif ? -Math.abs(n) : n);
  }

  function _dateFR(d) {
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }

  // ───────── Tableaux (CSV, Excel, HTML) : détection de la ligne d'en-têtes ─────────
  var MOTS_MONTANT = ['montant', 'amount', 'débit', 'debit', 'crédit', 'credit', 'somme', 'sortie', 'entrée', 'entree', 'retrait', 'dépôt', 'depot', 'withdrawal', 'deposit'];

  function _lignesDepuisRangees(rangees) {
    var idx = -1;
    for (var i = 0; i < Math.min(rangees.length, 60); i++) {
      var cells = (rangees[i] || []).map(function (c) { return String(c == null ? '' : c).toLowerCase().trim(); });
      var aDate = cells.some(function (c) { return c.indexOf('date') > -1; });
      var aMontant = cells.some(function (c) { return MOTS_MONTANT.some(function (m) { return c.indexOf(m) > -1; }); });
      if (aDate && aMontant) { idx = i; break; }
    }
    if (idx < 0) return [];
    var entetes = (rangees[idx] || []).map(function (c, k) {
      var nom = String(c == null ? '' : c).trim();
      return nom || ('col' + k);
    });
    var vus = {};
    entetes = entetes.map(function (nom) { vus[nom] = (vus[nom] || 0) + 1; return vus[nom] > 1 ? nom + ' ' + vus[nom] : nom; });
    var lignes = [];
    for (var j = idx + 1; j < rangees.length; j++) {
      // Cellules "date" Excel : SheetJS peut décaler de quelques secondes (jour précédent) -> on arrondit au jour le plus proche
      var r = (rangees[j] || []).map(function (c) {
        return (c instanceof Date && !isNaN(c.getTime())) ? _dateFR(new Date(c.getTime() + 12 * 3600 * 1000)) : c;
      });
      if (!r.some(function (c) { return String(c == null ? '' : c).trim() !== ''; })) continue;
      var o = {};
      entetes.forEach(function (nom, k) { o[nom] = r[k] === undefined ? '' : r[k]; });
      lignes.push(o);
    }
    return lignes;
  }

  function _transactionsDepuisRangees(rangees) {
    var lignes = _lignesDepuisRangees(rangees);
    if (!lignes.length) return [];
    return _extraireTransactionsReleveExcel(lignes);
  }

  // ───────── CSV / TSV : séparateur détecté, guillemets gérés ─────────
  function _parserCSV(texte) {
    var echantillon = texte.split(/\r?\n/).slice(0, 15).join('\n');
    var sep = ';', meilleur = -1;
    [';', ',', '\t', '|'].forEach(function (s) {
      var n = echantillon.split(s).length - 1;
      if (n > meilleur) { meilleur = n; sep = s; }
    });
    var rangees = [], rang = [], champ = '', guillemets = false;
    for (var i = 0; i < texte.length; i++) {
      var c = texte[i];
      if (guillemets) {
        if (c === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guillemets = false; }
        else champ += c;
      } else if (c === '"') guillemets = true;
      else if (c === sep) { rang.push(champ); champ = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && texte[i + 1] === '\n') i++;
        rang.push(champ); champ = ''; rangees.push(rang); rang = [];
      } else champ += c;
    }
    if (champ !== '' || rang.length) { rang.push(champ); rangees.push(rang); }
    return rangees;
  }

  // ───────── OFX / QFX ─────────
  function _transactionsOFX(texte) {
    var res = [];
    var blocs = texte.split(/<STMTTRN>/i).slice(1);
    blocs.forEach(function (bloc) {
      function champ(nom) {
        var m = bloc.match(new RegExp('<' + nom + '>([^<\\r\\n]*)', 'i'));
        return m ? m[1].trim() : '';
      }
      var montant = _nombre(champ('TRNAMT'));
      var d = champ('DTPOSTED').match(/^(\d{4})(\d{2})(\d{2})/);
      if (isNaN(montant) || !d) return;
      var description = [champ('NAME'), champ('MEMO')].filter(Boolean).join(' ').trim() || 'Transaction';
      res.push({ dateBrute: d[3] + '/' + d[2] + '/' + d[1], description: description.slice(0, 80), montant: montant });
    });
    return res;
  }

  // ───────── QIF ─────────
  function _transactionsQIF(texte) {
    var res = [], cur = {};
    texte.split(/\r?\n/).forEach(function (l) {
      if (!l) return;
      var code = l[0], val = l.slice(1).trim();
      if (code === '^') {
        if (cur.T !== undefined && cur.D) {
          var m = String(cur.D).match(/(\d{1,2})[\/\-.'](\d{1,2})[\/\-.'](\d{2,4})/);
          var montant = _nombre(cur.T);
          if (m && !isNaN(montant)) {
            var an = m[3].length === 2 ? '20' + m[3] : m[3];
            res.push({ dateBrute: m[1].padStart(2, '0') + '/' + m[2].padStart(2, '0') + '/' + an, description: String(cur.P || cur.M || 'Transaction').slice(0, 80), montant: montant });
          }
        }
        cur = {};
      } else if ('DTPM'.indexOf(code) > -1) cur[code] = val;
    });
    return res;
  }

  // ───────── MT940 (SWIFT) ─────────
  function _transactionsMT940(texte) {
    var res = [];
    var lignes = texte.split(/\r?\n/);
    for (var i = 0; i < lignes.length; i++) {
      var m = lignes[i].match(/^:61:(\d{2})(\d{2})(\d{2})(?:\d{4})?(R?[CD])[A-Z]?([\d,]+)/);
      if (!m) continue;
      var libelle = '';
      var k = i + 1;
      if (lignes[k] && lignes[k].indexOf(':86:') === 0) {
        libelle = lignes[k].slice(4);
        k++;
        while (lignes[k] && !/^:\d{2}[A-Z]?:/.test(lignes[k]) && lignes[k] !== '-') { libelle += ' ' + lignes[k]; k++; }
      }
      var montant = parseFloat(m[5].replace(',', '.'));
      if (isNaN(montant)) continue;
      if (m[4].indexOf('D') > -1) montant = -montant;
      res.push({ dateBrute: m[3] + '/' + m[2] + '/20' + m[1], description: (libelle.replace(/\?\d{2}/g, ' ').replace(/\s+/g, ' ').trim() || 'Transaction').slice(0, 80), montant: montant });
    }
    return res;
  }

  // ───────── HTML (tableau enregistré depuis l'e-banking) ─────────
  function _transactionsHTML(texte) {
    var doc = new DOMParser().parseFromString(texte, 'text/html');
    var rangees = [];
    doc.querySelectorAll('tr').forEach(function (tr) {
      var cells = Array.prototype.map.call(tr.querySelectorAll('th,td'), function (c) { return c.textContent.replace(/\s+/g, ' ').trim(); });
      if (cells.length) rangees.push(cells);
    });
    var t = _transactionsDepuisRangees(rangees);
    return t.length ? t : _extraireTransactionsReleve(doc.body ? doc.body.innerText || doc.body.textContent || '' : '');
  }

  // ───────── Excel / ODS (tous les onglets) ─────────
  async function _transactionsExcel(octets) {
    if (typeof _chargerSheetJS === 'function') await _chargerSheetJS();
    if (typeof XLSX === 'undefined') {
      STATE._derniereErreurLectureReleve = 'La bibliothèque de lecture Excel (SheetJS) n\'a pas pu être chargée — vérifiez votre connexion internet et réessayez.';
      return null;
    }
    var classeur = XLSX.read(octets, { type: 'array', cellDates: true });
    var meilleures = [];
    for (var s = 0; s < classeur.SheetNames.length; s++) {
      var feuille = classeur.Sheets[classeur.SheetNames[s]];
      var rangees = XLSX.utils.sheet_to_json(feuille, { header: 1, defval: '', raw: true });
      var t = _transactionsDepuisRangees(rangees);
      if (!t.length) {
        // Ancienne méthode (première ligne = en-têtes) en secours
        var lignes = XLSX.utils.sheet_to_json(feuille, { defval: '' });
        t = _extraireTransactionsReleveExcel(lignes);
      }
      if (t.length > meilleures.length) meilleures = t;
    }
    return meilleures;
  }

  // ───────── PDF : texte, puis OCR si le PDF est un scan ─────────
  // ───────── PDF : lecture structurée (colonnes Débit / Crédit, entêtes ignorés) ─────────
  var RE_DATE_DEBUT = /^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?(?=$|\s)/;
  var RE_MONTANT = /^[-+(]?\s*\d{1,3}(?:[ .  ]\d{3})*[.,]\d{2}\s*[)-]?\s*(?:DB|CR|D|C)?$|^[-+(]?\s*\d+[.,]\d{2}\s*[)-]?\s*(?:DB|CR|D|C)?$/i;
  var RE_PIED = /(solde|solide|total|report|page\s*\d|^page|capital|r\.?c\.?\s*n|ice\s*:|siège|siege|agr[ée]ment|reproduit|veuillez|conform[ée]ment|sous r[ée]serve|arr[êe]t[ée]|cnss|patente|identifiant fiscal|if\s*:|swift|bic\b|tel\b|t[ée]l[ée]phone|fax|www\.|@)/i;
  var BANQUES = ['Attijariwafa bank', 'Bank of Africa', 'BMCE', 'CIH Bank', 'Banque Populaire', 'Société Générale', 'BMCI', 'Crédit du Maroc', 'Crédit Agricole du Maroc', 'Al Barid Bank', 'CFG Bank', 'Umnia', 'Bank Al Yousr', 'Arab Bank', 'Citibank', 'BNP Paribas', 'Crédit Agricole', 'LCL', 'Boursorama', 'Qonto', 'Revolut', 'Caisse d\'Epargne', 'Banque Postale', 'Crédit Mutuel', 'CIC', 'HSBC', 'Shine', 'N26'];

  // Regroupe les éléments de texte d'une page en lignes, puis en "cellules" (colonnes)
  function _lignesPage(items) {
    var tous = items.filter(function (it) { return it.str && it.str.trim(); }).map(function (it) {
      return { s: it.str, x: it.transform[4], y: it.transform[5], w: it.width || it.str.length * 4, h: it.height || 9 };
    });
    tous.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var lignes = [];
    tous.forEach(function (it) {
      var l = lignes.length ? lignes[lignes.length - 1] : null;
      if (l && Math.abs(l.y - it.y) <= 3) l.items.push(it);
      else lignes.push({ y: it.y, items: [it] });
    });
    return lignes.map(function (l) {
      l.items.sort(function (a, b) { return a.x - b.x; });
      var cellules = [];
      l.items.forEach(function (it) {
        var c = cellules[cellules.length - 1];
        if (c && it.x - (c.x + c.w) < 6) {
          var trou = it.x - (c.x + c.w);
          c.s += (trou > 0.8 ? ' ' : '') + it.s;
          c.w = it.x + it.w - c.x;
        } else cellules.push({ s: it.s, x: it.x, w: it.w });
      });
      cellules.forEach(function (c) { c.s = c.s.replace(/\s+/g, ' ').trim(); c.c = c.x + c.w / 2; c.r = c.x + c.w; });
      return { y: l.y, cellules: cellules.filter(function (c) { return c.s; }) };
    });
  }

  function _anneeDe(t) { return t < 100 ? (t < 70 ? 2000 + t : 1900 + t) : t; }

  // Cœur du lecteur : prend des lignes de cellules, renvoie transactions + résumé.
  // Fonction pure (testable sans navigateur). options.ocr = true : texte issu d'une photo/scan
  // (chiffres parfois sans virgule, séparateurs « | » parasites, dates collées au libellé).
  function _analyserLignesReleve(lignes, options) {
    options = options || {};
    var ocr = !!options.ocr;
    var colonnes = null;              // {debit, credit, solde, montant} (cellules d'en-tête)
    var txs = [];
    var derniere = null, dernierY = null, derniereDate = null;
    var avant = [];                   // textes avant la 1re transaction (entêtes)
    var resume = { soldeInitial: null, soldeFinal: null, totalDebit: null, totalCredit: null };

    // Nettoyage des cellules (surtout utile en OCR)
    lignes = lignes.map(function (l) {
      var cs = l.cellules.map(function (c) {
        var s = String(c.s).replace(/[|¦│]/g, ' ').replace(/\s+/g, ' ').trim();
        return { s: s, x: c.x, w: c.w, c: c.c, r: c.r };
      }).filter(function (c) { return c.s && !/^[-_.=:~—–]+$/.test(c.s); });
      return { y: l.y, cellules: cs };
    });

    var texteComplet = lignes.map(function (l) { return l.cellules.map(function (c) { return c.s; }).join(' '); }).join('\n');
    var anneeRef = null;
    var my = texteComplet.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](20\d{2})\b/);
    if (my) anneeRef = parseInt(my[3], 10);
    if (!anneeRef) anneeRef = (options.anneeDefaut || new Date().getFullYear());

    function corrigerChiffres(s) {
      var t = String(s);
      var chiffres = (t.match(/\d/g) || []).length;
      if (chiffres >= 2 && chiffres / t.replace(/\s/g, '').length >= 0.6) t = t.replace(/[Oo]/g, '0').replace(/[lI]/g, '1').replace(/S/g, '5');
      return t;
    }
    function distColonne(cell, h) { return Math.min(Math.abs(cell.c - h.c), Math.abs(cell.r - h.r)); }

    function colonneDe(cell) {
      if (!colonnes) return null;
      var best = null;
      ['debit', 'credit', 'solde', 'montant'].forEach(function (k) {
        var h = colonnes[k]; if (!h) return;
        var d = distColonne(cell, h);
        if (!best || d < best.d) best = { k: k, d: d, h: h };
      });
      return best;
    }
    function dansColonne(cell) {   // renvoie 'debit' | 'credit' | 'solde' | 'montant' | null
      var b = colonneDe(cell);
      if (!b) return null;
      if (ocr && b.d > Math.max(40, b.h.w * 1.6)) return null;
      return b.k;
    }
    // Un montant : « 1 250,00 », ou (OCR) « 125000 » dans une colonne Débit/Crédit => 1250,00
    function estMontant(c) {
      if (RE_MONTANT.test(c.s)) return true;
      if (ocr && colonnes) {
        var t = corrigerChiffres(c.s).replace(/[ .]/g, '');
        if (/^\d{3,10}$/.test(t) && dansColonne(c)) return true;
      }
      return false;
    }
    function valeurMontant(c) {
      if (RE_MONTANT.test(c.s)) return Math.abs(_nombre(c.s));
      var t = corrigerChiffres(c.s).replace(/[ .]/g, '');
      return parseInt(t, 10) / 100;
    }
    function amountsOf(cells) { return cells.filter(estMontant); }

    function detecterColonnes(cells) {
      var res = {};
      cells.forEach(function (c) {
        var t = c.s.toLowerCase().replace(/[^a-zéèêàç ]/g, '').trim();
        if (/^(d[eé]b[il1]t|retrait|sortie)/.test(t)) res.debit = c;
        else if (/^(cr[eé]d[il1]t|versement|entr[eé]e|d[eé]p[oô]t)/.test(t)) res.credit = c;
        else if (/^solde/.test(t)) res.solde = c;
        else if (/^montant/.test(t)) res.montant = c;
      });
      return (res.debit && res.credit) || res.montant ? res : null;
    }

    function signeTexte(t, desc) {
      var s = t.trim();
      if (/^\(.*\)$/.test(s) || /-\s*$/.test(s) || /^-/.test(s) || /(DB|D)$/i.test(s)) return -1;
      if (/^\+/.test(s) || /(CR|C)$/i.test(s)) return 1;
      var dn = _sansAccentsLocal(desc.toLowerCase());
      var mots = ['vir emis', 'virement emis', 'prlv', 'prelevement', 'retrait', 'ret gab', 'paiement', 'cheque emis', 'frais', 'commission', 'agios', 'echeance', 'cotisation'];
      if (mots.some(function (m) { return dn.indexOf(m) > -1; })) return -1;
      return 1;
    }
    function _sansAccentsLocal(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, ''); }

    // Sans en-têtes lisibles (OCR) : on déduit les colonnes Débit / Crédit d'après l'alignement
    // à droite des montants des lignes d'opérations (débit = colonne la plus à gauche).
    if (!lignes.some(function (l) { return detecterColonnes(l.cellules); })) {
      var droites = [], largeurs = [];
      lignes.forEach(function (l) {
        var c0 = l.cellules[0];
        if (!c0 || !RE_DATE_DEBUT.test(c0.s)) return;
        l.cellules.slice(1).forEach(function (c) { if (RE_MONTANT.test(c.s)) { droites.push(c.r); largeurs.push(c.w); } });
      });
      if (droites.length >= 2) {
        droites.sort(function (a, b) { return a - b; });
        largeurs.sort(function (a, b) { return a - b; });
        var lMed = largeurs[Math.floor(largeurs.length / 2)] || 60;
        var tol = Math.max(lMed * 0.6, 10);
        var groupes = [[droites[0]]];
        for (var gi = 1; gi < droites.length; gi++) {
          var gdn = groupes[groupes.length - 1];
          if (droites[gi] - gdn[gdn.length - 1] > tol) groupes.push([droites[gi]]); else gdn.push(droites[gi]);
        }
        if (groupes.length >= 2) {
          var pseudo = function (g) { var rm = g.reduce(function (a, b) { return a + b; }, 0) / g.length; return { s: '', x: rm - lMed, w: lMed, c: rm - lMed / 2, r: rm }; };
          colonnes = { debit: pseudo(groupes[0]), credit: pseudo(groupes[1]) };
          if (groupes[2]) colonnes.solde = pseudo(groupes[2]);
        }
      }
    }

    lignes.forEach(function (ligne) {
      var cells = ligne.cellules;
      if (!cells.length) return;
      var texte = cells.map(function (c) { return c.s; }).join(' ');

      var col = detecterColonnes(cells);
      if (col) { colonnes = col; derniere = null; return; }

      // Totaux des mouvements (ligne « Total Mouvements » : débit puis crédit)
      if (/total\s*mouv|total\s*des\s*mouv|totaux/i.test(texte)) {
        var tm = amountsOf(cells);
        // en OCR, les montants du total peuvent être collés : on garde ceux qui ont un format décimal
        tm.forEach(function (m) {
          var k = dansColonne(m), v = valeurMontant(m);
          if (k === 'credit') resume.totalCredit = v;
          else if (k === 'debit') resume.totalDebit = v;
        });
        if (resume.totalDebit === null && resume.totalCredit === null && tm.length >= 2) {
          resume.totalDebit = valeurMontant(tm[tm.length - 2]); resume.totalCredit = valeurMontant(tm[tm.length - 1]);
        }
        derniere = null; return;
      }

      // Soldes initial / final (hors opérations)
      if (/sol(?:de|ide|dé)\b|ancien\s+report/i.test(texte)) {
        var finalMot = /(nouveau\s+solde|solde\s*(final|fin\b|de\s+cl[ôo]ture|cl[ôo]ture|en\s+fin)|solde\s+cr[ée]diteur|solde\s+d[ée]biteur)/i.test(texte);
        var initMot = /(solde\s*(initial|pr[ée]c[ée]dent|ant[ée]rieur|d[ée]but|report[ée]|de\s+d[ée]part)|ancien\s+solde|report\s+solde|sol(?:de|ide)\s+report)/i.test(texte);
        var auMot = /sol(?:de|ide)\s+au\s*:?\s*\d/i.test(texte);
        if (finalMot || initMot || auMot) {
          var am = amountsOf(cells).pop();
          if (am) {
            var v = valeurMontant(am);
            var kc = dansColonne(am);
            var neg = kc === 'debit' || /d[ée]biteur/i.test(texte) || /^-|-$|^\(/.test(am.s.trim());
            var val = neg ? -v : v;
            var commeFinal = finalMot || (auMot && !initMot && txs.length > 0);
            if (commeFinal) resume.soldeFinal = val;
            else if (resume.soldeInitial === null) {
              resume.soldeInitial = val;
              // le report figure aussi dans les totaux « mouvements » de certaines banques
              if (kc === 'debit') resume.reportDebit = v; else if (kc === 'credit') resume.reportCredit = v;
            }
          }
          derniere = null; return;
        }
      }

      var d = cells[0].s.match(RE_DATE_DEBUT);
      var texteApresDate = d ? cells[0].s.slice(d[0].length).trim() : '';
      if (!d && ocr) {
        // OCR : un caractère parasite peut précéder la date (« 103/09/2026 », « ;03/09/2026 »)
        var d2 = cells[0].s.match(/^[^\d]{0,2}\d?(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4})(.*)$/);
        if (d2 && cells[0].s.length <= 40) { d = d2[1].match(RE_DATE_DEBUT); texteApresDate = (d2[2] || '').trim(); }
      }
      var montants = amountsOf(d ? cells.slice(1) : cells);

      if (!d) {
        if (derniere && !montants.length && !RE_PIED.test(texte) && texte.length < 70 && dernierY - ligne.y < (ocr ? 120 : 22)) {
          derniere.description = (derniere.description + ' ' + texte).trim().slice(0, 90);
          dernierY = ligne.y;
          return;
        }
        // OCR : date illisible mais montant dans une colonne Débit/Crédit => on garde la ligne (date précédente)
        if (ocr && txs.length && montants.length && colonnes && !RE_PIED.test(texte) && !/\bau\b\s*:?\s*\d{1,2}[\/.]\d/i.test(texte)) {
          var mm = montants.filter(function (m) { var k = dansColonne(m); return k === 'debit' || k === 'credit'; })[0];
          if (mm) {
            var libs = cells.filter(function (c) { return montants.indexOf(c) < 0 && !/^\d{1,3}[\/.]\d{1,2}[\/.]\d{4}$/.test(c.s); });
            var desc0 = libs.map(function (c) { return c.s; }).join(' ').replace(/\s+/g, ' ').trim().slice(0, 80);
            if (desc0.length < 3) { derniere = null; return; }
            derniere = { dateBrute: derniereDate, description: desc0 + ' ⚠ date à vérifier', montant: (dansColonne(mm) === 'debit' ? -1 : 1) * valeurMontant(mm) };
            dernierY = ligne.y; txs.push(derniere); return;
          }
        }
        if (!txs.length) avant.push(texte); else derniere = null;
        return;
      }

      // Ligne d'opération : date, [date valeur], libellé, montant(s)
      if (!montants.length) { if (!txs.length) avant.push(texte); return; }
      var jour = parseInt(d[1], 10), mois = parseInt(d[2], 10);
      if (jour < 1 || jour > 31 || mois < 1 || mois > 12) { return; }
      var an = d[3] ? _anneeDe(parseInt(d[3], 10)) : anneeRef;
      var dateBrute = String(jour).padStart(2, '0') + '/' + String(mois).padStart(2, '0') + '/' + an;
      derniereDate = dateBrute;

      var libCells = cells.slice(1).filter(function (c) {
        return montants.indexOf(c) < 0 && !(/^\d{0,2}\s?\d{1,2}[\/.\-]\d{1,2}([\/.\-]\d{2,4})?$/.test(c.s));
      });
      var description = (texteApresDate + ' ' + libCells.map(function (c) { return c.s; }).join(' '))
        .replace(/\d{1,3}[\/.\-]\d{1,2}[\/.\-]\d{4}\s*$/, '')       // date valeur collée en fin de libellé
        .replace(/[;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);

      // Choix du montant : on ignore la colonne "solde" courant
      var retenu = null, genre = null;
      montants.forEach(function (m) {
        var k = dansColonne(m);
        if (k === 'solde') return;
        if (!retenu || (k === 'debit' || k === 'credit')) { retenu = m; genre = k; }
      });
      if (!retenu) { retenu = montants[0]; genre = null; }
      var valeur = valeurMontant(retenu);
      if (isNaN(valeur) || valeur === 0) return;
      var signe = genre === 'debit' ? -1 : genre === 'credit' ? 1 : signeTexte(retenu.s, description);
      if (description.length < 2) description = 'Opération ' + dateBrute;

      derniere = { dateBrute: dateBrute, description: description, montant: signe * valeur };
      dernierY = ligne.y;
      txs.push(derniere);
    });

    // Résumé
    var tout = avant.join('\n');
    var titulaire = null;
    var mt = tout.match(/(?:titulaire|intitul[ée]\s*(?:du\s*compte)?|nom\s*(?:du\s*client|et\s*pr[ée]nom)?|client|raison\s*sociale|soci[ée]t[ée]|m(?:onsieur|me|adame|\.)?)\s*[:\-]\s*([^\n]{3,60})/i);
    if (mt) titulaire = mt[1].replace(/\s{2,}.*$/, '').trim();
    var banque = null;
    for (var i = 0; i < BANQUES.length; i++) {
      if (new RegExp(BANQUES[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(texteComplet)) { banque = BANQUES[i]; break; }
    }
    var compte = null;
    var mc = tout.match(/(?:compte|iban)[^\d\n]{0,25}((?:[A-Z]{2}\d{2}[ ]?)?\d[\d ]{10,32}\d)/i) || tout.match(/(?:r\.?i\.?b\.?)[^\d\n]{0,25}(\d[\d ]{12,32}\d)/i);
    if (mc) { var gr = mc[1].replace(/\s+/g, ' ').trim().split(' '); compte = gr[0].length >= 10 ? gr[0] : gr.join(' '); }
    if (!titulaire) {
      var lt = avant.filter(function (l) { return /\b(SARL|S\.A\.R\.L|SARLAU|SA|S\.A|STE|SOCI[ÉE]T[ÉE]|ETS|ETABLISSEMENTS?|SNC|SCI|GROUPE|CABINET)\b/i.test(l) && !/relev|compte\s*:|agence/i.test(l); })[0];
      if (lt) titulaire = lt.replace(/\s+/g, ' ').trim().slice(0, 60);
    }
    var periode = null;
    var mp = tout.match(/du\s*:?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})\s*(?:\S{0,8}\s*)?au\s*:?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})/i);
    if (mp) periode = mp[1] + ' → ' + mp[2];
    resume.titulaire = titulaire; resume.banque = banque; resume.compte = compte; resume.periode = periode;
    return { transactions: txs, resume: resume };
  }

  // ───────── OCR amélioré (photos, scans) : prétraitement + mots positionnés ─────────
  function _chargerImageDepuis(src) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('Image illisible')); };
      im.src = src;
    });
  }

  // Agrandit (largeur ≈ 2400 px), passe en niveaux de gris, étire le contraste ;
  // variante « binarisée » (noir/blanc) pour les scans pâles ou photographiés.
  function _preparerCanvas(source, binariser) {
    var w0 = source.naturalWidth || source.width, h0 = source.naturalHeight || source.height;
    var echelle = 2400 / w0;
    if (echelle > 3) echelle = 3;
    if (echelle < 0.5) echelle = 0.5;
    var w = Math.round(w0 * echelle), h = Math.round(h0 * echelle);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, w, h);
    var img = ctx.getImageData(0, 0, w, h), d = img.data;
    var hist = new Uint32Array(256), n = w * h;
    for (var i = 0; i < d.length; i += 4) {
      var g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
      d[i] = g; hist[g]++;
    }
    // étirement du contraste entre les percentiles 1 % et 99 %
    var cumul = 0, bas = 0, haut = 255;
    for (var k = 0; k < 256; k++) { cumul += hist[k]; if (cumul > n * 0.01) { bas = k; break; } }
    cumul = 0;
    for (var k2 = 255; k2 >= 0; k2--) { cumul += hist[k2]; if (cumul > n * 0.01) { haut = k2; break; } }
    if (haut - bas < 30) { bas = 0; haut = 255; }
    var seuil = 128;
    if (binariser) {   // méthode d'Otsu
      var tot = 0, somme = 0, sB = 0, wB = 0, maxVar = 0;
      for (var t = 0; t < 256; t++) { tot += hist[t]; somme += t * hist[t]; }
      for (var t2 = 0; t2 < 256; t2++) {
        wB += hist[t2]; if (!wB) continue;
        var wF = tot - wB; if (!wF) break;
        sB += t2 * hist[t2];
        var mB = sB / wB, mF = (somme - sB) / wF;
        var v = wB * wF * (mB - mF) * (mB - mF);
        if (v > maxVar) { maxVar = v; seuil = t2; }
      }
    }
    for (var j = 0; j < d.length; j += 4) {
      var val = d[j];
      if (binariser) val = val > seuil ? 255 : 0;
      else { val = (val - bas) * 255 / Math.max(1, haut - bas); val = val < 0 ? 0 : val > 255 ? 255 : val; }
      d[j] = d[j + 1] = d[j + 2] = val; d[j + 3] = 255;
    }
    if (binariser) {
      // Efface les traits du tableau (longs segments noirs) : ils collent aux chiffres et faussent la lecture
      var minH = Math.round(w * 0.025), minV = Math.round(h * 0.02), x, y, run, start;
      for (y = 0; y < h; y++) {
        run = 0; start = 0;
        for (x = 0; x <= w; x++) {
          var noir = x < w && d[(y * w + x) * 4] === 0;
          if (noir) { if (!run) start = x; run++; }
          else { if (run >= minH) for (var xx = start; xx < start + run; xx++) d[(y * w + xx) * 4] = d[(y * w + xx) * 4 + 1] = d[(y * w + xx) * 4 + 2] = 255; run = 0; }
        }
      }
      for (x = 0; x < w; x++) {
        run = 0; start = 0;
        for (y = 0; y <= h; y++) {
          var noir2 = y < h && d[(y * w + x) * 4] === 0;
          if (noir2) { if (!run) start = y; run++; }
          else { if (run >= minV) for (var yy = start; yy < start + run; yy++) d[(yy * w + x) * 4] = d[(yy * w + x) * 4 + 1] = d[(yy * w + x) * 4 + 2] = 255; run = 0; }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  // Mots reconnus (avec leur position) -> lignes de cellules
  function _lignesDepuisMotsOCR(mots, decalageY) {
    mots = mots.filter(function (m) { return m.text && m.text.trim() && m.bbox && m.confidence > 5; });
    if (!mots.length) return [];
    var hs = mots.map(function (m) { return m.bbox.y1 - m.bbox.y0; }).sort(function (a, b) { return a - b; });
    var hMed = hs[Math.floor(hs.length / 2)] || 20;
    mots.sort(function (a, b) { return (a.bbox.y0 + a.bbox.y1) - (b.bbox.y0 + b.bbox.y1); });
    var lignes = [];
    mots.forEach(function (m) {
      var yc = (m.bbox.y0 + m.bbox.y1) / 2;
      var l = lignes[lignes.length - 1];
      if (l && Math.abs(l.yc - yc) <= hMed * 0.6) { l.mots.push(m); l.yc = (l.yc * (l.mots.length - 1) + yc) / l.mots.length; }
      else lignes.push({ yc: yc, mots: [m] });
    });
    return lignes.map(function (l) {
      l.mots.sort(function (a, b) { return a.bbox.x0 - b.bbox.x0; });
      var cells = [];
      var coupe = false;
      l.mots.forEach(function (m) {
        if (/^[|¦│\[\]!:;,.\-_~=—–']+$/.test(m.text.trim()) ) { coupe = true; return; }   // trait de tableau : sépare deux colonnes
        var c = cells[cells.length - 1];
        if (c && !coupe && m.bbox.x0 - c.r < hMed * 1.3) { c.s += ' ' + m.text; c.r = m.bbox.x1; }
        else cells.push({ s: m.text, x: m.bbox.x0, r: m.bbox.x1 });
        coupe = false;
      });
      cells.forEach(function (c) { c.w = c.r - c.x; c.c = c.x + c.w / 2; });
      return { y: -(l.yc + (decalageY || 0)), cellules: cells };
    });
  }

  async function _creerWorkerOCR() {
    if (typeof _chargerTesseract === 'function') await _chargerTesseract();
    if (typeof Tesseract === 'undefined') throw new Error('Tesseract indisponible');
    var worker;
    try { worker = await Tesseract.createWorker('fra', 1, window.__TESS_OPTS || { langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/fra/4.0.0_best_int' }); }
    catch (e) { worker = await Tesseract.createWorker('fra'); }   // repli : modèle par défaut
    try { await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' }); } catch (e) {}
    return worker;
  }

  // Note de fiabilité d'une lecture : nombre d'opérations, + gros bonus si les totaux du relevé sont retrouvés
  function _scoreLecture(res) {
    var deb = 0, cre = 0;
    res.transactions.forEach(function (t) { if (t.montant < 0) deb -= t.montant; else cre += t.montant; });
    var r = res.resume || {};
    deb += r.reportDebit || 0; cre += r.reportCredit || 0;
    var ok = (r.totalDebit != null || r.totalCredit != null)
      && (r.totalDebit == null || Math.abs(deb - r.totalDebit) < 0.05)
      && (r.totalCredit == null || Math.abs(cre - r.totalCredit) < 0.05);
    return res.transactions.length + (ok && res.transactions.length ? 1000 : 0);
  }

  // Lit une ou plusieurs images (dataUrl ou canvas) : essaie contraste puis noir/blanc, garde le meilleur
  async function _transactionsParOCR(sources) {
    var worker;
    try { worker = await _creerWorkerOCR(); } catch (e) {
      STATE._derniereErreurLectureReleve = 'La reconnaissance de texte (Tesseract.js) n\'a pas pu être chargée — vérifiez votre connexion internet et réessayez.';
      return null;
    }
    try {
      var meilleur = null, meilleurTexte = '';
      for (var mode = 1; mode >= 0; mode--) {   // d'abord noir/blanc sans traits de tableau, puis niveaux de gris
        var lignes = [], texte = '', decal = 0;
        for (var i = 0; i < sources.length; i++) {
          var src = sources[i];
          var im = (typeof src === 'string') ? await _chargerImageDepuis(src) : src;
          var cv = _preparerCanvas(im, mode === 1);
          var r = await worker.recognize(cv);
          texte += (r.data.text || '') + '\n';
          lignes = lignes.concat(_lignesDepuisMotsOCR(r.data.words || [], decal));
          decal += cv.height + 200;
        }
        var res = _analyserLignesReleve(lignes, { ocr: true });
        var sc = _scoreLecture(res);
        if (!meilleur || sc > meilleur.score) { res.score = sc; meilleur = res; meilleurTexte = texte; }
        if (sc >= 1000) break;     // totaux du relevé retrouvés : lecture fiable
      }
      STATE._dernierTexteReleveBrut = meilleurTexte;
      if (meilleur && meilleur.transactions.length) { STATE._resumeReleve = meilleur.resume; return meilleur.transactions; }
      var t = _extraireTransactionsReleve(meilleurTexte);
      return t;
    } catch (e) {
      console.warn('OCR relevé:', e);
      STATE._derniereErreurLectureReleve = 'Lecture de la photo/scan impossible : ' + (e && e.message || 'erreur');
      return null;
    } finally {
      try { await worker.terminate(); } catch (e) {}
    }
  }

  async function _transactionsPDF(octets) {
    try { await _chargerPdfJs(); } catch (e) {
      STATE._derniereErreurLectureReleve = 'La bibliothèque de lecture PDF (PDF.js) n\'a pas pu être chargée — vérifiez votre connexion internet et réessayez.';
      return null;
    }
    var doc = await pdfjsLib.getDocument({ data: octets.slice(), isEvalSupported: false }).promise;
    var toutesLignes = [];
    var texte = '';
    var nbPages = Math.min(doc.numPages, 40);
    for (var p = 1; p <= nbPages; p++) {
      var page = await doc.getPage(p);
      var contenu = await page.getTextContent();
      var lp = _lignesPage(contenu.items);
      lp.forEach(function (l) { l.y = l.y - p * 10000; });   // ordre global page par page
      toutesLignes = toutesLignes.concat(lp);
      lp.forEach(function (l) { texte += l.cellules.map(function (c) { return c.s; }).join('  ') + '\n'; });
    }
    var res = _analyserLignesReleve(toutesLignes);
    if (res.transactions.length) {
      STATE._resumeReleve = res.resume;
      STATE._dernierTexteReleveBrut = texte;
      return res.transactions;
    }
    var t = _extraireTransactionsReleve(texte);
    if (t.length) return t;
    // Pas de texte exploitable -> PDF scanné : lecture par OCR (pages rendues en grande taille)
    if (texte.replace(/\s/g, '').length < 80) {
      var images = [];
      var pagesOCR = Math.min(doc.numPages, 12);
      for (var q = 1; q <= pagesOCR; q++) {
        var pg = await doc.getPage(q);
        var vp1 = pg.getViewport({ scale: 1 });
        var vp = pg.getViewport({ scale: Math.min(4, 2400 / vp1.width) });
        var cv = document.createElement('canvas');
        cv.width = vp.width; cv.height = vp.height;
        await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        images.push(cv);
      }
      return await _transactionsParOCR(images);
    }
    return t;
  }

  async function _transactionsImage(dataUrl) {
    return await _transactionsParOCR([dataUrl]);
  }

  // ───────── Routeur principal ─────────
  function _normaliserDates(transactions) {
    if (!transactions) return transactions;
    transactions.forEach(function (t) {
      var m = String(t.dateBrute || '').match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
      if (m) t.dateBrute = m[3].padStart(2, '0') + '/' + m[2].padStart(2, '0') + '/' + m[1];
    });
    return transactions;
  }

  var _lireBrut = null;
  window.lireReleveBancaire = async function (fichierDataUrl, nomFichier) {
    return _normaliserDates(await _lireReleveBancaireTousFormats(fichierDataUrl, nomFichier));
  };

  async function _lireReleveBancaireTousFormats(fichierDataUrl, nomFichier) {
    STATE._derniereErreurLectureReleve = null;
    STATE._resumeReleve = null;
    try {
      var mime = ((String(fichierDataUrl).match(/^data:([^;,]*)/) || [])[1] || '').toLowerCase();
      var ext = _extension(nomFichier);
      var octets = _octetsDepuisDataUrl(fichierDataUrl);
      var debut = String.fromCharCode.apply(null, Array.prototype.slice.call(octets.slice(0, 8)));

      var estPDF = ext === 'pdf' || mime === 'application/pdf' || debut.indexOf('%PDF') === 0;
      var estImage = /^(jpg|jpeg|png|webp|bmp|gif|tif|tiff|heic|heif)$/.test(ext) || /^image\//.test(mime);
      var estExcel = /^(xlsx|xls|xlsm|xlsb|ods)$/.test(ext) || (debut.indexOf('PK') === 0 && ext !== 'docx') || debut.indexOf('\xD0\xCF\x11\xE0') === 0;

      if (/^(heic|heif)$/.test(ext) || /image\/hei[cf]/.test(mime)) {
        STATE._derniereErreurLectureReleve = 'Format photo HEIC (iPhone) non lisible par le navigateur. Réglez l\'appareil photo sur "Le plus compatible" (JPG) ou faites une capture d\'écran.';
        return null;
      }
      if (/^(doc|docx)$/.test(ext)) {
        STATE._derniereErreurLectureReleve = 'Les fichiers Word ne sont pas lisibles. Exportez le relevé en PDF, Excel ou CSV depuis votre banque.';
        return null;
      }
      if (estPDF) return await _transactionsPDF(octets);
      if (estImage) return await _transactionsImage(fichierDataUrl);
      if (estExcel) {
        var tx = await _transactionsExcel(octets);
        if (tx && tx.length) return tx;
        if (ext === 'xls' || ext === 'xlsx' || ext === 'xlsm' || ext === 'xlsb' || ext === 'ods') return tx;
      }

      // Formats texte : OFX, QIF, MT940, CSV, TXT, HTML...
      var texte = _texteDepuisOctets(octets);
      var t;
      if (/<OFX>|OFXHEADER|<STMTTRN>/i.test(texte)) { t = _transactionsOFX(texte); if (t.length) return t; }
      if (/^:20:|:61:/m.test(texte)) { t = _transactionsMT940(texte); if (t.length) return t; }
      if (/^!Type:/mi.test(texte) || ext === 'qif') { t = _transactionsQIF(texte); if (t.length) return t; }
      if (/<table|<html|<tr/i.test(texte) && /^(html|htm)$/.test(ext || 'html')) { t = _transactionsHTML(texte); if (t.length) return t; }
      t = _transactionsDepuisRangees(_parserCSV(texte));
      if (t.length) { STATE._dernierTexteReleveBrut = texte; return t; }
      // Dernier recours : texte brut (relevé copié-collé dans un .txt)
      return _extraireTransactionsReleve(texte);
    } catch (e) {
      console.warn('lireReleveBancaire:', e);
      STATE._derniereErreurLectureReleve = 'Fichier illisible : ' + (e && e.message || 'erreur inconnue');
      return null;
    }
  }

  // ───────── Validation par le titulaire après l'analyse ─────────
  function _esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _mad(n) { return (n < 0 ? '-' : '') + Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace('.', ',') ; }

  // Affiche le résumé de la lecture ; renvoie la liste validée (ou null si refusée).
  // Le titulaire peut décocher une ligne fausse ET ajouter une opération que la lecture a manquée.
  window._validerLectureReleve = function (transactionsLues, resume) {
    return new Promise(function (resolve) {
      resume = resume || {};
      var transactions = transactionsLues.slice();
      var coche = transactions.map(function () { return true; });
      var formOuvert = false;
      var ov = document.createElement('div');
      ov.id = 'releve-validation';
      ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(30,25,20,.55);display:flex;align-items:flex-end;justify-content:center';
      document.body.appendChild(ov);

      function boite(bg, col, html) { return '<div style="background:' + bg + ';color:' + col + ';border-radius:10px;padding:10px 12px;font-size:12px;margin-bottom:10px;line-height:1.5">' + html + '</div>'; }
      var inputCss = 'width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #DDE3DA;border-radius:8px;font-size:14px;background:#fff;font-family:inherit';

      function rendre() {
        var debit = 0, credit = 0, nb = 0;
        transactions.forEach(function (t, i) { if (!coche[i]) return; nb++; if (t.montant < 0) debit += -t.montant; else credit += t.montant; });
        var dates = transactions.map(function (t, i) { if (!coche[i]) return null; var m = String(t.dateBrute).match(/(\d+)\/(\d+)\/(\d+)/); return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : null; }).filter(Boolean);
        var periode = resume.periode || (dates.length ? (_dateFR(new Date(Math.min.apply(null, dates))) + ' → ' + _dateFR(new Date(Math.max.apply(null, dates)))) : '—');

        var controle = '', ecartDebit = 0, ecartCredit = 0;
        if (resume.totalDebit != null || resume.totalCredit != null) {
          var lD = debit + (resume.reportDebit || 0), lC = credit + (resume.reportCredit || 0);
          ecartDebit = resume.totalDebit != null ? Math.round((resume.totalDebit - lD) * 100) / 100 : 0;
          ecartCredit = resume.totalCredit != null ? Math.round((resume.totalCredit - lC) * 100) / 100 : 0;
          if (Math.abs(ecartDebit) < 0.05 && Math.abs(ecartCredit) < 0.05) {
            controle = boite('#E8F5EC', '#1E7B45', '✅ <b>Contrôle OK</b> : les totaux correspondent à la ligne « Total mouvements » du relevé (débit ' + _mad(resume.totalDebit || 0) + ' · crédit ' + _mad(resume.totalCredit || 0) + '). Aucune opération ne manque.');
          } else {
            var manque = [];
            if (ecartDebit > 0.05) manque.push('<b>' + _mad(ecartDebit) + ' MAD de débit</b>');
            if (ecartCredit > 0.05) manque.push('<b>' + _mad(ecartCredit) + ' MAD de crédit</b>');
            controle = boite('#FDECEA', '#B3261E', '⚠️ <b>Les totaux ne correspondent pas</b> au relevé (débit attendu ' + _mad(resume.totalDebit || 0) + ', lu ' + _mad(lD) + ' · crédit attendu ' + _mad(resume.totalCredit || 0) + ', lu ' + _mad(lC) + ').' +
              (manque.length ? '<br>👉 Il manque probablement ' + manque.join(' et ') + ' : utilisez « ➕ Ajouter une opération » ci-dessous.' : '<br>Un montant ou un sens est mal lu : décochez la ligne fausse puis ajoutez-la corrigée.'));
          }
        } else if (resume.soldeInitial != null && resume.soldeFinal != null) {
          var ecart = Math.round((resume.soldeInitial + credit - debit - resume.soldeFinal) * 100) / 100;
          controle = Math.abs(ecart) < 0.05
            ? boite('#E8F5EC', '#1E7B45', '✅ <b>Contrôle OK</b> : solde initial + crédits − débits = solde final.')
            : boite('#FDECEA', '#B3261E', '⚠️ <b>Écart de ' + _mad(ecart) + ' MAD</b> entre les soldes du relevé et les opérations lues. Il manque peut-être une ligne, ou un sens (débit/crédit) est faux.');
        } else {
          controle = boite('#FFF6E5', '#8A5A00', 'ℹ️ Aucun total ni solde trouvé dans le fichier : contrôle automatique impossible. Comparez avec votre relevé.');
        }
        var nomEnt = (typeof STATE !== 'undefined' && STATE.profil && STATE.profil.raison) || '';
        var alerteTit = '';
        if (resume.titulaire && nomEnt && typeof _similariteNom === 'function' && _similariteNom(nomEnt, resume.titulaire) < 0.3) {
          alerteTit = boite('#FDECEA', '#B3261E', '⚠️ Le titulaire lu (<b>' + _esc(resume.titulaire) + '</b>) ne ressemble pas au nom de votre entreprise (<b>' + _esc(nomEnt) + '</b>). Est-ce bien votre relevé ?');
        }

        var lignesHtml = transactions.map(function (t, i) {
          var col = t.montant < 0 ? '#B3261E' : '#1E7B45';
          return '<label style="display:flex;gap:8px;align-items:center;padding:7px 4px;border-bottom:1px solid #EFE9DF;font-size:12px;cursor:pointer;' + (coche[i] ? '' : 'opacity:.45') + '">' +
            '<input type="checkbox" data-i="' + i + '"' + (coche[i] ? ' checked' : '') + ' style="flex:none;width:18px;height:18px">' +
            '<span style="flex:none;width:72px;color:#5B6B64">' + _esc(t.dateBrute) + '</span>' +
            '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + _esc(t.description) + (t.ajoute ? ' ✍️' : '') + '</span>' +
            '<b style="flex:none;color:' + col + '">' + _mad(t.montant) + '</b></label>';
        }).join('');

        var suggMontant = ecartDebit > 0.05 ? ecartDebit : (ecartCredit > 0.05 ? ecartCredit : '');
        var suggSens = ecartCredit > 0.05 && !(ecartDebit > 0.05) ? 'credit' : 'debit';
        var dateDef = dates.length ? _dateFR(new Date(Math.max.apply(null, dates))) : '';
        var form = formOuvert
          ? '<div style="background:#fff;border:1px solid #6FB3B5;border-radius:12px;padding:12px;margin-bottom:12px">' +
            '<div style="font-size:13px;font-weight:700;margin-bottom:8px">➕ Ajouter une opération manquante</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">' +
            '<input id="rv-f-date" placeholder="JJ/MM/AAAA" inputmode="numeric" value="' + _esc(dateDef) + '" style="' + inputCss + '">' +
            '<select id="rv-f-sens" style="' + inputCss + '"><option value="debit"' + (suggSens === 'debit' ? ' selected' : '') + '>Débit (sortie)</option><option value="credit"' + (suggSens === 'credit' ? ' selected' : '') + '>Crédit (entrée)</option></select></div>' +
            '<input id="rv-f-lib" placeholder="Libellé (ex. RET GAB)" style="' + inputCss + ';margin-bottom:8px">' +
            '<input id="rv-f-montant" placeholder="Montant (ex. 2000,00)" inputmode="decimal" value="' + (suggMontant === '' ? '' : String(suggMontant).replace('.', ',')) + '" style="' + inputCss + ';margin-bottom:8px">' +
            '<div id="rv-f-err" style="color:#B3261E;font-size:12px;margin-bottom:6px"></div>' +
            '<div style="display:flex;gap:8px"><button id="rv-f-annuler" style="flex:1;padding:10px;border-radius:10px;border:1px solid #DDE3DA;background:#fff;font-size:13px">Annuler</button>' +
            '<button id="rv-f-ok" style="flex:1.4;padding:10px;border-radius:10px;border:none;background:#28706F;color:#fff;font-size:13px;font-weight:700">Ajouter la ligne</button></div></div>'
          : '<button id="rv-ajout" style="width:100%;padding:11px;border-radius:10px;border:1px dashed #6FB3B5;background:#fff;color:#28706F;font-size:13px;font-weight:700;margin-bottom:12px">➕ Ajouter une opération manquante</button>';

        ov.innerHTML =
          '<div style="background:#FBF8F3;width:100%;max-width:560px;max-height:92vh;border-radius:18px 18px 0 0;display:flex;flex-direction:column;overflow:hidden">' +
          '<div style="padding:16px 18px 8px"><div style="font-size:17px;font-weight:700;color:#2B2118">🔍 Vérifiez la lecture du relevé</div>' +
          '<div style="font-size:12px;color:#5B6B64;margin-top:2px">Les en-têtes ont été ignorés : lecture de la 1ère à la dernière opération.</div></div>' +
          '<div id="rv-corps" style="padding:0 18px;overflow:auto;flex:1">' +
          '<div style="background:#fff;border:1px solid #EFE9DF;border-radius:12px;padding:10px 12px;font-size:12px;line-height:1.7;margin-bottom:10px">' +
          '<div>🏦 <b>Banque :</b> ' + _esc(resume.banque || '—') + '</div>' +
          '<div>👤 <b>Titulaire :</b> ' + _esc(resume.titulaire || '—') + '</div>' +
          '<div>🔢 <b>Compte :</b> ' + _esc(resume.compte || '—') + '</div>' +
          '<div>📅 <b>Période :</b> ' + _esc(periode) + '</div>' +
          (resume.soldeInitial != null ? '<div>➡️ <b>Solde initial :</b> ' + _mad(resume.soldeInitial) + ' MAD</div>' : '') +
          (resume.soldeFinal != null ? '<div>⬅️ <b>Solde final :</b> ' + _mad(resume.soldeFinal) + ' MAD</div>' : '') +
          '<div style="margin-top:4px"><b>' + nb + '</b> opérations — Débits <b style="color:#B3261E">' + _mad(-debit) + '</b> · Crédits <b style="color:#1E7B45">' + _mad(credit) + '</b></div></div>' +
          alerteTit + controle +
          '<div style="font-size:12px;color:#66746D;margin:4px 0">Décochez les lignes qui ne sont pas de vraies opérations.</div>' +
          '<div style="background:#fff;border:1px solid #EFE9DF;border-radius:12px;padding:2px 8px;margin-bottom:12px">' + lignesHtml + '</div>' + form + '</div>' +
          '<div style="display:flex;gap:10px;padding:12px 18px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #EFE9DF;background:#FBF8F3">' +
          '<button id="rv-non" style="flex:1;padding:13px;border-radius:12px;border:1px solid #DDE3DA;background:#fff;font-size:14px;font-weight:600;color:#5B6B64">✖ Ce n\'est pas bon</button>' +
          '<button id="rv-oui" style="flex:1.4;padding:13px;border-radius:12px;border:none;background:#28706F;color:#fff;font-size:14px;font-weight:700">✅ Je valide</button></div></div>';

        ov.querySelector('#rv-non').onclick = function () { fermer(null); };
        ov.querySelector('#rv-oui').onclick = function () { fermer(transactions.filter(function (t, i) { return coche[i]; })); };
        ov.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
          cb.onchange = function () { var sc = ov.querySelector('#rv-corps').scrollTop; coche[+cb.getAttribute('data-i')] = cb.checked; rendre(); ov.querySelector('#rv-corps').scrollTop = sc; };
        });
        var bAj = ov.querySelector('#rv-ajout');
        if (bAj) bAj.onclick = function () { formOuvert = true; rendre(); var c = ov.querySelector('#rv-corps'); c.scrollTop = c.scrollHeight; };
        var bAn = ov.querySelector('#rv-f-annuler');
        if (bAn) bAn.onclick = function () { formOuvert = false; rendre(); };
        var bOk = ov.querySelector('#rv-f-ok');
        if (bOk) bOk.onclick = function () {
          var err = ov.querySelector('#rv-f-err');
          var dm = ov.querySelector('#rv-f-date').value.trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
          var mont = Math.abs(_nombre(ov.querySelector('#rv-f-montant').value.replace(/\s/g, '')));
          var lib = ov.querySelector('#rv-f-lib').value.trim();
          if (!dm || +dm[1] < 1 || +dm[1] > 31 || +dm[2] < 1 || +dm[2] > 12) { err.textContent = 'Date invalide (format JJ/MM/AAAA).'; return; }
          if (!mont || isNaN(mont)) { err.textContent = 'Montant invalide.'; return; }
          var an = +dm[3] < 100 ? 2000 + +dm[3] : +dm[3];
          var sens = ov.querySelector('#rv-f-sens').value === 'debit' ? -1 : 1;
          transactions.push({ dateBrute: String(+dm[1]).padStart(2, '0') + '/' + String(+dm[2]).padStart(2, '0') + '/' + an, description: lib || 'Opération ajoutée', montant: sens * mont, ajoute: true });
          coche.push(true);
          formOuvert = false; rendre();
        };
      }
      function fermer(res) { try { ov.remove(); } catch (e) {} resolve(res); }
      rendre();
    });
  };

  // Exposé pour les tests
  window._releveFormats = { analyserLignesReleve: _analyserLignesReleve, lignesPage: _lignesPage, parserCSV: _parserCSV, transactionsDepuisRangees: _transactionsDepuisRangees, transactionsOFX: _transactionsOFX, transactionsQIF: _transactionsQIF, transactionsMT940: _transactionsMT940, nombre: _nombre };
})();

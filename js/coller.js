// Tafir Emploi — coller.js : lit le texte d'une offre déjà écrite (WhatsApp, LinkedIn, e-mail) et en tire les champs du formulaire.
// Tout se passe dans le navigateur, avec des règles simples : la personne relit toujours avant de publier.
(function (racine) {
  var M = racine.TafirMetiers || require('./metiers.js');
  var VILLES = ['Agadir', 'Al Hoceïma', 'Béni Mellal', 'Berrechid', 'Casablanca', 'El Jadida', 'Essaouira', 'Fès', 'Kénitra', 'Khouribga', 'Laâyoune', 'Larache', 'Marrakech', 'Meknès', 'Mohammedia', 'Nador', 'Oujda', 'Rabat', 'Safi', 'Salé', 'Settat', 'Tanger', 'Témara', 'Tétouan'];
  var MAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi, LIEN = /(?:https?:\/\/|www\.)\S+|wa\.me\/\S+/gi, TEL = /(?:\+|00)?\d(?:[\s.\-]?\d){8,}/g;
  function maj(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function propre(t) { return t.replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/gu, ' ').replace(/[*_~`]+/g, '').replace(/[ \t\u00a0]+/g, ' ').trim(); }
  function lire(brut) {
    var retire = false, epurer = function (l) {
      var x = l.replace(MAIL, '\u0001').replace(LIEN, '\u0001').replace(TEL, '\u0001'); if (x === l) return l; retire = true;
      // Une phrase qui ne sert qu'à donner un contact disparaît ; sinon seule la coordonnée est retirée.
      if (/(\bcv\b|candidature|postul|contact|envoy|mail|t[ée]l|whatsapp|adresse|lien|appel)/i.test(x)) return ''; return x.replace(/\s*[:\-]?\s*\u0001/g, '').trim();
    };
    var lignes = String(brut || '').slice(0, 8000).replace(/\r/g, '').split('\n').map(propre).map(function (l) { return (l.match(/[^.!?]+(?:[.!?]+(?!\s|$)[^.!?]*)*[.!?]*\s*/g) || [l]).map(epurer).join(' ').replace(/ {2,}/g, ' ').trim(); })
      .filter(function (l) { return !/^#\S+(\s+#\S+)*$/.test(l); }).map(function (l) { return l.replace(/\s*#\S+/g, '').trim(); });
    var t = lignes.join('\n').replace(/\n{3,}/g, '\n\n').trim(), n = ' ' + M.norme(t) + ' ', o = { retire: retire, details: {} }, d = o.details, m;
    var a = function (re) { return re.test(n); }, pleines = lignes.filter(Boolean);
    // Nature du poste
    var cdi = a(/\bcdi\b/), cdd = a(/\bcdd\b/), anapec = a(/\banapec\b/), free = a(/freelance|\bmission ponctuelle/);
    o.type = a(/\bstage\b|stagiaire|\bpfe\b|alternance/) && !(cdi || cdd) ? 'stage' : 'emploi';
    d.contrat = o.type === 'emploi' ? anapec ? 'Contrat ANAPEC (insertion)' : cdi ? 'CDI' : cdd ? 'CDD' : free ? 'Freelance ou mission' : a(/temps partiel|mi temps/) ? 'Temps partiel' : '' : '';
    if (o.type === 'stage') d.nature = a(/\bpfe\b|fin d etudes|fin d etude/) ? M.NATURES[0] : a(/pre ?embauche/) ? 'Stage de préembauche' : a(/alternance/) ? 'Alternance' : a(/stage d ete\b/) ? 'Stage d\'été' : a(/observation/) ? 'Stage d\'observation' : '';
    // Structure
    m = /^(?:l['’]?|la |le |les )?(?:entreprise|soci[ée]t[ée]|cabinet|structure|employeur|recruteur)\s*:\s*(.{2,70})$/im.exec(t); if (m) o.nom = m[1];
    if (!o.nom) { m = /(?:^|\n|\. )((?:le |la |l['’])?[^\n.:!?,]{2,60}?)\s+(?:recrute|recherche|cherche|embauche|souhaite recruter|est [àa] la recherche)/i.exec(t); if (m && !/^(nous|on|je|notre|un client|une entreprise|une soci|un cabinet|urgent)/i.test(m[1].trim())) o.nom = m[1].replace(/^(le |la )(?=(cabinet|soci|fiduciaire|groupe|banque))/i, ''); }
    if (!o.nom) { m = /\b((?:cabinet|fiduciaire|groupe|soci[ée]t[ée])\s+[A-ZÀ-Ý][\wÀ-ÿ&'.\-]*(?:\s+(?:&|et|[A-ZÀ-Ý][\wÀ-ÿ&'.\-]*)){0,4})/.exec(t); if (m) o.nom = m[1]; }
    if (o.nom) o.nom = maj(o.nom.replace(/[,;(].*$/, '').replace(/\s+(bas[ée]e?|situ[ée]e?|sis|sise)\b.*$/i, '').trim()).slice(0, 80); if (o.nom && /^(cabinet|soci[ée]t[ée]|entreprise|fiduciaire|groupe|banque)$/i.test(o.nom)) o.nom = '';
    // Métier et titre
    var tous = []; M.FAMILLES.forEach(function (f) { M.POSTES[f].forEach(function (p) { tous.push(p); }); }); tous.sort(function (x, y) { return y.length - x.length; });
    var souple = function (p) { return M.norme(p).replace(/eur\b/g, '(?:eur|euse|rice)').replace(/ier\b/g, '(?:ier|iere)').replace(/ant\b/g, 'ante?').replace(/ charge | charge$|^charge /g, function (x) { return x.replace('charge', 'chargee?'); }); };
    var cherche = function (s) { s = ' ' + M.norme(s).replace(/[()\/.,:;!]/g, ' ').replace(/\s+/g, ' ') + ' '; return tous.find(function (p) { return new RegExp(' ' + souple(p) + 's? ').test(s); }); };
    var tl = /^(?:intitul[ée](?: du poste)?|poste(?: [àa] pourvoir)?|titre(?: du poste)?|offre(?: de stage| d['’]emploi)?)\s*:\s*(.{4,120})$/im.exec(t), ti = tl ? tl[1] : '';
    if (!ti) { var q = pleines.slice(0, 6).find(function (l) { return cherche(l) || /stagiaire|stage (en|de|d['’])/i.test(l); }) || ''; var r = /(?:recrut(?:ons|ent|er|e)|recherch(?:ons|ent|e)|cherch(?:ons|ent|e)|embauch(?:ons|e))\s*(?:activement |actuellement )?(?:pour son [^,]{2,30}, )?(?:un\(e\)|une?\/une?|une? |des |son |sa |\d+ )?\s*(.+)$/i.exec(q); ti = r ? r[1] : q; }
    var pt = cherche(ti) || cherche(pleines.slice(0, 8).join(' ')) || cherche(t); if (!ti && pt) ti = (o.type === 'stage' ? 'Stage : ' : '') + pt;
    if (!tl) { ti = ti.split(/\s[-–|]\s|[.!?](?:\s|$)/)[0]; ti = ti.replace(/\s+(?:pour (?:un|une|notre|son|le|la|nos|des)|au sein|dans le cadre|afin)\b.*$/i, ''); if (ti.length > 60) ti = ti.split(',')[0]; if (/^(bonjour|salut|urgent|salam)/i.test(ti) && pt) ti = (o.type === 'stage' ? 'Stage : ' : '') + pt; }
    VILLES.forEach(function (v) { ti = ti.replace(new RegExp('\\s+(?:[àa]\\s+|sur\\s+)?' + v + '\\s*(?:\\d+ mois)?\\s*$', 'i'), ''); });
    ti = ti.replace(/^(?:un\(e\)|une?|des)\s+/i, '').replace(/^[^A-Za-zÀ-ÿ0-9]+/, '').replace(/\s*[.!:;,\-–]+$/, ''); if (ti.length > 90) ti = ti.slice(0, 90).replace(/\s+\S*$/, ''); o.titre = maj(ti);
    if (pt) o.metier = pt; else { var fa = M.famille(ti); o.metier = fa !== 'Autre métier' ? fa : ''; }
    // Ville : celle annoncée d'abord, sinon la première citée
    var vl = (/^(?:lieu|ville|localisation|poste bas[ée]|bas[ée]e?)(?: de travail| du poste)?\s*(?::| [àa])\s*(.+)$/im.exec(t) || [])[1] || '', dans = function (s) { var x = ' ' + M.norme(s).replace(/[^a-z ]/g, ' ') + ' ', r = VILLES.map(function (v) { return [v, x.indexOf(' ' + M.norme(v) + ' ')]; }).concat([['Casablanca', x.indexOf(' casa ')]]).filter(function (y) { return y[1] >= 0; }).sort(function (y, z) { return y[1] - z[1]; }); return r[0] && r[0][0]; };
    o.ville = dans(vl) || dans(t) || (a(/teletravail complet|100 ?% ?(teletravail|a distance|remote)|full remote/) ? 'Télétravail' : '');
    d.mode = a(/hybride/) ? 'Hybride' : a(/teletravail|a distance|remote/) ? 'À distance' : a(/presentiel|sur site|sur place/) ? 'Sur place' : '';
    // Niveau : le plus bas demandé
    var nv = [], re = /bac ?\+ ?(\d)/g; while ((m = re.exec(n))) nv.push(Number(m[1])); if (!nv.length) { if (a(/\bmaster\b|\bencg\b|\biscae\b|ingenieur|\bbac plus 5/)) nv.push(5); if (a(/licence|bachelor/)) nv.push(3); if (a(/\bdts\b|\bbts\b|\bdut\b|technicien specialise/)) nv.push(2); }
    nv = nv.filter(function (x) { return M.NIVEAUX.indexOf(x) > 0; }); o.niveau = nv.length ? Math.min.apply(null, nv) : 0;
    // Durée, rémunération, expérience, nombre de postes
    m = /(?:duree|periode|stage|cdd|contrat|pour|de)[^\n]{0,25}?\b(\d{1,2}) ?(?:a|ou|\/| ) ?(\d{1,2})? ?mois/.exec(n) || /\b(\d{1,2})() ?mois/.exec(n); if (m && !/experience/.test(n.slice(m.index, m.index + m[0].length + 16))) { var k = Number(m[2] || m[1]); o.duree = o.type === 'stage' ? k > 6 ? 'Plus de 6 mois' : k ? k + ' mois' : '' : k + ' mois'; }
    m = /(\d{1,3}(?:[ .\u202f]?\d{3})+|\d{3,6})\s*(?:(?:[àa]|-|–)\s*(\d{1,3}(?:[ .]?\d{3})+|\d{3,6})\s*)?(?:dhs?|mad|dirhams?)\b(?:\s*(net|brut)s?)?(?:\s*(?:\/|par|le)\s*(mois|jour|an))?/i.exec(t); if (m) d.remuneration = (m[1] + (m[2] ? ' à ' + m[2] : '') + ' DH' + (m[3] ? ' ' + m[3].toLowerCase() : '') + (m[4] ? ' par ' + m[4].toLowerCase() : '')).slice(0, 50); else if (/stage (?:r[ée]mun[ée]r[ée]|pay[ée])/i.test(t)) d.remuneration = 'Stage rémunéré';
    if (o.type === 'emploi') { m = /(\d{1,2})(?: ?(?:a|\/|ou) ?(\d{1,2}))? ?(?:ans?|annees?)[^\n]{0,20}experience|experience[^\n]{0,30}?(\d{1,2})(?: ?(?:a|\/) ?(\d{1,2}))? ?(?:ans?|annees?)/.exec(n); var an = m ? Number(m[1] || m[3]) : -1; d.experience = an > 5 ? 'Plus de 5 ans' : an >= 3 ? '3 à 5 ans' : an >= 1 ? '1 à 2 ans' : a(/debutant|premiere experience|jeune diplome/) ? 'Débutant accepté' : ''; }
    m = /(?:^|\s)0?(\d{1,2}) (?:postes|stagiaires|comptables|auditeurs|personnes|collaborateurs)/.exec(n); if (m && Number(m[1]) > 1) d.places = Math.min(50, Number(m[1]));
    // Compétences et langues citées
    var EQ = { 'Rapprochement bancaire': /rapprochements? bancaires?/, 'Déclaration de TVA': /\btva\b|declarations? fiscales?/, 'États de synthèse': /etats? de synthese|bilan|liasse/, 'Paie': /\bpaie\b|\bpaye\b/, 'Audit légal': /audit legal|commissariat aux comptes/, 'Budget': /budget/, 'Relance clients': /relances?|recouvrement/, 'Saisie comptable': /saisie|tenue de (la )?comptabilite/, 'Rédaction juridique': /redaction (juridique|de contrats)/, 'Excel': /\bexcel\b|pack office/ };
    d.competences = M.COMPETENCES.filter(function (c) { return EQ[c] ? EQ[c].test(n) : n.indexOf(' ' + M.norme(c)) >= 0; }).slice(0, 8);
    d.langues = [['Arabe', /\barabe\b/], ['Français', /francais/], ['Anglais', /anglais|english/], ['Espagnol', /espagnol/]].filter(function (x) { return x[1].test(n); }).map(function (x) { return x[0]; });
    // Parties : missions, profil, à propos
    var P = { m: [], p: [], a: [] }, ou = 'm', vuM = false; lignes.forEach(function (l) {
      var k = M.norme(l).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(), court = l.length < 60;
      if (court && /^(vos |les |nos )?(principales )?(missions?|taches|responsabilites|description( du poste| de poste)?|activites)( principales| confiees)?( )?(sont|seront)?$/.test(k)) { ou = 'm'; if (!vuM) { P.m = []; vuM = true; } return; }
      if (court && /^(votre |le )?(profil( recherche| souhaite| requis)?|competences( requises| recherchees| techniques)?|exigences|qualifications|pre ?requis|formation( requise)?)$/.test(k)) { ou = 'p'; return; }
      if (court && /^(a propos( de nous)?|qui sommes nous|l entreprise|notre (entreprise|cabinet|societe)|presentation)$/.test(k)) { ou = 'a'; return; }
      if (court && /^(avantages|conditions|nous offrons|ce que nous offrons|pour postuler|comment postuler|modalites)/.test(k)) { ou = /postuler|modalites/.test(k) ? 'x' : 'm'; return; }
      if (/^(lieu|ville|localisation|entreprise|societe|cabinet|poste|intitule|titre|type de contrat|contrat|duree|salaire|remuneration)( [a-z ]{0,15})?$/.test(M.norme(l.split(':')[0])) && l.indexOf(':') > 0 && l.length < 90) return;
      if (P[ou]) P[ou].push(l.replace(/^[-•·▪►➢✓→*–—]+\s*/, '- '));
    });
    var bloc = function (x, max) { var s = x.join('\n').replace(/\n{2,}/g, '\n').trim(); return s.length > max ? s.slice(0, max).replace(/\s+\S*$/, '') + '…' : s; };
    o.description = bloc(P.m, 1490); if (o.description.length < 30) o.description = bloc(lignes, 1490); d.profil = bloc(P.p, 890); d.apropos = bloc(P.a, 490);
    return o;
  }
  if (typeof module === 'object' && module.exports) module.exports = lire; else racine.TafirColler = lire;
})(typeof window === 'object' ? window : this);

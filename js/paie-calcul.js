// Tafir — paie-calcul.js : calcul d'un salaire au Maroc (secteur privé, hors agriculture). Toutes les règles et tous les taux sont ici.
// 2027 : loi de finances n° 60-26 (Bulletin officiel n° 7568 bis du 11 décembre 2026). SMIG : décret n° 2.25.983. CNSS et AMO : taux inchangés.
(function (racine) {
  var REGLES = {
    2026: { bareme: [[40000, 0, 0], [60000, .10, 4000], [80000, .20, 10000], [100000, .30, 18000], [180000, .34, 22000], [Infinity, .37, 27400]], frais: function (annuel) { return annuel <= 78000 ? .35 : .25; }, famille: 600 },
    2027: { bareme: [[60000, 0, 0], [80000, .10, 6000], [100000, .20, 14000], [180000, .34, 28000], [Infinity, .37, 33400]], frais: function () { return .45; }, famille: 700 }
  };
  var T = { cnss: .0448, plafond: 6000, amo: .0226, pCnss: .0898, pFamille: .064, pAmo: .0411, pForm: .016, fraisMax: 35000, smig: 17.92, heures: 191, transport: 500, transportLoin: 750 };
  function r(x) { return Math.round((x + 1e-9) * 100) / 100; }
  function n(x) { x = Number(x); return isFinite(x) && x > 0 ? x : 0; }
  function anciennete(ans) { return ans >= 25 ? .25 : ans >= 20 ? .20 : ans >= 12 ? .15 : ans >= 5 ? .10 : ans >= 2 ? .05 : 0; }
  function calcul(e) {
    var an = e.annee === 2026 ? 2026 : 2027, R = REGLES[an], base = n(e.base), l = {}, taux = base / T.heures;
    l.annee = an; l.base = r(base); l.absence = Math.min(l.base, r(n(e.absence)));
    l.hs25 = r(taux * 1.25 * n(e.h25)); l.hs50 = r(taux * 1.5 * n(e.h50)); l.hs100 = r(taux * 2 * n(e.h100));
    // Article 353 : la prime porte sur le salaire et les heures supplémentaires.
    l.tauxAnc = n(e.tauxAnc); l.anciennete = r((l.base - l.absence + l.hs25 + l.hs50 + l.hs100) * l.tauxAnc);
    l.primes = r(n(e.primes));
    // Au-delà des plafonds admis, l'indemnité devient du salaire.
    var tr = n(e.transport), pa = n(e.panier), mt = e.loin ? T.transportLoin : T.transport, mp = r(n(e.jours || 26) * 2 * T.smig);
    l.transport = r(Math.min(tr, mt)); l.panier = r(Math.min(pa, mp)); l.exces = r(tr - Math.min(tr, mt) + pa - Math.min(pa, mp)); l.autres = r(n(e.autres));
    l.imposable = r(l.base - l.absence + l.hs25 + l.hs50 + l.hs100 + l.anciennete + l.primes + l.exces);
    l.nonImposable = r(l.transport + l.panier + l.autres); l.brut = r(l.imposable + l.nonImposable);
    l.baseCnss = Math.min(l.imposable, T.plafond); l.cnss = r(l.baseCnss * T.cnss); l.amo = r(l.imposable * T.amo);
    l.tauxRetraite = Math.min(n(e.retraite), 15) / 100; l.retraite = r(l.imposable * l.tauxRetraite);
    l.tauxFrais = R.frais(l.imposable * 12); l.frais = r(Math.min(l.imposable * l.tauxFrais, T.fraisMax / 12));
    l.net_imposable = r(Math.max(0, l.imposable - l.cnss - l.amo - l.retraite - l.frais));
    var a = l.net_imposable * 12, t = R.bareme.find(function (x) { return a <= x[0] + .06; }); l.tauxIr = t[1]; l.irBrut = r(Math.max(0, (a * t[1] - t[2]) / 12));
    l.personnes = Math.min(6, Math.floor(n(e.personnes))); l.famille = r(Math.min(l.irBrut, l.personnes * R.famille / 12)); l.ir = r(l.irBrut - l.famille);
    l.avance = r(n(e.avance)); l.retenues = r(l.cnss + l.amo + l.retraite + l.ir); l.net = r(l.brut - l.retenues - l.avance);
    l.pCnss = r(l.baseCnss * T.pCnss); l.pFamille = r(l.imposable * T.pFamille); l.pAmo = r(l.imposable * T.pAmo); l.pForm = r(l.imposable * T.pForm);
    l.patronal = r(l.pCnss + l.pFamille + l.pAmo + l.pForm); l.cout = r(l.brut + l.patronal);
    l.sousSmig = base > 0 && base < T.smig * T.heures - .01;
    return l;
  }
  // Salaire de base à prévoir pour obtenir un net donné.
  function depuisNet(e, net) {
    var bas = 0, haut = Math.max(1000, net * 3), f = function (b) { return calcul(Object.assign({}, e, { base: b })).net; }; if (f(0) >= net) return 0;
    for (var i = 0; i < 60; i++) { var m = (bas + haut) / 2; if (f(m) < net) bas = m; else haut = m; }
    return r(haut);
  }
  function ans(embauche, fin) { var a = new Date(embauche), b = new Date(fin); if (isNaN(a) || isNaN(b) || b < a) return 0; var x = b.getUTCFullYear() - a.getUTCFullYear(); return b.getUTCMonth() < a.getUTCMonth() || b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate() ? x - 1 : x; }
  var P = { calcul: calcul, depuisNet: depuisNet, tauxAnciennete: anciennete, ans: ans, TAUX: T, REGLES: REGLES };
  if (typeof module === 'object' && module.exports) module.exports = P; else racine.TafirPaie = P;
})(this);

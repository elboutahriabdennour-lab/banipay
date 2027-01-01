// Tafir — montant-lettres.js : 1 250,50 devient « Mille deux cent cinquante dirhams et cinquante centimes ».
(function () {
function nombreEnLettres(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return 'zéro';
  var U = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  var D = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
  function moinsDeCent(x, fin) {
    if (x < 20) return U[x];
    var d = Math.floor(x / 10), u = x % 10;
    if (d === 7 || d === 9) {
      var base = d === 7 ? 'soixante' : 'quatre-vingt';
      var r = 10 + u;
      if (d === 7) return base + (u === 1 ? ' et onze' : '-' + U[r]);
      return base + '-' + U[r];
    }
    if (d === 8) return u === 0 ? (fin ? 'quatre-vingts' : 'quatre-vingt') : 'quatre-vingt-' + U[u];
    if (u === 0) return D[d];
    if (u === 1) return D[d] + ' et un';
    return D[d] + '-' + U[u];
  }
  function moinsDeMille(x, fin) {
    var c = Math.floor(x / 100), r = x % 100, s = '';
    if (c > 0) {
      s = (c === 1 ? 'cent' : U[c] + ' cent') + (c > 1 && r === 0 && fin ? 's' : '');
      if (r > 0) s += ' ';
    }
    if (r > 0) s += moinsDeCent(r, fin);
    return s;
  }
  var parts = [], milliards = Math.floor(n / 1e9), millions = Math.floor((n % 1e9) / 1e6), milliers = Math.floor((n % 1e6) / 1e3), reste = n % 1e3;
  if (milliards) parts.push(moinsDeMille(milliards, false) + ' milliard' + (milliards > 1 ? 's' : ''));
  if (millions) parts.push(moinsDeMille(millions, false) + ' million' + (millions > 1 ? 's' : ''));
  if (milliers) parts.push(milliers === 1 ? 'mille' : moinsDeMille(milliers, false) + ' mille');
  if (reste) parts.push(moinsDeMille(reste, true));
  return parts.join(' ');
}
window.montantLettres = function (m) {
  m = Math.round(m * 100) / 100; var e = Math.floor(m), c = Math.round((m - e) * 100), t = nombreEnLettres(e), s = t + (/(million|milliard)s?$/.test(t) ? ' de ' : ' ') + (e > 1 ? 'dirhams' : 'dirham') + (c ? ' et ' + nombreEnLettres(c) + (c > 1 ? ' centimes' : ' centime') : '');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
})();

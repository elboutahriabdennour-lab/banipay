// Tafir — api/stages-image.js : l'image d'une annonce, pour l'aperçu WhatsApp / LinkedIn (1200 × 630) et pour les publications (carré, 1080 × 1080).
// Dessinée en SVG puis convertie en PNG par resvg (WebAssembly, licence MPL-2.0, api/_rendu). Aucune donnée privée : seulement ce que montre la page publique.
const fs = require('fs'), path = require('path');
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://samojsvlfcrhdpspngsp.supabase.co';
const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhbW9qc3ZsZmNyaGRwc3BuZ3NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyODEwNTgsImV4cCI6MjA5Nzg1NzA1OH0.ulmUmEysD4BYZDFAtWADteuw6UUKwFCkD9ebLxoZS9w';
const M = require('../js/metiers.js'), resvg = require('./_rendu/resvg.js');
const lire = function (n) { return fs.readFileSync(path.join(__dirname, '_rendu', n)); };
let pret, polices;
function preparer() { return pret || (pret = resvg.initWasm(lire('resvg.wasm')).then(function () { polices = { t: lire('gabarito-800.ttf'), g: lire('inter-700.ttf'), n: lire('inter-400.ttf') }; Object.keys(polices).forEach(function (k) { larg[k] = mesures(polices[k]); }); }).catch(function (e) { pret = null; throw e; })); }

// Largeur des lettres, lue dans la police, pour couper les titres au bon endroit.
const larg = {};
function mesures(b) {
  const t = {}; for (let i = 0; i < b.readUInt16BE(4); i++) t[b.toString('latin1', 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(20 + i * 16);
  const em = b.readUInt16BE(t.head + 18), nh = b.readUInt16BE(t.hhea + 34), cm = t.cmap; let s = 0;
  for (let i = 0; i < b.readUInt16BE(cm + 2); i++) { const o = cm + b.readUInt32BE(cm + 8 + i * 8); if (b.readUInt16BE(o) === 4) s = o; }
  const n = b.readUInt16BE(s + 6) / 2;
  return function (c) {
    for (let i = 0; i < n; i++) if (c <= b.readUInt16BE(s + 14 + i * 2)) {
      const d = b.readUInt16BE(s + 16 + n * 2 + i * 2); if (c < d) break;
      const p = s + 16 + n * 6 + i * 2, ro = b.readUInt16BE(p), de = b.readUInt16BE(s + 16 + n * 4 + i * 2);
      const g = ro ? b.readUInt16BE(p + ro + (c - d) * 2) : (c + de) & 65535; return b.readUInt16BE(t.hmtx + Math.min(g, nh - 1) * 4) / em;
    }
    return .6;
  };
}
function l(t, f, z) { let x = 0; for (const c of t) x += larg[f](c.codePointAt(0)); return x * z; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function net(t) { return String(t || '').replace(/[^\u0020-\u007e\u00a1-\u017e\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/g, ' ').replace(/\s+/g, ' ').trim(); }
function couper(t, f, z, w, max) {
  const r = []; let x = '';
  t.split(' ').forEach(function (m) { const e = x ? x + ' ' + m : m; if (l(e, f, z) > w && x) { r.push(x); x = m; } else x = e; }); r.push(x);
  if (r.length > max) { r.length = max; let d = r[max - 1]; while (d.length > 3 && l(d + '…', f, z) > w) d = d.slice(0, -1); r[max - 1] = d.trim() + '…'; }
  return r.map(function (y) { while (y.length > 3 && l(y, f, z) > w) y = y.slice(0, -2) + '…'; return y; });
}
const FONT = { t: 'font-family="Gabarito" font-weight="800"', g: 'font-family="Inter" font-weight="700"', n: 'font-family="Inter" font-weight="400"' };
function texte(x, y, t, f, z, c) { return '<text x="' + x + '" y="' + y + '" ' + FONT[f] + ' font-size="' + z + '" fill="' + c + '">' + esc(t) + '</text>'; }
function etoile(x, y, r, c) { let p = ''; for (let i = 0; i < 16; i++) { const R = i % 2 ? r * .7654 : r, a = i * Math.PI / 8; p += (x + R * Math.sin(a)).toFixed(1) + ',' + (y - R * Math.cos(a)).toFixed(1) + ' '; } return '<polygon points="' + p + '" fill="' + c + '"/>'; }
function carreau(x, y, t, i) {
  const C = [['#0F1F1A', '#C8E55A', '#1B5E4B'], ['#E7F2EC', '#1B5E4B', '#0F1F1A'], ['#2E7D64', '#0F1F1A', '#FFFFFF'], ['#CFE3D8', '#14352C', '#C8E55A'], ['#FFFFFF', '#1B5E4B', '#0F1F1A']][i % 5], m = t / 2;
  return '<rect x="' + x + '" y="' + y + '" width="' + (t + .5) + '" height="' + (t + .5) + '" fill="' + C[0] + '"/>' + (i % 3 === 1 ? '<path d="M' + x + ' ' + y + 'A' + m + ' ' + m + ' 0 0 0 ' + (x + t) + ' ' + y + 'zM' + x + ' ' + (y + t) + 'A' + m + ' ' + m + ' 0 0 1 ' + (x + t) + ' ' + (y + t) + 'z" fill="' + C[1] + '"/>' : i % 3 === 2 ? '<polygon points="' + (x + m) + ',' + (y + 4) + ' ' + (x + t - 4) + ',' + (y + m) + ' ' + (x + m) + ',' + (y + t - 4) + ' ' + (x + 4) + ',' + (y + m) + '" fill="' + C[1] + '"/>' : etoile(x + m, y + m, t * .45, C[1])) + '<circle cx="' + (x + m) + '" cy="' + (y + m) + '" r="' + t * .14 + '" fill="' + C[2] + '"/>';
}
function dessin(a, carre) {
  const W = carre ? 1080 : 1200, H = carre ? 1080 : 630, offre = a.sens === 'offre', d = a.details || {}, fond = offre ? '#1B5E4B' : '#FFFFFF', e = offre ? '#FFFFFF' : '#0F1F1A', doux = offre ? '#D6E6DD' : '#5B6B64', mx = 64;
  const t = carre ? 120 : 105, col = carre ? 0 : 2, w = W - mx * 2 - col * t; let s = '<rect width="' + W + '" height="' + H + '" fill="' + fond + '"/>';
  if (carre) for (let i = 0; i < 9; i++) s += carreau(i * t, H - t, t, i * 2 + 1) + carreau(i * t, H - 2 * t, t, i * 3 + 2); else for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) s += carreau(W - (2 - j) * t, i * t, t, i * 2 + j * 3 + 1);
  // Logo
  s += texte(mx, 92, 'Tafir', 't', 42, e); const lx = mx + l('Tafir', 't', 42) + 12; s += '<rect x="' + lx + '" y="57" width="' + (l('Emploi', 't', 30) + 26) + '" height="46" rx="9" fill="' + (offre ? '#C8E55A' : '#1B5E4B') + '"/>' + texte(lx + 13, 90, 'Emploi', 't', 30, offre ? '#0F1F1A' : '#FFFFFF');
  let y = carre ? 220 : 178; const g = (offre ? 'Offre' : 'Recherche') + (a.type === 'stage' ? ' de stage' : ' d\'emploi'); s += texte(mx, y, g, 'g', carre ? 36 : 30, offre ? '#C8E55A' : '#1B5E4B');
  const titre = net(a.titre); let z = carre ? 88 : 70, L = couper(titre, 't', z, w, 3); if (L.length > 2) { z = carre ? 74 : 56; L = couper(titre, 't', z, w, 3); }
  y += z + 14; L.forEach(function (x, i) { s += texte(mx, y + i * z * 1.08, x, 't', z, e); }); y += (L.length - 1) * z * 1.08;
  const zn = carre ? 38 : 32, nom = couper(net(a.nom), 'g', zn, w - (a.verifiee ? 330 : 0), 1)[0]; y += zn + 30; s += texte(mx, y, nom, 'g', zn, e);
  if (a.verifiee) { const bx = mx + l(nom, 'g', zn) + 20; s += '<rect x="' + bx + '" y="' + (y - zn + 1) + '" width="' + (l('Entreprise vérifiée', 'g', 22) + 58) + '" height="42" rx="8" fill="#C8E55A"/><path d="M' + (bx + 14) + ' ' + (y - zn + 23) + 'l7 7 13-14" fill="none" stroke="#0F1F1A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' + texte(bx + 44, y - zn + 30, 'Entreprise vérifiée', 'g', 22, '#0F1F1A'); }
  // Faits en pastilles
  const zf = carre ? 32 : 27, faits = [a.ville, a.duree, a.niveau ? M.niveau(a.niveau) + (offre ? ' minimum' : '') : '', d.remuneration].map(net).filter(Boolean); let x = mx; y += carre ? 40 : 28; const hf = zf + 28, bas = carre ? H - 2 * t - 96 : H - 92; let rang = 0;
  faits.forEach(function (f) { const wf = l(f, 'g', zf) + 40; if (x + wf > mx + w) { x = mx; y += hf + 12; rang++; } if (wf > w || y + hf > bas - 20) return; s += '<rect x="' + x + '" y="' + y + '" width="' + wf + '" height="' + hf + '" rx="10" fill="' + (offre ? '#0F1F1A' : '#E7F2EC') + '"/>' + texte(x + 20, y + hf / 2 + zf * .36, f, 'g', zf, offre ? '#FFFFFF' : '#0F1F1A'); x += wf + 12; });
  s += texte(mx, carre ? H - 2 * t - 46 : H - 48, offre ? 'Répondez gratuitement sur tafir.fr/carriere' : 'Contactez ce profil sur tafir.fr/carriere', 'g', carre ? 34 : 28, doux);
  return { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + s + '</svg>', w: W };
}
module.exports = async function handler(req, res) {
  const q = req.query || {}, slug = String(q.slug || '').slice(0, 120);
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/stages_detail', { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + SUPABASE_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug }) });
    const a = r.ok ? require('./_orthographe.js').annonce(await r.json()) : null; if (!a) throw new Error('absente');
    await preparer();
    const o = dessin(a, q.f === 'carre'), im = new resvg.Resvg(o.svg, { font: { fontBuffers: [polices.t, polices.g, polices.n], loadSystemFonts: false, defaultFontFamily: 'Inter' } }).render(), png = Buffer.from(im.asPng()); im.free();
    res.setHeader('Content-Type', 'image/png'); res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    if (q.fichier) res.setHeader('Content-Disposition', 'attachment; filename="tafir-' + slug.replace(/[^a-z0-9-]/g, '') + '.png"');
    return res.status(200).send(png);
  } catch (e) {
    if (e.message !== 'absente') console.error('stages-image', e.message);
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('Location', '/og-stages.jpg?v=5'); return res.status(302).end();
  }
};

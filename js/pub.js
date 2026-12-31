// Tafir — pub.js : la publicité en cours, sur toutes les pages. Toujours marquée « Publicité ». Une seule publicité à la fois.
// Image fixe en bas de l'écran sur les pages à lire ; petite bannière en bas de page là où l'on remplit un formulaire.
// Compteur : combien de personnes l'ont vue, l'ont touchée, puis ont contacté l'annonceur (api/stages.js, action « pub » ; SQL 099).
(function () {
  var P = { id: 'comptable-confirme-geeks', fin: '2027-01-31T23:59:59+01:00', lien: '/carriere/formations', image: '/carriere/banniere-comptable-confirme.jpg', alt: 'Formation pratique : comptable confirmé, 3 mois, Casablanca. Première séance gratuite. Voir la formation' };
  var ici = location.pathname, page = ici.replace(/^\/|\.html$/g, '') || 'accueil', app = /^\/app/.test(ici), carriere = /^\/carriere/.test(ici);
  if (Date.now() > Date.parse(P.fin)) return;
  function lu(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function note(k) { try { sessionStorage.setItem(k, '1'); } catch (e) {} }
  function jeton() { try { return (JSON.parse(localStorage.getItem('tafir_compte') || 'null') || {}).t || localStorage.getItem('bp_t') || ''; } catch (e) { return ''; } }
  function geste(g) {
    var h = { 'Content-Type': 'application/json' }, j = jeton(), k = 'pub_' + g + (j ? '_compte' : ''); if (lu(k)) return; note(k); if (j) h.Authorization = 'Bearer ' + j;
    try { fetch('/api/stages', { method: 'POST', keepalive: true, headers: h, body: JSON.stringify({ action: 'pub', pub: P.id, geste: g, lieu: page.slice(0, 60) }) }).catch(function () {}); } catch (e) {}
  }
  if (ici === P.lien) { document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('.cta-f a'); if (a) geste(/^tel:/.test(a.getAttribute('href')) ? 'appel' : 'whatsapp'); }); return; }
  var fixe = !app && !/^\/(carriere\/(publier|cv|compte|gerer|salaire|alertes|conditions|a\/)|outils\/|legal)/.test(ici);
  if (fixe && lu('pub_fermee')) return;
  var css = document.createElement('style');
  css.textContent = '.tf-pub{background:#141414;color:#fff;overflow:hidden;font:600 13px/1.3 Inter,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}.tf-pub div{display:flex;align-items:center;justify-content:space-between;min-height:34px;padding-left:12px;background:#141414}.tf-pub button{display:flex;align-items:center;gap:6px;min-height:34px;width:auto;margin:0;padding:0 12px;border:0;background:none;color:#fff;font:inherit;cursor:pointer}.tf-pub button span{font-size:21px;line-height:1}.tf-pub a{display:block;margin:0;padding:0}.tf-pub img{display:block;width:100%;height:auto}.tf-pub :focus-visible{outline:3px solid #C8E55A;outline-offset:-3px}' +
    '.tf-pub.fixe{position:fixed;z-index:39;right:20px;bottom:20px;width:440px;border-radius:12px}.tf-pub.bas{width:calc(100% - 40px);max-width:560px;margin:36px auto 28px;border-radius:12px}' +
    '@media(max-width:760px){.tf-pub.fixe{left:0;right:0;bottom:0;width:auto;border-radius:0;padding-bottom:env(safe-area-inset-bottom)}.tf-pub.fixe.menu{bottom:calc(66px + env(safe-area-inset-bottom));padding-bottom:0}body.tf-place{padding-bottom:calc(134px + env(safe-area-inset-bottom))!important}body.tf-place.tf-menu{padding-bottom:calc(200px + env(safe-area-inset-bottom))!important}}@media print{.tf-pub{display:none!important}}';
  function poser() {
    var cible = app ? document.getElementById('screen-dashboard') : document.body; if (!cible) return; document.head.append(css);
    var z = document.createElement('aside'), t = document.createElement('div'), m = document.createElement('span'), a = document.createElement('a'), i = document.createElement('img'); z.className = 'tf-pub ' + (fixe ? 'fixe' + (carriere ? ' menu' : '') : 'bas'); z.setAttribute('aria-label', 'Publicité');
    m.textContent = 'Publicité'; t.append(m); a.href = P.lien; a.addEventListener('click', function () { geste('clic'); }); i.src = P.image; i.alt = P.alt; i.width = 1400; i.height = 320; if (!fixe) i.loading = 'lazy'; a.append(i);
    if (fixe) { var b = document.createElement('button'), x = document.createElement('span'); b.type = 'button'; b.setAttribute('aria-label', 'Fermer la publicité'); x.setAttribute('aria-hidden', 'true'); x.textContent = '×'; b.append('Fermer', x); b.onclick = function () { note('pub_fermee'); z.remove(); document.body.classList.remove('tf-place', 'tf-menu'); }; t.append(b); document.body.classList.add('tf-place'); if (carriere) document.body.classList.add('tf-menu'); }
    z.append(t, a); if (app) { z.style.setProperty('max-width', '560px', 'important'); z.style.marginBottom = '110px'; } var pied = !app && document.querySelector('footer'); if (!fixe && pied) pied.before(z); else cible.append(z);
    // Comptée comme vue si elle reste une seconde à l'écran.
    if (window.IntersectionObserver && !lu('pub_vue' + (jeton() ? '_compte' : ''))) { var h, o = new IntersectionObserver(function (l) { clearTimeout(h); if (l[0].isIntersecting) h = setTimeout(function () { if (document.visibilityState === 'visible') { o.disconnect(); geste('vue'); } }, 1000); }, { threshold: .5 }); o.observe(z); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poser); else poser();
})();

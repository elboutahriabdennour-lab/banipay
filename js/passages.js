// Tafir — passages.js : compte les passages entre les deux parties du site (logiciel et carrière), sans identifier personne.
// Visible dans Vercel, Analytics, « Pages » : /passage/carriere/depuis-… et /passage/logiciel/depuis-… ; /arrivee/… pour les liens partagés (?de=whatsapp).
(function () {
  if (!document.querySelector('script[data-pub]')) { var pu = document.createElement('script'); pu.src = '/js/pub.js?v=1'; pu.async = true; pu.dataset.pub = '1'; document.head.append(pu); } // la publicité en cours
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  function noter(p) { try { window.va('pageview', { route: p, path: p }); } catch (e) {} }
  var ici = location.pathname, carriere = /^\/carriere/.test(ici) || /^\/stages/.test(ici);
  function lieu() {
    if (carriere) return /cv/.test(ici) ? 'cv' : /publier/.test(ici) ? 'publication' : /compte/.test(ici) ? 'compte' : /gerer/.test(ici) ? 'mon-annonce' : /alertes/.test(ici) ? 'alertes' : /\/a\//.test(ici) ? 'une-annonce' : 'annonces';
    return ici === '/' || ici === '/index.html' ? 'accueil' : /^\/app/.test(ici) ? 'logiciel' : /^\/comptables/.test(ici) ? 'page-comptables' : /^\/(comptabilite|ressources|actualites)/.test(ici) ? 'guides' : /^\/(modeles|outils)/.test(ici) ? 'modeles-et-outils' : 'autres-pages';
  }
  window.tafirPassage = function (vers) { noter('/passage/' + vers + '/depuis-' + lieu()); };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || a.origin !== location.origin || e.defaultPrevented) return;
    var p = a.pathname, versC = /^\/(carriere|recruter|candidat)/.test(p);
    if (!carriere && versC) window.tafirPassage('carriere');
    if (carriere && !versC && /^\/($|index\.html|app\.html|presentation\.html|comptables\.html)/.test(p)) window.tafirPassage('logiciel');
  });
  // Lien partagé : tafir.fr/recruter?de=groupe-daf compte l'arrivée, puis l'adresse redevient propre.
  var q = new URLSearchParams(location.search), de = (q.get('de') || '').toLowerCase();
  if (/^[a-z0-9-]{2,30}$/.test(de)) { noter('/arrivee/' + de); q.delete('de'); try { history.replaceState(history.state, '', ici + (q.toString() ? '?' + q : '') + location.hash); } catch (e) {} }
  // Combien de personnes commencent une annonce, pour comparer avec celles qui la publient.
  var f = document.getElementById('st-saisie'); if (f) f.addEventListener('input', function () { var s = f.querySelector('input[name=sens]:checked'); noter('/etape/' + (s && s.value === 'offre' ? 'offre' : 'recherche') + '-commencee'); }, { once: true });
})();

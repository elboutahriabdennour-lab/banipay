// Tafir — stages.js : filtres, partage, contact, publication et espace de gestion des annonces.
(function () {
  var $ = function (i) { return document.getElementById(i); };
  function etape(n) { try { window.va('pageview', { route: '/etape/' + n, path: '/etape/' + n }); } catch (e) {} }
  async function api(corps) {
    var r, d = {};
    try { r = await fetch('/api/stages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }); d = await r.json(); } catch (e) { return { erreur: 'Connexion impossible. Vérifiez votre réseau puis réessayez.' }; }
    return r.ok ? d : { erreur: d.erreur || 'Un problème est survenu. Réessayez.' };
  }
  function dire(z, t, ko) { z.textContent = t; z.className = 'st-msg ' + (ko ? 'ko' : 'ok'); }
  function el(tag, txt, cl) { var x = document.createElement(tag); if (txt != null) x.textContent = txt; if (cl) x.className = cl; return x; }

  function partage(z) {
    var u = z.dataset.url, t = z.dataset.titre, a = el('a', 'WhatsApp'); a.href = 'https://wa.me/?text=' + encodeURIComponent(t + '\n' + u); a.target = '_blank'; a.rel = 'noopener';
    var l = el('a', 'LinkedIn'); l.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(u); l.target = '_blank'; l.rel = 'noopener';
    var c = el('button', 'Copier le lien'); c.type = 'button';
    c.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { c.textContent = 'Lien copié'; }, function () { window.prompt('Copiez ce lien :', u); }); };
    z.append(a, l, c);
  }
  document.querySelectorAll('.st-partage').forEach(partage);

  // Lettrage : survoler ou atteindre une annonce met en avant celle qui lui répond.
  document.querySelectorAll('.t .ecr[data-l]').forEach(function (e) {
    var montrer = function (oui) { document.querySelectorAll('.t .ecr[data-l="' + e.dataset.l + '"]').forEach(function (x) { x.classList.toggle('vis', oui); }); };
    ['mouseenter', 'focus'].forEach(function (n) { e.addEventListener(n, function () { montrer(true); }); });
    ['mouseleave', 'blur'].forEach(function (n) { e.addEventListener(n, function () { montrer(false); }); });
  });
  if ($('st-liste')) {
    var filtrer = function () {
      var n = { offre: 0, demande: 0 };
      document.querySelectorAll('#st-liste a.ecr').forEach(function (c) {
        var ok = ['type', 'metier', 'ville'].every(function (k) { var v = $('f-' + k).value; return !v || c.dataset[k] === v; });
        c.hidden = !ok; if (ok) n[c.dataset.sens]++;
      });
      ['offre', 'demande'].forEach(function (k) { document.querySelector('[data-n=' + k + ']').textContent = n[k]; });
      var t = n.offre + n.demande;
      $('st-nb').textContent = t ? t + (t > 1 ? ' annonces' : ' annonce') : 'Rien avec ces critères. Élargissez la ville ou le métier.';
    };
    ['type', 'metier', 'ville'].forEach(function (k) { $('f-' + k).addEventListener('change', filtrer); });
    document.querySelectorAll('.onglets button').forEach(function (b) { b.onclick = function () {
      $('st-liste').dataset.vue = b.dataset.vue;
      document.querySelectorAll('.onglets button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    }; });
  }

  var fc = $('st-contact');
  if (fc) fc.addEventListener('submit', async function (e) {
    e.preventDefault();
    var b = fc.querySelector('button'), z = $('c-etat'); b.disabled = true; dire(z, 'Envoi en cours…');
    var r = await api({ action: 'contacter', slug: fc.dataset.slug, nom: $('c-nom').value, email: $('c-email').value, message: $('c-msg').value, accord: $('c-ok').checked, site: $('c-site').value });
    if (r.erreur) { b.disabled = false; return dire(z, r.erreur, true); }
    dire(z, 'Message envoyé. La réponse arrivera dans votre boîte e-mail.'); $('c-msg').value = ''; etape('stage-contact');
  });

  var fp = $('st-publier');
  if (fp) {
    var sens = function () { return fp.querySelector('input[name=sens]:checked').value; };
    var adapter = function () {
      var o = sens() === 'offre';
      $('l-titre').textContent = o ? 'Titre de l\'offre' : 'Ce que vous cherchez';
      $('p-titre').placeholder = o ? 'Exemple : stagiaire en audit, 4 mois' : 'Exemple : étudiante en audit cherche un stage PFE';
      $('l-nom').textContent = o ? 'Nom du cabinet ou de l\'entreprise' : 'Votre prénom';
      $('l-niveau').textContent = o ? 'Niveau minimum demandé' : 'Votre niveau';
      $('l-desc').textContent = o ? 'Missions et profil recherché' : 'Votre formation et vos atouts';
      $('aide-nom').textContent = o ? 'Il sera visible sur l\'annonce.' : 'Seul votre prénom sera visible. N\'écrivez pas votre nom de famille.';
      $('p-ok-txt').textContent = o ? 'Je suis autorisé à publier cette offre, et j\'accepte qu\'elle soit visible sur Tafir et partagée sur sa page LinkedIn.' : 'J\'ai 18 ans ou plus, et j\'accepte que mon prénom et cette annonce soient visibles sur Tafir.';
    };
    var t = new URLSearchParams(location.search).get('type');
    if (t === 'offre') fp.querySelector('input[value=offre]').checked = true;
    // Aperçu : l'annonce se compose pendant la saisie.
    var apercu = function () {
      var o = sens() === 'offre', nv = $('p-niveau').value, v = function (i) { return $(i).value.trim(); };
      $('v-titre').textContent = v('p-titre') || (o ? 'Titre de votre offre' : 'Ce que vous cherchez');
      $('v-nom').textContent = v('p-nom') || (o ? 'Votre cabinet' : 'Votre prénom');
      $('v-faits').textContent = [fp.querySelector('input[name=type]:checked').value === 'stage' ? 'Stage' : 'Emploi', v('p-ville') || 'Ville', $('p-metier').value, nv !== '0' ? 'Bac+' + nv + (o ? ' minimum' : '') : '', v('p-duree')].filter(Boolean).join(', ');
    };
    fp.addEventListener('input', apercu);
    fp.querySelectorAll('input[name=sens]').forEach(function (i) { i.addEventListener('change', adapter); }); adapter(); apercu();
    fp.addEventListener('submit', async function (e) {
      e.preventDefault();
      var b = fp.querySelector('button[type=submit]'), z = $('p-etat'); b.disabled = true; dire(z, 'Envoi en cours…');
      var r = await api({ action: 'publier', sens: sens(), type: fp.querySelector('input[name=type]:checked').value, titre: $('p-titre').value, nom: $('p-nom').value, ville: $('p-ville').value, metier: $('p-metier').value, niveau: $('p-niveau').value, duree: $('p-duree').value, debut: $('p-debut').value, description: $('p-desc').value, email: $('p-email').value, accord: $('p-ok').checked, site: $('p-site').value });
      if (r.erreur) { b.disabled = false; return dire(z, r.erreur, true); }
      etape('stage-publie'); $('p-mail').textContent = $('p-email').value.trim(); $('st-saisie').hidden = true; $('st-merci').hidden = false; window.scrollTo(0, 0);
    });
  }

  var g = $('st-gerer');
  if (g) {
    var jeton = location.hash.slice(1), STATUT = { a_valider: 'Votre offre est confirmée. Nous la relisons avant de la mettre en ligne, et vous recevrez un e-mail.', publiee: 'Votre annonce est en ligne.', fermee: 'Votre annonce est fermée.', refusee: 'Cette annonce n\'a pas été publiée.', expiree: 'Votre annonce est arrivée à sa fin.' };
    var charger = async function () {
      if (!/^[0-9a-f]{64}$/.test(jeton)) { g.textContent = ''; g.append(el('h1', 'Lien incomplet'), el('p', 'Ouvrez le lien reçu par e-mail en entier.')); return; }
      var r = await api({ action: 'ouvrir', jeton: jeton }); g.textContent = '';
      if (r.erreur) { g.append(el('h1', 'Annonce introuvable'), el('p', r.erreur)); return; }
      var a = r.annonce, z = el('p', '', 'st-msg');
      var offre = a.sens === 'offre';
      var ecr = function (m, href, lettre) {
        var c = el(href ? 'a' : 'div', null, 'ecr'); if (href) c.href = href;
        c.append(el('b', m.titre), el('span', m.nom, 'qui'), el('span', [m.type === 'stage' ? 'Stage' : 'Emploi', m.ville, m.metier, m.niveau ? 'Bac+' + m.niveau : '', m.duree].filter(Boolean).join(', '), 'faits'));
        if (lettre) { var s = el('span', lettre, 'ltr'); s.setAttribute('aria-label', 'Correspondance'); c.append(s); } return c;
      };
      g.append(el('h1', a.titre), el('p', STATUT[a.statut] + (a.statut === 'publiee' && a.expire_le ? ' Elle le reste jusqu\'au ' + new Date(a.expire_le).toLocaleDateString('fr-FR') + '.' : '') + (r.contacts ? ' ' + r.contacts + (r.contacts > 1 ? ' personnes vous ont écrit' : ' personne vous a écrit') + ' : regardez votre boîte e-mail.' : ''), 'etat'));
      if (a.statut === 'publiee') {
        var t = el('div', null, 't'), moi = el('section', null, 'cote'), eux = el('section', null, 'cote');
        moi.append(el('h2', offre ? 'Votre offre' : 'Votre recherche'), ecr(a, '/stages/a/' + a.slug, r.matchs.length ? 'A' : ''));
        var th = el('h2', offre ? 'Profils qui correspondent ' : 'Offres qui correspondent '); th.append(el('span', String(r.matchs.length))); eux.append(th);
        if (!r.matchs.length) { var vd = el('div', null, 'vide'); vd.append(el('p', 'Aucune correspondance pour l\'instant. Vous recevrez un e-mail dès qu\'il y en a une.')); eux.append(vd); }
        r.matchs.forEach(function (m) { eux.append(ecr(m, '/stages/a/' + m.slug + '#contact', 'A')); });
        t.append(moi, eux); g.append(t);
        var pb = el('div', null, 'bloc'), pz = el('div', null, 'st-partage'); pz.dataset.url = location.origin + '/stages/a/' + a.slug; pz.dataset.titre = (offre ? 'Offre : ' : 'Recherche : ') + a.titre + ', ' + a.ville; partage(pz);
        pb.append(el('h2', 'Partagez-la pour avoir plus de réponses'), pz); g.append(pb);
      }
      var gb = el('div', null, 'bloc'); gb.append(el('h2', 'Gérer')); g.append(gb);
      var bs = el('div', null, 'duo'), faire = function (choix, txt, cl, conf) { var b = el('button', txt, 'b ' + cl); b.type = 'button'; b.onclick = async function () { if (conf && !confirm(conf)) return; b.disabled = true; var x = await api({ action: 'modifier', jeton: jeton, choix: choix }); if (x.erreur) { b.disabled = false; return dire(z, x.erreur, true); } if (x.statut === 'supprimee') { g.textContent = ''; g.append(el('h1', 'Annonce supprimée'), el('p', 'Vos informations ont été effacées.')); return; } charger(); }; bs.append(b); };
      if (a.statut === 'publiee') faire('fermer', a.sens === 'offre' ? 'La place est prise' : 'J\'ai trouvé', 'c');
      if (a.publiee_le && a.statut !== 'refusee') faire('prolonger', a.statut === 'publiee' ? 'Prolonger de 45 jours' : 'Remettre en ligne', 'c');
      faire('supprimer', 'Supprimer', 'r', 'Supprimer cette annonce et les informations liées ? C\'est définitif.');
      gb.append(bs, z);
      if (r.neuf) etape('stage-confirme');
    };
    charger();
  }
})();

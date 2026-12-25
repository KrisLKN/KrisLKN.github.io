// Repas : code-barres, base d'aliments, saisie à la main, total du jour.
import { h, nombre, segments, dateTexte, courbe, bip } from './dom.js';
import { D, sauver } from './donnees.js';
import { cleJour, JOUR } from './calculs.js';
import { pas, supprimer } from './seances.js';
import { facteur, totaux, simple, trouver, codeValide, depuisOFF } from './aliments.js';

const MOMENTS = [['matin', 'Matin'], ['midi', 'Midi'], ['soir', 'Soir'], ['encas', 'Encas']];
const momentDe = (x = new Date().getHours()) => (x < 11 ? 'matin' : x < 15 ? 'midi' : x >= 18 ? 'soir' : 'encas');
export const duJour = (jour = cleJour()) => D.repas.filter((r) => r.jour === jour);
const kcal = (v) => `${Math.round(v).toLocaleString('fr-FR')} kcal`, qte = (a, q) => (a.u === 'part' ? `${nombre(q, 2)} part${q >= 2 ? 's' : ''}` : `${nombre(q, 0)} ${a.u}`);
let ctx, jour = cleJour(), base = null;

/* ---- Écran principal ---- */
export function vueRepas(c, arg) {
  ctx = c;
  jour = cleJour();
  ctx.app('plein');
  if (arg === 'scan') return scanner();
  journee();
}
function journee() {
  ctx.fermer(); fermerScan();
  const l = duJour(jour), t = totaux(l), but = D.profil.kcal, bp = D.profil.proteines, sans = l.filter((r) => r.p === null || r.p === undefined).length, auj = jour === cleJour();
  const change = (n) => { const d = new Date(`${jour}T12:00`); d.setDate(d.getDate() + n); jour = cleJour(d); journee(); };
  const recents = [], vus = new Set();
  for (const r of [...D.repas].reverse()) { if (!vus.has(r.nom)) { vus.add(r.nom); recents.push(r); } if (recents.length > 7) break; }
  const jours = [...new Set(D.repas.map((r) => r.jour))].sort().slice(-30).map((d) => ({ d, v: totaux(duJour(d)).k }));
  ctx.afficher(h('div.entre', [h('button.lien.retour', { onclick: () => ctx.aller('jour') }, 'Aujourd’hui'), h('button.lien', { onclick: reperes }, 'Mes repères')]),
    h('div.entre', [h('button.fleche', { onclick: () => change(-1), 'aria-label': 'Jour précédent' }), h('h1.centre', auj ? 'Mes repas' : dateTexte(jour)), h('button.fleche.suiv', { onclick: () => change(1), disabled: auj, 'aria-label': 'Jour suivant' })]),
    h('section.bilanRepas', h('p.geant', Math.round(t.k).toLocaleString('fr-FR')), h('p.centre', but ? `kcal, repère ${but.toLocaleString('fr-FR')}` : 'kcal'), but ? h('div.jauge', { role: 'progressbar', 'aria-valuenow': Math.round(t.k), 'aria-valuemin': 0, 'aria-valuemax': but, 'aria-label': 'Calories du jour' }, h('i', { style: `width:${Math.min(100, (100 * t.k) / but)}%` })) : null,
      h('dl.chiffres', [['Protéines', t.p, bp], ['Glucides', t.c], ['Lipides', t.l]].map(([n, v, b]) => h('div', h('dt', n), h('dd', nombre(v, 0), h('small', b ? ` / ${b} g` : ' g'))))), sans ? h('p.centre.petit', `${sans} aliment${sans > 1 ? 's' : ''} sans protéines renseignées`) : null),
    h('button.btn.fort.icone', { onclick: scanner }, 'Scanner un produit'), h('div.ligne', h('button.btn', { onclick: chercher }, 'Chercher'), h('button.btn', { onclick: () => saisir({}) }, 'Saisir à la main')),
    recents.length ? h('div.section', h('h2', 'Récents'), h('div.puces', recents.map((r) => h('button', { onclick: () => fiche(r, r.q) }, r.nom)))) : null,
    l.length ? MOMENTS.filter(([m]) => l.some((r) => r.m === m)).map(([m, nom]) => { const s = l.filter((r) => r.m === m); return h('section.section', h('div.entre', [h('h2', nom), h('span.note', kcal(totaux(s).k))]), h('ul.liste', s.map((r) => h('li', h('button.rang', { onclick: () => fiche(r, r.q, r) }, h('span', h('b', r.nom), h('small', qte(r, r.q))), h('span.bout', h('b', kcal(totaux([r]).k)), r.p === null || r.p === undefined ? null : h('small', `${nombre(r.p * facteur(r, r.q), 0)} g prot.`))))))); }) : h('p.note', auj ? 'Rien de noté aujourd’hui.' : 'Rien de noté ce jour-là.'),
    jours.length > 1 ? h('section.section', h('h2', 'Jours notés (kcal)'), courbe(jours, { unite: 'kcal' })) : null,
    h('p.note.petit', 'Les valeurs sont des moyennes : un plat maison ou une portion à l’œil peut s’en écarter nettement.'));
}
function reperes() {
  let k = D.profil.kcal || 2000, p = D.profil.proteines || 100;
  ctx.feuille(h('div.entre', [h('h2', 'Mes repères'), h('button.lien', { onclick: ctx.fermer }, 'Fermer')]), h('p.note', 'Facultatif. C’est toi qui les choisis : Gabarit ne calcule pas de régime. Pour descendre sous 1 500 kcal par jour, parles-en à un médecin.'),
    h('label', 'Calories par jour', pas(k, { min: 1500, max: 6000, saut: 50, nom: 'Calories par jour', change: (v) => { k = v; } })), h('label', 'Protéines par jour (g)', pas(p, { min: 20, max: 400, saut: 5, nom: 'Protéines par jour', change: (v) => { p = v; } })),
    h('button.btn.fort', { onclick: () => { D.profil.kcal = k; D.profil.proteines = p; sauver('profil'); journee(); } }, 'Garder ces repères'), D.profil.kcal ? h('button.btn', { onclick: () => { delete D.profil.kcal; delete D.profil.proteines; sauver('profil'); journee(); } }, 'Ne plus les afficher') : null);
}

/* ---- Quantité, puis ajout ---- */
function fiche(a, q, existant) {
  q = q || a.ug || (a.u === 'part' ? 1 : 100);
  let m = existant?.m || momentDe();
  const gros = h('p.geant'), detail = h('p.centre.note'), maj = () => { const f = facteur(a, q), connus = [['Protéines', a.p], ['glucides', a.c], ['lipides', a.l]].filter(([, v]) => v !== null && v !== undefined); gros.textContent = Math.round(a.k * f).toLocaleString('fr-FR'); detail.textContent = connus.length ? connus.map(([n, v]) => `${n} ${nombre(v * f, 1)} g`).join(', ') : 'Protéines, glucides et lipides non renseignés'; };
  const unite = a.u === 'part', zone = h('div'), pose = (v) => { q = v; zone.replaceChildren(pas(q, { min: unite ? 0.25 : 1, max: unite ? 20 : 3000, saut: unite ? 0.5 : 10, nom: 'Quantité', change: (x) => { q = x; maj(); } })); maj(); };
  pose(q);
  const rapides = unite ? [['1/2', 0.5], ['1 part', 1], ['2 parts', 2]] : [a.ug && [`${a.ul || 'Portion'} (${nombre(a.ug, 0)} ${a.u})`, a.ug], a.ug && !/^\d/.test(a.ul || '') ? [`2 portions (${nombre(a.ug * 2, 0)} ${a.u})`, a.ug * 2] : null, [`100 ${a.u}`, 100], a.tout && a.tout !== a.ug && a.tout <= 3000 ? [`Tout (${nombre(a.tout, 0)} ${a.u})`, a.tout] : null].filter(Boolean);
  const garder = () => {
    const r = { nom: a.nom, k: a.k, p: a.p ?? null, c: a.c ?? null, l: a.l ?? null, u: a.u || 'g', ...(a.ug ? { ug: a.ug, ul: a.ul } : {}), ...(a.code ? { code: a.code } : {}), q, m, jour: existant?.jour || jour, d: existant?.d || Date.now() };
    if (existant) D.repas[D.repas.indexOf(existant)] = r; else D.repas.push(r);
    const ok = sauver('repas');
    journee();
    if (!ok) ctx.feuille(h('h2', 'Ajout non enregistré'), h('p', 'Le stockage du navigateur est plein. Libère de la place, puis recommence.'));
  };
  fermerScan();
  ctx.feuille(h('div.entre', [h('h2', a.nom), h('button.lien', { onclick: () => { if (existant || !document.querySelector('.bilanRepas')) journee(); else ctx.fermer(); } }, 'Fermer')]), a.marque ? h('p.note', a.marque) : null, h('div', gros, h('p.centre', 'kcal'), detail),
    h('div.puces.plis', rapides.map(([t, v]) => h('button', { onclick: () => pose(v) }, t))), h('label', unite ? 'Parts' : `Quantité (${a.u || 'g'})`, zone),
    segments(MOMENTS, m, (v, e) => { m = v; }, 'Moment'),
    h('button.btn.fort', { onclick: garder }, existant ? 'Modifier' : `Ajouter${jour === cleJour() ? '' : ` au ${dateTexte(jour)}`}`),
    a.off ? h('p.note.petit', 'Valeurs d’Open Food Facts, saisies par des bénévoles. Compare avec l’étiquette. ', h('button.lien.petit', { onclick: () => saisir(a) }, 'Corriger')) : null,
    existant ? supprimer(() => { D.repas.splice(D.repas.indexOf(existant), 1); sauver('repas'); journee(); }) : null);
}

/* ---- Recherche ---- */
async function charger() {
  base ??= fetch('data/aliments.json').then((r) => r.json()).then((l) => l.map(([nom, ul, ug, k, p, c, g, liq]) => ({ nom, ul, ug, k, p, c, l: g, u: liq ? 'ml' : 'g' }))).catch((e) => { base = null; throw e; });
  return base;
}
async function chercher() {
  fermerScan();
  const ul = h('ul.liste'), etat = h('p.note', { role: 'status' }, 'Chargement…'), champ = h('input', { type: 'search', placeholder: 'Riz, poulet, banane…', 'aria-label': 'Aliment', autocomplete: 'off', oninput: () => montrer() });
  let tous = [];
  const montrer = () => { const r = trouver(tous, champ.value), v = r.slice(0, 60); etat.textContent = r.length ? `${r.length} aliment${r.length > 1 ? 's' : ''}` : 'Rien trouvé dans la liste.'; ul.replaceChildren(...v.map((a) => h('li', h('button.rang', { onclick: () => fiche(a) }, h('span', h('b', a.nom), h('small', a.perso ? 'Ajouté par toi' : a.ul)), h('span.bout', h('b', `${Math.round(a.k)} kcal`), h('small', a.u === 'part' ? 'par part' : `pour 100 ${a.u}`))))), ...(r.length ? [] : [h('li', h('button.btn', { onclick: () => saisir({ nom: champ.value.trim() }) }, 'Le saisir à la main'))])); };
  ctx.afficher(h('div.entre', [h('h1', 'Chercher'), h('button.lien', { onclick: journee }, 'Retour')]), champ, etat, ul, h('p.note.petit', 'Valeurs moyennes : USDA FoodData Central, via TempoLife (CC-BY 4.0).'));
  const perso = D.aliments.map((a) => ({ ...a, perso: true })).reverse();
  try { tous = [...perso, ...await charger()]; } catch { tous = perso; }
  montrer(); champ.focus();
}

/* ---- Saisie depuis l'étiquette ---- */
function saisir(a) {
  fermerScan();
  let u = a.u || 'g';
  const v = { nom: a.nom || '', k: a.k ?? '', p: a.p ?? '', c: a.c ?? '', l: a.l ?? '', ug: a.ug ?? '' }, err = h('p.alerte', { hidden: true, role: 'alert' }), lire = (t) => { const x = parseFloat(String(t).replace(',', '.')); return Number.isFinite(x) ? x : null; };
  const champ = (k, t, note) => h('label', t, h('input', { type: 'text', inputmode: 'decimal', value: String(v[k]).replace('.', ','), placeholder: note || '', oninput: (e) => { v[k] = e.target.value; } }));
  const valider = () => {
    const x = { k: lire(v.k), p: lire(v.p), c: lire(v.c), l: lire(v.l) }, faute = !v.nom.trim() ? 'Donne un nom à l’aliment.' : x.k === null || x.k < 0 ? 'Indique les calories (kcal).' : u !== 'part' && x.k > 900 ? 'Plus de 900 kcal pour 100 g est impossible. Tu as peut-être recopié les kJ : prends la ligne kcal.' : u !== 'part' && x.p + x.c + x.l > 105 ? 'Protéines, glucides et lipides dépassent 100 g pour 100 g. Vérifie l’étiquette.' : x.p < 0 || x.c < 0 || x.l < 0 ? 'Une valeur est négative.' : '';
    if (faute) { err.textContent = faute; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); return; }
    const n = { nom: v.nom.trim(), ...x, u, ...(u !== 'part' && lire(v.ug) > 0 ? { ug: lire(v.ug), ul: 'Portion' } : {}), ...(a.code ? { code: a.code } : {}) };
    retenir(n); fiche(n);
  };
  const dessine = () => ctx.afficher(h('div.entre', [h('h1', a.code ? 'Nouveau produit' : 'Saisir un aliment'), h('button.lien', { onclick: journee }, 'Retour')]), a.code ? h('p.note', `Code ${a.code}. Recopie l’étiquette une fois : le prochain scan le reconnaîtra.`) : null,
    h('label', 'Nom', h('input', { type: 'text', value: v.nom, maxlength: 80, placeholder: 'Lasagnes maison', oninput: (e) => { v.nom = e.target.value; } })),
    segments([['g', 'Pour 100 g'], ['ml', 'Pour 100 ml'], ['part', 'Pour une part']], u, (x) => { u = x; dessine(); }, 'Valeurs données'),
    champ('k', 'Calories (kcal)', '250'), h('div.trois', champ('p', 'Protéines (g)'), champ('c', 'Glucides (g)'), champ('l', 'Lipides (g)')), u === 'part' ? null : champ('ug', `Une portion (${u}), facultatif`), h('p.note.petit', 'Seuls le nom et les calories sont obligatoires.'), err, h('button.btn.fort', { onclick: valider }, 'Continuer'));
  dessine();
  ctx.fermer();
}
function retenir(n) { D.aliments = D.aliments.filter((x) => !(n.code ? x.code === n.code : !x.code && simple(x.nom) === simple(n.nom))); D.aliments.push(n); sauver('aliments'); }

/* ---- Code-barres ---- */
let flux = null, passe = 0;
export function fermerScan() { passe++; flux?.getTracks().forEach((t) => t.stop()); flux = null; }
let lecteur = null;
async function chargerLecteur() {
  lecteur ??= import('../vendor/zxing/lecteur.js').then(async (z) => { await z.prepareZXingModule({ overrides: { locateFile: (f) => new URL(`../vendor/zxing/${f}`, import.meta.url).href }, fireImmediately: true }); return (img) => z.readBarcodes(img, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 }); }).catch((e) => { lecteur = null; throw e; });
  return lecteur;
}
async function scanner() {
  fermerScan();
  const moi = passe, etat = h('p', { role: 'status' }, 'Ouverture de la caméra…'), video = h('video', { playsinline: true, muted: true }), lampe = h('button.btn', { hidden: true }, 'Lampe');
  video.muted = true;
  const cadre = h('div.scan', video, h('i.viseur', { 'aria-hidden': 'true' }), etat);
  const numero = h('input', { type: 'text', inputmode: 'numeric', maxlength: 14, placeholder: '3017620422003', 'aria-label': 'Numéro du code-barres' }), err = h('p.alerte', { hidden: true, role: 'alert' });
  const photo = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = photo.files[0]; photo.value = ''; if (!f) return; err.hidden = true; try { const i = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; const g = c.getContext('2d'); g.drawImage(i, 0, 0, c.width, c.height); const r = (await (await chargerLecteur())(g.getImageData(0, 0, c.width, c.height)))[0]; if (r) return trouve(r.text); throw 0; } catch { err.textContent = 'Pas de code-barres lisible sur cette photo.'; err.hidden = false; } } });
  const taper = () => { const c = numero.value.replace(/\s/g, ''); if (!codeValide(c)) { err.textContent = 'Ce numéro n’est pas complet ou contient une erreur.'; err.hidden = false; return; } trouve(c); };
  ctx.afficher(cadre, h('div.entre', [h('h1', 'Scanner'), h('button.lien', { onclick: journee }, 'Retour')]), h('p.note', 'Place le code-barres dans le cadre, à 15 cm environ.'), h('div.ligne', lampe, h('button.btn', { onclick: () => photo.click() }, 'Depuis une photo')), photo,
    h('label', 'Ou tape le numéro', h('div.ligne', numero, h('button.btn', { onclick: taper }, 'Chercher'))), err, h('p.note.petit', 'La vidéo reste sur ton téléphone. Seul le numéro du code est envoyé à Open Food Facts, une base publique, pour retrouver le produit.'));
  let f;
  try { f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); } catch (e) { if (moi === passe) etat.textContent = e?.name === 'NotAllowedError' ? 'La caméra n’est pas autorisée. Autorise-la dans les réglages du navigateur, ou tape le numéro.' : 'Pas de caméra disponible. Tape le numéro.'; return; }
  if (moi !== passe) return f.getTracks().forEach((t) => t.stop());
  flux = f; video.srcObject = f; await video.play().catch(() => {});
  const piste = f.getVideoTracks()[0];
  if (piste.getCapabilities?.().torch) { let on = false; lampe.hidden = false; lampe.onclick = () => { on = !on; piste.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); }; }
  let lit; try { lit = await chargerLecteur(); } catch (e) { console.error(e); if (moi === passe) etat.textContent = 'Le lecteur n’a pas pu se charger. Vérifie ta connexion, ou tape le numéro.'; return; }
  if (moi !== passe) return;
  etat.hidden = true;
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  let avant = '';
  while (moi === passe) {
    if (video.readyState >= 2 && !document.hidden) {
      c.width = video.videoWidth; c.height = video.videoHeight; g.drawImage(video, 0, 0);
      try { const r = (await lit(g.getImageData(0, 0, c.width, c.height)))[0], t = r?.text; if (moi !== passe) return; if (t && codeValide(t)) { if (t === avant) { bip(1040, 120); navigator.vibrate?.(60); return trouve(t); } avant = t; } } catch (e) { console.error(e); }
    }
    await new Promise((ok) => setTimeout(ok, 120));
  }
}
async function trouve(code) {
  fermerScan();
  const moi = passe, connu = D.aliments.find((a) => a.code === code);
  if (connu) return fiche(connu);
  ctx.feuille(h('h2', 'Recherche du produit…'), h('p.note', `Code ${code}`), h('button.lien', { onclick: () => { fermerScan(); journee(); } }, 'Annuler'));
  let p = null, raison = '';
  try {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000), r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_fr,generic_name_fr,brands,quantity,product_quantity,product_quantity_unit,serving_quantity,nutriments`, { signal: stop.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    clearTimeout(t);
    if (r.status === 404) raison = 'inconnu'; else if (!r.ok) raison = 'panne'; else { const j = await r.json(); if (j.product && j.status !== 0) p = j.product; else raison = 'inconnu'; }
  } catch { raison = 'panne'; }
  if (moi !== passe) return;
  const a = p && depuisOFF(code, p);
  if (a?.complet) { const { off, complet, marque, ...g } = a; retenir({ ...g, marque }); return fiche(a); }
  const reste = a ? { code, nom: a.nom.startsWith('Produit ') ? '' : a.nom, u: a.u } : { code };
  ctx.feuille(h('h2', raison === 'panne' ? 'Recherche impossible' : a ? 'Calories manquantes' : 'Produit inconnu'), h('p', raison === 'panne' ? 'Open Food Facts ne répond pas, ou tu es hors ligne.' : a ? `« ${a.nom} » existe, mais sans ses calories.` : 'Ce produit n’est pas dans Open Food Facts.'), h('p.note', 'Recopie son étiquette : ton prochain scan le reconnaîtra, même sans connexion.'),
    h('button.btn.fort', { onclick: () => saisir(reste) }, 'Saisir l’étiquette'), raison === 'panne' ? h('button.btn', { onclick: () => trouve(code) }, 'Réessayer') : null, h('button.btn', { onclick: () => { ctx.fermer(); scanner(); } }, 'Scanner autre chose'), h('button.lien', { onclick: journee }, 'Fermer'));
}

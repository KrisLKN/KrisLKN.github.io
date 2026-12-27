// Les couches de points de l'exploration : personnes, événements, monuments, fossiles, traces humaines.
// Chaque point a un début et une fin : la carte graphique ne montre que ceux de la date affichée.
import * as M from './moteur.js';
import { E, PREMIERE } from './monde.js';
import * as Fiche from './fiche.js';
import { largeur } from './noms.js';
import { $, el, borne, etat, dit, nombre, dateEcrite, dateCourte, entreDeux, donnees, retenir, memoire, octets } from './outils.js';
const { T } = M;

const l = (fr, en) => { const t = etat.langue === 'fr' ? fr : en || fr; return t && t[0].toUpperCase() + t.slice(1); };
// Choix : un point entre et sort en fondu, plus lentement quand on remonte le temps (1 an vers 1950, 24 ans vers l'an 1)
export const fondu = (an, c) => (c?.net ? 1 : Math.max(1, (2026 - an) * .012));

/* ---------- Ce que chaque couche sait faire ---------- */
const allerWiki = (titre) => titre && Fiche.lien('Wikipédia', Fiche.wikipedia(titre), true);
const versDate = (texte, an, lat, lon) => Fiche.bouton(texte, () => { const x = globalThis.film.Explorer; x.allerA(an); if (lat != null) x.viser({ lat, lon, altitude: 4200 }); });
const enTete = (nom, dates, texte) => [el('h2', {}, nom), dates && el('p', {}, dates), texte && el('p', {}, texte)];
// Une date connue au siècle ou à la décennie près le dit
const datePlus = (a, precision) => (precision === 7 ? dit([`${siecle(a, 'fr')}`, siecle(a, 'en')]) : precision === 8 ? dit([`années ${Math.floor(a / 10) * 10}`, `${Math.floor(a / 10) * 10}s`]) : dateEcrite(a));
const ROMAINS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX', 'XXXI', 'XXXII'];
export const siecle = (a, langue = etat.langue) => { const n = Math.ceil(Math.abs(a) / 100); return langue === 'fr' ? `${ROMAINS[n] || n}${n === 1 ? 'er' : 'e'} siècle${a < 0 ? ' av. J.-C.' : ''}` : `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'} century${a < 0 ? ' BC' : ''}`; };

// Un fichier de fiches : { nom, en, n, de, a, pd, pa, lat, lon } et, par langue, { d (description), w (article), lieu }
function lotDeFiches(x, texte, forme) {
  const n = x.nom.length, deb = new Float32Array(n), fin = new Float32Array(n), poids = new Float32Array(n), max = 5.6; for (let i = 0; i < n; i++) { deb[i] = x.de[i]; fin[i] = x.a[i] ?? forme.sansFin(x.de[i]); poids[i] = borne(Math.log(x.n[i] / 20) / (max - 3), .05, 1); }
  const lot = { n, lat: x.lat, lon: x.lon, deb, fin, poids, nom: (i) => l(x.nom[i], x.en[i]), textes: null }; const lire = () => donnees(texte(etat.langue)).then((t) => { lot.textes = t; }).catch(() => {}); lot.lire = lire; lire();
  lot.info = (i) => { const t = lot.textes; return { nom: lot.nom(i), lat: x.lat[i], lon: x.lon[i], detail: t?.d?.[i] || '', article: t?.w?.[i] === 0 ? lot.nom(i) : t?.w?.[i], lieu: t?.lieux?.[t.lieu?.[i]] || '', de: x.de[i], a: x.a[i], pd: x.pd?.[i] || 9, pa: x.pa?.[i] || 9, n: x.n[i] }; };
  return lot;
}
const maj = (s) => s && s[0].toUpperCase() + s.slice(1);
const vie = (o) => (o.a == null ? dit([`Naissance : ${datePlus(o.de, o.pd)}`, `Born: ${datePlus(o.de, o.pd)}`]) : o.pd < 9 || o.pa < 9 ? `${datePlus(o.de, o.pd)} – ${datePlus(o.a, o.pa)}` : entreDeux(o.de, o.a));
export const COUCHES = [
  { id: 'etats', nom: ['États', 'States'], de: PREMIERE, a: 2026, c: ['#8a5a2b', '#e0b070'] },
  { id: 'gens', nom: ['Personnes', 'People'], de: -2700, a: 2026, c: ['#b3211b', '#ff7d6b'], tranches: [[-2700, 1500], [1500, 1800], [1800, 1900], [1900, 2026]], sansFin: () => 2100, mot: ['personne connue', 'personnes connues', 'known person', 'known people'],
    quand: (o) => dateCourte(o.de), fiche: (o) => [...enTete(o.nom, vie(o), maj(o.detail)), o.lieu && el('p', { class: 'petit' }, dit(['Lieu de naissance : ', 'Place of birth: ']) + o.lieu), el('div', { class: 'liens' }, versDate(dit(['Sa naissance', 'Birth']), o.de, o.lat, o.lon), o.a != null && versDate(dit(['Sa mort', 'Death']), o.a), allerWiki(o.article))] },
  { id: 'faits', nom: ['Événements', 'Events'], de: -3400, a: 2026, c: ['#1f4fa3', '#86c4ff'], tranches: [[-3400, 1500], [1500, 1850], [1850, 2026]], sansFin: (a) => a + 1, mot: ['événement', 'événements', 'event', 'events'],
    quand: (o) => dateCourte(o.de), fiche: (o) => [...enTete(o.nom, o.pd < 9 ? datePlus(o.de, o.pd) : entreDeux(o.de, o.a), maj(o.detail)), o.lieu && el('p', { class: 'petit' }, dit(['Lieu : ', 'Place: ']) + o.lieu), el('div', { class: 'liens' }, versDate(dit(['Aller à cette date', 'Go to that date']), o.de, o.lat, o.lon), allerWiki(o.article))] },
  { id: 'monuments', nom: ['Monuments', 'Landmarks'], de: -3400, a: 2026, c: ['#2f6b3a', '#8fe0a0'], tranches: [[-3400, 2026]], sansFin: () => 2100, mot: ['monument debout', 'monuments debout', 'landmark standing', 'landmarks standing'],
    quand: (o) => dateCourte(o.de), fiche: (o) => [...enTete(o.nom, dit(['Construit : ', 'Built: ']) + datePlus(o.de, o.pd) + (o.a != null ? dit([`, détruit : ${datePlus(o.a, o.pa)}`, `, destroyed: ${datePlus(o.a, o.pa)}`]) : ''), maj(o.detail)), el('div', { class: 'liens' }, versDate(dit(['Voir sa construction', 'See when it was built']), o.de, o.lat, o.lon), allerWiki(o.article))] },
  { id: 'villes', nom: ["Villes d'Europe", 'European cities'], de: 700, a: 2009, c: ['#5a2f8f', '#c7a4ff'], charger: lotVilles, net: true, mot: ['ville de plus de 10 000 habitants', 'villes de plus de 10 000 habitants', 'city over 10,000 people', 'cities over 10,000 people'] },
  { id: 'fossiles', nom: ['Fossiles', 'Fossils'], de: -252e6, a: -65e6, c: ['#8a2f12', '#ffd27a'], charger: lotFossiles, mot: ['fossile', 'fossiles', 'fossil', 'fossils'] },
  { id: 'traces', nom: ['Traces humaines datées', 'Dated human traces'], de: -55000, a: -3000, c: ['#c2521a', '#ffa24d'], charger: lotTraces, petit: true, mot: ['trace datée', 'traces datées', 'dated trace', 'dated traces'] },
];

const PAR = Object.fromEntries(COUCHES.map((c) => [c.id, c]));

/* ---------- Villes d'Europe : un point par ville et par date connue, plus gros quand elle grandit ---------- */
async function lotVilles() {
  const { ans, villes } = await donnees('villes_europe.json'), p = []; for (const v of villes) v[4].forEach((h, k) => { if (h >= 10) p.push([v, k, h]); }); p.sort((a, b) => b[2] - a[2]); const n = p.length, T32 = () => new Float32Array(n), deb = T32(), fin = T32(), poids = T32(), lat = [], lon = [];
  // Entre deux dates connues, le chiffre de la première reste affiché
  p.forEach(([v, k, h], i) => { lat.push(v[2]); lon.push(v[3]); deb[i] = ans[k]; fin[i] = (ans[k + 1] ?? 2010) - 1; poids[i] = borne(Math.log10(h / 10) / 2.6, .04, 1); });
  const nom = (i) => l(p[i][0][0], p[i][0][1]); return { n, lat, lon, deb, fin, poids, nom, info: (i) => { const [v, k, h] = p[i]; return { nom: nom(i), lat: v[2], lon: v[3], de: ans[k], a: fin[i], h, v, k, ans, detail: habitants(h) }; } };
}
const habitants = (h) => { const x = h * 1000; return x >= 1e6 ? dit([`${nombre(x / 1e6, 1)} million${x >= 2e6 ? 's' : ''} d'habitants`, `${nombre(x / 1e6, 1)} million people`]) : dit([`${nombre(x)} habitants`, `${nombre(x)} people`]); };
PAR.villes.quand = () => null; PAR.villes.fiche = (o) => { const vus = o.ans.map((a, i) => [a, o.v[4][i]]).filter((x) => x[1] > 0), haut = vus.reduce((a, b) => (b[1] > a[1] ? b : a)); return [el('h2', {}, o.nom), el('p', {}, dit([`Vers ${o.de} : ${habitants(o.h)}`, `Around ${o.de}: ${habitants(o.h)}`])), Fiche.courbe(vus, o.de, dit(['Habitants au fil du temps', 'People over time'])), el('p', { class: 'petit' }, dit([`Le plus haut : ${habitants(haut[1])}, vers ${haut[0]}.`, `Highest: ${habitants(haut[1])}, around ${haut[0]}.`]) + (o.v[5] >> o.k & 1 ? dit([" À cette date, le chiffre est calculé par l'auteur, faute de source.", ' At this date, the figure is worked out by the author, for lack of a source.']) : '')), el('div', { class: 'liens' }, versDate(dit(['En 1500', 'In 1500']), 1500), versDate(dit(['En 1900', 'In 1900']), 1900))]; };

/* ---------- Fossiles et carbone 14 ---------- */
async function lotFossiles() {
  const x = await donnees('fossiles.json'), n = x.p.length / 9, lat = [], lon = [], deb = new Float32Array(n), fin = new Float32Array(n), poids = new Float32Array(n), compte = {}; for (let i = 0; i < n; i++) { const p = x.p.slice(i * 9, i * 9 + 9); compte[p[0]] = (compte[p[0]] || 0) + 1; }
  const ordre = [...Array(n).keys()].sort((a, b) => compte[x.p[b * 9]] - compte[x.p[a * 9]] || a - b), p = ordre.map((i) => x.p.slice(i * 9, i * 9 + 9)); p.forEach((q, i) => { lat.push(q[3]); lon.push(q[4]); deb[i] = -q[1] * 1e6; fin[i] = -q[2] * 1e6; poids[i] = borne(Math.log(compte[q[0]]) / 5.2, .1, 1); });
  const REGIMES = { carnivore: ['Carnivore', 'Carnivore'], herbivore: ['Herbivore', 'Herbivore'], omnivore: ['Omnivore', 'Omnivore'], piscivore: ['Mangeur de poissons', 'Fish-eater'] }, noms = () => new Intl.DisplayNames([etat.langue], { type: 'region' });
  const info = (i) => { const q = p[i], ou = q[7] && x.pays[q[7]], r = REGIMES[x.regimes[q[0]]]; let pays = ''; try { pays = ou ? noms().of(ou === 'UK' ? 'GB' : ou) : ''; } catch { /* code inconnu */ } return { nom: x.genres[q[0]], lat: q[3], lon: q[4], de: -q[1] * 1e6, a: -q[2] * 1e6, detail: r ? dit(r) : '', pays, formation: x.formations[q[8]], ici: [q[5], q[6]], n: compte[q[0]] }; };
  return { n, lat, lon, deb, fin, poids, nom: (i) => x.genres[p[i][0]], info };
}
PAR.fossiles.quand = (o) => `${nombre(-o.de / 1e6)}`; PAR.fossiles.fiche = (o) => [...enTete(o.nom, entreDeux(o.de, o.a), o.detail), el('p', { class: 'petit' }, dit([`Trouvé aujourd'hui en : ${o.pays}${o.formation ? ` (formation ${o.formation})` : ''}. `, `Found today in: ${o.pays}${o.formation ? ` (${o.formation} Formation)` : ''}. `]) + dit(["Le point est à sa place d'alors : les continents ont bougé depuis.", 'The dot is where it was then: the continents have moved since.'])), el('p', { class: 'petit' }, dit([`${nombre(o.n)} lieux de fouille ont donné ce genre dans la base.`, `${nombre(o.n)} dig sites gave this genus in the database.`])), el('div', { class: 'liens' }, versDate(dit(['Où on le trouve aujourd\'hui', 'Where it is found today']), 2026, ...o.ici), allerWiki(o.nom))];
async function lotTraces() {
  const a = new Int16Array(await octets('traces')), n = a.length / 4, lat = new Float32Array(n), lon = new Float32Array(n), deb = new Float32Array(n), fin = new Float32Array(n), poids = new Float32Array(n).fill(.2); for (let i = 0; i < n; i++) { lat[i] = a[i] / 360; lon[i] = a[n + i] / 180; deb[i] = a[2 * n + i] * 2; fin[i] = a[3 * n + i] * 2; }
  return { n, lat, lon, deb, fin, poids, muet: true, nom: () => dit(['Trace humaine datée', 'Dated human trace']), info: (i) => ({ nom: dit(['Trace humaine datée', 'Dated human trace']), lat: lat[i], lon: lon[i], de: deb[i], a: fin[i], i }) };
}
PAR.traces.quand = (o) => dateCourte(o.de); PAR.traces.fiche = (o) => { const lieu = el('h2', {}, o.nom), mot = el('p', {}); const lot = PAR.traces.lots[0]; let tot = 0, vieux = 1e9, jeune = -1e9; for (let i = 0; i < lot.n; i++) if (Math.abs(lot.lat[i] - o.lat) < .02 && Math.abs(lot.lon[i] - o.lon) < .02) { tot++; vieux = Math.min(vieux, lot.deb[i]); jeune = Math.max(jeune, lot.fin[i]); }
  mot.textContent = tot > 1 ? dit([`${nombre(tot)} siècles datés à cet endroit, entre ${dateCourte(vieux)} et ${dateCourte(jeune)}.`, `${nombre(tot)} dated centuries at this place, between ${dateCourte(vieux)} and ${dateCourte(jeune)}.`]) : ''; donnees('traces_noms.json').then((x) => { const k = `${+o.lat.toFixed(2)},${+o.lon.toFixed(2)}`; if (x[k]) lieu.textContent = x[k]; }).catch(() => {});
  return [lieu, el('p', {}, dit(['Datée entre ', 'Dated between ']) + dateCourte(o.de) + dit([' et ', ' and ']) + dateCourte(o.a)), mot, el('p', { class: 'petit' }, dit(["C'est du bois, des graines ou des os brûlés ou enterrés par des humains, datés au carbone 14. Une zone vide ne veut pas dire que personne n'y vivait : on n'y a peut-être pas fouillé.", 'Wood, seeds or bones burnt or buried by people, dated with carbon-14. An empty area does not mean nobody lived there: it may not have been excavated.']))]; };

/* ---------- Sur la carte graphique ---------- */
const matiere = (c) => new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { an: { value: 0 }, fo: { value: 1 }, op: { value: 0 }, k: { value: 1 }, coul: { value: new T.Color() }, bord: { value: new T.Color() }, oeil: M.U.uOeil, petit: { value: c.petit ? 1 : 0 }, mini: { value: 0 }, haut: { value: 850 } },
  vertexShader: 'attribute float deb, fin, poids; uniform float an, fo, k, petit, haut, mini; uniform vec3 oeil; varying float a, r; void main(){ a = smoothstep(deb - fo, deb, an) * (1. - smoothstep(fin, fin + fo, an)); if (petit < .5) a *= smoothstep(mini - .06, mini, poids + .001); vec4 q = modelViewMatrix * vec4(position * 1.004, 1.); bool vu = a > .02 && dot(position, oeil) > 1.01; gl_Position = vu ? projectionMatrix * q : vec4(2., 2., 2., 1.); float z = clamp(1.7 / -q.z, .75, 2.2); r = petit > .5 ? 1.5 + 1.1 * z : (2.6 + 4.6 * poids) * (.70 + .30 * z); gl_PointSize = 2. * (r + 1.) * k * (.4 + .6 * a); }',
  fragmentShader: 'precision highp float; varying float a, r; uniform float op, petit; uniform vec3 coul, bord; void main(){ float d = length(gl_PointCoord - .5) * 2. * (r + 1.); float disque = 1. - smoothstep(r, r + 1., d); vec3 c = petit > .5 ? coul : mix(coul, bord, smoothstep(r - 2.4, r - 1.4, d)); gl_FragColor = vec4(c, disque * a * op * (petit > .5 ? .85 : 1.)); }' });
function poserLot(c, lot) {
  const p = new Float32Array(lot.n * 3); for (let i = 0; i < lot.n; i++) { const q = M.vecteur(lot.lat[i], lot.lon[i]); p[i * 3] = q.x; p[i * 3 + 1] = q.y; p[i * 3 + 2] = q.z; } lot.P = p;
  // Le poids descend dans le fichier : les plus connus sont dessinés en dernier, donc au-dessus
  const g = new T.BufferGeometry(), r = (a, k) => { const b = new Float32Array(a.length); for (let i = 0; i < lot.n; i++) for (let j = 0; j < k; j++) b[i * k + j] = a[(lot.n - 1 - i) * k + j]; return new T.BufferAttribute(b, k); }; g.setAttribute('position', r(p, 3)); g.setAttribute('deb', r(lot.deb, 1)); g.setAttribute('fin', r(lot.fin, 1)); g.setAttribute('poids', r(lot.poids, 1));
  c.mat ??= matiere(c); lot.mesh = new T.Points(g, c.mat); lot.mesh.frustumCulled = false; lot.mesh.renderOrder = c.petit ? 6 : 7; M.scene.add(lot.mesh); lot.couche = c; c.lots.push(lot); changes = true;
}
for (const c of COUCHES) { c.lots = []; c.voulu = new Map(); c.op = 0; }

/* ---------- Charger ce que la date demande ---------- */
const allumees = new Set(memoire.couches || ['etats', 'gens', 'faits', 'fossiles', 'traces']); let changes = true, anVu = null;
export const active = (id) => allumees.has(id);
const dispo = (c, an) => c.de <= an && an <= c.a;
function charger(c, an) {
  const veut = c.tranches ? c.tranches.map((t, k) => [t, k]).filter(([t]) => an >= t[0] - 90 && an <= t[1] + 110).map(([, k]) => k) : [0];
  for (const k of veut) if (!c.voulu.has(k)) c.voulu.set(k, (c.charger ? c.charger() : donnees(`${c.id}_${k + 1}.json`).then((x) => lotDeFiches(x, (la) => `${c.id}_${k + 1}_${la}.json`, c))).then((lot) => poserLot(c, lot)).catch((e) => { console.warn(c.id, e.message); setTimeout(() => c.voulu.delete(k), 5000); }));
}
export function preparer() { puces(true); }
export function cacher() { for (const c of COUCHES) { c.op = 0; for (const x of c.lots) x.mesh.visible = false; } }
export function avancer(an, dt, e) {
  anVu = an; const sombre = M.DECOR[e.vers && e.masque > .5 ? e.vers : e.mat].clair ? 1 : 0; for (const c of COUCHES) { if (c.id === 'etats') continue; const oui = active(c.id) && dispo(c, an); if (oui) charger(c, an); c.op = borne(c.op + (oui ? dt : -dt) * 3.5, 0, 1); if (!c.mat) continue; const u = c.mat.uniforms; u.an.value = an; u.fo.value = fondu(an, c); u.op.value = c.op; u.mini.value = seuil(c); u.k.value = M.U.uDpr.value; u.coul.value.set(c.c[sombre]); u.bord.value.set(sombre ? '#0b0806' : '#fffaee'); for (const x of c.lots) x.mesh.visible = c.op > 0; } puces();
}

/* ---------- Choisir, compter, nommer ---------- */
// Choix : de loin on ne montre que les plus connus ; tout apparaît quand on s'approche
const seuil = (c) => (c.petit || c.id === 'fossiles' ? 0 : Math.max(borne((M.U.uAlt.value - 2200) / 9500, 0, 1) * ({ gens: .52, faits: .16, monuments: .34, villes: .2 }[c.id] || 0), foule(c)));
// Choix : au plus 140 points par couche vus de loin (80 sur téléphone), et de plus en plus en s'approchant
const PLACES = { gens: 140, faits: 60, monuments: 90, villes: 160 };
function foule(c) {
  const places = PLACES[c.id] * (M.W < 900 ? .6 : 1) * Math.min(400, (11700 / Math.max(300, M.U.uAlt.value)) ** 2.2), cle = `${anVu}|${c.lots.length}`;
  if (c.cleFoule !== cle && (!c.barres || performance.now() - c.quandFoule > 120)) { c.cleFoule = cle; c.quandFoule = performance.now(); const fo = fondu(anVu, c), b = (c.barres ??= new Uint16Array(201)); b.fill(0); for (const lot of c.lots) for (let i = 0; i < lot.n; i++) if (alpha(lot, i, anVu, fo) >= .5) b[Math.floor(lot.poids[i] * 200)]++; }
  let n = 0; for (let k = 200; k >= 0; k--) { n += c.barres[k]; if (n > places) return Math.min(.99, (k + 1) / 200); } return 0;
}
const alpha = (lot, i, an, fo) => (an < lot.deb[i] ? 1 - (lot.deb[i] - an) / fo : an > lot.fin[i] ? 1 - (an - lot.fin[i]) / fo : 1);
const allumesIci = () => COUCHES.filter((c) => c.lots.length && active(c.id) && dispo(c, anVu));
export function noms(e, encre) {
  if (anVu == null) return []; const an = anVu, o = M.camera.position, sortie = [], petit = M.W < 900, max = petit ? 26 : 60;
  for (const c of allumesIci()) { if (c.petit) continue; const fo = fondu(an, c), cand = [], mini = seuil(c); for (const lot of c.lots) { let n = 0; for (let i = 0; i < lot.n && n < max; i++) { if (lot.poids[i] < mini) break; if (alpha(lot, i, an, fo) < .5) continue; const x = lot.P[i * 3], y = lot.P[i * 3 + 1], z = lot.P[i * 3 + 2]; if (x * o.x + y * o.y + z * o.z < 1.06) continue; const [X, Y] = M.ecran(v.set(x, y, z)); if (X < 6 || X > M.W - 6 || Y < 60 || Y > M.H) continue; n++; cand.push([lot.poids[i], lot, i, X, Y]); } }
    const ecrits = new Set(); cand.sort((a, b) => b[0] - a[0]); for (const [p, lot, i, X, Y] of cand.slice(0, max)) { const t = lot.nom(i); if (ecrits.has(t)) continue; ecrits.add(t); const ch = choisi?.lot === lot && choisi.i === i; sortie.push({ cle: c.id + t + i, x: X, y: Y, f: ch ? 17 : 12.5 + 2.5 * p, lignes: [t], w: largeur(t, 'Texte'), police: 'Texte', point: true, poids: p + (c.id === 'faits' ? .12 : 0), choisi: ch }); } }
  return sortie.sort((a, b) => (b.choisi ? 9 : b.poids) - (a.choisi ? 9 : a.poids)).slice(0, petit ? 40 : 90);
}
const v = new T.Vector3();
let choisi = null; export const choisir = (q) => { choisi = q; };
const objet = (lot, i) => { const o = lot.info(i); return { ...o, lot, i, couche: lot.couche, quand: lot.couche.quand(o), fiche: () => lot.couche.fiche(o) }; };
// Les points sous le doigt : un seul ouvre sa fiche, plusieurs ouvrent une liste
export function sous(x, y) {
  if (anVu == null) return null; const an = anVu, o = M.camera.position, pres = []; for (const c of allumesIci()) for (const lot of c.lots) for (let i = 0, fo = fondu(an, c); i < lot.n; i++) { if (lot.poids[i] < seuil(c)) break; if (alpha(lot, i, an, fo) < .4) continue; const a = lot.P[i * 3], b = lot.P[i * 3 + 1], d = lot.P[i * 3 + 2]; if (a * o.x + b * o.y + d * o.z < 1.02) continue; const [X, Y] = M.ecran(v.set(a, b, d)), q = Math.hypot(X - x, Y - y); if (q < (c.petit ? 12 : 22)) pres.push([q - (c.petit ? 0 : 6), lot, i]); }
  if (!pres.length) return null; pres.sort((a, b) => a[0] - b[0]); const [q0, lot0, i0] = pres[0], meme = pres.filter(([, lot, i]) => lot.couche === lot0.couche && Math.abs(lot.lat[i] - lot0.lat[i0]) < .15 && Math.abs(lot.lon[i] - lot0.lon[i0]) < .2).sort((a, b) => b[1].poids[b[2]] - a[1].poids[a[2]]);
  if (meme.length < 2 || lot0.couche.petit) return objet(lot0, i0); const l0 = meme.slice(0, 40).map(([, lot, i]) => objet(lot, i)), c = lot0.couche, lieu = l0.find((o2) => o2.lieu)?.lieu || l0.find((o2) => o2.pays)?.pays || '';
  return { ...l0[0], fiche: () => [el('h2', {}, lieu || dit(c.nom)), el('p', {}, `${nombre(meme.length)} ${dit(meme.length > 1 ? [c.mot[1], c.mot[3]] : [c.mot[0], c.mot[2]])}`), Fiche.liste(l0.map((o2) => [o2.quand, o2.nom, o2.detail, () => { choisir(o2); Fiche.montrer(o2.fiche(), () => choisir(null)); choisir(o2); }]))] };
}
const compter = (c, an) => { const fo = fondu(an, c); let n = 0; for (const lot of c.lots) for (let i = 0; i < lot.n; i++) if (alpha(lot, i, an, fo) >= .5) n++; return n; };
export const comptes = (an) => allumesIci().map((c) => { const n = compter(c, an); return n ? `${nombre(n)} ${dit(n > 1 ? [c.mot[1], c.mot[3]] : [c.mot[0], c.mot[2]])}` : ''; }).filter(Boolean);
export const onglets = (an) => COUCHES.filter((c) => dispo(c, an) && !c.petit && (c.id === 'etats' ? E && an >= PREMIERE : active(c.id) && c.lots.length)).map((c) => ({ id: c.id, nom: dit(c.nom), lignes: (max) => { const fo = fondu(an, c), t = []; for (const lot of c.lots) { let n = 0; for (let i = 0; i < lot.n && n < max; i++) if (alpha(lot, i, an, fo) >= .5) { n++; t.push([lot.poids[i], lot, i]); } } const deja = new Set(); return t.sort((a, b) => b[0] - a[0]).filter(([, lot, i]) => { const k = lot.nom(i); if (deja.has(k)) return false; deja.add(k); return true; }).slice(0, max).map(([, lot, i]) => objet(lot, i)); } }));

/* ---------- Les boutons des couches ---------- */
let ecrites = '';
function puces(force) {
  if (anVu == null) return; const ici = COUCHES.filter((c) => dispo(c, anVu)), cle = ici.map((c) => c.id).join() + etat.langue + [...allumees].join(); if (cle === ecrites && !force) return; ecrites = cle; const boite = $('#couches'), x = boite.scrollLeft;
  boite.replaceChildren(...ici.map((c) => { const b = el('button', { type: 'button', 'aria-pressed': String(active(c.id)), onclick: () => { allumees[active(c.id) ? 'delete' : 'add'](c.id); retenir({ couches: [...allumees] }); puces(true); } }, el('i', {}), dit(c.nom)); b.firstChild.style.setProperty('--c', c.c[document.body.classList.contains('sombre') ? 1 : 0]); return b; })); boite.scrollLeft = x;
}
export function langue() { ecrites = ''; for (const c of COUCHES) for (const x of c.lots) x.lire?.(); }
export const aChange = () => { const c = changes; changes = false; return c; };

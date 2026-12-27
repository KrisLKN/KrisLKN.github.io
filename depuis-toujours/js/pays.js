// Un pays depuis toujours : on fait défiler les couches, de aujourd'hui à la naissance de la Terre, et le bloc 3D se creuse.
import * as M from './moteur.js';
import * as Monde from './monde.js';
import * as Noms from './noms.js';
import * as Fiche from './fiche.js';
import { fabriquer, N } from './bloc.js';
import * as Recit from './recit.js';
import { glisse, tenue } from './gestes.js';
import { $, RAYON, borne, lerp, doux, etat, dit, nombre, dateEcrite, dateCourte, entreDeux, el, donnees, adresseDonnee } from './outils.js';
const { T } = M, EP = Monde.EPOQUES, rangEp = (i) => N - 1 - i; // carte 0 = aujourd'hui

const boite = $('#pays'), ici = el('div', { id: 'pays-ici' }, el('p', { id: 'pays-nom' }), el('p', { id: 'pays-date' }), el('p', { id: 'pays-note' })), defile = el('div', { id: 'pays-couches', tabindex: '0' }), choix = el('div', { id: 'pays-choix' }); boite.append(ici, defile, choix);
let P = null, fiche = null, bloc = null, code = null, montee = 0, tourne = 0, op = 0, position = 0, an = 2026; const oeil = { lat: 20, lon: 10, altitude: 15000, inclinaison: 0, azimut: 0 }, main = { azimut: 0, inclinaison: 0, zoom: 1 };
export const nomPays = (c) => { if (c === 'XK') return 'Kosovo'; try { return new Intl.DisplayNames([etat.langue], { type: 'region' }).of(c); } catch { return c; } };
export const chargerPays = () => donnees('pays.json').then((x) => (P ??= x));

/* ---------- Choisir ---------- */
const sansAccent = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function ecrireChoix() {
  const champ = el('input', { type: 'search', id: 'filtre-pays', placeholder: dit(['Cherche un pays', 'Find a country']), 'aria-label': dit(['Cherche un pays', 'Find a country']), autocomplete: 'off' }), liste = el('div', { class: 'grille-pays' }), noms = P.codes.map((c) => [c, nomPays(c)]).sort((a, b) => a[1].localeCompare(b[1], etat.langue)), moi = (navigator.languages || [navigator.language || '']).map((x) => x.split('-')[1]).find((x) => P.codes.includes(x));
  const remplir = () => { const q = sansAccent(champ.value.trim()), l = noms.filter(([, n]) => !q || sansAccent(n).split(/[\s'’-]+/).some((m) => m.startsWith(q)) || sansAccent(n).startsWith(q)); if (!q && moi) l.unshift(noms.find(([c]) => c === moi)); liste.replaceChildren(...l.map(([c, n], i) => el('button', { type: 'button', class: !q && moi && i === 0 ? 'moi' : '', onclick: () => globalThis.film.ouvrir(`#/pays/${c}`) }, n)), l.length ? '' : el('p', {}, dit(['Aucun pays de ce nom.', 'No country by that name.']))); };
  champ.oninput = remplir; champ.onkeydown = (e) => { if (e.key === 'Enter') liste.querySelector('button')?.click(); }; remplir(); choix.replaceChildren(el('h2', {}, dit(['Quel pays ?', 'Which country?'])), champ, liste);
}
const lues = {}; async function paysEn(lat, lon) { lues.c ??= (async () => { const im = new Image(); im.src = adresseDonnee('pays.webp'); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x; })(); const c = await lues.c, X = Math.floor((lon + 180) / 360 * 2048), Y = Math.floor((90 - lat) / 180 * 1024); for (const r of [0, 1, 2, 3]) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const v = c.getImageData((X + i + 2048) % 2048, borne(Y + j, 0, 1023), 1, 1).data[0]; if (v) return P.codes[v - 1]; } return null; }

/* ---------- Le voyage sur les plaques ---------- */
const melange = (a, b, u) => { let s = 0; for (let i = 0; i < 4; i++) s += a[i] * b[i]; const k = s < 0 ? -1 : 1, q = a.map((x, i) => x * (1 - u) + b[i] * k * u), n = Math.hypot(...q); return q.map((x) => x / n); };
export function ouEtait(f, annee) { // place du pays il y a un certain temps ; rien si son sol n'existait pas
  const ma = Math.max(0, -annee / 1e6), A = P.ages; if (ma >= A.at(-1)) return { quat: f.voyage.at(-1), lat: f.latitudes.at(-1), mer: null }; let k = A.findIndex((x) => x > ma); if (k < 0) k = A.length - 1; const u = (ma - A[k - 1]) / (A[k] - A[k - 1]), a = f.voyage[k - 1], b = f.voyage[k]; if (!a) return { quat: null }; if (!b) return { quat: a, lat: f.latitudes[k - 1], mer: f.mer[k - 1], naissance: A[k - 1] };
  return { quat: melange(a, b, u), lat: Math.round(lerp(f.latitudes[k - 1], f.latitudes[k], u)), mer: f.mer[k - 1] == null || f.mer[k] == null ? null : Math.round(lerp(f.mer[k - 1], f.mer[k], u)) };
}
const latitude = (l) => (l === 0 ? dit(["sur l'équateur", 'on the equator']) : dit([`à ${Math.abs(l)}° ${l > 0 ? 'nord' : 'sud'}`, `at ${Math.abs(l)}° ${l > 0 ? 'north' : 'south'}`]));

/* ---------- Les cartes ---------- */
const pc = (x) => dit([`${x} %`, `${x}%`]);
const etats = (f, a, b) => { const m = new Map(); for (let i = 0; i < f.etats.length; i += 4) { const [e, d, g, p] = f.etats.slice(i, i + 4); if (g < a || d > b) continue; const x = m.get(e) || { e, de: d, a: g, p: 0, poids: 0 }; x.de = Math.min(x.de, d); x.a = Math.max(x.a, g); x.p = Math.max(x.p, p); x.poids += (Math.min(g, b) - Math.max(d, a) + 1) * p; m.set(e, x); } return [...m.values()]; };
function plusieurs(titre, lignes, vus = 5) { if (!lignes.length) return null; const boite2 = el('div', {}), dessin = (tout) => { boite2.replaceChildren(el('h3', {}, titre), Fiche.liste(lignes.slice(0, tout ? 99 : vus)), !tout && lignes.length > vus ? el('button', { type: 'button', class: 'encore', onclick: () => { dessin(true); mesurer(); } }, dit([`Voir les ${nombre(lignes.length)}`, `See all ${nombre(lignes.length)}`])) : ''); }; dessin(false); return boite2; }
const petite = (points, titre, texte) => el('div', { class: 'mini' }, el('h3', {}, titre), Fiche.courbe(points, null, titre), el('p', { class: 'petit' }, texte));
const grand = (v) => (v >= 1e9 ? dit([`${nombre(v / 1e9, 2)} milliard${v >= 2e9 ? 's' : ''}`, `${nombre(v / 1e9, 2)} billion`]) : v >= 1e6 ? dit([`${nombre(v / 1e6, v < 1e7 ? 1 : 0)} million${v >= 2e6 ? 's' : ''}`, `${nombre(v / 1e6, v < 1e7 ? 1 : 0)} million`]) : nombre(+v.toPrecision(3)));
const serie = (f, k) => { const s = f[k]; return s ? s.slice(1).map((v, i) => [s[0] + i, v]).filter((x) => x[1] != null) : []; };
const enAn = (a) => dit([a < 1000 && a > 0 ? `en l'an ${a}` : `en ${a}`, `in ${a < 1000 ? 'AD ' : ''}${a}`]);
function carte(i, f) {
  const k = rangEp(i), ep = EP[k], [a, b] = ep.periode, l = etat.langue === 'fr' ? 0 : 1, d = M.DECOR[ep.matiere], corps = [], aller = (x, plus) => () => globalThis.film.Explorer.depuisPays(x, plus);
  if (i === 0) {
    const s = Math.round(Recit.duree(f) / 10) * 10, mn = `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ''}`; corps.push(el('button', { type: 'button', class: 'porte grande film-pays', onclick: () => globalThis.film.ouvrir(`#/pays/${f.code}/film`) }, el('b', {}, dit(['Regarder son histoire', 'Watch its history'])), el('small', {}, dit([`De sa première trace à aujourd'hui, en ${mn}`, `From its first trace to today, in ${mn}`]))));
    if (f.naissance) corps.push(el('h3', {}, dit(['Naissance du pays', 'The country is born'])), el('p', { class: 'gros' }, f.naissance[1 + l]));
  }
  if (f.chefs) corps.push(plusieurs(dit(['À sa tête', 'In charge']), f.chefs.filter((c) => (c[4] ?? 2026) >= a && c[3] < b && (i === 0 || c[3] >= a || (c[4] ?? 2026) > a)).sort((x, y) => (i === 0 ? y[3] - x[3] : x[3] - y[3])).map((c) => [dateCourte(c[3]), l ? c[1] || c[0] : c[0], `${maj(f.postes[c[2]][l])}, ${c[4] == null ? dit(['en poste', 'in office']) : c[4] === c[3] ? dit(['la même année', 'the same year']) : dit([`jusqu'en ${dateCourte(c[4])}`, `until ${dateCourte(c[4])}`])}`, aller(borne(c[3], -3400, 2026), { lat: f.centre[0], lon: f.centre[1], altitude: 5000 })]), 5));
  if (i === 0) { for (const [cle, titre, dire] of [['pop', ['Population', 'Population'], (v) => dit([`${grand(v)}${v >= 1e6 ? " d'habitants" : ' habitants'}`, `${grand(v)} people`])], ['vie', ['Espérance de vie', 'Life expectancy'], (v) => dit([`${nombre(v, 1)} ans`, `${nombre(v, 1)} years`])], ['pib', ['PIB par habitant', 'GDP per person'], (v) => dit([`${nombre(+v.toPrecision(3))} dollars internationaux de 2021`, `${nombre(+v.toPrecision(3))} international dollars (2021)`])], ['mortalite', ['Enfants morts avant 5 ans, sur 1 000', 'Children who die before age 5, per 1,000'], (v) => nombre(v, 1)]]) { const s = serie(f, cle); if (s.length > 20) corps.push(petite(s, dit(titre), `${s[0][0]} : ${dire(s[0][1])}. ${s.at(-1)[0]} : ${dire(s.at(-1)[1])}.`.replace(/ :/g, etat.langue === 'fr' ? ' :' : ':'))); } }
  // Qui gouvernait : lu sur les cartes, avec la part du territoire d'aujourd'hui
  if (b > -3400 && Monde.E) { const s = etats(f, a, Math.min(b, 2024)), garde = [...s].sort((x, y) => y.poids - x.poids).slice(0, 12).sort((x, y) => x.de - y.de); corps.push(plusieurs(dit(["États sur ce territoire", 'States on this land']), garde.map((x) => [null, Monde.E.noms[x.e][l], `${entreDeux(x.de, x.a >= 2024 ? 2026 : x.a)} · ${dit(["jusqu'à ", 'up to '])}${pc(x.p)}`, aller(borne(Math.round((Math.max(x.de, a) + Math.min(x.a, b)) / 2), -3400, 2026), { etat: x.e })]), 6) || (a >= -3300 ? el('p', {}, dit(["Aucun État n'est dessiné ici dans la source à cette époque. Cela ne veut pas dire que personne n'y vivait.", 'No state is drawn here in the source for this period. That does not mean nobody lived here.'])) : null)); }
  if (f.ancienne && a < 1800) { const p = []; for (let j = 0; j < f.ancienne.length; j += 2) if (f.ancienne[j] >= Math.max(1, a) && f.ancienne[j] <= b) p.push(`${grand(f.ancienne[j + 1])} ${enAn(f.ancienne[j])}`); if (p.length) corps.push(el('p', {}, dit(['Population estimée : ', 'Estimated population: ']) + p.join(', ') + '.')); }
  const dansEp = (x) => x[2] >= a && x[2] < b; for (const [cle, titre, vus] of [['gens', ['Nés ici', 'Born here'], 5], ['faits', ["Ce qui s'est passé ici", 'What happened here'], 5], ['monuments', ['Construits ici, à cette époque', 'Built here, in this period'], 4]]) if (f[cle]) corps.push(plusieurs(dit(titre), f[cle].filter(dansEp).slice(0, 24).sort((x, y) => x[2] - y[2]).map((x) => [dateCourte(x[2]), maj(l ? x[1] || x[0] : x[0]), (l ? x[7] : x[6]) ? maj(l ? x[7] : x[6]) : '', aller(x[2], x[4] == null ? { lat: f.centre[0], lon: f.centre[1], altitude: 5000 } : { lat: x[4], lon: x[5], nom: maj(l ? x[1] || x[0] : x[0]) })]), vus));
  if (f.traces && b <= 1500 && a >= -7e6) { const B = [-55000, -40000, -30000, -20000, -15000, -10000, -8000, -6000, -5000, -4000, -3300, -2000, -1000, 1, 500, 1000, 1500, 1950], n = f.traces.par.reduce((s, v, j) => s + (B[j] >= a - 48000 * (a < -1e6 ? 0 : 0) && B[j] >= Math.max(a, -55000) && B[j + 1] <= Math.max(b, -10000) ? v : 0), 0); if (ep.id === '04') corps.push(el('p', {}, dit([`La plus ancienne trace humaine d'ici datée au carbone 14 : ${dateEcrite(Math.round((f.traces.vieille[0] + f.traces.vieille[1]) / 2))}${f.traces.vieille[2] ? ` (${f.traces.vieille[2]})` : ''}. Au-delà de 50 000 ans, cette méthode ne marche plus.`, `The oldest human trace here dated with carbon-14: ${dateEcrite(Math.round((f.traces.vieille[0] + f.traces.vieille[1]) / 2))}${f.traces.vieille[2] ? ` (${f.traces.vieille[2]})` : ''}. Beyond 50,000 years this method no longer works.`]))); if (n) corps.push(el('p', {}, dit([`${nombre(n)} lieux et siècles datés ici pour cette époque.`, `${nombre(n)} places and centuries dated here for this period.`]))); }
  if (ep.id === '03' && f.fossiles) corps.push(el('p', {}, dit([`${nombre(f.fossiles_genres)} genre${f.fossiles_genres > 1 ? 's' : ''} fossile${f.fossiles_genres > 1 ? 's' : ''} trouvé${f.fossiles_genres > 1 ? 's' : ''} dans ce sol : dinosaures, reptiles marins, reptiles volants, oiseaux.`, `${nombre(f.fossiles_genres)} fossil ${f.fossiles_genres > 1 ? 'genera' : 'genus'} found in this ground: dinosaurs, marine reptiles, flying reptiles, birds.`])), plusieurs(dit(['Les plus trouvés', 'Most often found']), f.fossiles.map((x) => [null, x[0], `${entreDeux(-x[2] * 1e6, -x[3] * 1e6)} · ${dit([`${x[1]} lieu${x[1] > 1 ? 'x' : ''} de fouille`, `${x[1]} dig site${x[1] > 1 ? 's' : ''}`])}`, aller(-(x[2] + x[3]) / 2 * 1e6, {})]), 6)); else if (ep.id === '03') corps.push(el('p', {}, dit(["Aucun fossile de dinosaure d'ici dans la base que j'utilise.", 'No dinosaur fossil from here in the database I use.'])));
  if (b <= -7e6) corps.push(el('p', {}, solAncien(f, a, b)));
  const art = el('article', { class: 'couche' + (d.clair ? ' clair' : '') }, el('h2', { style: { fontFamily: `${ep.matiere}, Texte, serif` } }, ep.titre[etat.langue]), el('p', { class: 'dates' }, entreDeux(a, b)), corps.flat()); art.style.setProperty('--fond', d.fond[0]); art.style.setProperty('--fond2', d.fond[1]); return art;
}
function solAncien(f, a, b) {
  const l = P.ages.map((x, i) => [x, f.latitudes[i], f.mer[i]]).filter(([x, y]) => -x * 1e6 >= a && -x * 1e6 <= b && y != null), fin = P.ages.findIndex((_, i) => f.voyage[i] == null); if (!l.length) return a < -4e9 ? dit(["Aucune carte ne dit où était ce sol avant 540 millions d'années. La forme des terres est inventée.", 'No map says where this ground was before 540 million years ago. The shape of the land is invented.']) : dit([`Ce sol n'existait pas encore : dans le modèle, il a moins de ${P.ages[fin]} millions d'années.`, `This ground did not exist yet: in the model, it is less than ${P.ages[fin]} million years old.`]);
  const vieux = l.at(-1), jeune = l[0], mer = l.filter((x) => x[2] != null).sort((x, y) => y[2] - x[2])[0]; let t = dit([`Ce sol était ${latitude(vieux[1])} il y a ${vieux[0]} millions d'années, et ${latitude(jeune[1])} il y a ${jeune[0]} millions d'années.`, `This ground was ${latitude(vieux[1])} ${vieux[0]} million years ago, and ${latitude(jeune[1])} ${jeune[0]} million years ago.`]); if (mer && mer[2] >= 20) t += ' ' + dit([`Il y a ${mer[0]} millions d'années, ${pc(mer[2])} était sous la mer.`, `${mer[0]} million years ago, ${pc(mer[2])} of it was under the sea.`]); return t;
}
let hauts = [];
function mesurer() { hauts = [...defile.children].map((c) => [c.offsetTop, c.offsetHeight]); }
function ecrire() { defile.replaceChildren(...EP.map((_, i) => carte(i, fiche)), el('div', { class: 'fin' }, el('div', { class: 'liens' }, Fiche.bouton(dit(['Un autre pays', 'Another country']), () => globalThis.film.ouvrir('#/pays'), true), Fiche.bouton(dit(["Remonter à aujourd'hui", 'Back to today']), () => defile.scrollTo({ top: 0, behavior: 'smooth' }))))); mesurer(); }
new ResizeObserver(mesurer).observe(defile);

/* ---------- Entrer ---------- */
export async function entrer({ quoi, suite }) {
  await Promise.all([chargerPays(), Monde.chargerEtats()]); Recit.arreter(true); const c = quoi?.toUpperCase(); if (!c || !P.codes.includes(c)) { code = null; retirer(); choix.hidden = false; defile.hidden = ici.hidden = true; an = 2026; ecrireChoix(); return; }
  choix.hidden = true; defile.hidden = ici.hidden = false; for (const ep of EP) document.fonts.load(`24px ${ep.matiere}`).catch(() => {}); if (code !== c) { retirer(); code = c; const lue = await donnees(`pays/${c}.json`); if (code !== c) return; fiche = lue; bloc = fabriquer(fiche); montee = 0; op = 0; main.azimut = 0; main.inclinaison = 0; main.zoom = 1; } $('#pays-nom').textContent = nomPays(c); ecrire(); defile.scrollTop = 0; position = 0; an = 2026; if (suite === 'film') Recit.commencer(fiche, nomPays(c), oeil, () => { if (location.hash.endsWith('/film')) globalThis.film.ouvrir(`#/pays/${c}`); });
}
function retirer() { bloc?.retirer(); bloc = null; }
export function sortir() { Recit.arreter(true); retirer(); code = null; Noms.effacer(); }

/* ---------- À chaque image ---------- */
const prendreOeil = {}; export const prendre = () => { if (Recit.actif()) return Recit.prendre(); if (!code) return oeil; tourne = -6; return (prendreOeil.o = proxy); };
// Quand le bloc est là, le doigt tourne autour de lui au lieu de déplacer la Terre
const proxy = { get altitude() { return 9000; }, set altitude(v) { main.zoom = borne(main.zoom * v / 9000, .45, 2.4); }, azimut: 0, get inclinaison() { return 58 + main.inclinaison; }, set inclinaison(v) { main.inclinaison = borne(v - 58, -50, 20); }, get lon() { return 0; }, set lon(v) { main.azimut += v * 1.6; }, get lat() { return 0; }, set lat(v) { main.inclinaison = borne(main.inclinaison + v * 1.1, -50, 20); } };
const large = () => M.W > 900; let avantX = null;
export function avancer(dt) {
  if (!P) return null; const X = globalThis.film.Explorer; if (!code || !bloc) { if (!glisse(oeil, dt) && !tenue()) oeil.lon += dt * 2.4; const p = !large(); X.viseCadre(p ? 0 : -.17, p ? .27 : 0, dt); oeil.altitude = lerp(oeil.altitude, p ? 19000 : 12500, Math.min(1, dt * 3)); oeil.inclinaison = lerp(oeil.inclinaison, 0, Math.min(1, dt * 3)); return Monde.terreDe(an, oeil, dt); }
  if (Recit.actif()) return Recit.avancer(dt, bloc, (x) => ouEtait(fiche, x));
  // Où en est-on dans la liste : la carte sous le premier tiers de la fenêtre
  const y = defile.scrollTop + defile.clientHeight * .34; let i = hauts.findIndex(([t, h]) => y < t + h); if (i < 0 || i > N - 1) i = N - 1; const [t0, h0] = hauts[i] || [0, 1], u = borne((y - t0) / h0, 0, 1), u0 = i === 0 ? borne((y - defile.clientHeight * .34) / Math.max(1, h0 - defile.clientHeight * .34), 0, 1) : u; const ep = EP[rangEp(i)], [a, b] = ep.periode;
  const but = i + (i < N - 1 ? borne((u - .70) / .30, 0, 1) : 0), veut = b <= -1e6 ? -Math.exp(lerp(Math.log(-b), Math.log(-a), u0)) : lerp(b, a, u0); position += (but - position) * Math.min(1, dt * 9); an = i === 0 && u0 < .02 ? 2026 : veut; montee = Math.min(1, montee + dt / 1.6); op = Math.min(1, op + dt * 2);
  const lieu = ouEtait(fiche, an), absent = !lieu.quat; if (tenue()) tourne = -4; else tourne += dt; if (tourne > 0) main.azimut += dt * 5; glisse(proxy, dt);
  bloc.regler({ position, montee: doux(0, 1, montee), quat: lieu.quat, op: absent ? 0 : op, mat: 'nuit' }); const C = bloc.centreDe(), R = fiche.rayon * Math.PI / 180, inc = 58 + main.inclinaison, D = Math.max(R * (large() ? 4.4 : 5), .02) * main.zoom + bloc.hauteur * .5, az = main.azimut;
  const L = M.versLieu(C), incR = inc * Math.PI / 180, r2 = Math.sqrt(1 + D * D + 2 * D * Math.cos(incR)); const vise = { lat: L.lat, lon: L.lon, altitude: (r2 - 1) * RAYON, inclinaison: inc, azimut: az }; X.viseCadre(large() ? -.17 : 0, large() ? -.03 : .205, dt);
  if (avantX == null) avantX = { ...oeil }; Object.assign(oeil, vise); const e = Monde.terreDe(an, vise, dt, {}); bloc.regler({ position, montee: doux(0, 1, montee), quat: lieu.quat, op: absent ? 0 : op, mat: e.mat, vers: e.vers, masque: e.masque }); dater(lieu, i); return e;
}
let ecrit = ''; const champD = () => $('#pays-date');
function dater(lieu, i) {
  const x = Math.abs(an) > 1e6 ? an : Math.round(an) || 1, t = dateEcrite(x).replace(/^vers |^around /, ''); let n = ''; if (!lieu.quat) n = dit(["Ce sol n'existait pas encore.", 'This ground did not exist yet.']); else if (an < -1e6 && an >= -545e6) n = maj(latitude(lieu.lat)) + (lieu.mer != null ? dit([`, ${pc(lieu.mer)} sous la mer`, `, ${pc(lieu.mer)} under the sea`]) : ''); else if (an > -3400 && Monde.E) { const s = etats(fiche, x, x).sort((p, q) => q.p - p.p)[0]; n = s ? Monde.E.noms[s.e][etat.langue === 'fr' ? 0 : 1] : ''; }
  const cle = t + n; if (cle === ecrit) return; ecrit = cle; champD().textContent = t; $('#pays-note').textContent = n;
}
const maj = (s) => s[0].toUpperCase() + s.slice(1);
export function apres(e, dt) { if (Recit.actif()) Recit.apres(e, dt); }
export async function toucher(x, y) { if (Recit.actif()) return Recit.toucher(); if (code) return; const p = M.sousLeDoigt(x, y); if (!p) return; const c = await paysEn(p.lat, p.lon); if (c) globalThis.film.ouvrir(`#/pays/${c}`); }
export const langue = () => { ecrit = ''; if (etat.mode !== 'pays') return; if (code && fiche) { $('#pays-nom').textContent = nomPays(code); Recit.langue(nomPays(code)); const s = defile.scrollTop; ecrire(); defile.scrollTop = s; } else if (P) ecrireChoix(); };
export function touche(e) { if (Recit.actif()) return Recit.touche(e); const p = { ArrowDown: 120, ArrowUp: -120, PageDown: defile.clientHeight * .8, PageUp: -defile.clientHeight * .8 }[e.key]; if (p && code) { e.preventDefault(); defile.scrollBy({ top: p, behavior: 'smooth' }); } }

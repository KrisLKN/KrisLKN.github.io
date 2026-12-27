// La Terre à n'importe quelle date : relief, glaces, matière, frontières. Hors du film, tous les écrans passent par ici.
import * as M from './moteur.js';
import { F } from './film.js';
import { borne, lerp, doux, donnees, adresseDonnee } from './outils.js';

/* ---------- Les époques : les 13 chapitres du film, et l'intervalle entre les dinosaures et nous ---------- */
export const EPOQUES = F.chapitres.flatMap((c) => (c.id === '03' ? [c, { id: '03b', matiere: 'jungle', periode: [-66e6, -7e6], titre: { fr: 'Après les dinosaures', en: 'After the dinosaurs' } }] : [c]));
export const epoqueDe = (an) => EPOQUES.find((c) => an < c.periode[1]) || EPOQUES.at(-1);

// Une suite de points (date, valeur) lue en ligne droite entre deux points. Ces dates sont des choix de dessin.
const suite = (...pts) => (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1)); return pts.at(-1)[1]; };
export const phaseDe = suite([-4540e6, .5], [-4510e6, 1], [-4450e6, 2], [-3800e6, 3], [-3500e6, 3], [-3400e6, 4], [-2400e6, 4], [-2000e6, 5], [-720e6, 5], [-635e6, 6], [-600e6, 6], [-540e6, 7]);
export const glaceDe = suite([-115000, 0], [-70000, .55], [-42000, .6], [-26000, .9], [-21000, 1], [-19000, 1], [-13000, .45], [-9600, .15], [-8000, .05], [-7000, 0]);
const FOYERS = [[34.5, 41, [-9000, 2], [-7500, 11], [-5950, 18], [-3500, 21]], [33, 113, [-8000, 1], [-5950, 12], [-3300, 14]], [18, -98, [-8000, 1], [-4000, 7]], [-10, -75, [-8000, 1], [-4000, 8]], [-5.8, 144.3, [-8000, 1], [-4000, 5]], [45, 18, [-7100, 2], [-5950, 9], [-4500, 14]], [48, 8, [-6500, 3], [-4500, 10]], [26, 31, [-5000, 3], [-3500, 8]], [12, 5, [-5000, 2], [-3500, 7]]].map(([lat, lon, ...p]) => [lat, lon, p[0][0], suite(...p)]);
export const foyersDe = (an) => (an < -9000 || an > -3000 ? null : FOYERS.map(([lat, lon, d, r]) => [lat, lon, an < d ? 0 : r(an)]));

/* ---------- Relief : deux cartes voisines, fondues ---------- */
const AGES = [0, ...F.ages];
const troisImages = (a) => [`alt_${a}.webp`, `pente_${a}.webp`, `cote_${a}.webp`];
const pretes = (noms) => { let ok = true; for (const n of noms) if (!M.image(n, n.startsWith('e_')).tex) ok = false; return ok; };
let dernierRelief = [0, 0];
export function reliefDe(an) {
  const ma = Math.max(0, -an / 1e6); let k = AGES.findIndex((a) => a >= ma); if (k < 0) k = AGES.length - 1; const vieux = AGES[k], jeune = AGES[Math.max(0, k - 1)], m = vieux === jeune ? 1 : (vieux - ma) / (vieux - jeune);
  let rel = [vieux, jeune]; if (m <= 0) rel = [vieux, vieux]; if (m >= 1) rel = [jeune, jeune];
  const ok = rel.map((r) => pretes(troisImages(r))); if (ok[0] && ok[1]) { dernierRelief = rel; return { rel, mRel: borne(m, 0, 1) }; } if (ok[0]) return { rel: [rel[0], rel[0]], mRel: 0 }; if (ok[1]) return { rel: [rel[1], rel[1]], mRel: 0 }; return { rel: dernierRelief, mRel: 0 };
}

/* ---------- Les États ---------- */
export let E = null; // { dates, noms, phases }
export const chargerEtats = () => donnees('etats.json').then((x) => (E ??= x));
export const PREMIERE = -3400;
export function carteDe(an) { const d = E.dates; let a = 0, b = d.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (d[m] <= an) a = m; else b = m - 1; } return d[a]; }
// Les phases en cours à une date, dans l'ordre des numéros de l'image
const listes = new Map();
export function actifs(date) {
  if (!listes.has(date)) { if (listes.size > 60) listes.delete(listes.keys().next().value); const l = []; E.phases.forEach((p, i) => { if (p[1] <= date && date <= p[2]) l.push(i); }); l.sort((a, b) => E.phases[b][3] - E.phases[a][3] || a - b); listes.set(date, l); M.teintes.set(date, l.map((i) => E.noms[E.phases[i][0]][2])); }
  return listes.get(date);
}
// Deux cartes se fondent l'une dans l'autre quand la date passe un changement de la source
const carte = { a: null, b: null, u: 1 };
export function etatsDe(an, dt = 1) {
  if (!E || an < PREMIERE) return { et: null, mEt: 0, etats: 0 };
  const d = carteDe(an); actifs(d); if (d !== carte.b && (carte.u >= 1 || carte.b == null)) { if (pretes([`e_${d}.webp`])) { carte.a = carte.b ?? d; carte.b = d; carte.u = carte.a === d ? 1 : 0; } }
  if (carte.u < 1) carte.u = Math.min(1, carte.u + dt * 3.6); if (carte.b == null) return { et: null, mEt: 0, etats: 0 };
  return { et: [carte.a, carte.b], mEt: carte.u, etats: 1 };
}
// Le numéro d'un État dans une carte, ou 0
export const numero = (etatId, date) => (date == null ? 0 : actifs(date).findIndex((i) => E.phases[i][0] === etatId) + 1);

// Quel État sous le doigt : on relit l'image, point par point
const lues = new Map();
export async function etatEn(lat, lon, an) {
  if (!E || an < PREMIERE) return null; const d = carteDe(an);
  if (!lues.has(d)) { if (lues.size > 5) lues.delete(lues.keys().next().value); lues.set(d, (async () => { const im = new Image(); im.src = adresseDonnee(`etats/e_${d}.webp`); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x; })().catch((e) => { lues.delete(d); throw e; })); }
  const c = await lues.get(d), px = (x, y) => c.getImageData(((x % 2048) + 2048) % 2048, borne(y, 0, 1023), 1, 1).data[0], X = Math.floor((lon + 180) / 360 * 2048), Y = Math.floor((90 - lat) / 180 * 1024);
  // Un petit pays est difficile à viser : on cherche aussi juste à côté
  for (const r of [0, 1, 2]) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const v = px(X + i, Y + j); if (v) { const p = E.phases[actifs(d)[v - 1]]; return p ? { etat: p[0], phase: p, date: d } : null; } } return null;
}

/* ---------- L'état complet de la Terre à une date ---------- */
const matiere = { a: null, b: null, u: 1 };
export function remettre(mat) { matiere.a = matiere.b = mat; matiere.u = 1; }
export const matiereIci = () => (matiere.b && matiere.u > .5 ? matiere.b : matiere.a);
const vide = { type: 'libre' };
// Vue de loin, la mosaïque et la tablette ont besoin d'un motif plus fin que dans le film
const MOTIFS = { mosaique: .5, tablette: .7, argile: .7, enluminure: .8 };
export function terreDe(an, oeil, dt, plus = {}) {
  const veut = plus.mat || epoqueDe(an).matiere; if (matiere.a == null) remettre(veut);
  if (veut !== matiere.b) { if (matiere.u >= .5) matiere.a = matiere.b; matiere.b = veut; matiere.u = 0; M.preparer(veut); } if (matiere.u < 1) matiere.u = Math.min(1, matiere.u + dt / .95);
  const passe = matiere.a !== matiere.b && matiere.u < 1; if (!passe) matiere.a = matiere.b;
  return { m: vide, u: 0, p: null, annee: an, oeil: oeil.P ? oeil : { ...oeil, P: M.vecteur(oeil.lat, oeil.lon) }, ...reliefDe(an), ...etatsDe(an, dt), glace: glaceDe(an), phase: phaseDe(an), foyers: foyersDe(an), gros: grosPlans(oeil), espace: 0, motif: MOTIFS[matiere.a] || 1, mat: matiere.a, vers: passe ? matiere.b : null, masque: passe ? doux(0, 1, matiere.u) : 0, ...plus, ...(plus.mat ? { mat: matiere.a } : {}) };
}
// Près du sol, on ajoute l'image de détail la plus proche du centre
const GROS = F.gros.map(([nom, lat, lon, t, o, s, l, h]) => ({ x: [nom, o, s, l, h], P: M.vecteur(lat, lon), r: t / 2 }));
export function grosPlans(o) { if (o.altitude > 6200) return []; const P = o.P || M.vecteur(o.lat, o.lon), l = GROS.map((g) => [g.P.angleTo(P) * 180 / Math.PI / g.r, g.x]).filter((x) => x[0] < 1.25).sort((a, b) => a[0] - b[0]); return l.slice(0, 2).map((x) => x[1]); }

// Passer d'une image à une autre : la caméra vole, la matière et le relief se fondent
const fin = (e) => (e.vers && e.masque > .5 ? e.vers : e.mat);
export function fondre(a, b, u) {
  const c = doux(0, 1, u), x = fin(a), y = fin(b), va = { ...a.oeil, ...M.versLieu(a.oeil.P) }, vb = { ...b.oeil, ...M.versLieu(b.oeil.P) }; const ra = a.rel[a.mRel > .5 ? 1 : 0], rb = b.rel[b.mRel > .5 ? 1 : 0], ea = a.et?.[1], eb = b.et?.[1];
  return { ...b, oeil: M.entre(va, vb, c, M.bondEntre(va, vb, .4)), rel: c >= 1 ? b.rel : [ra, rb], mRel: c >= 1 ? b.mRel : c, et: ea || eb ? [ea || eb, eb || ea] : null, mEt: c, etats: lerp(a.etats, b.etats, c), glace: lerp(a.glace, b.glace, c), espace: lerp(a.espace || 0, b.espace || 0, c), mat: x, vers: x === y ? null : y, masque: x === y ? 0 : c, foyers: b.foyers, choix: c > .7 ? b.choix : null };
}

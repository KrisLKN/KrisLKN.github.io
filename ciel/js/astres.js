// Où sont le Soleil, la Lune et les planètes : positions, éclat, levers et couchers. Calculs d'astronomy-engine.
import * as A from '../vendor/astronomie.js';
import { fois, mult, transp, azAlt, raDec, vec, norme, croix, comb, RAD, DEG, angle, borne } from './maths.js';
export { A };
// t : tours sur soi, r : rayon en km, vie : une phrase
export const CORPS = {
  Sun: { nom: 'Soleil', article: 'le Soleil', type: 'Étoile', r: 695700, coul: [255, 236, 190], image: 'soleil' }, Moon: { nom: 'Lune', article: 'la Lune', type: 'Satellite de la Terre', r: 1737.4, coul: [235, 232, 220], image: 'lune' },
  Mercury: { nom: 'Mercure', article: 'Mercure', type: 'Planète', r: 2439.7, coul: [214, 205, 192], image: 'mercure' }, Venus: { nom: 'Vénus', article: 'Vénus', type: 'Planète', r: 6051.8, coul: [255, 247, 220], image: null },
  Mars: { nom: 'Mars', article: 'Mars', type: 'Planète', r: 3389.5, coul: [255, 170, 120], image: 'mars' }, Jupiter: { nom: 'Jupiter', article: 'Jupiter', type: 'Planète', r: 71492, plat: 0.0649, coul: [255, 233, 200], image: 'jupiter' },
  Saturn: { nom: 'Saturne', article: 'Saturne', type: 'Planète', r: 60268, plat: 0.098, coul: [250, 226, 170], image: 'saturne', anneaux: 1 }, Uranus: { nom: 'Uranus', article: 'Uranus', type: 'Planète', r: 25559, plat: 0.0229, coul: [175, 232, 236], image: 'uranus' }, Neptune: { nom: 'Neptune', article: 'Neptune', type: 'Planète', r: 24764, plat: 0.0171, coul: [140, 175, 255], image: 'neptune' } };
export const IDS = Object.keys(CORPS), UA = 149597870.7, AL_MIN = UA / 299792.458 / 60; // minutes de lumière pour une unité astronomique
export const observateur = (l) => new A.Observer(l.lat, l.lon, l.alt || 0);
// Matrice « ciel J2000 vers horizon » pour un lieu et un instant.
export function matrice(date, l) { const r = A.Rotation_EQJ_HOR(date, observateur(l)).rot; return [...r[0], ...r[1], ...r[2]]; }
const GAL = (() => { const r = A.Rotation_EQJ_GAL().rot; return [...r[0], ...r[1], ...r[2]]; })(); export const versGalaxie = GAL;
export const poleEcliptique = (() => { const v = A.RotateVector(A.Rotation_ECL_EQJ(), new A.Vector(0, 0, 1, A.MakeTime(0))); return [v.x, v.y, v.z]; })();
// Directions (repère J2000) et distances, vues du lieu.
export function positions(date, l) { const o = observateur(l), t = A.MakeTime(date), r = {}; for (const id of IDS) { const e = A.Equator(id, t, o, false, true), u = norme([e.vec.x, e.vec.y, e.vec.z]); r[id] = { id, u, dist: e.dist, rayon: Math.asin(Math.min(1, CORPS[id].r / (e.dist * UA))) * DEG }; } return r; }
export const eclat = (id, date) => A.Illumination(id, date);
// Repère du corps : Z vers son pôle nord, X vers son méridien d'origine (ciel J2000).
export function repere(id, date) { const x = A.RotationAxis(id, date), Z = norme([x.north.x, x.north.y, x.north.z]), Q = norme(croix([0, 0, 1], Z)), P = croix(Z, Q), w = x.spin * RAD, X = comb(Q, Math.cos(w), P, Math.sin(w)); return { X, Y: croix(Z, X), Z }; }
// Direction du Soleil vu du corps.
export function versSoleil(id, date, pos) { if (id === 'Sun') return [0, 0, 1]; const p = pos[id], s = pos.Sun; return norme(comb(s.u, s.dist, p.u, -p.dist)); }
// Part du Soleil cachée par la Lune, vue du lieu (0 à 1).
export function soleilCache(pos) { const a = pos.Sun.rayon, b = pos.Moon.rayon, d = angle(pos.Sun.u, pos.Moon.u); if (d >= a + b) return 0; if (d <= Math.abs(b - a)) return b >= a ? 1 : (b / a) ** 2; const x = Math.acos((d * d + a * a - b * b) / (2 * d * a)), y = Math.acos((d * d + b * b - a * a) / (2 * d * b)); return (a * a * (x - Math.sin(2 * x) / 2) + b * b * (y - Math.sin(2 * y) / 2)) / (Math.PI * a * a); }
// L'ombre de la Terre à la distance de la Lune : direction de son centre vue du lieu, rayons en « rayons de Lune ». Rien si la Lune en est loin.
let ombreG = { t: 0, o: null };
export function ombreTerre(date, pos) {
  if (Math.abs(date - ombreG.t) < 2000) return ombreG.o; const s = A.GeoVector('Sun', date, true), S = norme([s.x, s.y, s.z]), dS = Math.hypot(s.x, s.y, s.z) * UA, g = A.GeoMoon(date), G = [g.x, g.y, g.z], D = Math.hypot(...G), m = pos.Moon, topo = m.u.map((x) => x * m.dist), c = S.map((x, i) => -x * D - (G[i] - topo[i])), u = norme(c), R = 6378 * 1.01, k = D * UA / dS, ombre = (R - k * (695700 - 6378)) / 1737.4, penombre = (R + k * (695700 + 6378)) / 1737.4;
  ombreG = { t: +date, o: angle(u, m.u) < (penombre + 1.2) * m.rayon ? { u, ombre, penombre } : null }; return ombreG.o;
}
export const lunesJupiter = (date, pos) => { const j = A.JupiterMoons(new Date(+date - pos.Jupiter.dist * AL_MIN * 6e4)); return [['Io', j.io], ['Europe', j.europa], ['Ganymède', j.ganymede], ['Callisto', j.callisto]].map(([nom, m]) => ({ nom, u: norme(comb(pos.Jupiter.u, pos.Jupiter.dist, [m.x, m.y, m.z], 1)) })); };
/* Un astre quelconque : corps du système solaire ou point fixe {ra, dec} en degrés */
const viser = (a) => { if (a.corps) return a.corps; const [ra, dec] = a.v ? raDec(a.v) : [a.ra, a.dec]; A.DefineStar(A.Body.Star1, ra / 15, dec, 1000); return A.Body.Star1; };
export function lever(a, l, depuis, jours = 1.1) { return A.SearchRiseSet(viser(a), observateur(l), +1, depuis, jours)?.date || null; }
export function coucher(a, l, depuis, jours = 1.1) { return A.SearchRiseSet(viser(a), observateur(l), -1, depuis, jours)?.date || null; }
export function passage(a, l, depuis) { const h = A.SearchHourAngle(viser(a), observateur(l), 0, depuis); return { date: h.time.date, alt: h.hor.altitude, az: h.hor.azimuth }; }
export function ou(a, l, date) { const o = observateur(l), e = a.corps ? A.Equator(a.corps, date, o, true, true) : (() => { viser(a); return A.Equator(A.Body.Star1, date, o, true, false); })(), h = A.Horizon(date, o, e.ra, e.dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; }
// Hauteur sans passer par la bibliothèque : une matrice par heure suffit, pour balayer une nuit entière.
export const hauteur = (m, u) => { const h = fois(m, u); return Math.asin(borne(h[2], -1, 1)) * DEG; };
export const soleilA = (date, l) => ou({ corps: 'Sun' }, l, date).alt;
// La nuit en cours, ou la prochaine s'il fait jour : coucher, nuit noire, fin de nuit, lever.
export function nuit(date, l) {
  const o = observateur(l), t = +date, sombre = soleilA(date, l) < -0.8; let c, le;
  if (sombre) { le = lever({ corps: 'Sun' }, l, date, 200); c = coucher({ corps: 'Sun' }, l, new Date(t - 864e5), 1.02) || coucher({ corps: 'Sun' }, l, new Date(t - 180 * 864e5), 180); } else { c = coucher({ corps: 'Sun' }, l, date, 200); le = c && lever({ corps: 'Sun' }, l, c, 200); }
  const long = !c || !le || le - c > 1.01 * 864e5 || c - t > 1.01 * 864e5, d0 = c && !long ? c : new Date(t), f0 = le && !long ? le : new Date(t + 864e5), alt = (dir, dep, lim, h) => { const x = A.SearchAltitude('Sun', o, dir, dep, lim, h)?.date; return x && x >= d0 && x <= f0 ? x : null; };
  return { coucher: long ? null : c, lever: long ? null : le, civil: alt(-1, d0, 1, -6), noir: alt(-1, d0, 1, -18), aube: alt(+1, new Date(+d0 + (f0 - d0) / 2), 1, -18), finCivil: alt(+1, new Date(+d0 + (f0 - d0) / 2), 1, -6), debut: d0, fin: f0, polaire: long ? (soleilA(new Date(t), l) > -0.8 ? 'jour' : 'nuit') : null };
}
const PHASES = ['Nouvelle Lune', 'Premier croissant', 'Premier quartier', 'Lune gibbeuse croissante', 'Pleine Lune', 'Lune gibbeuse décroissante', 'Dernier quartier', 'Dernier croissant'];
// Âge en degrés : 0 nouvelle, 90 premier quartier, 180 pleine. Les quatre phases exactes durent ici un jour (choix : 7° autour).
export const phaseLune = (date) => { const a = A.MoonPhase(date), i = [0, 90, 180, 270, 360].findIndex((x) => Math.abs(a - x) < 7), k = i >= 0 ? (i % 4) * 2 : Math.floor(a / 90) * 2 + 1; return { angle: a, nom: PHASES[k], part: (1 - Math.cos(a * RAD)) / 2 }; };
export const constellationDe = (v) => { const [ra, dec] = raDec(v); try { return A.Constellation(ra / 15, dec).symbol; } catch { return ''; } };
export { fois, mult, transp, azAlt, vec, angle };

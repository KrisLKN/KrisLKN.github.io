// Tout ce qui se cherche sans connexion : pays, lieux connus, villes et villages.
import { sansAccent, lireNombre } from './dom.js';
import { distance } from './geo.js';

export const monde = { pays: {}, villes: [], lieux: [], fuseaux: [] };
const nomsPays = {}; let atelier = null, numero = 0; const attente = new Map();
export async function chargerMonde(base = '') {
  const [p, r] = await Promise.all(['pays', 'reperes'].map((f) => fetch(`${base}data/${f}.json`).then((x) => x.json())));
  Object.assign(monde, { pays: p, ...r }); for (const c in p) nomsPays[c] = [p[c].n, p[c].o].map(sansAccent); return monde;
}
function demander(f, ...a) {
  if (!atelier) { atelier = new Worker(new URL('./villes-atelier.js', import.meta.url), { type: 'module' }); atelier.onmessage = ({ data }) => { const p = attente.get(data.id); attente.delete(data.id); if (data.erreur) p?.[1](new Error(data.erreur)); else p?.[0](data.r); }; atelier.onerror = () => { for (const p of attente.values()) p[1](new Error('atelier')); attente.clear(); atelier = null; }; }
  return new Promise((ok, ko) => { attente.set(++numero, [ok, ko]); atelier.postMessage({ id: numero, f, a }); });
}
export const prechauffer = () => demander('compter').catch(() => 0);
export const nomPays = (c) => monde.pays[c]?.n || '';
export const GENRES = { ile: 'Île', quartier: 'Quartier', plage: 'Plage', nature: 'Nature', site: 'Monument ou site' };
const MOTS = { ile: 'ile iles', quartier: 'quartier', plage: 'plage plages', nature: 'nature parc', site: 'monument monuments site' };
const lieuConnu = (l) => ({ nom: l[0], lon: l[1], lat: l[2], pays: l[3], genre: l[4], tz: monde.fuseaux[l[6]] });
export const lieuxConnus = (genre) => monde.lieux.filter((l) => !genre || l[4] === genre).map(lieuConnu);
export const fichePays = (c) => { const p = monde.pays[c]; return p && { nom: p.n, pays: c, estPays: true, lon: p.e?.[0] ?? p.cp?.[0], lat: p.e?.[1] ?? p.cp?.[1], tz: p.z?.[0], k: p.k }; };
// Coordonnées écrites à la main : « 6.36, 2.41 ».
export function lireCoordonnees(t) { const m = t.trim().match(/^(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([NS]?)\s*[;,\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([EOW]?)$/i); if (!m) return null; let a = lireNombre(m[1]), b = lireNombre(m[3]); if (/s/i.test(m[2])) a = -a; if (/[ow]/i.test(m[4])) b = -b; return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { nom: `${a.toFixed(3)}, ${b.toFixed(3)}`, lat: a, lon: b, point: true } : null; }
export async function chercher(t, max = 12) {
  const q = sansAccent(t), c = lireCoordonnees(t); if (c) return [c]; if (q.length < 2) return [];
  const pays = Object.keys(monde.pays).filter((k) => nomsPays[k].some((x) => x.startsWith(q) || (q.length > 2 && x.split(' ').some((m) => m.startsWith(q))))).map((k) => ({ ...fichePays(k), note: (nomsPays[k].includes(q) ? 9 : nomsPays[k][0].startsWith(q) ? 6.2 : 4) }));
  const mots = q.split(' '), lieux = monde.lieux.map((l) => { const n = sansAccent(l[0]), tout = `${n} ${l[5] || ''} ${nomsPays[l[3]]?.[0] || ''} ${MOTS[l[4]]}`; const s = n === q ? 9 : n.startsWith(q) ? 6.6 : mots.every((m) => tout.split(' ').some((x) => x.startsWith(m))) ? (n.split(' ').some((x) => mots.some((m) => x.startsWith(m))) ? 5.6 : 4.4) : 0; return s && { ...lieuConnu(l), note: s }; }).filter(Boolean);
  const villes = await demander('chercher', t, max + 6, nomsPays).catch(() => null);
  const tout = [...pays, ...lieux, ...(villes || [])].sort((a, b) => b.note - a.note), l = [];
  for (const x of tout) { if (l.filter((y) => sansAccent(y.nom) === sansAccent(x.nom)).length > 2) continue; if (l.some((y) => sansAccent(y.nom.replace(/\(.*\)/, '')) === sansAccent(x.nom.replace(/\(.*\)/, '')) && !!y.estPays === !!x.estPays && y.pays === x.pays && distance([x.lon, x.lat], [y.lon, y.lat]) < 25)) continue; l.push(x); if (l.length >= max) break; }
  return Object.assign(l, { incomplet: !villes });
}
export const villesAutour = (lon, lat, km = 60, max = 12, popMin = 0) => demander('autour', lon, lat, km, max, popMin).catch(() => []);
export const villesVue = (o, e, s, n, max = 60) => demander('vue', o, e, s, n, max).catch(() => []);
export const villesPays = (c, max = 12) => demander('pays', c, max).catch(() => []);
// Complète un point de la carte : pays, fuseau, lieu habité le plus proche.
export async function situer(lon, lat) { const [v] = await villesAutour(lon, lat, 120, 1); return v ? { pays: v.pays, region: v.region, tz: v.tz, proche: v } : null; }

// Les 101 départements : noms, contours, et la recherche « ta ville ou ton département ».
import { simplifier, enFrancais } from './outils.js';

/** @typedef {{ i:number, code:string, nom:string, dans:string, prefecture:string, contours:number[][], loupe?:number[][] }} Departement */
/** @type {Departement[]} */
export const departements = [];
const codes = new Map(); let villes = [];

let lecture = null;
/** Lit le fond de carte, une seule fois. */
export const chargerTerritoires = () => (lecture ??= lireTerritoires());
async function lireTerritoires() {
  const r = await fetch(new URL('./france.json', import.meta.url)); if (!r.ok) throw new Error(r.status);
  const j = await r.json(); j.departements.forEach((d, i) => { const q = { ...d, i, cle: simplifier(d.nom), pref: simplifier(d.prefecture) }; departements.push(q); codes.set(d.code, q); });
  villes = j.villes.map(([nom, code]) => ({ nom, cle: simplifier(nom), departement: codes.get(code) }));
}
export const departement = (code) => codes.get(code) || null;
/** « dans le Nord », « à Paris », « in Nord » */
export const dans = (d) => (enFrancais() ? d.dans : `in ${d.nom}`);
/** « Dans le Nord », en début de phrase. */
export const Dans = (d) => { const x = dans(d); return x[0].toUpperCase() + x.slice(1); };

/** Cherche un département par son nom, son numéro, ou une de ses villes. */
export function chercher(texte, garder = () => true, max = 6) {
  const c = simplifier(texte); if (!c) return []; const vus = new Set(), l = [];
  const ajouter = (d, detail) => { if (d && garder(d) && !vus.has(d)) { vus.add(d); l.push({ lieu: d, nom: d.nom, detail }); } };
  for (const d of departements) if (d.code.toLowerCase() === c || d.code === c.padStart(2, '0')) ajouter(d, d.code);
  for (const d of departements) if (d.cle === c) ajouter(d, d.code);
  for (const d of departements) if (d.cle.startsWith(c)) ajouter(d, d.code);
  const v = villes.filter((q) => q.cle.startsWith(c)); for (const q of [...v.filter((x) => x.cle === c), ...v]) ajouter(q.departement, q.nom);
  for (const d of departements) if (d.pref.startsWith(c)) ajouter(d, d.prefecture);
  if (c.length > 1) for (const d of departements) if (d.cle.split(' ').some((m) => m.startsWith(c))) ajouter(d, d.code);
  return l.slice(0, max);
}

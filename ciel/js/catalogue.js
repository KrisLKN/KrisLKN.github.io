// Étoiles, constellations, objets lointains : lecture des fichiers, noms en français, recherche.
import { vec, fois, angle, raDec, borne, DEG } from './maths.js';
import { CORPS, IDS, constellationDe } from './astres.js';
import { sansAccent } from './dom.js';
const dossier = new URL('../data/', import.meta.url).href;
const GREC = Object.fromEntries([...'αβγδεζηθικλμνξοπρστυφχψω'].map((c, i) => [c, 'Alpha Bêta Gamma Delta Epsilon Zêta Êta Thêta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rhô Sigma Tau Upsilon Phi Khi Psi Oméga'.split(' ')[i]]));
const SANS = new Set(['And', 'Cas', 'Cep', 'Per', 'Peg', 'Ori', 'Her', 'Oph']), LA = new Set(['Car', 'Com', 'Col', 'Crt', 'Cru', 'CrA', 'CrB', 'Dor', 'Sge', 'Cam', 'Gru', 'Mon', 'Lyr', 'Ant', 'Mus', 'Cet', 'Lib', 'Pup', 'Pyx', 'Nor', 'Men', 'Vir', 'UMa', 'UMi']), DES = new Set(['CVn', 'Gem', 'Psc', 'Vel']);
// « d’Orion », « du Cygne », « de la Lyre », « de l’Aigle », « des Gémeaux »
export const duConst = (id, nom) => (DES.has(id) ? `des ${nom}` : SANS.has(id) ? (/^[AEÉIOH]/.test(nom) && nom !== 'Hercule' ? `d’${nom}` : `d${nom === 'Hercule' ? '’' : 'e '}${nom}`) : /^[AEÉIOH]/.test(nom) ? `de l’${nom}` : LA.has(id) ? `de la ${nom}` : `du ${nom}`);
export const leConst = (id, nom) => (DES.has(id) ? `les ${nom}` : SANS.has(id) ? nom : /^[AEÉIOH]/.test(nom) ? `l’${nom}` : LA.has(id) ? `la ${nom}` : `le ${nom}`);
export const TYPES_OBJET = { galaxie: 'Galaxie', nebuleuse: 'Nébuleuse', planetaire: 'Nébuleuse planétaire', globulaire: 'Amas globulaire', ouvert: 'Amas ouvert', reste: 'Reste d’étoile explosée', double: 'Étoile double', autre: 'Groupe d’étoiles' };
export class Catalogue {
  static async ouvrir() { const [b, j] = await Promise.all([fetch(`${dossier}etoiles.bin`).then((r) => r.arrayBuffer()), fetch(`${dossier}ciel.json`).then((r) => r.json())]); return new Catalogue(b, j); }
  constructor(b, j) {
    const n = (this.n = new DataView(b).getUint32(0, true)); this.ra = new Float32Array(b, 4, n); this.dec = new Float32Array(b, 4 + 4 * n, n); this.dist = new Float32Array(b, 4 + 8 * n, n); this.hip = new Int32Array(b, 4 + 12 * n, n); const m = new Int16Array(b, 4 + 16 * n, n), c = new Int16Array(b, 4 + 18 * n, n); this.qual = new Uint8Array(b, 4 + 20 * n, n); this.mag = Float32Array.from(m, (x) => x / 100); this.bv = Float32Array.from(c, (x) => x / 1000);
    this.xyz = new Float32Array(3 * n); for (let i = 0; i < n; i++) this.xyz.set(vec(this.ra[i] * DEG, this.dec[i] * DEG), i * 3);
    this.planche = j.planche; this.constellations = Object.entries(j.constellations).map(([id, x]) => ({ id, ...x })); this.parId = Object.fromEntries(this.constellations.map((x, k) => [x.id, k])); this.figures = Object.entries(j.figures).map(([id, x]) => ({ id, ...x })); this.objets = j.objets.map((o) => ({ ...o, u: vec(o.ra, o.dec) })); this.noms = new Map(Object.entries(j.noms).map(([i, x]) => [+i, x]));
    for (const c2 of this.constellations) c2.u = vec(...c2.c); for (const f of this.figures) { const s = [0, 0, 0]; for (const i of f.lignes.flat()) { const u = this.u(i); s[0] += u[0]; s[1] += u[1]; s[2] += u[2]; } f.u = s.map((x) => x / Math.hypot(...s)); }
  }
  u(i) { const q = this.xyz, k = i * 3; return [q[k], q[k + 1], q[k + 2]]; }
  constEtoile(i) { const c = this.noms.get(i)?.[3]; return c || constellationDe(this.u(i)); }
  lettre(i) { const x = this.noms.get(i); return x ? x[1] || x[2] || '' : ''; }
  nomEtoile(i) { const x = this.noms.get(i), c = this.constEtoile(i), k = this.constellations[this.parId[c]]; if (x?.[0]) return x[0]; const d = k ? duConst(c, k.nom) : ''; if (x?.[1]) return `${GREC[x[1][0]] || x[1][0]}${x[1].slice(1) ? ` ${x[1].slice(1)}` : ''} ${d}`; if (x?.[2]) return `${x[2]} ${d}`; return this.hip[i] ? `HIP ${this.hip[i]}` : `Étoile ${d}`; }
  // Toute chose du ciel s'écrit { t : genre, k : numéro ou identifiant }.
  nom(o) { return o.t === 'astre' ? CORPS[o.k].nom : o.t === 'etoile' ? this.nomEtoile(o.k) : o.t === 'const' ? this.constellations[o.k].nom : o.t === 'objet' ? this.objets[o.k].nom || o.id || this.objets[o.k].id : o.t === 'figure' ? this.figures[o.k].nom : o.nom || ''; }
  dir(o, pos) { return o.t === 'astre' ? pos[o.k].u : o.t === 'etoile' ? this.u(o.k) : o.t === 'const' ? this.constellations[o.k].u : o.t === 'objet' ? this.objets[o.k].u : o.t === 'figure' ? this.figures[o.k].u : o.u; }
  magnitude(o, mags) { return o.t === 'astre' ? mags?.[o.k] ?? null : o.t === 'etoile' ? this.mag[o.k] : o.t === 'objet' ? this.objets[o.k].mag : null; }
  // Taille d'une constellation, en degrés, pour cadrer la vue.
  etendue(k) { const c = this.constellations[k]; return (c.etendue ??= Math.max(6, ...c.lignes.flat().map((i) => angle(this.u(i), c.u))) * 2); }
  cle(o) { return `${o.t}:${o.t === 'etoile' ? `h${this.hip[o.k] || o.k}` : o.t === 'const' ? this.constellations[o.k].id : o.t === 'objet' ? this.objets[o.k].id : o.t === 'figure' ? this.figures[o.k].id : o.k}`; }
  deCle(c) { const [t, k] = c.split(':'); if (t === 'astre') return CORPS[k] ? { t, k } : null; if (t === 'etoile') { const i = k[0] === 'h' ? this.hip.indexOf(+k.slice(1)) : +k; return i >= 0 ? { t, k: i } : null; } const i = t === 'const' ? this.parId[k] : t === 'objet' ? this.objets.findIndex((x) => x.id === k) : this.figures.findIndex((x) => x.id === k); return i >= 0 ? { t, k: i } : null; }
  /* Recherche : tout est sur l'appareil */
  indexer() {
    if (this.index) return this.index; const l = [], mettre = (o, poids, ...noms) => { for (const n of new Set(noms.filter(Boolean).map((x) => sansAccent(x)))) if (n) l.push([n, o, poids]); };
    for (const id of IDS) mettre({ t: 'astre', k: id }, 60, CORPS[id].nom, CORPS[id].article); this.constellations.forEach((c, k) => mettre({ t: 'const', k }, 45 - c.facile * 4, c.nom, c.latin, leConst(c.id, c.nom))); this.figures.forEach((f, k) => mettre({ t: 'figure', k }, 40, f.nom)); this.objets.forEach((o, k) => mettre({ t: 'objet', k }, 34 - o.mag * 0.8, o.nom, o.id, o.autre, o.id[0] === 'M' ? `messier ${o.id.slice(1)}` : ''));
    for (const [i, x] of this.noms) { const p = x[0] ? 42 - this.mag[i] * 3 : 12 - this.mag[i]; mettre({ t: 'etoile', k: i }, p, x[0], x[0] && x[4] ? x[0] : '', x[1] || !x[0] ? this.nomEtoileSans(i) : ''); } return (this.index = l);
  }
  nomEtoileSans(i) { const x = this.noms.get(i), k = this.constellations[this.parId[x[3]]]; if (!k) return ''; return x[1] ? `${GREC[x[1][0]] || ''} ${duConst(x[3], k.nom)}` : x[2] ? `${x[2]} ${duConst(x[3], k.nom)}` : ''; }
  chercher(q, max = 24) { q = sansAccent(q); if (!q) return []; const r = new Map(); for (const [n, o, p] of this.indexer()) { let s = n === q ? 100 : n.startsWith(q) ? 60 : n.includes(` ${q}`) ? 34 : q.length > 2 && n.includes(q) ? 14 : 0; if (!s) continue; s += p; const c = `${o.t}${o.k}`, a = r.get(c); if (!a || a[1] < s) r.set(c, [o, s]); } return [...r.values()].sort((a, b) => b[1] - a[1]).slice(0, max).map((x) => x[0]); }
}

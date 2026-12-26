// Fabrique data/monde-50.json et data/monde-10.json : côtes, frontières, lacs et fleuves.
// Usage, depuis outils/ : node monde.mjs <dossier des paquets npm extraits>
// Sources : Natural Earth (domaine public) par world-atlas et sane-topojson.
import fs from 'node:fs';
const G = (process.argv[2] || 'sources/').replace(/\/?$/, '/'), lire = (f) => JSON.parse(fs.readFileSync(G + f));
const pays = lire('world-countries-5.1.0/package/countries.json'), a2 = Object.fromEntries(pays.map((p) => [p.ccn3, p.cca2]));
const SANS_CODE = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO', 'Siachen Glacier': 'IN', 'Baikonur': 'KZ', 'USNB Guantanamo Bay': 'CU', 'Dhekelia': 'CY', 'Akrotiri': 'CY' };
const arrondi = (x) => +x.toPrecision(12);
function utile(j, geos, cle) {
  const garde = new Map(), arcs = [], idx = (i) => { const k = i < 0 ? ~i : i; if (!garde.has(k)) { garde.set(k, arcs.length); arcs.push(j.arcs[k].flat()); } const n = garde.get(k); return i < 0 ? ~n : n; };
  const p = geos.map((g) => { const l = g.type === 'Polygon' || g.type === 'MultiLineString' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : g.type === 'LineString' ? [[g.arcs]] : []; return [cle ? cle(g) : 0, l.map((q) => q.map((r) => r.map(idx)))]; }).filter((x) => x[1].length);
  const { scale: s, translate: t } = j.transform;
  return { t: [s[0], s[1], t[0], t[1]].map(arrondi), a: arcs, p };
}
const manque = new Set(), code = (g) => { const c = a2[g.id] || SANS_CODE[g.properties?.name]; if (!c) manque.add(g.properties?.name); return c || ''; };
const j50 = lire('world-atlas-2.0.2/package/countries-50m.json'), j10 = lire('world-atlas-2.0.2/package/countries-10m.json'), eaux = lire('sane-topojson-4.0.0/package/dist/world_50m.json');
const petit = { pays: utile(j50, j50.objects.countries.geometries, code), lacs: utile(eaux, eaux.objects.lakes.geometries), fleuves: utile(eaux, eaux.objects.rivers.geometries) };
fs.writeFileSync('../data/monde-50.json', JSON.stringify(petit));
fs.writeFileSync('../data/monde-10.json', JSON.stringify({ pays: utile(j10, j10.objects.countries.geometries, code) }));
console.log('sans code :', [...manque].join(', '));
for (const f of ['monde-50', 'monde-10']) console.log(f, fs.statSync(`../data/${f}.json`).size);

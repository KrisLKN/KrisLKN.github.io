// Fabrique data/villes.txt (139 000 lieux habités), data/pays.json et data/reperes.json.
// Usage, depuis outils/ : node villes.mjs <dossier des paquets npm extraits>, puis drapeaux.py.
// Sources : GeoNames par i18n-cities (CC BY 4.0), world-countries (ODbL), Natural Earth par world-atlas.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const G = (process.argv[2] || 'sources/').replace(/\/?$/, '/'), P = G + 'i18n-cities-1.3.0/package/dist/';
const lire = async (f) => (await import(pathToFileURL(f))).default;
const en = await lire(P + 'data/cities-1000.js'), fr = await lire(P + 'data/locales/fr.js');
const pays = JSON.parse(fs.readFileSync(G + 'world-countries-5.1.0/package/countries.json'));
const DN = new Intl.DisplayNames(['fr'], { type: 'region' });
const b36 = (n, l) => { const s = Math.round(n).toString(36).padStart(l, '0'); if (s.length !== l) throw new Error(`${n}`); return s; };
/* Villes : un en-tête par pays, région et fuseau, puis « nom/nom d'origine » + latitude, longitude, population (codées) */
const fuseaux = [...new Set(en.cities.map((c) => c[7]))].sort(), groupes = new Map();
for (const [id, nom, lat, lon, cc, reg, pop, tz] of en.cities) {
  const k = `${cc}|${reg}|${tz}`, n = (fr.cities[id] || nom).replace(/[/\n#]/g, ' ').trim(), o = nom.replace(/[/\n#]/g, ' ').trim();
  (groupes.get(k) || groupes.set(k, []).get(k)).push([n, o, lat, lon, pop]);
}
const lignes = [fuseaux.join(',')]; let der = '';
for (const [k, l] of [...groupes].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  const [cc, reg, tz] = k.split('|'), region = (fr.regions[`${cc}.${reg}`] || en.regions[`${cc}.${reg}`] || '').replace(/[#\n]/g, ' ');
  lignes.push(`#${cc}${b36(fuseaux.indexOf(tz), 2)}${region}`); der = cc;
  for (const [n, o, lat, lon, pop] of l.sort((a, b) => b[4] - a[4])) lignes.push(`${n}${o !== n && o.normalize('NFD').replace(/[\u0300-\u036f]/g, '') !== n.normalize('NFD').replace(/[\u0300-\u036f]/g, '') ? '/' + o : ''}${b36((lat + 90) * 1000, 4)}${b36((lon + 180) * 1000, 4)}${b36(Math.log10(Math.max(1, pop)) * 100, 2)}`);
}
fs.writeFileSync('../data/villes.txt', lignes.join('\n'));
/* Pays */
const sansAcc = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const GAUCHE = new Set('AG AI AU BB BD BM BN BS BT BW CC CK CX CY DM FJ FK GB GD GG GY HK ID IE IM IN JE JM JP KE KI KN KY LC LK LS MO MS MT MU MV MW MY MZ NA NF NP NR NU NZ PG PK PN SB SC SG SH SR SZ TC TH TK TL TO TT TV TZ UG VC VG VI WS ZA ZM ZW'.split(' '));
const CAPITALES = { BJ: 'Porto-Novo', TZ: 'Dodoma', BO: 'Sucre', ZA: 'Pretoria', PS: 'Ramallah', IL: 'Jérusalem', CI: 'Yamoussoukro', MM: 'Naypyidaw', KZ: 'Astana', BI: 'Gitega', SZ: 'Mbabane', NL: 'Amsterdam', CL: 'Santiago', US: 'Washington', YE: 'Sanaa', MM: 'Nay Pyi Taw', SM: 'San Marino', VA: 'Vatican City', EH: 'Laayoune', BM: 'Hamilton', MS: 'Brades' };
const NOMS = { HK: 'Hong Kong', MO: 'Macao', MM: 'Birmanie', PS: 'Palestine', CD: 'RD Congo', CG: 'Congo', TR: 'Turquie', CI: 'Côte d’Ivoire' };
const carte = JSON.parse(fs.readFileSync('../data/monde-50.json')).pays;
const arcs = carte.a.map((a) => { const p = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; let l = x * carte.t[0] + carte.t[2]; if (p.length) { const q = p[p.length - 1][0]; while (l - q > 180) l -= 360; while (l - q < -180) l += 360; } p.push([l, y * carte.t[1] + carte.t[3]]); } return p; });
const formes = {}, voisins = {}, usage = arcs.map(() => new Set());
for (const [code, polys] of carte.p) for (const q of polys) {
  const pts = []; let bout = null; for (const i of q[0]) { let a = arcs[i < 0 ? ~i : i]; if (i < 0) a = [...a].reverse(); const d = bout === null ? 0 : Math.round((bout - a[0][0]) / 360) * 360; for (const [x, y] of a) pts.push([x + d, y]); bout = pts[pts.length - 1][0]; }
  for (const r of q) for (const i of r) usage[i < 0 ? ~i : i].add(code);
  let aire = 0, cx = 0, cy = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length], c = x1 * y2 - x2 * y1; aire += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c; }
  aire /= 2; const lat = cy / (6 * aire), a = Math.abs(aire) * Math.cos((lat * Math.PI) / 180); (formes[code] ??= []).push({ a, lon: cx / (6 * aire), lat, pts });
}
usage.forEach((s) => { const l = [...s]; for (const a of l) for (const b of l) if (a !== b) (voisins[a] ??= new Set()).add(b); });
// Couleur de chaque pays : la première qui n'est pas prise par un voisin, en commençant par les plus grands.
const teinte = {}; for (const c of Object.keys(formes).sort((a, b) => (voisins[b]?.size || 0) - (voisins[a]?.size || 0))) { const pris = new Set([...(voisins[c] || [])].map((v) => teinte[v])), libres = [0, 1, 2, 3, 4, 5, 6].filter((i) => !pris.has(i)); teinte[c] = libres[[...c].reduce((a, x) => a * 7 + x.charCodeAt(0), 0) % libres.length] ?? 0; }
const ETIQ = { FR: [2.5, 46.6], US: [-98.5, 39.5], CA: [-106, 57], NO: [9, 61.3], RU: [96, 62], CL: [-70.8, -31], HR: [16.3, 45.5], VN: [105.8, 21.3], MY: [102.2, 4], ID: [113.5, -1], GB: [-1.8, 52.8], IT: [12.6, 42.8], GR: [22, 39.3], SE: [15.5, 62.5], FI: [26, 63.5], NZ: [172, -43], TZ: [34.6, -6.2], SO: [45.5, 4], EH: [-13.3, 24.4], GL: [-42, 72], AQ: [0, -82] };
const caps = Object.fromEntries(en.cities.map((c) => [`${c[4]}|${sansAcc(c[1])}`, c]));
const tzPays = {}; for (const c of en.cities) { const o = (tzPays[c[4]] ??= new Map()); o.set(c[7], (o.get(c[7]) || 0) + c[6]); }
const sortie = {};
for (const p of pays) {
  const c = p.cca2, f = (formes[c] || []).sort((a, b) => b.a - a.a)[0], cap = p.capital?.[0], v = cap && caps[`${c}|${sansAcc(CAPITALES[c] || cap)}`] || (cap && caps[`${c}|${sansAcc(cap)}`]);
  const ind = p.idd?.root ? p.idd.root + (p.idd.suffixes?.length === 1 ? p.idd.suffixes[0] : '') : '';
  sortie[c] = { n: NOMS[c] || DN.of(c) || p.translations.fra?.common || p.name.common, o: p.name.common, ...(cap ? { c: CAPITALES[c] || (v && (fr.cities[v[0]] || v[1])) || cap } : {}), ...(v ? { cp: [v[3], v[2]] } : {}), m: Object.keys(p.currencies || {}), l: Object.keys(p.languages || {}), i: ind, s: Math.round(p.area), r: p.region, ...(GAUCHE.has(c) ? { g: 1 } : {}), t: teinte[c] ?? 0, z: [...(tzPays[c] || [])].sort((a, b) => b[1] - a[1]).slice(0, 14).map((x) => x[0]), e: (ETIQ[c] || (f ? [f.lon, f.lat] : [p.latlng[1], p.latlng[0]])).map((x) => +x.toFixed(2)), k: +(f?.a || 0).toFixed(2) };
}
fs.writeFileSync('../data/pays.json', JSON.stringify(sortie));
/* Repères : grandes villes à afficher et lieux connus */
const capit = new Set(Object.entries(sortie).filter(([, p]) => p.cp).map(([c, p]) => `${c}|${p.cp[0]}|${p.cp[1]}`));
const villes = en.cities.filter((c) => c[6] >= 450000 || capit.has(`${c[4]}|${c[3]}|${c[2]}`)).map((c) => [fr.cities[c[0]] || c[1], +c[3].toFixed(3), +c[2].toFixed(3), c[4], +Math.log10(Math.max(c[6], 1)).toFixed(2), capit.has(`${c[4]}|${c[3]}|${c[2]}`) ? 1 : 0]);
const lieux = fs.readFileSync('lieux.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => { const [t, n, c, lon, lat, a] = l.split('|'); return [n, +lon, +lat, c, t, a || '']; });
for (const l of lieux) { let m = [1e9]; for (const c of en.cities) if (c[4] === l[3]) { const d = Math.hypot((c[3] - l[1]) * Math.cos((l[2] * Math.PI) / 180), c[2] - l[2]) * 111; if (d < m[0]) m = [d, c[1], c[7]]; } l.push(fuseaux.indexOf(m[2])); if (m[0] > 60) console.log('loin de toute ville du pays :', l[0], Math.round(m[0]), 'km', m[1]); }
fs.writeFileSync('../data/reperes.json', JSON.stringify({ villes, lieux, fuseaux }));
console.log('sans capitale trouvée :', pays.filter((p) => p.capital?.length && !sortie[p.cca2].cp).map((p) => `${p.cca2} ${p.capital[0]}`).join(', '));
console.log('sans contour :', pays.filter((p) => !formes[p.cca2]).map((p) => p.cca2).join(' '));
for (const f of ['villes.txt', 'pays.json', 'reperes.json']) console.log(f, fs.statSync('../data/' + f).size);
console.log(sortie.BJ, sortie.TZ, villes.length);

// Recherche dans 139 000 villes et villages, hors du fil principal et sans connexion.
const base = new URL('../', import.meta.url).href, D = Math.PI / 180;
const lisse = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let pret = null, n = 0, noms = [], cles = [], bloc, blocs = [], lat, lon, pop, fuseaux = [];
async function charger() {
  const r = await fetch(`${base}data/villes.txt`); if (!r.ok) throw new Error(r.status);
  const l = (await r.text()).split('\n'); fuseaux = l[0].split(',');
  lat = new Float32Array(l.length); lon = new Float32Array(l.length); pop = new Float32Array(l.length); bloc = new Uint16Array(l.length);
  let b = -1;
  for (let i = 1; i < l.length; i++) {
    const s = l[i]; if (!s) continue;
    if (s[0] === '#') { blocs.push([s.slice(1, 3), parseInt(s.slice(3, 5), 36), s.slice(5)]); b++; continue; }
    const k = s.length - 10; noms.push(s.slice(0, k)); cles.push(`\u0001${s.slice(0, k).split('/').map(lisse).join('\u0001')}\u0001`); lat[n] = parseInt(s.slice(k, k + 4), 36) / 1000 - 90; lon[n] = parseInt(s.slice(k + 4, k + 8), 36) / 1000 - 180; pop[n] = parseInt(s.slice(k + 8), 36) / 100; bloc[n] = b; n++;
  }
}
const fiche = (i) => { const [nom, autre] = noms[i].split('/'), b = blocs[bloc[i]]; return { nom, autre: autre || '', pays: b[0], region: b[2], tz: fuseaux[b[1]], lat: +lat[i].toFixed(3), lon: +lon[i].toFixed(3), pop: Math.round(10 ** pop[i]), ville: true }; };
// Plus petit écart autorisé entre deux mots : une lettre fausse à partir de 5 lettres, deux à partir de 9.
function proche(a, b, max) { const m = a.length, k = b.length; if (Math.abs(m - k) > max) return max + 1; let p = Array.from({ length: k + 1 }, (_, j) => j), pp = null; for (let i = 1; i <= m; i++) { const c = [i]; let mn = i; for (let j = 1; j <= k; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1); c.push(v); if (v < mn) mn = v; } if (mn > max) return max + 1; pp = p; p = c; } return p[k]; }
function chercher(q, max, paysNoms) {
  q = lisse(q); if (!q) return [];
  // « ouidah benin » : le dernier mot peut être un pays ou une région.
  const mots = q.split(' '), res = [];
  const noter = (cle, t) => { let p = cle.indexOf(`\u0001${t}`); if (p >= 0) { const f = cle[p + t.length + 1]; return f === '\u0001' ? 5 : f === ' ' ? 4 : 3; } p = cle.indexOf(` ${t}`); if (p < 0) return 0; const f = cle[p + t.length + 1]; return f === ' ' || f === '\u0001' ? 2.6 : 1.8; };
  const essai = (t, filtre) => { for (let i = 0; i < n; i++) { if (filtre && !filtre(i)) continue; const s = noter(cles[i], t); if (s) res.push([s + pop[i] * 0.42, i]); } };
  essai(q);
  for (let k = mots.length - 1; k > 0 && res.length < max; k--) { const suite = mots.slice(k).join(' '), t = mots.slice(0, k).join(' '), codes = new Set(Object.keys(paysNoms).filter((c) => paysNoms[c].some((x) => x.startsWith(suite)))), reg = new Set(blocs.map((b, i) => (lisse(b[2]).split(' ').some((x) => x.startsWith(suite)) || lisse(b[2]).startsWith(suite) ? i : -1)).filter((i) => i >= 0)); if (codes.size || reg.size) essai(t, (i) => codes.has(blocs[bloc[i]][0]) || reg.has(bloc[i])); }
  let faute = false;
  if (!res.length && q.length >= 5) { faute = true; const tol = q.length >= 9 ? 2 : 1; for (let i = 0; i < n; i++) { if (pop[i] < 3 && q.length < 6) continue; for (const m of cles[i].split('\u0001')) if (m.length >= 4 && Math.abs(m.length - q.length) <= tol && proche(m, q, tol) <= tol) { res.push([1 + pop[i] * 0.5, i]); break; } } }
  res.sort((a, b) => b[0] - a[0]);
  const vus = new Set(), l = []; for (const [s, i] of res) { const f = fiche(i), k = `${f.nom}${f.pays}${f.region}`; if (vus.has(k)) continue; vus.add(k); l.push({ ...f, note: s, faute }); if (l.length >= max) break; }
  return l;
}
function autour(lo, la, km, max, popMin = 0) { const l = [], dl = km / 111.2, dc = dl / Math.max(0.02, Math.cos(la * D)); for (let i = 0; i < n; i++) { if (pop[i] < popMin) continue; const a = lat[i] - la; if (a > dl || a < -dl) continue; let b = lon[i] - lo; if (b > 180) b -= 360; else if (b < -180) b += 360; if (b > dc || b < -dc) continue; const s = Math.sin((a * D) / 2), t = Math.sin((b * D) / 2), k = 12742 * Math.asin(Math.sqrt(s * s + Math.cos(la * D) * Math.cos(lat[i] * D) * t * t)); if (k <= km) l.push([k, i]); } return l.sort((x, y) => x[0] - y[0]).slice(0, max).map(([k, i]) => ({ ...fiche(i), km: k })); }
const dansVue = (o, e, s, h, max) => { const l = []; for (let i = 0; i < n; i++) if (lat[i] > s && lat[i] < h) { let x = lon[i]; if (x < o) x += 360; if (x >= o && x <= e) l.push([pop[i], i]); } return l.sort((x, y) => y[0] - x[0]).slice(0, max).map(([, i]) => fiche(i)); };
const duPays = (c, max) => { const bs = new Set(blocs.map((b, i) => (b[0] === c ? i : -1))), l = []; for (let i = 0; i < n; i++) if (bs.has(bloc[i])) l.push([pop[i], i]); return l.sort((x, y) => y[0] - x[0]).slice(0, max).map(([, i]) => fiche(i)); };
onmessage = async ({ data: q }) => { try { pret ??= charger().catch((e) => { pret = null; throw e; }); await pret; postMessage({ id: q.id, r: q.f === 'chercher' ? chercher(...q.a) : q.f === 'autour' ? autour(...q.a) : q.f === 'vue' ? dansVue(...q.a) : q.f === 'pays' ? duPays(...q.a) : n }); } catch (e) { postMessage({ id: q.id, erreur: String(e) }); } };

// Vue satellite de près sur le globe : assemble les carreaux de la zone affichée dans une seule image.
import * as T from '../vendor/three.js';
import { STYLES } from './globe.js';
import { tuileSat, sat, versMerc, deMerc } from './tuiles.js';
import { RAD } from './geo.js';

let enCours = null, faite = null;
export async function detailler(g, credit) {
  const u = g.u; const utile = () => STYLES[g.style].sat || g.style === 'atlas'; if (!utile() || g.vue.d > (STYLES[g.style].sat ? 1.1 : 0.12) || g.arretee || sat.coupe) { credit?.(''); return; } const b = g.bornesVue(); if (!b) return;
  const parPx = (b.e - b.o) / g.W, z = Math.max(4, Math.min(sat.max, Math.ceil(Math.log2(360 / 256 / parPx) - 0.25))); if (faite && faite.z >= z && faite.o <= b.o && faite.e >= b.e && faite.s <= b.s && faite.n >= b.n) { credit?.(sat.credit); return; } if (enCours && enCours.z === z && enCours.o <= b.o && enCours.e >= b.e && enCours.s <= b.s && enCours.n >= b.n) return;
  enCours?.stop.abort(); const mx = (b.e - b.o) * 0.12, my = (b.n - b.s) * 0.12, n = 2 ** z, q = (enCours = { z, o: b.o - mx, e: b.e + mx, s: Math.max(-84, b.s - my), n: Math.min(84, b.n + my), stop: new AbortController() }); let x0, x1, y0, y1, zz = z, nn = n; for (;;) { x0 = Math.floor((0.5 + q.o / 360) * nn); x1 = Math.floor((0.5 + q.e / 360) * nn); y0 = Math.floor(versMerc(0, q.n)[1] * nn); y1 = Math.floor(versMerc(0, q.s)[1] * nn); if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 42 || zz <= 4) break; zz--; nn /= 2; }
  const max = Math.min(2048, g.maxTex), k = Math.min((nn * 256) / 360, max / (q.e - q.o)), w = Math.round((q.e - q.o) * k), kh = Math.min(k * 1.6, max / (q.n - q.s)), h = Math.round((q.n - q.s) * kh), c = document.createElement('canvas'), ctx = c.getContext('2d'); c.width = w; c.height = h; const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push([x, y]); let ok = 0;
  await Promise.all(l.map(async ([x, y]) => { try { const i = await tuileSat(zz, x, y, q.stop.signal); if (!i || q.stop.signal.aborted) return; const X0 = ((x / nn - 0.5) * 360 - q.o) * k, X1 = (((x + 1) / nn - 0.5) * 360 - q.o) * k, m = zz < 7 ? 6 : 2; for (let j = 0; j < m; j++) { const a = (q.n - deMerc(0, (y + j / m) / nn)[1]) * kh, d = (q.n - deMerc(0, (y + (j + 1) / m) / nn)[1]) * kh; ctx.drawImage(i, 0, (j / m) * i.height, i.width, i.height / m, X0, a, X1 - X0 + 0.6, d - a + 0.6); } i.close(); ok++; } catch {} }));
  if (q.stop.signal.aborted) return; enCours = null; if (!ok || !utile()) return; const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; g.remplacer('tSatP', t); u.uSatP.value.set(q.o * RAD, q.n * RAD, (q.e - q.o) * RAD, (q.n - q.s) * RAD); faite = { ...q, z: zz >= z ? z : zz }; faite.z = Math.max(faite.z, zz === z ? z : zz); u.uFonduSat.value = 1; g.sale = true; credit?.(sat.credit);
}

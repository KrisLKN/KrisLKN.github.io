// Petites images : planètes, étoiles, objets, constellations dessinées avec leurs traits.
import { h, ico } from './dom.js';
import { vec, comb, norme, croix, pdt, borne } from './maths.js';
import { IDS } from './astres.js';
import { temperature } from './voute.js';
const dossier = new URL('../data/', import.meta.url).href; let planche = null;
export const COUL_OBJET = { galaxie: '#c9b6ff', nebuleuse: '#ff9fb5', planetaire: '#8fe6d8', globulaire: '#ffd98a', ouvert: '#a8d2ff', reste: '#ff9fb5', double: '#dfe7ff', autre: '#a8d2ff' };
// La planche des dessins, à demi-taille : elle sert à toutes les vignettes.
const charger = () => (planche ??= fetch(`${dossier}figures.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { resizeWidth: 1600, resizeHeight: 1440, resizeQuality: 'high' }).catch(() => createImageBitmap(b))).catch((e) => { planche = null; throw e; }));
// Place une étoile dans le carré du dessin, grâce aux trois étoiles repères.
function repere3(c) { const [a, b, d] = c.ancres, M = [a, b, d].map((z) => vec(z[2], z[3])), x = [a[0], b[0], d[0]], y = [a[1], b[1], d[1]], det = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]), P = comb(M[1], 1, M[0], -1), Q = comb(M[2], 1, M[0], -1), S = comb(P, (y[2] - y[0]) / det, Q, -(y[1] - y[0]) / det), T = comb(Q, (x[1] - x[0]) / det, P, -(x[2] - x[0]) / det), n = croix(S, T); return (u) => { const k = pdt(M[0], n) / pdt(u, n), v = comb([u[0] * k, u[1] * k, u[2] * k], 1, M[0], -1), q = croix(T, n), r = croix(n, S); return [x[0] + pdt(v, q) / pdt(S, q), y[0] + pdt(v, r) / pdt(T, r)]; }; }
// Sans dessin : projection simple autour du centre, nord en haut.
function plat(c) { const N = norme(comb([0, 0, 1], 1, c, -c[2])), E = croix(N, c); return (u) => { const k = 2 / (1 + pdt(u, c)); return [-pdt(u, E) * -k, -pdt(u, N) * k]; }; }
export function tracer(toile, cat, k, { figure = false, dessin = true, fond = null, trait = '#8fb8ff', teinte = '#9dbcff' } = {}) {
  const c = figure ? cat.figures[k] : cat.constellations[k], W = toile.width, x = toile.getContext('2d'), avec = !figure && c.ancres, lieu = avec ? repere3(c) : plat(c.u), pts = new Map(c.lignes.flat().map((i) => [i, lieu(cat.u(i))])); if (!avec) for (const p of pts.values()) p[0] = -p[0];
  const L = [...pts.values()], b = [Math.min(...L.map((p) => p[0])), Math.min(...L.map((p) => p[1])), Math.max(...L.map((p) => p[0])), Math.max(...L.map((p) => p[1]))]; if (avec) { b[0] = Math.min(b[0], 0.12); b[1] = Math.min(b[1], 0.12); b[2] = Math.max(b[2], 0.88); b[3] = Math.max(b[3], 0.88); } const m = 0.09, e = ((1 - 2 * m) * W) / Math.max(b[2] - b[0], b[3] - b[1], 1e-6), ox = W / 2 - ((b[0] + b[2]) / 2) * e, oy = W / 2 - ((b[1] + b[3]) / 2) * e, pos = (p) => [ox + p[0] * e, oy + p[1] * e];
  const peindre = (im) => { x.clearRect(0, 0, W, W); x.fillStyle = fond || '#0b1329'; x.fillRect(0, 0, W, W); if (im && avec) { const s = im.width / cat.planche.w, q = cat.planche.cell * s, sx = (c.dessin % cat.planche.col) * q, sy = Math.floor(c.dessin / cat.planche.col) * q; const t = document.createElement('canvas'); t.width = t.height = W; const y = t.getContext('2d'); y.drawImage(im, sx, sy, q, q, ox, oy, e, e); y.globalCompositeOperation = 'multiply'; y.fillStyle = teinte; y.fillRect(ox, oy, e, e); x.globalAlpha = 0.62; x.globalCompositeOperation = 'screen'; x.drawImage(t, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    x.strokeStyle = trait; x.lineWidth = Math.max(1, W / 110); x.lineCap = 'round'; x.globalAlpha = 0.75; for (const l of c.lignes) { x.beginPath(); l.forEach((i, j) => x[j ? 'lineTo' : 'moveTo'](...pos(pts.get(i)))); x.stroke(); } x.globalAlpha = 1; x.fillStyle = '#fff'; for (const [i, p] of pts) { x.beginPath(); x.arc(...pos(p), (W / 100) * borne(3.6 - cat.mag[i] * 0.55, 0.9, 3.8), 0, 7); x.fill(); } };
  peindre(null); if (avec && dessin) charger().then(peindre).catch(() => {}); return toile;
}
const toile = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
export const teinteEtoile = (bv) => { const t = borne(temperature(bv), 2600, 16000) / 100, r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332, g = t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * (t - 60) ** -0.0755, b = t >= 66 ? 255 : 138.5 * Math.log(t - 10) - 305; return `rgb(${[r, g, b].map((v) => Math.round(borne(v, 0, 255))).join(' ')})`; };
// La vignette qui va avec une chose du ciel.
export function miniature(cat, o, { classe = '', px = 110 } = {}) {
  const c = classe ? `.${classe}` : ''; if (o.t === 'astre') return h(`span.mini.astre${c}`, { 'aria-hidden': 'true', style: `background-position:${(IDS.indexOf(o.k) / 8) * 100}% 0` });
  if (o.t === 'etoile') return h(`span.mini${c}`, { 'aria-hidden': 'true', style: `--c:${teinteEtoile(cat.bv[o.k])}` }, h('i.point'));
  if (o.t === 'const' || o.t === 'figure') return h(`span.mini${c}`, { 'aria-hidden': 'true', style: 'background:#0b1329' }, tracer(toile(px), cat, o.k, { figure: o.t === 'figure' }));
  if (o.t === 'objet') { const q = cat.objets[o.k].t; return h(`span.mini${c}`, { 'aria-hidden': 'true', style: `color:${COUL_OBJET[q] || '#a8d2ff'}` }, ico(q === 'galaxie' ? 'galaxie' : q === 'ouvert' || q === 'globulaire' || q === 'autre' ? 'etoile' : 'nuage')); }
  return h(`span.mini${c}`, { 'aria-hidden': 'true' }, ico(o.icone || 'station'));
}

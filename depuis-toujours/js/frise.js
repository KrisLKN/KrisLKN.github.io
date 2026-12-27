// La grande frise : 5 400 ans d'États, comme un fleuve. Chaque ruban est un État ; sa largeur suit sa surface, comparée à celle des autres États du moment.
// Le temps descend sur un téléphone, et va vers la droite sur un écran large. Le fleuve change de matière à chaque époque, comme la Terre.
import { DECOR } from './moteur.js';
import * as Monde from './monde.js';
import * as Fiche from './fiche.js';
import { versX, versAn, arrondir } from './temps.js';
import { largeur, couper } from './noms.js';
import { $, borne, lerp, doux, etat, dit, nombre, dateEcrite, el } from './outils.js';

/* ---------- Les régions : un choix, d'après la place de chaque État sur la carte ---------- */
export const REGIONS = [['Amériques', 'Americas'], ['Europe', 'Europe'], ['Afrique', 'Africa'], ['Proche-Orient', 'Middle East'], ['Steppes', 'Steppes'], ['Asie du Sud', 'South Asia'], ["Asie de l'Est", 'East Asia'], ['Asie du Sud-Est, Océanie', 'Southeast Asia, Oceania']];
export function regionDe(lon, lat) {
  if (lon < -30) return 0; if (lon > 110 && lat < 0) return 7; if (lat < -11 && lon > 100) return 7; if (lon >= 92 && lat < 23.5) return lon > 105 && lat > 21.5 ? 6 : 7; if (lon > 150 && lat < 25) return 7;
  if (lat < 12 && lon < 52) return 2; if (lat < 31.7 && lon < 34.5) return 2; if (lat < 38 && lon < 12 && lon > -20 && !(lat > 36 && lon < -1)) return 2; if (lat < 15.5 && lon < 42) return 2;
  if (lon > 34 && lon < 61 && lat < 41.5) return 3; if (lon > 26.5 && lon <= 34 && lat < 41.8) return 3; if (lon >= 61 && lon < 92 && lat < 35.5) return 5; if (lon < 46 && lat >= 35) return 1; if (lon >= 98 && lat < 43) return 6; if (lon > 122) return 6; return 4;
}

/* ---------- Le calcul du fleuve : pour chaque intervalle de la source, la place de chaque ruban ---------- */
let R = null, filtre = null; const calculs = new Map(); // un calcul pour le monde, un par région
function calculer() {
  if (calculs.has(filtre)) { R = calculs.get(filtre); return; }
  const { dates, phases, noms } = Monde.E, n = dates.length, som = new Map(); for (const p of phases) { const d = (p[2] - p[1] + 1) * Math.sqrt(p[3] + 1), s = som.get(p[0]) || [0, 0, 0]; s[0] += d; s[1] += p[4] * d; s[2] += p[5] * d; som.set(p[0], s); }
  const cles = noms.map((x, i) => { const s = som.get(i); if (!s) return null; const lon = x[5] ?? s[1] / s[0], lat = x[6] ?? s[2] / s[0], r = x[4] ?? regionDe(lon, lat); return { r, k: [lon, lon - lat * .25, -lat + lon * .3, lon - lat * .5, lon, lon - lat * .4, lon - lat * .2, lon][r] }; });
  const ordre = noms.map((_, i) => i).filter((i) => cles[i]).sort((a, b) => cles[a].r - cles[b].r || cles[a].k - cles[b].k || a - b), rang = new Map(ordre.map((x, i) => [x, i])), t = dates.map((d, i) => (d + (dates[i + 1] ?? 2025)) / 2), rubans = new Map(), bords = [];
  dates.forEach((d, i) => {
    const l = new Map(); for (const k of Monde.actifs(d)) { const p = phases[k]; l.set(p[0], (l.get(p[0]) || 0) + p[3]); } const ici = [...l].filter(([e]) => filtre == null || cles[e].r === filtre).map(([e, a]) => [rang.get(e), e, a + 1]).sort((a, b) => a[0] - b[0]);
    let tot = 0; const parRegion = Array(8).fill(0); for (const x of ici) { tot += x[2]; parRegion[cles[x[1]].r]++; } const vides = Math.max(0, parRegion.filter(Boolean).length - 1), ecart = .012, util = 1 - vides * ecart; let s = 0, avant = null; const b = Array(8).fill(null);
    for (const [, e, w] of ici) { const r = cles[e].r; if (avant != null && r !== avant) s += ecart; avant = r; const a = s; s += w / tot * util; b[r] = [b[r]?.[0] ?? a, s]; if (!rubans.has(e)) rubans.set(e, { e, r, i: [], a: [], b: [] }); const q = rubans.get(e); q.i.push(i); q.a.push(a); q.b.push(s); } bords.push({ b, ordre: ici.map((x) => x[1]) });
  });
  // Avant sa naissance et après sa fin, un ruban a une largeur nulle, à la place où il s'insère
  const place = (i, e) => { const o = bords[i]; if (!o) return null; const k = rang.get(e); let s = 0; for (const x of o.ordre) { if (rang.get(x) > k) break; const q = rubans.get(x), j = q.i.indexOf(i); s = q.b[j]; } return s; };
  for (const q of rubans.values()) { const p = []; q.i.forEach((i, j) => { if (j === 0 || q.i[j - 1] !== i - 1) { const s = place(i - 1, q.e); p.push(s == null ? [dates[i], (q.a[j] + q.b[j]) / 2, (q.a[j] + q.b[j]) / 2] : [t[i - 1], s, s]); } p.push([t[i], q.a[j], q.b[j]]); if (j === q.i.length - 1 || q.i[j + 1] !== i + 1) { const s = place(i + 1, q.e); p.push(s == null ? [2026, q.a[j], q.b[j]] : [t[i + 1], s, s, 1]); } }); q.p = p; q.de = dates[q.i[0]]; let m = 0; q.a.forEach((a, j) => { const w = q.b[j] - a; if (w > m) { m = w; q.haut = t[q.i[j]]; } }); q.max = m; q.teinte = noms[q.e][2]; }
  R = { t, rubans: [...rubans.values()].sort((a, b) => b.max - a.max), bords }; calculs.set(filtre, R);
}

/* ---------- Le dessin ---------- */
const toile = el('canvas', { id: 'fleuve-toile', tabindex: '0' }), c = toile.getContext('2d'); $('#fleuve').append(toile); let W = 0, H = 0, D = 1, large = false, pos = 0, zoom = 1, v = 0, sale = true, choisi = null; const HAUT = 62;
const X0 = () => versX(Monde.PREMIERE), LONG = () => (versX(2026) - X0()) * zoom, vue = () => (large ? W : H - HAUT), travers = () => (large ? H - HAUT - 34 : W - 46);
const auTemps = (an) => (versX(an) - X0()) * zoom - pos, anA = (d) => versAn((d + pos) / zoom + X0()), S = (s) => (large ? HAUT + 26 : 42) + s * travers();
const mesurer = () => { const r = toile.getBoundingClientRect(); if (!r.width) return; const a = R && W ? anA(vue() / 2) : null; D = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; large = W > H; toile.width = W * D; toile.height = H * D; if (a != null) pos = auTemps(a) + pos - vue() / 2; limiter(); sale = true; }; new ResizeObserver(mesurer).observe(toile);
const limiter = () => { zoom = borne(zoom, .5, 9); pos = borne(pos, -vue() * .12, Math.max(0, LONG() - vue() * .86)); };
const point = (d, s) => (large ? [d, s] : [s, d + HAUT]);

// Les 12 teintes, dans les couleurs de chaque époque
const TEINTES = {
  tablette: ['#b5533a', '#c98a3c', '#6f7a55', '#8c4a3f', '#d0a45c', '#7d6a4a', '#a8693f', '#5d6b60', '#c57450', '#94803f', '#74503a', '#b98d63'], mosaique: ['#b0361f', '#d69a2c', '#4b7040', '#2a6d80', '#c4745a', '#6a3f55', '#dfc37a', '#1f4a66', '#8f9a56', '#9c5a2a', '#5e8f92', '#7a2c22'],
  enluminure: ['#c02a1f', '#1f4aa0', '#2f8a55', '#e0a820', '#7d3a8c', '#e07a3a', '#3f8fc4', '#9ab03a', '#b03a68', '#2c6f78', '#d95a4a', '#6a5ab8'], gravure: ['#c9808a', '#8fb0b8', '#dcb84a', '#8fa878', '#c98a5a', '#a08ab0', '#d8a0a0', '#7a98b0', '#c4b070', '#a8c0a0', '#b87a6a', '#98a4c0'],
  lithographie: ['#d83c22', '#e8a92f', '#2a3a62', '#7fa178', '#ed7f4c', '#9e3038', '#dcc48e', '#4f7f98', '#c46a2a', '#5a5a80', '#b0c070', '#e06a60'], pellicule: ['#d8d8d4', '#a8a8a4', '#7c7c78', '#c0c0bc', '#5c5c5a', '#929290', '#e6e6e2', '#6c6c6a', '#b4b4b0', '#868684', '#4c4c4a', '#cacac6'],
  quadrichromie: ['#ef3b6e', '#19a7d8', '#ffd21f', '#4fb35a', '#ff8a3c', '#8a5bd0', '#f58ab4', '#1c6fb8', '#b8d432', '#e0453a', '#35c0b0', '#c06ad0'], nuit: ['#ff7a4a', '#4ac8ff', '#ffd04a', '#6ae08a', '#ff5a9a', '#a07aff', '#40e0d0', '#ffa030', '#7ab0ff', '#d0f060', '#ff8a8a', '#c890ff'],
};
const motifs = new Map();
function motif(mat) {
  if (motifs.has(mat)) return motifs.get(mat); const k = document.createElement('canvas'), n = { tablette: 34, mosaique: 11, enluminure: 22, gravure: 5, lithographie: 90, pellicule: 90, quadrichromie: 7, nuit: 26 }[mat] || 16; k.width = k.height = n * 2; const x = k.getContext('2d'); x.scale(2, 2); let g = 7; const h = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  if (mat === 'tablette') { x.fillStyle = 'rgba(50,25,10,.34)'; for (let i = 0; i < 9; i++) { const a = h() * n, b = h() * n, r = h() < .5; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r ? 8 : 2), b + (r ? 1.2 : 0)); x.lineTo(a + (r ? 0 : 1), b + (r ? 2.6 : 8)); x.fill(); } }
  else if (mat === 'mosaique') { x.strokeStyle = 'rgba(35,28,22,.55)'; x.lineWidth = 1.1; x.strokeRect(.5, .5, n, n); x.fillStyle = 'rgba(255,245,220,.10)'; x.fillRect(1, 1, n / 2, n / 2); }
  else if (mat === 'enluminure') { x.fillStyle = 'rgba(255,225,130,.55)'; for (const [a, b] of [[n / 4, n / 4], [3 * n / 4, 3 * n / 4]]) { x.beginPath(); x.arc(a, b, 1.5, 0, 7); x.fill(); } }
  else if (mat === 'gravure') { x.strokeStyle = 'rgba(40,26,16,.30)'; x.lineWidth = .8; x.beginPath(); x.moveTo(0, n / 2); x.lineTo(n, n / 2); x.stroke(); }
  else if (mat === 'lithographie' || mat === 'pellicule') { for (let i = 0; i < 900; i++) { x.fillStyle = h() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.12)'; x.fillRect(h() * n, h() * n, 1.3, 1.3); } }
  else if (mat === 'quadrichromie') { x.fillStyle = 'rgba(255,255,255,.26)'; x.beginPath(); x.arc(n / 2, n / 2, 1.7, 0, 7); x.fill(); }
  else if (mat === 'nuit') { x.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 3; i++) x.fillRect(h() * n, h() * n, 1.1, 1.1); }
  const p = c.createPattern(k, 'repeat'); p.setTransform(new DOMMatrix().scale(.5)); motifs.set(mat, p); return p;
}
const trouver = (p, an) => { let k = p.findIndex((x) => x[0] >= an); if (k < 0) return null; if (k === 0) return p[0][0] === an ? p[0].slice(1, 3) : null; const a = p[k - 1], b = p[k]; if (a[3] && b[1] !== b[2]) return null; const u = doux(0, 1, (an - a[0]) / (b[0] - a[0] || 1)); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
function tracer(q, a0, a1) {
  const p = q.p; c.beginPath(); let k = 0; while (k < p.length - 1 && p[k + 1][0] < a0) k++; let debut = k; const morceaux = []; for (let i = debut; i < p.length; i++) { if (i > debut && p[i - 1][3]) { morceaux.push([debut, i - 1]); debut = i; } if (p[i][0] > a1 || i === p.length - 1) { morceaux.push([debut, i]); break; } }
  for (const [a, b] of morceaux) { if (b <= a) continue; const cote = (j, prem) => { for (let i = j === 1 ? a : b; j === 1 ? i <= b : i >= a; i += j === 1 ? 1 : -1) { const [x, y] = point(auTemps(p[i][0]), S(p[i][j])); if (i === (j === 1 ? a : b)) { if (prem) c.moveTo(x, y); else c.lineTo(x, y); } else { const o = p[i + (j === 1 ? -1 : 1)], [x0, y0] = point(auTemps(o[0]), S(o[j])); if (large) c.bezierCurveTo((x0 + x) / 2, y0, (x0 + x) / 2, y, x, y); else c.bezierCurveTo(x0, (y0 + y) / 2, x, (y0 + y) / 2, x, y); } } }; cote(1, true); cote(2, false); c.closePath(); }
}
function dessiner() {
  if (!W || !R) return; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); const a0 = anA(-30), a1 = anA(vue() + 30), l = etat.langue === 'fr' ? 0 : 1, eps = Monde.EPOQUES.filter((e) => e.periode[1] > Math.max(-3400, a0) && e.periode[0] < a1);
  const vus = R.rubans.filter((q) => q.p[0][0] <= a1 && q.p.at(-1)[0] >= a0);
  for (const ep of eps) {
    const mat = ep.matiere === 'argile' ? 'tablette' : ep.matiere, d = DECOR[mat], x0 = ep.matiere === 'argile' ? -40 : Math.max(-40, auTemps(Math.max(-3400, ep.periode[0]))), x1 = Math.min(vue() + 40, auTemps(ep.periode[1])); c.save(); c.beginPath(); if (large) c.rect(x0, 0, x1 - x0, H); else c.rect(0, x0 + HAUT, W, x1 - x0); c.clip();
    c.fillStyle = d.fond[0]; c.fillRect(0, 0, W, H); c.beginPath(); c.rect(0, HAUT + (large ? 24 : 18), W, H); c.clip(); const T12 = TEINTES[mat] || TEINTES.tablette; for (const q of vus) { tracer(q, a0, a1); c.fillStyle = T12[q.teinte - 1]; c.globalAlpha = choisi != null && choisi !== q.e ? .28 : 1; c.fill(); c.globalAlpha = 1; const gros = q.max * travers(); if (gros < 3) continue; c.lineWidth = gros > 14 ? 1.3 : .6; c.strokeStyle = d.clair ? '#060606' : 'rgba(30,18,10,.72)'; c.stroke(); }
    c.fillStyle = motif(mat); c.beginPath(); for (const b of [0]) { const [xa, ya] = point(x0, S(0)), [xb, yb] = point(x1, S(1)); c.rect(Math.min(xa, xb), Math.min(ya, yb), Math.abs(xb - xa), Math.abs(yb - ya)); } c.fill(); c.restore();
  }
  // Les noms : écrits dans le ruban, à l'endroit visible le plus large
  const pris = []; for (const q of vus) {
    const ici = q.p.filter((p) => p[2] > p[1]), da = Math.max(auTemps(ici[0][0]), 16), db = Math.min(auTemps(ici.at(-1)[0]), vue() - 12); if (db - da < 12) continue; let m = null; for (const p of ici) { const z = auTemps(p[0]); if (z < da - 1 || z > db + 1) continue; const g = Math.min((p[2] - p[1]) * travers(), 260) - Math.abs(z - vue() / 2) * .02; if (!m || g > m.g) m = { g, z }; } const z = m ? borne(m.z, da, db) : (da + db) / 2, s = trouver(q.p, anA(z)); if (!s) continue; const ep = Monde.epoqueDe(anA(z)).matiere, w = (s[1] - s[0]) * travers(), nom = Monde.E.noms[q.e][l], t = couper(nom, ep === 'argile' ? 'tablette' : ep), dispo = db - da;
    const [aw, ah] = large ? [dispo, w] : [w, dispo], n = t.lignes.length; let f = Math.min((aw - 6) / t.w, (ah - 3) / (n * 1.06), 34), tour = false, lignes = t.lignes; const seul = largeur(nom, ep), f2 = Math.min((aw - 6) / seul, ah - 3, 34); if (f2 > f) { f = f2; lignes = [nom]; } if (!large) { const f3 = Math.min((ah - 10) / seul, aw - 3, 26); if (f < 11 && f3 >= 11) { f = f3; tour = true; lignes = [nom]; } } if (f < 11) { if (choisi !== q.e) continue; f = 14; lignes = [nom]; tour = false; }
    const [x, y] = point(z, S((s[0] + s[1]) / 2)), lw = largeur(lignes.length > 1 ? '' : nom, ep) * f || t.w * f, lh = lignes.length * f * 1.06, bw = tour ? lh : lw, bh = tour ? lw : lh, X = borne(x, bw / 2 + 2, W - bw / 2 - 2), b = [X - bw / 2, y - bh / 2, X + bw / 2, y + bh / 2]; if (b[1] < HAUT - 4 || pris.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; pris.push(b);
    const T12 = TEINTES[ep] || TEINTES.tablette, sombre = clarte(T12[q.teinte - 1]) < .52; c.save(); c.translate(X, y); if (tour) c.rotate(-Math.PI / 2); c.font = `400 ${f.toFixed(1)}px ${ep === 'argile' ? 'tablette' : ep}, Texte, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = choisi != null && choisi !== q.e ? .4 : 1; c.fillStyle = sombre ? '#fff8ea' : '#170d07'; c.strokeStyle = sombre ? 'rgba(20,10,5,.55)' : 'rgba(255,250,236,.55)'; c.lineWidth = Math.max(2, f * .16); c.lineJoin = 'round'; lignes.forEach((x2, i) => { const yy = (i - (lignes.length - 1) / 2) * f * 1.04; c.strokeText(x2, 0, yy); c.fillText(x2, 0, yy); }); c.restore();
  }
  axe(eps, l);
  // Le repère du milieu : la date écrite en bas
  const m = vue() / 2; c.fillStyle = '#ff8a30'; if (large) { c.fillRect(m - 1, HAUT + 24, 2, H - HAUT - 24); } else { c.fillRect(0, m + HAUT - 1, 34, 2); c.beginPath(); c.moveTo(34, m + HAUT - 6); c.lineTo(42, m + HAUT); c.lineTo(34, m + HAUT + 6); c.fill(); c.fillRect(W - 4, m + HAUT - 1, 4, 2); }
}
const clarte = (h) => { const n = parseInt(h.slice(1), 16), f = (x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return Math.sqrt(.2126 * f(n >> 16) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255)); };
const ANS = [-3000, -2500, -2000, -1500, -1000, -500, 1, 250, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1550, 1600, 1650, 1700, 1750, 1800, 1820, 1840, 1860, 1880, 1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
function axe(eps, l) {
  // Les années, sur le bord ; le nom de l'époque, au début de chacune
  c.textBaseline = 'middle'; c.lineJoin = 'round'; let der = -1e9; for (const a of ANS) { const z = auTemps(a); if (z < 4 || z > vue()) continue; const d = DECOR[Monde.epoqueDe(a).matiere], enc = d.clair ? '#fff6e6' : '#1d140e', t = a < 0 ? `−${nombre(-a)}` : String(a); c.font = '600 13px Texte, sans-serif'; c.fillStyle = enc; c.textAlign = large ? 'center' : 'right'; const pas = large ? c.measureText(t).width + 12 : 22; if (z - der < pas) continue; der = z; const [x, y] = large ? [z, HAUT + 14] : [36, z + HAUT]; c.fillText(t, x, y); c.globalAlpha = .4; if (large) c.fillRect(z - .5, HAUT + 22, 1, 5); else c.fillRect(37, y - .5, 5, 1); c.globalAlpha = 1; }
}
/* ---------- Le haut de page : les régions, à leur place du moment ---------- */
const bandeau = el('div', { id: 'regions', 'aria-hidden': 'true' }), titre = el('p', { id: 'epoque-frise' }); const choix = el('div', { id: 'choix-region', class: 'puces' }); $('#fleuve').append(titre, bandeau, choix);
function puces() { const l = etat.langue === 'fr' ? 0 : 1; choix.replaceChildren(...[null, 0, 1, 2, 3, 4, 5, 6, 7].map((r) => el('button', { type: 'button', 'aria-pressed': String(filtre === r), onclick: () => { const an = anA(vue() / 2); filtre = r; calculer(); choisi = null; Fiche.fermer(); voir(an); puces(); } }, r == null ? dit(['Le monde', 'The world']) : REGIONS[r][l]))); } const etiq = REGIONS.map(() => { const s = el('span'); bandeau.append(s); return s; });
function regions() {
  const an = arrondir(anA(vue() / 2)), la = anA(large ? vue() - 70 : 30), i = Math.max(0, Monde.E.dates.findLastIndex((d) => d <= la)), b = R.bords[i].b, l = etat.langue === 'fr' ? 0 : 1; const ep = Monde.epoqueDe(an); titre.textContent = `${dateEcrite(an).replace(/^vers |^around /, '')} · ${ep.titre[etat.langue]}`; titre.style.fontFamily = `${ep.matiere}, Texte, serif`;
  bandeau.hidden = filtre != null; etiq.forEach((s, r) => { const q = b[r]; s.textContent = REGIONS[r][l]; if (!q) { s.style.opacity = 0; return; } const w = (q[1] - q[0]) * travers(), m = (S(q[0]) + S(q[1])) / 2; s.style.opacity = s.offsetWidth < w + (large ? 40 : 6) || large && w > 14 ? 1 : 0; if (large) { s.style.transform = `translate(${W - s.offsetWidth - 10}px, ${m - s.offsetHeight / 2}px)`; } else s.style.transform = `translate(${m - s.offsetWidth / 2}px, 0)`; });
}

/* ---------- Gestes ---------- */
const doigts = new Map(); let ecart = 0, bouge = 0, tAvant = 0;
toile.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); toile.setPointerCapture(e.pointerId); if (doigts.size === 1) bouge = 0; else { const [a, b] = [...doigts.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); } v = 0; });
const zoomer = (k, d) => { const a = anA(d); zoom = borne(zoom * k, .5, 9); pos = (versX(a) - X0()) * zoom - d; limiter(); sale = true; };
toile.addEventListener('pointermove', (e) => { const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1], q = large ? dx : dy; bouge += Math.abs(dx) + Math.abs(dy); doigts.set(e.pointerId, [e.clientX, e.clientY]); if (bouge < 6) return; const t = performance.now(); if (doigts.size === 1) { pos -= q; v = borne(-q / Math.max(8, t - tAvant) * 1000, -4200, 4200); tAvant = t; limiter(); sale = true; } else { const [a, b] = [...doigts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart > 0) zoomer(n / ecart, (large ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2 - HAUT)); ecart = n; v = 0; } });
const fin = (e) => { if (!doigts.delete(e.pointerId)) return; if (bouge < 6 && e.type === 'pointerup') toucher(e.clientX, e.clientY); if (performance.now() - tAvant > 90) v = 0; ecart = 0; }; toile.addEventListener('pointerup', fin); toile.addEventListener('pointercancel', fin);
toile.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey) zoomer(Math.exp(-e.deltaY * .008), large ? e.clientX : e.clientY - HAUT); else { pos += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; limiter(); sale = true; } }, { passive: false });
function toucher(x, y) {
  const d = large ? x : y - HAUT, s = ((large ? y : x) - S(0)) / travers(), an = anA(d); let mieux = null; for (const q of R.rubans) { const p = trouver(q.p, an); if (p && s >= p[0] - .004 && s <= p[1] + .004 && (!mieux || p[1] - p[0] < mieux.w)) mieux = { q, w: p[1] - p[0] }; }
  if (!mieux) { Fiche.fermer(); return; } const a = borne(arrondir(an), mieux.q.de, 2026); choisi = mieux.q.e; sale = true; const f = globalThis.film; f.Explorer.ficheEtat(choisi, a, [Fiche.bouton(dit(['Voir sur la Terre', 'See on the Earth']), () => { const id = mieux.q.e; f.aller('explorer', { an: a, etat: id }); history.pushState(null, '', `#/an/${a}`); }, true)], () => { choisi = null; sale = true; });
}

/* ---------- L'écran ---------- */
export async function entrer() { await Monde.chargerEtats(); if (!R) calculer(); puces(); mesurer(); if (!pos) { pos = -vue() * .12; } sale = true; }
export function sortir() { Fiche.fermer(); choisi = null; }
export function avancer(dt) { if (!R) return null; if (!doigts.size && Math.abs(v) > 8) { pos += v * dt; v *= Math.exp(-dt * 2.6); limiter(); sale = true; } if (sale) { sale = false; dessiner(); regions(); const m = Monde.epoqueDe(anA(vue() / 2)).matiere, b = document.body, s = !!DECOR[m].clair; b.dataset.matiere = m; b.classList.toggle('sombre', s); } return null; }
export const habiller = () => { sale = true; }; export const langue = () => { if (R) puces(); sale = true; };
export function touche(e) { const p = { ArrowDown: 90, ArrowRight: 90, ArrowUp: -90, ArrowLeft: -90, PageDown: 600, PageUp: -600 }[e.key]; if (p) { e.preventDefault(); pos += p; limiter(); sale = true; } else if (e.key === '+' || e.key === '-') zoomer(e.key === '+' ? 1.25 : .8, vue() / 2); else if (e.key === 'Escape') Fiche.fermer(); }
export const voir = (an) => { pos = auTemps(an) + pos - vue() / 2; limiter(); sale = true; };

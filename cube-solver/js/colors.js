// Lecture des couleurs : échantillonnage des cases puis classement.
import { COLORS } from './cube-state.js';

export function toLab([r, g, b]) {
  const l = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  r = l(r); g = l(g); b = l(b);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
// La luminosité pèse moins que la teinte : elle varie d'une photo à l'autre.
export const distance = (p, q) => Math.hypot((p[0] - q[0]) * 0.45, p[1] - q[1], p[2] - q[2]);

const REFS = COLORS.map((c) => toLab([1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16))));

export function guess(rgb) {
  const [r, g, b] = rgb, max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < max * 0.28) return 0;
  let h = max === r ? ((g - b) / d) * 60 : max === g ? 120 + ((b - r) / d) * 60 : 240 + ((r - g) / d) * 60;
  if (h < 0) h += 360;
  if (h < 11 || h > 325) return 1;
  if (h < 42) return 4;
  if (h < 75) return 3;
  return h < 172 ? 2 : 5;
}

const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];

// ctx : image carrée de côté size ; grid : part occupée par la grille ; n : cases par côté.
export function sample(ctx, size, grid, n = 3) {
  const cell = (size * grid) / n, start = (size * (1 - grid)) / 2, w = Math.max(4, Math.round(cell * 0.44)), out = [];
  for (let i = 0; i < n * n; i++) {
    const x = Math.round(start + ((i % n) + 0.5) * cell - w / 2);
    const y = Math.round(start + (Math.floor(i / n) + 0.5) * cell - w / 2);
    const { data } = ctx.getImageData(x, y, w, w), ch = [[], [], []];
    for (let p = 0; p < data.length; p += 8) for (let k = 0; k < 3; k++) ch[k].push(data[p + k]);
    out.push(ch.map(median));
  }
  return out;
}

// Affectation de coût minimal (algorithme hongrois), matrice carrée.
function assign(cost) {
  const n = cost.length, u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = Array(n + 1).fill(Infinity), used = Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0]);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = [];
  for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1;
  return out;
}

// shots : 6 photos de n×n couleurs RVB. Chaque couleur est attribuée exactement n×n fois.
// Avec un centre fixe (n impair), il sert de référence et les photos peuvent être dans n'importe quel ordre.
// Sans centre, les photos doivent suivre l'ordre avant, droite, arrière, gauche, dessus, dessous (order).
export function classify(shots, order = [0, 1, 2, 3, 4, 5]) {
  const size = shots[0].length, mid = size % 2 ? (size - 1) / 2 : -1, labs = shots.map((s) => s.map(toLab));
  let faceOf = order, seeds = REFS;
  if (mid >= 0) {
    faceOf = assign(labs.map((s, i) => REFS.map((r, f) => distance(s[mid], r) + (guess(shots[i][mid]) === f ? 0 : 40))));
    seeds = [];
    labs.forEach((s, i) => { seeds[faceOf[i]] = s[mid]; });
  }
  const stickers = [], each = mid >= 0 ? size - 1 : size;
  labs.forEach((s, i) => s.forEach((lab, k) => k !== mid && stickers.push({ lab, i, k })));
  let means = seeds, group = [];
  for (let pass = 0; pass < (size > 25 ? 3 : 6); pass++) {
    group = assign(stickers.map((t) => { const d = means.map((m) => distance(t.lab, m)); return Array.from({ length: each * 6 }, (_, slot) => d[Math.floor(slot / each)]); })).map((slot) => Math.floor(slot / each));
    means = seeds.map((seed, g) => {
      const all = [...(mid >= 0 ? [seed, seed] : []), ...stickers.filter((_, n) => group[n] === g).map((t) => t.lab)];
      return [0, 1, 2].map((k) => all.reduce((sum, l) => sum + l[k], 0) / all.length);
    });
  }
  const state = Array(6 * size);
  if (mid >= 0) shots.forEach((_, i) => { state[faceOf[i] * size + mid] = faceOf[i]; });
  stickers.forEach((t, n) => { state[faceOf[t.i] * size + t.k] = group[n]; });
  return state;
}

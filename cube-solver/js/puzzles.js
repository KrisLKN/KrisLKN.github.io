// Pyraminx, Skewb et Megaminx : un solide, des plans de coupe, et des tours autour d'axes.
// Tout le reste (cases, mouvements) se déduit de la géométrie.
import { extra, COLORS } from './cube-state.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
export const rotate = (v, axis, t) => { const c = Math.cos(t), s = Math.sin(t), x = cross(axis, v), d = dot(axis, v) * (1 - c); return [0, 1, 2].map((i) => v[i] * c + x[i] * s + axis[i] * d); };
// Garde la partie du polygone où normal·x <= d
function clip(poly, normal, d) {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], a = dot(p, normal) - d, b = dot(q, normal) - d;
    if (a <= 1e-9) out.push(p);
    if ((a < -1e-9 && b > 1e-9) || (a > 1e-9 && b < -1e-9)) out.push(add(p, add(q, p, -1), a / (a - b)));
  });
  return out.length > 2 ? out : null;
}
const middle = (poly) => poly.reduce((a, p) => add(a, p, 1 / poly.length), [0, 0, 0]);

// normals : faces du solide ; turns : { nom: { axis, from, order } }, la partie au-delà de from tourne.
function make({ id, label, normals, turns, colors, view, words, scale }) {
  const stickers = [], cuts = Object.values(turns);
  normals.forEach((n, f) => {
    const a = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, a);
    let start = [[-9, -9], [9, -9], [9, 9], [-9, 9]].map(([u, v]) => add(add(n, a, u), b, v));
    normals.forEach((m) => { if (m !== n && start) start = clip(start, m, 1); });
    let parts = [start];
    for (const c of cuts) parts = parts.flatMap((p) => [clip(p, c.axis, c.from), clip(p, c.axis.map((v) => -v), -c.from)]).filter((p) => p && size(p) > 1e-4);
    parts.map((poly) => ({ poly, normal: n, face: f, mid: middle(poly) })).sort((p, q) => q.mid[1] - p.mid[1] || p.mid[0] - q.mid[0]).forEach((p) => stickers.push(p));
  });
  const count = stickers.length, moves = {};
  for (const [base, t] of Object.entries(turns)) {
    const step = (-2 * Math.PI) / t.order, moving = stickers.map((s) => dot(s.mid, t.axis) > t.from);
    const map = stickers.map((s, i) => {
      if (!moving[i]) return i;
      const to = rotate(s.mid, t.axis, step);
      return stickers.findIndex((q) => Math.hypot(...add(q.mid, to, -1)) < 1e-4);
    });
    moves[base] = { ...t, step, moving, map };
  }
  // Une pièce = les cases qui bougent toujours ensemble.
  const groups = new Map();
  stickers.forEach((_, i) => { const k = Object.values(moves).map((m) => +m.moving[i]).join('') + (id === 'megaminx' ? '' : ''); groups.set(k, [...(groups.get(k) || []), i]); });
  const move = (base, times) => {
    const o = turns[base].order;
    times = ((times % o) + o) % o;
    if (times > o / 2) times -= o;
    const n = Math.abs(times);
    return { p: id, base, times, text: base + (n > 1 ? n : '') + (times < 0 ? "'" : '') };
  };
  const puzzle = {
    id, label, colors, view, scale, count, faces: normals.length, stickers, moves, move, pieces: [...groups.values()],
    solved: () => stickers.map((s) => s.face),
    blank: () => Array(count).fill(-1),
    // Table « la case i part en map[i] »
    mapOf(m) {
      const { map, order } = moves[m.base], k = ((m.times % order) + order) % order;
      return map.map((_, i) => { for (let j = 0; j < k; j++) i = map[i]; return i; });
    },
    turn(state, m) { const out = Array(count); this.mapOf(m).forEach((to, i) => { out[to] = state[i]; }); return out; },
    inverse: (m) => move(m.base, -m.times),
    describe(base, times) {
      const o = turns[base].order, n = Math.abs(times);
      return `Tourne ${words(base)} ${{ 3: "d'un tiers de tour", 5: n === 2 ? 'de deux cinquièmes de tour' : "d'un cinquième de tour" }[o]} ${times > 0 ? "dans le sens d'une horloge" : "à l'inverse d'une horloge"}`;
    },
    scramble() {
      const names = Object.keys(turns).filter((b) => id !== 'pyraminx' || b === b.toUpperCase()), out = [], length = { pyraminx: 11, skewb: 11, megaminx: 60 }[id];
      while (out.length < length) {
        const b = names[Math.floor(Math.random() * names.length)], o = turns[b].order;
        if (out.at(-1)?.base !== b) out.push(move(b, 1 + Math.floor(Math.random() * (o - 1))));
      }
      if (id === 'pyraminx') for (const b of 'ulrb') { const t = Math.floor(Math.random() * 3); if (t) out.push(move(b, t)); }
      return out;
    },
    check(state) {
      if (state.includes(-1)) return { ok: false, code: 'vide', bad: [] };
      const each = count / normals.length;
      for (let c = 0; c < normals.length; c++) if (state.filter((x) => x === c).length !== each) return { ok: false, code: 'nombre', bad: [] };
      return { ok: true, code: 'ok', bad: [] };
    },
  };
  extra.set(id, puzzle);
  return puzzle;
}
function size(poly) { let a = [0, 0, 0]; for (let i = 1; i < poly.length - 1; i++) a = add(a, cross(add(poly[i], poly[0], -1), add(poly[i + 1], poly[0], -1))); return Math.hypot(...a); }

const byName = (name) => COLORS.find((c) => c.name === name);

/* Pyraminx : quatre pointes, une face posée en bas, une face devant. */
{
  const s = Math.sqrt(8) / 3, tips = { U: [0, 1, 0], B: [0, -1 / 3, -s] };
  tips.R = rotate(tips.B, tips.U, -2 * Math.PI / 3);
  tips.L = rotate(tips.B, tips.U, 2 * Math.PI / 3);
  const turns = {};
  for (const k in tips) { turns[k] = { axis: tips[k], from: 1 / 3, order: 3 }; turns[k.toLowerCase()] = { axis: tips[k], from: 5 / 3, order: 3 }; }
  const where = { U: 'du haut', L: 'de gauche', R: 'de droite', B: "de l'arrière" };
  make({
    id: 'pyraminx', label: 'Pyraminx', scale: 0.98, view: { yaw: 0.35, pitch: 0.32, lift: 0.5 },
    normals: ['B', 'L', 'R', 'U'].map((k) => tips[k].map((v) => -v)), // avant, droite, gauche, dessous
    colors: ['vert', 'bleu', 'rouge', 'jaune'].map(byName), turns,
    words: (b) => (b === b.toUpperCase() ? `les deux étages ${where[b]}` : `seulement la petite pointe ${where[b.toUpperCase()]}`),
  });
}
/* Skewb : un cube qui tourne autour de ses coins. Le coin haut-droite-avant reste fixe. */
{
  const at = { U: [-1, 1, -1], R: [1, -1, -1], L: [-1, -1, 1], B: [-1, -1, -1] }, turns = {};
  for (const k in at) turns[k] = { axis: unit(at[k]), from: 0, order: 3 };
  const where = { U: 'haut, gauche, arrière', R: 'bas, droite, arrière', L: 'bas, gauche, avant', B: 'bas, gauche, arrière' };
  make({
    id: 'skewb', label: 'Skewb', scale: 1.5, view: { yaw: 0.62, pitch: 0.5, lift: 0 },
    normals: [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]], colors: COLORS, turns,
    words: (b) => `la moitié du cube autour du coin ${where[b]}`,
  });
}
/* Megaminx : douze faces. */
{
  const t = Math.atan(2), ring = (y, turn) => [0, 1, 2, 3, 4].map((k) => { const a = turn + (k * 2 * Math.PI) / 5; return [Math.sin(a) * Math.sin(t), y, Math.cos(a) * Math.sin(t)]; });
  const h = 1 / Math.sqrt(5), normals = [[0, 1, 0], ...ring(h, 0), [0, -1, 0], ...ring(-h, Math.PI)];
  const names = ['U', 'F', 'R', 'BR', 'BL', 'L', 'D', 'B', 'DBL', 'DL', 'DR', 'DBR'], turns = {};
  names.forEach((k, i) => { turns[k] = { axis: normals[i], from: 0.7, order: 5 }; });
  const colors = [byName('blanc'), byName('vert'), { name: 'violet', hex: '#6d2fa0' }, byName('jaune'), byName('bleu'), byName('rouge'),
    { name: 'gris', hex: '#8b8f96' }, { name: 'vert clair', hex: '#8fdc3c' }, { name: 'rose', hex: '#ff8fc0' }, { name: 'beige', hex: '#f3dfa6' }, { name: 'bleu clair', hex: '#6cc6f2' }, byName('orange')];
  const where = { U: 'du dessus', F: 'avant', R: 'avant droite', BR: 'arrière droite', BL: 'arrière gauche', L: 'avant gauche', D: 'du dessous', B: 'arrière basse', DBL: 'basse arrière gauche', DL: 'basse avant gauche', DR: 'basse avant droite', DBR: 'basse arrière droite' };
  make({ id: 'megaminx', label: 'Megaminx', scale: 1.72, view: { yaw: 0.3, pitch: 0.55, lift: 0 }, normals, colors, turns, words: (b) => `la face ${where[b]}` });
}
export const PUZZLES = [...extra.values()];

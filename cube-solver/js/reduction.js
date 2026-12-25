// 4×4 à 7×7 comme les joueurs : centres, puis arêtes, puis le cube se finit comme un 3×3.
import { turn, run, makeMove, moveMap, inverse, inverseAll, simplify, parse, scheme, check, from3, geometry, FACES, EDGES } from './cube-state.js';
import { cycles } from './big-cubes.js';

const NAMES = ['blanc', 'rouge', 'vert', 'jaune', 'orange', 'bleu'];
const kits = new Map();
const permOf = (n, seq) => { const maps = seq.map((m) => moveMap(n, m)), len = 6 * n * n, to = new Int16Array(len); for (let i = 0; i < len; i++) { let at = i; for (const m of maps) at = m[at]; to[i] = at; } return to; };

function kit(n) {
  if (kits.has(n)) return kits.get(n);
  const k2 = n * n, face = (i) => Math.floor(i / k2), half = Math.floor(n / 2), T = [1, -1, 2];
  const outer = [...FACES].flatMap((f) => T.map((t) => makeMove(f, t, n)));
  const slices = [...FACES].flatMap((f) => { const out = []; for (let d = 2; d <= half; d++) for (const t of T) out.push(makeMove(d + f, t, n)); return out; });
  const macro = (seq) => ({ seq, to: permOf(n, seq), cost: seq.length });
  // Centres : tranche, face, retour de la tranche.
  const centre = [...outer, ...slices].map((m) => macro([m]));
  for (const s of slices) for (const f of outer) if (f.axis !== s.axis) centre.push(macro([s, f, inverse(s, n)]));
  // Arêtes : tranche, petite formule qui échange une arête, retour. Les centres restent faits.
  const edge = [], faces = (axis) => [...FACES].filter((f) => makeMove(f, 1, n).axis !== axis), caps = (axis) => [...FACES].filter((f) => makeMove(f, 1, n).axis === axis);
  const solid = Array.from({ length: 6 * k2 }, (_, i) => face(i)), inner = solid.map((_, i) => { const r = Math.floor((i % k2) / n), c = i % n; return r > 0 && c > 0 && r < n - 1 && c < n - 1; });
  const keeps = (to) => { for (let i = 0; i < to.length; i++) if (inner[i] && face(to[i]) !== face(i)) return false; return true; };
  for (const s of slices) {
    const mids = [];
    for (const a of faces(s.axis)) for (const t of [1, -1]) {
      const A = makeMove(a, t, n);
      for (const b of caps(s.axis)) for (const u of T) mids.push([A, makeMove(b, u, n), inverse(A, n)]);
      for (const c of faces(s.axis)) for (const b of caps(s.axis)) for (const u of [1, -1]) if (makeMove(c, 1, n).axis !== A.axis) for (const v of [1, -1]) {
        const C = makeMove(c, v, n), B = makeMove(b, u, n);
        mids.push([A, B, inverse(A, n), C, inverse(A, n), inverse(C, n), A]);
      }
    }
    for (const m of mids) { const x = macro([s, ...m, inverse(s, n)]); if (keeps(x.to)) edge.push(x); }
  }
  // Cases d'arête par emplacement, lues toujours dans le même sens.
  const { facelets, index } = geometry(n), slots = EDGES.map(([a, b]) => {
    const fa = Math.floor(a / 9), fb = Math.floor(b / 9), na = facelets[fa * k2].normal, nb = facelets[fb * k2].normal, out = [];
    facelets.forEach((f, i) => {
      if (face(i) !== fa || f.pos.filter((v) => Math.abs(v) === n - 1).length !== 2) return;
      const j = index.get(f.pos + '|' + nb);
      if (j !== undefined) out.push([i, j]);
    });
    return out;
  });
  const setups = [macro([]), ...outer.map((m) => macro([m]))];
  for (const a of outer) for (const b of outer) if (a.base !== b.base && !(a.axis === b.axis && a.base > b.base)) setups.push(macro([a, b]));
  const parity = [];
  for (let d = 2; d <= half; d++) parity.push(macro(parse(`${d}R2 B2 U2 ${d}L U2 ${d}R' U2 ${d}R U2 F2 ${d}R F2 ${d}L' B2 ${d}R2`, n)));
  // Chaque morceau d'arête a deux « sens de lecture » (h et h + demi) : tables compactes pour aller vite.
  const pairs = slots.flat(), size = pairs.length, reads = [...pairs, ...pairs.map(([i, j]) => [j, i])], at = new Map(reads.map(([i], h) => [i, h]));
  for (const x of [...edge, ...setups, ...parity]) { x.from = new Uint8Array(2 * size); reads.forEach(([i], h) => { x.from[at.get(x.to[i])] = h; }); }
  const out = { outer, centre, edge, setups, parity, face, k2, reads, size };
  kits.set(n, out);
  return out;
}

// Amène les 4 pièces d'une couleur sur leur face, sans défaire les cases protégées.
function gather(s, n, group, f, safe, K) {
  const start = group.cells.filter((c) => s[c] === f).sort((a, b) => a - b), goal = group.cells.filter((c) => K.face(c) === f);
  const allowed = (to) => { for (const c of safe) if (!safe.has(to[c]) || K.face(to[c]) !== K.face(c)) return false; return true; };
  const inOrbit = (x) => group.cells.some((c) => x.to[c] !== c);
  const pool = K.centre.filter((x) => inOrbit(x) && allowed(x.to)), rank = new Map(group.cells.map((c, i) => [c, i]));
  const key = (l) => {
    for (let i = 1; i < 4; i++) for (let j = i; j && l[j] < l[j - 1]; j--) { const t = l[j]; l[j] = l[j - 1]; l[j - 1] = t; }
    return ((rank.get(l[0]) * 24 + rank.get(l[1])) * 24 + rank.get(l[2])) * 24 + rank.get(l[3]);
  };
  // 1. Chemin le plus court avec des mouvements simples.
  const end = key(goal), first = key(start), from = new Map([[first, null]]), cost = new Map([[first, 0]]), buckets = [[start]];
  for (let d = 0; d < Math.min(buckets.length, 22); d++) for (const at of buckets[d] || []) {
    const k = key(at);
    if (cost.get(k) !== d) continue;
    if (k === end) { const out = []; for (let x = from.get(k); x; x = from.get(x[0])) out.unshift(...x[1].seq); return out; }
    for (const x of pool) {
      const to = x.to, next = [to[at[0]], to[at[1]], to[at[2]], to[at[3]]], nk = key(next), nd = d + x.cost;
      if (nd < (cost.get(nk) ?? Infinity)) { cost.set(nk, nd); from.set(nk, [k, x]); (buckets[nd] ??= []).push(next); }
    }
  }
  // 2. Sinon, des cycles de trois cases qui ne touchent à rien d'autre.
  const out = [], want = new Set(group.cells.filter((c) => K.face(c) === f));
  let now = new Set(start);
  for (let guard = 0; guard < 8; guard++) {
    if ([...now].every((c) => want.has(c))) return out;
    let best = null;
    for (const x of group.list) {
      const [a, b, c] = x.cells;
      if ([[a, b], [b, c], [c, a]].some(([i, j]) => safe.has(i) && K.face(i) !== K.face(j))) continue;
      const gain = (now.has(a) && want.has(b)) + (now.has(b) && want.has(c)) + (now.has(c) && want.has(a)) - (now.has(a) && want.has(a)) - (now.has(b) && want.has(b)) - (now.has(c) && want.has(c));
      if (gain > 0 && (!best || gain * 5 - x.seq.length > best.rate)) best = { rate: gain * 5 - x.seq.length, x };
    }
    if (!best) break;
    const [a, b, c] = best.x.cells, to = { [a]: b, [b]: c, [c]: a };
    now = new Set([...now].map((i) => to[i] ?? i));
    out.push(...best.x.seq);
  }
  throw new Error('centres');
}

function pairEdges(s, n, K, wings) {
  const out = [], { size, reads } = K, w = n - 2, view = new Uint8Array(size);
  let tok;
  const read = () => { tok = Uint8Array.from(reads, ([i, j]) => s[i] * 6 + s[j]); };
  // Sur un cube impair, le milieu de l'arête sert de repère ; sinon on compte les morceaux identiques.
  const mid = n % 2 ? (w - 1) / 2 : -1;
  const count = () => {
    let sum = 0;
    if (mid >= 0) { for (let b = 0; b < size; b += w) for (let i = b; i < b + w; i++) if (view[i] === view[b + mid]) sum++; return sum; }
    for (let b = 0; b < size; b += w) {
      let top = 1;
      for (let i = b; i < b + w - top; i++) { let k = 1; for (let j = i + 1; j < b + w; j++) if (view[j] === view[i]) k++; if (k > top) top = k; }
      sum += top;
    }
    return sum;
  };
  const here = () => { read(); for (let h = 0; h < size; h++) view[h] = tok[h]; return count(); };
  const after = (p, x) => { const fp = p.from, fx = x.from; for (let h = 0; h < size; h++) view[h] = tok[fp[fx[h]]]; return count(); };
  const spot = new Map(reads.map(([i], h) => [i, h]));
  const cycleOf = (x, g) => (x.from ? x : Object.assign(x, { cost: x.seq.length, from: (() => {
    const f = Uint8Array.from({ length: 2 * size }, (_, h) => h);
    x.cells.forEach((c, k) => { const d = x.cells[(k + 1) % 3]; f[spot.get(d)] = spot.get(c); f[spot.get(g.mates[g.index.get(d)])] = spot.get(g.mates[g.index.get(c)]); });
    return f;
  })() }));
  const full = size;
  let score = here();
  for (let guard = 0; guard < 80 && score < full; guard++) {
    let best = null;
    const attempt = (list, setups) => {
      for (const p of setups) for (const x of list) {
        const gain = after(p, x) - score;
        if (gain <= 0) continue;
        const rate = gain / (p.cost + x.cost + 1);
        if (!best || rate > best.rate) best = { rate, seq: [...p.seq, ...x.seq] };
      }
    };
    attempt(K.edge, K.setups.slice(0, 19));
    if (!best) { attempt(wings.flatMap((g) => g.list.map((x) => cycleOf(x, g))), K.setups.slice(0, 1)); attempt(K.edge, K.setups.slice(19)); }
    if (!best) attempt(K.parity, K.setups);
    if (!best) {
      // Deux échanges à démêler : un cycle sans perte débloque la suite.
      // de préférence vers une arête dont deux morceaux sont juste retournés : la formule de parité la règle.
      const flipped = () => { let k = 0; for (let b = 0; b < size; b += w) for (let i = b; i < b + w; i++) for (let j = i + 1; j < b + w; j++) if (view[i] !== view[j] && view[i] === (view[j] % 6) * 6 + Math.floor(view[j] / 6)) k++; return k; };
      const all = wings.flatMap((g) => g.list.map((x) => cycleOf(x, g))), marks = all.map((x) => after(K.setups[0], x) * 10 + Math.min(9, flipped())), top = Math.max(...marks);
      const calm = all.filter((_, i) => marks[i] === top);
      best = { seq: calm[(guard * 7919) % calm.length].seq };
    }
    s = run(s, best.seq);
    out.push(...best.seq);
    score = here();
  }
  if (score < full) throw new Error('arêtes');
  return { s, out };
}

// Les tranches doubles d'un 3×3 deviennent « face opposée + cube entier ».
const AS_OUTER = { r: ['L', 1, 'x', 1], l: ['R', 1, 'x', -1], u: ['D', 1, 'y', 1], d: ['U', 1, 'y', -1], f: ['B', 1, 'z', 1], b: ['F', 1, 'z', -1] };
const AS_SLICE = { M: ['R', 1, 'L', -1, 'x', -1], E: ['U', 1, 'D', -1, 'y', -1], S: ['F', -1, 'B', 1, 'z', 1] };
export const lift = (moves, n) => moves.flatMap((m) => {
  const plan = AS_OUTER[m.base] || AS_SLICE[m.base];
  if (!plan) return [makeMove(m.base, m.times, n)];
  const out = [];
  for (let i = 0; i < plan.length; i += 2) out.push(makeMove(plan[i], m.times === 2 ? 2 : m.times * plan[i + 1], n));
  return out;
});

export function reduce(state, solve3) {
  const n = Math.round(Math.sqrt(state.length / 6)), K = kit(n), groups = cycles(n), steps = [];
  const map = scheme(state), colorOf = [];
  map.forEach((f, c) => { colorOf[f] = c; });
  let s = state.map((c) => map[c]);
  const centres = groups.filter((g) => !g.mates), wings = groups.filter((g) => g.mates), safe = new Set();
  // Blanc, jaune, puis les quatre autres faces.
  const order = [0, 3, 2, 1, 5, 4].map((c) => map[c]);
  const NOTES = ['Rassemble les cases de cette couleur sur leur face. Tu peux tout bouger : rien n’est encore fait.', 'La face opposée, sans défaire la première.', 'On garde les centres déjà faits.', 'On garde les centres déjà faits.', 'Il reste deux couleurs à trier.', ''];
  order.forEach((f, k) => {
    // Essaie plusieurs ordres de remplissage et garde le plus court.
    let best = null;
    for (const list of centres.length < 3 ? [centres, [...centres].reverse()] : [centres]) {
      const held = new Set(safe), moves = [];
      let t = s;
      for (const g of list) {
        const seq = gather(t, n, g, f, held, K);
        t = run(t, seq);
        moves.push(...seq);
        g.cells.forEach((c) => K.face(c) === f && held.add(c));
      }
      if (!best || moves.length < best.moves.length) best = { t, moves };
    }
    const { moves } = best;
    s = best.t;
    for (const g of centres) g.cells.forEach((c) => K.face(c) === f && safe.add(c));
    steps.push({ title: `Centre ${NAMES[colorOf[f]]}`, note: NOTES[k], moves });
  });
  const e = pairEdges(s, n, K, wings);
  s = e.s;
  steps.push({ title: 'Arêtes', note: "Les morceaux d'une même arête se rejoignent : une tranche tourne, une arête est échangée, la tranche revient. Les centres restent faits.", moves: e.out });

  // Vue 3×3 du cube : un coin, un morceau d'arête et un centre par emplacement.
  const pick = (i) => (n % 2 ? from3(n, i) : (() => { const at = [0, 1, n - 1], j = i % 9; return Math.floor(i / 9) * n * n + at[Math.floor(j / 3)] * n + at[j % 3]; })());
  const small = () => Array.from({ length: 54 }, (_, i) => s[pick(i)]);
  const inner = (f, t) => Array.from({ length: Math.floor(n / 2) - 1 }, (_, i) => makeMove(`${i + 2}${f}`, t, n));
  const fix = (title, note, seq) => { s = run(s, seq); steps.push({ title, note, moves: seq }); };
  if (n % 2 === 0) {
    if (check(small()).code === 'arete') fix('Parité : une arête retournée', "Ce cas n'existe pas sur un 3×3. Cette longue formule retourne une seule arête.", K.parity.length === 1 ? K.parity[0].seq : K.parity.flatMap((p) => p.seq));
    if (check(small()).code === 'echange') {
      const r = inner('R', 2), u = [makeMove('U', 2, n), ...inner('U', 2)];
      fix('Parité : deux arêtes échangées', "Ce cas n'existe pas sur un 3×3. Cette formule échange deux arêtes face à face.", [...r, makeMove('U', 2, n), ...r, ...u, ...r, ...u]);
    }
  }
  if (!check(small()).ok) throw new Error('réduction');
  const last = solve3(small().map((f) => colorOf[f]));
  last.forEach((x) => steps.push({ title: `Comme un 3×3 : ${/^[A-Z][A-Z\d]/.test(x.title) ? x.title : x.title[0].toLowerCase() + x.title.slice(1)}`, note: x.note, moves: lift(x.moves, n) }));
  return steps.map((x) => ({ ...x, moves: simplify(x.moves, n) })).filter((x) => x.moves.length);
}

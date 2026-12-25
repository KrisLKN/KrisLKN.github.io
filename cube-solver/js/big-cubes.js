// 2×2 : solution la plus courte par recherche des deux côtés.
// 4×4 et plus : coins (et milieux) d'abord, puis arêtes et centres par cycles de trois pièces.
import { solved, turn, run, makeMove, moveMap, inverse, inverseAll, simplify, toLetters, orbits, from3, FACES } from './cube-state.js';

export function solve2(letters) {
  const moves = [...'URF'].flatMap((f) => [1, 2, -1].map((t) => makeMove(f, t, 2)));
  const key = (s) => String.fromCharCode(...s.map((c) => 48 + c));
  const sides = [letters, solved(2)].map((s) => ({ seen: new Map([[key(s), null]]), front: [s] }));
  const trail = (side, k) => { const out = []; for (let x = side.seen.get(k); x; x = side.seen.get(x[0])) out.push(x[1]); return out; };
  const join = (k) => [...trail(sides[0], k).reverse(), ...trail(sides[1], k).map((m) => inverse(m, 2))];
  if (sides[1].seen.has(key(letters))) return [];
  for (let d = 0; d < 12; d++) {
    const i = sides[0].front.length <= sides[1].front.length ? 0 : 1, me = sides[i], other = sides[1 - i], next = [];
    for (const s of me.front) {
      const from = key(s);
      for (const m of moves) {
        const t = turn(s, m), k = key(t);
        if (me.seen.has(k)) continue;
        me.seen.set(k, [from, m]);
        if (other.seen.has(k)) return join(k);
        next.push(t);
      }
    }
    me.front = next;
  }
  throw new Error('2×2');
}

const tables = new Map();
// Pour chaque orbite : tous les cycles de trois cases (a→b→c→a) et la suite de mouvements qui les produit.
export function cycles(n) {
  if (tables.has(n)) return tables.get(n);
  const all = [];
  for (const f of FACES) for (let d = 1; d <= Math.floor(n / 2) + (n % 2 && 'RUF'.includes(f) ? 1 : 0); d++) all.push(d > 1 ? d + f : f);
  const moves = all.flatMap((b) => [1, -1, 2].map((t) => makeMove(b, t, n)));
  const quarterTurns = moves.filter((m) => m.times !== 2), slices = quarterTurns.filter((m) => m.base.length > 1);
  const groups = orbits(n).map((o) => ({ ...o, index: new Map(o.cells.map((c, i) => [c, i])), table: new Map() }));
  const cellsTotal = 6 * n * n, missing = new Set(groups);
  search: for (const a of slices) for (const x of quarterTurns) {
    if (x.base.length > 1 || x.axis === a.axis) continue;
    for (const y of quarterTurns) {
      if (y.axis !== a.axis || y.layers[0] === a.layers[0]) continue;
      const b = [x, y, inverse(x, n)], seq = [a, ...b, inverse(a, n), ...inverseAll(b, n)], maps = seq.map((m) => moveMap(n, m));
      const moved = [], to = {};
      for (let i = 0; i < cellsTotal && moved.length < 7; i++) { let at = i; for (const m of maps) at = m[at]; if (at !== i) { moved.push(i); to[i] = at; } }
      if (moved.length > 6) continue;
      for (const g of missing) {
        const own = moved.filter((i) => g.index.has(i));
        if (own.length !== 3 || moved.length !== (g.mates ? 6 : 3)) continue;
        const [p] = own, q = to[p];
        g.seed = { cells: [p, q, to[q]], seq };
        missing.delete(g);
      }
      if (!missing.size) break search;
    }
  }
  const name = (c) => { const k = c.indexOf(Math.min(...c)); return [c[k], c[(k + 1) % 3], c[(k + 2) % 3]].join(); };
  for (const g of groups) {
    const [a, b, c] = g.seed.cells;
    let level = [{ cells: [a, b, c], seq: g.seed.seq }, { cells: [c, b, a], seq: inverseAll(g.seed.seq, n) }];
    level.forEach((x) => g.table.set(name(x.cells), x));
    while (level.length) {
      const next = [];
      for (const x of level) for (const m of moves) {
        const back = moveMap(n, { ...m, q: -m.q }), cells = x.cells.map((i) => back[i]), k = name(cells);
        if (g.table.has(k)) continue;
        const y = { cells, seq: simplify([m, ...x.seq, inverse(m, n)], n) };
        g.table.set(k, y);
        next.push(y);
      }
      level = next;
    }
    g.list = [...g.table.values()];
  }
  tables.set(n, groups);
  return groups;
}

function fixOrbit(s, g, n) {
  const k2 = n * n, face = (i) => Math.floor(i / k2), out = [], mate = g.mates && new Map(g.cells.map((c, i) => [c, g.mates[i]]));
  const token = mate ? (i) => s[i] * 6 + s[mate.get(i)] : (i) => s[i];
  const goal = mate ? (i) => face(i) * 6 + face(mate.get(i)) : face;
  const goals = new Map(g.cells.map((c) => [c, goal(c)]));
  if (mate) {
    // Parité de l'orbite : un quart de tour de tranche la rétablit.
    const at = new Map(g.cells.map((c, i) => [goals.get(c), i])), perm = g.cells.map((c) => at.get(token(c)));
    let odd = 0;
    perm.forEach((p, i) => { for (let j = 0; j < i; j++) if (perm[j] > p) odd ^= 1; });
    if (odd) {
      for (let d = 2; d <= Math.floor(n / 2); d++) {
        const m = makeMove(d + 'R', 1, n), map = moveMap(n, m);
        if (g.cells.some((c) => map[c] !== c)) { s = turn(s, m); out.push(m); break; }
      }
    }
  }
  for (let guard = 0; guard < 60; guard++) {
    const now = new Map(g.cells.map((c) => [c, token(c)]));
    if (g.cells.every((c) => now.get(c) === goals.get(c))) return { s, out };
    let best = null;
    for (const x of g.list) {
      const [a, b, c] = x.cells, ta = now.get(a), tb = now.get(b), tc = now.get(c), ga = goals.get(a), gb = goals.get(b), gc = goals.get(c);
      const gain = (tc === ga) + (ta === gb) + (tb === gc) - (ta === ga) - (tb === gb) - (tc === gc);
      if (gain <= 0) continue;
      const score = gain * 7 - x.seq.length;
      if (!best || score > best.score) best = { score, x };
    }
    s = run(s, best.x.seq);
    out.push(...best.x.seq);
  }
  throw new Error('orbite');
}

export function solveBig(state, solve3) {
  const n = Math.round(Math.sqrt(state.length / 6)), letters = toLetters(state);
  let s = letters, first;
  if (n % 2) first = solve3(Array.from({ length: 54 }, (_, i) => s[from3(n, i)]));
  else first = solve2(Array.from({ length: 24 }, (_, i) => s[from3(n, Math.floor(i / 4) * 9 + [0, 2, 6, 8][i % 4])]));
  first = first.map((m) => makeMove(m.base, m.times, n));
  s = run(s, first);
  const steps = [{ title: n % 2 ? 'Coins et milieux' : 'Coins', note: n % 2 ? "Le cube se tourne d'abord comme un 3×3 : seules les faces extérieures bougent." : "Le cube se tourne d'abord comme un 2×2 : seules les faces extérieures bougent.", moves: first }];
  const groups = cycles(n), wings = groups.filter((g) => g.mates), centres = groups.filter((g) => !g.mates);
  for (const [kind, title, note] of [[wings, 'Arêtes', 'Trois morceaux d’arête changent de place à chaque série, sans toucher aux coins.'], [centres, 'Centres', 'Trois centres changent de place à chaque série, sans toucher au reste.']])
    kind.forEach((g, i) => {
      const r = fixOrbit(s, g, n);
      s = r.s;
      steps.push({ title: kind.length > 1 ? `${title}, groupe ${i + 1}` : title, note, moves: simplify(r.out, n) });
    });
  return steps.filter((x) => x.moves.length);
}

// Solutions du Pyraminx et du Skewb (les plus courtes) et du Megaminx (étage par étage).
import { extra, run, isSolved } from './cube-state.js';
import './puzzles.js';

const IMPOSSIBLE = new Error('impossible');

// Recherche des deux côtés à la fois, avec les mouvements donnés.
function shortest(p, start, goal, bases, limit) {
  const moves = bases.flatMap((b) => [1, -1].map((t) => p.move(b, t))).map((m) => ({ m, map: p.mapOf(m) }));
  const key = (s) => String.fromCharCode(...s.map((c) => 48 + c)), sides = [start, goal].map((s) => ({ seen: new Map([[key(s), null]]), front: [s] }));
  const trail = (side, k) => { const out = []; for (let x = side.seen.get(k); x; x = side.seen.get(x[0])) out.push(x[1]); return out; };
  if (sides[1].seen.has(key(start))) return [];
  for (let d = 0; d < limit; d++) {
    const me = sides[d % 2], other = sides[1 - (d % 2)], next = [];
    for (const s of me.front) {
      const from = key(s);
      for (const { m, map } of moves) {
        const t = Array(s.length);
        for (let i = 0; i < map.length; i++) t[map[i]] = s[i];
        const k = key(t);
        if (me.seen.has(k)) continue;
        me.seen.set(k, [from, m]);
        if (other.seen.has(k)) return [...trail(sides[0], k).reverse(), ...trail(sides[1], k).map((x) => p.inverse(x))];
        next.push(t);
      }
    }
    me.front = next;
  }
  throw IMPOSSIBLE;
}

function pyraminx(state) {
  const p = extra.get('pyraminx'), names = ['B', 'L', 'R', 'U']; // face i = opposée à la pointe names[i]
  // Sous chaque pointe, la pièce fixe porte trois couleurs : la quatrième est celle de la face opposée.
  const own = (name) => { const big = p.moves[name], small = p.moves[name.toLowerCase()]; return p.stickers.map((_, i) => i).filter((i) => big.moving[i] && !small.moving[i] && names.every((o) => o === name || !p.moves[o].moving[i])); };
  const map = [];
  names.forEach((name, f) => { const c = own(name).map((i) => state[i]), rest = [0, 1, 2, 3].filter((x) => !c.includes(x)); if (rest.length !== 1) throw IMPOSSIBLE; map[rest[0]] = f; });
  if ([0, 1, 2, 3].some((c) => map[c] === undefined)) throw IMPOSSIBLE;
  let s = state.map((c) => map[c]);
  const tips = [];
  for (const name of names) {
    const low = name.toLowerCase(), cells = own(name), tip = p.stickers.map((_, i) => i).filter((i) => p.moves[low].moving[i]);
    const fits = (t) => { const x = t ? p.turn(s, p.move(low, t)) : s; return tip.every((i) => cells.some((j) => p.stickers[j].face === p.stickers[i].face && x[j] === x[i])); };
    const t = [0, 1, -1].find(fits);
    if (t === undefined) throw IMPOSSIBLE;
    if (t) { tips.push(p.move(low, t)); s = p.turn(s, tips.at(-1)); }
  }
  return [
    { title: 'Petites pointes', note: "Chaque pointe tourne seule : aligne-la avec les couleurs juste à côté d'elle.", moves: tips },
    { title: 'Le reste du Pyraminx', note: 'Solution la plus courte pour ce mélange.', moves: shortest(p, s, p.solved(), ['U', 'L', 'R', 'B'], 12) },
  ];
}

function skewb(state) {
  const p = extra.get('skewb'), fixed = p.pieces.find((g) => g.length === 3 && Object.values(p.moves).every((m) => !m.moving[g[0]])), map = [];
  fixed.forEach((i) => { const f = p.stickers[i].face, c = state[i]; map[c] = f; map[(c + 3) % 6] = (f + 3) % 6; });
  if ([0, 1, 2, 3, 4, 5].some((c) => map[c] === undefined)) throw IMPOSSIBLE;
  return [{ title: 'Solution la plus courte', note: '', moves: shortest(p, state.map((c) => map[c]), p.solved(), ['U', 'R', 'L', 'B'], 12) }];
}

/* Megaminx */
let mega = null;
function megaKit() {
  if (mega) return mega;
  const p = extra.get('megaminx'), names = Object.keys(p.moves), n = p.count, maps = new Map(), one = (m) => { if (!maps.has(m.text)) maps.set(m.text, p.mapOf(m)); return maps.get(m.text); };
  const mapOf = (seq) => { const l = seq.map(one), out = Array(n); for (let i = 0; i < n; i++) { let at = i; for (const m of l) at = m[at]; out[i] = at; } return out; };
  const powers = [1, -1, 2, -2], turns = names.flatMap((b) => powers.map((t) => p.move(b, t))), turnMaps = turns.map((m) => p.mapOf(m));
  const pieceOf = []; p.pieces.forEach((g, k) => g.forEach((i) => { pieceOf[i] = k; }));
  const touches = (a, b) => p.pieces.some((g) => g.length === 2 && p.moves[a].moving[g[0]] && p.moves[b].moving[g[0]]);
  const inv = (l) => [...l].reverse().map((m) => p.inverse(m));
  // Petites formules : a, a b a', a b c b' a'
  const macros = [];
  const push = (seq) => macros.push({ seq, map: mapOf(seq), cost: seq.length });
  turns.forEach((m) => push([m]));
  for (const a of turns) for (const b of turns) if (a.base !== b.base && touches(a.base, b.base)) {
    push([a, b, p.inverse(a)]);
    for (const c of turns) if (c.base !== b.base && touches(b.base, c.base)) push([a, b, c, p.inverse(b), p.inverse(a)]);
  }
  // Cycles de trois pièces (coins puis arêtes), étendus par conjugaison.
  const build = (len, seed) => {
    const map = mapOf(seed), moved = map.map((to, i) => (to !== i ? i : -1)).filter((i) => i >= 0 && p.pieces[pieceOf[i]].length === len), a = moved[0], cycle = [a, map[a], map[map[a]]];
    const mates = (i) => p.pieces[pieceOf[i]];
    const name = (c, act) => {
      // act : où va chaque case de la pièce ; on normalise pour ne compter chaque cycle qu'une fois.
      let best = null;
      for (const s of mates(c[0])) { const t = [s, act(s, 0), act(s, 1)]; for (let r = 0; r < 3; r++) { const k = (t[r] * 132 + t[(r + 1) % 3]) * 132 + t[(r + 2) % 3]; if (best === null || k < best.k) best = { k, cells: [t[r], t[(r + 1) % 3], t[(r + 2) % 3]] }; } }
      return best;
    };
    // Ordre tournant des cases d'une pièce, le même partout.
    const orderOf = new Map();
    p.pieces.filter((g) => g.length === len).forEach((g) => {
      const c = g.reduce((v, i) => v.map((x, k) => x + p.stickers[i].mid[k]), [0, 0, 0]), l = [...g];
      if (len === 3) { const [x, y, z] = l.map((i) => p.stickers[i].mid), u = [y[0] - x[0], y[1] - x[1], y[2] - x[2]], v = [z[0] - x[0], z[1] - x[1], z[2] - x[2]]; if ((u[1] * v[2] - u[2] * v[1]) * c[0] + (u[2] * v[0] - u[0] * v[2]) * c[1] + (u[0] * v[1] - u[1] * v[0]) * c[2] < 0) l.reverse(); }
      l.forEach((i, k) => orderOf.set(i, [l, k]));
    });
    const shift = (from, to, s) => { const [l, i] = orderOf.get(from), j = orderOf.get(s)[1], [m, k] = orderOf.get(to); return m[(k + j - i + l.length) % l.length]; };
    const canon = (c) => name(c, (s, k) => shift(c[0], c[k + 1], s));
    const table = new Map();
    let level = [];
    for (const c of [cycle, [cycle[0], cycle[2], cycle[1]]]) { const x = canon(c); x.seed = c === cycle ? seed : inv(seed); table.set(x.k, x); level.push(x); }
    while (level.length) {
      const next = [];
      for (const x of level) turns.forEach((m, t) => {
        const back = turnMaps[turns.findIndex((q) => q.base === m.base && q.times === -m.times)], y = canon(x.cells.map((i) => back[i]));
        if (table.has(y.k)) return;
        y.up = x; y.pre = m; table.set(y.k, y); next.push(y);
      });
      level = next;
    }
    const seq = (x) => (x.seed ? x.seed : tidy(p, [x.pre, ...seq(x.up), p.inverse(x.pre)]));
    const act = (x) => { const to = new Map(); for (const s of mates(x.cells[0])) { const l = [s, shift(x.cells[0], x.cells[1], s), shift(x.cells[0], x.cells[2], s)]; l.forEach((i, k) => to.set(i, l[(k + 1) % 3])); } return to; };
    return { list: [...table.values()].map((x) => ({ x, to: act(x), depth: (() => { let d = 0, y = x; while (y.up) { d++; y = y.up; } return d; })() })), table, canon, seq };
  };
  const word = (t) => t.split(' ').map((w) => { const [, b, k, i] = w.match(/^([A-Z]+)(2?)('?)$/); return p.move(b, (k ? 2 : 1) * (i ? -1 : 1)); });
  mega = { p, macros, pieceOf, build, word, mapOf, inv, turns };
  return mega;
}
export function tidy(p, list) {
  const out = [];
  for (const m of list) {
    if (out.at(-1)?.base === m.base) { const t = p.move(m.base, out.pop().times + m.times); if (t.times) out.push(t); } else out.push(m);
  }
  return out;
}
// Coins : ne déplace que trois coins. Arêtes : déplace trois arêtes et des coins, réglés ensuite.
const SEEDS = { corner: "U R' U' R F R' U R U' F'", edge: "R U R' U'" };

function megaminx(state) {
  const K = megaKit(), { p } = K, centres = p.pieces.filter((g) => g.length === 1), map = [];
  centres.forEach(([i]) => { map[state[i]] = p.stickers[i].face; });
  if (map.filter((x) => x !== undefined).length !== 12) throw IMPOSSIBLE;
  let s = state.map((c) => map[c]);
  const movable = p.pieces.filter((g) => g.length > 1), idOf = (g, t) => g.map((i) => t[i]).sort((a, b) => a - b).join();
  const home = new Map(movable.map((g) => [g.map((i) => p.stickers[i].face).sort((a, b) => a - b).join(), g]));
  if (new Set(movable.map((g) => idOf(g, s))).size !== movable.length || movable.some((g) => !home.has(idOf(g, s)) || home.get(idOf(g, s)).length !== g.length)) throw IMPOSSIBLE;
  // where[i] = case actuelle de l'autocollant qui doit finir en i
  const where = [];
  movable.forEach((g) => { const h = home.get(idOf(g, s)); h.forEach((i) => { where[i] = g.find((j) => s[j] === p.stickers[i].face); }); });
  const height = (g) => Math.max(...g.map((i) => p.stickers[i].mid[1])), low = (g) => g.reduce((a, i) => a + p.stickers[i].mid[1], 0) / g.length;
  const stage = (g) => { const f = g.map((i) => p.stickers[i].face); return f.includes(0) ? (g.length === 2 ? 0 : 1) : f.includes(6) ? 4 : f.every((x) => x < 6) || g.length === 2 && f.some((x) => x < 6) || low(g) > 0 ? 2 : 3; };
  const steps = [['Étoile blanche', 'Les cinq arêtes du dessus, chacune en face de sa couleur.'], ['Face du dessus', 'Les cinq coins du dessus.'], ['Étage du milieu', 'Les pièces descendent une par une, sans défaire ce qui est fait.'], ['Étage du bas', "Il reste moins de place, donc les formules s'allongent."], ['Dernières pièces', "Des cycles de trois pièces terminent les arêtes, puis les coins."]].map(([title, note]) => ({ title, note, moves: [] }));
  const apply = (seq, k) => { const m = K.mapOf(seq); where.forEach((c, i) => { where[i] = m[c]; }); steps[k].moves.push(...seq); };
  const order = [...movable].sort((a, b) => stage(a) - stage(b) || low(b) - low(a) || a.length - b.length), done = new Set();
  let allowed = K.macros;
  for (const g of order) {
    const start = g[0], goal = start, begin = where[start];
    // Chemin le plus court pour cette pièce avec les formules qui laissent tout le fait en place.
    const from = new Map([[begin, null]]), cost = new Map([[begin, 0]]), buckets = [[begin]];
    let found = begin === goal;
    for (let d = 0; d < Math.min(buckets.length, 14) && !found; d++) for (const at of buckets[d] || []) {
      if (cost.get(at) !== d) continue;
      if (at === goal) { found = true; break; }
      for (const x of allowed) { const to = x.map[at], c = d + x.cost; if (c < (cost.get(to) ?? 99)) { cost.set(to, c); from.set(to, [at, x]); (buckets[c] ??= []).push(to); } }
    }
    if (!found) { continue; }
    const seq = [];
    for (let x = from.get(goal); x; x = from.get(x[0])) seq.unshift(...x[1].seq);
    apply(seq, stage(g));
    g.forEach((i) => done.add(i));
    allowed = allowed.filter((x) => g.every((i) => x.map[i] === i));
  }
  for (const len of [2, 3]) {
    const own = movable.filter((g) => g.length === len), bad = () => own.filter((g) => where[g[0]] !== g[0]);
    if (!bad().length) continue;
    const C = (K[len] ??= K.build(len, K.word(len === 3 ? SEEDS.corner : SEEDS.edge)));
    for (let guard = 0; bad().length; guard++) {
      if (guard > 40) throw IMPOSSIBLE;
      const now = new Map(), want = new Map();
      own.flat().forEach((i) => { now.set(where[i], i); });
      let best = null;
      for (const c of C.list) {
        let gain = 0;
        for (const i of [c.x.cells[0], c.x.cells[1], c.x.cells[2]]) gain += (now.get(i) === c.to.get(i)) - (now.get(i) === i);
        const rate = gain * 10 - c.depth * 2 + (gain < 1 ? ((guard * 7919 + c.x.k) % 97) / 100 : 0);
        if (!best || rate > best.rate) best = { rate, c, gain };
      }
      if (best.gain < 1) {
        // Deux pièces tournées sur place : un premier cycle bien choisi, puis un second qui finit tout.
        const b = bad().flat();
        for (const c of C.list) {
          if (c.x.cells.filter((i) => b.includes(i)).length < 2) continue;
          const later = own.filter((g) => (c.to.get(where[g[0]]) ?? where[g[0]]) !== g[0]);
          if (later.length !== 3) continue;
          const i = later[0][0], at = c.to.get(where[i]) ?? where[i], hop = (x) => { const y = now2(x); return y; };
          function now2(cell) { for (const g of own) for (const j of g) if ((c.to.get(where[j]) ?? where[j]) === cell) return j; }
          const cyc = [at, i, hop(i)];
          if (new Set(cyc.map((x) => K.pieceOf[x])).size === 3 && hop(cyc[2]) === at && C.table.has(C.canon(cyc).k)) { best = { c }; break; }
        }
      }
      apply(C.seq(best.c.x), 4);
    }
  }
  return steps.map((x) => ({ ...x, moves: tidy(p, x.moves) }));
}

export function solvePuzzle(id, state) {
  const steps = { pyraminx, skewb, megaminx }[id](state).filter((x) => x.moves.length);
  if (!isSolved(run(state, steps.flatMap((x) => x.moves)))) throw IMPOSSIBLE;
  return steps;
}

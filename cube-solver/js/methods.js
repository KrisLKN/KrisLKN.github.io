// Résolution « humaine » du 3×3 : étage par étage (débutant) ou CFOP (pro).
import { turn, run, parse, parseMove, simplify, moveMap, CORNERS, EDGES, isSolved } from './cube-state.js';
import { OLL, PLL, BEGINNER } from './algorithms.js';

const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5, WHITE = 0, YELLOW = 3;
const AUF = ['', 'U', 'U2', "U'"], YAW = ['', 'y', 'y2', "y'"];
const OUTER = [...'URFDLB'].flatMap((f) => [f, f + "'", f + '2']);
const face = (i) => Math.floor(i / 9);
const D_EDGE = { [R]: 32, [F]: 28, [L]: 30, [B]: 34 };
const SIDE = [R, F, L, B];
// Emplacements du 2e étage : coin (case du bas) et arête
const SLOTS = { FR: { corner: CORNERS[4], edge: EDGES[8] }, FL: { corner: CORNERS[5], edge: EDGES[9] }, BL: { corner: CORNERS[6], edge: EDGES[10] }, BR: { corner: CORNERS[7], edge: EDGES[11] } };
const TRIGGERS = { FR: ["R | R'", "F' | F"], FL: ["L' | L", "F | F'"], BL: ["L | L'", "B' | B"], BR: ["R' | R", "B | B'"] };

class Solver {
  constructor(state) { this.s = state; this.steps = []; }
  centre(f) { return this.s[f * 9 + 4]; }
  ok(cells) { return cells.every((i) => this.s[i] === this.centre(face(i))); }
  step(title, note) { this.steps.push({ title, note, moves: [] }); }
  do(text) {
    const m = parse(text);
    this.s = run(this.s, m);
    this.steps.at(-1).moves.push(...m);
  }
  // Case où se trouve la couleur a de la pièce portant exactement ces couleurs
  find(list, a, ...others) {
    for (const p of list) {
      const c = p.map((i) => this.s[i]);
      if (c.includes(a) && others.every((o) => c.includes(o))) return p[c.indexOf(a)];
    }
  }
  slotDone(k) { return this.ok(SLOTS[k].corner) && this.ok(SLOTS[k].edge); }
  bestYaw(test) {
    const v = YAW.find((y) => test(run(this.s, parse(y))));
    if (v) this.do(v);
    return v !== undefined;
  }

  whiteDown() {
    const way = ['', 'z2', 'x', "x'", 'z', "z'"].find((t) => run(this.s, parse(t))[D * 9 + 4] === WHITE);
    if (way) { this.step('Place ton cube', 'Le centre blanc doit être dessous et le centre jaune dessus.'); this.do(way); }
  }

  // Recherche en largeur : amène des cases suivies (starts) à leurs cibles (goals).
  reach(starts, goals, macros) {
    const goal = goals.join(), seen = new Map([[starts.join(), null]]);
    if (starts.join() === goal) return [];
    const buckets = [[starts]], cost = new Map([[starts.join(), 0]]);
    for (let d = 0; d < buckets.length; d++) for (const at of buckets[d] || []) {
      const key = at.join();
      if (cost.get(key) !== d) continue;
      if (key === goal) {
        const out = [];
        for (let k = key; seen.get(k); k = seen.get(k)[0]) out.unshift(seen.get(k)[1]);
        return out;
      }
      for (const m of macros) {
        const next = at.map((i) => m.map[i]), nk = next.join(), nd = d + m.cost;
        if (nd < (cost.get(nk) ?? Infinity)) { cost.set(nk, nd); seen.set(nk, [key, m.text]); (buckets[nd] ??= []).push(next); }
      }
    }
    return null;
  }

  cross(together) {
    const target = () => SIDE.map((f) => ({ c: this.centre(f), goal: D_EDGE[f] }));
    if (together) {
      this.step('Croix blanche', 'Les quatre arêtes blanches sont placées en une seule fois.');
      const t = target();
      this.do(this.reach(t.map((e) => this.find(EDGES, WHITE, e.c)), t.map((e) => e.goal), SINGLE).join(' '));
      return;
    }
    this.step('Croix blanche', 'Place les quatre arêtes blanches autour du centre blanc, chacune en face de son centre de couleur.');
    const done = [], t = target();
    let left = t.filter((e) => this.find(EDGES, WHITE, e.c) !== e.goal || !done.push(e));
    while (left.length) {
      const best = left.map((e) => {
        const all = [...done, e];
        return { e, path: this.reach(all.map((x) => this.find(EDGES, WHITE, x.c)), all.map((x) => x.goal), SINGLE) };
      }).sort((a, b) => a.path.length - b.path.length)[0];
      this.do(best.path.join(' '));
      done.push(best.e);
      left = left.filter((e) => e !== best.e);
    }
  }

  firstLayer() {
    this.step('Première couronne', "Amène un coin blanc au-dessus de sa place, devant à droite, puis répète R U R' U' jusqu'à ce qu'il soit bien rangé.");
    for (let guard = 0; guard < 12; guard++) {
      const todo = Object.keys(SLOTS).filter((k) => !this.ok(SLOTS[k].corner));
      if (!todo.length) return;
      const where = todo.map((k) => {
        const [, a, b] = SLOTS[k].corner.map((i) => this.centre(face(i)));
        return { colors: [a, b], at: this.find(CORNERS, WHITE, a, b) };
      });
      const inTop = (i) => CORNERS.slice(0, 4).some((c) => c.includes(i));
      const pick = where.find((w) => inTop(w.at));
      if (!pick) {
        const slot = CORNERS.find((c) => c.includes(where[0].at)).map((i) => this.s[i]).join();
        this.bestYaw((s) => CORNERS[4].map((i) => s[i]).join() === slot);
        this.do(BEGINNER.corner);
        continue;
      }
      this.bestYaw((s) => pick.colors.includes(s[R * 9 + 4]) && pick.colors.includes(s[F * 9 + 4]));
      const auf = AUF.find((u) => CORNERS[0].every((i) => [WHITE, ...pick.colors].includes(run(this.s, parse(u))[i])));
      if (auf) this.do(auf);
      while (!this.ok(CORNERS[4])) this.do(BEGINNER.corner);
    }
    throw new Error('première couronne');
  }

  secondLayer() {
    this.step('Deuxième couronne', "Trouve en haut une arête sans jaune, aligne-la avec son centre devant toi, puis envoie-la à droite ou à gauche.");
    for (let guard = 0; guard < 14; guard++) {
      if (Object.values(SLOTS).every((k) => this.ok(k.edge))) return;
      const free = EDGES.slice(0, 4).find((e) => e.every((i) => this.s[i] !== YELLOW));
      if (!free) {
        const bad = Object.values(SLOTS).find((k) => !this.ok(k.edge) && k.edge.every((i) => this.s[i] !== YELLOW)).edge.map((i) => this.s[i]);
        this.bestYaw((s) => bad.every((c) => EDGES[8].some((i) => s[i] === c)));
        this.do(BEGINNER.right);
        continue;
      }
      const top = this.s[free[0]], side = this.s[free[1]];
      this.bestYaw((s) => s[F * 9 + 4] === side);
      const auf = AUF.find((u) => { const s = run(this.s, parse(u)); return s[7] === top && s[19] === side; });
      if (auf) this.do(auf);
      this.do(top === this.centre(R) ? BEGINNER.right : BEGINNER.left);
    }
    throw new Error('deuxième couronne');
  }

  // Répète « U éventuel + formule » jusqu'au but, avec le moins de répétitions possible.
  repeat(alg, goal, max) {
    let level = [{ s: this.s, path: '' }];
    for (let k = 0; k <= max; k++) {
      const hit = level.find((x) => goal(x.s));
      if (hit) return hit.path.trim() && this.do(hit.path);
      level = level.flatMap((x) => AUF.map((u) => ({ s: run(x.s, parse(u + ' ' + alg)), path: x.path + ' ' + u + ' ' + alg })));
    }
    throw new Error('dernière couronne');
  }

  beginnerTop() {
    const yellow = (cells) => (s) => cells.every((i) => s[i] === YELLOW);
    this.step('Croix jaune', "Répète F R U R' U' F' en plaçant la ligne à l'horizontale, ou l'angle derrière à gauche.");
    this.repeat(BEGINNER.cross, yellow([1, 3, 5, 7]), 3);
    this.step('Face jaune', "Répète R U R' U R U2 R' jusqu'à ce que tout le dessus soit jaune.");
    this.repeat(BEGINNER.face, yellow([0, 1, 2, 3, 5, 6, 7, 8]), 3);
    this.step('Coins de la dernière couronne', 'La formule échange trois coins. Répète-la si les coins ne sont pas encore tous bien placés.');
    this.repeat(BEGINNER.corners, (s) => [9, 18, 36, 45].every((i) => s[i] === s[i + 2]), 2);
    this.step('Arêtes de la dernière couronne', 'La formule fait tourner trois arêtes. Termine en alignant le dessus.');
    this.repeat(BEGINNER.edges, (s) => [9, 18, 36, 45].every((i) => s[i] === s[i + 1] && s[i] === s[i + 2]), 2);
    this.align();
  }
  align() {
    const u = AUF.find((a) => isSolved(run(this.s, parse(a))));
    if (u) this.do(u);
  }

  f2l() {
    for (let n = 1; n < 5; n++) {
      const options = [];
      for (const y of YAW) {
        const s = new Solver(run(this.s, parse(y)));
        if (s.slotDone('FR')) continue;
        const path = s.pair();
        if (path) options.push({ y, path, cost: path.join(' ').split(' ').length + (y ? 1 : 0) });
      }
      if (!options.length) return;
      const best = options.sort((a, b) => a.cost - b.cost)[0];
      this.step(`F2L, paire ${n}`, 'Un coin blanc et son arête entrent ensemble dans leur emplacement, devant à droite.');
      if (best.y) this.do(best.y);
      this.do(best.path.join(' '));
    }
  }
  pair() {
    const r = this.centre(R), f = this.centre(F);
    const macros = AUF.slice(1).map((u) => macro(u));
    for (const k in SLOTS) if (!this.slotDone(k)) macros.push(...TRIGGER_MACROS[k]);
    return this.reach([this.find(CORNERS, WHITE, r, f), this.find(EDGES, f, r)], [29, 23], macros);
  }

  proTop() {
    for (const [set, title, goal] of [[OLL, 'orientation du dessus', (s) => s.slice(0, 9).every((c) => c === YELLOW)], [PLL, 'permutation du dessus', (s) => AUF.some((a) => isSolved(run(s, parse(a))))]]) {
      if (!goal(this.s)) {
        let hit;
        for (const u of AUF) for (const c of set) if (!hit && goal(run(this.s, parse(u + ' ' + c.alg)))) hit = { u, c };
        this.step(hit.c.name, `Une seule formule règle l'${title}.`.replace("l'permutation", 'la permutation'));
        this.do(hit.u + ' ' + hit.c.alg);
      }
    }
    if (!isSolved(this.s)) {
      if (!this.steps.length) this.step('Alignement', 'Aligne le dessus.');
      this.align();
    }
  }
}

function macro(text) {
  const list = parse(text), map = Array.from({ length: 54 }, (_, i) => list.reduce((at, m) => moveMap(3, m)[at], i));
  return { text, map, cost: list.length };
}
const SINGLE = OUTER.map(macro);
const TRIGGER_MACROS = Object.fromEntries(Object.entries(TRIGGERS).map(([k, t]) => [k, t.flatMap((x) => ['U', "U'", 'U2'].map((u) => macro(x.replace('|', u))))]));

export function solveMethod(state, method) {
  const s = new Solver(state);
  s.whiteDown();
  if (method === 'pro') { s.cross(true); s.f2l(); s.proTop(); }
  else { s.cross(false); s.firstLayer(); s.secondLayer(); s.beginnerTop(); }
  return s.steps.map((x) => ({ ...x, moves: simplify(x.moves) })).filter((x) => x.moves.length);
}

// Les 41 cas F2L : toutes les positions de la paire (dessus ou emplacement avant-droit), à un tour du dessus près.
export function f2lCases() {
  const base = run(solvedYellow(), []), cases = [], seen = new Set();
  const spots = (list, own) => [...list.slice(0, 4), own].flat();
  const uMap = moveMap(3, parseMove('U'));
  const macros = [...AUF.slice(1).map(macro), ...TRIGGER_MACROS.FR];
  const solver = new Solver(base);
  for (const c of spots(CORNERS, CORNERS[4])) for (const e of spots(EDGES, EDGES[8])) {
    if (c === 29 && e === 23) continue;
    if (seen.has(c + ',' + e)) continue;
    let options = [], a = c, b = e;
    for (let k = 0; k < 4; k++) {
      seen.add(a + ',' + b);
      options.push(solver.reach([a, b], [29, 23], macros));
      a = uMap[a]; b = uMap[b];
    }
    options = options.filter(Boolean).map((p) => simplify(parse(p.join(' '))).map((m) => m.text).join(' ')).sort((x, y) => x.split(' ').length - y.split(' ').length);
    cases.push({ name: `F2L ${cases.length + 1}`, alg: options[0], top: [c, e].filter((i) => ![29, 26, 15, 23, 12].includes(i)).length });
  }
  return cases;
}
export const solvedYellow = () => turn(Array.from({ length: 54 }, (_, i) => face(i)), parseMove('z2'));

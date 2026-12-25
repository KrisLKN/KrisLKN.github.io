// État logique d'un cube N×N×N : 6 faces dans l'ordre U R F D L B, lues ligne par ligne.
// Une couleur est un indice de 0 à 5 ; -1 = case vide.
// Les positions sont des entiers de -(N-1) à N-1, de 2 en 2.
export const FACES = 'URFDLB';
export const COLORS = [
  { name: 'blanc', hex: '#f6f6f3' },
  { name: 'rouge', hex: '#c8102e' },
  { name: 'vert', hex: '#00a34e' },
  { name: 'jaune', hex: '#ffd500' },
  { name: 'orange', hex: '#ff7a00' },
  { name: 'bleu', hex: '#0a4fd0' },
];
// Autres casse-têtes (puzzles.js) : repérés par leur nom, ou par leur nombre de cases.
export const extra = new Map();
const other = (state) => { for (const p of extra.values()) if (p.count === state.length) return p; };
export const paletteOf = (state) => other(state)?.colors ?? COLORS;
const AXIS = [1, 0, 2, 1, 0, 2];
const SIGN = [1, 1, 1, -1, -1, -1];
export const sizeOf = (state) => other(state)?.id ?? Math.round(Math.sqrt(state.length / 6));

const PLACE = [
  (r, c, m) => [c, m, r], (r, c, m) => [m, -r, -c], (r, c, m) => [c, -r, m],
  (r, c, m) => [c, -m, -r], (r, c, m) => [-m, -r, c], (r, c, m) => [-c, -r, -m],
];
const geometries = new Map();
export function geometry(n) {
  if (!geometries.has(n)) {
    const facelets = [], m = n - 1;
    for (let f = 0; f < 6; f++) for (let i = 0; i < n * n; i++) {
      const normal = [0, 0, 0];
      normal[AXIS[f]] = SIGN[f];
      const pos = PLACE[f](2 * Math.floor(i / n) - m, 2 * (i % n) - m, m).map((v) => v || 0);
      facelets.push({ pos, normal });
    }
    geometries.set(n, { facelets, index: new Map(facelets.map((f, i) => [f.pos + '|' + f.normal, i])), maps: new Map() });
  }
  return geometries.get(n);
}

// Quart de tour positif (règle de la main droite) autour de l'axe a.
function quarter(v, a) {
  const b = (a + 1) % 3, c = (a + 2) % 3, out = [...v];
  out[b] = -v[c] || 0;
  out[c] = v[b];
  return out;
}

export const solved = (n = 3) => extra.get(n)?.solved() ?? Array.from({ length: 6 * n * n }, (_, i) => Math.floor(i / (n * n)));
export function blank(n = 3) {
  if (extra.has(n)) return extra.get(n).blank();
  const s = Array(6 * n * n).fill(-1);
  if (n % 2) for (let f = 0; f < 6; f++) s[f * n * n + (n * n - 1) / 2] = f;
  return s;
}
export const isCentre = (n, i) => !extra.has(n) && n % 2 === 1 && i % (n * n) === (n * n - 1) / 2;
export function isSolved(s) {
  const k = s.length / (other(s)?.faces ?? 6);
  return s.every((c, i) => c >= 0 && c === s[Math.floor(i / k) * k]);
}

// Table « la case i part en map[i] » pour un tour { axis, layers, q }.
export function moveMap(n, { axis, layers, q }) {
  const g = geometry(n), t = ((q % 4) + 4) % 4, key = axis + ':' + layers + ':' + t;
  if (!g.maps.has(key)) g.maps.set(key, g.facelets.map((f, i) => {
    if (!layers.includes(f.pos[axis])) return i;
    let p = f.pos, m = f.normal;
    for (let k = 0; k < t; k++) { p = quarter(p, axis); m = quarter(m, axis); }
    return g.index.get(p + '|' + m);
  }));
  return g.maps.get(key);
}
export function turn(state, move) {
  if (move.p) return extra.get(move.p).turn(state, move);
  const map = moveMap(sizeOf(state), move), out = Array(state.length);
  for (let i = 0; i < map.length; i++) out[map[i]] = state[i];
  return out;
}
export const run = (state, moves) => moves.reduce(turn, state);

/* Notation : R U F L D B, ' et 2, tranches M E S et 2R 3R…, doubles r u f…, cube entier x y z */
const LIKE = { M: 'L', E: 'D', S: 'F', x: 'R', y: 'U', z: 'F' };
export function makeMove(base, times, n = 3) {
  const letter = base.at(-1), depth = base.length > 1 ? +base[0] : 1;
  const f = FACES.indexOf((LIKE[letter] || letter).toUpperCase()), s = SIGN[f], m = n - 1;
  let layers = [s * (m - 2 * (depth - 1))];
  if ('xyz'.includes(letter)) layers = Array.from({ length: n }, (_, k) => 2 * k - m);
  else if ('MES'.includes(letter)) layers = [0];
  else if (letter !== letter.toUpperCase()) layers.push(s * (m - 2));
  return { base, times, text: base + (times === 2 ? '2' : times < 0 ? "'" : ''), axis: AXIS[f], layers, q: -s * times };
}
export const parseMove = (t, n = 3) => makeMove(t.replace(/(?<=\D)['2]+$/, ''), /\D2/.test(t) ? 2 : t.endsWith("'") ? -1 : 1, n);
export const parse = (text, n = 3) => text.trim().split(/\s+/).filter(Boolean).map((t) => parseMove(t, n));
export const inverse = (m, n = 3) => (m.p ? extra.get(m.p).inverse(m) : m.base ? makeMove(m.base, m.times === 2 ? 2 : -m.times, n) : { ...m, q: -m.q });
export const inverseAll = (list, n = 3) => [...list].reverse().map((m) => inverse(m, n));

// Fusionne « U U » en « U2 », supprime « U U' ».
export function simplify(list, n = 3) {
  const out = [];
  for (const m of list) {
    const last = out.at(-1);
    if (last?.base === m.base) {
      out.pop();
      const t = (last.times + m.times + 8) % 4;
      if (t) out.push(makeMove(m.base, t === 3 ? -1 : t, n));
    } else out.push(m);
  }
  return out;
}

export function randomScramble(n = 3, length = [0, 0, 11, 22, 40, 50, 60, 70][n]) {
  if (extra.has(n)) return extra.get(n).scramble();
  const list = [], bases = [];
  for (const f of FACES) for (let d = 1; d <= Math.floor(n / 2); d++) bases.push(d > 1 ? d + f : f);
  while (list.length < length) {
    const m = makeMove(bases[Math.floor(Math.random() * bases.length)], [1, 2, -1][Math.floor(Math.random() * 3)], n);
    if (list.at(-1)?.axis !== m.axis) list.push(m);
  }
  return list;
}

const WAY = {
  U: ['la rangée du haut', 'vers la gauche', 'vers la droite'], D: ['la rangée du bas', 'vers la droite', 'vers la gauche'],
  R: ['la colonne de droite', 'vers le haut', 'vers le bas'], L: ['la colonne de gauche', 'vers le bas', 'vers le haut'],
  F: ['la face avant', "dans le sens d'une horloge", "à l'inverse d'une horloge"], B: ['la face arrière', 'bord haut vers la gauche', 'bord haut vers la droite'],
};
const SLICE = {
  M: 'la colonne du milieu', E: 'la rangée du milieu', S: "la tranche entre l'avant et l'arrière",
  r: 'les deux colonnes de droite', l: 'les deux colonnes de gauche', u: 'les deux rangées du haut', d: 'les deux rangées du bas',
  f: "les deux tranches de l'avant", b: "les deux tranches de l'arrière", x: 'tout le cube', y: 'tout le cube', z: 'tout le cube',
};
const FROM = { U: 'le haut', D: 'le bas', R: 'la droite', L: 'la gauche', F: "l'avant", B: "l'arrière" };
export function describe({ base, times, p }) {
  if (p) return extra.get(p).describe(base, times);
  const letter = base.at(-1), way = WAY[(LIKE[letter] || letter).toUpperCase()];
  const what = base.length > 1 ? `la tranche ${base[0]} depuis ${FROM[letter]}` : SLICE[letter] || way[0];
  return `Tourne ${what} ${times === 2 ? "d'un demi-tour" : way[times < 0 ? 2 : 1]}`;
}

/* Pièces du 3×3, en indices de cases */
export const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
export const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
const face3 = (i) => Math.floor(i / 9);
const C_ID = new Map(), E_ID = new Map();
CORNERS.forEach((c, j) => { for (let o = 0; o < 3; o++) C_ID.set([0, 1, 2].map((k) => face3(c[(k + 3 - o) % 3])).join(''), [j, o]); });
EDGES.forEach((e, j) => { E_ID.set('' + face3(e[0]) + face3(e[1]), [j, 0]); E_ID.set('' + face3(e[1]) + face3(e[0]), [j, 1]); });

// Case du 3×3 -> case équivalente du N×N (coins, milieux d'arêtes, centres)
export function from3(n, i) {
  const at = [0, (n - 1) / 2, n - 1], k = i % 9;
  return face3(i) * n * n + at[Math.floor(k / 3)] * n + at[k % 3];
}
const cache = new Map();
function pieces(n) {
  if (!cache.has(n)) cache.set(n, { corners: CORNERS.map((c) => c.map((i) => from3(n, i))), edges: n % 2 ? EDGES.map((e) => e.map((i) => from3(n, i))) : [], orbits: n > 3 ? orbits(n) : [] });
  return cache.get(n);
}

// Orbites des grands cubes : ailes (avec leur seconde case) et centres mobiles, 24 cases chacune.
export function orbits(n) {
  const { facelets, index } = geometry(n), seen = new Set(), out = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) if (n % 2 || (j % 2 === 0 && j !== 4)) seen.add(from3(n, i * 9 + j));
  if (n % 2 === 0) seen.forEach((v) => Number.isInteger(v) || seen.delete(v));
  const turns = [];
  for (let axis = 0; axis < 3; axis++) for (let l = 1 - n; l < n; l += 2) turns.push(moveMap(n, { axis, layers: [l], q: 1 }));
  const mate = (i) => {
    const { pos, normal } = facelets[i];
    for (let a = 0; a < 3; a++) if (!normal[a] && Math.abs(pos[a]) === n - 1) {
      const other = [0, 0, 0];
      other[a] = Math.sign(pos[a]);
      return index.get(pos + '|' + other);
    }
    return -1;
  };
  for (let i = 0; i < facelets.length; i++) {
    if (seen.has(i)) continue;
    const cells = [i];
    seen.add(i);
    for (const c of cells) for (const t of turns) if (!seen.has(t[c])) { seen.add(t[c]); cells.push(t[c]); }
    const wing = mate(i) >= 0;
    if (wing) cells.forEach((c) => seen.add(mate(c)));
    out.push({ cells, mates: wing ? cells.map(mate) : null });
  }
  return out;
}

function oddPermutation(p) {
  let odd = 0;
  for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (p[j] > p[i]) odd ^= 1;
  return odd;
}

// Couleur -> face, d'après les centres, ou d'après le coin arrière-bas-gauche si le cube n'en a pas.
export function scheme(state) {
  const n = sizeOf(state), map = [];
  if (n % 2) { for (let f = 0; f < 6; f++) map[state[from3(n, f * 9 + 4)]] = f; return map; }
  pieces(n).corners[6].forEach((i, k) => { const f = [3, 5, 4][k], c = state[i]; map[c] = f; map[(c + 3) % 6] = (f + 3) % 6; });
  return map;
}
export const toLetters = (state) => { const map = scheme(state); return state.map((c) => map[c] ?? -1); };

// { ok, code, bad } — bad = cases des pièces impossibles ou en double
export function check(state, cornersOnly = false) {
  if (other(state)) return other(state).check(state);
  const n = sizeOf(state), set = pieces(n);
  if (!cornersOnly) {
    if (state.includes(-1)) return { ok: false, code: 'vide', bad: [] };
    const counts = Array(6).fill(0);
    state.forEach((c) => counts[c]++);
    if (counts.some((k) => k !== n * n)) return { ok: false, code: 'nombre', bad: [] };
  }
  const map = scheme(state), bad = [];
  const read = (cells, ids, mod) => {
    const seen = new Map(), perm = [];
    let sum = 0;
    for (const cell of cells) {
      const hit = ids.get(cell.map((i) => map[state[i]]).join(''));
      if (!hit) { bad.push(...cell); continue; }
      if (seen.has(hit[0])) bad.push(...cell, ...seen.get(hit[0]));
      seen.set(hit[0], cell);
      perm.push(hit[0]);
      sum += hit[1];
    }
    return { perm, rest: sum % mod };
  };
  const c = read(set.corners, C_ID, 3);
  if (cornersOnly) return { ok: !bad.length && !c.rest };
  const e = read(set.edges, E_ID, 2);
  let centres = false;
  for (const { cells, mates } of set.orbits) {
    const seen = new Map();
    cells.forEach((i, k) => {
      const key = mates ? map[state[i]] + '' + map[state[mates[k]]] : map[state[i]];
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push(...(mates ? [i, mates[k]] : [i]));
    });
    for (const [key, list] of seen) {
      if (mates && (!E_ID.has(key) || list.length > 2)) bad.push(...list);
      if (!mates && list.length !== 4) centres = true;
    }
  }
  if (bad.length) return { ok: false, code: 'pieces', bad: [...new Set(bad)] };
  if (centres) return { ok: false, code: 'centres', bad };
  if (c.rest) return { ok: false, code: 'coin', bad };
  if (e.rest) return { ok: false, code: 'arete', bad };
  if (n % 2 && oddPermutation(c.perm) !== oddPermutation(e.perm)) return { ok: false, code: 'echange', bad };
  return { ok: true, code: 'ok', bad };
}

export const spin = (cells) => { const n = Math.sqrt(cells.length); return cells.map((_, i) => cells[(n - 1 - (i % n)) * n + Math.floor(i / n)]); };

// Photos prises de travers : essaie les 4 orientations de chaque face (4096 cas)
// et garde le cube possible qui redresse le moins de faces.
export function straighten(state) {
  if (check(state).ok) return { state, turned: 0, sure: true };
  const k2 = state.length / 6, variants = [];
  for (let f = 0; f < 6; f++) {
    const v = [state.slice(f * k2, f * k2 + k2)];
    for (let k = 1; k < 4; k++) v.push(spin(v[k - 1]));
    variants.push(v);
  }
  let best = null, ties = new Set();
  for (let c = 1; c < 4096; c++) {
    let turned = 0;
    const s = [];
    for (let f = 0; f < 6; f++) {
      const k = (c >> (2 * f)) & 3;
      if (k) turned++;
      s.push(...variants[f][k]);
    }
    if (best && turned > best.turned) continue;
    if (!check(s, true).ok || !check(s).ok) continue;
    if (!best || turned < best.turned) { best = { state: s, turned }; ties = new Set(); }
    ties.add(s.join(''));
  }
  return best && { ...best, sure: ties.size === 1 };
}

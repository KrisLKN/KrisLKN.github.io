// node tests/run.mjs — contrôle les formules et les solveurs.
import * as S from '../js/cube-state.js';
import { OLL, PLL, BEGINNER } from '../js/algorithms.js';
import { solveCube, warmUp } from '../js/solve-core.js';
import { f2lCases, solvedYellow } from '../js/methods.js';
import { classify } from '../js/colors.js';

import { SETS, cardsOf, groupsOf, startOf, caseState, TRACKS } from '../js/lessons.js';
import { createProgress } from '../js/progress.js';
import { average, format, value } from '../js/times.js';

const COUNT = +process.argv[2] || 100;
let failures = 0;
const test = (name, ok, more = '') => { if (!ok) failures++; console.log(ok ? 'ok   ' : 'ÉCHEC', name, more); };
const base = solvedYellow(), below = base.map((_, i) => i).filter((i) => i > 8 && !(i % 9 < 3 && ![3].includes(Math.floor(i / 9))));
const AUF = ['', 'U', 'U2', "U'"];
const caseOf = (alg) => S.run(base, S.inverseAll(S.parse(alg)));
const keepsBelow = (alg) => { const s = caseOf(alg); return below.every((i) => s[i] === base[i]); };
const canon = (s, view) => AUF.map((u) => view(S.run(s, S.parse(u)))).sort()[0];
const oll = (s) => s.map((c) => (c === 3 ? 1 : 0)).join('');
for (const [name, set, want, view] of [['OLL', OLL, 57, oll], ['PLL', PLL, 21, null]]) {
  const wrong = set.filter((c) => !keepsBelow(c.alg)).map((c) => c.name);
  const seen = new Map();
  for (const c of set) {
    const k = view ? canon(caseOf(c.alg), view) : AUF.flatMap((u) => AUF.map((v) => S.run(caseOf(c.alg), S.parse(u + ' ' + v)).join(''))).concat(AUF.flatMap((u) => ['y', 'y2', "y'"].flatMap((y) => AUF.map((v) => { const t = S.run(caseOf(c.alg), S.parse(`${u} ${y} ${v}`)); const map = []; for (let f = 0; f < 6; f++) map[t[f * 9 + 4]] = base[f * 9 + 4]; return t.map((x) => map[x]).join(''); })))).sort()[0];
    if (seen.has(k)) wrong.push(`${c.name}=${seen.get(k)}`);
    seen.set(k, c.name);
  }
  test(`${name} : ${want} cas distincts`, !wrong.length && seen.size === want, wrong.join(' '));
}
test('PLL gardent le dessus jaune', PLL.every((c) => caseOf(c.alg).slice(0, 9).every((x) => x === 3)));
test('formules débutant', ['right', 'left', 'cross', 'face', 'corners', 'edges'].every((k) => k === 'right' || k === 'left' || keepsBelow(BEGINNER[k])));
const f2l = f2lCases();
test('F2L : 41 cas', f2l.length === 41, `${f2l.length}, max ${Math.max(...f2l.map((c) => c.alg.split(' ').length))} mouvements`);
const shapes = groupsOf(TRACKS.pro[2]).map((g) => g.demos.length).join();
test('OLL par forme : 8 points, 15 lignes, 27 L, 7 croix', shapes === '8,15,27,7', shapes);
for (const [set, want] of [['two', 16], ['f2l', 41], ['oll', 57], ['pll', 21]]) {
  const cards = cardsOf(set), keys = new Set(cards.map((c) => c.demo.key));
  test(`entraînement ${set} : ${want} cartes`, cards.length === want && keys.size === want);
  // Une seule formule de la leçon doit régler chaque cas.
  const twins = [];
  for (const c of cards) {
    const goal = caseState('', c.demo.keep);
    const fixes = groupsOf(c.lesson).flatMap((g) => g.demos).filter((d) => AUF.some((u) => S.run(startOf(c.demo), S.parse(d.alg + ' ' + u)).join() === goal.join()));
    if (fixes.length !== 1 || fixes[0] !== c.demo) twins.push(`${c.demo.key}:${fixes.map((d) => d.key)}`);
  }
  test(`entraînement ${set} : une seule bonne réponse`, !twins.length, twins.join(' '));
}
{
  const mem = {}, p = createProgress({ get: (k) => mem[k] ?? null, set: (k, v) => { mem[k] = v; } }), keys = [...'abcdefghijkl'];
  const first = p.next(keys);
  p.answer(first, false);
  let gap = 1;
  for (; gap < 20; gap++) { const k = p.next(keys); if (k === first) break; p.answer(k, true); }
  test('une erreur revient 3 questions plus tard', gap === 4, `après ${gap - 1} autres questions`);
  for (let i = 0; i < 400; i++) p.answer(p.next(keys), true);
  test('toutes les formules finissent apprises', p.summary(keys).learned === keys.length);
}
{
  const l = [10000, 12000, 11000, 30000, 13000].map((t) => ({ t, p: 0 }));
  test('moyenne de 5', average(l, 5) === 12000 && average(l, 12) === null);
  l[0] = { t: 9000, p: 'dnf' };
  test('moyenne de 5 avec un puis deux DNF', average(l, 5) === (12000 + 13000 + 30000) / 3 && average([...l.slice(0, 4), { t: 1, p: 'dnf' }], 5) === Infinity);
  test('affichage des temps', [format(9876), format(65432), format(Infinity), format(value({ t: 9999, p: 2 }))].join(' ') === '9,87 1:05,43 DNF 11,99');
}
warmUp();
for (const [n, method, count] of [[2, '', COUNT], [3, 'quick', COUNT], [3, 'beginner', COUNT], [3, 'pro', COUNT], ['pyraminx', '', COUNT], ['skewb', '', COUNT], ['megaminx', '', COUNT / 5], ...['beginner', 'pro', 'quick'].flatMap((m) => [[4, m, COUNT / 5], [5, m, COUNT / 5], [6, m, COUNT / 20], [7, m, COUNT / 20]])]) {
  let bad = 0, total = 0, most = 0, slow = 0, err = '';
  for (let k = 0; k < count; k++) {
    const s = S.run(S.solved(n), S.randomScramble(n)), t = performance.now();
    if (!S.check(s).ok) { bad++; err = 'check'; continue; }
    try { const len = solveCube(s, method).reduce((a, x) => a + x.moves.length, 0); total += len; most = Math.max(most, len); } catch (e) { bad++; err = e.message; }
    slow = Math.max(slow, performance.now() - t);
  }
  test(`${typeof n === 'string' ? n : `${n}×${n}`} ${method}`, !bad, `${count} cubes, moyenne ${Math.round(total / count)}, max ${most} mouvements, ${Math.round(slow)} ms au plus ${err}`);
}
const rnd = (a, b) => a + Math.random() * (b - a), lin = (v) => (v / 255) ** 2.2, un = (v) => 255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2);
for (const n of [2, 3, 4, 5]) for (const [light, warm, face, noise] of [['doux', 0.1, 0.1, 5], ['chaud', 0.35, 0.25, 8]]) {
  let ok = 0;
  const count = 20;
  for (let k = 0; k < count; k++) {
    const st = S.run(S.solved(n), S.randomScramble(n)), g = [1 + rnd(0, warm) * 0.4, 1, 1 - rnd(0, warm)];
    const shots = [0, 1, 2, 3, 4, 5].map((f) => { const e = rnd(1 - face, 1); return Array.from({ length: n * n }, (_, i) => { const h = S.COLORS[st[f * n * n + i]].hex; return [1, 3, 5].map((p, c) => Math.max(0, Math.min(255, un((lin(parseInt(h.slice(p, p + 2), 16)) * 0.9 + 0.02) * g[c] * e) + rnd(-noise, noise)))); }); });
    shots[1] = S.spin(shots[1]);
    const r = S.straighten(classify(shots));
    if (r && S.check(r.state).ok && r.turned <= 1) ok++;
  }
  test(`lecture ${n}×${n}, éclairage ${light}, une photo tournée`, ok >= count * 0.95, `${ok}/${count}`);
}
process.exit(failures ? 1 : 0);

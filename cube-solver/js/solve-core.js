import Cube from '../vendor/kociemba.js';
import { FACES, sizeOf, toLetters, parse, run, isSolved } from './cube-state.js';
import { solveMethod } from './methods.js';
import { solve2, solveBig } from './big-cubes.js';
import { reduce } from './reduction.js';

import { solvePuzzle } from './puzzle-solvers.js';

let ready = false;
export function warmUp() { if (!ready) { Cube.initSolver(); ready = true; } }
const quick3 = (letters) => {
  if (isSolved(letters)) return [];
  warmUp();
  return parse(Cube.fromString(letters.map((f) => FACES[f]).join('')).solve());
};

// method : 'quick', 'beginner' ou 'pro' ; à partir du 4×4, elle règle la fin du cube, une fois ramené à un 3×3
export function solveCube(state, method) {
  const n = sizeOf(state);
  let steps;
  if (typeof n === 'string') steps = solvePuzzle(n, state);
  else if (n === 2) steps = [{ title: 'Solution la plus courte', note: '', moves: solve2(toLetters(state)) }];
  else if (n > 3) {
    try { steps = reduce(state, (s3) => solveCube(s3, method)); } catch { steps = solveBig(state, quick3); }
  }
  else if (method === 'quick') steps = [{ title: 'Solution rapide', note: '', moves: quick3(toLetters(state)) }];
  else steps = solveMethod(state, method);
  if (!isSolved(run(state, steps.flatMap((x) => x.moves)))) throw new Error('Solution non vérifiée');
  return steps;
}

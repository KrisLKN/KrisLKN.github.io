// Le calcul tourne à part pour ne jamais figer la 3D.
import { solveCube, warmUp } from './solve-core.js';
warmUp();
self.onmessage = ({ data }) => {
  try { self.postMessage({ id: data.id, steps: solveCube(data.state, data.method) }); } catch (e) { self.postMessage({ id: data.id, error: String(e) }); }
};

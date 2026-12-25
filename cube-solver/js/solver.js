import { solveCube } from './solve-core.js';

let worker = null, nextId = 0;
const waiting = new Map();

// Secours si le navigateur refuse le calcul à part : même code, dans la page.
function failover() {
  worker = null;
  for (const [id, job] of waiting) {
    waiting.delete(id);
    setTimeout(() => { try { job.resolve(solveCube(job.state, job.method)); } catch (e) { job.reject(e); } }, 60);
  }
}
export function startSolver() {
  try {
    // Version en un seul fichier : le code du calcul est déjà dans la page.
    const inline = document.getElementById('solver-code');
    worker = inline
      ? new Worker(URL.createObjectURL(new Blob([inline.textContent], { type: 'text/javascript' })))
      : new Worker(new URL('./solver-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const job = waiting.get(data.id);
      waiting.delete(data.id);
      if (job) data.error ? job.reject(new Error(data.error)) : job.resolve(data.steps);
    };
    worker.onerror = failover;
  } catch { worker = null; }
}
// -> [{ title, note, moves }]
export const solve = (state, method) => new Promise((resolve, reject) => {
  const id = nextId++;
  waiting.set(id, { resolve, reject, state, method });
  worker ? worker.postMessage({ id, state, method }) : failover();
});

/** Promise interface to the solver, run in a Web Worker so the UI never freezes. */
import { solve, initSolver } from './solver.js';
import { randomState, invertAlgorithm } from './cube.js';

let worker = null, nextId = 0;
const pending = new Map();

function createWorker() {
  try {
    // CUBEX_WORKER_SOURCE is injected by the single-file build (tools/build.js).
    const w = typeof CUBEX_WORKER_SOURCE !== 'undefined'
      ? new Worker(URL.createObjectURL(new Blob([CUBEX_WORKER_SOURCE], { type: 'text/javascript' })))
      : new Worker(new URL('./solver.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: { id, result, error } }) => {
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (error) p.reject(new Error(error)); else p.resolve(result);
    };
    w.onerror = (e) => { // fall back to the main thread if workers are blocked
      e.preventDefault?.();
      worker = false;
      for (const [id, p] of pending) { pending.delete(id); runLocal(p.message).then(p.resolve, p.reject); }
    };
    return w;
  } catch { return false; }
}

const runLocal = ({ type, state, options }) => new Promise((resolve, reject) => setTimeout(() => {
  try { resolve(type === 'init' ? initSolver() && true : solve(state, options)); } catch (e) { reject(e); }
}, 20));

function request(message) {
  if (worker === null) worker = createWorker();
  if (!worker) return runLocal(message);
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject, message });
    worker.postMessage({ id, ...message });
  });
}

export const warmUp = () => request({ type: 'init' });
export const solveState = (state, options) => request({ type: 'solve', state, options });

/** WCA-style random-state scramble: pick a random cube, solve it, invert the solution. */
export async function randomScramble() {
  for (;;) {
    const { moves } = await solveState(randomState(), { targetLength: 21, timeLimit: 400, settle: 0 });
    if (moves.length > 3) return invertAlgorithm(moves);
  }
}

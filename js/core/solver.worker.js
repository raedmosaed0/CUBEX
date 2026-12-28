import { solve, initSolver } from './solver.js';

self.onmessage = ({ data: { id, type, state, options } }) => {
  try {
    if (type === 'init') { initSolver(); self.postMessage({ id, result: true }); return; }
    self.postMessage({ id, result: solve(state, options) });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};

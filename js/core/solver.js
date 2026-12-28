/**
 * Kociemba two-phase solver.
 * Phase 1 reaches the subgroup <U, D, R2, L2, F2, B2> (all pieces oriented, middle-slice
 * edges in the middle slice). Phase 2 finishes inside that subgroup. Both phases use IDA*
 * with exact pruning tables built at start-up. Shorter phase-1 + phase-2 combinations keep
 * being searched until the target length or time budget is reached.
 */
import { analyze, applyAlgorithm, isSolved } from './cube.js';

const M = (cp, co, ep, eo) => ({ cp, co, ep, eo });
const Z8 = [0, 0, 0, 0, 0, 0, 0, 0], Z12 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const BASIC = [ // U R F D L B
  M([3, 0, 1, 2, 4, 5, 6, 7], Z8, [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], Z12),
  M([4, 1, 2, 0, 7, 5, 6, 3], [2, 0, 0, 1, 1, 0, 0, 2], [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], Z12),
  M([1, 5, 2, 3, 0, 4, 6, 7], [1, 2, 0, 0, 2, 1, 0, 0], [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]),
  M([0, 1, 2, 3, 5, 6, 7, 4], Z8, [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], Z12),
  M([0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 2, 0, 0, 2, 1, 0], [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], Z12),
  M([0, 1, 3, 7, 4, 5, 2, 6], [0, 0, 1, 2, 0, 0, 2, 1], [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]),
];
const multiply = (a, b) => ({
  cp: b.cp.map((p) => a.cp[p]),
  co: b.cp.map((p, i) => (a.co[p] + b.co[i]) % 3),
  ep: b.ep.map((p) => a.ep[p]),
  eo: b.ep.map((p, i) => (a.eo[p] + b.eo[i]) % 2),
});

/** Move index = face * 3 + (0: clockwise, 1: half, 2: anticlockwise). */
export const MOVE_NAMES = [...'URFDLB'].flatMap((f) => [f, `${f}2`, `${f}'`]);
const MOVES = BASIC.flatMap((m) => { const m2 = multiply(m, m); return [m, m2, multiply(m2, m)]; });
const PHASE2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16]; // U U2 U' R2 F2 D D2 D' L2 B2

// ---- coordinates -------------------------------------------------------
const C = Array.from({ length: 13 }, (_, n) => Array.from({ length: 13 }, (_, k) => {
  if (k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return Math.round(r);
}));
const getTwist = (co) => co.slice(0, 7).reduce((a, v) => a * 3 + v, 0);
function setTwist(t) { const co = []; let sum = 0; for (let i = 6; i >= 0; i--) { co[i] = t % 3; sum += co[i]; t = (t / 3) | 0; } co[7] = (3 - (sum % 3)) % 3; return co; }
const getFlip = (eo) => eo.slice(0, 11).reduce((a, v) => a * 2 + v, 0);
function setFlip(f) { const eo = []; let sum = 0; for (let i = 10; i >= 0; i--) { eo[i] = f & 1; sum += eo[i]; f >>= 1; } eo[11] = sum & 1; return eo; }
/** Which 4 positions hold the middle-slice edges (ids 8..11). Solved = 0. */
function getSlice(ep) { let idx = 0, k = 1; for (let j = 0; j < 12; j++) { const pos = 11 - j; if (ep[pos] >= 8) { idx += C[j][k]; k++; } } return idx; }
function setSlice(idx) {
  const ep = new Array(12).fill(-1); let k = 4;
  for (let j = 11; j >= 0 && k > 0; j--) if (idx >= C[j][k]) { idx -= C[j][k]; ep[11 - j] = 8 + (4 - k); k--; }
  let other = 0; return ep.map((v) => (v < 0 ? other++ : v));
}
function getPerm(p) { let idx = 0; for (let i = 0; i < p.length; i++) { let less = 0; for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) less++; idx = idx * (p.length - i) + less; } return idx; }
function setPerm(idx, n) { const code = []; for (let i = 1; i <= n; i++) { code.unshift(idx % i); idx = (idx / i) | 0; } const pool = Array.from({ length: n }, (_, i) => i); return code.map((c) => pool.splice(c, 1)[0]); }

// ---- tables ------------------------------------------------------------
let T = null;

function moveTable(size, moves, decode, apply, encode) {
  const table = new Uint16Array(size * 18);
  for (let i = 0; i < size; i++) {
    const v = decode(i);
    for (const m of moves) table[i * 18 + m] = encode(apply(v, MOVES[m]));
  }
  return table;
}

/** Breadth-first distance table over the product of two coordinates. */
function pruneTable(sizeA, moveA, sizeB, moveB, moves) {
  const dist = new Int8Array(sizeA * sizeB).fill(-1);
  const queue = new Int32Array(sizeA * sizeB);
  dist[0] = 0; let head = 0, tail = 1;
  while (head < tail) {
    const i = queue[head++];
    const a = (i / sizeB) | 0, b = i % sizeB;
    for (const m of moves) {
      const j = moveA[a * 18 + m] * sizeB + moveB[b * 18 + m];
      if (dist[j] < 0) { dist[j] = dist[i] + 1; queue[tail++] = j; }
    }
  }
  return dist;
}

export function initSolver() {
  if (T) return T;
  const all = [...Array(18).keys()];
  const co = (v, m) => m.cp.map((p, i) => (v[p] + m.co[i]) % 3);
  const eo = (v, m) => m.ep.map((p, i) => (v[p] + m.eo[i]) % 2);
  const perm = (v, m) => m.ep.map((p) => v[p]);
  const twist = moveTable(2187, all, setTwist, co, getTwist);
  const flip = moveTable(2048, all, setFlip, eo, getFlip);
  const slice = moveTable(495, all, setSlice, perm, getSlice);
  const corner = moveTable(40320, PHASE2, (i) => setPerm(i, 8), (v, m) => m.cp.map((p) => v[p]), getPerm);
  const edge8 = moveTable(40320, PHASE2, (i) => setPerm(i, 8), (v, m) => v.map((_, k) => v[m.ep[k]]), getPerm);
  const slice4 = moveTable(24, PHASE2, (i) => setPerm(i, 4), (v, m) => v.map((_, k) => v[m.ep[k + 8] - 8]), getPerm);
  T = {
    twist, flip, slice, corner, edge8, slice4,
    pTwist: pruneTable(495, slice, 2187, twist, all),
    pFlip: pruneTable(495, slice, 2048, flip, all),
    pCorner: pruneTable(40320, corner, 24, slice4, PHASE2),
    pEdge: pruneTable(40320, edge8, 24, slice4, PHASE2),
  };
  return T;
}

// ---- search --------------------------------------------------------------
const redundant = (face, last) => face === last || face === last - 3; // e.g. skip "D U" (same as "U D")

function search(cubies, { targetLength, timeLimit, maxLength, settle }) {
  const t = initSolver();
  const start = Date.now();
  let best = null, bestLen = maxLength + 1, nodes = 0, stop = false, hitAt = 0;
  const path = [], path2 = [];
  const outOfTime = () => {
    if ((++nodes & 1023) === 0 && best) {
      const now = Date.now();
      if (now - start > timeLimit || (hitAt && now - hitAt >= settle)) stop = true;
    }
    return stop;
  };

  function phase2(c, e, s, depth, last) {
    if (depth === 0) return c === 0 && e === 0 && s === 0;
    for (const m of PHASE2) {
      const face = (m / 3) | 0;
      if (redundant(face, last)) continue;
      const nc = t.corner[c * 18 + m], ne = t.edge8[e * 18 + m], ns = t.slice4[s * 18 + m];
      if (t.pCorner[nc * 24 + ns] >= depth || t.pEdge[ne * 24 + ns] >= depth) continue;
      if (outOfTime()) return false;
      path2.push(m);
      if (phase2(nc, ne, ns, depth - 1, face)) return true;
      path2.pop();
    }
    return false;
  }

  function enterPhase2(cube, inverse) {
    let cur = cube.cubie;
    for (const m of path) cur = multiply(cur, MOVES[m]);
    const c = getPerm(cur.cp), e = getPerm(cur.ep.slice(0, 8)), s = getPerm(cur.ep.slice(8).map((v) => v - 8));
    const h = Math.max(t.pCorner[c * 24 + s], t.pEdge[e * 24 + s]);
    const last = path.length ? (path[path.length - 1] / 3) | 0 : -9;
    const limit = Math.min(bestLen - path.length - 1, 18);
    for (let d = h; d <= limit && !stop; d++) {
      path2.length = 0;
      if (phase2(c, e, s, d, last)) {
        let moves = [...path, ...path2];
        if (inverse) moves = moves.reverse().map((m) => m - (m % 3) + (2 - (m % 3)));
        best = moves; bestLen = moves.length;
        // Keep improving for a moment after the target is met.
        if (bestLen <= targetLength && !hitAt) { hitAt = Date.now(); if (!settle) stop = true; }
        return;
      }
    }
  }

  function phase1(cube, inverse, tw, fl, sl, depth, last) {
    if (depth === 0) {
      // A phase-1 ending in a phase-2 move was already covered at a shallower depth.
      if (!tw && !fl && !sl && !(path.length && PHASE2.includes(path[path.length - 1]))) enterPhase2(cube, inverse);
      return;
    }
    for (let m = 0; m < 18 && !stop; m++) {
      const face = (m / 3) | 0;
      if (redundant(face, last)) continue;
      const nt = t.twist[tw * 18 + m], nf = t.flip[fl * 18 + m], ns = t.slice[sl * 18 + m];
      if (t.pTwist[ns * 2187 + nt] >= depth || t.pFlip[ns * 2048 + nf] >= depth) continue;
      if (outOfTime()) return;
      path.push(m);
      phase1(cube, inverse, nt, nf, ns, depth - 1, face);
      path.pop();
    }
  }

  const starts = cubies.map((cubie) => ({ cubie, tw: getTwist(cubie.co), fl: getFlip(cubie.eo), sl: getSlice(cubie.ep) }));
  for (let depth = 0; depth <= 20 && !stop && depth < bestLen; depth++) {
    starts.forEach((c, i) => {
      if (!stop && depth < bestLen && Math.max(t.pTwist[c.sl * 2187 + c.tw], t.pFlip[c.sl * 2048 + c.fl]) <= depth) {
        phase1(c, i === 1, c.tw, c.fl, c.sl, depth, -9);
      }
    });
  }
  return best;
}

function inverseCubie({ cp, co, ep, eo }) {
  const r = { cp: [], co: [], ep: [], eo: [] };
  cp.forEach((p, i) => { r.cp[p] = i; r.co[p] = (3 - co[i]) % 3; });
  ep.forEach((p, i) => { r.ep[p] = i; r.eo[p] = eo[i]; });
  return r;
}

/**
 * Solve a 54-facelet state. Returns { moves, length, ms }.
 * Throws an Error with a readable message for impossible cubes.
 */
export function solve(state, { targetLength = 20, timeLimit = 1200, maxLength = 30, settle = 150 } = {}) {
  const info = analyze(state);
  if (!info.ok) throw new Error(info.error);
  initSolver();
  const t0 = Date.now();
  if (isSolved(state)) return { moves: [], length: 0, ms: 0 };
  const best = search([info.cubie, inverseCubie(info.cubie)], { targetLength, timeLimit, maxLength, settle });
  if (!best) throw new Error('No solution found. Try again with a deeper search.');
  const moves = best.map((m) => MOVE_NAMES[m]);
  if (!isSolved(applyAlgorithm(state, moves))) throw new Error('Internal check failed: solution did not solve the cube.');
  return { moves, length: moves.length, ms: Date.now() - t0 };
}

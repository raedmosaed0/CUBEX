import assert from 'node:assert/strict';
import * as C from '../js/core/cube.js';
import { solve, initSolver, MOVE_NAMES } from '../js/core/solver.js';

let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const test = (name, fn) => { fn(); console.log(`  ok  ${name}`); };

test('every move has the correct order', () => {
  for (const m of Object.keys(C.MOVE_DEFS)) {
    assert.equal(C.applyAlgorithm(C.SOLVED, [m, m, m, m]), C.SOLVED, m);
    assert.equal(C.applyAlgorithm(C.SOLVED, [m, `${m}'`]), C.SOLVED, m);
    assert.equal(C.applyAlgorithm(C.SOLVED, [`${m}2`]), C.applyAlgorithm(C.SOLVED, [m, m]), m);
  }
});
test('R moves front stickers up, U moves front stickers left', () => {
  assert.equal(C.applyMove(C.SOLVED, 'R')[2], 'F');
  assert.equal(C.applyMove(C.SOLVED, 'U')[36], 'F');
  assert.equal(C.applyMove(C.SOLVED, 'F')[9], 'U');
});
test('slice, wide and rotation identities', () => {
  const same = (a, b) => assert.equal(C.applyAlgorithm(C.SOLVED, a), C.applyAlgorithm(C.SOLVED, b), `${a} = ${b}`);
  same('r', "R M'"); same('x', "R M' L'"); same('y', "U E' D'"); same('z', "F S B'"); same('f', 'F S'); same('u', "U E'");
});
test('known group order: (R U) repeats after 105', () => {
  let s = C.SOLVED, n = 0;
  do { s = C.applyAlgorithm(s, 'R U'); n++; } while (s !== C.SOLVED);
  assert.equal(n, 105);
});
test('impossible cubes are rejected', () => {
  const edit = (pairs) => { const s = [...C.SOLVED]; for (const [i, c] of pairs) s[i] = c; return s.join(''); };
  assert.match(C.analyze(edit([[8, 'R'], [9, 'F'], [20, 'U']])).error, /twisted/);
  assert.match(C.analyze(edit([[5, 'R'], [10, 'U']])).error, /flipped/);
  assert.match(C.analyze(edit([[10, 'F'], [19, 'R']])).error, /swapped/);
  assert.match(C.analyze(edit([[0, 'R']])).error, /9 stickers/);
});

let t = Date.now();
initSolver();
console.log(`  tables built in ${Date.now() - t} ms`);

test("cubie move tables agree with the 3D geometry (all 18 moves)", () => {
  for (const m of MOVE_NAMES) {
    const state = C.applyMove(C.SOLVED, m);
    const r = solve(state, { targetLength: 1 });
    assert.deepEqual(r.moves, [C.invertMove(m)], m);
  }
});
test('short scrambles get short solutions', () => {
  for (const alg of ["R U F'", "R U R' U'", "F R U R' U' F'", "L D2 B U' R"]) {
    const r = solve(C.applyAlgorithm(C.SOLVED, alg));
    assert.ok(r.length <= alg.split(' ').length, `${alg} -> ${r.moves.join(' ')}`);
  }
});
test('solved and superflip', () => {
  assert.equal(solve(C.SOLVED).length, 0);
  const superflip = C.applyAlgorithm(C.SOLVED, "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
  const r = solve(superflip, { timeLimit: 3000 });
  assert.ok(C.isSolved(C.applyAlgorithm(superflip, r.moves)));
  console.log(`        superflip: ${r.length} moves`);
});

const N = Number(process.env.N || 200);
const lengths = [], times = [];
for (let i = 0; i < N; i++) {
  const s = C.randomState(rand);
  assert.ok(C.analyze(s).ok);
  const r = solve(s, { targetLength: 21, timeLimit: 600 });
  assert.ok(C.isSolved(C.applyAlgorithm(s, r.moves)));
  lengths.push(r.length); times.push(r.ms);
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log(`  ok  ${N} random states solved: avg ${avg(lengths)} moves (max ${Math.max(...lengths)}), avg ${avg(times)} ms (max ${Math.max(...times)})`);

test('rotated cubes (moved centres) solve correctly', () => {
  for (const alg of ["x y R U F'", "M2 U M", "z' r U2 f"]) {
    const s = C.applyAlgorithm(C.SOLVED, alg);
    assert.ok(C.isSolved(C.applyAlgorithm(s, solve(s).moves)), alg);
  }
});

try {
  const { ALGORITHMS } = await import('../js/data/algorithms.js');
  const { checkAlgorithms } = await import('./algorithms.check.js');
  checkAlgorithms(ALGORITHMS);
} catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
(await import('./patterns.check.js')).checkPatterns();
console.log('All engine tests passed.');

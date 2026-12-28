import assert from 'node:assert/strict';
import * as C from '../js/core/cube.js';

/** Turn a state so its centres are home again (undo net cube rotation). */
function reorient(state) {
  const spins = ['', 'x', 'x2', "x'", 'z', "z'"], turns = ['', 'y', 'y2', "y'"];
  for (const a of spins) for (const b of turns) {
    const s = C.applyAlgorithm(state, `${a} ${b}`);
    if ([4, 13, 22, 31, 40, 49].every((i, f) => s[i] === C.FACES[f])) return s;
  }
  throw new Error('centres');
}
export const caseState = (alg) => reorient(C.applyAlgorithm(C.SOLVED, C.invertAlgorithm(C.parseAlgorithm(alg))));

// Facelets belonging to the first two layers: D face plus lower two rows of R F L B.
const F2L = [...Array(9).keys()].map((i) => 27 + i).concat([9, 18, 36, 45].flatMap((o) => [3, 4, 5, 6, 7, 8].map((i) => o + i)));
const keepsF2L = (s) => F2L.every((i) => s[i] === C.SOLVED[i]);
const aufs = ['', 'U', 'U2', "U'"];
/** Canonical key over all U turns before and after. */
const key = (s, map) => aufs.flatMap((pre) => aufs.map((post) => {
  let t = C.applyAlgorithm(s, pre);
  t = C.applyAlgorithm(t, post);
  return map(t);
})).sort()[0];

export function checkAlgorithms(list) {
  const bad = [];
  for (const [cat, expected, map] of [
    // Orientation pattern only: is each sticker the U colour?
    ['OLL', 57, (s) => [...s].map((c) => (c === 'U' ? '1' : '0')).join('')],
    ['PLL', 21, (s) => s],
  ]) {
    const seen = new Map();
    const items = list.filter((a) => a.cat === cat);
    for (const a of items) {
      const s = caseState(a.alg);
      if (!keepsF2L(s)) { bad.push(`${a.name}: disturbs first two layers`); continue; }
      const topDone = [...s.slice(0, 9)].every((c) => c === 'U');
      if (cat === 'PLL' && !topDone) bad.push(`${a.name}: top face not preserved`);
      if (cat === 'OLL' && topDone) bad.push(`${a.name}: is not an OLL case`);
      // For OLL a rotation of the pattern (U y-turn) identifies the same case.
      const k = cat === 'OLL' ? aufs.map((u) => map(C.applyAlgorithm(s, u))).sort()[0] : key(s, map);
      if (seen.has(k)) bad.push(`${a.name}: same case as ${seen.get(k)}`);
      seen.set(k, a.name);
    }
    if (items.length !== expected) bad.push(`${cat}: ${items.length} entries`);
  }
  for (const a of list.filter((x) => x.cat === 'F2L')) {
    const s = caseState(a.alg);
    const cross = [28, 30, 32, 34, 25, 16, 43, 52, 22, 13, 40, 49];
    if (!cross.every((i) => s[i] === C.SOLVED[i])) bad.push(`${a.name}: breaks the cross`);
  }
  for (const a of list) C.parseAlgorithm(a.alg);
  assert.deepEqual(bad, []);
  console.log(`  ok  ${list.length} library algorithms verified (57 distinct OLL, 21 distinct PLL)`);
}

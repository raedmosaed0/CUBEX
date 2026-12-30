import assert from 'node:assert/strict';
import * as C from '../js/core/cube.js';
import { PATTERNS } from '../js/data/patterns.js';

const LETTER = { W: 'U', R: 'R', G: 'F', Y: 'D', O: 'L', B: 'B' };

export function checkPatterns() {
  for (const p of PATTERNS) {
    const end = C.applyAlgorithm(C.applyAlgorithm(C.SOLVED, p.hold), p.alg);
    assert.ok(!C.isSolved(end), p.name);
    if (!p.face) continue;
    [...p.face.replaceAll('/', '')].forEach((c, i) => { if (c !== '.') assert.equal(end[18 + i], LETTER[c], `${p.name}: sticker ${i + 1}`); });
  }
  console.log(`  ok  ${PATTERNS.length} patterns verified`);
}

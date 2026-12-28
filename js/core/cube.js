/** Cube model. A state is a 54-character string in URFDLB facelet order. */
export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
export const COLOR_NAMES = { U: 'White', R: 'Red', F: 'Green', D: 'Yellow', L: 'Orange', B: 'Blue' };
export const SOLVED = FACES.map((f) => f.repeat(9)).join('');

export const NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const LAYOUT = {
  U: (r, c) => [c - 1, 1, r - 1],
  R: (r, c) => [1, 1 - r, 1 - c],
  F: (r, c) => [c - 1, 1 - r, 1],
  D: (r, c) => [c - 1, -1, 1 - r],
  L: (r, c) => [-1, 1 - r, c - 1],
  B: (r, c) => [1 - c, 1 - r, -1],
};

/** Position and outward normal of every facelet (x right, y up, z front). */
export const FACELETS = FACES.flatMap((face) =>
  Array.from({ length: 9 }, (_, i) => ({ face, pos: LAYOUT[face](Math.floor(i / 3), i % 3), normal: NORMALS[face] })));

const indexOfSticker = new Map(FACELETS.map((f, i) => [`${f.pos}|${f.normal}`, i]));

/** axis (0=x,1=y,2=z), affected layers, and the direction of a clockwise turn (right-hand rule about +axis). */
export const MOVE_DEFS = {
  U: [1, [1], -1], D: [1, [-1], 1], R: [0, [1], -1], L: [0, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1],
  M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1],
  x: [0, [-1, 0, 1], -1], y: [1, [-1, 0, 1], -1], z: [2, [-1, 0, 1], -1],
  u: [1, [0, 1], -1], d: [1, [-1, 0], 1], r: [0, [0, 1], -1], l: [0, [-1, 0], 1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1],
};

export function rotateVector([x, y, z], axis, quarter) {
  const q = ((quarter % 4) + 4) % 4;
  let v = [x, y, z];
  for (let i = 0; i < q; i++) {
    const [a, b, c] = v;
    v = axis === 0 ? [a, -c, b] : axis === 1 ? [c, b, -a] : [-b, a, c];
  }
  return v.map((n) => n + 0); // normalise -0
}

/** Geometric description of a move such as "R", "U'", "r2". */
export function describeMove(move) {
  const def = MOVE_DEFS[move[0]];
  if (!def || !["", "'", '2'].includes(move.slice(1))) throw new Error(`Unknown move "${move}"`);
  const [axis, layers, dir] = def;
  const turns = move[1] === '2' ? 2 : 1;
  const sign = move[1] === "'" ? -dir : dir;
  return { axis, layers, quarter: sign * turns };
}

const permCache = new Map();
function permutation(move) {
  let p = permCache.get(move);
  if (p) return p;
  const { axis, layers, quarter } = describeMove(move);
  p = Array.from({ length: 54 }, (_, i) => i); // p[destination] = source
  FACELETS.forEach(({ pos, normal }, i) => {
    if (!layers.includes(pos[axis])) return;
    const key = `${rotateVector(pos, axis, quarter)}|${rotateVector(normal, axis, quarter)}`;
    p[indexOfSticker.get(key)] = i;
  });
  permCache.set(move, p);
  return p;
}

export function applyMove(state, move) {
  const p = permutation(move);
  let out = '';
  for (let i = 0; i < 54; i++) out += state[p[i]];
  return out;
}

/** Parse WCA / SiGN notation, e.g. "(R U R') r2' Rw". Throws on unknown tokens. */
export function parseAlgorithm(text) {
  const clean = String(text).replace(/[()\[\]]/g, ' ').replace(/[’`´]/g, "'").trim();
  if (!clean) return [];
  const moves = [];
  const re = /\s*([URFDLB]w|[URFDLBurfdlbMESxyz])(2'|'2|2|')?/y;
  let at = 0;
  while (at < clean.length) {
    re.lastIndex = at;
    const m = re.exec(clean);
    if (!m) throw new Error(`Unrecognised notation near "${clean.slice(at).trim().slice(0, 8)}"`);
    const base = m[1].length === 2 ? m[1][0].toLowerCase() : m[1];
    const suffix = !m[2] ? '' : m[2].includes('2') ? '2' : "'";
    moves.push(base + suffix);
    at = re.lastIndex;
  }
  return moves;
}

export const applyAlgorithm = (state, alg) =>
  (Array.isArray(alg) ? alg : parseAlgorithm(alg)).reduce(applyMove, state);
export const invertMove = (m) => (m.endsWith('2') ? m : m.endsWith("'") ? m[0] : `${m}'`);
export const invertAlgorithm = (moves) => [...moves].reverse().map(invertMove);

/** Re-express colours relative to the current centres, so any orientation reads as standard. */
export function normalizeColors(state) {
  const map = {};
  FACES.forEach((f, i) => { map[state[i * 9 + 4]] = f; });
  return [...state].map((c) => map[c] ?? '?').join('');
}
export const isSolved = (state) => FACES.every((_, i) => [...state.slice(i * 9, i * 9 + 9)].every((c) => c === state[i * 9]));

export const CORNER_FACELETS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
export const EDGE_FACELETS = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
export const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export function parity(perm) {
  const seen = new Array(perm.length).fill(false);
  let swaps = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i, len = 0; !seen[j]; j = perm[j], len++) {
      seen[j] = true;
      if (len) swaps++;
    }
  }
  return swaps % 2;
}

const pieceColors = (name) => [...name].map((f) => COLOR_NAMES[f].toLowerCase()).join('/');

/**
 * Validate a state and convert it to cubie form.
 * Returns { ok, cubie } or { ok:false, error, highlight:[facelet indices] }.
 */
export function analyze(state) {
  const fail = (error, highlight = []) => ({ ok: false, error, highlight });
  if (typeof state !== 'string' || state.length !== 54) return fail('A cube needs exactly 54 stickers.');
  const centers = FACES.map((_, i) => state[i * 9 + 4]);
  if (new Set(centers).size !== 6 || centers.some((c) => !FACES.includes(c))) return fail('The six centres must all be different colours.', [4, 13, 22, 31, 40, 49]);
  const counts = {};
  for (const c of state) counts[c] = (counts[c] || 0) + 1;
  const wrong = FACES.filter((f) => counts[f] !== 9);
  const blanks = [...state].flatMap((c, i) => (FACES.includes(c) ? [] : [i]));
  if (blanks.length) return fail(`${blanks.length} sticker(s) still need a colour.`, blanks);
  if (wrong.length) return fail(`Each colour needs 9 stickers: ${wrong.map((f) => `${COLOR_NAMES[f]} has ${counts[f] || 0}`).join(', ')}.`);

  const s = normalizeColors(state);
  const identify = (facelets, names, label) => {
    const perm = [], ori = [], where = new Map();
    for (let i = 0; i < facelets.length; i++) {
      const colors = facelets[i].map((k) => s[k]);
      let found = -1, turn = 0;
      names.forEach((name, j) => {
        for (let o = 0; o < name.length; o++) {
          if (colors.every((c, k) => c === name[(k - o + name.length) % name.length])) { found = j; turn = o; }
        }
      });
      const shown = facelets[i].map((k) => COLOR_NAMES[state[k]].toLowerCase()).join('/');
      if (found < 0) return { error: fail(`Impossible ${label} with colours ${shown} at position ${label === 'corner' ? CORNER_NAMES[i] : EDGE_NAMES[i]}.`, facelets[i]) };
      if (where.has(found)) return { error: fail(`The ${pieceColors(names[found])} ${label} appears twice.`, [...facelets[i], ...facelets[where.get(found)]]) };
      where.set(found, i);
      perm.push(found); ori.push(turn);
    }
    return { perm, ori };
  };
  const c = identify(CORNER_FACELETS, CORNER_NAMES, 'corner');
  if (c.error) return c.error;
  const e = identify(EDGE_FACELETS, EDGE_NAMES, 'edge');
  if (e.error) return e.error;
  if (c.ori.reduce((a, b) => a + b, 0) % 3) return fail('A single corner is twisted. Check the corner stickers, or re-twist that corner on your cube.');
  if (e.ori.reduce((a, b) => a + b, 0) % 2) return fail('A single edge is flipped. Check the edge stickers, or re-flip that edge on your cube.');
  if (parity(c.perm) !== parity(e.perm)) return fail('Two pieces are swapped (parity error). No sequence of turns can reach this cube.');
  return { ok: true, cubie: { cp: c.perm, co: c.ori, ep: e.perm, eo: e.ori } };
}

/** Facelet string from cubie arrays. */
export function fromCubie({ cp, co, ep, eo }) {
  const s = [...SOLVED];
  CORNER_FACELETS.forEach((f, i) => { for (let k = 0; k < 3; k++) s[f[(k + co[i]) % 3]] = CORNER_NAMES[cp[i]][k]; });
  EDGE_FACELETS.forEach((f, i) => { for (let k = 0; k < 2; k++) s[f[(k + eo[i]) % 2]] = EDGE_NAMES[ep[i]][k]; });
  return s.join('');
}

/** Uniformly random solvable state. */
export function randomState(rand = Math.random) {
  const int = (n) => Math.floor(rand() * n);
  const shuffle = (n) => {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const cp = shuffle(8), ep = shuffle(12);
  if (parity(cp) !== parity(ep)) [ep[0], ep[1]] = [ep[1], ep[0]];
  const co = Array.from({ length: 7 }, () => int(3));
  co.push((3 - (co.reduce((a, b) => a + b, 0) % 3)) % 3);
  const eo = Array.from({ length: 11 }, () => int(2));
  eo.push(eo.reduce((a, b) => a + b, 0) % 2);
  return fromCubie({ cp, co, ep, eo });
}

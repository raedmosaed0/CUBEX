/**
 * Picture patterns, all starting from a solved cube.
 * `hold` is the whole-cube rotation that sets the starting grip, `alg` is then done from that grip.
 * Flags also carry `face`: the front face top row to bottom row (W R G Y O B, "." = any).
 * Every entry is checked by tests/patterns.check.js.
 */
const flag = (name, hold, alg, face) => ({ id: name, group: 'Flags', name, hold, alg, face });
const shape = (name, alg, note) => ({ id: name, group: 'Shapes', name, hold: '', alg, note });

export const PATTERNS = [
  flag('France', 'x y2', "U' F' R2 F2 L'", 'BWR/BWR/BWR'),
  flag('Italy', 'x y2', "D F' L2 B2 L'", 'GWR/GWR/GWR'),
  flag('Ireland', 'x y2', "D' F' L2 B2 L'", 'GWO/GWO/GWO'),
  flag('Netherlands', 'x y2', "R F' D2 F2 U'", 'RRR/WWW/BBB'),
  flag('Russia', 'y2', "R' F' D2 B2 D'", 'WWW/BBB/RRR'),
  flag('Hungary', 'x y2', "R' F' D2 F2 U'", 'RRR/WWW/GGG'),
  flag('Bulgaria', '', "L F' U2 F2 D'", 'WWW/GGG/RRR'),
  flag('Lithuania', '', "L' F' U2 F2 D'", 'YYY/GGG/RRR'),
  flag('Romania', 'x', "U F' R2 F2 L'", 'BYR/BYR/BYR'),
  flag('Mali', 'x', "D' F' L2 B2 L'", 'GYR/GYR/GYR'),
  flag('Guinea', 'x', "D' F' L2 F2 R'", 'RYG/RYG/RYG'),
  flag('Armenia', 'y2', "D' U'", 'RRR/BBB/OOO'),
  flag('Nigeria', 'x y2', "L R'", 'GWG/GWG/GWG'),
  flag('Peru', 'z y', "L' R", 'RWR/RWR/RWR'),
  flag('Austria', 'x y2', "D U'", 'RRR/WWW/RRR'),
  flag('Japan', 'y', "B F L R' D' U'", 'WWW/WRW/WWW'),
  flag('Switzerland', 'x y2', "D L2 D' L2 R2 U R2 U'", 'RWR/WWW/RWR'),
  flag('England', 'y', "U2 R D' B F' L2 R' U'", 'WRW/RRR/WRW'),
  flag('Finland', 'y2', "U2 R D' B F' L2 R' U'", 'WBW/BBB/WBW'),

  shape('Checkerboard', 'U2 D2 R2 L2 F2 B2', 'Every face becomes a chessboard.'),
  shape('Six dots', "U D' R L' F B' U D'", 'Each centre shows a different colour from its face.'),
  shape('Four dots', "F2 B2 U D' R2 L2 U D'", 'Dots on four faces, two faces stay solid.'),
  shape('Plus signs', 'U2 R2 L2 U2 R2 L2', 'Crosses in two colours.'),
  shape('Cube in a cube', "F L F U' R U F2 L2 U' L' B D' B' L2 U", 'A small 2×2 cube appears in one corner.'),
  shape('Three cubes', "U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'", 'Cube inside a cube inside a cube.'),
  shape('Tetris', "L R F B U' D' L' R'", 'Interlocking blocks on every face.'),
  shape('Snake', "L U B' U' R L' B R' F B' D R D' F'", 'One snake winds around the cube.'),
];

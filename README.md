# CUBEX

A 3×3 Rubik's Cube solver, scanner, trainer and timer. Vanilla JavaScript, Three.js and a
Kociemba two-phase solver written from scratch. No backend.

## Quick start
**No install:** double-click `dist/CUBEX.html`. Everything, including Three.js and the solver
worker, is inside that one file.

**Development** (needs Node 18+):
```bash
npm install      # only needed for the build step (esbuild)
npm run dev      # http://localhost:5173
npm test         # engine, solver and algorithm-library tests
npm run build    # regenerate dist/CUBEX.html
```
`index.html` uses ES modules, so serve it (`npm run dev`) instead of opening it directly.

## Deployment
It is a static site with no environment variables.
- **One file:** upload `dist/CUBEX.html` as `index.html` to any static host.
- **Modular:** upload `index.html`, `css/`, `js/` and `vendor/`.
- **GitHub Pages:** push the folder, then Settings → Pages → deploy from branch.
- **Netlify / Vercel / Cloudflare Pages:** no build command, publish the project root.

The camera needs a secure context: HTTPS or `localhost`.

## Project layout
```
js/core/cube.js         facelet model, all moves, notation parser, validation
js/core/solver.js       two-phase solver (move tables, pruning tables, IDA*)
js/core/solver.worker.js, solverClient.js   runs the solver off the UI thread
js/core/vision.js       sticker colour classification
js/core/stats.js        best, mean, Ao5, Ao12
js/render/cube3d.js     Three.js cube, orbit/zoom/swipe, turn animation
js/render/player.js     step-by-step playback
js/sidebar.js             sidebar navigation, icon rail, drawer, engine status
js/views/*.js           one module per screen
js/data/algorithms.js   basics, F2L, 57 OLL, 21 PLL
js/data/patterns.js       flags and shapes made from a solved cube
js/store.js             settings and history (localStorage)
tests/, tools/          tests, dev server, single-file build
```

## How it works
- The cube is a 54-character string. Move permutations are derived from 3D geometry, and the
  renderer repaints from that string after every turn, so picture and state cannot drift.
- Phase 1 brings the cube into the subgroup `<U, D, R2, L2, F2, B2>`; phase 2 finishes it.
  The cube and its inverse are both searched. Solutions are applied and checked before display.
- Solutions are near-optimal (about 20 moves), not guaranteed shortest.
- Random scrambles are random-state: a random solvable cube is solved and the solution inverted.

## Controls
| Where | Input |
|---|---|
| 3D cube | drag background to orbit, swipe the cube to turn a layer, scroll/pinch to zoom, double-click to reset |
| Solver | Space play/pause, ← → step, R L U D F B turn (Shift = ′) |
| Practice | R L U D F B M E S X Y Z (Shift = ′), Backspace undo |
| Timer | hold Space and release to start, any key stops, Esc resets |

## Scanning
Scan in the order White, Red, Green, Yellow, Orange, Blue, holding each face as the on-screen
instruction says. After six faces, colours are matched against the six centres together, with
exactly nine of each. Use even lighting and avoid glare; fix any misreads in the review panel.
You can upload one square, straight-on photo per face instead, framed like the camera grid
(the cube face filling the middle ~70%).

## Licence note
`vendor/` contains Three.js (MIT, see `vendor/THREE-LICENSE.txt`).

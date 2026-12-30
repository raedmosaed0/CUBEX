<div align="center">

<img src="assets/hero.svg" alt="CUBEX: 3×3 cube solver and trainer" width="100%">


<a href="#start"><img src="assets/btn-start.svg" alt="Quick start" height="40"></a>
<a href="#features"><img src="assets/btn-features.svg" alt="Features" height="40"></a>
<a href="#how"><img src="assets/btn-how.svg" alt="How it works" height="40"></a>
<a href="#controls"><img src="assets/btn-controls.svg" alt="Controls" height="40"></a>

</div>

<a id="about"></a>

<img src="assets/h-about.svg" alt="About" width="100%">

A 3×3 Rubik's Cube solver, scanner, trainer and timer. Vanilla JavaScript, Three.js and a
Kociemba two-phase solver written from scratch. No backend.

<a id="features"></a>

<img src="assets/h-features.svg" alt="Features" width="100%">

<p align="center">
  <img src="assets/card-solver.svg" alt="Solver: Two-phase, about 20 moves" width="49%">
  <img src="assets/card-scanner.svg" alt="Scanner: Camera or photo input" width="49%">
  <img src="assets/card-algorithms.svg" alt="Algorithms: Basics, F2L, OLL and PLL" width="49%">
  <img src="assets/card-timer.svg" alt="Timer: Best, mean, Ao5, Ao12" width="49%">
  <img src="assets/card-practice.svg" alt="Practice: Turn layers and undo" width="49%">
  <img src="assets/card-patterns.svg" alt="Patterns: Flags and shapes" width="49%">
</p>

<a id="stack"></a>

<img src="assets/h-stack.svg" alt="Technology stack" width="100%">

<img src="assets/stack.svg" alt="JavaScript, Three.js, HTML5, CSS3, Web Workers, Node.js, esbuild" width="100%">

<a id="start"></a>

<img src="assets/h-start.svg" alt="Quick start" width="100%">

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

<a id="deploy"></a>

<img src="assets/h-deploy.svg" alt="Deployment" width="100%">

It is a static site with no environment variables.
- **One file:** upload `dist/CUBEX.html` as `index.html` to any static host.
- **Modular:** upload `index.html`, `css/`, `js/` and `vendor/`.
- **GitHub Pages:** push the folder, then Settings → Pages → deploy from branch.
- **Netlify / Vercel / Cloudflare Pages:** no build command, publish the project root.

The camera needs a secure context: HTTPS or `localhost`.

<a id="how"></a>

<img src="assets/h-how.svg" alt="How it works" width="100%">

- The cube is a 54-character string. Move permutations are derived from 3D geometry, and the
  renderer repaints from that string after every turn, so picture and state cannot drift.
- Phase 1 brings the cube into the subgroup `<U, D, R2, L2, F2, B2>`; phase 2 finishes it.
  The cube and its inverse are both searched. Solutions are applied and checked before display.
- Solutions are near-optimal (about 20 moves), not guaranteed shortest.
- Random scrambles are random-state: a random solvable cube is solved and the solution inverted.

<a id="layout"></a>

<img src="assets/h-layout.svg" alt="Project layout" width="100%">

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

<a id="controls"></a>

<img src="assets/h-controls.svg" alt="Controls" width="100%">

| Where | Input |
|---|---|
| 3D cube | drag background to orbit, swipe the cube to turn a layer, scroll/pinch to zoom, double-click to reset |
| Solver | Space play/pause, ← → step, R L U D F B turn (Shift = ′) |
| Practice | R L U D F B M E S X Y Z (Shift = ′), Backspace undo |
| Timer | hold Space and release to start, any key stops, Esc resets |

<a id="scan"></a>

<img src="assets/h-scan.svg" alt="Scanning" width="100%">

Scan in the order White, Red, Green, Yellow, Orange, Blue, holding each face as the on-screen
instruction says. After six faces, colours are matched against the six centres together, with
exactly nine of each. Use even lighting and avoid glare; fix any misreads in the review panel.
You can upload one square, straight-on photo per face instead, framed like the camera grid
(the cube face filling the middle ~70%).

## Licence note

`vendor/` contains Three.js (MIT, see `vendor/THREE-LICENSE.txt`).

---

<div align="center">

Built by **Raed Mosaed** · [AMRIX](https://amrix.org)

</div>

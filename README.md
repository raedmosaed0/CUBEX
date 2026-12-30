<a id="top"></a>

<div align="center">

<picture><img src="assets/hero.svg" alt="CUBEX: 3×3 cube solver and trainer" width="100%"></picture>


<a href="#start"><img src="assets/btn-start.svg" alt="Quick start" height="40"></a>
<a href="#features"><img src="assets/btn-features.svg" alt="Features" height="40"></a>
<a href="#how"><img src="assets/btn-how.svg" alt="How it works" height="40"></a>
<a href="#controls"><img src="assets/btn-controls.svg" alt="Controls" height="40"></a>

</div>

<a id="about"></a>

<picture><img src="assets/h-about.svg" alt="About" width="100%"></picture>

A 3×3 Rubik's Cube solver, scanner, trainer and timer. Vanilla JavaScript, Three.js and a
Kociemba two-phase solver written from scratch. No backend.

<a id="features"></a>

<picture><img src="assets/features.svg" alt="Features: Solver (two-phase, about 20 moves), Scanner (camera or photo), Algorithms (basics, F2L, OLL, PLL), Timer (best, mean, Ao5, Ao12), Practice (turn layers and undo), Patterns (flags and shapes)" width="100%"></picture>

<a id="stack"></a>

<picture><img src="assets/stack.svg" alt="JavaScript, Three.js, HTML5, CSS3, Web Workers, Node.js, esbuild" width="100%"></picture>

<a id="start"></a>

<picture><img src="assets/h-start.svg" alt="Quick start" width="100%"></picture>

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

<a id="how"></a>

<picture><img src="assets/h-how.svg" alt="How it works" width="100%"></picture>

- The cube is a 54-character string. Move permutations are derived from 3D geometry, and the
  renderer repaints from that string after every turn, so picture and state cannot drift.
- Phase 1 brings the cube into the subgroup `<U, D, R2, L2, F2, B2>`; phase 2 finishes it.
  The cube and its inverse are both searched. Solutions are applied and checked before display.
- Solutions are near-optimal (about 20 moves), not guaranteed shortest.
- Random scrambles are random-state: a random solvable cube is solved and the solution inverted.

<a id="layout"></a>

<picture><img src="assets/h-layout.svg" alt="Project layout" width="100%"></picture>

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

<picture><img src="assets/h-controls.svg" alt="Controls" width="100%"></picture>

| Where | Input |
|---|---|
| 3D cube | drag background to orbit, swipe the cube to turn a layer, scroll/pinch to zoom, double-click to reset |
| Solver | Space play/pause, ← → step, R L U D F B turn (Shift = ′) |
| Practice | R L U D F B M E S X Y Z (Shift = ′), Backspace undo |
| Timer | hold Space and release to start, any key stops, Esc resets |

<a id="scan"></a>

<picture><img src="assets/h-scan.svg" alt="Scanning" width="100%"></picture>

Scan in the order White, Red, Green, Yellow, Orange, Blue, holding each face as the on-screen
instruction says. After six faces, colours are matched against the six centres together, with
exactly nine of each. Use even lighting and avoid glare; fix any misreads in the review panel.
You can upload one square, straight-on photo per face instead, framed like the camera grid
(the cube face filling the middle ~70%).

<a id="developer"></a>

<p align="center"><picture><img src="assets/dev-top.svg" alt="Developer" width="99.89%" align="top"></picture><br><picture><img src="assets/dev-name.svg" alt="Raed Mosaed" width="75.7%" align="top"></picture><a href="https://raed-mosaed.vercel.app/"><img src="assets/dev-portfolio.svg" alt="Portfolio" width="7.1%" align="top"></a><a href="https://instagram.com/raed_mosaed"><img src="assets/dev-instagram.svg" alt="Instagram" width="7.1%" align="top"></a><a href="https://github.com/raedmosaed0"><img src="assets/dev-github.svg" alt="GitHub" width="9.99%" align="top"></a></p>

<a id="license"></a>

<picture><img src="assets/h-license.svg" alt="License" width="100%"></picture>

CUBEX is released under the [MIT License](LICENSE).<br>
`vendor/` contains Three.js (MIT, see [THREE-LICENSE.txt](vendor/THREE-LICENSE.txt)).

<div align="center">

<picture><img src="assets/footer.svg" alt="Thanks for stopping by. Made by Raed Mosaed." width="100%"></picture>

<a href="#top"><img src="assets/btn-top.svg" alt="Back to top" height="40"></a>

</div>

import { $, h, icon, toast } from './ui.js';
import { store, PALETTES } from './store.js';
import { SOLVED } from './core/cube.js';
import { warmUp } from './core/solverClient.js';
import { Cube3D } from './render/cube3d.js';
import { overviewView } from './views/overview.js';
import { solverView } from './views/solver.js';
import { scannerView } from './views/scanner.js';
import { practiceView } from './views/practice.js';
import { timerView } from './views/timer.js';
import { algorithmsView } from './views/algorithms.js';
import { settingsView } from './views/settings.js';

const ROUTES = [
  ['overview', 'Overview', 'home', overviewView],
  ['solver', 'Cube Solver', 'cube', solverView],
  ['scanner', 'Cube Scanner', 'camera', scannerView],
  ['practice', 'Practice', 'target', practiceView],
  ['timer', 'Timer', 'timer', timerView],
  ['algorithms', 'Algorithms', 'book', algorithmsView],
  ['settings', 'Settings', 'settings', settingsView],
];

let cube = null;
try { cube = new Cube3D(PALETTES[store.settings.palette] ?? PALETTES.classic); } catch (e) { console.warn('WebGL unavailable', e); }

const saved = store.data.cube;
const views = {};
const ctx = {
  cube, SOLVED,
  main: { state: typeof saved === 'string' && /^[URFDLB.]{54}$/.test(saved) ? saved : SOLVED },
  go: (route) => { location.hash = route; },
  /** Move the single WebGL canvas into a view and show that view's state. */
  showCube(stage, state, onUserMove = null) {
    if (!cube) { if (!stage.querySelector('.no-webgl')) stage.append(h('p', { class: 'no-webgl muted' }, '3D view needs WebGL. Enable hardware acceleration in your browser.')); return; }
    cube.onUserMove = onUserMove;
    cube.setAutoRotate(false);
    cube.mount(stage);
    cube.setState(state);
  },
  loadIntoSolver(state) { views.solver.setCube(state); ctx.go('solver'); },
  drill(alg) { ctx.go('practice'); setTimeout(() => views.practice.startDrill(alg), 0); },
};

function applySettings() {
  if (!cube) return;
  cube.settings = { dragTurns: store.settings.dragTurns, highlight: store.settings.highlight };
  cube.setPalette(PALETTES[store.settings.palette] ?? PALETTES.classic);
}
applySettings();
store.onChange(applySettings);

const main = $('#main'), nav = $('#nav');
for (const [id, label, ic, factory] of ROUTES) {
  views[id] = factory(ctx);
  views[id].el.hidden = true;
  main.append(views[id].el);
  nav.append(h('a', { href: `#${id}`, 'data-route': id }, icon(ic), h('span', {}, label)));
}

let route = null;
function navigate() {
  const wanted = location.hash.slice(1);
  const id = views[wanted] ? wanted : 'overview';
  if (id === route) return;
  views[route]?.leave?.();
  if (route) views[route].el.hidden = true;
  route = id;
  views[id].el.hidden = false;
  for (const a of nav.children) a.setAttribute('aria-current', a.dataset.route === id ? 'page' : 'false');
  $('#title').textContent = ROUTES.find((r) => r[0] === id)[1];
  document.title = `${$('#title').textContent} · CUBEX`;
  views[id].enter?.();
  main.scrollTop = 0;
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', navigate);

const typing = (t) => t.closest?.('input:not([type=range]):not([type=checkbox]), textarea, select');
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
  // Let Space/Enter activate focused buttons, except in the timer.
  if (route !== 'timer' && (e.code === 'Space' || e.key === 'Enter') && e.target.closest('button, a')) return;
  if (e.target.matches('input[type=range]') && e.key.startsWith('Arrow')) return;
  if (views[route]?.key?.(e)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { if (!typing(e.target)) views[route]?.keyup?.(e); });
window.addEventListener('unhandledrejection', (e) => toast(e.reason?.message ?? 'Something went wrong.', 'error'));

navigate();
const engine = $('#engine');
warmUp().then(() => { engine.textContent = 'Solver ready'; engine.classList.add('ready'); }, () => { engine.textContent = 'Solver unavailable'; });

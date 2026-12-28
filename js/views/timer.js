import { h, netView, toast, formatTime, pretty } from '../ui.js';
import { SOLVED, applyAlgorithm } from '../core/cube.js';
import { randomScramble } from '../core/solverClient.js';
import { effective, best, mean, averageOf } from '../core/stats.js';
import { store } from '../store.js';

export function timerView() {
  // idle → (inspect) → holding → ready → running → idle
  let phase = 'idle', scramble = null, previous = null, started = 0, raf = 0, holdTimer = 0, inspectStart = 0, penalty = 0, shown = 0, wasInspecting = false, loading = false;

  const display = h('div', { class: 'time mono' }, '0.00');
  const note = h('p', { class: 'muted' });
  const scrambleEl = h('div', { class: 'scramble' });
  const preview = h('div', { class: 'mini' });
  const statsEl = h('div', { class: 'stats two' });
  const list = h('ul', { class: 'history' });
  const pad = h('div', { class: 'card timer-pad', tabindex: '0', role: 'button', 'aria-label': 'Timer. Hold space or touch, then release to start.' }, display, note);
  const btn = (text, fn, cls = '') => h('button', { class: `btn ${cls}`, type: 'button', onclick: (e) => { e.currentTarget.blur(); fn(); } }, text);
  const startBtn = btn('Start', () => (phase === 'running' ? finish() : run()), 'primary');

  const el = h('section', { class: 'view split' },
    h('div', { class: 'center' },
      h('div', { class: 'card' }, scrambleEl, h('div', { class: 'row wrap center-row' }, btn('New scramble', () => next(), 'small'), btn('Previous', () => { if (previous) { [scramble, previous] = [previous, scramble]; renderScramble(); } else toast('No earlier scramble yet.'); }, 'small'), preview)),
      pad,
      h('div', { class: 'row center-row' }, startBtn, btn('Stop', () => (phase === 'running' ? finish() : toast('The timer is not running.'))), btn('Reset', reset))),
    h('aside', { class: 'card side' }, h('h2', {}, 'Session'), statsEl, h('h3', {}, 'History'), list,
      btn('Clear history', () => { if (store.data.history.length && confirm('Delete every recorded solve?')) { store.data.history = []; store.save(); renderHistory(); } }, 'small')));

  async function next() {
    if (loading) return;
    loading = true;
    previous = scramble ?? previous; scramble = null; renderScramble();
    scramble = await randomScramble();
    loading = false;
    renderScramble();
  }
  function renderScramble() {
    scrambleEl.textContent = scramble ? scramble.map(pretty).join('  ') : 'Generating scramble…';
    preview.replaceChildren(...(scramble ? [netView(applyAlgorithm(SOLVED, scramble))] : []));
  }
  function setPhase(p) {
    phase = p;
    pad.dataset.phase = p;
    startBtn.textContent = p === 'running' ? 'Stop' : 'Start';
    note.textContent = { idle: store.settings.inspection ? 'Press space to begin 15 s inspection' : 'Hold space or touch, release to start', inspect: 'Inspecting. Hold, then release to start', holding: 'Keep holding…', ready: 'Release to start', running: 'Press any key or touch to stop' }[p];
  }
  function inspectLoop() {
    const s = (performance.now() - inspectStart) / 1000;
    penalty = s > 17 ? 'dnf' : s > 15 ? 2000 : 0;
    display.textContent = penalty === 'dnf' ? 'DNF' : penalty ? '+2' : String(Math.ceil(15 - s));
    raf = requestAnimationFrame(inspectLoop);
  }
  function press() {
    if (phase === 'running') { finish(); return; }
    if (phase !== 'idle' && phase !== 'inspect') return;
    if (store.settings.inspection && phase === 'idle') { penalty = 0; inspectStart = performance.now(); setPhase('inspect'); inspectLoop(); return; }
    wasInspecting = phase === 'inspect';
    setPhase('holding');
    holdTimer = setTimeout(() => setPhase('ready'), store.settings.holdMs);
  }
  function release() {
    clearTimeout(holdTimer);
    if (phase === 'ready') run();
    else if (phase === 'holding') setPhase(wasInspecting ? 'inspect' : 'idle');
  }
  function run() {
    cancelAnimationFrame(raf);
    if (phase === 'idle' || phase === 'ready' && !wasInspecting) penalty = 0;
    wasInspecting = false;
    started = performance.now();
    setPhase('running');
    const loop = () => { display.textContent = formatTime(performance.now() - started); raf = requestAnimationFrame(loop); };
    loop();
  }
  function finish() {
    cancelAnimationFrame(raf);
    shown = Math.round(performance.now() - started);
    store.data.history.push({ ms: shown, penalty, scramble: scramble?.join(' ') ?? '', at: Date.now() });
    store.save();
    display.textContent = formatTime(effective({ ms: shown, penalty }));
    setPhase('idle');
    renderHistory();
    next();
  }
  function reset() {
    cancelAnimationFrame(raf); clearTimeout(holdTimer);
    penalty = 0; wasInspecting = false; display.textContent = '0.00';
    setPhase('idle');
  }
  function renderHistory() {
    const all = store.data.history;
    statsEl.replaceChildren(...[['Best', best(all)], ['Mean', mean(all)], ['Ao5', averageOf(all, 5)], ['Ao12', averageOf(all, 12)]]
      .map(([label, v]) => h('div', { class: 'stat' }, h('span', {}, label), h('b', { class: 'mono' }, formatTime(v)))));
    const top = best(all);
    const rows = all.map((s, i) => {
      const toggle = (value) => { s.penalty = s.penalty === value ? 0 : value; store.save(); renderHistory(); };
      return h('li', { class: effective(s) === top ? 'pb' : '' },
        h('span', { class: 'muted' }, String(i + 1)),
        h('b', { class: 'mono', title: s.scramble }, formatTime(effective(s)) + (s.penalty === 2000 ? '+' : '')),
        h('button', { type: 'button', class: s.penalty === 2000 ? 'on' : '', onclick: () => toggle(2000) }, '+2'),
        h('button', { type: 'button', class: s.penalty === 'dnf' ? 'on' : '', onclick: () => toggle('dnf') }, 'DNF'),
        h('button', { type: 'button', 'aria-label': 'Delete solve', onclick: () => { all.splice(i, 1); store.save(); renderHistory(); } }, '×'));
    }).reverse();
    list.replaceChildren(...(rows.length ? rows.slice(0, 100) : [h('li', { class: 'empty muted' }, 'No solves yet.')]));
  }

  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    el,
    enter() { setPhase('idle'); renderHistory(); renderScramble(); if (!scramble) next(); },
    leave() { reset(); },
    key(e) {
      if (phase === 'running') { if (!e.repeat) finish(); return true; }
      if (e.code === 'Space') { if (!e.repeat) press(); return true; }
      if (e.key === 'Escape') { reset(); return true; }
      return false;
    },
    keyup(e) { if (e.code === 'Space') release(); },
  };
}

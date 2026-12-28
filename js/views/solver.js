import { h, $$, icon, netView, movePad, toast, describe, pretty, colorOf } from '../ui.js';
import { SOLVED, COLOR_NAMES, FACES, analyze, applyMove, applyAlgorithm, parseAlgorithm, isSolved } from '../core/cube.js';
import { solveState, randomScramble } from '../core/solverClient.js';
import { Player } from '../render/player.js';
import { store, EFFORT } from '../store.js';

export function solverView(ctx) {
  let paint = 'U', solution = null, bad = [], solving = false, request = 0, active = false;
  const player = new Player(ctx.cube ?? { setState() {}, animateMove: async () => true }, () => renderPlayback());

  const stage = h('div', { class: 'stage' });
  const badge = h('div', { class: 'move-badge' });
  stage.append(badge);
  const palette = h('div', { class: 'palette', role: 'radiogroup', 'aria-label': 'Paint colour' });
  const netHost = h('div');
  const status = h('p', { class: 'status', role: 'status' });
  const algInput = h('input', { type: 'text', placeholder: "Apply moves, e.g. R U R' U'", 'aria-label': 'Moves to apply', spellcheck: 'false' });
  const solveBtn = h('button', { class: 'btn primary wide', type: 'button', onclick: solve }, 'Solve cube');
  const summary = h('div', { class: 'summary' });
  const chips = h('ol', { class: 'chips' });
  const hint = h('p', { class: 'muted' });
  const progress = h('input', { type: 'range', min: '0', max: '0', value: '0', 'aria-label': 'Solution progress', oninput: (e) => player.seek(+e.target.value) });
  const counter = h('span', { class: 'muted mono' });
  const speed = h('input', { type: 'range', min: '80', max: '1000', step: '20', 'aria-label': 'Animation speed', oninput: (e) => store.set('turnMs', 1080 - +e.target.value) });
  const ctl = (name, label, fn, cls = '') => h('button', { class: `ctl ${cls}`, type: 'button', title: label, 'aria-label': label, onclick: fn }, icon(name));
  const playBtn = ctl('play', 'Play or pause (space)', () => player.toggle(), 'big');
  const controls = [ctl('restart', 'Restart solution', () => player.seek(0)), ctl('prev', 'Previous move (←)', () => player.prev()), playBtn, ctl('next', 'Next move (→)', () => player.next()), ctl('end', 'Jump to end', () => player.seek(player.moves.length))];

  const el = h('section', { class: 'view solver' },
    h('aside', { class: 'card editor' },
      h('header', {}, h('h2', {}, 'Cube editor'), h('p', { class: 'muted' }, 'White on top, green in front.')),
      palette, netHost, status,
      h('div', { class: 'row three' },
        h('button', { class: 'btn small', type: 'button', onclick: () => setCube(SOLVED) }, 'Reset'),
        h('button', { class: 'btn small', type: 'button', onclick: clear }, 'Clear'),
        h('button', { class: 'btn small', type: 'button', onclick: scramble }, 'Scramble')),
      h('button', { class: 'btn small wide', type: 'button', onclick: validate }, 'Validate configuration'),
      h('form', { class: 'row', onsubmit: applyTyped }, algInput, h('button', { class: 'btn small', type: 'submit' }, 'Apply'))),
    h('div', { class: 'center' },
      h('div', { class: 'card stage-card' }, stage,
        h('button', { class: 'btn small ghost view-reset', type: 'button', onclick: () => ctx.cube?.resetView() }, 'Reset view')),
      h('div', { class: 'card playback' },
        h('div', { class: 'row between' }, h('div', { class: 'controls' }, controls), h('label', { class: 'speed' }, 'Speed', speed)),
        h('div', { class: 'row' }, progress, counter)),
      h('div', { class: 'card' }, movePad(manualMove))),
    h('aside', { class: 'card solution' },
      h('h2', {}, 'Solution'), solveBtn, summary, chips, hint,
      h('button', { class: 'btn small', type: 'button', onclick: copy }, 'Copy algorithm')));

  const current = () => ctx.main.state;

  /** Replace the cube (edit, move, scan…) and discard the old solution. */
  function setCube(state, { show = true } = {}) {
    request++; solving = false;
    ctx.main.state = state; solution = null; bad = [];
    player.load(state, []);
    store.data.cube = state; store.save();
    if (show) ctx.cube?.setState(state);
    status.textContent = ''; status.className = 'status';
    render();
  }

  function clear() { setCube([...SOLVED].map((c, i) => (i % 9 === 4 ? c : '.')).join('')); }
  async function scramble() {
    const mine = ++request;
    status.textContent = 'Generating random-state scramble…';
    const moves = await randomScramble();
    if (mine !== request) return;
    setCube(applyAlgorithm(SOLVED, moves));
    status.textContent = `Scramble: ${moves.map(pretty).join(' ')}`;
  }
  function manualMove(move) {
    // Continue from whatever is on screen, including a partly played solution.
    const from = solution ? (ctx.cube?.state ?? player.state) : current();
    const hadSolution = solution !== null;
    setCube(applyMove(from, move), { show: false });
    if (hadSolution) ctx.cube?.setState(from); // cancel any playback animation
    ctx.cube?.animateMove(move, Math.min(store.settings.turnMs, 260));
  }
  function applyTyped(e) {
    e.preventDefault();
    try {
      const moves = parseAlgorithm(algInput.value);
      if (!moves.length) return toast('Type some moves first.', 'error');
      setCube(applyAlgorithm(solution ? player.state : current(), moves));
      algInput.value = '';
    } catch (err) { toast(err.message, 'error'); }
  }
  function validate() {
    const info = analyze(current());
    bad = info.ok ? [] : info.highlight;
    status.textContent = info.ok ? 'Valid cube. Ready to solve.' : info.error;
    status.className = `status ${info.ok ? 'good' : 'error'}`;
    renderNet();
    return info.ok;
  }
  async function solve() {
    if (solving) return;
    if (solution && isSolved(player.state)) return toast('The cube is already solved.');
    if (solution) setCube(player.state); // solve from where the playback stands
    if (!validate()) return toast('This cube cannot be solved as entered.', 'error');
    const state = current();
    if (isSolved(state)) return toast('The cube is already solved.');
    const mine = ++request;
    solving = true; render();
    try {
      const result = await solveState(state, EFFORT[store.settings.effort]);
      if (mine !== request) return;
      solution = result;
      player.load(state, result.moves);
      ctx.cube?.setState(state);
      store.data.solved++; store.save();
      status.textContent = 'Solution found and verified.';
    } catch (err) {
      if (mine !== request) return;
      status.textContent = err.message; status.className = 'status error';
    }
    solving = false; render();
  }
  async function copy() {
    if (!solution) return toast('Solve the cube first.', 'error');
    const text = solution.moves.join(' ');
    try { await navigator.clipboard.writeText(text); toast('Algorithm copied.', 'good'); } catch { toast(text); }
  }

  function renderNet() {
    const shown = solution ? player.state : current();
    netHost.replaceChildren(netView(shown, (i) => {
      const s = [...shown];
      s[i] = paint;
      setCube(s.join(''));
    }, bad));
  }
  function renderPalette() {
    const shown = current();
    palette.replaceChildren(...[...FACES, '.'].map((c) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(paint === c), class: `swatch${paint === c ? ' on' : ''}`, style: `--c:${colorOf(c)}`,
      title: c === '.' ? 'Eraser' : COLOR_NAMES[c], onclick: () => { paint = c; renderPalette(); },
    }, c === '.' ? '×' : String([...shown].filter((x) => x === c).length))));
  }
  function render() {
    renderPalette(); renderNet();
    solveBtn.disabled = solving;
    solveBtn.textContent = solving ? 'Solving…' : 'Solve cube';
    summary.replaceChildren(...(solution
      ? [h('div', {}, h('b', {}, String(solution.length)), h('span', {}, 'moves')), h('div', {}, h('b', {}, String(solution.ms)), h('span', {}, 'ms to compute'))]
      : []));
    chips.replaceChildren(...(solution?.moves ?? []).map((m, i) => h('li', {}, h('button', { type: 'button', title: describe(m), onclick: () => player.seek(i + 1) }, pretty(m)))));
    renderPlayback();
  }
  function renderPlayback() {
    const n = player.moves.length, i = player.index;
    const at = player.busy ? player.active : i;
    controls.forEach((b) => { b.disabled = !n; });
    playBtn.replaceChildren(icon(player.playing ? 'pause' : 'play'));
    progress.max = String(n); progress.value = String(i); progress.disabled = !n;
    progress.style.setProperty('--fill', `${n ? (i / n) * 100 : 0}%`);
    counter.textContent = `${i} / ${n}`;
    $$('button', chips).forEach((b, k) => { b.className = k === at && at < n ? 'now' : k < i ? 'done' : ''; });
    const move = player.moves[at];
    badge.textContent = move ? pretty(move) : '';
    badge.classList.toggle('show', !!move);
    hint.textContent = !n ? (solving ? 'Searching…' : 'Press “Solve cube” to generate a solution.') : move ? `${at + 1}. ${describe(move)}.` : 'Solved.';
    if (solution && active && !player.busy) renderNet();
  }

  return {
    el,
    setCube,
    enter() {
      active = true;
      ctx.showCube(stage, solution ? player.state : current(), manualMove);
      speed.value = String(1080 - store.settings.turnMs);
      render();
    },
    leave() { active = false; player.pause(); if (player.busy) player.seek(player.index); },
    key(e) {
      if (e.code === 'Space') { player.toggle(); return true; }
      if (e.key === 'ArrowRight') { player.next(); return true; }
      if (e.key === 'ArrowLeft') { player.prev(); return true; }
      const f = e.key.toUpperCase();
      if ('RLUDFB'.includes(f) && f.length === 1) { manualMove(e.shiftKey ? `${f}'` : f); return true; }
      return false;
    },
  };
}

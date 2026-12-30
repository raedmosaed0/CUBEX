/** Picture patterns: watch how each one is built, then do it yourself with move checking. */
import { h, $$, icon, pretty, describe, colorOf, movePad } from '../ui.js';
import { SOLVED, COLOR_NAMES, applyAlgorithm, parseAlgorithm } from '../core/cube.js';
import { PATTERNS } from '../data/patterns.js';
import { Player } from '../render/player.js';
import { store } from '../store.js';

const startOf = (p) => applyAlgorithm(SOLVED, p.hold);
const endOf = (p) => applyAlgorithm(startOf(p), p.alg);

/** Flags show the front face; shapes show the three visible faces of a small cube. */
function preview(p) {
  const s = endOf(p);
  if (p.group === 'Flags') return h('div', { class: 'flag-face', 'aria-hidden': true }, [...s.slice(18, 27)].map((c) => h('i', { style: `background:${colorOf(c)}` })));
  // Each face: top-left corner, one step along a row, one step down a column.
  const faces = [[0, [44, 2], [13, 7.5], [-13, 7.5]], [18, [5, 24.5], [13, 7.5], [0, 15]], [9, [44, 47], [13, -7.5], [0, 15]]];
  let body = '';
  for (const [offset, [x, y], [ax, ay], [bx, by]] of faces) {
    for (let i = 0; i < 9; i++) {
      const c = i % 3, r = Math.floor(i / 3);
      const at = (u, v) => `${x + ax * u + bx * v},${y + ay * u + by * v}`;
      body += `<polygon points="${at(c, r)} ${at(c + 1, r)} ${at(c + 1, r + 1)} ${at(c, r + 1)}" fill="${colorOf(s[offset + i])}" stroke="#0a0a0a" stroke-width="1.6"/>`;
    }
  }
  const box = h('div', { class: 'iso' });
  box.innerHTML = `<svg viewBox="3 0 82 94" width="80" height="84" aria-hidden="true">${body}</svg>`;
  return box;
}

export function patternsView(ctx) {
  let group = 'Flags', selected = PATTERNS[0], mode = 'watch', done = 0, half = null, active = false;
  const player = new Player(ctx.cube ?? { setState() {}, animateMove: async () => true }, () => renderSteps());

  const stage = h('div', { class: 'stage' });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const modes = h('div', { class: 'tabs', role: 'tablist' });
  const grid = h('div', { class: 'alg-grid pattern-grid' });
  const name = h('h2'), note = h('p', { class: 'muted' }), grip = h('p', { class: 'grip' });
  const seq = h('div', { class: 'seq' }), hint = h('p', { class: 'status', role: 'status' });
  const ctl = (ic, label, fn, cls = '') => h('button', { class: `ctl ${cls}`, type: 'button', title: label, 'aria-label': label, onclick: fn }, icon(ic));
  const playBtn = ctl('play', 'Play or pause (space)', () => player.toggle(), 'big');
  const watchBar = h('div', { class: 'controls' }, ctl('restart', 'Restart', () => player.seek(0)), ctl('prev', 'Previous move (←)', () => player.prev()), playBtn, ctl('next', 'Next move (→)', () => player.next()));
  const tryBar = h('div', { class: 'col' }, movePad(turn),
    h('button', { class: 'btn small wide', type: 'button', onclick: () => restart() }, 'Start again from solved'));

  const panel = h('aside', { class: 'card side demo' }, name, note, grip, modes,
    h('div', { class: 'stage-card small-stage' }, stage), seq, hint, watchBar, tryBar,
    h('p', { class: 'muted' }, 'Clockwise means clockwise while you look at that face. ′ is anticlockwise, 2 is a half turn.'));
  const el = h('section', { class: 'view library patterns' },
    h('div', { class: 'center' }, tabs, grid), panel);

  const moves = () => parseAlgorithm(selected.alg);

  /** Put the cube back to the starting grip for the current mode. */
  function restart() {
    done = 0; half = null;
    player.load(startOf(selected), moves());
    ctx.cube?.setState(player.base);
    renderSteps();
  }

  /** A turn made by the user: keep it if it is the next step, otherwise undo it. */
  function turn(move) {
    if (mode !== 'try') return;
    const list = moves(), expected = list[done];
    if (!expected) return;
    const ms = Math.min(store.settings.turnMs, 260);
    const face = expected[0];
    const isHalf = expected.endsWith('2') && (move === face || move === `${face}'`);
    const ok = move === expected || (half ? move === half : isHalf);
    ctx.cube?.animateMove(move, ms);
    if (!ok) {
      const undo = move.endsWith('2') ? move : move.endsWith("'") ? move[0] : `${move}'`;
      ctx.cube?.animateMove(undo, ms);
      return renderSteps(`Not that one (${pretty(move)}), so it was undone.`);
    }
    if (move !== expected && !half) half = move;
    else { half = null; done++; }
    renderSteps();
  }

  function renderSteps(warning = '') {
    const list = player.moves, trying = mode === 'try';
    const index = trying ? done : player.index;
    const at = !trying && player.busy ? player.active : index;
    $$('button', seq).forEach((b, i) => { b.className = i === at ? 'now' : i < index ? 'done' : ''; });
    playBtn.replaceChildren(icon(player.playing ? 'pause' : 'play'));
    const next = list[at];
    const step = next ? `Step ${at + 1} of ${list.length}: ${describe(next)}.` : `Done. That is ${selected.name}.`;
    hint.textContent = warning ? `${warning} ${step}` : half ? `${step} One more quarter turn the same way.` : step;
    hint.className = `status ${warning ? 'error' : next ? '' : 'good'}`;
  }

  function setMode(value) {
    mode = value;
    if (ctx.cube) ctx.cube.onUserMove = mode === 'try' ? turn : null;
    watchBar.hidden = mode !== 'watch';
    tryBar.hidden = mode !== 'try';
    renderModes();
    restart();
  }

  function select(p) {
    selected = p;
    name.textContent = p.name;
    note.textContent = p.note ?? `The ${p.name} flag on the face in front of you.`;
    const s = startOf(p);
    grip.textContent = `Start with a solved cube. Hold it with the ${COLOR_NAMES[s[22]].toLowerCase()} centre facing you and the ${COLOR_NAMES[s[4]].toLowerCase()} centre on top.`;
    seq.replaceChildren(...moves().map((m, i) => h('button', { type: 'button', title: describe(m), onclick: () => mode === 'watch' && player.seek(i + 1) }, pretty(m))));
    $$('.alg', grid).forEach((c) => c.classList.toggle('on', c.dataset.id === p.id));
    // Flags are pictures on the front face, so look at it more directly.
    if (active) {
      ctx.cube?.resetView();
      if (p.group === 'Flags' && ctx.cube) Object.assign(ctx.cube.view, { theta: 0.34, phi: 1.22 });
    }
    restart();
  }

  function renderGrid() {
    grid.replaceChildren(...PATTERNS.filter((p) => p.group === group).map((p) => h('button', {
      type: 'button', class: `card alg${p === selected ? ' on' : ''}`, 'data-id': p.id,
      onclick: () => { select(p); if (matchMedia('(max-width: 920px)').matches) panel.scrollIntoView({ behavior: 'smooth' }); },
    }, preview(p), h('strong', {}, p.name), h('span', { class: 'muted' }, `${parseAlgorithm(p.alg).length} moves`))));
  }
  const tabButtons = (items, current, pick) => items.map(([value, label]) =>
    h('button', { type: 'button', role: 'tab', class: value === current ? 'on' : '', 'aria-selected': String(value === current), onclick: () => pick(value) }, label));
  function renderTabs() {
    tabs.replaceChildren(...tabButtons([['Flags', 'Flags'], ['Shapes', 'Shapes']], group, (g) => { group = g; renderTabs(); renderGrid(); select(PATTERNS.find((p) => p.group === g)); }));
  }
  function renderModes() {
    modes.replaceChildren(...tabButtons([['watch', 'Watch how'], ['try', 'Do it yourself']], mode, setMode));
  }

  return {
    el,
    enter() {
      active = true;
      ctx.showCube(stage, startOf(selected));
      renderTabs(); renderGrid(); select(selected); setMode(mode);
    },
    leave() { active = false; player.pause(); ctx.cube?.resetView(); },
    key(e) {
      if (mode === 'try') {
        const f = e.key.toUpperCase();
        if (f.length === 1 && 'RLUDFB'.includes(f)) { turn(e.shiftKey ? `${f}'` : f); return true; }
        return false;
      }
      if (e.code === 'Space') { player.toggle(); return true; }
      if (e.key === 'ArrowRight') { player.next(); return true; }
      if (e.key === 'ArrowLeft') { player.prev(); return true; }
      return false;
    },
  };
}

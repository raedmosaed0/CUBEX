import { h, $$, icon, pretty, describe, colorOf, toast } from '../ui.js';
import { SOLVED, FACES, applyAlgorithm, parseAlgorithm, invertAlgorithm } from '../core/cube.js';
import { ALGORITHMS } from '../data/algorithms.js';
import { Player } from '../render/player.js';
import { store } from '../store.js';

const CATS = ['Basics', 'F2L', 'OLL', 'PLL', 'Notation'];

/** Starting position for an algorithm, with cube rotations undone so centres sit at home. */
export function caseState(alg) {
  const s = applyAlgorithm(SOLVED, invertAlgorithm(parseAlgorithm(alg)));
  for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) {
    const t = applyAlgorithm(s, `${a} ${b}`);
    if (FACES.every((f, i) => t[i * 9 + 4] === f)) return { state: t, fix: parseAlgorithm(`${a} ${b}`) };
  }
  return { state: s, fix: [] };
}

/** Top view: the U face plus the upper sticker row of each side. */
function diagram(state, cat) {
  const tone = (i) => (cat === 'OLL' && state[i] !== 'U' ? '#3b3b3b' : colorOf(state[i]));
  const rect = (i, x, y, w, ht) => `<rect x="${x}" y="${y}" width="${w}" height="${ht}" rx="2" fill="${tone(i)}"/>`;
  let body = '';
  for (let k = 0; k < 9; k++) body += rect(k, 12 + (k % 3) * 22, 12 + Math.floor(k / 3) * 22, 20, 20);
  for (let k = 0; k < 3; k++) {
    body += rect(45 + (2 - k), 12 + k * 22, 2, 20, 7);  // back
    body += rect(18 + k, 12 + k * 22, 79, 20, 7);       // front
    body += rect(36 + k, 2, 12 + k * 22, 7, 20);        // left
    body += rect(9 + (2 - k), 79, 12 + k * 22, 7, 20);  // right
  }
  const svg = h('div', { class: 'diagram' });
  svg.innerHTML = `<svg viewBox="0 0 88 88" aria-hidden="true">${body}</svg>`;
  return svg;
}

export function algorithmsView(ctx) {
  let cat = 'Basics', selected = ALGORITHMS[0], query = '';
  const player = new Player(ctx.cube ?? { setState() {}, animateMove: async () => true }, () => renderPlayer());
  const stage = h('div', { class: 'stage' });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const grid = h('div', { class: 'alg-grid' });
  const name = h('h2'), note = h('p', { class: 'muted' }), seq = h('div', { class: 'seq' }), hint = h('p', { class: 'muted' });
  const search = h('input', { type: 'search', placeholder: 'Search by name or moves', 'aria-label': 'Search algorithms', oninput: (e) => { query = e.target.value.trim().toLowerCase(); renderGrid(); } });
  const ctl = (ic, label, fn, cls = '') => h('button', { class: `ctl ${cls}`, type: 'button', title: label, 'aria-label': label, onclick: fn }, icon(ic));
  const playBtn = ctl('play', 'Play or pause', () => player.toggle(), 'big');

  const el = h('section', { class: 'view library' },
    h('div', { class: 'center' }, h('div', { class: 'row between wrap' }, tabs, search), grid),
    h('aside', { class: 'card side demo' }, name, note,
      h('div', { class: 'stage-card small-stage' }, stage), seq,
      h('div', { class: 'controls' }, ctl('restart', 'Restart', () => player.seek(0)), ctl('prev', 'Previous move', () => player.prev()), playBtn, ctl('next', 'Next move', () => player.next())),
      hint,
      h('button', { class: 'btn small wide', type: 'button', onclick: () => ctx.drill(selected.alg) }, 'Practise this algorithm')));

  function select(a, autoplay = false) {
    selected = a;
    // Play from the true inverse position so the final frame is the solved orientation.
    const from = applyAlgorithm(SOLVED, invertAlgorithm(parseAlgorithm(a.alg)));
    player.load(from, parseAlgorithm(a.alg));
    ctx.cube?.setState(from);
    name.textContent = a.name;
    note.textContent = a.note ?? `${a.cat} case. Starts from the position this algorithm solves.`;
    seq.replaceChildren(...player.moves.map((m, i) => h('button', { type: 'button', title: describe(m), onclick: () => player.seek(i + 1) }, pretty(m))));
    $$('.alg', grid).forEach((c) => c.classList.toggle('on', c.dataset.id === a.id));
    renderPlayer();
    if (autoplay) player.play();
  }
  function renderPlayer() {
    const at = player.busy ? player.active : player.index;
    playBtn.replaceChildren(icon(player.playing ? 'pause' : 'play'));
    $$('button', seq).forEach((b, i) => { b.className = i === at ? 'now' : i < player.index ? 'done' : ''; });
    hint.textContent = player.moves[at] ? describe(player.moves[at]) : 'Complete.';
  }
  function renderGrid() {
    if (cat === 'Notation' && !query) {
      const items = ['R', "R'", 'R2', 'L', 'U', 'D', 'F', 'B', 'r', 'f', 'M', 'E', 'S', 'x', 'y', 'z'];
      grid.replaceChildren(h('p', { class: 'muted full' }, 'A letter is a clockwise turn seen from that face. ′ reverses it and 2 is a half turn. Lower case turns two layers, M E S are slices and x y z rotate the whole cube. Select any card to watch it.'),
        ...items.map((m) => h('button', { type: 'button', class: 'card notation', onclick: () => demoMove(m) }, h('b', {}, pretty(m)), h('span', {}, describe(m)))));
      return;
    }
    const found = ALGORITHMS.filter((a) => (query ? `${a.name} ${a.alg}`.toLowerCase().includes(query) : a.cat === cat));
    grid.replaceChildren(...(found.length ? found.map((a) => h('button', {
      type: 'button', class: `card alg${a === selected ? ' on' : ''}`, 'data-id': a.id, onclick: () => select(a, true),
    }, diagram(caseState(a.alg).state, a.cat), h('strong', {}, a.name), h('code', {}, pretty(a.alg).replaceAll("'", '′')))) : [h('p', { class: 'muted full' }, 'No algorithms match.')]));
  }
  function demoMove(m) {
    selected = { alg: m };
    player.load(SOLVED, [m]);
    ctx.cube?.setState(SOLVED);
    name.textContent = `Move ${pretty(m)}`; note.textContent = describe(m);
    seq.replaceChildren(h('button', { type: 'button', onclick: () => player.seek(1) }, pretty(m)));
    renderPlayer();
    player.play();
  }
  function renderTabs() {
    tabs.replaceChildren(...CATS.map((c) => h('button', { type: 'button', role: 'tab', class: c === cat ? 'on' : '', 'aria-selected': String(c === cat), onclick: () => { cat = c; query = ''; search.value = ''; renderTabs(); renderGrid(); } }, c)));
  }

  return {
    el,
    enter() { ctx.showCube(stage, SOLVED); renderTabs(); renderGrid(); select(selected.id ? selected : ALGORITHMS[0]); },
    leave() { player.pause(); },
    key(e) {
      if (e.code === 'Space') { player.toggle(); return true; }
      if (e.key === 'ArrowRight') { player.next(); return true; }
      if (e.key === 'ArrowLeft') { player.prev(); return true; }
      return false;
    },
  };
}

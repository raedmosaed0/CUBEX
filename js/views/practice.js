import { h, movePad, toast, pretty, formatTime } from '../ui.js';
import { SOLVED, applyMove, applyAlgorithm, parseAlgorithm, invertAlgorithm, invertMove, isSolved, normalizeColors } from '../core/cube.js';
import { randomScramble, solveState } from '../core/solverClient.js';
import { Player } from '../render/player.js';
import { store, EFFORT } from '../store.js';

export function practiceView(ctx) {
  let state = SOLVED, start = SOLVED, history = [], scramble = [], drill = null, began = 0, ended = 0, tick = 0, request = 0;
  const player = new Player(ctx.cube ?? { setState() {}, animateMove: async () => true }, () => { if (player.busy && drill) info.textContent = `Demonstrating ${player.index + 1} / ${player.moves.length}`; });

  const stage = h('div', { class: 'stage' });
  const title = h('div', { class: 'scramble' });
  const info = h('p', { class: 'status', role: 'status' });
  const count = h('b'), clock = h('b'), log = h('div', { class: 'log mono' });
  const input = h('input', { type: 'text', placeholder: "Algorithm, e.g. R U R' U R U2 R'", 'aria-label': 'Algorithm to practise', spellcheck: 'false' });

  const btn = (text, fn, cls = '') => h('button', { class: `btn ${cls}`, type: 'button', onclick: fn }, text);
  const el = h('section', { class: 'view split' },
    h('div', { class: 'center' },
      h('div', { class: 'card' }, title),
      h('div', { class: 'card stage-card' }, stage, btn('Reset view', () => ctx.cube?.resetView(), 'small ghost view-reset')),
      h('div', { class: 'card' }, movePad(userMove), h('p', { class: 'muted' }, 'Swipe stickers to turn layers, or type R L U D F B (Shift for ′). M E S x y z also work.'))),
    h('aside', { class: 'card side' },
      h('h2', {}, 'Practice'),
      h('div', { class: 'summary' }, h('div', {}, count, h('span', {}, 'moves')), h('div', {}, clock, h('span', {}, 'time'))),
      btn('New scramble', newScramble, 'primary wide'),
      h('div', { class: 'row three' }, btn('Undo', undo, 'small'), btn('Restart', restart, 'small'), btn('Solved', () => begin(SOLVED, [], 'Free play'), 'small')),
      btn('Show me a solution', demoSolution, 'small wide'),
      info, log,
      h('h3', {}, 'Algorithm drill'),
      h('form', { class: 'col', onsubmit: (e) => { e.preventDefault(); startDrill(input.value); } }, input,
        h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'submit' }, 'Set up case'), btn('Demonstrate', demoDrill, 'small')))));

  function begin(from, moves, label) {
    request++;
    state = start = from; scramble = moves; history = []; began = ended = 0; drill = null;
    player.load(from, []);
    ctx.cube?.setState(state);
    title.textContent = label;
    info.textContent = ''; info.className = 'status';
    render();
  }
  async function newScramble() {
    begin(SOLVED, [], 'Generating scramble…');
    const mine = request;
    const moves = await randomScramble();
    if (mine !== request) return;
    begin(applyAlgorithm(SOLVED, moves), moves, moves.map(pretty).join(' '));
  }
  /** Keep whatever part of a demonstration has been played. */
  function adopt() {
    if (!player.moves.length) return false;
    history.push(...player.moves.slice(0, player.index));
    state = player.state;
    player.load(state, []);
    return true;
  }
  /** Stop a demonstration and continue from exactly what is on screen. */
  function takeOver() {
    if (!adopt()) return;
    ctx.cube?.setState(state);
  }
  function userMove(move) {
    takeOver();
    state = applyMove(state, move);
    history.push(move);
    if (!began && !/^[xyz]/.test(move)) began = Date.now();
    ctx.cube?.animateMove(move, Math.min(store.settings.turnMs, 220));
    if (isSolved(normalizeColors(state)) && began && !ended) {
      ended = Date.now();
      info.textContent = drill ? `Drill complete in ${formatTime(ended - began)}.` : `Solved in ${history.length} moves, ${formatTime(ended - began)}.`;
      info.className = 'status good';
    } else if (ended) { began = ended = 0; info.textContent = ''; }
    render();
  }
  function undo() {
    takeOver();
    const last = history.pop();
    if (!last) return toast('Nothing to undo.');
    state = applyMove(state, invertMove(last));
    ctx.cube?.animateMove(invertMove(last), 180);
    render();
  }
  function restart() {
    state = start; history = []; began = ended = 0;
    player.load(state, []); ctx.cube?.setState(state);
    info.textContent = 'Back to the starting position.'; info.className = 'status';
    render();
  }
  function startDrill(text) {
    try {
      const moves = parseAlgorithm(text);
      if (!moves.length) return toast('Enter an algorithm first.', 'error');
      begin(applyAlgorithm(SOLVED, invertAlgorithm(moves)), [], `Drill: ${moves.map(pretty).join(' ')}`);
      drill = moves;
      info.textContent = 'Perform the algorithm to solve the cube.';
    } catch (err) { toast(err.message, 'error'); }
  }
  function demoDrill() {
    if (!drill) startDrill(input.value);
    if (!drill) return;
    restart();
    player.load(state, drill);
    player.play();
  }
  async function demoSolution() {
    if (isSolved(state)) return toast('Already solved. Try a new scramble.');
    const mine = ++request;
    info.textContent = 'Solving…';
    try {
      const { moves } = await solveState(state, EFFORT[store.settings.effort]);
      if (mine !== request) return;
      ctx.cube?.setState(state);
      began = ended = 0;
      player.load(state, moves);
      info.textContent = `Solution: ${moves.map(pretty).join(' ')}`;
      await player.play();
      if (mine !== request) return;
      adopt();
      render();
    } catch (err) { info.textContent = err.message; info.className = 'status error'; }
  }
  function render() {
    count.textContent = String(history.length);
    clock.textContent = formatTime(began ? (ended || Date.now()) - began : 0);
    log.textContent = history.map(pretty).join(' ');
    if (!title.textContent) title.textContent = 'Free play';
  }

  return {
    el,
    startDrill(text) { input.value = text; startDrill(text); },
    enter() {
      ctx.showCube(stage, state, userMove);
      render();
      tick = setInterval(() => { if (began && !ended) clock.textContent = formatTime(Date.now() - began); }, 50);
    },
    leave() {
      clearInterval(tick);
      adopt();
      request++;
      if (title.textContent === 'Generating scramble…') title.textContent = 'Free play';
    },
    key(e) {
      const k = e.key;
      if (k === 'Backspace') { undo(); return true; }
      if (k.length !== 1) return false;
      const base = 'rludfbmes'.includes(k.toLowerCase()) ? k.toUpperCase() : 'xyz'.includes(k.toLowerCase()) ? k.toLowerCase() : null;
      if (!base) return false;
      userMove(e.shiftKey ? `${base}'` : base);
      return true;
    },
  };
}

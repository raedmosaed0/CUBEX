import { h, icon, formatTime } from '../ui.js';
import { store } from '../store.js';
import { best, averageOf } from '../core/stats.js';

export function overviewView(ctx) {
  const stats = h('div', { class: 'stats' });
  const stage = h('div', { class: 'stage hero-stage' });
  const action = (route, ic, title, text) => h('button', { class: 'card action', type: 'button', onclick: () => ctx.go(route) }, icon(ic), h('strong', {}, title), h('span', {}, text));
  const el = h('section', { class: 'view overview' },
    h('div', { class: 'card hero' },
      h('div', { class: 'hero-copy' },
        h('h1', {}, 'Any scramble.', h('br'), h('em', {}, 'Solved.')),
        h('p', {}, 'Paint or scan your cube and CUBEX computes a real two-phase solution, then walks you through it turn by turn.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => ctx.go('solver') }, 'Open solver'),
          h('button', { class: 'btn', type: 'button', onclick: () => ctx.go('scanner') }, 'Scan my cube'))),
      stage),
    stats,
    h('div', { class: 'actions' },
      action('solver', 'cube', 'Cube Solver', 'Edit, validate and solve any position'),
      action('practice', 'target', 'Practice', 'Random scrambles and algorithm drills'),
      action('timer', 'timer', 'Timer', 'Scrambles, averages and history'),
      action('algorithms', 'book', 'Algorithms', 'Full OLL and PLL with animations')));
  return {
    el,
    enter() {
      const list = store.data.history;
      stats.replaceChildren(...[['Cubes solved by CUBEX', store.data.solved], ['Timed solves', list.length], ['Best time', formatTime(best(list))], ['Average of 5', formatTime(averageOf(list, 5))]]
        .map(([label, value]) => h('div', { class: 'card stat' }, h('span', {}, label), h('b', {}, String(value)))));
      ctx.showCube(stage, ctx.main.state.includes('.') ? ctx.SOLVED : ctx.main.state);
      ctx.cube?.setAutoRotate(true);
    },
  };
}

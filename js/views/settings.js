import { h, toast } from '../ui.js';
import { store } from '../store.js';

export function settingsView() {
  const body = h('div', { class: 'settings' });
  const el = h('section', { class: 'view' }, h('div', { class: 'card narrow' }, h('h2', {}, 'Settings'), body));
  const row = (label, help, control) => h('label', { class: 'setting' }, h('span', {}, h('strong', {}, label), h('small', {}, help)), control);
  const select = (key, options, parse = String) => h('select', { onchange: (e) => store.set(key, parse(e.target.value)) },
    options.map(([v, t]) => h('option', { value: v, selected: String(store.settings[key]) === String(v) }, t)));
  const toggle = (key) => h('input', { type: 'checkbox', class: 'switch', checked: store.settings[key], onchange: (e) => store.set(key, e.target.checked) });

  function render() {
    body.replaceChildren(
      row('Animation speed', 'Time taken by one quarter turn', select('turnMs', [
        ...([600, 320, 180, 90].includes(store.settings.turnMs) ? [] : [[store.settings.turnMs, `Custom (${store.settings.turnMs} ms)`]]),
        [600, 'Slow'], [320, 'Normal'], [180, 'Fast'], [90, 'Very fast']], Number)),
      row('Solver effort', 'Longer searches can find shorter solutions', select('effort', [['fast', 'Fast'], ['balanced', 'Balanced'], ['deep', 'Deep (up to 6 s)']])),
      row('Sticker colours', 'Palette used everywhere', select('palette', [['classic', 'Classic'], ['bright', 'Bright'], ['soft', 'Soft']])),
      row('Swipe to turn', 'Drag a sticker to turn its layer', toggle('dragTurns')),
      row('Highlight moving layer', 'Glow the layer while it turns', toggle('highlight')),
      row('Inspection time', '15 second WCA inspection before timing', toggle('inspection')),
      row('Timer hold delay', 'How long to hold before release starts the timer', select('holdMs', [[0, 'None'], [300, '0.3 s'], [550, '0.55 s']], Number)),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', type: 'button', onclick: exportData }, 'Export data'),
        h('button', { class: 'btn danger', type: 'button', onclick: () => { if (confirm('Reset all settings and history?')) { store.reset(); location.reload(); } } }, 'Reset everything')));
  }
  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' }));
    h('a', { href: url, download: 'cubex-data.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Data exported.', 'good');
  }
  return { el, enter: render };
}

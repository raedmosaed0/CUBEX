/** Small DOM helpers shared by every view. */
import { PALETTES, store } from './store.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

const ICONS = {
  home: 'M5.500 4h3A1.500 1.500 0 0 1 10 5.500v3A1.500 1.500 0 0 1 8.500 10h-3A1.500 1.500 0 0 1 4 8.500v-3A1.500 1.500 0 0 1 5.500 4zM15.500 4h3A1.500 1.500 0 0 1 20 5.500v3a1.500 1.500 0 0 1-1.500 1.500h-3A1.500 1.500 0 0 1 14 8.500v-3A1.500 1.500 0 0 1 15.500 4zM5.500 14h3a1.500 1.500 0 0 1 1.500 1.500v3A1.500 1.500 0 0 1 8.500 20h-3A1.500 1.500 0 0 1 4 18.500v-3A1.500 1.500 0 0 1 5.500 14zM15.500 14h3a1.500 1.500 0 0 1 1.500 1.500v3a1.500 1.500 0 0 1-1.500 1.500h-3a1.500 1.500 0 0 1-1.500-1.500v-3a1.500 1.500 0 0 1 1.500-1.500z',
  cube: 'M12 2.800 20 7.400v9.200l-8 4.600-8-4.600V7.400zM4.300 7.600 12 12l7.700-4.400M12 12v9',
  camera: 'M8 3.500H6A2.500 2.500 0 0 0 3.500 6v2M16 3.500h2A2.500 2.500 0 0 1 20.500 6v2M20.500 16v2a2.500 2.500 0 0 1-2.500 2.500h-2M8 20.500H6A2.500 2.500 0 0 1 3.500 18v-2M9.500 8.500h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z',
  target: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M12 2v4M12 18v4M2 12h4M18 12h4',
  timer: 'M12 5.500a7.750 7.750 0 1 0 0 15.500 7.750 7.750 0 0 0 0-15.500M12 9.500v4l2.500 1.700M9.500 2.500h5M12 2.500v3M18.200 6.300l1.300-1.300',
  book: 'M12 6.500C10 4.800 7 4.500 3.500 5v13.500c3.500-.500 6.500-.200 8.500 1.500 2-1.700 5-2 8.500-1.500V5c-3.500-.500-6.500-.200-8.500 1.500zM12 6.500V20',
  settings: 'M4 7h8M18 7h2M4 17h2M12 17h8M15 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M9 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5',
  flag: 'M5 21V4M5 4.500h13l-2.500 4.200L18 13H5',
  menu: 'M4 7h16M4 12h16M4 17h10', close: 'M6 6l12 12M18 6 6 18',
  panel: 'M6 4h12a2.500 2.500 0 0 1 2.500 2.500v11A2.500 2.500 0 0 1 18 20H6a2.500 2.500 0 0 1-2.500-2.500v-11A2.500 2.500 0 0 1 6 4zM9.500 4v16',
  play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', next: 'M6 5l9 7-9 7zM18 5v14',
  prev: 'M18 5l-9 7 9 7zM6 5v14', restart: 'M5 12a7 7 0 1 0 2-5L4 10M4 4v6h6', end: 'M4 5l7 7-7 7zM12 5l7 7-7 7z',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONS[name]);
  s.append(p);
  return s;
}

export const colorOf = (c) => PALETTES[store.settings.palette]?.[c] ?? '#2b2b2b';

let toastTimer;
export function toast(message, type = 'info') {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3200);
}

const NET_POS = { U: [2, 1], L: [1, 2], F: [2, 2], R: [3, 2], B: [4, 2], D: [2, 3] };
const ORDER = 'URFDLB';
/** Flat cube net. onSticker(index) makes the non-centre stickers editable. */
export function netView(state, onSticker, highlight = []) {
  return h('div', { class: `net${onSticker ? ' editable' : ''}` }, [...ORDER].map((face, f) =>
    h('div', { class: 'face', style: `grid-column:${NET_POS[face][0]};grid-row:${NET_POS[face][1]}`, title: face },
      Array.from({ length: 9 }, (_, i) => {
        const index = f * 9 + i, centre = i === 4;
        const attrs = { class: `sticker${highlight.includes(index) ? ' bad' : ''}`, style: `background:${colorOf(state[index])}` };
        if (!onSticker) return h('span', attrs);
        return h('button', { ...attrs, type: 'button', 'data-i': index, disabled: centre, 'aria-label': `${face} face sticker ${i + 1}`, onclick: () => onSticker(index) }, centre ? face : '');
      }))));
}

export const WORDS = { U: 'top', D: 'bottom', R: 'right', L: 'left', F: 'front', B: 'back' };
export function describe(move) {
  const turn = move[1] === '2' ? 'a half turn' : `a quarter turn ${move[1] === "'" ? 'anticlockwise' : 'clockwise'}`;
  const f = move[0];
  if (WORDS[f]) return `Turn the ${WORDS[f]} face ${turn}`;
  if ('urfdlb'.includes(f)) return `Turn the two ${WORDS[f.toUpperCase()]} layers ${turn}`;
  const slice = { M: 'middle slice (like L)', E: 'equator slice (like D)', S: 'standing slice (like F)', x: 'whole cube (like R)', y: 'whole cube (like U)', z: 'whole cube (like F)' };
  return `Turn the ${slice[f]} ${turn}`;
}

/** Buttons for the standard face turns. */
export function movePad(onMove) {
  return h('div', { class: 'movepad' }, ['', "'"].flatMap((s) => [...'RLUDFB'].map((f) =>
    h('button', { type: 'button', class: 'key', title: describe(f + s), onclick: () => onMove(f + s) }, f + s.replace("'", '′')))));
}
export const pretty = (m) => m.replace("'", '′');

export function formatTime(ms) {
  if (ms == null) return '–';
  if (!Number.isFinite(ms)) return 'DNF';
  const cs = Math.floor(ms / 10), m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60, c = String(cs % 100).padStart(2, '0');
  return m ? `${m}:${String(s).padStart(2, '0')}.${c}` : `${s}.${c}`;
}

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
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', cube: 'M12 3 4 7.5v9L12 21l8-4.500v-9zM4 7.5l8 4.500 8-4.500M12 12v9',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  timer: 'M12 6a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 10v4l3 2M9 2h6', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6', play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', next: 'M6 5l9 7-9 7zM18 5v14',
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

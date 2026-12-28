import { h, netView, toast, colorOf } from '../ui.js';
import { COLOR_NAMES, analyze } from '../core/cube.js';
import { guessColor, classifyCube } from '../core/vision.js';

const ORDER = 'URFDLB';
const TOP = { U: 'B', R: 'U', F: 'U', D: 'F', L: 'U', B: 'U' };
const GRID = 0.72; // fraction of the square preview covered by the 3×3 guide

export function scannerView(ctx) {
  let stream = null, facing = 'environment', face = 0, loop = 0, paint = 'U';
  let samples = Array(54).fill(null), result = '.'.repeat(54).split('');
  const centres = () => [...ORDER].forEach((c, f) => { result[f * 9 + 4] = c; });
  centres();

  const video = h('video', { playsinline: true, muted: true, autoplay: true });
  video.muted = true;
  const cells = Array.from({ length: 9 }, () => h('i'));
  const overlay = h('div', { class: 'scan-grid' }, cells);
  const placeholder = h('div', { class: 'scan-empty' }, h('p', {}, 'Camera is off.'), h('p', { class: 'muted' }, 'Start the camera, or upload one photo per face.'));
  const frame = h('div', { class: 'scan-frame' }, video, overlay, placeholder);
  const prompt = h('div', { class: 'scan-prompt' });
  const message = h('p', { class: 'status', role: 'status' });
  const steps = h('div', { class: 'steps' });
  const netHost = h('div');
  const palette = h('div', { class: 'palette' });
  const startBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => (stream ? stop() : start()) }, 'Start camera');
  const captureBtn = h('button', { class: 'btn', type: 'button', onclick: capture, disabled: true }, 'Capture face');
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: upload });

  const el = h('section', { class: 'view scanner' },
    h('div', { class: 'card' },
      h('h2', {}, 'Cube scanner'), prompt, frame, steps,
      h('div', { class: 'row wrap' }, startBtn, captureBtn,
        h('button', { class: 'btn', type: 'button', onclick: () => { facing = facing === 'user' ? 'environment' : 'user'; if (stream) { stop(); start(); } else toast('Camera direction switched.'); } }, 'Switch camera'),
        h('button', { class: 'btn', type: 'button', onclick: () => frame.classList.toggle('mirror') }, 'Mirror preview'),
        h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, 'Upload photo'), file),
      message),
    h('div', { class: 'card' },
      h('h2', {}, 'Review and correct'), h('p', { class: 'muted' }, 'Pick a colour, then tap any sticker that was read wrongly.'),
      palette, netHost,
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', type: 'button', onclick: use }, 'Validate and solve'),
        h('button', { class: 'btn', type: 'button', onclick: reset }, 'Start over'))));

  function render() {
    const f = ORDER[face];
    prompt.replaceChildren(h('b', {}, `Face ${face + 1} of 6: ${COLOR_NAMES[f]} centre`), h('span', {}, `Hold it so the ${COLOR_NAMES[TOP[f]].toLowerCase()} centre is on top.`));
    steps.replaceChildren(...[...ORDER].map((c, i) => h('button', {
      type: 'button', class: `step${i === face ? ' on' : ''}${samples[i * 9] ? ' done' : ''}`, style: `--c:${colorOf(c)}`,
      onclick: () => { face = i; render(); },
    }, samples[i * 9] ? '✓' : String(i + 1))));
    palette.replaceChildren(...[...ORDER].map((c) => h('button', { type: 'button', class: `swatch${paint === c ? ' on' : ''}`, style: `--c:${colorOf(c)}`, title: COLOR_NAMES[c], onclick: () => { paint = c; render(); } }, String(result.filter((x) => x === c).length))));
    netHost.replaceChildren(netView(result.join(''), (i) => { result[i] = paint; render(); }));
    captureBtn.disabled = !stream;
    startBtn.textContent = stream ? 'Stop camera' : 'Start camera';
    placeholder.hidden = !!stream;
  }
  const say = (text, type = '') => { message.textContent = text; message.className = `status ${type}`; };

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return say('This browser cannot open the camera here. Use https or localhost, or upload photos.', 'error');
    startBtn.disabled = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (!el.isConnected || el.hidden) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      video.srcObject = s;
      await video.play();
      say('Line the face up with the grid, then capture (or press space).');
      live();
    } catch (err) {
      say(err.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in your browser, or upload photos.'
        : err.name === 'NotFoundError' ? 'No camera found. You can upload photos instead.' : `Could not start the camera: ${err.message}`, 'error');
    } finally { startBtn.disabled = false; render(); }
  }
  function stop() {
    clearInterval(loop);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null; video.srcObject = null;
    cells.forEach((c) => { c.style.removeProperty('--dot'); });
    render();
  }

  /** Median-like sample of the centre of each grid cell in a square crop of the source. */
  function read(source, width, height) {
    const size = Math.min(width, height), canvas = document.createElement('canvas');
    canvas.width = canvas.height = 300;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(source, (width - size) / 2, (height - size) / 2, size, size, 0, 0, 300, 300);
    const cell = (300 * GRID) / 3, origin = (300 * (1 - GRID)) / 2, w = Math.round(cell * 0.36);
    return Array.from({ length: 9 }, (_, i) => {
      const x = origin + (i % 3 + 0.5) * cell - w / 2, y = origin + (Math.floor(i / 3) + 0.5) * cell - w / 2;
      const d = g.getImageData(Math.round(x), Math.round(y), w, w).data;
      const channels = [0, 1, 2].map((k) => {
        const v = [];
        for (let p = k; p < d.length; p += 4) v.push(d[p]);
        v.sort((a, b) => a - b);
        const mid = v.slice(v.length >> 2, (3 * v.length) >> 2); // trim glare and gaps
        return mid.reduce((a, b) => a + b, 0) / mid.length;
      });
      return channels;
    });
  }
  function live() {
    clearInterval(loop);
    loop = setInterval(() => {
      if (!video.videoWidth) return;
      read(video, video.videoWidth, video.videoHeight).forEach((rgb, i) => { cells[i].style.setProperty('--dot', colorOf(guessColor(rgb))); });
    }, 200);
  }
  function accept(rgb) {
    const f = face;
    rgb.forEach((v, i) => { samples[f * 9 + i] = v; if (i !== 4) result[f * 9 + i] = guessColor(v); });
    const seen = guessColor(rgb[4]);
    const warning = seen !== ORDER[f] ? ` The centre looked ${COLOR_NAMES[seen].toLowerCase()}, so check you showed the ${COLOR_NAMES[ORDER[f]].toLowerCase()} face.` : '';
    if (samples.every(Boolean)) {
      result = [...classifyCube(samples)];
      say(`All six faces captured. Check the colours, then validate.${warning}`, warning ? 'error' : 'good');
    } else {
      say(`${COLOR_NAMES[ORDER[f]]} face captured.${warning}`, warning ? 'error' : 'good');
      face = [0, 1, 2, 3, 4, 5].find((k) => !samples[k * 9]);
    }
    render();
  }
  function capture() {
    if (!stream || !video.videoWidth) return say('The camera is not ready yet.', 'error');
    accept(read(video, video.videoWidth, video.videoHeight));
  }
  async function upload() {
    const chosen = file.files[0];
    file.value = '';
    if (!chosen) return;
    const url = URL.createObjectURL(chosen);
    const img = new Image();
    try {
      img.src = url;
      await img.decode();
      accept(read(img, img.naturalWidth, img.naturalHeight));
    } catch { say('That file could not be read as an image.', 'error'); }
    URL.revokeObjectURL(url);
  }
  function reset() { samples = Array(54).fill(null); result = '.'.repeat(54).split(''); centres(); face = 0; say('Scan cleared.'); render(); }
  function use() {
    const state = result.join(''), info = analyze(state);
    if (!info.ok) { say(info.error, 'error'); netHost.replaceChildren(netView(state, (i) => { result[i] = paint; render(); }, info.highlight)); return; }
    ctx.loadIntoSolver(state);
    toast('Scanned cube loaded into the solver.', 'good');
  }

  return {
    el,
    enter: render,
    leave: stop,
    key(e) { if (e.code === 'Space' && stream) { capture(); return true; } return false; },
  };
}

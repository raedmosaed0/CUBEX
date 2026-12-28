/** Sticker colour detection from RGB samples. */
export function rgbToHsv([r, g, b]) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let hue = 0;
  if (d) hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hue * 60 + 360) % 360, max ? d / max : 0, max / 255];
}
/** Quick single-sticker guess, used for the live preview. */
export function guessColor(rgb) {
  const [hue, s, v] = rgbToHsv(rgb);
  if (s < 0.28 && v > 0.35) return 'U';
  if (hue < 9 || hue >= 320) return 'R';
  if (hue < 40) return 'L';
  if (hue < 75) return 'D';
  if (hue < 175) return 'F';
  return 'B';
}
function lab(rgb) {
  const [r, g, b] = rgb.map((c) => { const v = c / 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; });
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const distance = (a, b) => (0.5 * (a[0] - b[0])) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** Minimum-cost square assignment (Hungarian algorithm). Returns column for each row. */
function assign(cost) {
  const n = cost.length, u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = Array(n + 1).fill(Infinity), used = Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < min[j]) { min[j] = cur; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = [];
  for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1;
  return out;
}

/**
 * Classify all 54 samples at once. Face i's centre is colour "URFDLB"[i]; the other
 * 48 stickers are matched to those references with exactly 8 per colour.
 */
export function classifyCube(samples) {
  const order = 'URFDLB';
  const refs = [...order].map((_, f) => lab(samples[f * 9 + 4]));
  const rest = samples.map((_, i) => i).filter((i) => i % 9 !== 4);
  const columns = assign(rest.map((i) => { const c = lab(samples[i]); return Array.from({ length: 48 }, (_, k) => distance(c, refs[(k / 8) | 0])); }));
  const out = Array(54);
  [...order].forEach((c, f) => { out[f * 9 + 4] = c; });
  rest.forEach((i, row) => { out[i] = order[(columns[row] / 8) | 0]; });
  return out.join('');
}

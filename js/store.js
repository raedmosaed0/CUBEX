/** Settings and solve history, persisted in localStorage. */
const KEY = 'cubex.v1';
const DEFAULTS = {
  settings: { turnMs: 320, effort: 'balanced', dragTurns: true, highlight: true, palette: 'classic', inspection: false, holdMs: 300, sidebarCollapsed: false },
  history: [],
  solved: 0,
  cube: null,
};
let data = structuredClone(DEFAULTS);
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && typeof saved === 'object') {
    data = { ...data, ...saved, settings: { ...data.settings, ...saved.settings } };
    if (!Array.isArray(data.history)) data.history = [];
  }
} catch { /* storage blocked or corrupt: use defaults */ }

const listeners = new Set();
export const store = {
  get data() { return data; },
  get settings() { return data.settings; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* quota or private mode */ } },
  set(key, value) { data.settings[key] = value; this.save(); listeners.forEach((f) => f(key, value)); },
  onChange(f) { listeners.add(f); },
  reset() { data = structuredClone(DEFAULTS); this.save(); },
};

export const PALETTES = {
  classic: { U: '#f4f4f1', R: '#d3202f', F: '#0f9d52', D: '#ffd51e', L: '#ff7417', B: '#1256c9' },
  bright: { U: '#ffffff', R: '#ff1f4b', F: '#2ee66b', D: '#f8ff2e', L: '#ff9a00', B: '#2f7bff' },
  soft: { U: '#e9e6df', R: '#c4545c', F: '#5a9e78', D: '#e6c65c', L: '#dd8a52', B: '#5079b8' },
};

export const EFFORT = {
  fast: { targetLength: 23, timeLimit: 300 },
  balanced: { targetLength: 20, timeLimit: 1200 },
  deep: { targetLength: 18, timeLimit: 6000 },
};

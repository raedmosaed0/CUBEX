/** Speedcubing statistics. A solve is { ms, penalty: 0 | 2000 | 'dnf' }. */
export const effective = (s) => (s.penalty === 'dnf' ? Infinity : s.ms + (s.penalty || 0));
export function best(list) {
  const t = list.map(effective).filter(Number.isFinite);
  return t.length ? Math.min(...t) : null;
}
export function mean(list) {
  const t = list.map(effective).filter(Number.isFinite);
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
}
/** WCA average of the latest n: drop best and worst, two DNFs make it DNF. */
export function averageOf(list, n) {
  if (list.length < n) return null;
  const t = list.slice(-n).map(effective).sort((a, b) => a - b).slice(1, -1);
  return t.reduce((a, b) => a + b, 0) / t.length;
}

// Temps du chronomètre. Un temps = { t: millisecondes, p: 0 | 2 | 'dnf', s: mélange, d: date }.
export const value = (r) => (r.p === 'dnf' ? Infinity : r.t + r.p * 1000);
export function format(ms) {
  if (ms === Infinity) return 'DNF';
  const c = Math.floor(ms / 10), m = Math.floor(c / 6000), s = Math.floor((c % 6000) / 100), h = String(c % 100).padStart(2, '0');
  return m ? `${m}:${String(s).padStart(2, '0')},${h}` : `${s},${h}`;
}
// Moyenne des n derniers temps sans le meilleur ni le moins bon ; null s'il en manque.
export function average(list, n) {
  if (list.length < n) return null;
  const mid = list.slice(-n).map(value).sort((a, b) => a - b).slice(1, -1);
  return mid.reduce((a, b) => a + b, 0) / mid.length;
}
export const best = (list) => (list.length ? Math.min(...list.map(value)) : null);

// Un doigt tourne la Terre, deux doigts approchent et inclinent, un appui bref choisit.
// Le film et l'exploration partagent les mêmes gestes : chacun donne l'œil à bouger.
import { toile, W, H } from './moteur.js';
import { RAYON, borne } from './outils.js';

// prendre() rend l'œil à bouger, ou rien ; toucher(x, y) reçoit un appui bref
export const main = { prendre: () => null, toucher: () => {} };
const doigts = new Map(); let ecart = 0, bouge = 0, dernier = 0; const elan = { lon: 0, lat: 0 };
export function tourner(l, dx, dy) {
  const k = Math.min(70, l.altitude / RAYON * 46) / Math.min(W, H) * 1.5, a = l.azimut * Math.PI / 180, x = -dx * Math.cos(a) + dy * Math.sin(a), y = dy * Math.cos(a) + dx * Math.sin(a);
  l.lon += x * k / Math.max(.25, Math.cos(l.lat * Math.PI / 180)); l.lat = borne(l.lat + y * k, -85, 85);
}
toile.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); toile.setPointerCapture(e.pointerId); if (doigts.size === 1) bouge = 0; elan.lon = elan.lat = 0; if (doigts.size === 2) { const [a, b] = [...doigts.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
toile.addEventListener('pointermove', (e) => {
  const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; bouge += Math.abs(dx) + Math.abs(dy); if (bouge < 7) return; const l = main.prendre(); if (!l) return; doigts.set(e.pointerId, [e.clientX, e.clientY]);
  if (doigts.size === 1) { const a = [l.lon, l.lat], t = performance.now(), dt = Math.max(8, t - dernier) / 1000; dernier = t; tourner(l, dx, dy); elan.lon = borne((l.lon - a[0]) / dt, -160, 160); elan.lat = borne((l.lat - a[1]) / dt, -120, 120); }
  else { const [a, b] = [...doigts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart > 0) l.altitude = borne(l.altitude * ecart / n, 450, 40000); ecart = n; l.inclinaison = borne(l.inclinaison - dy * .06, 0, 70); }
});
const lacher = (e) => { if (doigts.delete(e.pointerId) && bouge < 7 && e.type === 'pointerup') main.toucher(e.clientX, e.clientY); ecart = 0; if (performance.now() - dernier > 90) elan.lon = elan.lat = 0; };
toile.addEventListener('pointerup', lacher); toile.addEventListener('pointercancel', lacher);
toile.addEventListener('wheel', (e) => { e.preventDefault(); const l = main.prendre(); if (l) l.altitude = borne(l.altitude * Math.exp(e.deltaY * .0012), 450, 40000); }, { passive: false });
// La Terre continue un peu sur sa lancée
export function glisse(l, dt) { if (doigts.size || !l || Math.abs(elan.lon) + Math.abs(elan.lat) < .2) return false; l.lon += elan.lon * dt; l.lat = borne(l.lat + elan.lat * dt, -85, 85); const k = Math.exp(-dt * 3.4); elan.lon *= k; elan.lat *= k; return true; }
export const tenue = () => doigts.size > 0;

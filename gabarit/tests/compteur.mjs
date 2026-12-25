import { Compteur } from '../js/compteur.js';
import { reechantillonner } from '../js/compteur.js';
// Squat simulé : jambes de 0,4 m, bruit léger, 25 images par seconde.
export default function (test) {
  const corps = (g, ec = 1) => { const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.9 })), r = (Math.PI * g) / 180, b = () => (Math.random() - 0.5) * 0.012, a = (Math.PI - r) / 2; for (const [m, h, k, c, e] of [[1, 23, 25, 27, 11], [-1, 24, 26, 28, 12]]) { p[c] = { x: m * 0.15, y: 0.8, z: 0, visibility: 0.9 }; p[k] = { x: m * 0.15 * ec + b(), y: 0.8 - 0.4 * Math.cos(a) + b(), z: -0.4 * Math.sin(a) + b(), visibility: 0.9 }; p[h] = { x: m * 0.12 + b(), y: 0.8 - 0.8 * Math.cos(a) + b(), z: b(), visibility: 0.9 }; p[e] = { x: m * 0.18, y: p[h].y - 0.5, z: -0.12, visibility: 0.9 }; } return p; };
  const jouer = (n, bas, ec) => { const c = new Compteur('squat'), cs = []; let t = 0; for (let i = 0; i < n * 75 + 20; i++) { t += 0.04; const k = i < 10 || i > n * 75 + 10 ? 0 : (1 - Math.cos((2 * Math.PI * (i - 10)) / 75)) / 2, o = c.ajouter(corps(174 - (174 - bas) * k, 1 - (1 - (ec || 1)) * k), t); if (o.conseil) cs.push(o.conseil); } return [c, cs]; };
  const [a, ca] = jouer(6, 88); test('caméra : 6 squats comptés', a.reps.length === 6 && !ca.length, `${a.reps.length} ${ca}`);
  test('caméra : amplitude et tempo', Math.abs(a.reps[2].min - 88) < 8 && Math.abs(a.reps[2].aller - 1.4) < 0.5, `${a.reps[2]?.min.toFixed(0)}° ${a.reps[2]?.aller.toFixed(1)} s`);
  const [b, cb] = jouer(4, 135); test('caméra : squats trop hauts non comptés, conseil donné', b.reps.length === 0 && cb.filter((x) => x === 'ampleur').length === 4, `${b.reps.length} ${cb}`);
  const [, cc] = jouer(4, 88, 0.6); test('caméra : genoux qui rentrent', cc.filter((x) => x === 'genoux').length === 4, cc.join());
  test('rééchantillonnage', reechantillonner(a.reps[0].images).length === 50);
}

// Un mouvement filmé (33 points par image) devient une pose du corps 3D.
import * as T from '../vendor/three.js';
const V = (p) => new T.Vector3(p[0], -p[1], -p[2]);
export function versPose(pts, corps, debout = true) {
  const P = (i) => V(pts[i]), base = (g, d, haut) => { const x = P(g).sub(P(d)).normalize(), y = haut.clone().addScaledVector(x, -haut.dot(x)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
  const hanches = P(23).add(P(24)).multiplyScalar(0.5), epaules = P(11).add(P(12)).multiplyScalar(0.5), haut = epaules.clone().sub(hanches).normalize(), dir = (a, b) => P(b).sub(P(a)).normalize();
  const jambe = (h1, g, c, t, o, m) => { const d = dir(t, o), r = { u: dir(h1, g), f: dir(g, c) }; if (pts[o][3] > 0.5 && pts[t][3] > 0.5) r.pied = [debout ? 0 : (-Math.asin(Math.max(-1, Math.min(1, d.y))) * 180) / Math.PI, (Math.atan2(d.x, d.z) * 180 * m) / Math.PI]; return r; };
  const sol = Math.min(...[27, 28, 31, 32, 15, 16].map((i) => P(i).y)), lj = P(23).distanceTo(P(25)) + P(25).distanceTo(P(27)), k = corps.D.jambe / (lj || 0.8);
  return { ancre: 'bassin', lieu: [0, Math.max(0.1, (hanches.y - sol) * k + 0.05), 0], qBassin: base(23, 24, haut), qThorax: base(11, 12, haut), tete: [0, 0, 0], bras: { u: dir(11, 13), f: dir(13, 15), prono: 90, R: { u: dir(12, 14), f: dir(14, 16), prono: 90 } }, jambes: { ...jambe(23, 25, 27, 29, 31, 1), R: jambe(24, 26, 28, 30, 32, -1) } };
}
// Image du film à l'instant x (0 à 1). aller : le film est joué dans un sens puis dans l'autre.
export function imageA(images, x, aller) {
  x = ((x % 1) + 1) % 1; if (aller) x = x < 0.5 ? x * 2 : 2 - x * 2;
  const n = images.length - 1, p = x * n, i = Math.min(n, Math.floor(p)), k = p - i, a = images[i], b = images[Math.min(n, i + 1)];
  return a.map((q, j) => q.map((v, r) => v + (b[j][r] - v) * k));
}
// Cherche dans la prise le passage qui boucle le mieux (même posture au début et à la fin).
export function boucler(prise) {
  const N = prise.length, utile = [11, 12, 13, 14, 15, 16, 25, 26, 27, 28], ecart = (a, b) => { let s = 0; for (const i of utile) s += Math.hypot(a.pts[i][0] - b.pts[i][0], a.pts[i][1] - b.pts[i][1], a.pts[i][2] - b.pts[i][2]); return s / utile.length; };
  let ampli = 0;
  for (let i = 0; i < N; i += 3) for (let j = i + 3; j < N; j += 3) ampli = Math.max(ampli, ecart(prise[i], prise[j]));
  let mieux = null;
  for (let i = 0; i < N; i += 2) { let mx = 0; for (let j = i + 1; j < N; j++) { const d = ecart(prise[i], prise[j]), t = prise[j].t - prise[i].t; mx = Math.max(mx, d); if (t < 0.9 || t > 7 || mx < ampli * 0.75) continue; const note = d + t * 0.004; if (!mieux || note < mieux.note) mieux = { note, i, j, d }; } }
  if (mieux && mieux.d < Math.max(0.05, ampli * 0.3)) return { images: prise.slice(mieux.i, mieux.j + 1), aller: false, ampli };
  return { images: prise, aller: true, ampli };
}

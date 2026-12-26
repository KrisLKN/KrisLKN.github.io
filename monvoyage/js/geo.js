// Géométrie de la Terre : distances, directions, trajets, soleil. Aucune donnée, aucun affichage.
export const RAD = Math.PI / 180, RAYON = 6371.0088; // rayon moyen, km
export const borne = (x, a, b) => Math.min(b, Math.max(a, x));
export const lissage = (t) => t * t * (3 - 2 * t);
export const doux = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// Axe y vers le nord, x vers le méridien 0, est à droite quand on regarde de l'extérieur.
export const vec = (lon, lat, r = 1) => { const a = lat * RAD, b = lon * RAD, c = Math.cos(a) * r; return [c * Math.cos(b), Math.sin(a) * r, -c * Math.sin(b)]; };
export const lonlat = ([x, y, z]) => [Math.atan2(-z, x) / RAD, Math.asin(borne(y / Math.hypot(x, y, z), -1, 1)) / RAD];
export const pdt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norme = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const comb = (a, x, b, y) => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
export const lon180 = (l) => ((((l + 180) % 360) + 360) % 360) - 180;
// Angle au centre entre deux points [lon, lat], en radians (formule stable aux petites distances).
export const angle = (a, b) => { const u = Math.sin(((b[1] - a[1]) * RAD) / 2), v = Math.sin(((b[0] - a[0]) * RAD) / 2); return 2 * Math.asin(Math.min(1, Math.sqrt(u * u + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * v * v))); };
export const distance = (a, b) => angle(a, b) * RAYON; // km à vol d'oiseau
export function interpoler(a, b, t) { const w = angle(a, b); if (w < 1e-9) return [...a]; const s = Math.sin(w); return lonlat(comb(vec(...a), Math.sin((1 - t) * w) / s, vec(...b), Math.sin(t * w) / s)); }
export const direction = (a, b) => { const d = (b[0] - a[0]) * RAD, y = Math.sin(d) * Math.cos(b[1] * RAD), x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos(d); return (Math.atan2(y, x) / RAD + 360) % 360; };
export const POINTS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
export const pointCardinal = (deg) => POINTS[Math.round(deg / 45) % 8];
// Point à une distance (km) et une direction (degrés) d'un autre.
export function avancer([lon, lat], km, deg) { const w = km / RAYON, a = lat * RAD, t = deg * RAD, s = Math.asin(Math.sin(a) * Math.cos(w) + Math.cos(a) * Math.sin(w) * Math.cos(t)); return [lon180(lon + Math.atan2(Math.sin(t) * Math.sin(w) * Math.cos(a), Math.cos(w) - Math.sin(a) * Math.sin(s)) / RAD), s / RAD]; }
// Centre d'un groupe de points et plus grand écart au centre (radians).
export function centre(points) { let s = [0, 0, 0]; for (const p of points) s = comb(s, 1, vec(p[0], p[1]), 1); if (Math.hypot(...s) < 1e-6) s = vec(...points[0]); const c = lonlat(s); return { c, r: Math.max(...points.map((p) => angle(c, p))) }; }
// Point de la Terre où le soleil est au zénith (précision de l'ordre du demi-degré).
export function zenith(date = new Date()) {
  const j = date / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * j) * RAD, q = 280.459 + 0.98564736 * j, l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  const ad = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD, dec = Math.asin(Math.sin(e) * Math.sin(l)) / RAD, gmst = (280.46061837 + 360.98564736629 * j) % 360;
  return [lon180(ad - gmst), dec];
}
// Hauteur du soleil au-dessus de l'horizon, en degrés.
export const soleil = (lon, lat, date) => 90 - angle(zenith(date), [lon, lat]) / RAD;
// Lever et coucher (heures UTC) pour un jour donné, ou null (jour ou nuit polaire).
export function leverCoucher(lon, lat, jour) {
  const midi = new Date(`${jour}T12:00:00Z`), z = zenith(new Date(+midi - lon * 240000)), c = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(z[1] * RAD)) / (Math.cos(lat * RAD) * Math.cos(z[1] * RAD));
  if (c < -1 || c > 1) return { lever: null, coucher: null, polaire: c < -1 ? 'jour' : 'nuit' };
  const demi = Math.acos(c) / RAD / 15 * 36e5, m0 = +midi - lon * 240000, ecart = lon180(z[0] - lon) * 240000, plein = m0 + ecart;
  return { lever: new Date(plein - demi), coucher: new Date(plein + demi), polaire: null };
}

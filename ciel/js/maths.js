// Vecteurs, angles et repères. Repère de l'horizon : x vers le nord, y vers l'ouest, z vers le haut.
export const RAD = Math.PI / 180, DEG = 180 / Math.PI, borne = (v, a, b) => Math.min(b, Math.max(a, v)), mod = (a, n) => ((a % n) + n) % n, ecartAngle = (a, b) => mod(a - b + 180, 360) - 180;
export const pdt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norme = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, comb = (a, x, b, y) => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
export const angle = (a, b) => Math.atan2(Math.hypot(...croix(a, b)), pdt(a, b)) * DEG;
// Matrices 3 × 3 rangées par colonnes, comme dans la carte graphique.
export const fois = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const transp = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const mult = (a, b) => { const o = []; for (let j = 0; j < 3; j++) o.push(...fois(a, [b[j * 3], b[j * 3 + 1], b[j * 3 + 2]])); return o; };
// Ascension droite et déclinaison (degrés) vers un vecteur, et retour.
export const vec = (ra, dec) => { const a = ra * RAD, d = dec * RAD, c = Math.cos(d); return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)]; };
export const raDec = (v) => [mod(Math.atan2(v[1], v[0]) * DEG, 360), Math.asin(borne(v[2] / Math.hypot(...v), -1, 1)) * DEG];
// Azimut (depuis le nord, vers l'est) et hauteur, en degrés.
export const horizon = (az, alt) => { const a = az * RAD, h = alt * RAD, c = Math.cos(h); return [c * Math.cos(a), -c * Math.sin(a), Math.sin(h)]; };
export const azAlt = (v) => [mod(Math.atan2(-v[1], v[0]) * DEG, 360), Math.asin(borne(v[2] / Math.hypot(...v), -1, 1)) * DEG];
// L'air relève un peu les astres près de l'horizon (formule de Saemundsson, comme dans astronomy-engine).
export function refraction(alt) { if (alt < -2.5 || alt > 89) return 0; const x = Math.max(alt, -1); let r = 1.02 / Math.tan((x + 10.3 / (x + 5.11)) * RAD) / 60; if (alt < -1) r *= (alt + 2.5) / 1.5; return r; }
export function refracter(h) { const s = borne(h[2], -1, 1), alt = Math.asin(s) * DEG, r = refraction(alt); if (!r) return h; const b = (alt + r) * RAD, k = Math.cos(b) / Math.sqrt(Math.max(1e-9, 1 - s * s)); return [h[0] * k, h[1] * k, Math.sin(b)]; }
// Repère de la vue : colonnes droite, haut, devant.
export function base(az, alt, roulis = 0) { const a = az * RAD, h = alt * RAD, ca = Math.cos(a), sa = Math.sin(a), ch = Math.cos(h), sh = Math.sin(h), F = [ch * ca, -ch * sa, sh], R = [-sa, -ca, 0], U = [-sh * ca, sh * sa, ch]; if (!roulis) return [...R, ...U, ...F]; const c = Math.cos(roulis * RAD), s = Math.sin(roulis * RAD); return [...comb(R, c, U, s), ...comb(U, c, R, -s), ...F]; }
export const doux = (x) => x * x * (3 - 2 * x);
const VENTS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'], VENTS16 = ['nord', 'nord-nord-est', 'nord-est', 'est-nord-est', 'est', 'est-sud-est', 'sud-est', 'sud-sud-est', 'sud', 'sud-sud-ouest', 'sud-ouest', 'ouest-sud-ouest', 'ouest', 'ouest-nord-ouest', 'nord-ouest', 'nord-nord-ouest'];
export const vent = (az) => VENTS[Math.round(mod(az, 360) / 45) % 8], vent16 = (az) => VENTS16[Math.round(mod(az, 360) / 22.5) % 16];
export const auVent = (az) => { const v = vent(az); return /^[aeo]/.test(v) ? `à l’${v}` : `au ${v}`; };
// La hauteur en mots simples (seuils choisis).
export const hauteurMots = (alt) => (alt < 0 ? 'sous l’horizon' : alt < 10 ? 'au ras de l’horizon' : alt < 25 ? 'assez bas' : alt < 50 ? 'à mi-hauteur' : alt < 72 ? 'haut dans le ciel' : 'presque au-dessus de ta tête');

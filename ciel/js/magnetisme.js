// Écart entre le nord de la boussole et le vrai nord, d'après le modèle magnétique mondial WMM2025 (NOAA, domaine public).
const RT = 6371.2, A = 6378.137, B = 6356.7523142, D = Math.PI / 180;
export function declinaison(modele, lat, lon, date, km = 0) {
  const N = modele.n_max, g = modele.main_field_coeff_g, h = modele.main_field_coeff_h, dg = modele.secular_var_coeff_g, dh = modele.secular_var_coeff_h, an = date.getUTCFullYear() + (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 1)) / 31557600000, t = an - modele.epoch;
  const p = Math.min(89.99, Math.max(-89.99, lat)) * D, e2 = 1 - (B * B) / (A * A), Rc = A / Math.sqrt(1 - e2 * Math.sin(p) ** 2), x = (Rc + km) * Math.cos(p), z = (Rc * (1 - e2) + km) * Math.sin(p), r = Math.hypot(x, z), c = Math.asin(z / r), s = Math.sin(c), k = Math.cos(c), P = [], dP = [], I = (n, m) => (n * (n + 1)) / 2 + m;
  // Fonctions de Legendre associées, normalisation de Schmidt.
  P[0] = 1; dP[0] = 0; for (let n = 1; n <= N; n++) for (let m = 0; m <= n; m++) { const i = I(n, m); if (n === m) { const j = I(n - 1, m - 1); P[i] = k * P[j]; dP[i] = k * dP[j] + s * P[j]; } else if (n === 1) { P[i] = s * P[0]; dP[i] = s * dP[0] - k * P[0]; } else { const j = I(n - 1, m), q = m > n - 2 ? null : I(n - 2, m), K = ((n - 1) ** 2 - m * m) / ((2 * n - 1) * (2 * n - 3)); P[i] = s * P[j] - (q === null ? 0 : K * P[q]); dP[i] = s * dP[j] - k * P[j] - (q === null ? 0 : K * dP[q]); } }
  const S = [1]; for (let n = 1; n <= N; n++) { S[I(n, 0)] = (S[I(n - 1, 0)] * (2 * n - 1)) / n; for (let m = 1; m <= n; m++) S[I(n, m)] = S[I(n, m - 1)] * Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m)); }
  let Bx = 0, By = 0, Bz = 0; for (let n = 1; n <= N; n++) { const f = (RT / r) ** (n + 2); for (let m = 0; m <= n; m++) { const i = I(n, m), G = g[i] + t * dg[i], H = h[i] + t * dh[i], cl = Math.cos(m * lon * D), sl = Math.sin(m * lon * D), q = G * cl + H * sl; Bx += f * q * dP[i] * S[i]; By += (f * m * (G * sl - H * cl) * P[i] * S[i]) / k; Bz -= (n + 1) * f * q * P[i] * S[i]; } }
  const psi = c - p; return Math.atan2(By, Bx * Math.cos(psi) - Bz * Math.sin(psi)) / D;
}

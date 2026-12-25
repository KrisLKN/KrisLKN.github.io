// Petites vignettes SVG d'un cas 3×3.
import { COLORS } from './cube-state.js';
const fill = (c) => (c < 0 ? '#a4a9b1' : COLORS[c].hex);
const svg = (box, body) => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;

// Vue de dessus ; bars : couleur des côtés ou seulement le jaune.
export function topView(s, bars) {
  let out = '<rect x="9" y="9" width="62" height="62" rx="5" fill="#141519"/>';
  for (let i = 0; i < 9; i++) out += `<rect x="${11 + (i % 3) * 20}" y="${11 + Math.floor(i / 3) * 20}" width="18" height="18" rx="3" fill="${fill(s[i])}"/>`;
  for (let k = 0; k < 3; k++) {
    const p = 12 + k * 20, side = (c, x, y, w, h) => { if (bars || c === 3) out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill(c)}" stroke="#141519" stroke-width=".8"/>`; };
    side(s[18 + k], p, 73, 16, 6);
    side(s[45 + 2 - k], p, 1, 16, 6);
    side(s[36 + k], 1, p, 6, 16);
    side(s[9 + 2 - k], 73, p, 6, 16);
  }
  return svg('0 0 80 80', out);
}
// Vue en perspective simple : dessus, avant, droite.
export function isoView(s) {
  const at = (x, y, z) => [40 + (x - z) * 11.5, 41 + (x + z) * 6 - y * 13], quad = (p) => p.map((q) => at(...q).map((v) => v.toFixed(1)).join()).join(' ');
  let out = '';
  const cell = (c, o, u, v) => {
    const g = 0.07, p = [[g, g], [1 - g, g], [1 - g, 1 - g], [g, 1 - g]].map(([a, b]) => o.map((k, i) => k + u[i] * a + v[i] * b));
    out += `<polygon points="${quad(p)}" fill="${fill(c)}" stroke="${fill(c)}" stroke-width=".8" stroke-linejoin="round"/>`;
  };
  out += `<polygon points="${[[-1.5, 1.5, -1.5], [1.5, 1.5, -1.5], [1.5, -1.5, -1.5], [1.5, -1.5, 1.5], [-1.5, -1.5, 1.5], [-1.5, 1.5, 1.5]].map((q) => at(...q).join()).join(' ')}" fill="#141519" stroke="#141519" stroke-width="3" stroke-linejoin="round"/>`;
  for (let i = 0; i < 9; i++) {
    const r = Math.floor(i / 3), c = i % 3;
    cell(s[i], [c - 1.5, 1.5, r - 1.5], [1, 0, 0], [0, 0, 1]);
    cell(s[18 + i], [c - 1.5, 1.5 - r, 1.5], [1, 0, 0], [0, -1, 0]);
    cell(s[9 + i], [1.5, 1.5 - r, 1.5 - c], [0, 0, -1], [0, -1, 0]);
  }
  return svg('0 0 80 82', out);
}

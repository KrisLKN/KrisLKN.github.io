// Trouve une face de cube n×n dans une petite image carrée : cases unies, séparées par des lignes.
// data : RVBA de côté w. Renvoie { cx, cy, size, angle, score } (fractions de l'image, angle en radians) ou null.
export function detect(data, w, n, { min = 0.4, max = 0.95, angles = [-0.2, -0.1, 0, 0.1, 0.2], enough = 0.72 } = {}) {
  const layers = new Map();
  function layer(angle) {
    if (layers.has(angle)) return layers.get(angle);
    const W = w + 1, S = [0, 1, 2, 3].map(() => new Float64Array(W * W)), c = Math.cos(angle), s = Math.sin(angle), h = w / 2;
    for (let y = 0; y < w; y++) {
      const row = [0, 0, 0, 0];
      for (let x = 0; x < w; x++) {
        const dx = x + 0.5 - h, dy = y + 0.5 - h, sx = Math.floor(h + dx * c - dy * s), sy = Math.floor(h + dx * s + dy * c);
        const at = sx >= 0 && sy >= 0 && sx < w && sy < w ? (sy * w + sx) * 4 : -1;
        const r = at < 0 ? 0 : data[at], g = at < 0 ? 0 : data[at + 1], b = at < 0 ? 0 : data[at + 2];
        row[0] += r; row[1] += g; row[2] += b; row[3] += r * r + g * g + b * b;
        const i = (y + 1) * W + x + 1;
        for (let k = 0; k < 4; k++) S[k][i] = S[k][i - W] + row[k];
      }
    }
    layers.set(angle, S);
    return S;
  }
  const W = w + 1, cells = Array.from({ length: n * n }, () => [0, 0, 0]);
  function box(S, x0, y0, x1, y1, out) {
    x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(w, Math.max(x0 + 1, Math.round(x1))); y1 = Math.min(w, Math.max(y0 + 1, Math.round(y1)));
    if (x0 >= x1 || y0 >= y1) { out[0] = out[1] = out[2] = 0; return 1e6; }
    const a = y0 * W + x0, b = y0 * W + x1, c = y1 * W + x0, d = y1 * W + x1, area = (x1 - x0) * (y1 - y0);
    let v = 0;
    for (let k = 0; k < 3; k++) { out[k] = (S[k][d] - S[k][b] - S[k][c] + S[k][a]) / area; v += out[k] * out[k]; }
    return (S[3][d] - S[3][b] - S[3][c] + S[3][a]) / area - v;
  }
  const strip = [0, 0, 0], light = (p) => p[0] * 0.3 + p[1] * 0.6 + p[2] * 0.1;
  function rate(angle, cx, cy, size) {
    const S = layer(angle), u = size / n, x = cx - size / 2, y = cy - size / 2;
    let flat = 0, lines = 0, tone = 0;
    if (x < 0 || y < 0 || x + size > w || y + size > w) return 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const cell = cells[r * n + c], v = box(S, x + (c + 0.25) * u, y + (r + 0.25) * u, x + (c + 0.75) * u, y + (r + 0.75) * u, cell);
      flat += Math.max(0, 1 - v / 900);
      tone += Math.max(...cell) > 45 ? 1 : 0;
    }
    if (flat < n * n * 0.7 || tone < n * n * 0.9) return 0;
    const line = (a, b, x0, y0, x1, y1) => {
      box(S, x0, y0, x1, y1, strip);
      // Ligne plus sombre que les deux cases, ou couleurs différentes de part et d'autre.
      const dark = (b ? Math.min(light(a), light(b)) : light(a)) - light(strip);
      const q = b || strip, other = Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]) * (b ? 0.2 : 0.4);
      lines += Math.min(1, Math.max(0, dark / 28, other / 28));
    };
    const e = Math.max(0.5, u * 0.05);
    for (let r = 0; r < n; r++) for (let k = 0; k <= n; k++) {
      const a = k ? cells[r * n + k - 1] : cells[r * n], b = k && k < n ? cells[r * n + k] : null, px = x + k * u + (k === 0 ? -e : k === n ? e : 0);
      line(a, b, px - e, y + (r + 0.25) * u, px + e, y + (r + 0.75) * u);
      const a2 = k ? cells[(k - 1) * n + r] : cells[r], b2 = k && k < n ? cells[k * n + r] : null, py = y + k * u + (k === 0 ? -e : k === n ? e : 0);
      line(a2, b2, x + (r + 0.25) * u, py - e, x + (r + 0.75) * u, py + e);
    }
    return (flat / (n * n)) * 0.3 + (lines / (2 * n * (n + 1))) * 0.7;
  }
  let best = { score: 0 };
  const attempt = (angle, cx, cy, size) => { const score = rate(angle, cx, cy, size); if (score > best.score) best = { score, angle, cx, cy, size }; };
  for (const angle of angles) for (let size = min * w; size <= max * w; size *= 1.09) {
    const step = Math.max(1.5, (size / n) * 0.17);
    for (let cy = size / 2; cy <= w - size / 2; cy += step) for (let cx = size / 2; cx <= w - size / 2; cx += step) attempt(angle, cx, cy, size);
  }
  if (!best.score) return null;
  for (const k of [1, 0.5]) for (let again = 0; again < 3; again++) {
    const { angle, cx, cy, size } = best, d = (size / n) * 0.07 * k;
    for (const da of [-0.04 * k, 0, 0.04 * k]) for (const ds of [0.97, 1, 1.03]) for (const dx of [-d, 0, d]) for (const dy of [-d, 0, d]) attempt(+(angle + da).toFixed(3), cx + dx, cy + dy, size * ds);
  }
  if (best.score < enough) return null;
  // Repasse du repère tourné à l'image d'origine.
  const h = w / 2, c = Math.cos(best.angle), s = Math.sin(best.angle), dx = best.cx - h, dy = best.cy - h;
  return { cx: (h + dx * c - dy * s) / w, cy: (h + dx * s + dy * c) / w, size: best.size / w, angle: best.angle, score: best.score };
}

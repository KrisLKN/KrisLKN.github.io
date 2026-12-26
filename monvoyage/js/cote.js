// Découpe d'un trait de côte par un disque, pour savoir où est la mer. OpenStreetMap trace la côte avec l'eau à droite.
const EPS = 1e-6;
// Recolle les morceaux de côte bout à bout.
export function recoller(l) { const r = l.map((x) => [...x]); for (let mieux = true; mieux;) { mieux = false; for (let i = 0; i < r.length && !mieux; i++) for (let j = 0; j < r.length && !mieux; j++) if (i !== j) { const a = r[i].at(-1), b = r[j][0]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2) { r[i] = [...r[i], ...r[j].slice(1)]; r.splice(j, 1); mieux = true; } } } return r; }
// Coupe une ligne par le cercle de rayon R : renvoie les parties intérieures.
export function couper(l, R) {
  const out = []; let c = null; const dedans = (p) => Math.hypot(p[0], p[1]) < R - EPS;
  for (let i = 0; i < l.length - 1; i++) {
    const p = l[i], q = l[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], A = dx * dx + dy * dy, B = 2 * (p[0] * dx + p[1] * dy), C = p[0] * p[0] + p[1] * p[1] - R * R, D = B * B - 4 * A * C, t = []; if (A > 0 && D > 0) for (const s of [-1, 1]) { const x = (-B + s * Math.sqrt(D)) / (2 * A); if (x > EPS && x < 1 - EPS) t.push(x); }
    if (dedans(p) && !c) c = [p]; for (const x of t) { const z = [p[0] + dx * x, p[1] + dy * x]; if (c) { c.push(z); out.push({ l: c, sort: true, entre: c.entre }); c = null; } else { c = [z]; c.entre = true; } } if (c && dedans(q)) c.push(q);
  }
  if (c && c.length > 1) out.push({ l: c, sort: false, entre: c.entre }); return out;
}
// Polygones de mer dans le disque : [{ contour, trous }]. null quand la côte n'aide pas à trancher.
export function mer(lignes, R) {
  const l = recoller(lignes), boucles = [], traits = [];
  for (const x of l) { const a = x[0], b = x.at(-1), fermee = x.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5; if (fermee && x.every((p) => Math.hypot(p[0], p[1]) < R)) boucles.push(x.slice(0, -1)); else traits.push(...couper(x, R).filter((t) => t.entre && t.sort).map((t) => t.l)); }
  const cercle = (a, b) => { const n = Math.max(1, Math.ceil((a - b) / 0.1)), r = []; for (let i = 1; i < n; i++) { const t = a - ((a - b) * i) / n; r.push([Math.cos(t) * R, Math.sin(t) * R]); } return r; }, ang = (p) => Math.atan2(p[1], p[0]), aire = (p) => p.reduce((s, q, i) => { const z = p[(i + 1) % p.length]; return s + q[0] * z[1] - z[0] * q[1]; }, 0) / 2, dans = (p, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > p[1] !== q[j][1] > p[1] && p[0] < ((q[j][0] - q[i][0]) * (p[1] - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
  const polys = [], reste = new Set(traits);
  // De la fin d'un trait, on suit le bord du disque dans le sens des aiguilles d'une montre jusqu'au début du suivant.
  while (reste.size) { const [d] = reste, p = []; let t = d; for (let k = 0; k < 200; k++) { reste.delete(t); p.push(...t); const a = ang(t.at(-1)); let m = null; for (const o of traits) { if (o !== d && !reste.has(o)) continue; let b = ang(o[0]); while (b > a - 1e-9) b -= 2 * Math.PI; if (!m || b > m.b) m = { o, b }; } if (!m) break; p.push(...cercle(a, m.b)); if (m.o === d) break; t = m.o; } if (p.length > 2) polys.push(p); }
  const iles = boucles.filter((b) => aire(b) > 0), lacs = boucles.filter((b) => aire(b) < 0); if (!polys.length && iles.length) polys.push(Array.from({ length: 72 }, (_, i) => { const t = -(i / 72) * 2 * Math.PI; return [Math.cos(t) * R, Math.sin(t) * R]; }));
  return [...polys.map((c) => ({ contour: c, trous: iles.filter((i) => dans(i[0], c)) })), ...lacs.map((c) => ({ contour: c, trous: [] }))];
}

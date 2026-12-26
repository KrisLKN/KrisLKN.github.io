// Le terrain du survol : des carreaux de relief et d'images satellite, plus fins près de l'avion.
// Repère : x vers l'est, y vers le haut, z vers le sud, en mètres, et l'avion reste toujours à l'origine.
import * as T from '../vendor/three.js';
import { C, versMerc, deMerc, tuileSat, tuileRelief, lireHauteur, sat } from './tuiles.js';

const G = 32, N = G + 1, NS = N * N + 4 * N; // grille d'un carreau, plus une jupe qui cache les fentes
export const RAYON = 6371000;
const VS = `in vec3 position; in vec3 normal; in vec2 uv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uA, uB; out vec2 vA, vB; out vec3 vN, vP; out float vH;
void main(){ vA = uv * uA.zw + uA.xy; vB = uv * uB.zw + uB.xy; vN = normal; vH = position.y; vec4 w = modelMatrix * vec4(position.x, max(position.y, 0.0), position.z, 1.0); w.y -= dot(w.xz, w.xz) / (2.0 * ${RAYON.toFixed(1)}); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; in vec2 vA, vB; in vec3 vN, vP; in float vH; out vec4 sortie; uniform sampler2D tA, tB; uniform float uMel, uImA, uImB, uBrume, uT, uNuit; uniform vec3 uOeil, uSoleil, uLum, uAmb, uHor, uZen;
vec3 carte(float h, float p){ vec3 c = mix(vec3(0.42, 0.58, 0.32), vec3(0.78, 0.71, 0.48), smoothstep(150.0, 900.0, h)); c = mix(c, vec3(0.58, 0.47, 0.37), smoothstep(900.0, 2200.0, h)); c = mix(c, vec3(0.94), smoothstep(2900.0, 3700.0, h)); c = mix(c, vec3(0.47, 0.42, 0.38), smoothstep(0.35, 0.75, p) * 0.6); return h < 0.0 ? mix(vec3(0.16, 0.55, 0.66), vec3(0.04, 0.3, 0.45), smoothstep(0.0, -900.0, h)) : c; }
void main(){ vec3 n = normalize(vN), v = uOeil - vP; float d = length(v); v /= d; vec3 base = carte(vH, 1.0 - n.y), a = uImA > 0.0 ? texture(tA, vA).rgb : base, b = uImB > 0.0 ? texture(tB, vB).rgb : base, c = mix(b, a, uMel); float im = mix(uImB, uImA, uMel);
 c = mix(c, pow(c, vec3(0.86)) * 1.12, im); float eau = smoothstep(1.0, -2.0, vH) * smoothstep(-0.02, 0.05, c.b - c.r); if (eau > 0.0) n = normalize(mix(n, vec3(sin(vP.x * 0.011 + uT) * 0.05 + sin(vP.z * 0.017 - uT * 1.3) * 0.04, 1.0, cos(vP.z * 0.013 + uT * 0.8) * 0.05), eau * exp(-d / 9000.0)));
 float l = max(dot(n, uSoleil), 0.0); vec3 e = c * (uAmb + uLum * l); float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0); e = mix(e, mix(uHor, uZen, 0.45), eau * (0.08 + 0.6 * fr)); e += uLum * eau * pow(max(dot(reflect(-uSoleil, n), v), 0.0), 60.0) * 0.55;
 float f = 1.0 - exp(-pow(d * uBrume, 1.7)); sortie = vec4(mix(e, uHor, f), 1.0); }`;
/* Parties communes à tous les carreaux */
const indices = (() => { const t = []; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; t.push(a, c, b, b, c, d); } const jupe = (k, id) => { const o = N * N + k * N; for (let i = 0; i < G; i++) { const a = id(i), b = id(i + 1), c = o + i, d = o + i + 1; t.push(a, c, b, b, c, d, a, b, c, b, d, c); } }; jupe(0, (i) => i); jupe(1, (i) => G * N + i); jupe(2, (i) => i * N); jupe(3, (i) => i * N + G); return new T.BufferAttribute(new Uint16Array(t), 1); })();
const UV = (() => { const u = new Float32Array(NS * 2), p = (o, i, j) => { u[o * 2] = i / G; u[o * 2 + 1] = j / G; }; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) p(j * N + i, i, j); for (let i = 0; i < N; i++) { p(N * N + i, i, 0); p(N * N + N + i, i, G); p(N * N + 2 * N + i, 0, i); p(N * N + 3 * N + i, G, i); } return new T.BufferAttribute(u, 2); })();
const vide = (() => { const t = new T.DataTexture(new Uint8Array([90, 110, 80, 255]), 1, 1); t.needsUpdate = true; return t; })();

// La grille et les UV sont partagées : on les détache avant de libérer un carreau.
const liberer = (g) => { g.deleteAttribute('uv'); g.setIndex(null); g.dispose(); };

export class Terrain {
  constructor(scene, { finesse = 2, anisotropie = 4 } = {}) {
    this.groupe = new T.Group(); scene.add(this.groupe); this.noeuds = new Map(); this.finesse = finesse; this.aniso = anisotropie; this.file = []; this.actifs = 0; this.vue = 160000; this.zmax = 14; this.commun = { uOeil: { value: new T.Vector3() }, uSoleil: { value: new T.Vector3(0.4, 0.8, 0.3).normalize() }, uLum: { value: new T.Vector3(0.62, 0.6, 0.55) }, uAmb: { value: new T.Vector3(0.62, 0.65, 0.7) }, uHor: { value: new T.Vector3(0.82, 0.9, 0.94) }, uZen: { value: new T.Vector3(0.24, 0.52, 0.8) }, uBrume: { value: 1 / 90000 }, uT: { value: 0 } };
    this.pos = [0.5, 0.5]; this.k = 1; this.charges = 0;
  }
  noeud(z, x, y) {
    const n = 2 ** z; x = ((x % n) + n) % n; if (y < 0 || y >= n) return null; const cle = `${z}/${x}/${y}`; let q = this.noeuds.get(cle); if (q) return q;
    q = { z, x, y, cle, pret: false, vu: performance.now(), tex: null, stop: new AbortController() }; this.noeuds.set(cle, q); this.file.push(q); return q;
  }
  // Construit la forme d'un carreau à partir du relief, lu deux niveaux plus haut pour quatre fois moins de téléchargements.
  former(q, h, s) {
    const m = 2 ** s, u0 = (q.x % m) / m, v0 = (q.y % m) / m, p = new Float32Array(NS * 3), nn = new Float32Array(NS * 3), lat = deMerc(0, (q.y + 0.5) / 2 ** q.z)[1], pas = (C * Math.cos((lat * Math.PI) / 180)) / 2 ** q.z / G, H = new Float32Array((N + 2) * (N + 2)), lire = (i, j) => (h ? lireHauteur(h, u0 + i / G / m, v0 + j / G / m) : 0); let mx = -1e9, mn = 1e9;
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) H[(j + 1) * (N + 2) + i + 1] = lire(i, j);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 3, c = (j + 1) * (N + 2) + i + 1, y = H[c]; p[o] = i / G; p[o + 1] = y; p[o + 2] = j / G; mx = Math.max(mx, y); mn = Math.min(mn, y); const a = Math.max(0, H[c - 1]) - Math.max(0, H[c + 1]), b = Math.max(0, H[c - N - 2]) - Math.max(0, H[c + N + 2]), l = Math.hypot(a, 2 * pas, b); nn[o] = a / l; nn[o + 1] = (2 * pas) / l; nn[o + 2] = b / l; }
    const bas = pas * 2.4, jupe = (k, id) => { for (let i = 0; i < N; i++) { const s0 = id(i) * 3, d = (N * N + k * N + i) * 3; for (let c = 0; c < 3; c++) { p[d + c] = p[s0 + c]; nn[d + c] = nn[s0 + c]; } p[d + 1] = Math.max(0, p[d + 1]) - bas; } }; jupe(0, (i) => i); jupe(1, (i) => G * N + i); jupe(2, (i) => i * N); jupe(3, (i) => i * N + G);
    const g = new T.BufferGeometry(); g.setIndex(indices); g.setAttribute('uv', UV); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 3)); q.haut = Math.max(0, mx); return g;
  }
  ancetre(q) { for (let k = 1; k <= q.z; k++) { const a = this.noeuds.get(`${q.z - k}/${q.x >> k}/${q.y >> k}`); if (a?.tex) { const m = 2 ** k; return { tex: a.tex, uv: [(q.x % m) / m, (q.y % m) / m, 1 / m, 1 / m] }; } } return null; }
  async charger(q) {
    const s = q.z >= 2 ? Math.max(2, q.z - 12) : 0, zr = q.z - s, relief = tuileRelief(zr, q.x >> s, q.y >> s).catch(() => null), im = tuileSat(q.z, q.x, q.y, q.stop.signal).catch(() => null);
    const h = await Promise.race([relief, new Promise((r) => setTimeout(() => r(undefined), 9000))]); if (q.mort) return; const g = this.former(q, h || null, s), a = this.ancetre(q);
    const mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...this.commun, tA: { value: vide }, tB: { value: a?.tex || vide }, uA: { value: new T.Vector4(0, 0, 1, 1) }, uB: { value: new T.Vector4(...(a?.uv || [0, 0, 1, 1])) }, uImA: { value: 0 }, uImB: { value: a ? 1 : 0 }, uMel: { value: 0 } } });
    q.o = new T.Mesh(g, mat); q.o.matrixAutoUpdate = false; q.o.frustumCulled = false; q.o.visible = false; this.groupe.add(q.o); q.pret = true; this.charges++; q.relief = !!h;
    if (h === undefined) relief.then((r) => { if (r && !q.mort) { liberer(q.o.geometry); q.o.geometry = this.former(q, r, s); q.relief = true; } });
    const i = await im; if (q.mort) { i?.close?.(); return; } if (i) { const t = new T.Texture(i); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = this.aniso; t.needsUpdate = true; t.onUpdate = () => { i.close?.(); t.onUpdate = null; }; q.tex = t; mat.uniforms.tA.value = t; mat.uniforms.uImA.value = 1; if (!a) { mat.uniforms.uMel.value = 1; } else q.fondu = 0; }
  }
  vider(max = 8) { this.file = this.file.filter((q) => !q.mort); if (this.actifs >= max) return; this.file.sort((a, b) => a.poids - b.poids); while (this.actifs < max && this.file.length) { const q = this.file.shift(); this.actifs++; this.charger(q).catch((e) => console.warn('carreau', e)).finally(() => { this.actifs--; }); } }
  oter(q) { q.mort = true; q.stop.abort(); if (q.o) { this.groupe.remove(q.o); liberer(q.o.geometry); q.o.material.dispose(); } q.tex?.dispose(); this.noeuds.delete(q.cle); }
  // Choisit les carreaux à montrer autour de l'avion, à la position (0 à 1) et à la hauteur donnée, en regardant vers le cap.
  choisir(px, py, alt, cap) {
    const lat = deMerc(px, py)[1], k = (this.k = Math.cos((lat * Math.PI) / 180)), M = C * k, t = performance.now(), dx = Math.sin(cap), dz = -Math.cos(cap), zd = Math.max(1, Math.min(11, Math.floor(Math.log2(M / (this.vue * 1.6))))), nd = 2 ** zd, R = Math.ceil((this.vue / M) * nd), cx = Math.floor(px * nd), cy = Math.floor(py * nd), montrer = []; this.pos = [px, py];
    const mesure = (z, x, y) => { const s = M / 2 ** z, ox = (x / 2 ** z - px) * M, oz = (y / 2 ** z - py) * M, ex = Math.max(ox, Math.min(0, ox + s)), ez = Math.max(oz, Math.min(0, oz + s)), d = Math.hypot(ex, ez, alt * 0.8), mx = ox + s / 2, mz = oz + s / 2, dev = Math.hypot(mx, mz) < s ? 1 : (mx * dx + mz * dz) / Math.hypot(mx, mz); return { s, d, dev }; };
    const voir = (z, x, y, m) => {
      const q = this.noeud(z, x, y); if (!q) return; q.vu = t; q.poids = m.d * (m.dev > 0.2 ? 1 : 2.4) + z * 40; if (!q.pret) return; const plus = m.d < m.s * this.finesse * (m.dev > 0.1 ? 1 : 0.5) && z < Math.min(this.zmax, Math.max(8, sat.max));
      if (plus) { const e = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => [z + 1, x * 2 + i, y * 2 + j]).map((c) => ({ c, m: mesure(...c) })).filter((c) => c.m.d < this.vue); let ok = true; for (const c of e) { const f = this.noeud(...c.c); if (f) { f.vu = t; f.poids = c.m.d * (c.m.dev > 0.2 ? 1 : 2.4) + (z + 1) * 40; if (!f.pret) ok = false; } } if (ok) { for (const c of e) voir(...c.c, c.m); return; } } montrer.push([q, x]);
    };
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) { const m = mesure(zd, x, y); if (m.d < this.vue) voir(zd, x, y, m); }
    for (const q of this.noeuds.values()) if (q.o) q.o.visible = false; for (const [q, x] of montrer) { q.o.visible = true; q.xx = x; } this.visibles = montrer.map(([q]) => q);
    if (this.noeuds.size > 190) for (const q of [...this.noeuds.values()].sort((a, b) => a.vu - b.vu)) { if (this.noeuds.size <= 150 || t - q.vu < 2500) break; this.oter(q); } for (const q of this.file) if (t - q.vu > 1800 && !q.pret) this.oter(q);
    this.vider();
  }
  // Replace les carreaux autour de l'avion à chaque image.
  placer(px, py, alt, dt) { const M = C * Math.cos((deMerc(px, py)[1] * Math.PI) / 180); for (const q of this.visibles || []) { const s = M / 2 ** q.z, o = q.o; o.matrix.set(s, 0, 0, (q.xx / 2 ** q.z - px) * M, 0, 1, 0, -alt, 0, 0, s, (q.y / 2 ** q.z - py) * M, 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true; if (q.fondu !== undefined && q.fondu < 1) { q.fondu = Math.min(1, q.fondu + dt * 2.6); o.material.uniforms.uMel.value = q.fondu; } } }
  // Hauteur du sol, lue dans le carreau le plus fin déjà chargé.
  sol(lon, lat) { const [x, y] = versMerc(lon, lat); for (let z = 14; z >= 1; z--) { const n = 2 ** z, q = this.noeuds.get(`${z}/${Math.floor(x * n)}/${Math.floor(y * n)}`); if (q?.o && q.relief) { const p = q.o.geometry.attributes.position.array, u = (x * n - Math.floor(x * n)) * G, v = (y * n - Math.floor(y * n)) * G, i = Math.min(G - 1, Math.floor(u)), j = Math.min(G - 1, Math.floor(v)), a = u - i, b = v - j, h = (I, J) => p[(J * N + I) * 3 + 1]; return Math.max(0, (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b); } } return null; }
  fermer() { for (const q of [...this.noeuds.values()]) this.oter(q); this.file = []; }
}

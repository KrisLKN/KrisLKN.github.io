// Trajets sur le globe : rubans à largeur fixe à l'écran, et le véhicule qui les suit.
import * as T from '../vendor/three.js';
import { angle, vec, interpoler, croix, norme, comb, pdt, borne } from './geo.js';
import { modele, matiere } from './modeles.js';

const VS = `in vec3 position; in vec3 tang; in vec2 info; uniform mat4 projectionMatrix, modelViewMatrix; uniform vec2 uEcran; uniform float uLarge, uAvant; out vec2 vI;
void main(){ vI = info; vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(position + tang * 0.002, 1.0);
 vec2 d = (b.xy / b.w - a.xy / a.w) * uEcran; float l = length(d); vec2 n = l > 1e-7 ? vec2(-d.y, d.x) / l : vec2(0.0); a.xy += n * info.y * uLarge / uEcran * 2.0 * a.w; a.z -= uAvant * a.w; gl_Position = a; }`;
const FS = `precision highp float; in vec2 vI; out vec4 sortie; uniform vec3 uCoul, uBord; uniform float uFait, uTirets, uAlpha, uPart; 
void main(){ float x = abs(vI.y), aa = fwidth(vI.y) * 1.2, bord = smoothstep(1.0, 1.0 - aa, x); if (bord <= 0.0) discard; float coeur = smoothstep(uPart, uPart - aa, x), fait = step(vI.x, uFait); float t = uTirets > 0.0 ? smoothstep(0.42, 0.5, abs(fract(vI.x * uTirets) - 0.5) + 0.24) : 1.0;
 float a = mix(0.34 + 0.4 * t, 1.0, fait); vec3 c = mix(uBord, uCoul, coeur * mix(t, 1.0, fait)); sortie = vec4(c, bord * a * uAlpha); }`;
const N = 120;
// Hauteur de l'arc : un avion monte avec la distance, les autres restent au sol (choix de dessin).
export const hauteur = (w, mode) => (mode === 'avion' ? Math.min(0.3, 0.012 + w * 0.2) : 0.0012);
export function chemin(de, a, mode) { const w = angle(de, a), h = hauteur(w, mode); return { w, h, point: (t) => { const p = interpoler(de, a, t), k = mode === 'avion' ? Math.sin(Math.PI * t) ** 0.85 * h : h; return vec(p[0], p[1], 1 + k); } }; }

export class Traces {
  constructor(globe) { this.globe = globe; this.groupe = new T.Group(); globe.scene.add(this.groupe); this.liste = []; this.vehicules = new Map(); globe.avantRendu.push(() => this.ajuster()); }
  ruban(ch, { coul = 0xff6a45, bord = 0xffffff, large = 3.2, tirets = 0, fait = 1, ombre = false }) {
    const pos = [], tan = [], info = [], idx = [], p = Array.from({ length: N + 1 }, (_, i) => (ombre ? norme(ch.point(i / N)).map((x) => x * 1.0008) : ch.point(i / N)));
    for (let i = 0; i <= N; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(N, i + 1)], t = norme([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); for (const c of [-1, 1]) { pos.push(...p[i]); tan.push(...t); info.push(i / N, c); } if (i < N) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('tang', new T.Float32BufferAttribute(tan, 3)); g.setAttribute('info', new T.Float32BufferAttribute(info, 2)); g.setIndex(idx);
    const c = (h) => new T.Vector3((h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255), m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uEcran: { value: new T.Vector2(1, 1) }, uLarge: { value: large }, uAvant: { value: 0.00002 }, uCoul: { value: c(coul) }, uBord: { value: c(bord) }, uFait: { value: fait }, uTirets: { value: tirets }, uAlpha: { value: 1 }, uPart: { value: ombre ? 1.2 : 0.62 } } });
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ombre ? 1 : 2; return o;
  }
  // routes : [{ id, de:[lon,lat], a:[lon,lat], mode, fait:0..1 }]
  mettre(routes) {
    this.groupe.clear(); this.liste.forEach((r) => { for (const o of [r.ruban, r.ombre]) if (o) { o.geometry.dispose(); o.material.dispose(); } }); this.liste = [];
    for (const r of routes) { const ch = chemin(r.de, r.a, r.mode); if (ch.w < 1e-6) continue; const ruban = this.ruban(ch, { tirets: r.mode === 'avion' ? Math.max(6, ch.w * 26) : Math.max(5, ch.w * 60), fait: r.fait ?? 1, coul: r.coul }), ombre = r.mode === 'avion' && ch.w > 0.02 ? this.ruban(ch, { ombre: true, coul: 0x0c2a36, bord: 0x0c2a36, large: 1.8 }) : null; if (ombre) { ombre.material.uniforms.uAlpha.value = 0.22; this.groupe.add(ombre); } this.groupe.add(ruban); this.liste.push({ ...r, ch, ruban, ombre }); }
    this.globe.sale = true;
  }
  avance(id, t) { const r = this.liste.find((x) => x.id === id); if (r) { r.ruban.material.uniforms.uFait.value = t; this.globe.sale = true; } }
  // Place un véhicule sur un trajet ; t null le retire.
  vehicule(id, t, taille = 46, cle = 'v') {
    let v = this.vehicules.get(cle); const r = this.liste.find((x) => x.id === id);
    if (t === null || !r) { if (v) { this.groupe.parent.remove(v.o); this.vehicules.delete(cle); this.globe.sale = true; } return null; }
    if (!v || v.mode !== r.mode) { if (v) this.globe.scene.remove(v.o); const o = new T.Mesh(modele(r.mode) || modele('avion'), matiere); o.matrixAutoUpdate = false; o.frustumCulled = false; this.globe.scene.add(o); v = { o, mode: r.mode }; this.vehicules.set(cle, v); }
    Object.assign(v, { r, t, taille }); this.globe.sale = true; return v;
  }
  ajuster() {
    const g = this.globe, d = Math.min(1, 0.35 + 0.65 / (1 + g.vue.d * 0.35)); for (const r of this.liste) for (const o of [r.ruban, r.ombre]) if (o) { o.material.uniforms.uEcran.value.set(g.W, g.H); o.material.uniforms.uLarge.value = (o === r.ombre ? 1.6 : 2.9) * (g.echelle || 1) * (0.8 + d * 0.4); }
    for (const v of this.vehicules.values()) {
      const e = 0.004, p = v.r.ch.point(v.t), q = v.r.ch.point(Math.min(1, v.t + e)), o = v.r.ch.point(Math.max(0, v.t - e)), av = norme([q[0] - o[0], q[1] - o[1], q[2] - o[2]]), n = norme(p), c = norme(croix(n, av)), h = croix(av, c), z = Math.max(1e-6, pdt([p[0] - g.base3.pos[0], p[1] - g.base3.pos[1], p[2] - g.base3.pos[2]], g.base3.av));
      // Au sol, le véhicule est redressé vers le haut de l'écran pour qu'on le reconnaisse vu de dessus.
      let H = h, A = av; if (v.mode !== 'avion') { const k = Math.cos(g.vue.inc / 57.3); H = norme(comb(n, 0.35 + (1 - k), g.base3.haut, k)); A = norme(comb(av, 1, H, -pdt(av, H))); if (!isFinite(A[0]) || Math.hypot(...A) < 0.5) A = norme(comb(g.base3.dr, 1, H, -pdt(g.base3.dr, H))); } else { const k = 0.45 * Math.cos(g.vue.inc / 57.3); H = norme(comb(h, 1, g.base3.haut, k)); H = norme(comb(H, 1, av, -pdt(H, av))); }
      const X = croix(H, A), s = (v.taille * (g.echelle || 1) * z) / g.f, lev = v.mode === 'avion' ? 0 : 0; v.o.matrix.set(X[0] * s, H[0] * s, A[0] * s, p[0] + n[0] * lev, X[1] * s, H[1] * s, A[1] * s, p[1] + n[1] * lev, X[2] * s, H[2] * s, A[2] * s, p[2] + n[2] * lev, 0, 0, 0, 1); v.o.matrixWorldNeedsUpdate = true;
    }
  }
}

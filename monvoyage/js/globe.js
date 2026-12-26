// Le globe : une sphère calculée pixel par pixel, donc nette à tous les zooms, et une caméra qu'on tient au doigt.
import * as T from '../vendor/three.js';
import { RAD, borne, doux, vec, lonlat, pdt, croix, norme, comb, lon180, angle, centre, zenith } from './geo.js';

const FOCALE = 1.9; // plus grand = moins de perspective (choix)
export const LOIN = 3.25, PRES = 0.0014; // distance de la caméra à la surface, en rayons terrestres
const hex = (c) => new T.Vector3((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
/* Styles du globe : couleurs de la mer, de la terre, du fond, et part de chaque image */
export const STYLES = {
  atlas: { nom: 'Atlas', mer1: 0x0a7f9c, mer2: 0x8fe3d8, terre: 0xe8d9a8, fond1: 0xd9f1f1, fond2: 0xffffff, halo: 0xffffff, front: 0xffffff, fa: 0.75, teinte: 1, sat: 0, theme: 0, ombre: 1, lum: 0, noir: 0, brille: 0.32, encre: '#0c2a36', clair: 1 },
  satellite: { nom: 'Satellite', mer1: 0x0b3b66, mer2: 0x2f86a8, terre: 0x6f7b52, fond1: 0x0b1c2b, fond2: 0x14344a, halo: 0x9fd4ff, front: 0xffffff, fa: 0.5, teinte: 0, sat: 1, theme: 0, ombre: 0, lum: 0, noir: 0, brille: 0.18, encre: '#ffffff', clair: 0 },
  politique: { nom: 'Politique', mer1: 0xbfe3ec, mer2: 0xe9f7f8, terre: 0xffffff, fond1: 0xf2f6f7, fond2: 0xffffff, halo: 0xd5e6ea, front: 0xffffff, fa: 1, teinte: 0, sat: 0, theme: 1, ombre: 0.55, lum: 0, noir: 0, brille: 0.12, encre: '#0c2a36', clair: 1 },
  nuit: { nom: 'Nuit', mer1: 0x061724, mer2: 0x0f3a50, terre: 0x16303f, fond1: 0x050d15, fond2: 0x0c2231, halo: 0x3f8fb8, front: 0x6fb5cf, fa: 0.4, teinte: 0, sat: 0, theme: 0, ombre: 0.35, lum: 1, noir: 0, brille: 0.06, encre: '#ffffff', clair: 0 },
  maquette: { nom: 'Maquette', mer1: 0xcfdadc, mer2: 0xe6edee, terre: 0xffffff, fond1: 0xe9eeef, fond2: 0xffffff, halo: 0xffffff, front: 0x9aaab0, fa: 0.7, teinte: 0, sat: 0, theme: 0, ombre: 0.8, lum: 0, noir: 0, brille: 0.2, encre: '#0c2a36', clair: 1 },
};
const VERT = `in vec3 position; out vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const FRAG = `precision highp float; precision highp int;
in vec2 vN; out vec4 sortie;
uniform vec4 uP; uniform vec2 uZ; uniform mat3 uR; uniform vec3 uC; uniform float uC2, uD, uTemps;
uniform sampler2D tTeinte, tSat, tMasque, tPiece, tTheme, tThemeP, tNuit, tSatP;
uniform vec4 uPiece, uSatP; uniform float uFondu, uFonduSat;
uniform vec3 uMer1, uMer2, uTerre, uFond1, uFond2, uHalo, uFront, uChoix, uSoleil, uClef;
uniform float uPres, uFa, uTeinte, uSat, uTheme, uOmbre, uLum, uBrille, uQuad, uJour, uAlpha, uLarge;
const float PI = 3.14159265358979;
vec4 lireG(sampler2D t, vec2 uv, vec2 dx, vec2 dy){ return textureGrad(t, uv, dx, dy); }
void main(){
  vec3 dv = vec3((vN.x + uP.z) / uP.x, (vN.y + uP.w) / uP.y, -1.0); float lv = length(dv); vec3 d = uR * (dv / lv);
  float b = dot(uC, d), disc = b * b - uC2, w = max(fwidth(disc), 1e-9);
  vec3 fond = mix(uFond2, uFond1, smoothstep(-1.0, 1.0, vN.y));
  float dist2 = 1.0 - disc, r = sqrt(max(dist2, 0.0));
  float devant = step(b, 0.0);
  float k = clamp(uD * 0.11, 0.004, 0.12) * uLarge, lueur = devant * exp(-max(r - 1.0, 0.0) / k) * step(1.0, r);
  fond = mix(fond, uHalo, lueur * 0.85);
  float bord = smoothstep(-w * 0.75, w * 0.75, disc) * devant;
  if (bord <= 0.0) { sortie = vec4(fond, 1.0) * uAlpha; gl_FragDepth = 1.0; return; }
  float sd = sqrt(max(disc, 0.0)), t = uC2 / max(-b + sd, 1e-9); if (disc < 0.0) t = -b;
  vec3 P = uC + d * t, N = normalize(P);
  float zv = -t / lv; gl_FragDepth = clamp((uZ.x * zv + uZ.y) / -zv * 0.5 + 0.5, 0.0, 1.0);
  float lon = atan(-N.z, N.x), lat = asin(clamp(N.y, -1.0, 1.0));
  vec2 uv = vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5); dx = clamp(dx, -0.02, 0.02); dy = clamp(dy, -0.02, 0.02);
  vec3 m = lireG(tMasque, uv, dx, dy).rgb;
  vec3 th = lireG(tTheme, uv, dx, dy).rgb;
  vec2 q = vec2((lon - uPiece.x) / uPiece.z, (uPiece.y - lat) / uPiece.w); q.x -= floor(q.x / (2.0 * PI / uPiece.z)) * (2.0 * PI / uPiece.z);
  vec2 qx = dx * vec2(2.0 * PI / uPiece.z, PI / uPiece.w), qy = dy * vec2(2.0 * PI / uPiece.z, PI / uPiece.w);
  float dans = uFondu * smoothstep(0.0, 0.03, q.x) * smoothstep(0.0, 0.03, 1.0 - q.x) * smoothstep(0.0, 0.03, q.y) * smoothstep(0.0, 0.03, 1.0 - q.y);
  if (dans > 0.0) { m = mix(m, textureGrad(tPiece, q, qx, qy).rgb, dans); th = mix(th, textureGrad(tThemeP, q, qx, qy).rgb, dans); }
  float terre = m.r, peu = m.g * (1.0 - terre), choix = smoothstep(0.35, 0.9, m.g * terre), front = m.b;
  vec3 teinte = lireG(tTeinte, uv, dx, dy).rgb; float clarte = dot(teinte, vec3(0.299, 0.587, 0.114)), relief = clamp(clarte / max(dot(textureLod(tTeinte, uv, 5.5).rgb, vec3(0.299, 0.587, 0.114)), 0.05) * 0.62, 0.0, 1.25);
  // mer
  float large = 0.5 + 0.5 * sin(lat * 3.0 + 0.6) * cos(lon * 1.7);
  vec3 mer = mix(uMer1 * (0.93 + 0.12 * large), uMer2, smoothstep(0.02, 1.0, peu) * 0.92);
  vec2 g = vec2(lon, lat) * (180.0 / PI) / 15.0, fg = max(fwidth(g), 1e-6); fg.x = min(fg.x, 0.5); vec2 lg = smoothstep(fg * 1.1, vec2(0.0), abs(fract(g - 0.5) - 0.5)); lg.x *= step(abs(lat), 1.44);
  mer = mix(mer, uMer2, max(lg.x, lg.y) * 0.34 * uQuad);
  // terre
  vec3 sol = mix(uTerre * mix(1.0, 0.36 + relief, uOmbre * (1.0 - uTeinte)), teinte, uTeinte);
  sol = mix(sol, th * mix(1.0, 0.36 + relief, uOmbre), uTheme);
  float gc = mix(0.14, 1.0, smoothstep(0.05, 0.8, uD));
  sol = mix(sol, uChoix * (0.46 + relief * 0.9), choix * 0.6 * gc);
  sol = mix(sol, uFront, front * uFa);
  vec3 c = mix(mer, sol, terre);
  if (uSat > 0.0 || uPres > 0.0) {
    vec3 s = uSat > 0.0 ? lireG(tSat, uv, dx, dy).rgb : c; float net = uSat; vec2 qs = vec2((lon - uSatP.x) / uSatP.z, (uSatP.y - lat) / uSatP.w); qs.x -= floor(qs.x / (2.0 * PI / uSatP.z)) * (2.0 * PI / uSatP.z);
    if (uFonduSat > 0.0 && qs.x > 0.0 && qs.x < 1.0 && qs.y > 0.0 && qs.y < 1.0) { vec4 z = textureGrad(tSatP, qs, dx * vec2(2.0 * PI / uSatP.z, PI / uSatP.w), dy * vec2(2.0 * PI / uSatP.z, PI / uSatP.w)); float a = z.a * uFonduSat * smoothstep(0.0, 0.04, qs.x) * smoothstep(0.0, 0.04, 1.0 - qs.x) * smoothstep(0.0, 0.04, qs.y) * smoothstep(0.0, 0.04, 1.0 - qs.y); s = mix(s, z.rgb, a); net = max(uSat, a * uPres); }
    s = pow(s, vec3(0.82)); s = mix(s, th, uTheme * terre * uSat); s = mix(s, uChoix, choix * 0.45 * gc); s = mix(s, uFront, front * uFa); c = mix(c, s, net);
  }
  // lumière douce fixée à la caméra, reflet sur l'eau, bord éclairci
  float l = max(dot(N, uClef), 0.0), nv = max(dot(N, -d), 0.0);
  c *= 0.80 + 0.26 * l;
  vec3 hv = normalize(uClef - d); float ecl = pow(max(dot(N, hv), 0.0), 46.0);
  c += uBrille * ecl * (1.0 - terre * 0.75);
  c = mix(c, uHalo, pow(1.0 - nv, 3.2) * 0.55 * clamp(uD * 0.7, 0.15, 1.0));
  // nuit réelle et lumières des villes
  float nuit = uJour * smoothstep(0.09, -0.16, dot(N, uSoleil)), lum = lireG(tNuit, uv, dx, dy).r;
  c = mix(c, c * vec3(0.16, 0.22, 0.34) + vec3(0.0, 0.012, 0.035), nuit * 0.86);
  c += vec3(1.0, 0.74, 0.36) * lum * max(nuit * 0.95, uLum * 1.15);
  sortie = vec4(mix(fond, c, bord), 1.0) * uAlpha;
}`;

export class Globe {
  constructor(toile, { base = '', apresCarte } = {}) {
    this.toile = toile; this.base = base;
    this.rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.rendu.autoClear = false; this.rendu.outputColorSpace = T.SRGBColorSpace; // pour les objets 3D ; le globe écrit déjà des couleurs d'écran
    this.rendu.info.autoReset = true;
    this.cam = new T.PerspectiveCamera(30, 1, 0.01, 10);
    this.vue = { lon: 12, lat: 22, d: LOIN, inc: 0, cap: 0 }; this.marge = { h: 0, b: 0, g: 0, d: 0 };
    this.style = 'atlas'; this.reglages = { quad: 1, jour: 0 }; this.choix = []; this.themePays = null;
    this.maxTex = Math.min(this.rendu.capabilities.maxTextureSize, (navigator.deviceMemory || 8) <= 3 ? 2048 : 4096);
    const vide = () => { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; }, S = STYLES.atlas;
    this.u = Object.fromEntries(Object.entries({ uP: new T.Vector4(), uZ: new T.Vector2(), uR: new T.Matrix3(), uC: new T.Vector3(), uC2: 1, uD: 1, uTemps: 0, tTeinte: vide(), tSat: vide(), tSatP: vide(), tMasque: vide(), tPiece: vide(), tTheme: vide(), tThemeP: vide(), tNuit: vide(), uPiece: new T.Vector4(0, 0, 1, 1), uSatP: new T.Vector4(0, 0, 1, 1), uFondu: 0, uFonduSat: 0,
      uMer1: hex(S.mer1), uMer2: hex(S.mer2), uTerre: hex(S.terre), uFond1: hex(S.fond1), uFond2: hex(S.fond2), uHalo: hex(S.halo), uFront: hex(S.front), uChoix: hex(0xff6a45), uSoleil: new T.Vector3(1, 0, 0), uClef: new T.Vector3(0, 0, 1), uFa: S.fa, uTeinte: 1, uSat: 0, uTheme: 0, uOmbre: 1, uLum: 0, uBrille: S.brille, uQuad: 1, uJour: 0, uAlpha: 1, uLarge: 1, uPres: 0 }).map(([k, value]) => [k, { value }]));
    const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.sphere = new T.Mesh(tri, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, depthFunc: 519 /* toujours */ })); this.sphere.material.depthFunc = 1; this.sphere.frustumCulled = false; this.sphere.renderOrder = -10;
    this.scene = new T.Scene(); this.scene.add(this.sphere);
    this.objets = new T.Group(); this.scene.add(this.objets);
    this.hemi = new T.HemisphereLight(0xffffff, 0xb9cdd0, 2.1); this.lampe = new T.DirectionalLight(0xffffff, 2.2); this.scene.add(this.hemi, this.lampe, this.lampe.target);
    this.avantRendu = []; this.apres = []; this.surVue = () => {}; this.anim = null; this.sale = true; this.vitesse = [0, 0]; this.mouvant = new Set();
    this.demandes = {}; this.numero = 0; this.apresCarte = apresCarte;
    this.pret = this.charger();
    this.boucle = this.boucle.bind(this); requestAnimationFrame(this.boucle);
  }
  /* ---- Images et carte ---- */
  async image(nom, srgb = false) {
    const i = new Image(); i.decoding = 'async'; i.src = `${this.base}data/${nom}`; await i.decode();
    const t = new T.Texture(i); t.flipY = false; t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, this.rendu.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t;
  }
  async charger() {
    try { this.atelier = new Worker(new URL('./carte-atelier.js', import.meta.url), { type: 'module' }); if (typeof OffscreenCanvas === 'undefined') throw 0; this.atelier.onmessage = ({ data }) => { const f = this.demandes[data.id]; delete this.demandes[data.id]; f?.(data); }; this.atelier.onerror = () => { this.atelier = null; Object.values(this.demandes).forEach((f) => f({ erreur: 'atelier' })); this.demandes = {}; }; } catch { this.atelier = null; }
    const [teinte] = await Promise.all([this.image(this.maxTex > 2048 ? 'teinte.jpg' : 'teinte-2k.jpg'), this.dessinerBase()]);
    this.u.tTeinte.value = teinte; this.sale = true;
  }
  async demander(q) {
    if (this.atelier) { const r = await new Promise((ok) => { q.id = ++this.numero; this.demandes[q.id] = ok; this.atelier.postMessage(q); }); if (!r.erreur) return r; console.warn('carte', r.erreur); if (this.atelier) return null; }
    const { Carte } = await import('./carte.js'); this.carte ??= new Carte();
    if (q.fin) await this.carte.charger('10', this.base).catch(() => {});
    await this.carte.charger('50', this.base);
    if (q.pays) return { code: this.carte.pays(...q.pays) };
    const c = document.createElement('canvas'); c.width = q.w; c.height = q.h; this.carte.dessiner(c.getContext('2d', { alpha: false }), q.w, q.h, q.bornes, q.options); return { image: c };
  }
  paysA(lon, lat) { return this.demander({ pays: [lon, lat] }).then((r) => r?.code || ''); }
  textureCarte(image, monde) { const t = new T.Texture(image); t.flipY = false; t.colorSpace = T.NoColorSpace; if (monde) t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, this.rendu.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; }
  remplacer(cle, t) { const v = this.u[cle].value; this.u[cle].value = t; if (v !== t) { v.image?.close?.(); v.dispose(); } this.sale = true; }
  async dessinerBase() {
    const w = this.maxTex, n = (this.version = (this.version || 0) + 1), bornes = { o: -180, e: 180, s: -90, n: 90 }, r = await this.demander({ w, h: w / 2, bornes, options: { choix: this.choix, halo: w / 4096, trait: 1.15 * w / 4096 } });
    if (!r || n !== this.version) return;
    this.remplacer('tMasque', this.textureCarte(r.image, true));
    this.piece = null; this.sale = true;
  }
  // Couleurs des pays : une image à part, redessinée seule quand on change de thème.
  async mettreTheme(t) { this.themePays = t; const n = (this.versionTheme = (this.versionTheme || 0) + 1); if (!t) { this.piece = null; this.sale = true; return; } const q = await this.demander({ w: 2048, h: 1024, bornes: { o: -180, e: 180, s: -90, n: 90 }, options: { theme: t } }); if (!q || n !== this.versionTheme) return; this.remplacer('tTheme', this.textureCarte(q.image, true)); this.u.uFondu.value = 0; this.piece = null; this.sale = true; }
  // Morceau de carte détaillé, redessiné quand la vue s'arrête.
  // « futur » : vue à préparer d'avance (film), sinon la vue affichée.
  async dessinerPiece(futur = null) {
    if (this.enCours || (!futur && (this.anim || this.pieceFixe))) return;
    let v = this.vue, b; if (futur) { const garde = { ...this.vue }; Object.assign(this.vue, futur); this.poserCamera(); b = this.bornesVue(); v = { ...futur }; Object.assign(this.vue, garde); this.poserCamera(); } else b = this.bornesVue(); if (!b || v.d > 1.9) return;
    const p = this.piece, assez = p && p.o <= b.o && p.e >= b.e && p.s <= b.s && p.n >= b.n && (p.e - p.o) < (b.e - b.o) * 2.6 && p.version === this.version && (p.fin || v.d > 0.5);
    if (assez) return;
    this.enCours = true;
    try {
      const mx = (b.e - b.o) * 0.22, my = (b.n - b.s) * 0.22, z = { o: b.o - mx, e: b.e + mx, s: Math.max(-90, b.s - my), n: Math.min(90, b.n + my) }, c = Math.cos(((z.s + z.n) / 2) * RAD), rap = ((z.e - z.o) * c) / (z.n - z.s), M = Math.min(2048, this.maxTex), w = Math.round(rap > 1 ? M : Math.max(512, M * rap)), h = Math.round(rap > 1 ? Math.max(512, M / rap) : M), version = this.version, fin = v.d < 0.75;
      const options = { choix: this.choix, halo: 1.15, trait: 1.35, lignes: this.lignes }, r = await this.demander({ w, h, bornes: z, options, fin }); if (!r || version !== this.version) return;
      const th = this.themePays ? await this.demander({ w: w >> 1, h: h >> 1, bornes: z, options: { theme: this.themePays }, fin }) : null;
      this.remplacer('tPiece', this.textureCarte(r.image)); if (th) this.remplacer('tThemeP', this.textureCarte(th.image));
      this.u.uPiece.value.set(z.o * RAD, z.n * RAD, (z.e - z.o) * RAD, (z.n - z.s) * RAD); this.piece = { ...z, version, fin }; this.u.uFondu.value = this.u.uFondu.value > 0.5 ? 0.6 : 0; this.sale = true;
    } finally { this.enCours = false; }
  }
  // Rectangle de carte visible (sans les pôles ni les vues trop larges).
  bornesVue() {
    const { W, H } = this; let o = 1e9, e = -1e9, s = 1e9, n = -1e9, trous = 0; const c = this.vue.lon;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 8; j++) { const p = this.sous((i / 6) * W, (j / 8) * H); if (!p) { trous++; continue; } const x = c + lon180(p[0] - c); o = Math.min(o, x); e = Math.max(e, x); s = Math.min(s, p[1]); n = Math.max(n, p[1]); }
    if (o > e || n > 84 || s < -84) return null;
    if (trous) { const a = Math.acos(1 / (1 + this.vue.d)) / RAD; s = Math.max(s, this.vue.lat - a); n = Math.min(n, this.vue.lat + a); }
    return e - o > 150 ? null : { o, e, s, n };
  }
  /* ---- Style et réglages ---- */
  async mettreStyle(nom, ms = 500) {
    const S = STYLES[nom]; this.style = nom;
    if (S.sat && !this.aSat) { this.aSat = true; this.image(this.maxTex > 2048 ? 'satellite.jpg' : 'satellite-2k.jpg').then((t) => this.remplacer('tSat', t)).catch(() => { this.aSat = false; }); }
    if (S.lum) this.chargerNuit();
    const cible = { uMer1: hex(S.mer1), uMer2: hex(S.mer2), uTerre: hex(S.terre), uFond1: hex(S.fond1), uFond2: hex(S.fond2), uHalo: hex(S.halo), uFront: hex(S.front), uFa: this.reglages.front === 0 ? 0 : S.fa, uTeinte: S.teinte, uSat: S.sat, uTheme: Math.max(S.theme, this.themePays ? (S.sat ? 0.6 : 0.86) : 0), uOmbre: S.ombre, uLum: S.lum, uBrille: S.brille, uLarge: S.clair ? 1 : 0.32, uQuad: this.reglages.quad, uJour: this.reglages.jour };
    if (this.reglages.jour) this.chargerNuit();
    const depart = Object.fromEntries(Object.keys(cible).map((k) => [k, this.u[k].value.clone ? this.u[k].value.clone() : this.u[k].value])), t0 = performance.now();
    this.transition = (t) => { const x = ms ? Math.min(1, (t - t0) / ms) : 1; for (const k in cible) { if (cible[k].isVector3) this.u[k].value.lerpVectors(depart[k], cible[k], x); else this.u[k].value = depart[k] + (cible[k] - depart[k]) * x; } this.sale = true; if (x >= 1) this.transition = null; };
    if (!ms) this.transition(t0 + 1);
  }
  chargerNuit() { if (!this.aNuit) { this.aNuit = true; this.image('nuit.jpg').then((t) => this.remplacer('tNuit', t)).catch(() => { this.aNuit = false; }); } }
  /* ---- Caméra ---- */
  // Rend une image à une taille choisie, sans toucher à l'affichage : film, affiche.
  studio(W, H, k, marge = {}) { const av = { W: this.W, H: this.H, r: this.ratio, m: { ...this.marge }, v: { ...this.vue }, e: this.echelle, a: this.arretee, p: this.pieceFixe }; this.arretee = true; this.pieceFixe = true; this.taille(W, H, 1); this.echelle = k; this.marge = { h: 0, b: 0, g: 0, d: 0, ...marge }; return () => { this.taille(av.W, av.H, av.r); this.echelle = av.e; this.marge = av.m; Object.assign(this.vue, av.v); this.arretee = av.a; this.pieceFixe = av.p; this.piece = null; this.sale = true; }; }
  taille(w, h, ratio = 1) { this.W = w; this.H = h; this.ratio = ratio; this.rendu.setPixelRatio(ratio); this.rendu.setSize(w, h, false); this.sale = true; }
  marges(m, ms = 0) { const de = { ...this.marge }, vers = { ...this.marge, ...m }; if (!ms) { this.marge = vers; this.sale = true; return; } const t0 = performance.now(); this.glisse = (t) => { const x = doux(Math.min(1, (t - t0) / ms)); for (const k in vers) this.marge[k] = de[k] + (vers[k] - de[k]) * x; this.sale = true; if (x >= 1) this.glisse = null; }; }
  cadre() { const m = this.marge; return { x: m.g, y: m.h, w: Math.max(80, this.W - m.g - m.d), h: Math.max(80, this.H - m.h - m.b) }; }
  poserCamera() {
    const { lon, lat, d, inc, cap } = this.vue, c = this.cadre(), f = FOCALE * Math.min(c.w, c.h * 1.05), N = vec(lon, lat), E = norme([-Math.sin(lon * RAD), 0, -Math.cos(lon * RAD)]), Nn = croix(N, E), F = comb(Nn, Math.cos(cap * RAD), E, Math.sin(cap * RAD)), ci = Math.cos(inc * RAD), si = Math.sin(inc * RAD);
    const pos = [0, 1, 2].map((i) => N[i] + d * (ci * N[i] - si * F[i])), haut = [0, 1, 2].map((i) => F[i] * ci + N[i] * si), av = [0, 1, 2].map((i) => -ci * N[i] + si * F[i]), dr = croix(av, haut), k = this.cam;
    this.f = f; this.base3 = { pos, haut, av, dr, N, E, Nn, F };
    k.fov = (2 * Math.atan(this.H / 2 / f)) / RAD; k.aspect = this.W / this.H; k.near = Math.max(1e-5, d * 0.06); k.far = d + 3.2; k.setViewOffset(this.W, this.H, this.W / 2 - (c.x + c.w / 2), this.H / 2 - (c.y + c.h / 2), this.W, this.H);
    k.position.set(...pos); k.up.set(...haut); k.matrix.set(dr[0], haut[0], -av[0], pos[0], dr[1], haut[1], -av[1], pos[1], dr[2], haut[2], -av[2], pos[2], 0, 0, 0, 1); k.matrix.decompose(k.position, k.quaternion, k.scale); k.updateMatrixWorld(true); k.updateProjectionMatrix();
    const P = k.projectionMatrix.elements, u = this.u; u.uP.value.set(P[0], P[5], P[8], P[9]); u.uZ.value.set(P[10], P[14]); u.uR.value.set(dr[0], haut[0], -av[0], dr[1], haut[1], -av[1], dr[2], haut[2], -av[2]); u.uC.value.set(...pos);
    this.c2 = 2 * d * ci + d * d; u.uC2.value = this.c2; u.uD.value = d; u.uPres.value = this.style === 'atlas' ? borne((0.13 - d) / 0.07, 0, 1) : 0;
    const clef = norme([0, 1, 2].map((i) => N[i] * 0.78 + haut[i] * 0.52 - dr[i] * 0.5)); u.uClef.value.set(...clef); this.lampe.position.set(...clef.map((x) => x * 4));
    if (u.uJour.value) u.uSoleil.value.set(...vec(...zenith(this.heure || new Date())));
  }
  // Point de la Terre sous un pixel, ou null dans le ciel.
  rayon(x, y) { const c = this.cadre(), { av, haut, dr } = this.base3, a = (x - c.x - c.w / 2) / this.f, b = -(y - c.y - c.h / 2) / this.f; return norme([0, 1, 2].map((i) => av[i] + dr[i] * a + haut[i] * b)); }
  sous(x, y) { if (!this.base3) return null; const d = this.rayon(x, y), b = pdt(this.base3.pos, d), disc = b * b - this.c2; if (disc < 0 || b > 0) return null; const t = this.c2 / (-b + Math.sqrt(disc)); return lonlat([0, 1, 2].map((i) => this.base3.pos[i] + d[i] * t)); }
  // Pixel d'un point ; z négatif s'il est caché derrière la Terre.
  projeter(lon, lat, alt = 0) { return this.projeter3(vec(lon, lat, 1 + alt)); }
  projeter3(p) {
    const { pos, av, haut, dr } = this.base3, q = [p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]], z = pdt(q, av), c = this.cadre(); if (z <= 0) return { x: 0, y: 0, vu: false, z };
    const l = Math.hypot(...q), b = pdt(pos, q) / l, disc = b * b - this.c2, cache = disc > 0 && b < 0 && this.c2 / (-b + Math.sqrt(disc)) < l * (1 - 1e-5) - 2e-6;
    return { x: c.x + c.w / 2 + (pdt(q, dr) / z) * this.f, y: c.y + c.h / 2 - (pdt(q, haut) / z) * this.f, vu: !cache, z };
  }
  // Vue qui montre tous les points donnés.
  vuePour(points, { inc = 0, cap = 0, part = 0.8, min = 0.02, max = LOIN } = {}) {
    const { c, r } = centre(points), k = this.cadre(), f = FOCALE * Math.min(k.w, k.h * 1.05), lx = (k.w / 2) * part, ly = (k.h / 2) * part;
    if (r > 1.25) return { lon: c[0], lat: borne(c[1], -60, 60), d: max, inc: 0, cap: 0 };
    let a = min, b = max; const N = vec(...c), E = norme([-Math.sin(c[0] * RAD), 0, -Math.cos(c[0] * RAD)]), H = croix(N, E);
    const tient = (d) => points.every((p) => { const v = vec(...p), z = 1 + d - pdt(v, N); return Math.abs(pdt(v, E)) * f / z <= lx && Math.abs(pdt(v, H)) * f / z <= ly; });
    if (!tient(max)) return { lon: c[0], lat: c[1], d: max, inc, cap };
    for (let i = 0; i < 30; i++) { const m = Math.sqrt(a * b); if (tient(m)) b = m; else a = m; }
    return { lon: c[0], lat: c[1], d: b, inc, cap };
  }
  // Déplace la caméra. Le chemin prend de la hauteur quand la distance est grande.
  aller(vers, { ms, saut = 0.62 } = {}) {
    this.arreter(); const a = { ...this.vue }, b = { inc: 0, cap: 0, ...{ lon: a.lon, lat: a.lat, d: a.d }, ...vers }; b.d = borne(b.d, PRES, LOIN * 1.4);
    const w = angle([a.lon, a.lat], [b.lon, b.lat]), haut = Math.max(0, Math.min(1.6, w * saut) - Math.max(a.d, b.d)), T0 = ms ?? borne(520 + w * 1150 + Math.abs(Math.log(a.d / b.d)) * 230, 450, 2600);
    if (!T0 || matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(this.vue, b); this.sale = true; return Promise.resolve(true); }
    const A = vec(a.lon, a.lat), B = vec(b.lon, b.lat), s = Math.sin(w), dc = lon180(b.cap - a.cap), t0 = performance.now();
    return new Promise((ok) => { this.anim = { fin: ok, pas: (t) => { const x = Math.min(1, (t - t0) / T0), e = doux(x); if (w > 1e-7) { const p = w > 3.1 ? norme(comb(A, 1 - e, B, e)) : comb(A, Math.sin((1 - e) * w) / s, B, Math.sin(e * w) / s), l = lonlat(p); this.vue.lon = l[0]; this.vue.lat = l[1]; } this.vue.d = Math.exp(Math.log(a.d) * (1 - e) + Math.log(b.d) * e) + haut * 4 * e * (1 - e); this.vue.inc = a.inc + (b.inc - a.inc) * e; this.vue.cap = a.cap + dc * e; this.sale = true; if (x >= 1) { Object.assign(this.vue, b); this.anim = null; ok(true); } } }; });
  }
  arreter() { if (this.anim) { const f = this.anim.fin; this.anim = null; f(false); } this.vitesse = [0, 0]; }
  /* ---- Rendu ---- */
  rendre() { this.poserCamera(); for (const f of this.avantRendu) f(this); this.rendu.clear(); this.rendu.render(this.scene, this.cam); }
  boucle(t) {
    requestAnimationFrame(this.boucle);
    const dt = Math.min(0.05, (t - (this.tp || t)) / 1000); this.tp = t;
    if (this.arretee || !this.W || document.hidden) return;
    this.anim?.pas(t); this.transition?.(t); this.glisse?.(t);
    if (!this.anim && (Math.abs(this.vitesse[0]) > 0.0004 || Math.abs(this.vitesse[1]) > 0.0004)) { this.tourner(this.vitesse[0] * dt * 60, this.vitesse[1] * dt * 60); const f = Math.exp(-dt * 3.4); this.vitesse[0] *= f; this.vitesse[1] *= f; }
    if (this.manege && !this.anim && !this.tenu) { this.vue.lon = lon180(this.vue.lon + dt * this.manege); this.sale = true; }
    if (this.u.uFondu.value < 1 && this.piece) { this.u.uFondu.value = Math.min(1, this.u.uFondu.value + dt * 4); this.sale = true; }
    for (const f of this.mouvant) if (f(t, dt) !== false) this.sale = true;
    if (!this.sale) return;
    this.sale = false; this.rendre(); for (const f of this.apres) f(this, t); this.surVue(this.vue);
    const v = this.vue, cle = `${v.lon.toFixed(5)},${v.lat.toFixed(5)},${v.d.toFixed(6)},${v.cap},${v.inc},${this.style},${this.W},${this.H},${this.marge.b | 0},${this.marge.g | 0},${this.versionTheme}`; if (cle === this.cleRepos && this.piece === this.pieceVue) return; this.cleRepos = cle; this.pieceVue = this.piece;
    clearTimeout(this.repos); this.repos = setTimeout(() => { this.dessinerPiece(); if (!this.anim) this.surRepos?.(); }, 90);
  }
  tourner(dx, dy) { this.vue.lon = lon180(this.vue.lon + dx); this.vue.lat = borne(this.vue.lat + dy, -88, 88); this.sale = true; }
  zoomer(k, x, y) { const avant = x === undefined ? null : this.sous(x, y); this.vue.d = borne(this.vue.d * k, PRES, LOIN); if (this.vue.d > 1.2) this.vue.inc *= 0.9; if (avant) { this.poserCamera(); for (let i = 0; i < 3; i++) { const p = this.sous(x, y); if (!p) break; this.tourner(lon180(avant[0] - p[0]), avant[1] - p[1]); this.poserCamera(); } } this.sale = true; }
}

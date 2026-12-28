// Le pays comme s'il avait cent habitants : un socle à sa forme, des bonshommes, des immeubles, des livres, des pièces.
// Cette scène a sa propre caméra et ses propres mesures (le pays va de -1 à 1). Elle se dessine par-dessus la Terre.
import * as M from './moteur.js';
import { borne, lerp } from './outils.js';
const { T } = M;

/* ---------- La forme du pays, arrondie comme un jouet ---------- */
const NB = 132, LARGE = 1.36, MARGE = .035, PLACE = .84; // Choix : si le pays est trop mince ou trop morcelé pour cent personnes, on élargit son contour
function distances(f0, n) { // carré de la distance au point nul le plus proche
  const d = Float64Array.from(f0), f = new Float64Array(n), v = new Int16Array(n), z = new Float64Array(n + 1);
  const ligne = (o, p) => { for (let i = 0; i < n; i++) f[i] = d[o + i * p]; let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9; for (let q = 1; q < n; q++) { let s; while ((s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--; v[++k] = q; z[k] = s; z[k + 1] = 1e9; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[o + q * p] = (q - v[k]) ** 2 + f[v[k]]; } };
  for (let i = 0; i < n; i++) ligne(i, n); for (let j = 0; j < n; j++) ligne(j * n, 1); return d;
}
export function forme(fiche, villes = []) {
  const C = M.vecteur(...fiche.centre), { est, nord } = M.reperesLocaux(C), R = Math.max(fiche.rayon * Math.PI / 180, 1e-6);
  const versPlan = (lat, lon) => { const P = M.vecteur(lat, lon), a = Math.acos(borne(P.dot(C), -1, 1)), s = Math.sin(a) || 1; return [P.dot(est) / s * a / R, -P.dot(nord) / s * a / R]; };
  const k = document.createElement('canvas'); k.width = k.height = NB; const x = k.getContext('2d', { willReadFrequently: true }), px = (v) => (v / LARGE + 1) / 2 * (NB - 1); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = .8; x.beginPath(); for (const a of fiche.anneaux) { for (let i = 0; i < a.length; i += 2) { const [u, v] = versPlan(a[i + 1], a[i]); if (i) x.lineTo(px(u), px(v)); else x.moveTo(px(u), px(v)); } x.closePath(); } x.fill('evenodd'); x.stroke();
  const img = x.getImageData(0, 0, NB, NB).data, dedans = new Float64Array(NB * NB), dehors = new Float64Array(NB * NB); for (let i = 0; i < NB * NB; i++) { const p = img[i * 4 + 3] > 110; dedans[i] = p ? 1e6 : 0; dehors[i] = p ? 0 : 1e6; }
  const A = distances(dedans, NB), B = distances(dehors, NB), pas = 2 * LARGE / (NB - 1); let S = new Float64Array(NB * NB); for (let i = 0; i < NB * NB; i++) S[i] = (Math.sqrt(A[i]) - Math.sqrt(B[i])) * pas;
  for (let t = 0; t < 2; t++) { const N = Float64Array.from(S); for (let j = 1; j < NB - 1; j++) for (let i = 1; i < NB - 1; i++) { const q = j * NB + i; N[q] = (S[q] * 2 + S[q - 1] + S[q + 1] + S[q - NB] + S[q + NB]) / 6; } S = N; }
  let e = MARGE; const aire = () => { let n = 0; for (const s of S) if (s > -e) n++; return n * pas * pas; }; while (aire() < PLACE && e < .33) e += .008; for (let i = 0; i < S.length; i++) S[i] += e;
  for (let i = 0; i < NB; i++) for (const q of [i, i * NB, i * NB + NB - 1, (NB - 1) * NB + i]) S[q] = Math.min(S[q], -.001); // rien ne touche le bord de la grille
  // Centrer ce qui reste
  let a = 9, b = -9, c = 9, d = -9; for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) if (S[j * NB + i] > 0) { const u = i * pas - LARGE, v = j * pas - LARGE; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); } const cx = (a + b) / 2, cz = (c + d) / 2, X = (i) => i * pas - LARGE - cx, Z = (j) => j * pas - LARGE - cz;
  // Le dessus et le bord, case par case
  const dessus = [], bord = [], nor = []; for (let j = 0; j < NB - 1; j++) for (let i = 0; i < NB - 1; i++) {
    const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [X(u), Z(v), S[v * NB + u]]); if (coins.every((q) => q[2] <= 0)) continue; const poly = []; coins.forEach((p, q) => { const s = coins[(q + 1) % 4]; if (p[2] > 0) poly.push([p[0], p[1], 0]); if (p[2] > 0 !== s[2] > 0) { const u = p[2] / (p[2] - s[2]); poly.push([lerp(p[0], s[0], u), lerp(p[1], s[1], u), p[2] > 0 ? 1 : 2]); } });
    for (let q = 1; q < poly.length - 1; q++) dessus.push(poly[0][0], 0, poly[0][1], poly[q + 1][0], 0, poly[q + 1][1], poly[q][0], 0, poly[q][1]);
    poly.forEach((p, q) => { const s = poly[(q + 1) % poly.length]; if (p[2] === 1 && s[2] === 2) { const n = [s[1] - p[1], p[0] - s[0]], l = Math.hypot(...n) || 1, m = [-n[0] / l, 0, -n[1] / l]; bord.push(p[0], 0, p[1], s[0], 0, s[1], p[0], -1, p[1], s[0], 0, s[1], s[0], -1, s[1], p[0], -1, p[1]); for (let r = 0; r < 6; r++) nor.push(...m); } });
  }
  // Cent places bien réparties : chacune va au milieu de la zone dont elle est la plus proche
  const cases = []; for (let j = 0; j < NB; j += 1) for (let i = j % 2; i < NB; i += 2) if (S[j * NB + i] > .045) cases.push([X(i), Z(j)]); const pts = Array.from({ length: 100 }, (_, i) => [...cases[Math.floor((i + .5) / 100 * cases.length)]]);
  for (let t = 0; t < 22; t++) { const s = pts.map(() => [0, 0, 0]); for (const q of cases) { let m = 1e9, r = 0; for (let i = 0; i < 100; i++) { const w = (q[0] - pts[i][0]) ** 2 + (q[1] - pts[i][1]) ** 2; if (w < m) { m = w; r = i; } } s[r][0] += q[0]; s[r][1] += q[1]; s[r][2]++; } s.forEach((w, i) => { if (w[2]) pts[i] = [w[0] / w[2], w[1] / w[2]]; }); }
  let n = 0; for (const s of S) if (s > 0) n++; const ecart = borne(Math.sqrt(n * pas * pas / 100), .06, .2);
  // L'ordre : d'abord les places proches des plus grandes villes
  const v = villes.map(([la, lo, h]) => { const [u, w] = versPlan(la, lo); return [u - cx, w - cz, Math.sqrt(h)]; }).filter((q) => Math.abs(q[0]) < 1.4 && Math.abs(q[1]) < 1.4), fort = Math.max(1, ...v.map((q) => q[2])), loin = (p) => (v.length ? Math.min(...v.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) / (q[2] / fort))) : Math.hypot(...p)); pts.sort((p, q) => loin(p) - loin(q));
  // Le réseau : chacun se relie au plus proche déjà relié
  const liens = [], ordre = [0], reste = new Set(pts.keys()); reste.delete(0); while (reste.size) { let m = 1e9, r; for (const i of ordre) for (const j of reste) { const w = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (w < m) { m = w; r = [i, j]; } } liens.push(r); ordre.push(r[1]); reste.delete(r[1]); }
  // L'endroit le plus large, pour poser les grands objets
  let m = 0, large = [0, 0]; for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) if (S[j * NB + i] > m) { m = S[j * NB + i]; large = [X(i), Z(j)]; }
  return { dessus, bord, nor, pts, ecart, liens, ordre, large, rayon: borne(m * 1.12, .34, .8), demi: [(b - a) / 2, (d - c) / 2], elargi: e > MARGE + .01 };
}

/* ---------- Les objets : une forme par sorte, dessinée autant de fois qu'il faut ---------- */
function fusion(...parts) { // [forme, couleur propre ou rien, hauteur]
  const p = [], n = [], t = []; for (const [g0, c, y = 0] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position.array, N = g.attributes.normal.array, k = c ? new T.Color(c) : null; for (let i = 0; i < P.length; i += 3) { p.push(P[i], P[i + 1] + y, P[i + 2]); n.push(N[i], N[i + 1], N[i + 2]); t.push(k?.r ?? 0, k?.g ?? 0, k?.b ?? 0, k ? 1 : 0); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('teint', new T.Float32BufferAttribute(t, 4)); return g;
}
const tour = (l, n = 16) => new T.LatheGeometry(l.map(([x, y]) => new T.Vector2(x, y)), n), PEAU = '#f200f2';
const FORMES = {
  personne: () => fusion([tour([[0, 0], [.235, 0], [.27, .035], [.262, .2], [.2, .45], [.125, .6], [0, .63]])], [new T.SphereGeometry(.19, 16, 12), PEAU, .785]),
  mere: () => { const c = new T.SphereGeometry(.205, 16, 12); c.translate(0, 0, -.05); const b = new T.SphereGeometry(.1, 12, 10); b.translate(0, 0, -.19); return fusion([tour([[0, 0], [.33, 0], [.36, .03], [.3, .22], [.165, .47], [.12, .61], [0, .64]])], [new T.SphereGeometry(.19, 16, 12), PEAU, .785], [c, '#3a1d14', .815], [b, '#3a1d14', .93]); },
  immeuble: () => fusion([new T.BoxGeometry(1, 1, 1), null, .5]),
  arbre: () => fusion([new T.CylinderGeometry(.09, .12, .3, 7), '#6b4327', .15], [new T.ConeGeometry(.42, .5, 9), null, .5], [new T.ConeGeometry(.31, .42, 9), null, .79]),
  livre: () => fusion([new T.BoxGeometry(1, 1, 1), null, .5]),
  piece: () => fusion([new T.CylinderGeometry(.5, .5, 1, 26), null, .5]),
  boule: () => fusion([new T.SphereGeometry(.5, 48, 32), null, .5]),
  ombre: () => { const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return fusion([g]); },
};
const V = /* glsl */ `precision highp float; attribute vec4 a1, a2, a3, teint; uniform float uTon; varying vec3 vN, vO, vOn, vP, vT; varying vec4 vC, vS;
void main(){ float c = cos(a1.w), s = sin(a1.w); mat2 r = mat2(c, -s, s, c); vec3 e = max(a2.xyz, 1e-5), p = position * e, n = normal / e; p.xz = r * p.xz; n.xz = r * n.xz; vO = position; vOn = normal; vN = normalize(n); vC = a3; vS = a2; vT = mix(a3.rgb, teint.rgb, teint.a); if (teint.a > .5 && teint.g < .01) { float k = uTon < 0. ? floor(fract(sin(float(gl_InstanceID) * 78.233 + 3.1) * 43758.5453) * 5.) : uTon; vT = k < .5 ? vec3(.96, .82, .64) : k < 1.5 ? vec3(.88, .68, .47) : k < 2.5 ? vec3(.74, .51, .32) : k < 3.5 ? vec3(.57, .36, .22) : vec3(.42, .26, .16); } vec4 w = modelMatrix * vec4(p + a1.xyz, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const LUM = `const vec3 L = vec3(.46, .78, .42); float jour(vec3 n){ return .50 + .30 * max(0., dot(n, L)) + .22 * (n.y * .5 + .5); }`;
const F = (corps) => /* glsl */ `precision highp float; uniform float uT; varying vec3 vN, vO, vOn, vP, vT; varying vec4 vC, vS; ${LUM}
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float b(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = i.x + i.y * 57. + i.z * 113.; vec4 k = vec4(0., 57., 113., 170.); vec4 u = fract(sin(vec4(a) + k) * 43758.5453), v = fract(sin(vec4(a + 1.) + k) * 43758.5453), m = mix(u, v, f.x); return mix(mix(m.x, m.y, f.y), mix(m.z, m.w, f.y), f.z); }
void main(){ vec3 n = normalize(vN), o = normalize(cameraPosition - vP), c = vT; float a = 1., lum = jour(n); ${corps} gl_FragColor = vec4(c, a); }`;
const MOTIFS = {
  // vS.w : allumé ; vC.a : rempli jusqu'à cette hauteur
  personne: F('c *= lum * mix(1., 1.15, pow(1. - max(0., dot(n, o)), 3.)); c = mix(c, vT * 1.12, vS.w * .8); if (vC.a < .999 && vO.y > vC.a * .975) { c = mix(c, vec3(1.), .35); a = .26; }'),
  immeuble: F('c *= lum; if (abs(vOn.y) < .5) { float u = abs(vOn.x) > .5 ? vO.z * vS.z : vO.x * vS.x; vec2 q = vec2(u / vS.x * 3. + .5, vO.y * vS.y / vS.x * 3.), i = floor(q), f = abs(fract(q) - .5); float w = smoothstep(.33, .27, max(f.x, f.y)) * step(.6, q.y); c = mix(c, h(i + floor(vC.rg * 90.)) > .42 ? vec3(1., .82, .42) : vec3(.20, .27, .40), w); }'),
  arbre: F('c *= lum;'),
  livre: F('bool page = abs(vOn.y) < .5 && vO.x > -.49 && !(vOn.x < -.5) && abs(vO.y - .5) < .34; if (page) c = vec3(.98, .94, .84) * (.86 + .14 * sin(vO.y * 60.)); if (vOn.x < -.5) c = mix(c, vec3(1., .93, .78), step(abs(abs(vO.z) - .3), .035)); c *= lum;'),
  piece: F('float r = length(vO.xz) * 2.; if (vOn.y > .5) c *= mix(1.12, .80, smoothstep(.70, .74, r) * smoothstep(.86, .82, r)); else c *= .82 + .18 * step(.5, fract(atan(vO.x, vO.z) * 6.)); c *= lum * 1.12; c += pow(max(0., dot(reflect(-o, n), L)), 18.) * .30;'),
  boule: F('float g = b(vO * 7. + uT * .12) * .6 + b(vO * 15. - uT * .1) * .4, f = 1. - max(0., dot(n, o)); g = g * .75 + b(vO * 31.) * .25; c = mix(c * .68, c * 1.42, smoothstep(.2, .8, g)) * (.55 + .6 * lum) + .06; a = vC.a * (1. - smoothstep(.62, .98, f + (g - .5) * .28)); if (a < .01) discard;'),
  ombre: F('a = smoothstep(.5, .12, length(vO.xz)) * vC.a; c = vC.rgb;'),
};
class Lot { // des objets d'une même forme, qui glissent vers leur place
  constructor(nom, n, groupe, ordre = 1) {
    const g = FORMES[nom](); this.n = n; this.ici = new Float32Array(n * 12); this.but = new Float32Array(n * 12); this.a = [0, 1, 2].map((k) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('a' + (k + 1), a); return a; }); this.sale = true;
    this.mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ vertexShader: V, fragmentShader: MOTIFS[nom] || MOTIFS.personne, transparent: true, depthWrite: nom !== 'ombre' && nom !== 'boule', uniforms: { uT: M.U.uT, uTon: { value: nom === 'personne' && n === 100 ? -1 : 1 } } }), n); this.mesh.frustumCulled = false; this.mesh.renderOrder = ordre; groupe.add(this.mesh);
  }
  // place, tour sur lui-même, taille, allumé, couleur, rempli
  poser(i, x, y, z, r, sx, sy, sz, lum, c, plein = 1) { const o = i * 12, b = this.but; if (this.ici[o + 4] < 1e-4) { this.ici[o] = x; this.ici[o + 1] = y; this.ici[o + 2] = z; this.ici[o + 3] = r; this.ici.set(c, o + 8); this.ici[o + 11] = plein; } b[o] = x; b[o + 1] = y; b[o + 2] = z; b[o + 3] = r; b[o + 4] = sx; b[o + 5] = sy; b[o + 6] = sz; b[o + 7] = lum; b[o + 8] = c[0]; b[o + 9] = c[1]; b[o + 10] = c[2]; b[o + 11] = plein; this.sale = true; }
  cacher(de = 0) { for (let i = de; i < this.n; i++) { const o = i * 12; this.but[o + 4] = this.but[o + 5] = this.but[o + 6] = 0; } this.sale = true; }
  avancer(k) { if (!this.sale) return; let m = 0; const { ici, but } = this; for (let i = 0; i < ici.length; i++) { const d = but[i] - ici[i]; if (Math.abs(d) > m) m = Math.abs(d); ici[i] += d * k; } if (m < 1e-4) { ici.set(but); this.sale = false; } let vu = false; for (let i = 5; i < ici.length && !vu; i += 12) vu = ici[i] > 1e-3; this.mesh.visible = vu; if (!vu) return; for (let i = 0; i < this.n; i++) for (let q = 0; q < 3; q++) for (let w = 0; w < 4; w++) this.a[q].array[i * 4 + w] = ici[i * 12 + q * 4 + w]; for (const a of this.a) a.needsUpdate = true; }
}
const rgb = (h) => new T.Color(h).toArray();

/* ---------- La scène ---------- */
export const HAUT = .085;
export function scene100(f) {
  const scene = new T.Scene(), tout = new T.Group(), pose = new T.Group(), cam = new T.PerspectiveCamera(38, 1, .02, 60); scene.add(tout); tout.add(pose); pose.position.set(f.large[0], 0, f.large[1]); pose.scale.setScalar(f.rayon);
  const teinte = { value: new T.Color('#f6c453') }, simple = { uSol: teinte, uH: { value: HAUT } };
  const gd = new T.BufferGeometry(); gd.setAttribute('position', new T.Float32BufferAttribute(f.dessus, 3)); const md = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: simple, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; uniform vec3 uSol; varying vec3 p; void main(){ gl_FragColor = vec4(uSol * (1.03 - .10 * length(p.xz - vec2(-.4, .4)) * .6), 1.); }' });
  const gb = new T.BufferGeometry(); gb.setAttribute('position', new T.Float32BufferAttribute(f.bord, 3)); gb.setAttribute('normal', new T.Float32BufferAttribute(f.nor, 3)); const mb = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: simple, vertexShader: 'uniform float uH; varying float h; varying vec3 n; void main(){ h = -position.y; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y * uH, position.z, 1.); }', fragmentShader: `precision highp float; uniform vec3 uSol; varying float h; varying vec3 n; ${LUM} void main(){ vec3 c = h < .16 ? uSol * 1.12 : h < .55 ? uSol * .72 : vec3(.29, .19, .14); gl_FragColor = vec4(c * (.35 + .75 * jour(n)), 1.); }` });
  const gv = new T.PlaneGeometry(2, 2), mv = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { c: { value: new T.Vector4(0, 0, 0, 0) } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; uniform vec4 c; void main(){ gl_FragColor = c; }' }), voile = new T.Mesh(gv, mv); voile.frustumCulled = false; voile.renderOrder = -5; scene.add(voile); const md2 = new T.Mesh(gd, md), mb2 = new T.Mesh(gb, mb); tout.add(md2, mb2);
  // Le réseau : des arcs qui poussent l'un après l'autre
  const ap = [], ar = [], au = []; f.liens.forEach(([i, j], r) => { const A = f.pts[i], B = f.pts[j], l = Math.hypot(A[0] - B[0], A[1] - B[1]), ex = f.ecart * .035, y0 = f.ecart * 1.05, pt = (u) => [lerp(A[0], B[0], u), y0 + Math.sin(Math.PI * u) * Math.min(l * .55, f.ecart * 1.8), lerp(A[1], B[1], u)], dx = -(B[1] - A[1]) / l * ex, dz = (B[0] - A[0]) / l * ex; for (let s = 0; s < 12; s++) { const p = pt(s / 12), q = pt((s + 1) / 12); for (const [vx, vy, vz] of [[dx, 0, dz], [0, ex, 0]]) { const a = [p[0] - vx, p[1] - vy, p[2] - vz], b = [p[0] + vx, p[1] + vy, p[2] + vz], c = [q[0] - vx, q[1] - vy, q[2] - vz], d = [q[0] + vx, q[1] + vy, q[2] + vz]; ap.push(...a, ...b, ...c, ...b, ...d, ...c); for (let w = 0; w < 6; w++) ar.push(r + 1); au.push(s / 12, s / 12, (s + 1) / 12, s / 12, (s + 1) / 12, (s + 1) / 12); } } });
  const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute(ap, 3)); ga.setAttribute('rang', new T.Float32BufferAttribute(ar, 1)); ga.setAttribute('u', new T.Float32BufferAttribute(au, 1)); const arcs = new T.Mesh(ga, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { uN: { value: 0 }, uT: M.U.uT }, vertexShader: 'attribute float rang, u; varying float r, v; void main(){ r = rang; v = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; uniform float uN, uT; varying float r, v; void main(){ if (v > uN - r) discard; float p = fract(v - uT * .5 + r * .37); gl_FragColor = vec4(mix(vec3(1., .62, .20), vec3(1., .95, .75), smoothstep(.82, 1., p)), .92); }' })); arcs.renderOrder = 4; arcs.frustumCulled = false; tout.add(arcs);
  const L = { sol: new Lot('ombre', 200, tout, 1), gens: new Lot('personne', 100, tout, 2), immeubles: new Lot('immeuble', 100, tout, 2), arbres: new Lot('arbre', 100, tout, 2), ombres: new Lot('ombre', 24, pose, 1), acteurs: new Lot('personne', 14, pose, 2), mere: new Lot('mere', 1, pose, 2), livres: new Lot('livre', 40, pose, 2), pieces: new Lot('piece', 130, pose, 2), boules: new Lot('boule', 2, pose, 3) };
  const S = { scene, cam, L, f, arcs, sol: new T.Color('#f6c453'), rouge: 0, reseau: 0,
    vider(sauf = []) { for (const [k, l] of Object.entries(L)) if (!sauf.includes(k)) l.cacher(); this.reseau = 0; },
    avancer(dt, vif) { const k = vif ? 1 : 1 - Math.exp(-dt * 7); for (const l of Object.values(L)) l.avancer(k); teinte.value.lerp(this.sol, k); const u = arcs.material.uniforms.uN; u.value += (this.reseau - u.value) * k; arcs.visible = u.value > .02; },
    // La caméra tourne autour d'un point ; centre et taille du sujet disent d'où regarder
    viser({ centre, demi, haut, inclinaison, azimut, zoom, marge = 1.06, libre }) {
      const t = Math.tan(M.camera.fov * Math.PI / 360), th = t * M.camera.aspect * libre[0], tv = t * libre[1], i = inclinaison * Math.PI / 180, a = azimut * Math.PI / 180; let loin = 0; // assez loin pour que chaque coin de la boîte entre dans le cadre
      for (const u of [-1, 1]) for (const v of [-1, 1]) for (const y of [-.42 * haut, .58 * haut]) { const px = u * demi[0], pz = v * demi[1], q = px * Math.sin(a) + pz * Math.cos(a), vers = q * Math.sin(i) + y * Math.cos(i); loin = Math.max(loin, vers + Math.abs(px * Math.cos(a) - pz * Math.sin(a)) / th, vers + Math.abs(y * Math.sin(i) - q * Math.cos(i)) / tv); }
      const D = loin * marge * zoom, c = new T.Vector3(centre[0], haut * .42, centre[1]); cam.position.set(c.x + Math.sin(a) * Math.sin(i) * D, c.y + Math.cos(i) * D, c.z + Math.cos(a) * Math.sin(i) * D); cam.up.set(0, 1, 0); cam.lookAt(c); cam.fov = M.camera.fov; cam.aspect = M.camera.aspect; cam.near = D * .05; cam.far = D * 8 + 6; cam.setViewOffset(M.W, M.H, -M.W * M.cadre.x, M.H * M.cadre.y, M.W, M.H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return D;
    },
    ecran(x, y, z, pose100) { const v = new T.Vector3(x, y, z); if (pose100) v.multiplyScalar(f.rayon).add(pose.position); v.project(cam); return [(v.x + 1) / 2 * M.W, (1 - v.y) / 2 * M.H]; },
    voiler(sombre, dt) { const c = mv.uniforms.c.value, b = sombre ? [.03, .03, .07, .60] : [1, .96, .90, .52], k = Math.min(1, dt * 4); c.set(...['x', 'y', 'z', 'w'].map((q, i) => lerp(c[q], b[i], k))); },
    dessiner() { M.moteur.clearDepth(); M.moteur.render(scene, cam); },
    retirer() { for (const l of Object.values(L)) { l.mesh.geometry.dispose(); l.mesh.material.dispose(); l.mesh.dispose?.(); } for (const g of [gd, gb, ga, gv]) g.dispose(); for (const m of [md, mb, mv, arcs.material]) m.dispose(); },
  };
  return S;
}

/* ---------- Les six tableaux ---------- */
const VIFS = ['#ff6a3d', '#2fa7a0', '#3d6fe0', '#e84a7f', '#8a5bd6', '#f08a24', '#3f9b57'].map(rgb), OMBRE = rgb('#1a0d06'), h = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const ROLES = { mere: rgb('#d9381e'), femme: rgb('#ff6a3d'), homme: rgb('#3aa39b'), eteint: rgb('#56607d'), allume: rgb('#ffc24a'), or: rgb('#f2b134'), fumee: rgb('#5d5761'), bleu: rgb('#4c9be8'), vert: [rgb('#4f8f3a'), rgb('#6aa845'), rgb('#3f7d3a')], murs: ['#f6ecd9', '#e8b98a', '#d2714f', '#9fb8c9', '#f2d48f', '#c96f7c'].map(rgb) };
// Une tonne de CO₂ à l'air libre, à 15 °C : 1,87 kg par mètre cube, donc 535 m³
export const metres = (t) => Math.cbrt(6 * t * 1000 / 1.87 / Math.PI);
export const SOLS = { enfants: '#f7c95c', ecole: '#2f6b5e', ville: '#a9c96a', internet: '#16264d', co2: '#e8d9ba', revenus: '#6d2745' };
export const TABLEAUX = {
  // Une mère et ses enfants ; le dernier n'est rempli qu'en partie
  enfants(S, n) { const { L } = S, k = Math.ceil(n - .005), ec = Math.min(.42, Math.PI * 1.02 / Math.max(1, k)); L.mere.poser(0, 0, 0, -.22, 0, 1, 1, 1, 0, ROLES.mere); L.ombres.poser(0, -.05, .004, -.24, 0, .95, 1, .8, 0, OMBRE, .30); for (let i = 0; i < 14; i++) { if (i >= k) { L.acteurs.cacher(i); break; } const a = (i - (k - 1) / 2) * ec, x = Math.sin(a) * .86, z = -.22 + Math.cos(a) * .80; L.acteurs.poser(i, x, 0, z, -a, .53, .53, .53, 0, VIFS[i % 7], borne(n - i, 0, 1)); L.ombres.poser(1 + i, x - .03, .004, z - .01, 0, .46, 1, .4, 0, OMBRE, .28); } L.ombres.cacher(1 + k); return { haut: 1, demi: [k > 3 ? 1.02 : .82, .9], noms: [] }; },
  // Deux piles : un livre par année d'école
  ecole(S, f, m) { const { L } = S, e = .078; let r = 0; const noms = []; [[f, -.44, ROLES.femme, ['Femmes', 'Women']], [m, .44, ROLES.homme, ['Hommes', 'Men']]].forEach(([n, x, c, nom], q) => { for (let i = 0; i < 20; i++, r++) { const p = borne(n - i, 0, 1); if (p < .02) { L.livres.but.fill(0, r * 12 + 4, r * 12 + 7); L.livres.sale = true; continue; } L.livres.poser(r, x + (h(i, q) - .5) * .05, i * e, (h(i, q + 5) - .5) * .05, (h(i, q + 2) - .5) * .34, .60, e * p * .97, .44, 0, VIFS[(i * 3 + q * 2) % 7]); } L.acteurs.poser(q, x, n * e, 0, 0, .56, .56, .56, 0, c); L.ombres.poser(q, x - .05, .004, 0, 0, 1.0, 1, .8, 0, OMBRE, .42); noms.push([nom, x, n * e + .66, 0]); }); L.acteurs.cacher(2); L.ombres.cacher(2); return { haut: Math.max(f, m) * e + .82, demi: [.92, .5], noms }; },
  // Cent personnes : un immeuble pour celles qui vivent en ville, un arbre pour les autres
  ville(S, p) { const { L, f } = S, e = f.ecart; f.pts.forEach(([x, z], i) => { const u = borne(p - i, 0, 1), z1 = z - e * .24, z2 = z + e * .24, g = 1.0 + 1.35 * h(i, 3) * (1 - i / 160) + .5 * (1 - i / 100); L.immeubles.poser(i, x, 0, z1, 0, e * .56 * (u > 0 ? 1 : 0), e * g * u, e * .42 * (u > 0 ? 1 : 0), 0, ROLES.murs[Math.floor(h(i, 7) * 6)]); L.arbres.poser(i, x, 0, z1, h(i, 4) * 6, e * .85 * (1 - u), e * (.85 + .4 * h(i, 5)) * (1 - u), e * .85 * (1 - u), 0, ROLES.vert[i % 3]); L.gens.poser(i, x + (h(i, 8) - .5) * e * .2, 0, z2, 0, e * .74, e * .74, e * .74, 0, VIFS[Math.floor(h(i, 6) * 7)]); L.sol.poser(i, x, .002, z2, 0, e * .55, 1, e * .5, 0, OMBRE, .30); L.sol.poser(100 + i, x - e * .06, .001, z1 + e * .05, 0, e * 1.05, 1, e * .95, 0, OMBRE, .26); }); return { haut: e * 2.2, demi: f.demi, noms: [], pays: true }; },
  // Cent personnes : celles qui ont internet s'allument et se relient
  internet(S, p) { const { L, f } = S, e = f.ecart; f.ordre.forEach((j, i) => { const [x, z] = f.pts[j], u = borne(p - i, 0, 1); L.gens.poser(j, x, 0, z, 0, e * .9, e * .9, e * .9, u, ROLES.eteint.map((c, k) => lerp(c, ROLES.allume[k], u))); L.sol.poser(j, x, .002, z, 0, e * (u > .5 ? 1.7 : .62), 1, e * (u > .5 ? 1.7 : .56), 0, u > .5 ? ROLES.allume : OMBRE, u > .5 ? .42 : .34); L.sol.but.fill(0, (100 + j) * 12 + 4, (100 + j) * 12 + 7); }); S.reseau = p; return { haut: e * 1.6, demi: f.demi, noms: [], pays: true }; },
  // Le CO₂ d'une personne en un an, en boule de gaz, à la même échelle qu'elle
  co2(S, t, conso) { const { L } = S, a = Math.max(metres(t), .4), b = conso > 0 ? metres(conso) : 0, vide = Math.max(a, b) * .06, tot = Math.max(a + b + (b ? vide : 0), 5), s = Math.min(2.15 / tot, 1.36 / Math.max(a, b)), xa = b ? (-tot / 2 + a / 2) * s : 0, xb = (tot / 2 - b / 2) * s, zp = Math.max(a, b) * .5 * s + .12, xp = b ? 0 : .34; L.boules.poser(0, xa, 0, 0, 0, a * s, a * s, a * s, 0, ROLES.fumee, 1); if (b) L.boules.poser(1, xb, 0, 0, .8, b * s, b * s, b * s, 0, ROLES.bleu, .62); else L.boules.cacher(1); L.ombres.poser(0, xa, .004, 0, 0, a * s * 1.15, 1, a * s * 1.05, 0, OMBRE, .42); if (b) L.ombres.poser(1, xb, .004, 0, 0, b * s * 1.15, 1, b * s * 1.05, 0, OMBRE, .28); L.ombres.poser(2, xp, .005, zp, 0, 1.3 * s, 1, 1.2 * s, 0, OMBRE, .40); if (!b) L.ombres.but.fill(0, 16, 19); L.ombres.cacher(3); const p = 1.7 * s / .975; L.acteurs.poser(0, xp, 0, zp, 0, p, p, p, 0, ROLES.femme); L.acteurs.cacher(1); return { haut: Math.max(a, b) * s, demi: [1.08, .62], noms: [[['1 habitant', '1 person'], xp, p + .04, zp], ...(b ? [[['émis ici', 'emitted here'], xa, a * s + .03, 0], [['avec les achats', 'with purchases'], xb, b * s + .03, 0]] : [])] }; },
  // Dix personnes, une par dixième de la population, et cent pièces à partager
  revenus(S, d) { const { L } = S, e = .034; let r = 0; d.forEach((n, i) => { const x = (i - 4.5) * .212, z = .10 * Math.cos((i - 4.5) / 4.5 * 1.3) - .05; for (let k = 0; k < Math.ceil(n - .02); k++, r++) L.pieces.poser(r, x + (h(k, i) - .5) * .012, k * e, z + (h(k, i + 20) - .5) * .012, h(k, i + 9) * 6, .182, e * borne(n - k, 0, 1) * .94, .182, 0, ROLES.or); L.acteurs.poser(i, x, n * e, z, 0, .29, .29, .29, 0, VIFS[(i * 2) % 7]); L.ombres.poser(i, x - .02, .004, z, 0, .3, 1, .28, 0, OMBRE, .45); }); L.pieces.cacher(r); L.acteurs.cacher(10); L.ombres.cacher(10); return { haut: Math.max(d[9] * e + .3, .6), demi: [1.12, .35], noms: [[['les plus modestes', 'the poorest'], -4.5 * .212 + .14, -.02, .46], [['les plus riches', 'the richest'], 4.5 * .212 - .12, -.02, .30]] }; },
};

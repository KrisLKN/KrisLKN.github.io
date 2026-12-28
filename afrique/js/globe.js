// Le globe : la Terre en porcelaine, l'Afrique en couleur et en relief.
import * as T from '../vendor/three.js';
export { T };
export const RAYON = 6371, BASE = .010, rad = Math.PI / 180;
export const borne = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, doux = (t) => t * t * (3 - 2 * t);
export const vers = (lat, lon, r = 1) => new T.Vector3(Math.cos(lat * rad) * Math.sin(lon * rad) * r, Math.sin(lat * rad) * r, Math.cos(lat * rad) * Math.cos(lon * rad) * r);
export const depuis = (v) => { const n = v.clone().normalize(); return [Math.asin(borne(n.y, -1, 1)) / rad, Math.atan2(n.x, n.z) / rad]; };
T.ColorManagement.enabled = false;
export const toile = document.querySelector('#globe'), moteur = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' }); moteur.outputColorSpace = T.LinearSRGBColorSpace; moteur.setClearColor('#ffffff', 1);
export const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .01, 40), afrique = new T.Group(); scene.add(afrique);
export let W = 1, H = 1; const surTaille = []; export const auChangement = (f) => surTaille.push(f);
export function taille() { W = innerWidth; H = innerHeight; moteur.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); moteur.setSize(W, H, false); camera.aspect = W / H; camera.fov = borne(30 / Math.min(1, W / H) ** .55, 30, 46); camera.updateProjectionMatrix(); for (const f of surTaille) f(); } addEventListener('resize', taille);

/* ---------- Images ---------- */
const image = (n) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('image ' + n)); i.src = './donnees/' + n; });
export function texture(i, { net = false, mip = true, tourne = false } = {}) { const t = new T.Texture(i); t.colorSpace = T.NoColorSpace; t.flipY = false; t.magFilter = net ? T.NearestFilter : T.LinearFilter; t.minFilter = net ? T.NearestFilter : mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !net && mip; t.wrapS = tourne ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = net ? 1 : Math.min(8, moteur.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; }
const vide = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); vide.needsUpdate = true;
export const couleurs = new Float32Array(64 * 4), tCouleurs = new T.DataTexture(new Uint8Array(64 * 4), 64, 1, T.RGBAFormat); tCouleurs.minFilter = tCouleurs.magFilter = T.NearestFilter; tCouleurs.needsUpdate = true;
export const U = { tMonde: { value: vide }, tA: { value: vide }, tB: { value: vide }, uPasse: { value: 0 }, uEntre: { value: 0 }, uInv: { value: new T.Matrix4() }, uOeil: { value: new T.Vector3() }, uL: { value: new T.Vector3(-.5, .62, .6).normalize() }, tRelief: { value: vide }, tPentes: { value: vide }, tTraits: { value: vide }, tPays: { value: vide }, tSol: { value: vide }, tTaches: { value: vide }, tCoul: { value: tCouleurs }, uBosse: { value: .02 }, uVert: { value: 0 }, uNature: { value: 0 }, uLacs: { value: 0 }, uTerrain: { value: 1 }, uFront: { value: 0 }, uChoisi: { value: 0 }, uTaches: { value: 0 }, uFond: { value: new T.Color('#ffffff') }, uT: { value: 0 }, uPx: { value: .001 }, uLeve: { value: 1 } };
const BORNES = 'const vec4 Q = vec4(-30., -42., 64., 42.); const float PI = 3.14159265; vec2 geo(vec3 n){ return vec2(atan(n.x, n.z), asin(clamp(n.y, -1., 1.))) * 180. / PI; } vec2 cadre(vec2 g){ return vec2((g.x - Q.x) / (Q.z - Q.x), (Q.w - g.y) / (Q.w - Q.y)); }';

/* ---------- La Terre ---------- */
const mer = new T.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: /* glsl */ `precision highp float; varying vec3 p; uniform sampler2D tMonde, tA, tB, tPentes; uniform float uPasse, uEntre, uPx, uLeve; uniform mat4 uInv; uniform vec3 uOeil, uL; ${BORNES}
  void main(){ vec3 n = normalize(p); vec2 g = geo(n), u = vec2(g.x / 360. + .5, .5 - g.y / 180.); vec2 dx = dFdx(u), dy = dFdy(u); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
    vec3 m = textureGrad(tMonde, u, dx, dy).rgb; float d0 = (m.r - .502) * 2.4, dp = mix(textureGrad(tA, u, dx, dy).r, textureGrad(tB, u, dx, dy).r, uEntre), d1 = (dp - .502) * 8.; float d = mix(d0, d1, uPasse), px = uPx * 57.3;
    float t = smoothstep(-px, px, d), ombre = smoothstep(-.55, 0., d) * (1. - t);
    vec3 v = normalize(uOeil - n); float f = max(0., dot(n, v)), j = max(0., dot(n, uL));
    vec3 eau = mix(vec3(.800, .850, .888), vec3(.886, .918, .940), j) - ombre * .045; vec3 sol = vec3(.985, .985, .978) * (.90 + .10 * j) + (m.b - .5) * .55 * (1. - uPasse); float fr = smoothstep(.72 - px * .6, .98, m.g) * (1. - uPasse); sol = mix(sol, vec3(.80, .835, .86), fr * .85 * smoothstep(.0, .06, d));
    vec3 c = mix(eau, sol, t);
    vec3 q = (uInv * vec4(n, 0.)).xyz; vec2 a = cadre(geo(q)); vec3 dec = (uInv * vec4(normalize(n + uL * .020 * uLeve - n * dot(uL, n) * .020 * uLeve), 0.)).xyz; vec2 a2 = cadre(geo(dec)); if (a2.x > 0. && a2.x < 1. && a2.y > 0. && a2.y < 1.) { float s = (texture2D(tPentes, a2).b - .5) * 8.; c *= 1. - .34 * smoothstep(-1.5, .9, s) * uLeve; }
    c = mix(c, vec3(1.), pow(1. - f, 3.2) * .55); gl_FragColor = vec4(c, 1.); }` });
export const terre = new T.Mesh(new T.SphereGeometry(1, 160, 100), mer); terre.renderOrder = 0; scene.add(terre);

/* ---------- L'Afrique ---------- */
const HAUTEUR = 'uniform sampler2D tRelief; uniform float uBosse, uLeve; float haut(vec2 u){ float r = texture2D(tRelief, u).r; return (' + BASE.toFixed(4) + ' + r * r * uBosse) * uLeve; }';
const dessus = new T.ShaderMaterial({ uniforms: U, vertexShader: `${BORNES} ${HAUTEUR} attribute vec2 u; varying vec2 vU; varying vec3 vP, vN; void main(){ vU = u; vN = position; vec3 q = position * (1. + haut(u)); vec4 w = modelMatrix * vec4(q, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: /* glsl */ `precision highp float; varying vec2 vU; varying vec3 vP, vN; uniform sampler2D tPentes, tTraits, tPays, tSol, tTaches, tCoul; uniform float uVert, uNature, uLacs, uTerrain, uFront, uChoisi, uTaches, uPx, uT, uBosse; uniform vec3 uL, uOeil; uniform mat4 modelMatrix;
  void main(){ vec3 tr = texture2D(tTraits, vU).rgb; float px = uPx * 57.3, cote = (tr.r - .502) * .6; if (cote < -px * .4) discard;
    vec2 pe = texture2D(tPentes, vU).rg * 2. - 1.004; pe = sign(pe) * pe * pe * .4; vec3 n = normalize(vN), e = normalize(cross(vec3(0., 1., 0.), n)), no = cross(n, e); float ex = 9. + 700. * uBosse; vec3 nr = normalize((modelMatrix * vec4(n - e * pe.x * ex - no * pe.y * ex, 0.)).xyz); float j = dot(nr, uL), plat = dot(normalize((modelMatrix * vec4(n, 0.)).xyz), uL);
    vec4 s = texture2D(tSol, vU); float veg = mix(s.r, s.g, uVert);
    vec3 sable = vec3(.945, .760, .430), herbe = vec3(.800, .690, .300), bois = vec3(.330, .545, .300), foret = vec3(.115, .400, .270);
    vec3 c = veg < .33 ? mix(sable, herbe, veg / .33) : veg < .66 ? mix(herbe, bois, (veg - .33) / .33) : mix(bois, foret, (veg - .66) / .34); c = mix(vec3(.945, .765, .440), c, uNature);
    int k = int(texture2D(tPays, vU).r * 255. + .5); vec4 cp = texture2D(tCoul, vec2((float(k) + .5) / 64., .5)); c = mix(c, cp.rgb, cp.a);
    vec4 ta = texture2D(tTaches, vU); c = mix(c, ta.rgb / max(ta.a, .004), ta.a * uTaches);
    c *= .80 + .32 * smoothstep(-.1, 1., plat) + (j - plat) * .95; 
    float eau = max(tr.g, s.b * uLacs); c = mix(c, vec3(.090, .430, .640), smoothstep(.22, .62, eau) * mix(.62, 1., smoothstep(.02, .002, px)));
    float bord = smoothstep(1. - min(.5, .125 * (1.2 + px * 14.)), 1., tr.b); c = mix(c, vec3(1., .985, .95), bord * uFront * .92);
    if (uChoisi > .5) { float moi = abs(float(k) - uChoisi) < .5 ? 1. : 0.; c = mix(mix(c, vec3(dot(c, vec3(.3, .55, .15))) * .55 + .47, .80), c, moi); }
    c = mix(c, vec3(1., .97, .90), (1. - smoothstep(px * .6, px * 2.4, cote)) * .55);
    gl_FragColor = vec4(c, 1.); }` });
const flanc = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: `${BORNES} ${HAUTEUR} attribute float h; attribute vec3 dehors; varying float vH; varying vec3 vN; void main(){ vec2 u = cadre(geo(position)); vH = h; vN = normalize((modelMatrix * vec4(dehors, 0.)).xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1. + haut(u) * h), 1.); }`, fragmentShader: 'precision highp float; varying float vH; varying vec3 vN; uniform vec3 uL; void main(){ float j = .72 + .38 * dot(normalize(vN), uL); vec3 c = mix(vec3(.44, .17, .10), vec3(.71, .34, .17), smoothstep(.1, 1., vH)); gl_FragColor = vec4(c * j, 1.); }' });
let dernier = 0; export let GLOBE = null, lirePays = () => 0, lireRelief = () => 0; const passes = new Map();
export async function charger(avance = () => {}) {
  let n = 0; const suivi = (p) => p.then((x) => { avance(++n / 8); return x; }), [g, mo, re, pe, tr, pa, so] = await Promise.all([suivi(fetch('./donnees/globe.json').then((r) => r.json())), ...['monde.webp', 'afrique-relief.webp', 'afrique-pentes.webp', 'afrique-traits.webp', 'afrique-pays.png', 'afrique-sol.webp'].map((x) => suivi(image(x).catch((e) => { if (x.includes('sol')) return null; throw e; })))]); GLOBE = g;
  U.tMonde.value = texture(mo, { tourne: true }); U.tRelief.value = texture(re, { mip: false }); U.tPentes.value = texture(pe); U.tTraits.value = texture(tr); U.tPays.value = texture(pa, { net: true }); if (so) U.tSol.value = texture(so);
  const lecteur = (im) => { const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data, [o, s, e, no] = g.bornes; return (lat, lon) => { const i = Math.floor((lon - o) / (e - o) * im.width), j = Math.floor((no - lat) / (no - s) * im.height); return i < 0 || j < 0 || i >= im.width || j >= im.height ? 0 : d[(j * im.width + i) * 4]; }; };
  lirePays = lecteur(pa); const lr = lecteur(re); lireRelief = (la, lo) => { const r = lr(la, lo) / 255; return r * r; };
  // Le dessus : une grille au quart de degré, seulement là où il y a de la terre
  const pas = .25, [o, s, e, no] = g.bornes, nx = (e - o) / pas + 1, ny = (no - s) / pas + 1, num = new Int32Array(nx * ny).fill(-1), P = [], Uv = [], I = [], terre2 = (i, j) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (lirePays(no - (j + a * .9) * pas, o + (i + b * .9) * pas)) return true; return false; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (terre2(i, j)) { num[j * nx + i] = P.length / 3; const v = vers(no - j * pas, o + i * pas); P.push(v.x, v.y, v.z); Uv.push(i / (nx - 1), j / (ny - 1)); }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = num[j * nx + i], b = num[j * nx + i + 1], c = num[(j + 1) * nx + i], d = num[(j + 1) * nx + i + 1]; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) I.push(a, c, b, b, c, d); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('u', new T.Float32BufferAttribute(Uv, 2)); G.setIndex(I); const m = new T.Mesh(G, dessus); m.frustumCulled = false; m.renderOrder = 2; afrique.add(m);
  // Le flanc : le contour du continent, de la mer jusqu'en haut
  const fp = [], fh = [], fd = []; for (const l of g.cote) for (let i = 0; i < l.length; i += 2) { const a = vers(l[i + 1], l[i]), k = (i + 2) % l.length, b = vers(l[k + 1], l[k]), dir = b.clone().sub(a), out = new T.Vector3().crossVectors(dir, a).normalize(); for (const [v, h] of [[a, 0], [b, 0], [a, 1], [b, 0], [b, 1], [a, 1]]) { fp.push(v.x, v.y, v.z); fh.push(h); fd.push(out.x, out.y, out.z); } }
  const Gf = new T.BufferGeometry(); Gf.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); Gf.setAttribute('h', new T.Float32BufferAttribute(fh, 1)); Gf.setAttribute('dehors', new T.Float32BufferAttribute(fd, 3)); const mf = new T.Mesh(Gf, flanc); mf.frustumCulled = false; mf.renderOrder = 1; afrique.add(mf); avance(1);
}
// La place de l'Afrique il y a « ma » millions d'années, et les autres terres
export function reculer(ma) {
  dernier = ma;
  const P = [0, ...GLOBE.passes], i = Math.max(0, P.findIndex((x, q) => q === P.length - 1 || P[q + 1] >= ma)), a = P[i], b = P[Math.min(P.length - 1, i + 1)], u = b > a ? borne((ma - a) / (b - a), 0, 1) : 0, lire = (x) => { if (!x) return null; if (!passes.has(x)) { passes.set(x, vide); image(`passe_${x}.webp`).then((im) => { passes.set(x, texture(im, { tourne: true })); reculer(dernier); }); } return passes.get(x); };
  if (ma > 0) { const A = lire(a) || lire(b), B = lire(b); U.tA.value = A; U.tB.value = B; U.uEntre.value = a ? u : 1; U.uPasse.value = a ? 1 : u; } else U.uPasse.value = 0;
  const t = borne(ma / 5, 0, GLOBE.temps.length - 1), k = Math.min(GLOBE.temps.length - 2, Math.floor(t)), R = GLOBE.rot[k].map((x, q) => lerp(x, GLOBE.rot[k + 1][q], t - k));
  // Les rotations sont écrites avec x vers 0°, y vers 90° est, z vers le nord ; ici x va vers 90° est, y vers le nord, z vers 0°
  const e = new T.Vector3(R[4], R[7], R[1]), n = new T.Vector3(R[5], R[8], R[2]); e.normalize(); n.addScaledVector(e, -n.dot(e)).normalize(); const z = new T.Vector3().crossVectors(e, n); const M4 = new T.Matrix4().makeBasis(e, n, z); afrique.quaternion.setFromRotationMatrix(M4); afrique.updateMatrixWorld(true); U.uInv.value.copy(M4).transpose();
}
export const placer = (lat, lon, r = 1) => vers(lat, lon, r).applyQuaternion(afrique.quaternion);

/* ---------- L'œil ---------- */
export const cadre = { x: 0, y: 0 };
export function regarder(o) {
  const P = o.fixe ? vers(o.lat, o.lon) : placer(o.lat, o.lon), nord = new T.Vector3(0, 1, 0).applyQuaternion(o.fixe ? new T.Group().quaternion : afrique.quaternion), est = new T.Vector3().crossVectors(nord, P).normalize(), no = new T.Vector3().crossVectors(P, est), a = (o.azimut || 0) * rad, i = (o.inclinaison || 0) * rad, cap = no.multiplyScalar(Math.cos(a)).addScaledVector(est, Math.sin(a)), D = o.alt / RAYON, dir = P.clone().multiplyScalar(Math.cos(i)).addScaledVector(cap, -Math.sin(i));
  camera.position.copy(P).addScaledVector(dir, D); camera.up.copy(cap); camera.lookAt(P); camera.near = Math.max(.004, D * .15); camera.far = D + 3; camera.setViewOffset(W, H, -W * cadre.x, H * cadre.y, W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  U.uOeil.value.copy(camera.position); U.uPx.value = 2 * D * Math.tan(camera.fov * rad / 2) / H; U.uBosse.value = lerp(.010, .034, borne((o.alt - 1500) / 9000, 0, 1)); const g = camera.matrixWorld.elements; U.uL.value.set(g[0] * -.52 + g[4] * .60 + g[8] * .62, g[1] * -.52 + g[5] * .60 + g[9] * .62, g[2] * -.52 + g[6] * .60 + g[10] * .62).normalize();
}
const _v = new T.Vector3();
// Un point du globe à l'écran : x, y, et s'il est du bon côté
export function ecran(v) { _v.copy(v); const devant = camera.position.clone().sub(v).dot(v.clone().normalize()) > .02; _v.project(camera); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H, devant]; }
export function sous(x, y) { const d = new T.Vector3(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(camera).sub(camera.position).normalize(), o = camera.position, r = 1 + BASE, b = o.dot(d), c = o.dot(o) - r * r, q = b * b - c; if (q < 0) return null; const p = o.clone().addScaledVector(d, -b - Math.sqrt(q)), g = depuis(p), a = depuis(p.clone().applyQuaternion(afrique.quaternion.clone().invert())); return { monde: g, lat: a[0], lon: a[1], pays: lirePays(a[0], a[1]) }; }
export function peindre() { const d = tCouleurs.image.data; for (let i = 0; i < d.length; i++) d[i] = Math.round(borne(couleurs[i], 0, 1) * 255); tCouleurs.needsUpdate = true; }
export const dessiner = () => moteur.render(scene, camera);

// La scène 3D : la Terre, son fond, la caméra, les images, les tracés et les objets.
// Rien ici ne sait quelle heure il est dans le film : on lui donne un état, il dessine.
import * as T from '../vendor/three.js?v=3';
import { COMMUN, MATIERES, SOMMET, SOMMET_BLOC, fragment, fragmentBloc, DECOR } from './matieres.js';
import { objet3d } from './objets.js';
import { RAYON, $, borne, lerp, doux, etat, lireJson, octets, adresseDonnee } from './outils.js';

T.ColorManagement.enabled = false;
export { T, DECOR };
export const toile = $('#terre'), moteur = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
// Un téléphone peut retirer la 3D à une page mise de côté : au retour, on relit les images
export const pertes = []; toile.addEventListener('webglcontextrestored', () => { cache.clear(); pertes.forEach((f) => f()); });
moteur.outputColorSpace = T.LinearSRGBColorSpace; moteur.autoClear = false;
export const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .005, 400);
const vide = (v) => { const x = new T.DataTexture(new Uint8Array([v]), 1, 1, T.RedFormat); x.needsUpdate = true; return x; };
const VIDE = { mer: vide(60), plat: vide(128), zero: vide(0) };
export const U = {
  altA: { value: VIDE.mer }, altB: { value: VIDE.mer }, penA: { value: VIDE.plat }, penB: { value: VIDE.plat }, coteA: { value: VIDE.mer }, coteB: { value: VIDE.mer }, gros1: { value: VIDE.mer }, gros2: { value: VIDE.mer },
  etA: { value: VIDE.zero }, etB: { value: VIDE.zero }, palA: { value: VIDE.zero }, palB: { value: VIDE.zero }, uChoix: { value: new T.Vector3() }, villes: { value: VIDE.zero }, uG1: { value: new T.Vector4(0, 0, 1, 1) }, uG2: { value: new T.Vector4(0, 0, 1, 1) }, mG1: { value: 0 }, mG2: { value: 0 },
  uMotif: { value: 1 }, mRel: { value: 0 }, uFlou: { value: 0 }, uLoin: { value: 1 }, mEt: { value: 0 }, uMer: { value: 0 }, uT: { value: 0 }, uEtats: { value: 0 }, uGlace: { value: 0 }, uPhase: { value: 0 }, uAlt: { value: 12000 }, uDpr: { value: 1 }, uBosse: { value: .02 },
  uSoleil: { value: new T.Vector3(1, 1, 1) }, uOeil: { value: new T.Vector3(3, 0, 0) }, uFoyers: { value: Array.from({ length: 9 }, () => new T.Vector4()) },
};
const boule = new T.SphereGeometry(1, 360, 180), habits = {};
function habit(nom) {
  return habits[nom] ??= new T.ShaderMaterial({ vertexShader: SOMMET, fragmentShader: fragment(nom), uniforms: { ...U, uMasque: { value: 1 }, uSens: { value: 1 }, uLisere: { value: new T.Vector3(...DECOR[nom].liserer) } } });
}
// La même matière, pour le dessus d'un bloc découpé dans la Terre
const loinBloc = { value: 1 }, habitsBloc = {}; export const habitBloc = (nom, plus) => (habitsBloc[nom] ??= new T.ShaderMaterial({ transparent: true, vertexShader: SOMMET_BLOC, fragmentShader: fragmentBloc(nom), uniforms: { ...U, uMasque: { value: 1 }, uSens: { value: 1 }, uLisere: { value: new T.Vector3(...DECOR[nom].liserer) }, ...(nom === 'nuit' ? { uLoin: loinBloc } : {}), ...plus } }));
const terre = new T.Mesh(boule, habit('magma')), dessus = new T.Mesh(boule, habit('magma')); terre.renderOrder = 1; dessus.renderOrder = 2; dessus.visible = false; dessus.scale.setScalar(1.0004); scene.add(terre, dessus);

// Fond, étoiles, halo et ornements : un seul triangle plein écran, calculé avant la Terre
export const NOMS = Object.keys(MATIERES);
const fond = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new T.ShaderMaterial({
  depthWrite: false, depthFunc: T.LessEqualDepth, uniforms: { inv: { value: new T.Matrix4() }, oeil: U.uOeil, a0: { value: new T.Color() }, a1: { value: new T.Color() }, b0: { value: new T.Color() }, b1: { value: new T.Color() }, ha: { value: new T.Vector4() }, hb: { value: new T.Vector4() }, m: { value: 0 }, quoi: { value: new T.Vector2() }, uT: U.uT, taille: { value: new T.Vector2(1, 1) }, espace: { value: 0 } },
  vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, .99999, 1.); }',
  fragmentShader: /* glsl */ `precision highp float; varying vec2 v; uniform mat4 inv; uniform vec3 oeil, a0, a1, b0, b1; uniform vec4 ha, hb; uniform float m, uT, espace; uniform vec2 quoi, taille;
  float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float b2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float h1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  vec3 decor(vec3 bas, vec3 haut, float q, vec2 px, vec2 c, float bord, vec3 rd){
    float g = b2(px * .012) * .6 + b2(px * .05) * .4, d = length(v * vec2(.8, .9)); vec3 f = mix(bas, haut, smoothstep(1.35, .1, d));
    if (q < .5 || q > 11.5) { f = mix(bas, haut, smoothstep(1.1, .0, length(c))); vec3 k = floor(rd * 190.); float e = h1(k), w = length(fract(rd * 190.) - .5); f += vec3(1., .95, .88) * smoothstep(.34, .0, w) * step(.9965, e) * (.35 + .65 * fract(e * 971.)); }
    else if (q < 1.5) f *= .86 + .28 * g + .05 * sin(v.y * 90. + g * 8.);
    else if (q < 2.5) f = mix(f, vec3(1., 1., .93), .35 * smoothstep(.2, .9, b2(v * 1.7 + uT * .02)));
    else if (q < 3.5) f *= .72 + .5 * g + .10 * sin(uT * 7.) * sin(uT * 3.1);
    else if (q < 5.5) f *= .93 + .13 * g;
    else if (q < 6.5) { vec2 r = px / 9., i = floor(r); float j = max(abs(fract(r.x) - .5), abs(fract(r.y) - .5)); f *= .955 + .07 * h2(i); f = mix(f, f * .90, smoothstep(.40, .47, j)); }
    else if (q < 7.5) { f *= .92 + .13 * g; vec2 r = px / 46.; r = vec2(r.x + r.y, r.x - r.y); f = mix(f, vec3(.80, .58, .20), smoothstep(.10, .07, length(fract(r) - .5)) * .55); }
    else if (q < 8.5) { f *= .95 + .08 * g; }
    else if (q < 9.5) { float a = atan(c.y, c.x) / 6.2831853 * 28.; f = mix(f, f * vec3(1.05, .86, .62), step(.5, fract(a + uT * .012)) * .75); f *= .95 + .1 * h2(floor(px / 1.5)); }
    else if (q < 10.5) { float n = floor(uT * 16.); f += (h2(floor(px) + n * 7.) - .5) * .09; f += step(.9985, h2(vec2(floor(px.x / 1.4), n))) * .22; f *= smoothstep(1.75, .55, d); }
    else { vec2 r = mat2(.707, -.707, .707, .707) * px / 13.; float t = smoothstep(-.9, 1.1, v.y); f = mix(f, vec3(.98, .62, .68), smoothstep(.02, -.02, length(fract(r) - .5) - .46 * sqrt(t)) * .55); }
    return f; }
  void main(){
    vec4 w = inv * vec4(v, 1., 1.); vec3 rd = normalize(w.xyz / w.w - oeil); float t = -dot(oeil, rd), b = length(oeil + rd * t); vec4 o = inverse(inv) * vec4(0., 0., 0., 1.); vec2 c = (v - o.xy / o.w) * vec2(taille.x / taille.y, 1.); vec2 px = gl_FragCoord.xy / taille.y * 850.;
    float h = t > 0. ? smoothstep(1.13, .995, b) : 0.; h = h * h * h;
    vec3 A = decor(a0, a1, quoi.x, px, c, b, rd); A = mix(A, ha.rgb, h * ha.a); if (m > 0.) { vec3 B = decor(b0, b1, quoi.y, px, c, b, rd); B = mix(B, hb.rgb, h * hb.a); A = mix(A, B, m); }
    if (espace > 0.) { vec2 r = mat2(.707, -.707, .707, .707) * px / 11.; float p = length(fract(r) - .5); vec3 e = mix(vec3(.075, .06, .20), vec3(.20, .13, .42), smoothstep(.03, -.03, p - .40 * smoothstep(1.5, .0, length(v - vec2(.2, .3))))); vec3 k = floor(rd * 150.); e = mix(e, vec3(1., .95, .75), smoothstep(.30, .16, length(fract(rd * 150.) - .5)) * step(.994, h1(k))); A = mix(A, e, espace); } gl_FragColor = vec4(A, 1.); }` }));
fond.frustumCulled = false; fond.renderOrder = 2.5; scene.add(fond);

export const vecteur = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return new T.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)); };
export const reperesLocaux = (P) => { const est = new T.Vector3(P.z, 0, -P.x); if (est.lengthSq() < 1e-8) est.set(1, 0, 0); est.normalize(); return { est, nord: new T.Vector3().crossVectors(P, est) }; };

/* ---------- Caméra ---------- */
export function glisser(a, b, u) { const A = vecteur(a.lat, a.lon), B = vecteur(b.lat, b.lon), an = A.angleTo(B); if (an < 1e-5) return A; const s = Math.sin(an); return A.multiplyScalar(Math.sin((1 - u) * an) / s).add(B.multiplyScalar(Math.sin(u * an) / s)).normalize(); }
export function entre(a, b, u, bond = 0) {
  const P = glisser(a, b, u); let z = b.azimut - a.azimut; z -= 360 * Math.round(z / 360);
  return { P, altitude: Math.exp(lerp(Math.log(a.altitude), Math.log(b.altitude), u)) * (1 + bond * Math.sin(Math.PI * u) ** 1.5), inclinaison: lerp(a.inclinaison, b.inclinaison, u), azimut: a.azimut + z * u };
}
export const bondEntre = (a, b, force) => { const an = vecteur(a.lat, a.lon).angleTo(vecteur(b.lat, b.lon)), m = Math.min(a.altitude, b.altitude); return an < .02 ? 0 : force * borne(an * RAYON * .55 / m, 0, 5); };
export function poser(o) {
  const inc = o.inclinaison * Math.PI / 180, az = o.azimut * Math.PI / 180, { est, nord } = reperesLocaux(o.P);
  const cap = nord.clone().multiplyScalar(Math.cos(az)).addScaledVector(est, Math.sin(az)), dir = o.P.clone().multiplyScalar(Math.cos(inc)).addScaledVector(cap, -Math.sin(inc));
  const h = 1 + o.altitude / RAYON, c = Math.cos(inc), d = -c + Math.sqrt(c * c + h * h - 1);
  camera.position.copy(o.P).addScaledVector(dir, d); camera.up.copy(o.P).multiplyScalar(Math.sin(inc)).addScaledVector(cap, Math.cos(inc)); camera.lookAt(o.P);
  U.uAlt.value = o.altitude; U.uBosse.value = lerp(.0035, .022, doux(700, 10000, o.altitude));
  const dr = new T.Vector3().crossVectors(camera.up, dir).normalize(), up = new T.Vector3().crossVectors(dir, dr);
  U.uSoleil.value.copy(dr).multiplyScalar(-.60).addScaledVector(up, .55).addScaledVector(dir, .58).normalize();
}
/* ---------- Images ---------- */
export const cache = new Map(); let pas = 0;
const source = (nom) => adresseDonnee((nom.startsWith('e_') ? 'etats/' : '') + nom);
export function image(nom, dure = false) {
  let e = cache.get(nom);
  if (!e) {
    e = { tex: null, vu: 0 }; cache.set(nom, e);
    e.p = (async () => {
      const im = new Image(); im.src = source(nom); await im.decode(); let s = im; const max = moteur.capabilities.maxTextureSize;
      if (Math.max(im.width, im.height) > max) { s = document.createElement('canvas'); const k = max / Math.max(im.width, im.height); s.width = im.width * k; s.height = im.height * k; s.getContext('2d').drawImage(im, 0, 0, s.width, s.height); }
      const t = new T.Texture(s); t.format = T.RedFormat; t.colorSpace = T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping;
      if (dure) { t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; } else { t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; }
      t.needsUpdate = true; moteur.initTexture(t); t.source.data = null; im.src = ''; if (s !== im) s.width = s.height = 0; e.tex = t; e.ne = performance.now();
    })().catch((x) => { console.warn('image', nom, x); e.rate = true; setTimeout(() => { if (cache.get(nom) === e) cache.delete(nom); }, 3000); });
  }
  e.vu = pas; return e;
}
const tex = (nom, sinon, dure) => (nom ? image(nom, dure).tex : null) || sinon;
export function menage() { if (cache.size < 30) return; for (const [k, e] of cache) if (e.tex && pas - e.vu > 900 && !k.includes('_0.') && !k.startsWith('lum')) { e.tex.dispose(); cache.delete(k); } }
const relief = (age) => age === 'glace' ? { a: 'alt_0.webp', p: 'pente_0.webp', c: 'cote_glace.webp' } : { a: `alt_${age}.webp`, p: `pente_${age}.webp`, c: `cote_${age}.webp` };
export function besoins(p) { const l = new Set(); for (const r of p.relief || []) { const x = relief(r); l.add(x.a); l.add(x.p); l.add(x.c); } for (const g of p.gros || []) if (g) l.add(g[0] + '.webp'); for (const e of p.etats || []) l.add('e_' + e + '.webp'); if (p.matiere === 'nuit') l.add('lumieres.webp'); return [...l]; }
// Tout ce qu'un plan, ou une date, demande : on le charge avant de le montrer
export const precharger = (p) => Promise.all([...besoins(p).map((n) => image(n, n.startsWith('e_')).p), p.calques?.includes('satellites') && satellites().catch(() => {}), p.matiere === 'nuit' && lampes().catch(() => {}), BETES.includes(p.objet) && chargerAnimaux(), preparer(p.matiere)]);
// Les matières se compilent à l'avance : pas d'arrêt au changement d'époque
const compilees = new Set(); export function preparer(nom) { if (!nom || compilees.has(nom)) return; compilees.add(nom); document.fonts.load(`20px ${nom}`).catch(() => {}); const s = new T.Scene(); s.add(new T.Mesh(boule, habit(nom))); moteur.compileAsync?.(s, camera).catch(() => {}); }

/* ---------- Tracés, satellites, objets ---------- */
const traces = new Map();
export function trace(p) {
  if (!p.route) return null; if (traces.has(p.id)) return traces.get(p.id);
  // Plusieurs branches : elles partent ensemble, et l'objet suit la dernière
  const o = Array.isArray(p.route[0][0]) ? p.route.map((b) => ligne(p, b)) : [ligne(p, p.route)]; traces.set(p.id, o); return o;
}
function ligne(p, route) {
  const pts = []; for (let i = 0; i < route.length - 1; i++) { const a = { lat: route[i][1], lon: route[i][0] }, b = { lat: route[i + 1][1], lon: route[i + 1][0] }, n = Math.max(2, Math.ceil(vecteur(a.lat, a.lon).angleTo(vecteur(b.lat, b.lon)) * 40)); for (let k = i ? 1 : 0; k <= n; k++) pts.push(glisser(a, b, k / n)); }
  // Un trajet dessiné à la main : on arrondit les angles
  for (let r = 0; r < 3; r++) for (let i = 1; i < pts.length - 1; i++) pts[i] = pts[i - 1].clone().add(pts[i + 1]).addScaledVector(pts[i], 2).normalize();
  const pos = [], tan = [], cote = [], u = [], ix = []; let L = 0; const lon = [0]; for (let i = 1; i < pts.length; i++) lon.push(L += pts[i].distanceTo(pts[i - 1]));
  pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = b.clone().sub(a).normalize(); for (const s of [-1, 1]) { pos.push(...q.clone().multiplyScalar(1.0045).toArray()); tan.push(...t.toArray()); cote.push(s); u.push(lon[i] / L); } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('tan', new T.Float32BufferAttribute(tan, 3)); g.setAttribute('cote', new T.Float32BufferAttribute(cote, 1)); g.setAttribute('u', new T.Float32BufferAttribute(u, 1)); g.setIndex(ix);
  const m = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: { prog: { value: 0 }, op: { value: 1 }, coul: { value: new T.Color(DECOR[p.matiere].trace) }, bord: { value: new T.Color(DECOR[p.matiere].clair ? '#0a0706' : '#fff8ea') }, ep: { value: 3 }, ecran: { value: new T.Vector2(1, 1) }, L: { value: L } },
    vertexShader: 'attribute vec3 tan; attribute float cote, u; varying float vu, vc; uniform float ep; uniform vec2 ecran; void main(){ vu = u; vc = cote; vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.), b = projectionMatrix * modelViewMatrix * vec4(position + tan * .01, 1.); vec2 d = normalize((b.xy / b.w - a.xy / a.w) * ecran + 1e-6); a.xy += vec2(-d.y, d.x) * cote * ep / ecran * a.w; gl_Position = a; }',
    fragmentShader: 'precision highp float; varying float vu, vc; uniform float prog, op, L; uniform vec3 coul, bord; void main(){ if (vu > prog) discard; float t = smoothstep(.62, .5, abs(fract(vu * L * 26.) - .5) * 1.0); float tete = smoothstep(prog - .03, prog, vu); float a = smoothstep(1., .72, abs(vc)) * op; gl_FragColor = vec4(mix(bord, coul, smoothstep(.62, .46, abs(vc))), a * mix(.80, 1., tete)); }' });
  const r = new T.Mesh(g, m); r.renderOrder = 4; r.frustumCulled = false; r.visible = false; scene.add(r); return { mesh: r, pts, lon, L };
}
let nuee = null;
async function satellites() {
  if (nuee) return; nuee = { mesh: null }; const a = new Uint16Array(await octets('satellites')), n = a.length / 4, d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = a[i * 4] / 2000; d[i * 4 + 1] = a[i * 4 + 1] / 180 * Math.PI / 180; d[i * 4 + 2] = a[i * 4 + 2] / 90 * Math.PI / 180; d[i * 4 + 3] = a[i * 4 + 3] / 90 * Math.PI / 180; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('orb', new T.BufferAttribute(d, 4));
  nuee.mesh = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, op: { value: 0 }, k: { value: 1 } }, vertexShader: 'attribute vec4 orb; uniform float uT, k; varying float vh; void main(){ float w = 1.24e-3 * pow(orb.x, -1.5) * 60., m = orb.w + uT * w; vec3 p = vec3(cos(m), sin(m) * sin(orb.y), -sin(m) * cos(orb.y)) * orb.x; float c = cos(orb.z), s = sin(orb.z); p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vh = orb.x; vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = k * clamp(5. / -q.z, 1., 3.2); }', fragmentShader: 'precision highp float; uniform float op; varying float vh; void main(){ if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(mix(vec3(.62, .90, 1.), vec3(1., .80, .45), smoothstep(1.4, 5., vh)), op); }' }));
  nuee.mesh.frustumCulled = false; nuee.mesh.renderOrder = 5; scene.add(nuee.mesh);
}
// Une lampe par ville : nette à toutes les distances
let ville = null, attenteVille = null;
const lampes = () => (attenteVille ??= (async () => { const a = new Int16Array(await octets('villes')), n = a.length / 3, p = new Float32Array(n * 3), t = new Float32Array(n); for (let i = 0; i < n; i++) { const q = vecteur(a[i * 3] / 360, a[i * 3 + 1] / 180); p.set([q.x * 1.0012, q.y * 1.0012, q.z * 1.0012], i * 3); t[i] = a[i * 3 + 2] / 1000; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('t', new T.BufferAttribute(t, 1)); ville = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { op: { value: 0 }, k: { value: 1 } }, vertexShader: 'attribute float t; uniform float k; varying float f; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; float s = k * t * 1.9 / -q.z; f = clamp(s / 2.4, .15, 1.); gl_PointSize = clamp(s, 2.4, 90.); }', fragmentShader: 'precision highp float; uniform float op; varying float f; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 5.) * .24 + exp(-r * r * 46.) * .95; gl_FragColor = vec4(mix(vec3(1., .56, .20), vec3(1., .93, .78), exp(-r * r * 16.)) * a * f * op * smoothstep(1., .8, r), 1.); }' })); ville.frustumCulled = false; ville.renderOrder = 3; scene.add(ville); })().catch(() => { setTimeout(() => { attenteVille = null; }, 3000); }));
const lumiere = new T.DirectionalLight(0xffffff, 2.6), ambiance = new T.HemisphereLight(0xffffff, 0x554433, 1.15); scene.add(lumiere, lumiere.target, ambiance);
export const objets = new Map(), ANIMAUX = {}, BETES = ['petit-theropode', 'sauropode', 'tyrannosaure']; let betes = null;
export const chargerAnimaux = () => (betes ??= lireJson('animaux.json').then((x) => Object.assign(ANIMAUX, x)).catch(() => { betes = null; }));
export function modele(p) { if (!p.objet) return null; if (objets.has(p.id)) return objets.get(p.id); if (BETES.includes(p.objet) && !ANIMAUX.Tyrannosaurus) { chargerAnimaux(); return null; } const o = objet3d(p.objet, p.matiere, ANIMAUX); objets.set(p.id, o); if (o) { o.visible = false; scene.add(o); } return o; }
const lune = new T.Mesh(new T.IcosahedronGeometry(.2725, 24), new T.ShaderMaterial({ uniforms: { s: U.uSoleil, chaud: { value: 0 } }, vertexShader: 'varying vec3 n; void main(){ n = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: COMMUN + 'varying vec3 n; uniform vec3 s; uniform float chaud; void main(){ vec3 p = normalize(n), v = cellules(p * 5.), w = cellules(p * 13.); float mare = smoothstep(.42, .62, fbm(p * 1.9 + 5.)); float l = mix(.70, .40, mare) * (.8 + .3 * fbm(p * 18.)); l *= .82 + .3 * smoothstep(.12, .30, v.x) * smoothstep(.10, .22, w.x); vec3 c = vec3(l) * vec3(1., .98, .94) * (.10 + 1.0 * pow(clamp(dot(p, s) * .5 + .5, 0., 1.), 1.8)); c = mix(c, vec3(1., .42, .10) * (.5 + fbm(p * 6.)), chaud * smoothstep(.35, .7, fbm(p * 4. + uT * .05))); gl_FragColor = vec4(c, 1.); }' })); lune.renderOrder = 3; lune.visible = false; scene.add(lune);

export const avance = (u) => { const t = borne((u - .05) / .83, 0, 1); return t < .5 ? (2 * t) ** 1.5 / 2 : 1 - (2 - 2 * t) ** 1.5 / 2; };
const v3 = new T.Vector3();
// Les frontières : une image par changement de la source, où chaque point porte le numéro de son État.
// La teinte d'un numéro est lue dans une petite image de 256 cases.
export const teintes = new Map(), palettes = new Map();
function palette(an) { const l = teintes.get(an); if (!l) return VIDE.zero; if (!palettes.has(an)) { const a = new Uint8Array(256); l.forEach((t, i) => { a[i + 1] = t; }); const x = new T.DataTexture(a, 256, 1, T.RedFormat); x.minFilter = x.magFilter = T.NearestFilter; x.needsUpdate = true; palettes.set(an, x); } return palettes.get(an); }
export function appliquer(e) {
  const [ra, rb] = e.rel.map(relief); U.altA.value = tex(ra.a, VIDE.mer); U.penA.value = tex(ra.p, VIDE.plat); U.coteA.value = tex(ra.c, VIDE.mer); U.altB.value = tex(rb.a, U.altA.value); U.penB.value = tex(rb.p, U.penA.value); U.coteB.value = tex(rb.c, U.coteA.value); U.mRel.value = e.mRel; U.uFlou.value = e.rel[0] > 0 && e.rel[1] > 0 ? 1.4 : 0;
  U.uGlace.value = e.glace; U.uMer.value = -120 * e.glace; U.uPhase.value = e.phase; U.uEtats.value = e.etats; U.mEt.value = e.mEt;
  if (e.et) { const x = tex(`e_${e.et[0]}.webp`, null, true), y = tex(`e_${e.et[1]}.webp`, null, true), a = x ? e.et[0] : e.et[1], b = y ? e.et[1] : e.et[0]; U.etA.value = x || y || VIDE.zero; U.etB.value = y || x || VIDE.zero; U.palA.value = palette(a); U.palB.value = palette(b); } else { U.etA.value = U.etB.value = U.palA.value = U.palB.value = VIDE.zero; }
  U.uChoix.value.set(...(e.choix || [0, 0, 0])); U.uMotif.value = e.motif || 1;
  const pres = doux(6500, 3600, e.oeil.altitude); [['gros1', 'uG1', 'mG1'], ['gros2', 'uG2', 'mG2']].forEach(([s, g, k], i) => { const x = e.gros[i], y = x && (i === 0 || x[0] !== e.gros[0]?.[0]) ? tex(x[0] + '.webp', null) : null; U[s].value = y || VIDE.mer; U[k].value = y ? pres * (etat.fige ? 1 : doux(0, 500, performance.now() - (cache.get(x[0] + '.webp')?.ne || 0))) : 0; if (y) U[g].value.set(x[1], x[2], x[3], x[4]); });
  if (e.mat === 'nuit' || e.vers === 'nuit') U.villes.value = tex('lumieres.webp', VIDE.zero);
  U.uFoyers.value.forEach((f, i) => { const x = e.foyers?.[i]; if (x) { vecteur(x[0], x[1]).toArray().forEach((c, k) => f.setComponent(k, c)); f.w = x[2] * Math.PI / 180; } else f.w = 0; });
  poser(e.oeil);
  terre.material = habit(e.mat); terre.material.uniforms.uMasque.value = 1; dessus.visible = !!e.vers && e.masque > 0; if (dessus.visible) { dessus.material = habit(e.vers); dessus.material.uniforms.uMasque.value = e.masque; }
  const A = DECOR[e.mat], B = DECOR[e.vers || e.mat], f = fond.material.uniforms; f.a0.value.set(A.fond[0]); f.a1.value.set(A.fond[1]); f.b0.value.set(B.fond[0]); f.b1.value.set(B.fond[1]); f.ha.value.set(...A.halo); if (e.mat === 'magma') { const g = doux(2, 3.4, e.phase); f.ha.value.set(lerp(1, .50, g), lerp(.38, .74, g), lerp(.10, 1, g), lerp(.85, .62, g)); f.a1.value.lerp(new T.Color('#0b1424'), g); f.a0.value.lerp(new T.Color('#04060c'), g); } f.espace.value = e.espace || 0; f.hb.value.set(...B.halo); f.m.value = e.vers ? doux(.25, .8, e.masque) : 0; f.quoi.value.set(NOMS.indexOf(e.mat), NOMS.indexOf(e.vers || e.mat));
  // Tracés et objets du plan
  for (const [, o] of traces) for (const x of o) x.mesh.visible = false; for (const [, o] of objets) if (o) o.visible = false;
  const p = e.m.type === 'plan' ? e.p : e.m.avant, sort = e.m.type === 'plan' ? 1 : 1 - doux(0, .35, e.u); if (p && sort > 0) {
    const rs = trace(p), r = rs?.at(-1); for (const x of rs || []) { x.mesh.visible = true; const q = x.mesh.material.uniforms; q.prog.value = e.m.type === 'plan' ? avance(e.u) : 1; q.op.value = sort; q.ep.value = 3.6 * U.uDpr.value; q.ecran.value.set(toile.width, toile.height); }
    const o = modele(p); if (o) { const x = p.lieuObjet || p.lieux?.[0] || p.a; const P = o.userData.suit && r ? pointSur(r, e.m.type === 'plan' ? avance(e.u) : 1) : { P: vecteur(x.ancien?.[0] ?? x.lat, x.ancien?.[1] ?? x.lon) }; const gr = e.m.type === 'plan' ? doux(.10, .30, e.u) : 1, taille = Math.min(e.oeil.altitude, 2400) / RAYON * .36 * (o.userData.echelle || 1) * (.001 + .999 * gr) * sort; o.visible = taille > 1e-4; placer(o, P, taille, e); }
  }
  // Lune : née au chapitre 1, atteinte au chapitre 12
  const l = p?.id === '01-2' ? 1 : p?.id === '12-5' ? 2 : 0; lune.visible = l > 0; if (l) { const d = new T.Vector3().crossVectors(camera.up, camera.position).normalize(); const pt = W < H, g = e.m.type === 'plan' ? e.u : 1, up = camera.up; if (l === 1) { lune.position.copy(camera.position).normalize().multiplyScalar(.9).addScaledVector(d, lerp(.30, pt ? .58 : 1.42, g)).addScaledVector(up, pt ? 1.28 : .52); lune.scale.setScalar(lerp(.30, .92, doux(.1, .8, g))); lune.material.uniforms.chaud.value = 1 - doux(.45, 1, g); } else { lune.position.copy(e.oeil.P).multiplyScalar(e.p.a.altitude / RAYON - .15).addScaledVector(d, pt ? -.12 : -.30).addScaledVector(up, pt ? .36 : .10); lune.scale.setScalar(1); lune.material.uniforms.chaud.value = 0; } }
  if (e.mat === 'nuit' || e.vers === 'nuit') { lampes(); if (ville) { const pr = doux(9000, 3600, e.oeil.altitude) * (e.vers === 'nuit' ? doux(.6, 1, e.masque) : 1); ville.visible = pr > 0; const bas = lerp(.12, 1, doux(120, 1300, e.oeil.altitude)); loinBloc.value = lerp(.10, 1, doux(120, 2200, e.oeil.altitude)); ville.material.uniforms.op.value = pr * bas; ville.material.uniforms.k.value = U.uDpr.value * H / 850 * lerp(.45, 1, bas); U.uLoin.value = 1 - .88 * doux(9000, 3600, e.oeil.altitude); } } else if (ville) ville.visible = false;
  const sat = e.satellites ?? (e.p?.calques?.includes('satellites') ? (e.m.type === 'plan' ? doux(.05, .4, e.u) : 0) : -1); if (sat >= 0) satellites().catch(() => {}); if (nuee?.mesh) { const o = Math.max(0, sat); nuee.mesh.visible = o > 0; nuee.mesh.material.uniforms.op.value = o; nuee.mesh.material.uniforms.k.value = U.uDpr.value; }
}
export function pointSur(r, g) { const x = g * r.L; let i = r.lon.findIndex((l) => l >= x); if (i < 1) i = 1; const k = (x - r.lon[i - 1]) / Math.max(1e-6, r.lon[i] - r.lon[i - 1]), P = r.pts[i - 1].clone().lerp(r.pts[i], borne(k, 0, 1)).normalize(); return { P, vers: r.pts[Math.min(r.pts.length - 1, i + 1)].clone().sub(r.pts[Math.max(0, i - 2)]).normalize() }; }
function placer(o, { P, vers }, k, e) {
  const { est, nord } = reperesLocaux(P); let av = vers || nord.clone().multiplyScalar(-1); if (!vers) { av = camera.position.clone().sub(P); av.addScaledVector(P, -av.dot(P)).normalize(); if (av.lengthSq() < .5) av = est; const a = (e.p?.angle ?? o.userData.angle ?? 0) + (o.userData.tourne ? Math.sin(etat.t * .35) * .35 : 0); av.applyAxisAngle(P, a); }
  const dr = new T.Vector3().crossVectors(P, av).normalize(), z = new T.Vector3().crossVectors(dr, P), M = new T.Matrix4().makeBasis(dr, P, z); o.quaternion.setFromRotationMatrix(M); if (o.userData.penche) o.rotateX(-o.userData.penche); o.position.copy(P).multiplyScalar(1.001 + (o.userData.haut || 0) * (e.m.type === 'plan' && o.userData.tombe ? (1 - doux(0, .72, e.u)) : 1)); o.scale.setScalar(k);
}

/* ---------- Taille, cadrage et rendu ---------- */
export let W = 0, H = 0; let finesse = 1, lent = 0;
// La Terre laisse la place au texte : décalage en fraction de l'écran, vers la droite et vers le haut
export const cadre = { x: 0, y: 0 };
export function cadrer() { camera.setViewOffset(W, H, -W * cadre.x, H * cadre.y, W, H); camera.updateProjectionMatrix(); }
export function taille() { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2) * finesse; U.uDpr.value = d; moteur.setPixelRatio(d); moteur.setSize(W, H, false); const min = 38 * Math.PI / 180, r = W / H; camera.fov = Math.min(66, (r >= 1 ? min : 2 * Math.atan(Math.tan(min / 2) / r)) * 180 / Math.PI); camera.aspect = r; cadrer(); fond.material.uniforms.taille.value.set(W * d, H * d); }
// Choix : sous 28 images par seconde, on baisse la finesse plutôt que la vitesse
export function surveiller(dt) { if (dt > 1 / 28) lent++; else lent = Math.max(0, lent - .5); if (lent > 40 && finesse > .55) { finesse *= .8; lent = 0; taille(); } }
export function rendre(e) {
  pas++; appliquer(e); camera.updateMatrixWorld(); U.uOeil.value.copy(camera.position); fond.material.uniforms.inv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
  const v = camera.position.clone().sub(e.oeil.P).normalize(), dr = new T.Vector3().crossVectors(camera.up, v).normalize(); lumiere.position.copy(v).multiplyScalar(.78).addScaledVector(camera.up, .55).addScaledVector(dr, -.62).multiplyScalar(6);
  moteur.clear(); moteur.render(scene, camera);
}
// Place d'un point de la Terre à l'écran, et s'il est du bon côté
const v4 = new T.Vector3(); export function ecran(P, rayon = 1.004) { const vu = P.dot(camera.position) > 1.02; v4.copy(P).multiplyScalar(rayon).project(camera); return [(v4.x + 1) / 2 * W, (1 - v4.y) / 2 * H, vu]; }
// Point de la Terre sous le doigt, ou rien
export function sousLeDoigt(x, y) {
  const o = camera.position, d = new T.Vector3(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(camera).sub(o).normalize(), t = -o.dot(d), q = o.lengthSq() - t * t; if (t < 0 || q > 1) return null; return versLieu(o.clone().addScaledVector(d, t - Math.sqrt(1 - q)));
}
export const versLieu = (P) => ({ lat: Math.asin(borne(P.y, -1, 1)) * 180 / Math.PI, lon: Math.atan2(-P.z, P.x) * 180 / Math.PI });

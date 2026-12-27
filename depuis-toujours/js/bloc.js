// Un pays sorti de la Terre comme une carotte de glace : 14 couches, une par époque. Il voyage avec sa plaque quand on remonte le temps.
import * as M from './moteur.js';
import { DECOR } from './matieres.js';
import { EPOQUES } from './monde.js';
import { borne, doux } from './outils.js';
const { T } = M;

export const N = EPOQUES.length; // de la plus ancienne (0) à la plus récente (N - 1)
// Deux couleurs et un motif par couche
const TONS = [['#1d0b06', '#ff6a1e'], ['#2a333b', '#5f6e7a'], ['#2c5a2b', '#86b558'], ['#586f38', '#c3b26a'], ['#7c2f14', '#cf6b34'], ['#8a4b32', '#cf906b'], ['#a57546', '#dcb57f'], ['#a8331f', '#dda03a'], ['#1d3f8a', '#e6b838'], ['#e8dcc0', '#4a3826'], ['#d43a22', '#f2ae3f'], ['#161616', '#d2d2cc'], ['#ee3a6d', '#ffd428'], ['#0a1736', '#ffcf70']];
const COTES_V = /* glsl */ `precision highp float; precision highp sampler2D;
uniform sampler2D altA, altB; uniform float mRel, uBosse, uBas, uHaut, uEp, uLeve; uniform mat3 uRot; attribute vec3 nor; attribute float haut, course; varying float vE, vL; varying vec3 vN, vP;
float bosse(vec3 p){ vec2 uv = vec2(atan(-p.z, p.x) / 6.2831853 + .5, asin(clamp(p.y, -1., 1.)) / 3.14159265 + .5); float v = max(0., mix(textureLod(altA, uv, 1.).r, textureLod(altB, uv, 1.).r, mRel) * 255. - 128.); return v * v / 16129. * uBosse; }
void main(){ vec3 p = normalize(uRot * position); vE = mix(uBas, uHaut, haut); vL = course; vN = uRot * nor; vP = p; float r = 1. + vE * uEp + uLeve + (haut > .5 ? bosse(p) : -.0004); gl_Position = projectionMatrix * modelViewMatrix * vec4(p * r, 1.); }`;
const COTES_F = /* glsl */ `precision highp float; uniform vec3 A[14], B[14], uSoleil, uOeil; uniform float uEp, uOp, uT, uVif; varying float vE, vL; varying vec3 vN, vP;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return bruit(p) * .5 + bruit(p * 2.1 + 7.) * .3 + bruit(p * 4.3 + 3.) * .2; }
// Chaque couche a le motif de son époque ; q : place le long du bord, et hauteur dans la couche
vec3 couche(int k, vec2 q, float net){
  vec3 a = A[k], b = B[k]; float g = fbm(q * 5.);
  if (k == 0) { float f = abs(fbm(q * 2.6 + uT * .02) - .5); return mix(b * (1.1 + .4 * sin(uT * .8 + q.x)), a, smoothstep(.0, .075, f)); }
  if (k == 1) { float l = sin(q.y * 42. + g * 6.); vec3 c = mix(a, b, .35 + .4 * g + .14 * l); vec2 s = vec2(q.x * 1.3, q.y * 1.3), i = floor(s); vec2 f = fract(s) - .5; float r = length(f), an = atan(f.y, f.x); if (h1(i) > .66) c = mix(c, vec3(.78, .76, .68), smoothstep(.05, .02, abs(r - .06 - .03 * an)) * step(r, .23) * net); return c; }
  if (k == 2) { vec2 s = q * vec2(4., 3.), i = floor(s), f = fract(s) - .5; float d = length(f * vec2(1., 1.8 - f.x)) - .30, v = h1(i); return mix(mix(a, b, .25 + .3 * g), mix(a, b, .5 + .5 * v), smoothstep(.04, -.04, d) * net); }
  if (k == 3) { return mix(a, b, .2 + .6 * smoothstep(.35, .65, fbm(vec2(q.x * 3., q.y * 9.)))); }
  if (k == 4) { vec2 s = q * vec2(2.2, 2.), i = floor(s), f = fract(s) - .5; vec3 c = mix(a, b, .3 + .6 * g); return mix(c, vec3(.97, .88, .72), smoothstep(.17, .13, length(f + (h1(i) - .5) * .3)) * step(.55, h1(i + 4.)) * net * .85); }
  if (k == 5) { float l = sin((q.x + q.y * .5) * 34.); return mix(mix(a, b, .3 + .5 * g), a * .8, smoothstep(.5, .9, l) * .6 * net); }
  if (k == 6) { vec2 s = q * vec2(9., 5.), i = floor(s), f = fract(s) - .5; float v = h1(i), t = v < .5 ? max(abs(f.y) * 2.6 - (f.x + .4) * .5, abs(f.x) - .4) : max(abs(f.x) * 2.6 - (f.y + .4) * .5, abs(f.y) - .4); return mix(mix(a, b, .55 + .4 * g), a * .62, smoothstep(.05, -.02, t) * step(.2, v) * net); }
  if (k == 7) { vec2 s = q * 11.; s.x += mod(floor(s.y), 2.) * .5; vec2 i = floor(s), f = abs(fract(s) - .5); float v = h1(i); vec3 c = v < .4 ? a : v < .62 ? b : v < .8 ? vec3(.16, .36, .42) : vec3(.86, .79, .62); return mix(vec3(.16, .14, .12), c * (.78 + .4 * h1(i + 9.)), mix(1., smoothstep(.47, .40, max(f.x, f.y)), net)); }
  if (k == 8) { vec2 s = q * vec2(3.4, 3.4), f = fract(vec2(s.x + s.y, s.x - s.y)) - .5; float o = smoothstep(.13, .09, length(f)), bord = step(abs(q.y - .5), .47) - step(abs(q.y - .5), .42); return mix(mix(a, a * 1.35, g), b * (.8 + .5 * g), max(o, bord) * mix(.4, 1., net)); }
  if (k == 9) { float l = sin(q.y * 78.), m = sin((q.x * .7 + q.y) * 60.); float t = smoothstep(.1, .75, l) * .75 + smoothstep(.45, .95, m) * step(.5, fbm(q * 1.6)) * .6; return mix(a, b, clamp(t, 0., 1.) * mix(.35, 1., net) * .62); }
  if (k == 10) { float t = fract(q.x * .5); vec3 c = mix(a, b, smoothstep(.0, .06, sin(q.x * 9. + q.y * 3.))); c = mix(c, vec3(.10, .12, .22), step(.86, q.y) * .85); return c * (.88 + .24 * h1(floor(q * 90.))); }
  if (k == 11) { float trou = step(abs(fract(q.x * 6.) - .5), .24) * (step(abs(q.y - .10), .055) + step(abs(q.y - .90), .055)); vec3 c = mix(a, vec3(.30) + .5 * fbm(q * 3.), step(.2, q.y) * step(q.y, .8) * step(.05, fract(q.x * 1.2))); return mix(c, b, trou * net); }
  if (k == 12) { vec2 s = q * 12., f = fract(vec2(s.x + s.y, s.x - s.y) * .7) - .5; float r = .18 + .3 * q.y; vec3 c = mix(b, a, smoothstep(r + .05, r - .05, length(f)) * mix(.55, 1., net)); return mix(c, vec3(.06, .62, .84), step(.5, fbm(vec2(q.x * .9, 3.))) * .85 * smoothstep(r - .08, r, length(f))); }
  vec2 s = q * vec2(16., 9.), i = floor(s), f = abs(fract(s) - .5); float v = h1(i); return mix(a * (.8 + .5 * g), b, step(max(f.x, f.y), .27) * step(.52, v) * step(q.y, .25 + .7 * h1(vec2(floor(i.x / 2.), 3.))) * mix(.3, 1., net));
}
void main(){
  float e = clamp(vE, .0001, 13.9999); int k = int(floor(e)); float f = fract(e); vec2 q = vec2(vL / uEp, f); float net = smoothstep(.10, .02, max(fwidth(q.x), fwidth(vE)));
  vec3 c = couche(k, q, net); vec3 v = normalize(uOeil - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n; float d = clamp(dot(n, uSoleil) * .5 + .5, 0., 1.); c *= k == 0 ? .85 + .3 * d : .42 + .82 * d;
  c *= .80 + .20 * smoothstep(.0, .09, f); c = mix(c, c * .45, smoothstep(.985, 1., f) * net); gl_FragColor = vec4(c, uOp); }`;

/* ---------- Fabriquer le bloc à partir du contour ---------- */
const parPas = (a) => { // un point tous les degrés au plus, pour suivre la courbure
  const p = []; for (let i = 0; i < a.length; i += 2) { const x = a[i], y = a[i + 1], X = a[(i + 2) % a.length], Y = a[(i + 3) % a.length], n = Math.max(1, Math.ceil(Math.hypot((X - x) * Math.cos(y * Math.PI / 180), Y - y))); for (let k = 0; k < n; k++) p.push([x + (X - x) * k / n, y + (Y - y) * k / n]); } return p;
};
export function fabriquer(fiche) {
  const C = M.vecteur(...fiche.centre), { est, nord } = M.reperesLocaux(C), R = fiche.rayon * Math.PI / 180 * 1.03, G = 120, anneaux = fiche.anneaux.map(parPas);
  const versPlan = (P) => { const c = borne(P.dot(C), -1, 1), a = Math.acos(c), s = Math.sin(a) || 1; return [P.dot(est) / s * a / R, P.dot(nord) / s * a / R]; };
  // Le masque : le contour rempli, dans un plan posé sur le centre du pays
  const k = document.createElement('canvas'), n = 1024; k.width = k.height = n; const x = k.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.fillStyle = '#fff'; x.beginPath(); for (const a of anneaux) { a.forEach(([lon, lat], i) => { const [u, v] = versPlan(M.vecteur(lat, lon)); const X = (u + 1) / 2 * n, Y = (1 - v) / 2 * n; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.closePath(); } x.fill('evenodd');
  const masque = new T.CanvasTexture(k); masque.colorSpace = T.NoColorSpace; masque.generateMipmaps = true; masque.minFilter = T.LinearMipmapLinearFilter;
  const pos = [], place = [], ix = []; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const u = i / G * 2 - 1, v = j / G * 2 - 1, a = Math.hypot(u, v) * R, s = a < 1e-9 ? 0 : Math.sin(a) / a * R; pos.push(...C.clone().multiplyScalar(Math.cos(a)).addScaledVector(est, u * s).addScaledVector(nord, v * s).toArray()); place.push((u + 1) / 2, (v + 1) / 2); if (i < G && j < G) { const q = j * (G + 1) + i; ix.push(q, q + 1, q + G + 1, q + 1, q + G + 2, q + G + 1); } }
  const dessus = new T.BufferGeometry(); dessus.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); dessus.setAttribute('place', new T.Float32BufferAttribute(place, 2)); dessus.setIndex(ix);
  // Les côtés : une bande verticale le long de chaque anneau
  const cp = [], cn = [], ch = [], cl = [], ci = []; let q = 0; for (const a of anneaux) { const v = a.map(([lon, lat]) => M.vecteur(lat, lon)); let L = 0; for (let i = 0; i <= v.length; i++) { const P = v[i % v.length], av = v[(i - 1 + v.length) % v.length], ap = v[(i + 1) % v.length], t = ap.clone().sub(av), nor = new T.Vector3().crossVectors(t, P).normalize(); if (i) L += P.distanceTo(av); for (const h of [0, 1]) { cp.push(P.x, P.y, P.z); cn.push(nor.x, nor.y, nor.z); ch.push(h); cl.push(L); } if (i) ci.push(q - 2, q, q - 1, q - 1, q, q + 1); q += 2; } }
  const cotes = new T.BufferGeometry(); for (const [nom, l, d] of [['position', cp, 3], ['nor', cn, 3], ['haut', ch, 1], ['course', cl, 1]]) cotes.setAttribute(nom, new T.Float32BufferAttribute(l, d)); cotes.setIndex(ci);
  const ep = borne(fiche.rayon * Math.PI / 180 * .82, .0035, .26) / N, rot = { value: new (new T.Mesh().normalMatrix.constructor)() }, commun = { uRot: rot, uEp: { value: ep }, uOp: { value: 1 } }, tons = { A: { value: TONS.map((c) => new T.Vector3(...new T.Color(c[0]).toArray())) }, B: { value: TONS.map((c) => new T.Vector3(...new T.Color(c[1]).toArray())) } };
  const matCotes = () => new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, vertexShader: COTES_V, fragmentShader: COTES_F, uniforms: { ...M.U, ...commun, ...tons, uOp: { value: 1 }, uBas: { value: 0 }, uHaut: { value: N }, uLeve: { value: 0 } } });
  const corps = new T.Mesh(cotes, matCotes()), levee = new T.Mesh(cotes, matCotes()), toit = new T.Mesh(dessus), toitLeve = new T.Mesh(dessus), tout = [corps, toit, levee, toitLeve]; const plus = { masque: { value: masque }, uSommet: { value: 1 }, uOp: { value: 1 }, uRot: rot };
  // Le contour du dessus, d'une épaisseur constante à l'écran
  const bp = [], bt = [], bc = [], bi = []; q = 0; for (const a of anneaux) { const v = a.map(([lon, lat]) => M.vecteur(lat, lon)); for (let i = 0; i <= v.length; i++) { const P = v[i % v.length], t = v[(i + 1) % v.length].clone().sub(v[(i - 1 + v.length) % v.length]).normalize(); for (const c of [-1, 1]) { bp.push(P.x, P.y, P.z); bt.push(t.x, t.y, t.z); bc.push(c); } if (i) bi.push(q - 2, q - 1, q, q - 1, q + 1, q); q += 2; } }
  const bord = new T.BufferGeometry(); bord.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bord.setAttribute('tan', new T.Float32BufferAttribute(bt, 3)); bord.setAttribute('cote', new T.Float32BufferAttribute(bc, 1)); bord.setIndex(bi);
  const fil = new T.Mesh(bord, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { ...M.U, uRot: rot, uEp: commun.uEp, uSommet: plus.uSommet, ecran: { value: new T.Vector2(1, 1) }, ep: { value: 3 }, coul: { value: new T.Color('#ff8a30') }, uOp: { value: 1 } }, vertexShader: COTES_V.split('void main()')[0].replace('attribute vec3 nor; attribute float haut, course;', 'attribute vec3 tan; attribute float cote; uniform float uSommet, ep; uniform vec2 ecran;') + 'void main(){ vec3 p = normalize(uRot * position), t = uRot * tan; float r = uSommet + bosse(p) + uEp * .05; vec4 a = projectionMatrix * modelViewMatrix * vec4(p * r, 1.), b = projectionMatrix * modelViewMatrix * vec4((p + t * .004) * r, 1.); vec2 d = normalize((b.xy / b.w - a.xy / a.w) * ecran + 1e-6); a.xy += vec2(-d.y, d.x) * cote * ep / ecran * a.w; a.z -= .0004 * a.w; gl_Position = a; }', fragmentShader: 'precision highp float; uniform vec3 coul; uniform float uOp; void main(){ gl_FragColor = vec4(coul, uOp); }' })); tout.push(fil);
  tout.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = [3, 3.1, 3.4, 3.5, 3.2][i]; m.visible = false; M.scene.add(m); });
  const Q = new T.Vector4();
  return {
    ep, hauteur: ep * N, centreDe: (rotation) => C.clone().applyMatrix3(rotation || rot.value), rot: rot.value,
    // position : 0 = aujourd'hui, N - 1 = la naissance. Entre deux entiers, la couche du dessus se soulève et s'efface.
    regler({ position, montee, quat, op, mat, vers, masque: mq, fil: seul }) {
      const i = Math.min(N - 1, Math.floor(position + 1e-6)), u = position - i, haut = (N - i) * montee, bas = (N - i - 1) * montee; if (quat) { Q.set(...quat).normalize(); const { x: a, y: b, z: c, w: d } = Q; rot.value.set(1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d), 2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d), 2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)); }
      const part = u > .001 && i < N - 1, sommet = 1 + (part ? bas : haut) * ep, l = doux(0, 1, u), nom = vers && mq > .5 ? vers : mat, visible = op > .01;
      corps.visible = toit.visible = fil.visible = visible; corps.material.uniforms.uHaut.value = part ? bas : haut; corps.material.uniforms.uOp.value = op; plus.uSommet.value = sommet; plus.uOp.value = op; toit.material = M.habitBloc(nom, plus); Object.assign(toit.material.uniforms, plus); fil.material.uniforms.ecran.value.set(M.toile.width, M.toile.height); fil.material.uniforms.ep.value = 1.7 * M.U.uDpr.value; fil.material.uniforms.uOp.value = op;
      if (seul) corps.visible = toit.visible = false; levee.visible = visible && part && !seul; toitLeve.visible = false; if (part) { const w = levee.material.uniforms; w.uBas.value = bas; w.uHaut.value = haut; w.uLeve.value = l * ep * N * .55; w.uOp.value = op * (1 - doux(.25, .95, u)); }
    },
    retirer() { for (const m of tout) M.scene.remove(m); for (const g of [dessus, cotes, bord]) g.dispose(); masque.dispose(); corps.material.dispose(); levee.material.dispose(); fil.material.dispose(); },
  };
}

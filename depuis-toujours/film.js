// Lecteur de l'animatique : joue les plans de cinematique/*.json sur une Terre en 3D.
import * as T from './vendor/three.js';
import { COMMUN, MATIERES, SOMMET, fragment, DECOR } from './matieres.js';
import { objet3d } from './objets.js';

T.ColorManagement.enabled = false;
const RAYON = 6371, $ = (s) => document.querySelector(s), borne = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
const doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const COURBES = { douce: (t) => t * t * (3 - 2 * t), 'lente-fin': (t) => 1 - (1 - t) ** 3, 'lente-debut': (t) => t * t * t, lineaire: (t) => t };
const DUREE_VOL = 1.9, DUREE_PASSAGE = 3.4;
const [F, ANIMAUX] = await Promise.all(['film', 'animaux'].map(async (n) => (await fetch(`./donnees/${n}.json`)).json()));
const etat = { t: 0, joue: false, vitesse: 1, langue: (navigator.language || 'fr').startsWith('fr') ? 'fr' : 'en', libre: null, retour: null, fige: false };

/* ---------- Le temps du film : une suite de morceaux, chacun calculé à partir de sa seule position ---------- */
const plans = F.chapitres.flatMap((c, k) => c.plans.map((p, i) => ({ ...p, chapitre: k, rang: i, matiere: c.matiere })));
const morceaux = []; let total = 0;
plans.forEach((p, i) => {
  const avant = plans[i - 1];
  if (avant && avant.chapitre !== p.chapitre) { morceaux.push({ type: 'passage', debut: total, duree: DUREE_PASSAGE, avant, apres: p }); total += DUREE_PASSAGE; }
  else if (avant && p.raccord === 'vol') { morceaux.push({ type: 'vol', debut: total, duree: DUREE_VOL, avant, apres: p }); total += DUREE_VOL; }
  p.debut = total; morceaux.push({ type: 'plan', debut: total, duree: p.duree, plan: p }); total += p.duree;
});
F.chapitres.forEach((c, k) => { c.debut = morceaux.find((m) => (m.plan || m.apres).chapitre === k).debut; });
F.chapitres.forEach((c, k) => { c.fin = F.chapitres[k + 1]?.debut ?? total; });
const morceauA = (t) => { let a = 0, b = morceaux.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (morceaux[m].debut <= t) a = m; else b = m - 1; } return morceaux[a]; };

/* ---------- Scène ---------- */
const toile = $('#terre'), moteur = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
// Un téléphone peut retirer la 3D à une page mise de côté : au retour, on relit les images
toile.addEventListener('webglcontextrestored', () => { cache.clear(); prevu = -1; });
moteur.outputColorSpace = T.LinearSRGBColorSpace; moteur.autoClear = false;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .005, 400);
const octets = async (nom) => { const t = atob((await (await fetch(`./donnees/${nom}.json`)).json()).b), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
const vide = (v) => { const x = new T.DataTexture(new Uint8Array([v]), 1, 1, T.RedFormat); x.needsUpdate = true; return x; };
const VIDE = { mer: vide(60), plat: vide(128), zero: vide(0) };
const U = {
  altA: { value: VIDE.mer }, altB: { value: VIDE.mer }, penA: { value: VIDE.plat }, penB: { value: VIDE.plat }, coteA: { value: VIDE.mer }, coteB: { value: VIDE.mer }, gros1: { value: VIDE.mer }, gros2: { value: VIDE.mer },
  etA: { value: VIDE.zero }, etB: { value: VIDE.zero }, villes: { value: VIDE.zero }, uG1: { value: new T.Vector4(0, 0, 1, 1) }, uG2: { value: new T.Vector4(0, 0, 1, 1) }, mG1: { value: 0 }, mG2: { value: 0 },
  mRel: { value: 0 }, uFlou: { value: 0 }, uLoin: { value: 1 }, mEt: { value: 0 }, uMer: { value: 0 }, uT: { value: 0 }, uEtats: { value: 0 }, uGlace: { value: 0 }, uPhase: { value: 0 }, uAlt: { value: 12000 }, uDpr: { value: 1 }, uBosse: { value: .02 },
  uSoleil: { value: new T.Vector3(1, 1, 1) }, uOeil: { value: new T.Vector3(3, 0, 0) }, uFoyers: { value: Array.from({ length: 6 }, () => new T.Vector4()) },
};
const boule = new T.SphereGeometry(1, 360, 180), habits = {};
function habit(nom) {
  return habits[nom] ??= new T.ShaderMaterial({ vertexShader: SOMMET, fragmentShader: fragment(nom), uniforms: { ...U, uMasque: { value: 1 }, uSens: { value: 1 }, uLisere: { value: new T.Vector3(...DECOR[nom].liserer) } } });
}
const terre = new T.Mesh(boule, habit('magma')), dessus = new T.Mesh(boule, habit('magma')); terre.renderOrder = 1; dessus.renderOrder = 2; dessus.visible = false; dessus.scale.setScalar(1.0004); scene.add(terre, dessus);

// Fond, étoiles, halo et ornements : un seul triangle plein écran, calculé avant la Terre
const NOMS = Object.keys(MATIERES);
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

const vecteur = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return new T.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)); };
const reperesLocaux = (P) => { const est = new T.Vector3(P.z, 0, -P.x); if (est.lengthSq() < 1e-8) est.set(1, 0, 0); est.normalize(); return { est, nord: new T.Vector3().crossVectors(P, est) }; };

/* ---------- Caméra ---------- */
function glisser(a, b, u) { const A = vecteur(a.lat, a.lon), B = vecteur(b.lat, b.lon), an = A.angleTo(B); if (an < 1e-5) return A; const s = Math.sin(an); return A.multiplyScalar(Math.sin((1 - u) * an) / s).add(B.multiplyScalar(Math.sin(u * an) / s)).normalize(); }
function entre(a, b, u, bond = 0) {
  const P = glisser(a, b, u); let z = b.azimut - a.azimut; z -= 360 * Math.round(z / 360);
  return { P, altitude: Math.exp(lerp(Math.log(a.altitude), Math.log(b.altitude), u)) * (1 + bond * Math.sin(Math.PI * u) ** 1.5), inclinaison: lerp(a.inclinaison, b.inclinaison, u), azimut: a.azimut + z * u };
}
const bondEntre = (a, b, force) => { const an = vecteur(a.lat, a.lon).angleTo(vecteur(b.lat, b.lon)), m = Math.min(a.altitude, b.altitude); return an < .02 ? 0 : force * borne(an * RAYON * .55 / m, 0, 5); };
function poser(o) {
  const inc = o.inclinaison * Math.PI / 180, az = o.azimut * Math.PI / 180, { est, nord } = reperesLocaux(o.P);
  const cap = nord.clone().multiplyScalar(Math.cos(az)).addScaledVector(est, Math.sin(az)), dir = o.P.clone().multiplyScalar(Math.cos(inc)).addScaledVector(cap, -Math.sin(inc));
  const h = 1 + o.altitude / RAYON, c = Math.cos(inc), d = -c + Math.sqrt(c * c + h * h - 1);
  camera.position.copy(o.P).addScaledVector(dir, d); camera.up.copy(o.P).multiplyScalar(Math.sin(inc)).addScaledVector(cap, Math.cos(inc)); camera.lookAt(o.P);
  U.uAlt.value = o.altitude; U.uBosse.value = lerp(.0035, .022, doux(700, 10000, o.altitude));
  const dr = new T.Vector3().crossVectors(camera.up, dir).normalize(), up = new T.Vector3().crossVectors(dir, dr);
  U.uSoleil.value.copy(dr).multiplyScalar(-.60).addScaledVector(up, .55).addScaledVector(dir, .58).normalize();
}

/* ---------- Images ---------- */
const cache = new Map(); let pas = 0;
// Les images sont des fichiers séparés, ou, si film.json le dit, rangées par chapitre dans donnees/p<n>.json
const paquets = new Map(), paquet = (k) => { if (!paquets.has(k)) paquets.set(k, fetch(`./donnees/p${k}.json`).then((x) => x.json()).catch((x) => { paquets.delete(k); throw x; })); return paquets.get(k); };
const source = async (nom) => { const k = F.paquets?.[nom]; return k == null ? './donnees/' + nom : `data:image/${nom.endsWith('png') ? 'png' : 'webp'};base64,${(await paquet(k))[nom]}`; };
function image(nom, dure = false) {
  let e = cache.get(nom);
  if (!e) {
    e = { tex: null, vu: 0 }; cache.set(nom, e);
    e.p = (async () => {
      const im = new Image(); im.src = await source(nom); await im.decode(); let s = im; const max = moteur.capabilities.maxTextureSize;
      if (Math.max(im.width, im.height) > max) { s = document.createElement('canvas'); const k = max / Math.max(im.width, im.height); s.width = im.width * k; s.height = im.height * k; s.getContext('2d').drawImage(im, 0, 0, s.width, s.height); }
      const t = new T.Texture(s); t.format = T.RedFormat; t.colorSpace = T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping;
      if (dure) { t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; } else { t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; }
      t.needsUpdate = true; moteur.initTexture(t); t.source.data = null; im.src = ''; if (s !== im) s.width = s.height = 0; e.tex = t; e.ne = performance.now();
    })().catch((x) => { console.warn('image', nom, x); e.rate = true; setTimeout(() => { if (cache.get(nom) === e) cache.delete(nom); }, 3000); });
  }
  e.vu = pas; return e;
}
const tex = (nom, sinon, dure) => (nom ? image(nom, dure).tex : null) || sinon;
function menage() { if (cache.size < 30) return; for (const [k, e] of cache) if (e.tex && pas - e.vu > 900 && !k.includes('_0.') && !k.startsWith('lum')) { e.tex.dispose(); cache.delete(k); } }
const relief = (age) => age === 'glace' ? { a: 'alt_0.webp', p: 'pente_0.webp', c: 'cote_glace.webp' } : { a: `alt_${age}.webp`, p: `pente_${age}.webp`, c: `cote_${age}.webp` };
function besoins(p) { const l = new Set(); for (const r of p.relief || []) { const x = relief(r); l.add(x.a); l.add(x.p); l.add(x.c); } for (const g of p.gros || []) if (g) l.add(g[0] + '.webp'); for (const e of p.etats || []) l.add('etats_' + e + '.png'); if (p.matiere === 'nuit') l.add('lumieres.webp'); return [...l]; }
const precharger = (i) => Promise.all([...besoins(plans[i] || {}).map((n) => image(n, n.startsWith('etats')).p), plans[i]?.calques?.includes('satellites') && satellites().catch(() => {}), plans[i]?.matiere === 'nuit' && lampes().catch(() => {}), plans[i] && preparer(plans[i].matiere), plans[i] && preparer(F.chapitres[plans[i].chapitre + 1]?.matiere)]);
// Les matières se compilent à l'avance : pas d'arrêt au changement d'époque
const compilees = new Set(); function preparer(nom) { if (!nom || compilees.has(nom)) return; compilees.add(nom); document.fonts.load(`20px ${nom}`).catch(() => {}); const s = new T.Scene(); s.add(new T.Mesh(boule, habit(nom))); moteur.compileAsync?.(s, camera).catch(() => {}); }

/* ---------- Tracés, satellites, objets ---------- */
const traces = new Map();
function trace(p) {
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
const objets = new Map();
function modele(p) { if (!p.objet) return null; if (objets.has(p.id)) return objets.get(p.id); const o = objet3d(p.objet, p.matiere, ANIMAUX); objets.set(p.id, o); if (o) { o.visible = false; scene.add(o); } return o; }
const lune = new T.Mesh(new T.IcosahedronGeometry(.2725, 24), new T.ShaderMaterial({ uniforms: { s: U.uSoleil, chaud: { value: 0 } }, vertexShader: 'varying vec3 n; void main(){ n = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: COMMUN + 'varying vec3 n; uniform vec3 s; uniform float chaud; void main(){ vec3 p = normalize(n), v = cellules(p * 5.), w = cellules(p * 13.); float mare = smoothstep(.42, .62, fbm(p * 1.9 + 5.)); float l = mix(.70, .40, mare) * (.8 + .3 * fbm(p * 18.)); l *= .82 + .3 * smoothstep(.12, .30, v.x) * smoothstep(.10, .22, w.x); vec3 c = vec3(l) * vec3(1., .98, .94) * (.10 + 1.0 * pow(clamp(dot(p, s) * .5 + .5, 0., 1.), 1.8)); c = mix(c, vec3(1., .42, .10) * (.5 + fbm(p * 6.)), chaud * smoothstep(.35, .7, fbm(p * 4. + uT * .05))); gl_FragColor = vec4(c, 1.); }' })); lune.renderOrder = 3; lune.visible = false; scene.add(lune);

/* ---------- Ce que l'on voit à l'instant t ---------- */
const avance = (u) => { const t = borne((u - .05) / .83, 0, 1); return t < .5 ? (2 * t) ** 1.5 / 2 : 1 - (2 - 2 * t) ** 1.5 / 2; };
function calculer(t) {
  const m = morceauA(t), u = borne((t - m.debut) / m.duree, 0, 1), e = { m, u };
  if (m.type === 'plan') {
    const p = m.plan, pose = ['plongee', 'traversee', 'grue', 'recul', 'chute', 'envol'].includes(p.mouvement), c = pose ? (COURBES[p.courbe] || COURBES.douce)(borne(u / .74, 0, 1)) * .985 + u * .015 : (COURBES[p.courbe] || COURBES.douce)(u); e.p = p; e.oeil = entre(p.de, p.a, c, p.mouvement === 'traversee' ? bondEntre(p.de, p.a, .85) : 0); if (p.suivre) e.oeil.P = pointSur(trace(p)[0], avance(u)).P; e.annee = lerp(p.annee[0], p.annee[1], ['arret', 'orbite'].includes(p.mouvement) ? u : c);
    e.rel = p.relief; e.mRel = doux(.05, .95, u); e.et = p.etats || null; e.mEt = p.etats ? doux(.18, .72, u) : 0; e.etats = p.etats ? 1 : 0; e.gros = p.gros || []; e.glace = lerp(p.glace?.[0] ?? 0, p.glace?.[1] ?? 0, u); e.phase = p.phase == null ? 0 : p.phase + u; e.mat = p.matiere; e.espace = p.id === '12-5' ? doux(.16, .42, u) : 0; e.foyers = p.foyers ? p.foyers.map((f) => [...f.slice(0, 2), lerp(f[2], f[3], doux(.05, .9, u))]) : null;
  } else {
    const a = m.avant, b = m.apres, c = COURBES.douce(u); e.p = b; e.oeil = entre(a.a, b.de, c, bondEntre(a.a, b.de, m.type === 'passage' ? .5 : 1)); e.annee = u < .5 ? a.annee[1] : b.annee[0];
    e.rel = [a.relief[1], b.relief[0]]; e.mRel = a.relief[1] === b.relief[0] ? 0 : doux(.2, .8, u); const ea = a.etats?.[1], eb = b.etats?.[0]; e.et = ea || eb ? [ea || eb, eb || ea] : null; e.mEt = ea && eb && ea !== eb ? doux(.1, .9, u) : eb ? 1 : 0; e.etats = lerp(ea ? 1 : 0, eb ? 1 : 0, c);
    e.gros = [a.gros?.[1], b.gros?.[0]]; e.glace = lerp(a.glace?.[1] ?? 0, b.glace?.[0] ?? 0, c); e.phase = a.phase == null ? 0 : a.phase + 1 + (b.phase != null ? 0 : 0); e.mat = a.matiere; e.espace = a.id === '12-5' ? 1 - doux(.2, .8, u) : 0; e.foyers = (b.foyers && a.foyers ? a.foyers : null)?.map((f) => [f[0], f[1], f[3]]);
    if (m.type === 'passage') { e.vers = b.matiere; e.masque = doux(.12, .86, u); }
  }
  return e;
}
const v3 = new T.Vector3();
function appliquer(e) {
  const [ra, rb] = e.rel.map(relief); U.altA.value = tex(ra.a, VIDE.mer); U.penA.value = tex(ra.p, VIDE.plat); U.coteA.value = tex(ra.c, VIDE.mer); U.altB.value = tex(rb.a, U.altA.value); U.penB.value = tex(rb.p, U.penA.value); U.coteB.value = tex(rb.c, U.coteA.value); U.mRel.value = e.mRel; U.uFlou.value = e.rel[0] > 0 && e.rel[1] > 0 ? 1.4 : 0;
  U.uGlace.value = e.glace; U.uMer.value = -120 * e.glace; U.uPhase.value = e.phase; U.uEtats.value = e.etats; U.mEt.value = e.mEt;
  if (e.et) { const x = tex(`etats_${e.et[0]}.png`, null, true), y = tex(`etats_${e.et[1]}.png`, null, true); U.etA.value = x || y || VIDE.zero; U.etB.value = y || x || VIDE.zero; } else U.etA.value = U.etB.value = VIDE.zero;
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
  if (e.mat === 'nuit' || e.vers === 'nuit') { lampes(); if (ville) { const pr = doux(9000, 3600, e.oeil.altitude) * (e.vers === 'nuit' ? doux(.6, 1, e.masque) : 1); ville.visible = pr > 0; ville.material.uniforms.op.value = pr; ville.material.uniforms.k.value = U.uDpr.value * H / 850; U.uLoin.value = 1 - .88 * doux(9000, 3600, e.oeil.altitude); } } else if (ville) ville.visible = false;
  if (e.p.calques?.includes('satellites')) satellites(); if (nuee?.mesh) { const o = e.p.calques?.includes('satellites') ? (e.m.type === 'plan' ? doux(.05, .4, e.u) : 0) : 0; nuee.mesh.visible = o > 0; nuee.mesh.material.uniforms.op.value = o; nuee.mesh.material.uniforms.k.value = U.uDpr.value; }
}
function pointSur(r, g) { const x = g * r.L; let i = r.lon.findIndex((l) => l >= x); if (i < 1) i = 1; const k = (x - r.lon[i - 1]) / Math.max(1e-6, r.lon[i] - r.lon[i - 1]), P = r.pts[i - 1].clone().lerp(r.pts[i], borne(k, 0, 1)).normalize(); return { P, vers: r.pts[Math.min(r.pts.length - 1, i + 1)].clone().sub(r.pts[Math.max(0, i - 2)]).normalize() }; }
function placer(o, { P, vers }, k, e) {
  const { est, nord } = reperesLocaux(P); let av = vers || nord.clone().multiplyScalar(-1); if (!vers) { av = camera.position.clone().sub(P); av.addScaledVector(P, -av.dot(P)).normalize(); if (av.lengthSq() < .5) av = est; const a = (o.userData.angle || 0) + (o.userData.tourne ? Math.sin(etat.t * .35) * .35 : 0); av.applyAxisAngle(P, a); }
  const dr = new T.Vector3().crossVectors(P, av).normalize(), z = new T.Vector3().crossVectors(dr, P), M = new T.Matrix4().makeBasis(dr, P, z); o.quaternion.setFromRotationMatrix(M); if (o.userData.penche) o.rotateX(-o.userData.penche); o.position.copy(P).multiplyScalar(1.001 + (o.userData.haut || 0) * (e.m.type === 'plan' && o.userData.tombe ? (1 - doux(0, .72, e.u)) : 1)); o.scale.setScalar(k);
}

/* ---------- Texte, noms, frise ---------- */
const nf = () => new Intl.NumberFormat(etat.langue === 'fr' ? 'fr-FR' : 'en-GB');
export function dateEcrite(a, l = etat.langue) {
  const fr = l === 'fr', n = Math.abs(a); if (a <= -1e6) { const v = n / 1e6; const s = v >= 1000 ? [v / 1000, fr ? 'milliard' : 'billion', 2] : [v, fr ? 'million' : 'million', v < 10 ? 1 : 0]; const x = s[0].toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: s[2], minimumFractionDigits: s[2] === 2 ? 2 : 0 }); return fr ? `il y a ${x} ${s[1]}${s[0] >= 2 ? 's' : ''} d'années` : `${x} ${s[1]} years ago`; }
  if (a < -12000) { const v = Math.round(n / 1000) * 1000; return fr ? `il y a ${nf().format(v)} ans` : `${nf().format(v)} years ago`; }
  if (a < -1000) { const p = n > 3500 ? 50 : 10, v = Math.round(n / p) * p; return fr ? `vers ${nf().format(v)} av. J.-C.` : `around ${nf().format(v)} BC`; } if (a < 0) return fr ? `${Math.round(n)} av. J.-C.` : `${Math.round(n)} BC`; return fr && a < 1000 ? `an ${Math.round(a)}` : a < 1000 ? `AD ${Math.round(a)}` : `${Math.round(a)}`;
}
const noms = $('#noms'), etiquettes = []; for (let i = 0; i < 3; i++) { const d = document.createElement('div'); d.className = 'lieu'; d.innerHTML = '<i></i><b></b>'; noms.append(d); etiquettes.push(d); }
let dernier = '';
function textes(e) {
  const pl = e.m.type === 'plan', p = e.p, l = etat.langue, d = DECOR[e.vers && e.masque > .5 ? e.vers : e.mat], ent = pl ? doux(.7, 1.2, e.u * p.duree) * (1 - doux(p.duree - .35, p.duree, e.u * p.duree)) : 0; document.body.classList.toggle('sombre', d.clair || (e.espace || 0) > .5); const mat = e.vers && e.masque > .5 ? e.vers : e.mat; if (document.body.dataset.matiere !== mat) document.body.dataset.matiere = mat;
  const cle = p.id + l + pl; if (cle !== dernier) { dernier = cle; $('#phrase').textContent = p.texte[l]; $('#compteur').hidden = !p.compteur; if (p.compteur) $('#compteur span').textContent = p.compteur.unite[l]; etiquettes.forEach((x, i) => { const q = pl && p.lieux?.[i]; x.hidden = !q; if (q) x.lastChild.textContent = q[l]; }); if (e.m.type === 'passage') { const c = F.chapitres[p.chapitre]; $('#numero').textContent = c.id.replace(/^0/, ''); $('#nom').textContent = c.titre[l]; } }
  $('#date').textContent = dateEcrite(e.annee); $('#phrase').style.opacity = ent; $('#phrase').style.transform = `translateY(${(1 - ent) * 8}px)`; if (p.compteur) { const g = doux(.10, .42, e.u); $('#compteur b').textContent = nf().format(+(p.compteur.valeur * g).toFixed(Math.abs(p.compteur.valeur) < 100 && p.compteur.valeur % 1 ? 1 : 0)); $('#compteur').style.opacity = ent; }
  const pa = e.m.type === 'passage' ? doux(.12, .34, e.u) * (1 - doux(.80, .98, e.u)) : 0; $('#titre').style.opacity = etat.libre ? 0 : pa; $('#legende').style.opacity = etat.libre ? 1 : e.m.type === 'passage' ? 1 - doux(.02, .2, e.u) * (1 - doux(.86, 1, e.u)) : 1;
  const W = toile.clientWidth, H = toile.clientHeight, bas = $('#legende').getBoundingClientRect().top - 10; const poses = []; etiquettes.forEach((x, i) => { const q = pl && p.lieux?.[i]; if (!q) return; const P = vecteur(q.ancien?.[0] ?? q.lat, q.ancien?.[1] ?? q.lon), vu = P.dot(camera.position) > 1.02 && U.uAlt.value < 90000; v3.copy(P).multiplyScalar(1.004).project(camera); const X = (v3.x + 1) / 2 * W, Y = (1 - v3.y) / 2 * H, lg = x.lastChild.offsetWidth + 14; let g = X > W - lg - 10, dy = 0; const gene = (h, w) => poses.some((o) => Math.abs(o[1] - (Y + w)) < 27 && (h ? X - lg : X) < o[0] + o[2] && (h ? X : X + lg) > o[0]); if (gene(g, 0)) { if (!gene(!g, 0) && X - lg > 6 && X + lg < W - 6) g = !g; else dy = poses.some((o) => o[1] > Y) ? -30 : 30; } poses.push([g ? X - lg : X, Y + dy, lg]); x.classList.toggle('gauche', g); x.lastChild.style.marginTop = dy + 'px'; x.style.transform = `translate(${X}px,${Y}px)`; x.style.opacity = vu && Y > 60 && Y < bas && X > 8 && X < W - 8 ? (etat.libre ? 1 : ent) : 0; });
}
const frise = $('#frise'); F.chapitres.forEach((c, k) => { const b = document.createElement('button'); b.type = 'button'; b.style.flexGrow = c.fin - c.debut; b.innerHTML = '<i></i>'; b.dataset.k = k; frise.append(b); });
const barres = [...frise.children];
function majFrise() { barres.forEach((b, k) => { const c = F.chapitres[k]; b.firstChild.style.transform = `scaleX(${borne((etat.t - c.debut) / (c.fin - c.debut), 0, 1)})`; b.classList.toggle('ici', etat.t >= c.debut && etat.t < c.fin); b.title = c.titre[etat.langue]; b.setAttribute('aria-label', `${+c.id}. ${c.titre[etat.langue]}`); }); }

/* ---------- Boucle ---------- */
let W = 0, H = 0, finesse = 1, lent = 0, entree = document.body.classList.contains('parti') ? 0 : 1;
// La Terre laisse la place au texte : plus haut sur téléphone, à droite sur ordinateur, et davantage à l'accueil
function cadrer() { const large = W > 900; camera.setViewOffset(W, H, large ? -W * lerp(.14, .21, entree) : 0, large ? H * lerp(.02, .05, entree) : H * lerp(.085, .185, entree), W, H); camera.updateProjectionMatrix(); }
function taille() { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2) * finesse; U.uDpr.value = d; moteur.setPixelRatio(d); moteur.setSize(W, H, false); const min = 38 * Math.PI / 180, r = W / H; camera.fov = Math.min(66, (r >= 1 ? min : 2 * Math.atan(Math.tan(min / 2) / r)) * 180 / Math.PI); camera.aspect = r; cadrer(); fond.material.uniforms.taille.value.set(W * d, H * d); }
export function dessiner() {
  if (etat.fige && entree && document.body.classList.contains('parti')) { entree = 0; cadrer(); }
  pas++; const e = calculer(etat.t); if (etat.libre) { const l = etat.libre, r = etat.retour; e.oeil = r ? entre(l, { ...e.oeil, lat: Math.asin(e.oeil.P.y) * 180 / Math.PI, lon: Math.atan2(-e.oeil.P.z, e.oeil.P.x) * 180 / Math.PI }, doux(0, 1, r.u), 0) : { ...l, P: vecteur(l.lat, l.lon) }; }
  appliquer(e); camera.updateMatrixWorld(); U.uOeil.value.copy(camera.position); fond.material.uniforms.inv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); { const v = camera.position.clone().sub(e.oeil.P).normalize(), dr = new T.Vector3().crossVectors(camera.up, v).normalize(); lumiere.position.copy(v).multiplyScalar(.78).addScaledVector(camera.up, .55).addScaledVector(dr, -.62).multiplyScalar(6); }
  moteur.clear(); moteur.render(scene, camera); textes(e); majFrise(); return e;
}
let avant = performance.now(), prevu = -1;
function boucle(n) {
  requestAnimationFrame(boucle); const dt = Math.min(.1, (n - avant) / 1000); avant = n; if (etat.fige) return; U.uT.value += dt; const vise = document.body.classList.contains('parti') ? 0 : 1; if (Math.abs(entree - vise) > .002) { entree += (vise - entree) * Math.min(1, dt * 3.2); cadrer(); }
  if (etat.retour) { etat.retour.u += dt / 1.1; if (etat.retour.u >= 1) { etat.libre = etat.retour = null; document.body.classList.remove('libre'); lire(true); } }
  const i = plans.indexOf(morceauA(etat.t).plan || morceauA(etat.t).apres); if (i !== prevu) { prevu = i; const suivant = plans[i].chapitre + 1; if (F.paquets && suivant < F.chapitres.length) paquet(suivant).catch(() => {}); precharger(i).then(() => precharger(i + 1)).then(() => precharger(i + 2)); menage(); if (document.body.classList.contains('parti')) noter(plans[i].id); }
  // On attend les images du plan plutôt que de montrer une Terre vide
  const manque = besoins(plans[i]).some((x) => !cache.get(x)?.tex && !x.startsWith('gros')); document.body.classList.toggle('attend', manque); if (etat.joue && !manque && !etat.libre) { etat.t = Math.min(total - .01, etat.t + dt * etat.vitesse); if (etat.t >= total - .02) { lire(false); noter(null); } }
  dessiner(); if (dt > 1 / 28) lent++; else lent = Math.max(0, lent - .5); if (lent > 40 && finesse > .55) { finesse *= .8; lent = 0; taille(); }
}
// L'écran reste allumé pendant le film, si le navigateur le permet
let veille = null; const dit = ([fr, en]) => (etat.langue === 'fr' ? fr : en);
async function veiller(v) { try { if (v && !veille && !document.hidden) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } else if (!v && veille) await veille.release(); } catch { veille = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) veiller(etat.joue); });
export function lire(v) { etat.joue = v; document.body.classList.toggle('joue', v); $('#lire').setAttribute('aria-label', dit(v ? ['Mettre en pause', 'Pause'] : ['Lire', 'Play'])); if (v && etat.t >= total - .05) etat.t = 0; veiller(v); }
export function aller(t) { etat.t = borne(t, 0, total - .01); etat.libre = etat.retour = null; document.body.classList.remove('libre'); }
const chapitreIci = () => F.chapitres.findIndex((c) => etat.t < c.fin);

/* ---------- Gestes ---------- */
const doigts = new Map(); let ecart = 0, bouge = 0;
function prendre() { if (etat.libre && !etat.retour) return; const e = calculer(etat.t), P = e.oeil.P; etat.libre = { lat: Math.asin(P.y) * 180 / Math.PI, lon: Math.atan2(-P.z, P.x) * 180 / Math.PI, altitude: e.oeil.altitude, inclinaison: e.oeil.inclinaison, azimut: e.oeil.azimut }; etat.retour = null; lire(false); document.body.classList.add('libre'); }
toile.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); toile.setPointerCapture(e.pointerId); bouge = 0; if (doigts.size === 2) { const [a, b] = [...doigts.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
toile.addEventListener('pointermove', (e) => { const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; bouge += Math.abs(dx) + Math.abs(dy); if (bouge < 6) return; prendre(); const l = etat.libre; doigts.set(e.pointerId, [e.clientX, e.clientY]);
  if (doigts.size === 1) { const k = Math.min(70, l.altitude / RAYON * 46) / Math.min(W, H) * 1.5, a = l.azimut * Math.PI / 180; const x = -dx * Math.cos(a) + dy * Math.sin(a), y = dy * Math.cos(a) + dx * Math.sin(a); l.lon += x * k / Math.max(.25, Math.cos(l.lat * Math.PI / 180)); l.lat = borne(l.lat + y * k, -85, 85); }
  else { const [a, b] = [...doigts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart > 0) l.altitude = borne(l.altitude * ecart / n, 450, 40000); ecart = n; l.inclinaison = borne(l.inclinaison - dy * .06, 0, 70); } });
const lache = (e) => { if (doigts.delete(e.pointerId) && bouge < 6 && e.type === 'pointerup' && !etat.libre) lire(!etat.joue); ecart = 0; }; toile.addEventListener('pointerup', lache); toile.addEventListener('pointercancel', lache);
toile.addEventListener('wheel', (e) => { e.preventDefault(); prendre(); etat.libre.altitude = borne(etat.libre.altitude * Math.exp(e.deltaY * .0012), 450, 40000); }, { passive: false });
$('#lire').onclick = () => (etat.libre ? (etat.retour = { u: 0 }) : lire(!etat.joue)); $('#reprendre').onclick = () => { etat.retour = { u: 0 }; };
$('#avant').onclick = () => { const k = chapitreIci(), c = F.chapitres[k]; aller(etat.t - c.debut > 4 ? c.debut : F.chapitres[Math.max(0, k - 1)].debut); }; $('#apres').onclick = () => { const k = chapitreIci(); aller(F.chapitres[Math.min(F.chapitres.length - 1, k + 1)].debut); };
$('#langue').onclick = () => { etat.langue = etat.langue === 'fr' ? 'en' : 'fr'; langue(); noter(); }; $('#vitesse').onclick = () => { etat.vitesse = etat.vitesse === 1 ? 1.5 : etat.vitesse === 1.5 ? 2 : 1; ecrireVitesse(); }; const ecrireVitesse = () => { $('#vitesse').textContent = '× ' + etat.vitesse.toLocaleString(etat.langue === 'fr' ? 'fr-FR' : 'en-GB'); };
function langue() { document.documentElement.lang = etat.langue; $('#langue').textContent = etat.langue === 'fr' ? 'EN' : 'FR'; document.querySelectorAll('[data-fr]').forEach((x) => { x.textContent = x.dataset[etat.langue]; }); dernier = '';
  for (const [s, x] of [['#avant', ['Chapitre précédent', 'Previous chapter']], ['#apres', ['Chapitre suivant', 'Next chapter']], ['#frise', ['Les 13 chapitres', 'The 13 chapters']], ['#vitesse', ['Vitesse', 'Speed']], ['#langue', ['English', 'Français']], ['#plein', ['Plein écran', 'Full screen']], ['#marque', ['Chapitres et sources', 'Chapters and sources']], ['#fermer', ['Fermer', 'Close']], ['#lire', etat.joue ? ['Mettre en pause', 'Pause'] : ['Lire', 'Play']]]) $(s).setAttribute('aria-label', dit(x));
  ecrireVitesse(); boutons(); garnir(); }
let tire = false; const surFrise = (e) => { const x = e.clientX; for (const b of barres) { const r = b.getBoundingClientRect(); if (x <= r.right || b === barres.at(-1)) { const c = F.chapitres[+b.dataset.k]; aller(lerp(c.debut, c.fin - .05, borne((x - r.left) / r.width, 0, 1))); return; } } };
frise.addEventListener('pointerdown', (e) => { tire = true; frise.setPointerCapture(e.pointerId); surFrise(e); }); frise.addEventListener('pointermove', (e) => tire && surFrise(e)); frise.addEventListener('pointerup', () => { tire = false; });
addEventListener('keydown', (e) => { if (menu.open || !document.body.classList.contains('parti')) return; if (e.code === 'Space') { e.preventDefault(); $('#lire').click(); } else if (e.key === 'ArrowRight') { const p = plans.find((x) => x.debut > etat.t + .05); if (p) aller(p.debut); } else if (e.key === 'ArrowLeft') { const p = [...plans].reverse().find((x) => x.debut < etat.t - 1); aller(p ? p.debut : 0); } });

/* ---------- Accueil, chapitres, reprise ---------- */
const CLE = 'depuis-toujours', memoire = (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } })();
function noter(plan = memoire.plan) { memoire.plan = plan; memoire.langue = etat.langue; try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch { /* rien à garder */ } }
// Choix : on propose de reprendre à partir du troisième plan
const reprise = plans.slice(2).find((p) => p.id === memoire.plan) || null; if (memoire.langue) etat.langue = memoire.langue;
function boutons() { const pret = document.body.classList.contains('pret'); $('#demarrer').disabled = !pret; $('#demarrer span').textContent = !pret ? dit(['Chargement…', 'Loading…']) : reprise ? dit([`Reprendre au chapitre ${reprise.chapitre + 1}`, `Resume at chapter ${reprise.chapitre + 1}`]) : dit(['Regarder', 'Watch']); $('#depart').hidden = !pret || !reprise; }
function partir(t) { document.body.classList.add('parti'); if (t != null) aller(t); lire(true); }
$('#demarrer').onclick = () => partir(reprise ? reprise.debut : null); $('#depart').onclick = () => partir(0);
const menu = $('#menu'); let jouait = false;
// « 4,54 milliards → 540 millions d'années » plutôt que deux fois « d'années »
const periodeEcrite = (c) => { const [a, b] = c.periode.map((x) => dateEcrite(x).replace(/^(il y a|vers|around) /, '')), fin = / (d'années|years ago)$/; return [(fin.test(b) ? a.replace(fin, '') : a) + ' →', b]; };
function garnir() {
  const liste = $('#chapitres'); if (!liste.children.length && !menu.open) return;
  if (!liste.children.length) F.chapitres.forEach((c, k) => { const b = document.createElement('button'), d = DECOR[c.matiere]; b.type = 'button'; b.className = 'chapitre' + (d.clair ? ' clair' : ''); b.innerHTML = '<b></b><small><span></span> <span></span></small>'; b.firstChild.style.fontFamily = `${c.matiere}, serif`; b.firstChild.style.fontSize = `${{ magma: 18, argile: 20, mosaique: 21 }[c.matiere] || 22}px`; b.style.setProperty('--fond', d.fond[0]); b.onclick = () => { jouait = false; menu.close(); partir(c.debut); }; liste.append(b); source(`bande_${c.id}.webp`).then((u) => { b.style.backgroundImage = `linear-gradient(90deg, var(--fond) 44%, transparent 80%), url("${u}")`; }).catch(() => {}); });
  [...liste.children].forEach((b, k) => { const c = F.chapitres[k]; b.firstChild.textContent = `${k + 1}. ${c.titre[etat.langue]}`; periodeEcrite(c).forEach((x, i) => { b.lastChild.children[i].textContent = x; }); if (document.body.classList.contains('parti') && k === chapitreIci()) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
}
function ouvrir(ou) { jouait = etat.joue; lire(false); menu.showModal(); garnir(); menu.scrollTop = 0; if (ou) $(ou).scrollIntoView(); else menu.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); }
$('#marque').onclick = () => ouvrir(); $('#voirChapitres').onclick = () => ouvrir(); $('#voirSources').onclick = () => ouvrir('#sources'); $('#fermer').onclick = () => menu.close();
menu.addEventListener('close', () => { if (jouait) lire(true); jouait = false; }); menu.addEventListener('click', (e) => { if (e.target === menu) menu.close(); });
$('#plein').hidden = !document.fullscreenEnabled; $('#plein').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); };
$('#frise').addEventListener('pointerdown', () => document.body.classList.add('parti'));
addEventListener('resize', taille); addEventListener('orientationchange', taille);

langue(); taille(); const saut = /plan-(\d\d-\d+)/.exec(location.hash), saute = /chapitre-(\d+)/.exec(location.hash); if (saut) { const p = plans.find((x) => x.id === saut[1]); if (p) { etat.t = p.debut + p.duree * .6; document.body.classList.add('parti'); } } else if (saute && F.chapitres[saute[1] - 1]) { etat.t = F.chapitres[saute[1] - 1].debut; document.body.classList.add('parti'); }
await precharger(Math.max(0, plans.indexOf(morceauA(etat.t).plan || morceauA(etat.t).apres))); document.body.classList.add('pret'); boutons(); requestAnimationFrame(boucle);
globalThis.film = { etat, plans, morceaux, total, F, U, dessiner, aller, lire, precharger, cache, camera, calculer, moteur, taille, scene, objets };

// Ce que montre le globe à une date : royaumes, colonies, drapeaux, Sahara vert, liens avec le monde.
import * as G from './globe.js';
const { T, U, borne, lerp, doux, vers, BASE } = G;
export let A = null, CODES = []; export const etat = { a: 2026, pays: 0 };
const PUISSANCES = { fr: '#4f86d9', uk: '#d85f7c', pt: '#4ba56a', be: '#8a68c9', de: '#626d78', it: '#2fa7a4', es: '#ee8a3c', za: '#a8693a', et: '#a8693a', sd: '#a8693a' };
export const NOMS_P = { fr: ['la France', 'France'], uk: ['le Royaume-Uni', 'the United Kingdom'], pt: ['le Portugal', 'Portugal'], be: ['la Belgique', 'Belgium'], de: ["l'Allemagne", 'Germany'], it: ["l'Italie", 'Italy'], es: ["l'Espagne", 'Spain'], za: ["l'Afrique du Sud", 'South Africa'], et: ["l'Éthiopie", 'Ethiopia'], sd: ['le Soudan', 'Sudan'] };
export const couleurPuissance = (p) => PUISSANCES[p];
const TEINTES = ['#0f6e6a', '#3d47ad', '#c0304f', '#7a3b97', '#1f6fb8', '#b2471c', '#2c7d43', '#8f2f5f', '#14594f', '#a03a7a']; const HEX = (h) => new T.Color(h);
export const GENRES = { depart: ['#2f9e44', ['Peuplement', 'Migrations']], commerce: ['#1c7ed6', ['Commerce', 'Trade']], foi: ['#7048c8', ['Religion et idées', 'Religion and ideas']], idees: ['#7048c8', ['Religion et idées', 'Religion and ideas']], traite: ['#15181b', ['Traite', 'Slave trade']], retour: ['#2f9e44', ['Retours', 'Returns']], empire: ['#d9480f', ['Colonisation', 'Colonisation']], guerre: ['#c92a2a', ['Guerre', 'War']], aujourdhui: ['#0b8a7a', ["Aujourd'hui", 'Today']] };

/* ---------- Les royaumes, peints sur le relief ---------- */
const TL = 1504, TH = 1344, k = document.createElement('canvas'); k.width = TL; k.height = TH; const x = k.getContext('2d'), k2 = document.createElement('canvas'); k2.width = TL; k2.height = TH; const x2 = k2.getContext('2d'); const tT = new T.CanvasTexture(k); tT.flipY = false; tT.colorSpace = T.NoColorSpace; tT.minFilter = T.LinearFilter; tT.generateMipmaps = false; tT.premultiplyAlpha = true;
let signature = ''; export const teinteDe = (id) => TEINTES[A.royaumes.findIndex((r) => r[0] === id) % TEINTES.length];
export const actifs = (a) => A.royaumes.filter((r) => r[3] <= a && a <= r[4]);
const g01 = x2.createRadialGradient(0, 0, .90, 0, 0, 1); g01.addColorStop(0, '#000'); g01.addColorStop(1, 'rgba(0,0,0,0)');
// Entre deux cercles voisins, on remplit le passage : la zone fait une seule forme
const lisser = (l) => { const s = [...l]; for (let i = 1; i < l.length; i++) { let m = 0, w = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot((l[i][0] - l[j][0]) * 111, (l[i][1] - l[j][1]) * 111 * Math.cos(l[i][0] * G.rad)); if (d < w) { w = d; m = j; } } if (w < (l[i][2] + l[m][2]) * 1.45) for (let q = 1; q < 14; q++) s.push([0, 1, 2].map((k) => lerp(l[m][k], l[i][k], q / 14) * (k === 2 ? 1 - .10 * Math.sin(Math.PI * q / 14) : 1))); } return s; };
function peindre(a, accent) {
  const l = actifs(a).sort((p, q) => q[9].reduce((s, t) => s + t[2] ** 2, 0) - p[9].reduce((s, t) => s + t[2] ** 2, 0)), s = l.map((r) => r[0]).join() + '|' + accent.join(); if (s === signature) return; signature = s; x.clearRect(0, 0, TL, TH); const [o, , , no] = G.GLOBE.bornes, d = 16;
  for (const r of l) { x2.clearRect(0, 0, TL, TH); for (const [la, lo, km] of lisser(r[9])) { const ry = km / 111.32 * d, rx = ry / Math.cos(la * G.rad), cx = (lo - o) * d, cy = (no - la) * d; x2.save(); x2.translate(cx, cy); x2.scale(rx, ry); x2.fillStyle = g01; x2.fillRect(-1.1, -1.1, 2.2, 2.2); x2.restore(); } x2.globalCompositeOperation = 'source-in'; x2.fillStyle = teinteDe(r[0]); x2.fillRect(0, 0, TL, TH); x2.globalCompositeOperation = 'source-over'; x.globalAlpha = !accent.length || accent.includes(r[0]) ? .70 : .46; x.drawImage(k2, 0, 0); }
  x.globalAlpha = 1; tT.needsUpdate = true;
}

/* ---------- Les liens : des arcs qui avancent ---------- */
const arcs = new Map(), groupe = new T.Group(); G.scene.add(groupe);
function arc(l) {
  const P = l[4].map(([la, lo]) => vers(la, lo)), S = [], n = 26; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let q = 0; q < n; q++) { const t = q / n, t2 = t * t, t3 = t2 * t; S.push(new T.Vector3().addScaledVector(p0, -.5 * t3 + t2 - .5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + .5 * t).addScaledVector(p3, .5 * t3 - .5 * t2).normalize()); } } S.push(P.at(-1).clone());
  let L = 0; const D = [0]; for (let i = 1; i < S.length; i++) D.push(L += S[i].distanceTo(S[i - 1])); const h = Math.min(.055, L * .06); S.forEach((p, i) => p.multiplyScalar(1 + BASE + .006 + Math.sin(Math.PI * D[i] / L) * h));
  const p = [], t = [], u = [], c = [], I = []; S.forEach((q, i) => { const d = S[Math.min(S.length - 1, i + 1)].clone().sub(S[Math.max(0, i - 1)]).normalize(); for (const s of [-1, 1]) { p.push(q.x, q.y, q.z); t.push(d.x, d.y, d.z); u.push(D[i]); c.push(s); } if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('t', new T.Float32BufferAttribute(t, 3)); g.setAttribute('u', new T.Float32BufferAttribute(u, 1)); g.setAttribute('c', new T.Float32BufferAttribute(c, 1)); g.setIndex(I);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uPx: U.uPx, uT: U.uT, uW: { value: 3.4 }, uC: { value: HEX(PUISSANCES[/^empire-(..)/.exec(l[0])?.[1]] || GENRES[l[1]][0]) }, uN: { value: 0 }, uL: { value: L }, uO: { value: 1 } }, vertexShader: 'attribute vec3 t; attribute float u, c; uniform float uPx, uW; varying float vU, vC; void main(){ vU = u; vC = c; vec3 v = normalize(cameraPosition - position), s = normalize(cross(t, v)); gl_Position = projectionMatrix * viewMatrix * vec4(position + s * c * uPx * uW, 1.); }', fragmentShader: 'precision highp float; varying float vU, vC; uniform float uT, uN, uL, uPx, uO; uniform vec3 uC; void main(){ if (vU > uN * uL) discard; float b = 1. - smoothstep(.55, 1., abs(vC)), d = fract(vU / (uPx * 46.) - uT * 1.1), p = smoothstep(.62, .98, d); vec3 c = mix(uC, vec3(1.), p * .75); float bout = smoothstep(uPx * 26., 0., uN * uL - vU) * step(uN, .999); c = mix(c, vec3(1.), bout); gl_FragColor = vec4(c, b * uO); }' })); m.frustumCulled = false; m.renderOrder = 6; groupe.add(m); return { m, u: m.material.uniforms, but: 0, l };
}
export function montrerLiens(ids) { for (const [i, z] of arcs) z.but = ids.includes(i) ? 1 : 0; for (const i of ids) if (!arcs.has(i)) { const l = A.liens.find((q) => q[0] === i); if (l) { arcs.set(i, arc(l)); arcs.get(i).but = 1; } } for (const [i, z] of arcs) if (ids.includes(i)) z.u.uW.value = ids.length > 8 ? 2.3 : 3.2; }

/* ---------- Les drapeaux ---------- */
let drapeaux = null; const pousse = new Float32Array(55), voulu = new Float32Array(55);
async function planter() {
  const im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = './donnees/drapeaux.webp'; }), n = CODES.length, g = new T.BufferGeometry(), P = [], Uv = [], I = [], q = 9, m = 3;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= q; i++) { P.push(i / q * 1.2, 1.05 + j / m * .9, 0); Uv.push(i / q, 1 - j / m); } for (let j = 0; j < m; j++) for (let i = 0; i < q; i++) { const a = j * (q + 1) + i; I.push(a, a + 1, a + q + 1, a + 1, a + q + 2, a + q + 1); }
  const b = P.length / 3; for (const [xx, y] of [[-.045, 0], [.045, 0], [-.045, 2.02], [.045, 2.02]]) { P.push(xx, y, .002); Uv.push(-1, -1); } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); g.setIndex(I); const ou = new Float32Array(n * 3), no = new Float32Array(n), t = new T.InstancedBufferAttribute(new Float32Array(n), 1); CODES.forEach((c, i) => { const [, , la, lo] = A.pays[c].cap, v = vers(la, lo, 1 + BASE + G.lireRelief(la, lo) * .012); ou.set([v.x, v.y, v.z], i * 3); no[i] = i; }); g.setAttribute('ou', new T.InstancedBufferAttribute(ou, 3)); g.setAttribute('no', new T.InstancedBufferAttribute(no, 1)); g.setAttribute('gr', t);
  drapeaux = new T.InstancedMesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: G.texture(im) }, uPx: U.uPx, uT: U.uT, uTaille: { value: 11 } }, vertexShader: 'attribute vec3 ou; attribute float no, gr; uniform float uPx, uT, uTaille; varying vec2 v; varying float n, l; void main(){ v = uv; n = no; vec3 h = normalize(ou), d = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])); d = normalize(d - h * dot(d, h)); vec3 f = cross(d, h); float w = uv.x < 0. ? 0. : sin(position.x * 5. - uT * 5. + no) * .09 * position.x; l = 1. + (uv.x < 0. ? 0. : cos(position.x * 5. - uT * 5. + no) * .16); float s = uTaille * uPx * gr; vec3 p = ou + (d * position.x + mix(h, normalize(cameraMatrix()), 0.) * position.y + f * w) * s; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }'.replace('mix(h, normalize(cameraMatrix()), 0.)', 'normalize(h * .55 + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * .75)'), fragmentShader: 'precision highp float; uniform sampler2D t; varying vec2 v; varying float n, l; void main(){ if (v.x < 0.) { gl_FragColor = vec4(.16, .13, .12, 1.); return; } vec2 c = vec2(mod(n + .01, 10.) - fract(n + .01) , floor(n / 10. + .001)); vec2 q = (floor(c + .5) + clamp(v, .02, .98)) / vec2(10., 6.); gl_FragColor = vec4(texture2D(t, q).rgb * l, 1.); }' }), n); drapeaux.frustumCulled = false; drapeaux.renderOrder = 5; G.scene.add(drapeaux);
}
export function montrerDrapeaux(codes, taille = 11) { CODES.forEach((c, i) => { voulu[i] = codes === true || codes?.includes?.(c) ? 1 : 0; }); if (drapeaux) drapeaux.material.uniforms.uTaille.value = taille; }

/* ---------- Une date ---------- */
export const libreEn = (c) => { const d = A.pays[c].etapes.find((e) => e[0] === 'libre')[1]; return +d.slice(0, 4) + (d.length > 4 ? (+d.slice(5, 7) - 1) / 12 : 0); };
const cibles = new Float32Array(64 * 4); let vert = 0, nature = 0;
export const tenuPar = (c, a) => { const l = c === 'EH' ? A.eh : A.pays[c]?.col || []; let p = null; for (const [q, d, f] of l) if (a >= d && a < f) p = q; return p; };
// a : année ; options : accent (royaumes à mettre en avant), royaumes (les montrer ou non), colonies, drapeaux
export function dater(a, { accent = [], royaumes = true, colonies = true, drapeaux: dr = false, taille, nature: na } = {}) {
  etat.a = a; const ma = a < -1e6 ? -a / 1e6 : 0; G.reculer(ma); peindre(a, accent); U.uTaches.value = royaumes ? 1 : 0; vert = a < -20000 ? 0 : borne((a + 11500) / 2000, 0, 1) * borne((-3000 - a) / 2200, 0, 1); nature = na ?? (a < -3500 && a > -20000 ? 1 : 0);
  CODES.concat('EH').forEach((c, i) => { const o = (i + 1) * 4, p = colonies ? tenuPar(c, a) : null; if (p) { const h = HEX(PUISSANCES[p]); cibles[o] = h.r; cibles[o + 1] = h.g; cibles[o + 2] = h.b; cibles[o + 3] = .80; } else cibles[o + 3] = 0; });
  montrerDrapeaux(dr === 'libres' ? CODES.filter((c) => libreEn(c) <= a && libreEn(c) > 1900 && !tenuPar(c, a)) : dr || [], taille);
}
export function choisir(c) { etat.pays = c ? CODES.indexOf(c) + 1 : 0; U.uChoisi.value = etat.pays; }
export const allumer = (l) => { for (const [c, h, al] of l) { const o = (CODES.indexOf(c) + 1) * 4, q = HEX(h); cibles[o] = q.r; cibles[o + 1] = q.g; cibles[o + 2] = q.b; cibles[o + 3] = al; } };
export async function preparer() { A = await fetch('./donnees/afrique.json').then((r) => r.json()); CODES = Object.keys(A.pays); U.tTaches.value = tT; await planter(); }
export function avancer(dt, vif) {
  const q = vif ? 1 : 1 - Math.exp(-dt * 5); U.uT.value += dt; U.uVert.value += (vert - U.uVert.value) * q; U.uNature.value += (nature - U.uNature.value) * q; U.uLacs.value = U.uVert.value; let bouge = false; for (let i = 0; i < 256; i++) { const but = cibles[i], ici = G.couleurs[i]; if (Math.abs(but - ici) > .002) { G.couleurs[i] = i % 4 === 3 || G.couleurs[i - i % 4 + 3] > .02 ? lerp(ici, but, q) : but; bouge = true; } } if (bouge) G.peindre();
  for (const [i, z] of arcs) { const n = z.u.uN, o = z.u.uO; if (z.but) { o.value = 1; n.value = vif ? 1 : Math.min(1, n.value + dt / Math.max(1.1, z.u.uL.value * 1.3)); } else o.value = Math.max(0, o.value - dt * 3); z.m.visible = o.value > 0; if (!z.but && o.value <= 0) { n.value = 0; } }
  if (drapeaux) { const g = drapeaux.geometry.attributes.gr; let b = false; for (let i = 0; i < CODES.length; i++) { const d = voulu[i] - pousse[i]; if (Math.abs(d) > .003) { pousse[i] += d * (vif ? 1 : 1 - Math.exp(-dt * 6)); b = true; } else pousse[i] = voulu[i]; g.array[i] = pousse[i]; } if (b) g.needsUpdate = true; drapeaux.visible = pousse.some((v) => v > .01); }
}
// Le bout d'un lien qui est hors d'Afrique ; à défaut, l'arrivée
export const bout = (l) => { const p = l[4], a = p[0], b = p.at(-1), hors = (q) => !G.lirePays(q[0], q[1]); return hors(b) || !hors(a) ? b : a; };

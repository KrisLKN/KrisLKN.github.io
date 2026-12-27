// Le massif : le temps va de gauche à droite, chaque ligne est un département, l'altitude est son taux de chômage.
// Devant, une tranche découpée montre un seul profil : celui du département choisi, ou celui de la France.
import * as T from '../commun/three.js';
import { ecran, borner, glisser, projeter, ecrire, accrocher, limites, mouvement, rayon } from '../commun/scene.js';
import { lineaire, hexa } from '../commun/outils.js';

const LONG = 3.3, PROF = 1.62, ALT = 0.072, SUB = 3, TRANCHE = 0.17, ECART = 0.16, TUBE = 0.0125, FACES = 7;
/** L'échelle des altitudes, comme sur une carte : du vert des vallées à la neige. */
export const PALIERS = [[4, '#7fb368'], [6, '#adcb80'], [8, '#e9dc99'], [10, '#dcae72'], [12, '#bd8354'], [14, '#9c6746'], [15.4, '#f8f5f1']];

export function creerRelief({ lignes, n, annee }) {
  const R = lignes.length, N = (R - 1) * SUB + 1, groupe = new T.Group(), x = (q) => (q / (n - 1) - 0.5) * LONG, z = (r) => PROF / 2 - (r / (N - 1)) * PROF, avant = PROF / 2 + ECART;
  const coupe = { value: LONG }, H = new Float32Array(N * n);
  // Entre deux départements, une courbe douce ; sur la ligne d'un département, le chiffre exact.
  for (let r = 0; r < N; r++) { const a = Math.min(R - 2, Math.floor(r / SUB)), t = r / SUB - a, L = (i) => lignes[borner(i, 0, R - 1)]; for (let q = 0; q < n; q++) { const p0 = L(a - 1)[q], p1 = L(a)[q], p2 = L(a + 1)[q], p3 = L(a + 2)[q]; H[r * n + q] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); } }
  const palette = new T.DataTexture(new Uint8Array(256 * 4), 256, 1); { const l = PALIERS.map(([v, h]) => [v, lineaire(hexa(h))]); for (let i = 0; i < 256; i++) { const v = (i / 255) * 32; let c = l.at(-1)[1]; if (v <= l[0][0]) c = l[0][1]; else for (let k = 1; k < l.length; k++) if (v <= l[k][0]) { const t = (v - l[k - 1][0]) / (l[k][0] - l[k - 1][0]); c = l[k - 1][1].map((a, j) => a + (l[k][1][j] - a) * t); break; } palette.image.data.set([...c.map((a) => Math.round(Math.sqrt(a) * 255)), 255], i * 4); } Object.assign(palette, { magFilter: T.LinearFilter, minFilter: T.LinearFilter, needsUpdate: true }); }

  /** Une matière qui se colore selon l'altitude et trace ses courbes de niveau. mur : paroi du bloc, un peu plus sombre. */
  function matiere(mur) {
    const m = new T.MeshStandardMaterial({ roughness: 0.94, envMapIntensity: 0.3, side: T.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { palette: { value: palette }, coupe }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTaux, vX;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTaux = position.y / ${ALT.toFixed(4)}; vX = position.x;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D palette; uniform float coupe; varying float vTaux, vX;').replace('#include <color_fragment>', `
        if (vX > coupe) discard;
        vec3 sol = texture2D(palette, vec2(vTaux / 32. * (255. / 256.) + .5 / 256., .5)).rgb; sol *= sol;
        float pente = max(fwidth(vTaux), 1e-4), fine = abs(fract(vTaux - .5) - .5) / pente, forte = abs(fract(vTaux / 5. - .5) - .5) * 5. / pente;
        float trait = max((1. - smoothstep(.4, 1.3, fine)) * .3 * smoothstep(.42, .12, pente), (1. - smoothstep(.9, 1.9, forte)) * .62);
        diffuseColor.rgb = mix(sol${mur ? ' * .74' : ''}, vec3(.16, .075, .035), trait * ${mur ? '.6' : '1.'});`);
    }; return m;
  }
  const profondeur = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.coupe = coupe; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX = position.x;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float coupe; varying float vX;').replace('void main() {', 'void main() {\nif (vX > coupe) discard;'); }; return m; };
  const bande = (points, mat, nom, sens) => { const g = new T.BufferGeometry(), p = new Float32Array(points * 6), no = new Float32Array(points * 6), i = []; for (let k = 0; k < points; k++) { no.set([...sens, ...sens], k * 6); if (k) i.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(no, 3)); g.setIndex(i); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = profondeur(); m.name = nom; groupe.add(m); return m; };
  const poser = (m, k, x0, y0, z0, y1, z1 = z0) => { const p = m.geometry.attributes.position.array; p.set([x0, y0, z0, x0, y1, z1], k * 6); };

  let massif, face, dos, gauche, tranche = {}, sentier, balise, ligne; const profil = new Float32Array(n), but = new Float32Array(n); let bouge = true, temps = 0, vu = 0, rangee = -1, nom = '';

  function creer() {
    const pos = new Float32Array(N * n * 3), nor = new Float32Array(N * n * 3), i = new Uint32Array((N - 1) * (n - 1) * 6), dx = LONG / (n - 1), dz = PROF / (N - 1); let k = 0;
    for (let r = 0; r < N; r++) for (let q = 0; q < n; q++) { const o = (r * n + q) * 3, h = (a, b) => H[borner(a, 0, N - 1) * n + borner(b, 0, n - 1)] * ALT, gx = (h(r, q + 1) - h(r, q - 1)) / (2 * dx), gz = -(h(r + 1, q) - h(r - 1, q)) / (2 * dz), l = Math.hypot(gx, 1, gz); pos.set([x(q), h(r, q), z(r)], o); nor.set([-gx / l, 1 / l, -gz / l], o); if (r && q) { const a = r * n + q, b = a - 1, c = a - n, d = c - 1; i.set([d, c, b, b, c, a], k); k += 6; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(new T.BufferAttribute(i, 1)); massif = new T.Mesh(g, matiere(false)); massif.customDepthMaterial = profondeur(); massif.castShadow = massif.receiveShadow = true; massif.frustumCulled = false; groupe.add(massif);
    const mur = matiere(true); face = bande(n, mur, 'face', [0, 0, 1]); dos = bande(n, mur, 'dos', [0, 0, -1]); gauche = bande(N, mur, 'gauche', [-1, 0, 0]); const coupee = bande(N, mur, 'coupee', [1, 0, 0]);
    for (let q = 0; q < n; q++) { poser(face, q, x(q), 0, z(0), H[q] * ALT); poser(dos, q, x(q), 0, z(N - 1), H[(N - 1) * n + q] * ALT); } for (let r = 0; r < N; r++) { poser(gauche, r, x(0), 0, z(r), H[r * n] * ALT); poser(coupee, r, x(n - 1), 0, z(r), 0); }
    tranche = { dessus: bande(n, matiere(false), 'dessus', [0, 1, 0]), devant: bande(n, mur, 'devant', [0, 0, 1]), derriere: bande(n, mur, 'derriere', [0, 0, -1]), debut: bande(2, mur, 'debut', [-1, 0, 0]), fin: bande(2, mur, 'fin', [1, 0, 0]) };
    const s = new T.BufferGeometry(), si = []; s.setAttribute('position', new T.BufferAttribute(new Float32Array(n * FACES * 3), 3)); s.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * FACES * 3), 3)); for (let q = 1; q < n; q++) for (let f = 0; f < FACES; f++) { const a = (q - 1) * FACES + f, b = (q - 1) * FACES + ((f + 1) % FACES), c = a + FACES, d = b + FACES; si.push(a, c, b, b, c, d); } s.setIndex(si);
    sentier = new T.Mesh(s, new T.MeshStandardMaterial({ color: 0xcf1f2b, roughness: 0.45, emissive: 0x5a0a10 })); sentier.frustumCulled = false; sentier.castShadow = true;
    balise = new T.Group(); const boule = new T.Mesh(new T.SphereGeometry(0.034, 28, 20), new T.MeshStandardMaterial({ color: 0xcf1f2b, roughness: 0.3 })), anneau = new T.Mesh(new T.SphereGeometry(0.026, 28, 20), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })); boule.position.y = 0.034; anneau.position.y = 0.075; boule.castShadow = anneau.castShadow = true; balise.add(boule, anneau);
    ligne = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)), new T.LineBasicMaterial({ color: 0xcf1f2b })); ligne.frustumCulled = false; ligne.visible = false; groupe.add(sentier, balise, ligne); profil.set(but);
  }
  const au = (l, t) => { const a = borner(Math.floor(t), 0, n - 1), b = Math.min(n - 1, a + 1); return l[a] + (l[b] - l[a]) * (t - a); };
  const milieu = avant + TRANCHE / 2;

  function former() {
    for (let q = 0; q < n; q++) { const h = profil[q] * ALT; poser(tranche.dessus, q, x(q), h, avant + TRANCHE, h, avant); poser(tranche.devant, q, x(q), 0, avant + TRANCHE, h); poser(tranche.derriere, q, x(q), 0, avant, h); }
    for (const k of [0, 1]) poser(tranche.debut, k, x(0), 0, avant + k * TRANCHE, profil[0] * ALT); const p = sentier.geometry.attributes.position.array, no = sentier.geometry.attributes.normal.array;
    for (let q = 0; q < n; q++) { const y0 = profil[Math.max(0, q - 1)] * ALT, y1 = profil[Math.min(n - 1, q + 1)] * ALT, l = Math.hypot(LONG / (n - 1) * 2, y1 - y0), ux = -(y1 - y0) / l, uy = (LONG / (n - 1)) * 2 / l; for (let f = 0; f < FACES; f++) { const a = (f / FACES) * 6.2832, c = Math.cos(a), si = Math.sin(a), o = (q * FACES + f) * 3; no[o] = ux * c; no[o + 1] = uy * c; no[o + 2] = si; p[o] = x(q) + ux * c * TUBE; p[o + 1] = profil[q] * ALT + TUBE * 0.6 + uy * c * TUBE; p[o + 2] = milieu + si * TUBE; } }
    for (const m of [...Object.values(tranche), sentier]) { m.geometry.attributes.position.needsUpdate = true; if (m === sentier) m.geometry.attributes.normal.needsUpdate = true; }
  }
  function couper(t) {
    const X = x(t); coupe.value = X + 1e-4; const c = groupe.getObjectByName('coupee'); for (let r = 0; r < N; r++) { const l = H.subarray(r * n, r * n + n); poser(c, r, X, 0, z(r), au(l, t) * ALT); } c.geometry.attributes.position.needsUpdate = true;
    for (const k of [0, 1]) poser(tranche.fin, k, X, 0, avant + k * TRANCHE, au(profil, t) * ALT); tranche.fin.geometry.attributes.position.needsUpdate = true; sentier.geometry.setDrawRange(0, Math.floor(t) * FACES * 6);
  }
  return {
    groupe, creer,
    cadre() { Object.assign(limites, { elMin: 0.08, elMax: 1.45, azMin: -1.4, azMax: 1.4, zoomMin: 0.25, zoomMax: 1.7 }); mouvement.tourne = 0; mouvement.balance = 0.1; const etroit = (ecran.largeur - ecran.gauche) / (ecran.hauteur - ecran.haut - ecran.bas) < 1.25; return { x: etroit ? 0.08 : 0, y: etroit ? 0.3 : 0.26, z: 0.08, largeur: etroit ? 1.98 : 1.9, hauteur: etroit ? 1.04 : 1.06, az: etroit ? 0.6 : 0.5, el: etroit ? 0.6 : 0.5 }; },
    regler(e, { valeurs, rang, titre }) { let c = false; for (let q = 0; q < n; q++) { const v = valeurs[q] ?? 0; if (Math.abs(v - but[q]) > 1e-3) { but[q] = v; c = true; } } if (c) bouge = true; temps = e.temps; nom = titre; if (rang !== rangee) { rangee = rang; ligne.visible = rang >= 0; if (rang >= 0) { const p = ligne.geometry.attributes.position; for (let q = 0; q < n; q++) p.setXYZ(q, x(q), lignes[rang][q] * ALT + 0.006, z(rang * SUB)); p.needsUpdate = true; } } },
    presence(p) { groupe.scale.set(0.9 + 0.1 * p, Math.max(0.001, p), 0.9 + 0.1 * p); },
    image(dt, e) { if (bouge) { let reste = 0; for (let q = 0; q < n; q++) { profil[q] = glisser(profil[q], but[q], 6, dt); reste = Math.max(reste, Math.abs(profil[q] - but[q])); } if (reste < 0.004) { profil.set(but); bouge = false; } former(); }
      // Pendant la lecture, le massif sort de terre avec le temps ; à l'arrêt, il est entier et seule la balise se déplace.
      vu = e.lecture ? temps : Math.max(temps, glisser(vu, n - 1, 4, dt)); couper(Math.min(n - 1, vu)); ligne.geometry.setDrawRange(0, Math.floor(vu) + 1); balise.position.set(x(temps), au(profil, temps) * ALT + TUBE, milieu); },
    etiquettes(e, { valeur, sommet }) {
      const v = new T.Vector3(), petit = ecran.largeur - ecran.gauche < 700, t = petit ? 13 : 15, devant = avant + TRANCHE + 0.02, fini = e.temps >= n - 1.02;
      const b = projeter(v.set(x(e.temps), au(profil, e.temps) * ALT + 0.1, milieu)); if (b) accrocher({ x: b.x, y: b.y }, nom, valeur, { taille: petit ? 18 : 21, point: false, cote: 'droite' });
      const pas = petit ? 10 : 5; for (let a = Math.ceil(annee(0) / pas) * pas; a <= annee(n - 1); a += pas) { const p = projeter(v.set(x((a - annee(0)) * 4), 0, devant)); if (p) ecrire(String(a), p.x, p.y + 12, { taille: t, gras: 600 }); }
      for (const h of [5, 10, 15]) { const p = projeter(v.set(-LONG / 2, h * ALT, z(0))); if (p && lignes[0][0] < h + 6) ecrire(`${h} %`, p.x - 6, p.y, { taille: t, gras: 600, ancre: 'droite' }); }
      if (sommet && fini && rangee < 0) { const p = projeter(v.set(x(sommet.q), lignes[sommet.r][sommet.q] * ALT, z(sommet.r * SUB))); if (p) { ecrire(sommet.texte, p.x, p.y - 14, { taille: t, gras: 700 }); } }
    },
    toucher(px, py) { massif.geometry.computeBoundingSphere(); const c = rayon(px, py).intersectObject(massif, false).find((q) => q.point.x / groupe.scale.x <= coupe.value); if (!c) return null; const p = groupe.worldToLocal(c.point.clone()); return { rang: borner(Math.round(((PROF / 2 - p.z) / PROF) * (R - 1)), 0, R - 1), q: borner(Math.round((p.x / LONG + 0.5) * (n - 1)), 0, n - 1) }; },
  };
}

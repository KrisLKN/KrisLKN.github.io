// L'escalier en spirale : une marche par année. Sa longueur et sa couleur disent la mesure de l'année.
import * as T from '../commun/three.js';
import { ecran, borner, glisser, projeter, ecrire, accrocher, camera, limites, mouvement, suivre, tourner_vers, rayon } from '../commun/scene.js';
import { lineaire, css } from '../commun/outils.js';

const PAS = 0.036, EPAIS = 0.025, PAR_TOUR = 20, ANGLE = (2 * Math.PI) / PAR_TOUR, VIDE = 0.018, COEUR = 0.05, SEG = 7;
const TRIANGLES = SEG * 6 + 4, SOMMETS = (SEG + 1) * 6 + 8;
/** Longueur d'une marche : de la plus courte (0) à la plus longue (1). */
const longueur = (k) => 0.34 + 1.08 * k;

export function creerSpirale({ debut, fin, lire, normale, texte }) {
  const n = fin - debut + 1, groupe = new T.Group(), marches = Array.from({ length: n }, () => ({ r: 0.3, but: 0.3, k: 0, c: [0.5, 0.6, 0.7], cBut: [0.5, 0.6, 0.7], vide: false }));
  const angle = (i) => -i * ANGLE + 0.9, y = (i) => (i + 1) * PAS, H = n * PAS; let geo = null, helice = null, pointe = null, normaleR = 0.6, dernier = null, bouge = true;
  const direction = (a, r, h, v = new T.Vector3()) => v.set(Math.cos(a) * r, h, Math.sin(a) * r);

  function creer() {
    const S = n * SOMMETS, pos = new Float32Array(S * 3), nor = new Float32Array(S * 3), col = new Float32Array(S * 3), index = [];
    for (let i = 0; i < n; i++) {
      const o = i * SOMMETS, L = SEG + 1, a = (s) => angle(i) - ANGLE / 2 + VIDE + (s / SEG) * (ANGLE - 2 * VIDE), N = (k, x, h, z) => nor.set([x, h, z], (o + k) * 3);
      for (let s = 0; s < L; s++) { N(s * 2, 0, 1, 0); N(s * 2 + 1, 0, 1, 0); N(L * 2 + s * 2, 0, -1, 0); N(L * 2 + s * 2 + 1, 0, -1, 0); N(L * 4 + s * 2, Math.cos(a(s)), 0, Math.sin(a(s))); N(L * 4 + s * 2 + 1, Math.cos(a(s)), 0, Math.sin(a(s))); }
      for (const [k, s, sens] of [[0, 0, 1], [4, SEG, -1]]) for (let q = 0; q < 4; q++) N(L * 6 + k + q, sens * Math.sin(a(s)), 0, -sens * Math.cos(a(s)));
      for (let s = 0; s < SEG; s++) for (const b of [0, L * 2, L * 4]) { const p = o + b + s * 2; index.push(p, p + 1, p + 2, p + 2, p + 1, p + 3); }
      for (const k of [0, 4]) { const p = o + L * 6 + k; index.push(p, p + 1, p + 2, p + 2, p + 1, p + 3); }
    }
    geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage)); geo.setIndex(index);
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.25, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'marches';
    const mat = new T.Mesh(new T.CylinderGeometry(COEUR * 0.72, COEUR * 0.72, 1, 24), new T.MeshStandardMaterial({ color: 0xe9f1f7, roughness: 0.32, metalness: 0.25 })); mat.castShadow = true; mat.name = 'mat';
    helice = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })); pointe = new T.Mesh(new T.SphereGeometry(COEUR, 24, 16), mat.material); groupe.add(m, mat, helice, pointe); for (let i = 0; i < n; i++) poser(i);
  }
  /** Écrit la forme d'une marche : k va de 0 (pas encore posée) à 1. */
  function poser(i) {
    const { r, k, c, vide } = marches[i], q = vide ? 0 : k, o = i * SOMMETS, L = SEG + 1, p = geo.attributes.position.array, R = COEUR * 0.5 + (r - COEUR * 0.5) * q, h1 = y(i) * (0.5 + 0.5 * q), h0 = h1 - EPAIS * q, col = geo.attributes.color.array, lin = lineaire(c);
    const P = (j, a, ray, h) => { p[(o + j) * 3] = Math.cos(a) * ray; p[(o + j) * 3 + 1] = h; p[(o + j) * 3 + 2] = Math.sin(a) * ray; };
    for (let s = 0; s < L; s++) { const a = angle(i) - ANGLE / 2 + VIDE + (s / SEG) * (ANGLE - 2 * VIDE); P(s * 2, a, COEUR * 0.5, h1); P(s * 2 + 1, a, R, h1); P(L * 2 + s * 2, a, COEUR * 0.5, h0); P(L * 2 + s * 2 + 1, a, R, h0); P(L * 4 + s * 2, a, R, h0); P(L * 4 + s * 2 + 1, a, R, h1); }
    for (const [b, s] of [[0, 0], [4, SEG]]) { const a = angle(i) - ANGLE / 2 + VIDE + (s / SEG) * (ANGLE - 2 * VIDE); P(L * 6 + b, a, COEUR * 0.5, h0); P(L * 6 + b + 1, a, R, h0); P(L * 6 + b + 2, a, COEUR * 0.5, h1); P(L * 6 + b + 3, a, R, h1); }
    for (let j = 0; j < SOMMETS; j++) col.set(lin, (o + j) * 3);
  }
  /** Le fil blanc : la normale, à la même échelle que les marches. */
  function tracerHelice() { const l = []; for (let q = 0; q <= n * 5; q++) { const i = q / 5; l.push(direction(angle(i - 0.5), normaleR, (i + 0.5) * PAS + EPAIS * 0.4)); } helice.geometry.dispose(); helice.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(l), n * 5, 0.0052, 5); }
  const centre = (e) => ({ x: 0, y: borner((e.temps - debut + 1) * PAS - 0.03, 0.2, H), z: 0, largeur: 1.12, hauteur: 0.7 });
  const face = (e) => Math.PI / 2 - angle(e.temps - debut) + 0.95;

  return {
    groupe, creer, bouger: () => { bouge = true; },
    cadre(e) {
      Object.assign(limites, { elMin: 0.02, elMax: 1.5, azMin: -Infinity, azMax: Infinity, zoomMin: 0.3, zoomMax: 2 }); mouvement.tourne = 0; mouvement.balance = 0.26;
      if (e.temps < fin - 0.5 && !e.intro) return { ...centre(e), az: face(e), el: 0.5 };
      return { x: 0, y: H * 0.585, z: 0, largeur: 1.5, hauteur: 1.8, az: 1.93, el: 0.46 };
    },
    regler(e) {
      let change = false; const v = marches.map((_, i) => lire(e, i)); marches.forEach((m, i) => { const x = v[i]; m.vide = !x; if (!x) return; const r = longueur(x.k); if (Math.abs(r - m.but) > 1e-4) change = true; m.but = r; m.cBut = x.couleur; m.la = e.temps - debut + 1e-6 >= i; });
      const nr = longueur(normale(e)); if (Math.abs(nr - normaleR) > 1e-4 || !helice.geometry.attributes.position) { normaleR = nr; tracerHelice(); } if (change) bouge = true;
      if (dernier !== null && e.temps !== dernier && e.temps < fin - 0.02 && !e.intro) { suivre(centre(e)); tourner_vers(face(e)); mouvement.repos = 0; } dernier = e.temps; bouge = true;
    },
    presence(p) { groupe.scale.set(0.8 + 0.2 * p, Math.max(0.001, p), 0.8 + 0.2 * p); },
    image(dt, e) {
      const t = e.temps - debut; if (bouge) { let encore = false; marches.forEach((m, i) => { const but = m.la ? 1 : 0; if (Math.abs(m.k - but) + Math.abs(m.r - m.but) + Math.abs(m.c[0] - m.cBut[0]) + Math.abs(m.c[2] - m.cBut[2]) < 0.002) { if (m.fini) return; m.fini = true; m.k = but; } else { m.fini = false; encore = true; m.k = glisser(m.k, but, 9, dt); } m.r = glisser(m.r, m.but, 6, dt); for (let c = 0; c < 3; c++) m.c[c] = glisser(m.c[c], m.cBut[c], 6, dt); poser(i); }); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; if (!encore) bouge = marches.some((m) => !m.fini); }
      const h = borner(t + 1, 0, n) * PAS + 0.05, mat = groupe.getObjectByName('mat'); mat.scale.y = h; mat.position.y = h / 2; pointe.position.y = h; helice.geometry.setDrawRange(0, Math.floor(borner((t + 1) / n) * n * 5) * 5 * 6);
    },
    etiquettes(e) {
      const v = new T.Vector3(), cam = new T.Vector2(camera.position.x, camera.position.z).normalize(), petit = ecran.largeur - ecran.gauche < 700, t = Math.round(e.temps) - debut;
      const devant = (i) => Math.cos(angle(i)) * cam.x + Math.sin(angle(i)) * cam.y;
      const m = marches[t]; if (m && !m.vide && !e.intro) {
        const x = lire(e, t), p = projeter(direction(angle(t), m.r + 0.02, y(t), v)); if (p) { accrocher(p, String(debut + t), texte(e, x), { taille: petit ? 17 : 20, couleur: css(x.couleur.map((q) => q + (1 - q) * 0.4)) }); }
      }
      if (e.temps < fin - 0.5 && !e.intro) return;
      for (let i = 0; i < n; i++) { const an = debut + i; if (an % 10 || marches[i].vide || marches[i].k < 0.9 || devant(i) < -0.3) continue; const p = projeter(direction(angle(i), marches[i].r + 0.07, y(i), v)); if (p) ecrire(String(an), p.x, p.y, { taille: petit ? 14 : 17, gras: 700 }); }
    },
    toucher(x, yy) { const r = rayon(x, yy), m = groupe.getObjectByName('marches'); geo.computeBoundingSphere(); const c = r.intersectObject(m, false)[0]; if (!c) return null; const i = Math.floor(c.faceIndex / TRIANGLES); return marches[i].k > 0.5 ? { temps: debut + i } : null; },
  };
}

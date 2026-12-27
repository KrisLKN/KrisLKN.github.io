// La carte de France en relief, la même dans tous les projets :
// chaque département est un bloc qui monte, descend et change de couleur.
import * as T from './three.js';
import { departements } from './territoires.js';
import { ecran, camera, glisser, projeter, ecrire, rayon } from './scene.js';
import { lineaire, t } from './outils.js';

const UNITE = 1 / 1000, PLACES = 104;

/** Centre et surface d'un polygone [x, y, x, y, …]. */
function centre(p) { let a = 0, x = 0, y = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const c = p[j] * p[i + 1] - p[i] * p[j + 1]; a += c; x += (p[j] + p[i]) * c; y += (p[j + 1] + p[i + 1]) * c; } return { x: x / (3 * a), y: y / (3 * a), aire: Math.abs(a / 2) }; }

/** socle : hauteur d'un bloc à zéro ; haut : hauteur ajoutée à un ; trait : couleur des limites ; accent : contour du département choisi. */
export function creerCarte({ socle = 0.03, haut = 0.36, neutre = [0.8, 0.8, 0.8], trait = 0xffffff, opaciteTrait = 0.55, accent = 0x111111, rugosite = 0.9, flanc = 0.62, garder = () => true, reflets = 0.35 } = {}) {
  const groupe = new T.Group(), centres = [], aires = [], uniforme = { cases: { value: Array.from({ length: PLACES }, () => new T.Vector4(...lineaire(neutre), socle)) } };
  const cases = departements.map(() => ({ c: [...neutre], h: socle, cBut: [...neutre], hBut: socle, info: null }));
  const pos = [], nor = [], num = [], ligne = [], ligneNum = [];
  departements.forEach((d, i) => {
    const grand = d.loupe || d.contours, c = centre(grand[0]); centres.push(new T.Vector3(c.x * UNITE, 0, c.y * UNITE)); aires.push(grand.reduce((s, p) => s + centre(p).aire, 0));
    if (garder(d)) for (const plat of [...d.contours, ...(d.loupe || [])]) {
      const p = []; for (let k = 0; k < plat.length; k += 2) p.push(new T.Vector2(plat[k] * UNITE, plat[k + 1] * UNITE)); if (T.ShapeUtils.isClockWise(p)) p.reverse();
      for (const f of T.ShapeUtils.triangulateShape(p, [])) for (const k of [f[0], f[2], f[1]]) { pos.push(p[k].x, 1, p[k].y); nor.push(0, 1, 0); num.push(i); }
      p.forEach((a, k) => { const b = p[(k + 1) % p.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / l, nz = -(b.x - a.x) / l; for (const [q, h] of [[a, 0], [a, 1], [b, 0], [b, 0], [a, 1], [b, 1]]) { pos.push(q.x, h, q.y); nor.push(nx, 0, nz); num.push(i); } ligne.push(a.x, 1, a.y, b.x, 1, b.y); ligneNum.push(i, i); });
    }
  });
  const g = new T.BufferGeometry(), attribut = (geo, nom, v, n) => geo.setAttribute(nom, new T.Float32BufferAttribute(v, n)); attribut(g, 'position', pos, 3); attribut(g, 'normal', nor, 3); attribut(g, 'num', num, 1);
  // Le relief est calculé par la carte graphique : seules 101 couleurs et 101 hauteurs changent à chaque image.
  const lever = (m, teinte) => { m.onBeforeCompile = (s) => { s.uniforms.cases = uniforme.cases; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float num; uniform vec4 cases[${PLACES}]; varying vec3 vCase; varying float vHaut;`).replace('#include <begin_vertex>', 'vec4 q = cases[int(num + .5)]; vec3 transformed = position; transformed.y *= q.a; vCase = q.rgb; vHaut = position.y;'); if (teinte) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCase; varying float vHaut;').replace('#include <color_fragment>', `diffuseColor.rgb = vCase * mix(${flanc.toFixed(2)}, 1., step(.999, vHaut));`); }; return m; };
  const relief = new T.Mesh(g, lever(new T.MeshStandardMaterial({ roughness: rugosite, metalness: 0, envMapIntensity: reflets, side: T.DoubleSide }), true)); relief.castShadow = relief.receiveShadow = true; relief.frustumCulled = false; relief.customDepthMaterial = lever(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), false);
  const l = new T.BufferGeometry(); attribut(l, 'position', ligne, 3); attribut(l, 'num', ligneNum, 1);
  const encre = { value: new T.Color(trait) }, force = { value: opaciteTrait };
  const bords = new T.LineSegments(l, new T.ShaderMaterial({ uniforms: { ...uniforme, encre, force }, transparent: true, vertexShader: `attribute float num; uniform vec4 cases[${PLACES}]; void main() { vec3 p = position; p.y = cases[int(num + .5)].a + .0014; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: 'uniform vec3 encre; uniform float force; void main() {\ngl_FragColor = vec4(encre, force);\n#include <colorspace_fragment>\n}' })); bords.frustumCulled = false;
  const cerne = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: accent, side: T.DoubleSide, depthTest: false, transparent: true })); cerne.frustumCulled = false; cerne.visible = false; cerne.renderOrder = 4; groupe.add(relief, bords, cerne); let entoure = null;

  /** Entoure un département d'un trait épais. */
  function entourer(i) {
    if (i === entoure) return; entoure = i; cerne.visible = i !== null; if (i === null) return; const v = [], e = 0.0042;
    for (const p of [...departements[i].contours, ...(departements[i].loupe || [])]) for (let a = 0; a < p.length; a += 2) { const b = (a + 2) % p.length, x0 = p[a] * UNITE, z0 = p[a + 1] * UNITE, x1 = p[b] * UNITE, z1 = p[b + 1] * UNITE, n = Math.hypot(x1 - x0, z1 - z0) || 1, dx = ((x1 - x0) / n) * e, dz = ((z1 - z0) / n) * e; const A = [x0 - dx - dz, z0 - dz + dx], B = [x1 + dx - dz, z1 + dz + dx], C = [x0 - dx + dz, z0 - dz - dx], D = [x1 + dx + dz, z1 + dz - dx]; for (const q of [A, B, C, C, B, D]) v.push(q[0], 0, q[1]); }
    cerne.geometry.dispose(); cerne.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3));
  }
  return {
    groupe, cases, centres,
    cadre: { x: 0.02, y: 0.02, z: -0.02, largeur: 1.13, hauteur: 1.0, az: -0.12, el: 0.98 },
    /** lire(departement) renvoie { h: 0 à 1, couleur: [r, v, b], … } ou null s'il n'y a pas de donnée. */
    regler(lire, choisi = null) { departements.forEach((d, i) => { const v = lire(d), k = cases[i]; k.info = v; k.cBut = v ? v.couleur : neutre; k.hBut = socle + (v ? haut * v.h : 0) + (choisi === d ? 0.035 : 0); }); entourer(choisi ? choisi.i : null); },
    image(dt, presence = 1) {
      cases.forEach((k, i) => { k.h = glisser(k.h, k.hBut, 6, dt); for (let c = 0; c < 3; c++) k.c[c] = glisser(k.c[c], k.cBut[c], 7, dt); const q = lineaire(k.c); uniforme.cases.value[i].set(q[0], q[1], q[2], Math.max(0.001, k.h * presence)); });
      groupe.scale.setScalar(0.86 + 0.14 * presence); force.value = opaciteTrait * presence; if (entoure !== null) { cerne.position.y = cases[entoure].h * presence + 0.002; cerne.visible = presence > 0.4; }
    },
    /** Écrit d'abord le département choisi, puis les autres là où il y a la place. */
    etiquettes({ choisi = null, texte, court, max = 200, couleur, halo }) {
      const v = new T.Vector3(), d = camera.position.length(), px = (ecran.hauteur / 2) / (d * Math.tan((camera.fov * Math.PI) / 360)), ou = (i) => projeter(v.set(centres[i].x, cases[i].h, centres[i].z)); let n = 0;
      if (choisi) { const e = ou(choisi.i), x = texte(choisi, cases[choisi.i].info); if (e && x) { const l = [].concat(x); l.forEach((q, k) => ecrire(q, e.x, e.y - 14 - (l.length - 1 - k) * 21, { taille: k ? 18 : 18, gras: 700, force: true, couleur, contour: halo, epais: 5 })); } }
      const pp = projeter(v.set(-0.7, 0.05, -1.05)); if (pp) ecrire(t('loupe'), pp.x, pp.y, { taille: 12, gras: 600, couleur, contour: halo, epais: 2.6 });
      const ordre = departements.map((_, i) => i).sort((a, b) => aires[b] - aires[a]);
      for (const i of ordre) { if (n >= max) break; if (choisi?.i === i || !cases[i].info) continue; const e = ou(i), x = court(departements[i], cases[i].info); if (!e || !x) continue; const place = Math.sqrt(aires[i]) * UNITE * px * 1.35, taille = Math.min(17, Math.max(11.5, px * 0.05)); if (ecrire(x, e.x, e.y, { taille, gras: 600, serre: place, marge: 1, couleur, contour: halo, epais: 2.6 })) n++; }
    },
    /** Le département sous le doigt : le dessus le plus proche de la caméra. */
    viser(x, y) {
      const { origin: o, direction: r } = rayon(x, y).ray; let mieux = null, loin = Infinity;
      departements.forEach((d, i) => { const k = (cases[i].h - o.y) / r.y; if (k < 0 || k > loin) return; const px = (o.x + r.x * k) / UNITE, pz = (o.z + r.z * k) / UNITE; for (const p of [...d.contours, ...(d.loupe || [])]) { let dedans = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if (p[a + 1] > pz !== p[b + 1] > pz && px < ((p[b] - p[a]) * (pz - p[a + 1])) / (p[b + 1] - p[a + 1]) + p[a]) dedans = !dedans; if (dedans) { loin = k; mieux = d; } } });
      return mieux;
    },
  };
}

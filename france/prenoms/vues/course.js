// La course : les dix prénoms les plus donnés, année après année.
import * as T from '../../commun/three.js';
import { donnees, classement, naissancesLisses } from '../donnees.js';
import { teinte, eclaircir, css } from '../couleurs.js';
import { ecran, glisser, ecrire, liberer, projeter, mouvement, limites } from '../../commun/scene.js';
import { nombre } from '../textes.js';

const PLACES = 10, PAS = 0.166, HAUT = 0.118, FOND = 0.2, GAUCHE = -1, LONG = 1.72;
const groupe = new T.Group(), etat = { sexe: '', annee: 2025, choisi: null }, coureurs = new Map();
let barres = null, opacite = 0, echelle = 0; const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), E = new T.Vector3();
const y = (place) => ((PLACES - 1) / 2 - place) * PAS;

/** Les premiers du moment, naissances lissées entre deux années pour que les barres glissent. */
function tete() {
  const a = Math.floor(etat.annee), l = new Set([...classement(a, etat.sexe).slice(0, PLACES + 4), ...classement(Math.min(donnees.fin, a + 1), etat.sexe).slice(0, PLACES + 4)]);
  return [...l].map((p) => [p, naissancesLisses(p, etat.annee)]).sort((p, q) => q[1] - p[1] || p[0].i - q[0].i).slice(0, PLACES);
}
function classer(d) {
  const l = tete(); echelle = echelle && d < 9 ? glisser(echelle, l[0][1], 5, d) : l[0][1];
  l.forEach(([p, n], i) => { if (!coureurs.has(p)) coureurs.set(p, { p, y: y(PLACES + 0.6), place: PLACES, n: n * 0.9, vie: 0 }); Object.assign(coureurs.get(p), { place: i, but: n, present: true }); });
  for (const c of coureurs.values()) { const la = l.some((q) => q[0] === c.p); if (!la) { c.place = PLACES + 0.6; c.but = naissancesLisses(c.p, etat.annee); } c.y = glisser(c.y, y(c.place), 6.5, d); c.n = glisser(c.n, c.but, 9, d); c.vie = glisser(c.vie, la ? 1 : 0, 6, d); if (!la && c.vie < 0.02) coureurs.delete(c.p); }
}

function creer() {
  barres = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.ShaderMaterial({
    uniforms: { o: { value: 0 } },
    vertexShader: 'attribute vec4 encre; varying vec3 n; varying vec2 p; varying vec4 c; void main() { n = normal; p = position.xy + .5; c = encre; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform float o; varying vec3 n; varying vec2 p; varying vec4 c;
      void main() {
        float devant = step(.5, n.z), dessus = step(.5, n.y), bout = step(.5, n.x);
        vec3 k = c.rgb * (devant * mix(.3, .82, pow(p.x, .8)) + dessus * mix(.5, 1.08, p.x) + bout * 1.15 + (1. - max(devant, max(dessus, bout))) * .16);
        k += devant * vec3(.1) * smoothstep(.75, 1., p.y); gl_FragColor = vec4(mix(vec3(.043, .035, .086), k, o * c.a), 1.);
      }`,
  }), 40);
  barres.geometry.setAttribute('encre', new T.InstancedBufferAttribute(new Float32Array(160), 4).setUsage(T.DynamicDrawUsage)); barres.frustumCulled = false; groupe.add(barres); classer(10);
}

export default {
  id: 'course', groupe, frise: 'annee', obligatoire: true, defile: true, creer,
  cadre() { Object.assign(limites, { elMin: -0.25, elMax: 0.9, azMin: -1.1, azMax: 1.1, zoomMin: 0.5, zoomMax: 1.6 }); mouvement.tourne = 0; const etroit = (ecran.largeur - ecran.gauche) / ecran.hauteur < 0.8; return { x: etroit ? 0.02 : 0.05, y: 0, z: 0, largeur: etroit ? 1.1 : 1.3, hauteur: 1.0, az: etroit ? -0.3 : -0.42, el: 0.2 }; },
  regler({ sexe, annee, choisi }) { const saut = sexe !== etat.sexe; Object.assign(etat, { sexe, annee: annee ?? donnees.fin, choisi }); if (saut) echelle = 0; },
  opacite(o) { opacite = o; groupe.visible = o > 0.001; barres.material.uniforms.o.value = o; },
  image(dt) {
    classer(dt); let i = 0; const encre = barres.geometry.attributes.encre.array;
    for (const c of coureurs.values()) { if (i >= 40) break; const l = Math.max(0.004, (c.n / echelle) * LONG * (0.25 + 0.75 * opacite)); barres.setMatrixAt(i, M.compose(P.set(GAUCHE + l / 2, c.y, 0), Q.identity(), E.set(l, HAUT, FOND))); encre.set([...teinte(c.p.epoque), c.vie * (etat.choisi && c.p !== etat.choisi ? 0.4 : 1)], i * 4); c.l = l; i++; }
    barres.count = i; barres.instanceMatrix.needsUpdate = barres.geometry.attributes.encre.needsUpdate = true;
  },
  etiquettes() {
    const v = new T.Vector3(), petit = ecran.largeur - ecran.gauche < 700, t = petit ? 17 : 21;
    const e = projeter(v.set(0, y(PLACES - 1.9), 0)); if (e) { ecrire(String(Math.floor(etat.annee + 0.001)), ecran.largeur - (petit ? 14 : 48), e.y, { taille: petit ? 76 : 128, gras: 800, ancre: 'droite', couleur: '#8d83b8', opacite: 0.3, contour: '', force: true }); liberer(); }
    for (const c of [...coureurs.values()].sort((a, b) => a.place - b.place)) {
      const d = projeter(v.set(GAUCHE + 0.035, c.y, FOND / 2)), f = projeter(v.set(GAUCHE + c.l, c.y, FOND / 2)); if (!d || !f) continue; const n = nombre(Math.round(c.n / 5) * 5), dedans = f.x - d.x > c.p.nom.length * t * 0.6 + 8;
      if (dedans) { ecrire(c.p.nom, d.x, d.y, { taille: t, gras: 800, ancre: 'gauche', force: true, opacite: c.vie, contour: 'rgba(12, 6, 20, .72)' }); ecrire(n, f.x + 10, f.y, { taille: t - 2, gras: 700, ancre: 'gauche', force: true, opacite: c.vie, couleur: css(eclaircir(teinte(c.p.epoque), 0.5)) }); }
      else ecrire(`${c.p.nom} ${n}`, f.x + 10, f.y, { taille: t, gras: 800, ancre: 'gauche', force: true, opacite: c.vie, couleur: css(eclaircir(teinte(c.p.epoque), 0.5)) });
    }
  },
  toucher(x, py) { const v = new T.Vector3(); for (const c of coureurs.values()) { const a = projeter(v.set(GAUCHE, c.y + HAUT / 2, FOND / 2)), b = projeter(v.set(GAUCHE + c.l, c.y - HAUT / 2, FOND / 2)); if (a && b && py > Math.min(a.y, b.y) - 8 && py < Math.max(a.y, b.y) + 8 && x > a.x - 10 && x < b.x + 120) return c.p; } return null; },
  semer(n, position, couleur) { if (!barres) creer(); classer(10); const l = [...coureurs.values()].filter((c) => c.place < PLACES); for (let k = 0; k < n; k++) { const c = l[Math.floor(Math.random() ** 1.3 * l.length)]; position.set([GAUCHE + Math.random() * (c.n / echelle) * LONG, y(c.place) + (Math.random() - 0.5) * HAUT, (Math.random() - 0.5) * FOND], k * 3); couleur.set(teinte(c.p.epoque), k * 3); } },
};

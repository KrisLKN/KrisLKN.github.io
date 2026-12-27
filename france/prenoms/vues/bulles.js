// Les bulles : une par prénom, posées sur un plateau. Leur surface est proportionnelle aux naissances de l'année.
// Les bulles allumées font, à elles seules, la moitié des naissances.
import * as T from '../../commun/three.js';
import { donnees, classement, naissances, naissancesLisses, totalAnnee } from '../donnees.js';
import { teinte, eclaircir, css } from '../couleurs.js';
import { ecran, borner, glisser, ecrire, projeter, mouvement, limites, camera } from '../../commun/scene.js';
import { nombre } from '../textes.js';

const NOMBRE = 340, RAYON = 0.93, TASSEMENT = 0.8; // des disques rangés au mieux couvrent environ 80 % du plateau
const groupe = new T.Group(), etat = { sexe: '', annee: 2025, choisi: null };
const bulles = new Map(); let billes = null, ombres = null, plateau = null, opacite = 0, places = [], moitie = 0;
const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), E = new T.Vector3(), aPlat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);

/** Combien de prénoms faut-il pour atteindre la moitié des naissances de l'année ? */
export function pourLaMoitie(annee, sexe) {
  if (sexe) return donnees.infos.moitie[sexe][annee - donnees.debut];
  const total = totalAnnee(annee); let cumul = 0, n = 0;
  for (const p of classement(annee)) { cumul += naissances(p, annee); n++; if (cumul >= total / 2) return n; } return n;
}
const rayon = (n, total) => RAYON * Math.sqrt((TASSEMENT * n) / total);

/** Fait entrer et sortir les bulles selon l'année. */
function mettreAJour() {
  const a = Math.round(etat.annee), l = classement(a, etat.sexe).slice(0, NOMBRE), garde = new Set(l);
  if (etat.choisi && naissances(etat.choisi, a)) garde.add(etat.choisi); let total = 0; for (const p of garde) total += naissancesLisses(p, etat.annee); moitie = pourLaMoitie(a, etat.sexe);
  let i = 0; for (const p of garde) {
    if (!bulles.has(p)) { const t = Math.random() * 7, d = 0.55 + Math.random() * 0.5; bulles.set(p, { p, x: Math.cos(t) * d, z: Math.sin(t) * d, r: 0, but: 0, feu: 0 }); }
    const b = bulles.get(p); b.but = rayon(naissancesLisses(p, etat.annee), total); b.allumee = i++ < moitie;
  }
  for (const [p, b] of bulles) if (!garde.has(p)) { b.but = 0; b.allumee = false; }
}

function creer() {
  billes = new T.InstancedMesh(new T.SphereGeometry(1, 28, 20), new T.ShaderMaterial({
    uniforms: { o: { value: 0 } },
    vertexShader: 'attribute vec4 encre; varying vec3 n, v; varying vec4 c; void main() { vec4 q = modelViewMatrix * instanceMatrix * vec4(position, 1.); n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); v = normalize(-q.xyz); c = encre; gl_Position = projectionMatrix * q; }',
    fragmentShader: `
      uniform float o; varying vec3 n, v; varying vec4 c;
      void main() {
        vec3 N = normalize(n), L = normalize(vec3(-.45, .8, .55)); float d = max(dot(N, L), 0.), bord = pow(1. - max(dot(N, v), 0.), 2.6), eclat = pow(max(dot(reflect(-L, N), v), 0.), 42.);
        vec3 vive = c.rgb * (.3 + .72 * d) + c.rgb * bord * .75 + eclat * .5, sombre = c.rgb * (.07 + .13 * d) + c.rgb * bord * .2;
        gl_FragColor = vec4(mix(vec3(.043, .035, .086), mix(sombre, vive, c.a), o), 1.);
      }`,
  }), NOMBRE + 40);
  billes.geometry.setAttribute('encre', new T.InstancedBufferAttribute(new Float32Array((NOMBRE + 40) * 4), 4).setUsage(T.DynamicDrawUsage)); billes.frustumCulled = false;
  const doux = (centre, code) => new T.ShaderMaterial({ uniforms: { o: { value: 0 } }, transparent: true, depthWrite: false, blending: centre ? T.NormalBlending : T.AdditiveBlending, vertexShader: `varying vec2 p; void main() { p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * ${centre ? 'instanceMatrix * ' : ''}vec4(position, 1.); }`, fragmentShader: `uniform float o; varying vec2 p; void main() { float r = length(p); ${code} }` });
  ombres = new T.InstancedMesh(new T.PlaneGeometry(2, 2), doux(true, 'gl_FragColor = vec4(.01, .005, .03, o * .8 * smoothstep(1., .2, r));'), NOMBRE + 40); ombres.frustumCulled = false; ombres.renderOrder = 1;
  plateau = new T.Mesh(new T.PlaneGeometry(4, 4), doux(false, 'gl_FragColor = vec4(vec3(.2, .15, .36) * o * (smoothstep(1., 0., r * 1.15) * .75 + .5 * smoothstep(.006, 0., abs(r - .5))), 1.);')); plateau.rotation.x = -Math.PI / 2; plateau.position.y = -0.002;
  groupe.add(plateau, ombres, billes); mettreAJour();
}

/** Un pas de la mêlée : tout le monde veut le centre, personne ne se chevauche. */
function pousser(dt) {
  const l = [...bulles.values()], n = l.length;
  for (const b of l) { b.r = glisser(b.r, b.but, 5, dt); b.x *= 1 - 1.5 * dt; b.z *= 1 - 1.5 * dt; }
  for (let tour = 0; tour < 3; tour++) for (let i = 0; i < n; i++) { const a = l[i]; if (a.r < 0.002) continue; for (let j = i + 1; j < n; j++) {
    const b = l[j], s = a.r + b.r + 0.004, dx = b.x - a.x; if (dx > s || dx < -s) continue; const dz = b.z - a.z; if (dz > s || dz < -s) continue; const d2 = dx * dx + dz * dz; if (d2 >= s * s) continue;
    const d = Math.sqrt(d2) || 1e-4, e = ((s - d) / d) * 0.5, ma = a.r * a.r, mb = b.r * b.r, k = mb / (ma + mb); a.x -= dx * e * k; a.z -= dz * e * k; b.x += dx * e * (1 - k); b.z += dz * e * (1 - k); } }
  for (const [p, b] of bulles) if (b.but === 0 && b.r < 0.001) bulles.delete(p);
}

export default {
  id: 'bulles', groupe, frise: 'annee', obligatoire: true, creer,
  cadre() { Object.assign(limites, { elMin: 0.3, elMax: 1.5, azMin: -Infinity, azMax: Infinity, zoomMin: 0.25, zoomMax: 1.6 }); mouvement.tourne = 0.045; return { x: 0, y: 0.05, z: 0, largeur: 1.08, hauteur: 1.0, el: 1.02 }; },
  regler({ sexe, annee, choisi }) { Object.assign(etat, { sexe, annee: annee ?? donnees.fin, choisi }); mettreAJour(); },
  opacite(o) { opacite = o; groupe.visible = o > 0.001; for (const m of [billes, ombres, plateau]) m.material.uniforms.o.value = o; },
  image(dt) {
    pousser(Math.min(dt, 0.033)); let i = 0; const encre = billes.geometry.attributes.encre.array; places = [];
    for (const b of bulles.values()) {
      if (i >= NOMBRE + 40) break; const seule = etat.choisi && b.p !== etat.choisi; b.feu = glisser(b.feu, etat.choisi ? (seule ? 0 : 1) : b.allumee ? 1 : 0, 5, dt); const r = Math.max(0.0001, b.r * (0.4 + 0.6 * opacite));
      billes.setMatrixAt(i, M.compose(P.set(b.x, r, b.z), Q.identity(), E.setScalar(r))); ombres.setMatrixAt(i, M.compose(P.set(b.x + r * 0.35, 0.001, b.z - r * 0.25), aPlat, E.setScalar(r * 1.45))); encre.set([...teinte(b.p.epoque), b.feu], i * 4); places.push(b); i++;
    }
    billes.count = ombres.count = i; billes.instanceMatrix.needsUpdate = ombres.instanceMatrix.needsUpdate = billes.geometry.attributes.encre.needsUpdate = true;
  },
  etiquettes() {
    const v = new T.Vector3(), t = Math.tan((camera.fov * Math.PI) / 360);
    for (const b of places.slice().sort((a, c) => (c.p === etat.choisi) - (a.p === etat.choisi) || c.r - a.r)) {
      const e = projeter(v.set(b.x, b.r, b.z)); if (!e) continue; const px = (b.r / (v.set(b.x, b.r, b.z).distanceTo(camera.position) * t)) * (ecran.hauteur / 2), moi = b.p === etat.choisi; if (px < 13 && !moi) break;
      const taille = borner(Math.min(px * 0.52, (px * 2.9) / b.p.nom.length), 11.5, 30); if (taille * b.p.nom.length * 0.56 > px * 2.05 && !moi) continue;
      const grand = px > 34, couleur = b.feu > 0.5 ? '#ffffff' : css(eclaircir(teinte(b.p.epoque), 0.45)); ecrire(b.p.nom, e.x, e.y - (grand ? taille * 0.42 : 0), { taille: moi ? Math.max(17, taille) : taille, gras: 700, couleur, contour: b.feu > 0.5 ? 'rgba(20, 8, 26, .7)' : 'rgba(8, 7, 16, .7)', force: moi, marge: 0 });
      if (grand) ecrire(nombre(Math.round(naissancesLisses(b.p, etat.annee) / 5) * 5), e.x, e.y + taille * 0.62, { taille: borner(taille * 0.62, 12, 17), gras: 600, couleur, contour: 'rgba(20, 8, 26, .7)', marge: 0 });
    }
  },
  toucher(x, y) { const v = new T.Vector3(), t = Math.tan((camera.fov * Math.PI) / 360); let mieux = null, d = 1.25; for (const b of places) { const e = projeter(v.set(b.x, b.r, b.z)); if (!e) continue; const px = (b.r / (v.set(b.x, b.r, b.z).distanceTo(camera.position) * t)) * (ecran.hauteur / 2), l = Math.hypot(e.x - x, e.y - y) / Math.max(px, 12); if (l < d) { d = l; mieux = b.p; } } return mieux; },
  semer(n, position, couleur) { if (!billes) creer(); for (let i = 0; i < 90; i++) pousser(0.033); const l = [...bulles.values()].filter((b) => b.r > 0.004), s = l.reduce((t, b) => t + b.r ** 2, 0); let k = 0; for (const b of l) { const c = teinte(b.p.epoque); for (let q = Math.ceil((b.r ** 2 / s) * n); q > 0 && k < n; q--, k++) { const a = Math.random() * 6.283, h = Math.random() * 2 - 1, r = Math.sqrt(1 - h * h) * b.r; position.set([b.x + Math.cos(a) * r, b.r + h * b.r, b.z + Math.sin(a) * r], k * 3); couleur.set(c, k * 3); } } for (; k < n; k++) { position.set([0, -5, 0], k * 3); couleur.set([0, 0, 0], k * 3); } },
};

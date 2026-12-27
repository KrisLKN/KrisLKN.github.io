// La nuée : quand on change de graphe, des milliers de points quittent l'ancien et dessinent le nouveau.
import * as T from '../commun/three.js';
import { scene, ecran, calme, borner } from '../commun/scene.js';

const NOMBRE = 9000, DUREE = 1.5;
let nuee = null, temps = 1;
const uniforms = { k: { value: 0 }, taille: { value: 1 }, force: { value: 0 } };

function creer() {
  const g = new T.BufferGeometry(), a = (nom, n) => g.setAttribute(nom, new T.BufferAttribute(new Float32Array(NOMBRE * n), n));
  for (const nom of ['position', 'arrivee', 'teinteA', 'teinteB']) a(nom, 3);
  a('hasard', 1); for (let i = 0; i < NOMBRE; i++) g.attributes.hasard.array[i] = Math.random();
  nuee = new T.Points(g, new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 arrivee, teinteA, teinteB; attribute float hasard;
      uniform float k, taille; varying vec3 c;
      void main() {
        float t = clamp((k * 1.45 - hasard * .45), 0., 1.); t = t * t * (3. - 2. * t);
        vec3 p = mix(position, arrivee, t);
        float vague = sin(3.14159 * t), a = hasard * 6.2831 + k * 3.;           // les points s'écartent au milieu du voyage
        p += vague * .32 * vec3(cos(a), .7 * sin(a * 1.7) + .35, sin(a));
        c = mix(teinteA, teinteB, t);
        vec4 q = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * q; gl_PointSize = taille * (2.2 + 3. * hasard) * mix(1., 4. / max(.4, -q.z), .6);
      }`,
    fragmentShader: `
      uniform float force; varying vec3 c;
      void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(c * exp(-d * d * 4.) * force, 1.); }`,
  }));
  nuee.frustumCulled = false; nuee.visible = false; nuee.renderOrder = 5; scene.add(nuee);
}

/** Lance le voyage. Chaque vue sait semer des points sur ses propres formes. */
export function envoler(depart, arrivee) {
  if (calme || !depart) { temps = 1; return; }
  if (!nuee) creer();
  const a = nuee.geometry.attributes;
  depart.semer(NOMBRE, a.position.array, a.teinteA.array); arrivee.semer(NOMBRE, a.arrivee.array, a.teinteB.array);
  for (const nom of ['position', 'arrivee', 'teinteA', 'teinteB']) a[nom].needsUpdate = true;
  temps = 0; nuee.visible = true;
}

/** Avance la nuée. Renvoie la visibilité de l'ancien graphe et du nouveau. */
export function avancer(dt) {
  if (temps >= 1) { if (nuee) nuee.visible = false; return { ancien: 0, nouveau: 1 }; }
  temps = Math.min(1, temps + dt / DUREE);
  uniforms.k.value = temps; uniforms.taille.value = ecran.densite * ecran.finesse * borner(ecran.hauteur / 760, 0.8, 1.3); uniforms.force.value = Math.min(1, temps * 7) * borner((1 - temps) * 4) * 1.5;
  return { ancien: borner(1 - temps * 3.4), nouveau: borner((temps - 0.62) / 0.38) };
}
export const enVol = () => temps < 1;

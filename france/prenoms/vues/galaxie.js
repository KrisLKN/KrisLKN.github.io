// La galaxie : une étoile par prénom. L'angle donne l'époque, la distance au centre dit
// si le prénom y est resté fidèle, la hauteur et l'éclat disent son succès.
import * as T from '../../commun/three.js';
import { donnees, TOUR, naissancesLisses, classement, proches } from '../donnees.js';
import { teinte, eclaircir, css } from '../couleurs.js';
import { ecran, borner, glisser, graine, ecrire, projeter, mouvement, limites } from '../../commun/scene.js';

const RAYON_FRISE = 1.17, RANG_MAX = 5000, CONNUS = 1600;
export const angle = (annee) => ((annee - 1900) / TOUR) * 2 * Math.PI - Math.PI / 2;

const groupe = new T.Group();
const etat = { sexe: '', annee: null, choisi: null, voisins: [] };
const places = []; let etoiles = null, halo = null, liens = null;
const u = {
  densite: { value: 1 }, instant: { value: 0 }, ombre: { value: 1 }, opacite: { value: 0 },
  filles: { value: 1 }, garcons: { value: 1 }, aiguille: { value: 0 },
};

/** Succès d'un prénom entre 0 et 1, d'après son meilleur rang (échelle logarithmique). */
const succes = (p) => (p.rang ? borner(1 - Math.log(p.rang) / Math.log(RANG_MAX)) : 0);
/** Succès une année donnée : 1 pour le prénom le plus donné, 0 pour les plus rares. */
function eclat(p, annee) {
  const n = naissancesLisses(p, annee); if (!n) return 0;
  const a = Math.floor(annee) - donnees.debut, max = Math.max(donnees.plafond[a], donnees.plafond[Math.min(donnees.annees - 1, a + 1)]);
  return borner(1 - Math.log(max / n) / Math.log(max / 3));
}

function creer() {
  const liste = donnees.prenoms, n = liste.length;
  const position = new Float32Array(n * 3), couleur = new Float32Array(n * 3), force = new Float32Array(n), instant = new Float32Array(n), genre = new Float32Array(n);
  liste.forEach((p, i) => {
    const s = succes(p), seul = p.fidelite > 0.9;
    const r = p.fidelite ** 1.9 * (1.03 - (seul ? 0.27 : 0.08) * graine(i)), a = angle(p.epoque) + (graine(i + 0.5) - 0.5) * 0.24;
    const place = new T.Vector3(Math.cos(a) * r, 0.62 * s ** 2.7 + (graine(i + 0.25) - 0.5) * 0.08, Math.sin(a) * r);
    places.push(place); place.toArray(position, i * 3); couleur.set(teinte(p.epoque), i * 3); force[i] = s; genre[i] = p.sexe === 'f' ? 1 : 0;
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(position, 3)); g.setAttribute('couleur', new T.BufferAttribute(couleur, 3));
  g.setAttribute('force', new T.BufferAttribute(force, 1)); g.setAttribute('present', new T.BufferAttribute(instant, 1).setUsage(T.DynamicDrawUsage)); g.setAttribute('genre', new T.BufferAttribute(genre, 1));
  etoiles = new T.Points(g, new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 couleur; attribute float force, present, genre;
      uniform float densite, instant, ombre, opacite, filles, garcons;
      varying vec3 c; varying float a;
      void main() {
        float s = mix(force, present, instant), vu = genre > .5 ? filles : garcons;
        vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q;
        gl_PointSize = densite * (1.9 + 21. * pow(s, 3.)) * mix(1., 3.4 / max(.15, -q.z), .7) * mix(.35, 1., vu);
        c = mix(couleur, vec3(1.), .55 * pow(s, 4.));
        a = opacite * ombre * vu * mix(.42 + .58 * s, .07 + 1.15 * pow(s, 1.35), instant) * clamp((-q.z - .06) * 5., 0., 1.);
      }`,
    fragmentShader: `
      varying vec3 c; varying float a;
      void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(c * a * (1.15 * exp(-d * d * 9.) + .34 * exp(-d * 2.6) * (1. - d)), 1.); }`,
  }));
  etoiles.frustumCulled = false; groupe.add(etoiles);
  creerHalo();
  liens = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(20 * 6), 3)), new T.LineBasicMaterial({ transparent: true, depthTest: false }));
  liens.frustumCulled = false; liens.visible = false; groupe.add(liens);
}

/** Le disque coloré sous les étoiles : une couleur par époque, et une aiguille de lumière sur l'année choisie. */
function creerHalo() {
  const pixels = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) { const an = 1900 + (i / 256) * TOUR, c = an > 2022 ? teinte(2020).map((x, k) => x + (teinte(1900)[k] - x) * ((an - 2022) / 8)) : teinte(an); pixels.set([...c.map((x) => Math.round(x * 255)), 255], i * 4); }
  const texture = new T.DataTexture(pixels, 256, 1); Object.assign(texture, { wrapS: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearFilter, needsUpdate: true });
  halo = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), new T.ShaderMaterial({
    uniforms: { ...u, palette: { value: texture } }, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform sampler2D palette; uniform float aiguille, instant, ombre, opacite; varying vec2 p;
      void main() {
        float r = length(p), tour = fract(atan(-p.y, p.x) / 6.2831853 + .25);
        vec3 c = texture2D(palette, vec2(tour, .5)).rgb;
        float ecart = abs(fract(tour - aiguille + .5) - .5) * 12.;
        float lueur = exp(-pow((r - .62) * 2.3, 2.)) * .12 + exp(-r * r * 9.) * .1;
        float faisceau = exp(-ecart * ecart * 2.6) * smoothstep(1.35, .1, r) * .46;
        float trait = smoothstep(.007, 0., abs(r - 1.08)) * .34;
        gl_FragColor = vec4(mix(vec3(1., .95, .85), c, smoothstep(0., .5, r)) * (lueur * mix(1., .45, instant) + faisceau * instant + trait) * ombre * opacite, 1.);
      }`,
  }));
  halo.rotation.x = -Math.PI / 2; halo.renderOrder = -1; groupe.add(halo);
}

/** Relie le prénom choisi à ses voisins par le chemin le plus court : sa constellation. */
function relier() {
  const p = etat.choisi; liens.visible = !!p; if (!p) { etat.voisins = []; return; }
  etat.voisins = proches(p); const points = [p, ...etat.voisins].map((q) => places[q.i]), dedans = [0], suite = [];
  while (dedans.length < points.length) {
    let mieux = [Infinity, 0, 0];
    for (const a of dedans) for (let b = 1; b < points.length; b++) if (!dedans.includes(b)) { const d = points[a].distanceTo(points[b]); if (d < mieux[0]) mieux = [d, a, b]; }
    dedans.push(mieux[2]); suite.push(points[mieux[1]], points[mieux[2]]);
  }
  const attribut = liens.geometry.attributes.position; suite.forEach((q, i) => attribut.setXYZ(i, q.x, q.y, q.z)); attribut.needsUpdate = true; liens.geometry.setDrawRange(0, suite.length);
}

export default {
  id: 'galaxie', groupe, frise: 'annee',
  creer,
  cadre() {
    Object.assign(limites, { elMin: -0.35, elMax: 1.5, azMin: -Infinity, azMax: Infinity, zoomMin: 0.18, zoomMax: 2 }); mouvement.tourne = etat.choisi ? 0.1 : 0.07;
    const p = etat.choisi; if (!p) return { x: 0, y: 0.1, z: 0, largeur: 1.32, hauteur: 0.95, el: 0.62 };
    const c = places[p.i]; let e = 0.18; for (const q of etat.voisins) e = Math.max(e, places[q.i].distanceTo(c));
    return { x: c.x, y: c.y, z: c.z, largeur: borner(e * 1.12, 0.2, 0.9), hauteur: borner(e * 1.02, 0.2, 0.85), el: 0.5, az: Math.atan2(c.x, c.z) };
  },
  regler({ sexe, annee, choisi }) {
    const change = choisi !== etat.choisi; Object.assign(etat, { sexe, annee: choisi ? null : annee, choisi }); if (change) relier();
    if (etat.annee !== null) { const a = etoiles.geometry.attributes.present; donnees.prenoms.forEach((p, i) => { a.array[i] = eclat(p, etat.annee); }); a.needsUpdate = true; u.aiguille.value = (etat.annee - 1900) / TOUR; }
  },
  opacite(o) { u.opacite.value = o; liens.material.opacity = 0.85 * o; },
  image(dt) {
    u.densite.value = ecran.densite * ecran.finesse * borner(Math.min(ecran.largeur - ecran.gauche, ecran.hauteur) / 520, 0.72, 1.35);
    u.instant.value = glisser(u.instant.value, etat.annee === null ? 0 : 1, 5, dt); u.ombre.value = glisser(u.ombre.value, etat.choisi ? 0.42 : 1, 4, dt);
    u.filles.value = glisser(u.filles.value, etat.sexe === 'm' ? 0.05 : 1, 6, dt); u.garcons.value = glisser(u.garcons.value, etat.sexe === 'f' ? 0.05 : 1, 6, dt);
  },
  etiquettes() {
    if (etat.choisi) {
      const e = projeter(places[etat.choisi.i]); if (e) ecrire(etat.choisi.nom, e.x, e.y - 21, { taille: 21, gras: 800, force: true });
      for (const q of etat.voisins) { const f = projeter(places[q.i]); if (f) ecrire(q.nom, f.x, f.y - 14, { taille: 15, gras: 700, couleur: css(eclaircir(teinte(q.epoque), 0.45)) }); } return;
    }
    const petit = ecran.largeur - ecran.gauche < 700, v = new T.Vector3();
    for (let an = 1900; an <= 2020; an += 10) {
      const e = projeter(v.set(Math.cos(angle(an)) * RAYON_FRISE, 0, Math.sin(angle(an)) * RAYON_FRISE)), pres = etat.annee === null ? 1 : borner(1.2 - Math.abs(an - etat.annee) / 26, 0.34, 1);
      if (e) ecrire(String(an), e.x, e.y, { taille: petit ? 14 : 16, gras: 700, couleur: css(eclaircir(teinte(an), 0.3)), opacite: pres });
    }
    const max = petit ? 24 : 54, l = etat.annee === null ? donnees.connus ??= donnees.prenoms.filter((p) => p.rang && p.rang <= 60).sort((a, b) => a.rang - b.rang || b.total - a.total) : classement(Math.round(etat.annee), etat.sexe).slice(0, 70);
    let n = 0;
    for (const p of l) {
      if (n >= max) break; if (etat.sexe && p.sexe !== etat.sexe) continue;
      const e = projeter(places[p.i]); if (!e) continue; const s = etat.annee === null ? succes(p) : eclat(p, etat.annee), grand = s > 0.86;
      if (ecrire(p.nom, e.x, e.y - 11 - s * 3, { taille: grand ? 16 : 14, gras: grand ? 800 : 600, couleur: css(eclaircir(teinte(p.epoque), 0.55)) })) n++;
    }
  },
  toucher(x, y) {
    let mieux = null, d = 28;
    donnees.prenoms.forEach((p, i) => { if (etat.sexe && p.sexe !== etat.sexe) return; const s = etat.annee === null ? succes(p) : eclat(p, etat.annee); if (s < 0.12 && !etat.choisi) return; const e = projeter(places[i]); if (!e) return; const l = Math.hypot(e.x - x, e.y - y - 6) - s * 13; if (l < d) { d = l; mieux = p; } });
    return mieux;
  },
  semer(n, position, couleur) { const l = Math.min(donnees.prenoms.length, CONNUS * 6); for (let i = 0; i < n; i++) { const p = donnees.prenoms[Math.floor(Math.random() ** 1.6 * l)]; places[p.i].toArray(position, i * 3); couleur.set(teinte(p.epoque), i * 3); } },
};

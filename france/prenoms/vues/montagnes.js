// Les montagnes : une crête par prénom, de 1900 à aujourd'hui. Les plus anciennes sont au fond.
import * as T from '../../commun/three.js';
import { donnees, naissances, naissancesLisses, classement } from '../donnees.js';
import { teinte, eclaircir, css, nuit } from '../couleurs.js';
import { ecran, glisser, ecrire, projeter, mouvement, limites, dessiner } from '../../commun/scene.js';
import { nombre } from '../textes.js';

const DEMI = 1.5, HAUT = 0.62, EPAIS = 0.013, MAX = 60;
const x = (annee) => (((annee - donnees.debut) / (donnees.annees - 1)) * 2 - 1) * DEMI;

const groupe = new T.Group();
const etat = { sexe: '', annee: null, choisi: null, compares: [], vrai: false };
let liste = [], plafond = 1, relief = null, reflet = null, sol = null, curseur = null, suivante = null;
const u = {
  fond: { value: nuit }, pousse: { value: 0 }, vrai: { value: 0 }, opacite: { value: 0 },
  accent: { value: new Float32Array(MAX).fill(1) }, etire: { value: 1 },
};
const profondeur = () => Math.min(2.5, (liste.length - 1) * (liste.length > 6 ? 0.074 : 0.3));
const z = (i) => (liste.length < 2 ? 0 : (i / (liste.length - 1) - 0.5) * profondeur());

/** Quels prénoms montrer : ceux qu'on compare, sinon les plus donnés de chaque décennie. */
function choisirListe() {
  if (etat.compares.length > 1) return [...etat.compares].sort((a, b) => a.anneeSommet - b.anneeSommet);
  const garde = new Set(), sexes = etat.sexe ? [etat.sexe] : ['f', 'm'], parDecennie = etat.sexe ? 4 : 2;
  for (let d = donnees.debut; d <= donnees.fin; d += 10) for (const s of sexes) {
    const total = new Map();
    for (let a = d; a < Math.min(d + 10, donnees.fin + 1); a++) for (const p of classement(a, s).slice(0, 12)) total.set(p, (total.get(p) || 0) + naissances(p, a));
    [...total].sort((a, b) => b[1] - a[1]).slice(0, parDecennie).forEach(([p]) => garde.add(p));
  }
  if (etat.choisi) garde.add(etat.choisi);
  return [...garde].sort((a, b) => a.epoque - b.epoque).slice(0, MAX);
}

const SOMMETS = `
  attribute float pied, sommet, facteur, numero; attribute vec3 couleur;
  uniform float pousse, vrai, etire, sens, accent[${MAX}];
  varying float vY, vSommet, vAccent, vPied; varying vec3 c;
  void main() {
    float h = sommet * mix(1., facteur, vrai) * pousse * etire; vec3 p = position; p.y = pied * h * sens;
    vY = pied * h; vSommet = h; vPied = pied; c = couleur; vAccent = accent[int(numero + .5)];
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;

function construire() {
  liste = choisirListe(); plafond = Math.max(...liste.map((p) => p.sommet));
  const n = donnees.annees, S = liste.length * n * 6, a = { position: new Float32Array(S * 3), pied: new Float32Array(S), sommet: new Float32Array(S), facteur: new Float32Array(S), numero: new Float32Array(S), couleur: new Float32Array(S * 3) }, index = [];
  let s = 0;
  liste.forEach((p, i) => {
    const c = teinte(p.epoque);
    for (let q = 0; q < n; q++) {
      const h = (naissances(p, donnees.debut + q) / p.sommet) * HAUT, d = s;
      // Face avant (pied, crête), dessus (avant, arrière), face arrière (pied, crête)
      for (const [pied, cote] of [[0, 1], [1, 1], [1, 1], [1, -1], [0, -1], [1, -1]]) {
        a.position.set([x(donnees.debut + q), 0, z(i) + cote * EPAIS], s * 3); a.pied[s] = pied; a.sommet[s] = h; a.facteur[s] = p.sommet / plafond; a.numero[s] = i; a.couleur.set(c, s * 3); s++;
      }
      if (q < n - 1) for (const f of [0, 2, 4]) index.push(d + f, d + f + 6, d + f + 1, d + f + 1, d + f + 6, d + f + 7);
    }
  });
  const g = new T.BufferGeometry(); for (const [nom, v] of Object.entries(a)) g.setAttribute(nom, new T.BufferAttribute(v, v.length / S)); g.setIndex(index);
  for (const m of [relief, reflet]) if (m) m.geometry.dispose();
  relief.geometry = g; reflet.geometry = g; accentuer();
}

function accentuer() { liste.forEach((p, i) => { u.accent.value[i] = !etat.choisi || etat.compares.length > 1 || p === etat.choisi ? 1 : 0.3; }); }

function creer() {
  const plein = new T.ShaderMaterial({ uniforms: { ...u, sens: { value: 1 } }, side: T.DoubleSide, vertexShader: SOMMETS, fragmentShader: `
    uniform vec3 fond; uniform float opacite; varying float vY, vSommet, vAccent, vPied; varying vec3 c;
    void main() {
      float t = vSommet > .0005 ? vY / vSommet : 0.;
      vec3 corps = mix(fond * 1.1, c * .6, pow(t, 1.8) * smoothstep(0., .1, vSommet + .02));
      float pixels = (vSommet - vY) / max(fwidth(vY), 1e-5), crete = 1. - smoothstep(1.1, 2.6, pixels);
      corps = mix(corps, mix(c, vec3(1.), .3), crete * mix(.22, 1., smoothstep(.0, .03, vSommet)));
      gl_FragColor = vec4(mix(fond, corps, vAccent * opacite), 1.);
    }` });
  const miroir = new T.ShaderMaterial({ uniforms: { ...u, sens: { value: -1 } }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: SOMMETS, fragmentShader: `
    uniform float opacite; varying float vY, vSommet, vAccent, vPied; varying vec3 c;
    void main() { float t = vSommet > .0005 ? vY / vSommet : 0.; gl_FragColor = vec4(c * .09 * pow(t, 1.5) * exp(-vY * 5.) * vAccent * opacite, 1.); }` });
  relief = new T.Mesh(new T.BufferGeometry(), plein); reflet = new T.Mesh(new T.BufferGeometry(), miroir); reflet.renderOrder = -1;
  for (const m of [relief, reflet]) { m.frustumCulled = false; groupe.add(m); }
  sol = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x6b6488, transparent: true })); groupe.add(sol);
  curseur = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { o: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float o; varying vec2 p; void main() { gl_FragColor = vec4(vec3(.75, .8, 1.) * o * (.05 + .3 * pow(1. - p.y, 3.) + .5 * smoothstep(.985, 1., p.y)), 1.); }' }));
  curseur.rotation.y = Math.PI / 2; curseur.visible = false; groupe.add(curseur);
  construire(); tracerSol();
}

function tracerSol() { const p = profondeur() / 2 + 0.1, v = []; for (let a = donnees.debut; a <= donnees.fin; a += 10) v.push(x(a), 0, -p, x(a), 0, p); sol.geometry.dispose(); sol.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)); }

const hauteur = (p, n) => (n / p.sommet) * HAUT * (1 + (p.sommet / plafond - 1) * u.vrai.value) * u.pousse.value * u.etire.value;
const cle = () => `${etat.sexe}|${etat.compares.map((p) => p.i)}|${etat.choisi && !liste.includes(etat.choisi) ? etat.choisi.i : ''}`;
let derniereCle = '';

export default {
  id: 'montagnes', groupe, frise: 'libre', creer,
  cadre() {
    Object.assign(limites, { elMin: 0.06, elMax: 1.45, azMin: -Infinity, azMax: Infinity, zoomMin: 0.3, zoomMax: 1.8 }); mouvement.tourne = 0;
    const portrait = (ecran.largeur - ecran.gauche) / ecran.hauteur < 0.8, p = profondeur(), peu = liste.length <= 5; u.etire.value = (portrait ? 1.55 : 1) * (peu ? 1.35 : 1);
    return { x: 0, y: HAUT * (portrait ? 0.5 : 0.3), z: p * 0.06, largeur: portrait ? 1.74 : 1.82, hauteur: portrait ? (peu ? 1.05 : 1.25) : peu ? 0.82 : 0.95, az: portrait ? (peu ? -0.34 : -0.5) : -0.42, el: portrait ? (peu ? 0.42 : 0.56) : 0.44 };
  },
  regler({ sexe, annee, choisi, compares, vrai }) {
    Object.assign(etat, { sexe, annee, choisi, compares, vrai }); const c = cle();
    if (!derniereCle) { derniereCle = c; if (relief) { construire(); tracerSol(); } } else if (c !== derniereCle) { derniereCle = c; suivante = true; } accentuer();
  },
  opacite(o) { u.opacite.value = o; if (!suivante) u.pousse.value = Math.max(0.001, o); sol.material.opacity = 0.32 * o; groupe.visible = o > 0.001; },
  image(dt) {
    u.vrai.value = glisser(u.vrai.value, etat.vrai || etat.compares.length > 1 ? 1 : 0, 4, dt);
    // Quand la liste change, les anciennes montagnes rentrent dans le sol, puis les nouvelles poussent.
    if (suivante) { u.pousse.value -= dt * 4; if (u.pousse.value <= 0.02) { u.pousse.value = 0.02; construire(); tracerSol(); suivante = false; pousse = true; } } else if (pousse) { u.pousse.value = Math.min(1, u.pousse.value + dt * 2.2); if (u.pousse.value >= 1) pousse = false; }
    curseur.visible = etat.annee !== null; if (etat.annee !== null) { const p = profondeur() + 0.2; const h = HAUT * u.etire.value; curseur.position.set(x(etat.annee), h * 0.55, 0); curseur.scale.set(p, h * 1.1, 1); curseur.material.uniforms.o.value = u.opacite.value; }
  },
  etiquettes() {
    const v = new T.Vector3(), petit = ecran.largeur - ecran.gauche < 700, avant = profondeur() / 2 + 0.16;
    for (let a = donnees.debut; a <= donnees.fin; a += petit ? 20 : 10) { const e = projeter(v.set(x(a), 0, avant)); if (e) ecrire(String(a), e.x, e.y + 8, { taille: petit ? 13 : 15, gras: 600, couleur: '#b9b4cc' }); }
    if (etat.annee !== null) {
      const e = projeter(v.set(x(etat.annee), HAUT * 1.16 * u.etire.value, -profondeur() / 2)); if (e) ecrire(String(Math.round(etat.annee)), e.x, e.y - 8, { taille: 19, gras: 800, force: true });
      const presents = liste.map((p, i) => [naissancesLisses(p, etat.annee), p, i]).filter((q) => q[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, petit ? 6 : 10);
      for (const [n, p, i] of presents) { const f = projeter(v.set(x(etat.annee), hauteur(p, n), z(i))); if (!f) continue; const c = css(eclaircir(teinte(p.epoque), 0.5)); dessiner((t) => { t.beginPath(); t.arc(f.x, f.y, 4, 0, 7); t.fillStyle = c; t.fill(); }); ecrire(`${p.nom} ${nombre(Math.round(n / 5) * 5)}`, f.x + 9, f.y, { taille: 14, gras: 700, couleur: c, ancre: 'gauche' }); }
      return;
    }
    const ordre = liste.map((p, i) => [p, i]).sort((a, b) => (b[0] === etat.choisi) - (a[0] === etat.choisi) || b[0].sommet - a[0].sommet); let n = 0; const max = petit ? 18 : 44;
    for (const [p, i] of ordre) {
      if (n >= max) break; const e = projeter(v.set(x(p.anneeSommet), hauteur(p, p.sommet), z(i))); if (!e) continue; const moi = p === etat.choisi || etat.compares.length > 1; if (etat.choisi && !moi) continue;
      if (ecrire(p.nom, e.x, e.y - 11, { taille: moi ? 19 : petit ? 13 : 14, gras: moi ? 800 : 700, marge: petit ? 1 : 3, couleur: css(eclaircir(teinte(p.epoque), 0.55)), force: moi })) { n++; if (moi) ecrire(`${nombre(p.sommet)} · ${p.anneeSommet}`, e.x, e.y - 31, { taille: 14, gras: 600, force: true }); }
    }
  },
  toucher(px, py) {
    let mieux = null, d = 26; const v = new T.Vector3();
    liste.forEach((p, i) => { for (let a = donnees.debut; a <= donnees.fin; a += 1) { const n = naissances(p, a); if (n < p.sommet * 0.06) continue; const e = projeter(v.set(x(a), hauteur(p, n) * 0.8, z(i))); if (!e) continue; const l = Math.hypot(e.x - px, e.y - py); if (l < d) { d = l; mieux = p; } } });
    return mieux;
  },
  semer(n, position, couleur) {
    if (!relief) creer(); if (cle() !== derniereCle || suivante) { suivante = null; derniereCle = cle(); construire(); tracerSol(); }
    for (let k = 0; k < n; k++) { const i = Math.floor(Math.random() * liste.length), p = liste[i]; let a, h, essai = 0; do { a = donnees.debut + Math.floor(Math.random() * donnees.annees); h = naissances(p, a) / p.sommet; } while (h < Math.random() && ++essai < 12); position.set([x(a), h * HAUT * u.etire.value * (etat.vrai ? p.sommet / plafond : 1) * Math.sqrt(Math.random()), z(i)], k * 3); couleur.set(teinte(p.epoque), k * 3); }
  },
  get liste() { return liste; },
};
let pousse = false;

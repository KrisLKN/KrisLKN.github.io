// La France en relief. Deux lectures : le prénom le plus donné dans chaque département, année par année ;
// ou la carte d'un prénom choisi, décennie par décennie.
import * as T from '../../commun/three.js';
import { donnees, chargerCarte, departements } from '../donnees.js';
import { teinte, categorie, NUIT } from '../couleurs.js';
import { ecran, borner, glisser, mixer, ecrire, projeter, mouvement, limites, camera } from '../../commun/scene.js';
import { virgule } from '../textes.js';
import { departements as lieux } from '../../commun/territoires.js';

const UNITE = 1 / 1000, BASE = 0.02, HAUT = 0.42;
const groupe = new T.Group(), etat = { sexe: 'f', annee: 2025, choisi: null };
let relief = null, bords = null, opacite = 0, lecture = null, pret = false; const centres = [], aires = [];
/** Pour chaque département : couleur et hauteur affichées, couleur et hauteur visées, texte. */
let cases = [];
const uniforme = { v: { value: Array.from({ length: 104 }, () => new T.Vector4(0.2, 0.2, 0.3, BASE)) }, o: { value: 0 } };

function centre(p) { let a = 0, x = 0, y = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const c = p[j] * p[i + 1] - p[i] * p[j + 1]; a += c; x += (p[j] + p[i]) * c; y += (p[j + 1] + p[i + 1]) * c; } return { x: x / (3 * a), y: y / (3 * a), aire: Math.abs(a / 2) }; }

function construire() {
  const pos = [], cote = [], num = [], ligne = [], ligneNum = [];
  lieux.forEach((lieu, d) => {
    const grand = lieu.loupe || lieu.contours, morceaux = [...lieu.contours, ...(lieu.loupe || [])], c = centre(grand[0]); centres.push(new T.Vector3(c.x * UNITE, 0, c.y * UNITE)); aires.push(grand.reduce((t, p) => t + centre(p).aire, 0));
    for (const plat of morceaux) {
      const p = []; for (let i = 0; i < plat.length; i += 2) p.push(new T.Vector2(plat[i] * UNITE, plat[i + 1] * UNITE));
      if (T.ShapeUtils.isClockWise(p)) p.reverse();
      for (const f of T.ShapeUtils.triangulateShape(p, [])) for (const i of [f[0], f[2], f[1]]) { pos.push(p[i].x, 1, p[i].y); cote.push(0); num.push(d); }
      p.forEach((a, i) => { const b = p[(i + 1) % p.length]; for (const [q, h] of [[a, 0], [a, 1], [b, 0], [b, 0], [a, 1], [b, 1]]) { pos.push(q.x, h, q.y); cote.push(1); num.push(d); } ligne.push(a.x, 1, a.y, b.x, 1, b.y); ligneNum.push(d, d); });
    }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('cote', new T.Float32BufferAttribute(cote, 1)); g.setAttribute('num', new T.Float32BufferAttribute(num, 1));
  relief = new T.Mesh(g, new T.ShaderMaterial({ uniforms: uniforme, side: T.DoubleSide,
    vertexShader: 'attribute float cote, num; uniform vec4 v[104]; varying vec3 c; varying float k, h; void main() { vec4 q = v[int(num + .5)]; c = q.rgb; k = cote; h = position.y; vec3 p = position; p.y *= q.a; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float o; varying vec3 c; varying float k, h; void main() { vec3 q = k > .5 ? c * mix(.12, .52, h) : c * .86; gl_FragColor = vec4(mix(vec3(.043, .035, .086), q, o), 1.); }' }));
  const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(ligne, 3)); l.setAttribute('num', new T.Float32BufferAttribute(ligneNum, 1));
  bords = new T.LineSegments(l, new T.ShaderMaterial({ uniforms: uniforme, transparent: true, vertexShader: 'attribute float num; uniform vec4 v[104]; varying vec3 c; void main() { vec4 q = v[int(num + .5)]; c = q.rgb; vec3 p = position; p.y = q.a + .0012; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform float o; varying vec3 c; void main() { gl_FragColor = vec4(mix(c, vec3(1.), .42), .62 * o); }' }));
  for (const m of [relief, bords]) { m.frustumCulled = false; groupe.add(m); }
  cases = lieux.map(() => ({ c: [0.16, 0.14, 0.24], h: BASE, cBut: [0.16, 0.14, 0.24], hBut: BASE, nom: '', valeur: 0 }));
}

/** Prépare la lecture en cours : premiers prénoms, ou carte du prénom choisi. */
async function lire() {
  if (!pret) return; const jeton = {}; lecture = jeton; const carte = donnees.carte, indice = new Map(carte.departements.map((c, i) => [c, i]));
  if (etat.choisi) {
    const p = etat.choisi, l = await departements(p); if (lecture !== jeton) return; const d = Math.floor((etat.annee - donnees.debut) / 10), totaux = carte.totaux[p.sexe];
    let max = 0; if (l) for (const [q, v] of Object.entries(l)) for (const [i, n] of Object.entries(v)) if (totaux[q][i] > 300) max = Math.max(max, n / totaux[q][i]);
    cases.forEach((k, i) => { const j = indice.get(lieux[i].code), n = l?.[d]?.[j] || 0, part = j !== undefined && totaux[d][j] ? n / totaux[d][j] : 0, f = max ? Math.min(1, part / max) : 0; Object.assign(k, { nom: '', valeur: part * 1000, n, hBut: BASE + HAUT * f, cBut: teinte(p.epoque).map((x, c) => mixer([0.15, 0.13, 0.23][c], x, f ** 0.7)) }); });
    this_.vide = !l; this_.decennie = d; return;
  }
  const a = Math.round(etat.annee) - donnees.debut, s = etat.sexe || 'f'; for (const k of cases) Object.assign(k, { nom: '', valeur: 0, hBut: BASE, cBut: [0.16, 0.14, 0.24] });
  for (const bloc of carte[s][a].split(' ')) { if (!bloc) continue; const [d, p, part] = bloc.split('.').map((v) => parseInt(v, 36)), i = lieux.findIndex((q) => q.code === carte.departements[d]); if (i < 0) continue; const nom = carte.prenoms[p]; Object.assign(cases[i], { nom, valeur: part, hBut: BASE + HAUT * Math.min(1, (part / 180) ** 0.8), cBut: categorie(nom) }); }
  this_.vide = false;
}

const this_ = {
  id: 'france', groupe, frise: 'annee', obligatoire: true, vide: false, decennie: 12,
  creer() {},
  async charger() { if (pret) return; await chargerCarte(); construire(); pret = true; await lire(); },
  cadre() { Object.assign(limites, { elMin: 0.25, elMax: 1.5, azMin: -0.9, azMax: 0.9, zoomMin: 0.16, zoomMax: 1.5 }); mouvement.tourne = 0; return { x: -0.02, y: 0.02, z: 0.02, largeur: 1.05, hauteur: 0.86, az: -0.16, el: 0.95 }; },
  regler({ sexe, annee, choisi }) { Object.assign(etat, { sexe: choisi ? choisi.sexe : sexe || 'f', annee: annee ?? donnees.fin, choisi }); return lire(); },
  opacite(o) { opacite = o; uniforme.o.value = o; groupe.visible = o > 0.001; },
  image(dt) { cases.forEach((k, i) => { k.h = glisser(k.h, k.hBut * Math.max(0.05, opacite), 5, dt); for (let c = 0; c < 3; c++) k.c[c] = glisser(k.c[c], k.cBut[c], 6, dt); uniforme.v.value[i].set(k.c[0], k.c[1], k.c[2], k.h); }); },
  etiquettes() {
    if (!pret) return; const v = new T.Vector3(), d = camera.position.length(), zoom = 3.4 / d;
    const ordre = cases.map((k, i) => i).sort((a, b) => (etat.choisi ? cases[b].valeur - cases[a].valeur : aires[b] - aires[a])); let n = 0;
    for (const i of ordre) {
      const k = cases[i]; if (!k.nom && !(etat.choisi && k.n)) continue; if (etat.choisi && n >= 12) break; const e = projeter(v.set(centres[i].x, k.h, centres[i].z)); if (!e) continue; const place = Math.sqrt(aires[i]) * UNITE * (ecran.hauteur / 2) / (d * Math.tan((camera.fov * Math.PI) / 360)) * 1.45;
      const texte = etat.choisi ? `${lieux[i].nom} ${virgule(k.valeur)} ‰` : k.nom, taille = etat.choisi ? 14 : borner(11.5 * zoom ** 0.5, 11.5, 17);
      if (ecrire(texte, e.x, e.y, { taille, gras: 700, couleur: '#ffffff', serre: etat.choisi ? 0 : place * 1.5, contour: 'rgba(14, 8, 24, .84)', marge: 1 })) n++;
    }
  },
  /** Département sous le doigt : on cherche le dessus le plus proche de la caméra. */
  viser(x, y) {
    if (!pret) return null; const r = new T.Raycaster(); r.setFromCamera(new T.Vector2((x / ecran.largeur) * 2 - 1, 1 - (y / ecran.hauteur) * 2), camera); const { origin: o, direction: d } = r.ray; let mieux = null, loin = Infinity;
    lieux.forEach((lieu, i) => { const t = (cases[i].h - o.y) / d.y; if (t < 0 || t > loin) return; const px = (o.x + d.x * t) / UNITE, pz = (o.z + d.z * t) / UNITE; for (const p of [...lieu.contours, ...(lieu.loupe || [])]) { let dedans = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if (p[a + 1] > pz !== p[b + 1] > pz && px < ((p[b] - p[a]) * (pz - p[a + 1])) / (p[b + 1] - p[a + 1]) + p[a]) dedans = !dedans; if (dedans) { loin = t; mieux = i; } } });
    return mieux === null ? null : { departement: lieux[mieux].nom, ...cases[mieux] };
  },
  toucher(x, y) { const c = this_.viser(x, y); if (!c || etat.choisi || !c.nom) return null; return donnees.prenoms.find((p) => p.nom === c.nom && p.sexe === etat.sexe) || null; },
  semer(n, position, couleur) { const p = relief?.geometry.attributes.position, total = p ? p.count / 3 : 0; for (let k = 0; k < n; k++) { if (!total) { position.set([(Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6], k * 3); couleur.set(NUIT, k * 3); continue; } let i = Math.floor(Math.random() * total) * 3; for (let q = 0; q < 30 && relief.geometry.attributes.cote.array[i] > 0.5; q++) i = Math.floor(Math.random() * total) * 3; const c = cases[relief.geometry.attributes.num.array[i]]; let a = Math.random(), b = Math.random(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const m = (o) => p.array[i * 3 + o] + (p.array[i * 3 + 3 + o] - p.array[i * 3 + o]) * a + (p.array[i * 3 + 6 + o] - p.array[i * 3 + o]) * b; position.set([m(0), c.hBut, m(2)], k * 3); couleur.set(c.cBut, k * 3); } },
  get maximum() { return cases.map((k, i) => ({ ...k, departement: lieux[i]?.nom })).sort((a, b) => b.valeur - a.valeur)[0]; },
  /** Combien de départements chaque prénom tient-il en tête ? */
  get partage() { const m = new Map(); for (const k of cases) if (k.nom) m.set(k.nom, (m.get(k.nom) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); },
};
export default this_;

// Le vase : la pyramide des âges, tournée comme une poterie. La hauteur est l'âge, le rayon est le nombre
// d'habitants de cet âge : les hommes à gauche, les femmes à droite. La forme est calculée par la carte graphique.
import * as T from '../commun/three.js';
import { ecran, borner, glisser, projeter, ecrire, dessiner, limites, mouvement, camera, ombrer } from '../commun/scene.js';
import { lineaire, hexa } from '../commun/outils.js';

export const AGES = 101, COL = 0.085, VENTRE = 0.52, HAUT = 2.05;
const EPAIS = 0.022;

/** Apprend à une matière la forme du vase. profils : une texture, deux lignes par vase (hommes, femmes). */
function tourner(m, u, { peinte = true, plusieurs = false } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const forme = `
      uniform sampler2D profils; attribute vec3 tour; ${plusieurs ? 'attribute float rangee; attribute float vif;' : 'const float rangee = 0.;'}
      varying float vHaut; varying float vDedans; ${plusieurs ? 'varying float vVif;' : ''}
      float brut(float h, int l) { float x = clamp(h * ${AGES}. - .5, 0., ${AGES - 1}.); int i = int(floor(x)); return mix(texelFetch(profils, ivec2(i, l), 0).r, texelFetch(profils, ivec2(min(i + 1, ${AGES - 1}), l), 0).r, x - float(i)); }
      vec3 surLeVase(float h, float a) { int l = int(rangee + .5) * 2; float w = smoothstep(0., 1., .5 + .5 * cos(a)), r = ${COL} + ${VENTRE} * mix(brut(h, l), brut(h, l + 1), w) - tour.z * ${EPAIS}; return vec3(cos(a) * r, h * ${HAUT.toFixed(3)} + (tour.z > .1 && tour.z < .9 ? .012 : 0.), sin(a) * r); }`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${forme}`)
      .replace('#include <beginnormal_vertex>', `float hh = tour.x, aa = tour.y; vec3 dh = surLeVase(min(hh + .004, 1.), aa) - surLeVase(max(hh - .004, 0.), aa), da = surLeVase(hh, aa + .03) - surLeVase(hh, aa - .03); vec3 objectNormal = normalize(cross(dh, da)) * (tour.z > .9 ? -1. : 1.); if (tour.z > .1 && tour.z < .9) objectNormal = vec3(0., 1., 0.);`)
      .replace('#include <begin_vertex>', `vec3 transformed = surLeVase(tour.x, tour.y); vHaut = tour.x; vDedans = tour.z; ${plusieurs ? 'vVif = vif;' : ''}`);
    if (!peinte) return;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float annee, naissance, dore, trait; uniform vec3 blanc, cobalt, bleu, or; varying float vHaut, vDedans; ${plusieurs ? 'varying float vVif;' : ''} float estOr = 0.;`)
      .replace('#include <color_fragment>', `
        float ne = annee - vHaut * ${AGES}., net = max(fwidth(ne), .04);
        float boom = smoothstep(1946. - net, 1946. + net, ne) * (1. - smoothstep(1974. - net, 1974. + net, ne));
        float decennie = abs(fract(ne / 10. + .5) - .5) * 10., filet = (1. - smoothstep(.12, .12 + net * 1.4, decennie)) * trait;
        vec3 c = mix(blanc, cobalt, boom); c = mix(c, mix(bleu, vec3(.75, .82, 1.), boom), filet * .85);
        estOr = dore * (1. - smoothstep(.62, .62 + net, abs(ne - naissance - .5))); c = mix(c, or, estOr);
        diffuseColor.rgb = mix(c, blanc * .82, step(.5, vDedans)) ${plusieurs ? '* mix(.62, 1., vVif)' : ''};`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .24, estOr);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1., estOr);');
  }; return m;
}

/** La grille du vase : paroi extérieure, lèvre, puis intérieur du col. tour = (hauteur, angle, 0 dehors … 1 dedans). */
function grille(rangs, tours) {
  const l = []; for (let i = 0; i <= rangs; i++) l.push([i / rangs, 0]); l.push([1, 0.35], [1, 0.65]); for (let i = 0; i <= 10; i++) l.push([1 - i * 0.03, 1]);
  const v = [], index = [], n = tours + 1; for (const [h, c] of l) for (let k = 0; k < n; k++) v.push(h, (k / tours) * 2 * Math.PI, c);
  for (let r = 1; r < l.length; r++) for (let k = 0; k < tours; k++) { const a = (r - 1) * n + k, b = a + 1, c = a + n, d = c + 1; index.push(a, c, b, b, c, d); }
  return { tour: new T.Float32BufferAttribute(v, 3), index };
}
const encres = () => ({ blanc: { value: new T.Vector3(...lineaire(hexa('#fbf8f3'))) }, cobalt: { value: new T.Vector3(...lineaire(hexa('#1c3a9c'))) }, bleu: { value: new T.Vector3(...lineaire(hexa('#5f82cf'))) }, or: { value: new T.Vector3(...lineaire(hexa('#f0b429'))) } });
const texture = (lignes) => { const t = new T.DataTexture(new Float32Array(AGES * lignes), AGES, lignes, T.RedFormat, T.FloatType); t.needsUpdate = true; return t; };

export function creerVase({ lire, textes }) {
  const groupe = new T.Group(), profils = texture(2), cible = new Float32Array(AGES * 2), u = { profils: { value: profils }, annee: { value: 2026 }, naissance: { value: 2000 }, dore: { value: 0 }, trait: { value: 1 }, ...encres() }; let direct = true, orBut = 0, plateau = null;
  const v = new T.Vector3(), d = profils.image.data;
  const rayon = (h, femmes) => { const x = borner(h * AGES - 0.5, 0, AGES - 1), i = Math.floor(x), o = femmes ? AGES : 0; return COL + VENTRE * (d[o + i] + (d[o + Math.min(AGES - 1, i + 1)] - d[o + i]) * (x - i)); };
  return {
    groupe,
    creer() {
      const { tour, index } = grille(300, 120), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(tour.count * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(tour.count * 3), 3)); g.setAttribute('tour', tour); g.setIndex(index);
      const vase = new T.Mesh(g, tourner(new T.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.75, side: T.DoubleSide }), u)); vase.customDepthMaterial = tourner(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), u, { peinte: false }); vase.castShadow = vase.receiveShadow = true; vase.frustumCulled = false; vase.position.y = 0.05;
      const terre = new T.MeshStandardMaterial({ color: 0x8f4a35, roughness: 0.82, envMapIntensity: 0.4 }), pied = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 96), new T.MeshPhysicalMaterial({ color: 0xf4efe8, roughness: 0.4, clearcoat: 0.6 }));
      plateau = new T.Mesh(new T.CylinderGeometry(0.84, 0.8, 0.055, 96), terre); plateau.position.y = -0.0275; const dessous = new T.Mesh(new T.CylinderGeometry(0.2, 0.26, 0.3, 48), terre); dessous.position.y = -0.2; pied.name = 'pied'; pied.position.y = 0.025; for (const m of [plateau, dessous, pied]) { m.castShadow = m.receiveShadow = true; groupe.add(m); } groupe.add(vase); groupe.position.y = 0;
    },
    cadre() { Object.assign(limites, { elMin: -0.12, elMax: 1.35, azMin: -Infinity, azMax: Infinity, zoomMin: 0.18, zoomMax: 1.6 }); mouvement.tourne = 0; mouvement.balance = 0.22; return { x: 0, y: HAUT / 2 + 0.03, z: 0, largeur: 1.16, hauteur: 1.17, az: 0, el: 0.17 }; },
    regler(e) { lire(e.lieu, e.temps, cible); u.annee.value = e.temps; if (e.naissance) u.naissance.value = e.naissance; orBut = e.naissance && e.temps > e.naissance ? 1 : 0; if (e.lecture) direct = true; },
    presence(p) { groupe.scale.set(0.7 + 0.3 * p, Math.max(0.001, p), 0.7 + 0.3 * p); },
    image(dt) { let reste = 0; for (let i = 0; i < d.length; i++) { d[i] = direct ? cible[i] : glisser(d[i], cible[i], 7, dt); reste += Math.abs(d[i] - cible[i]); } if (reste) profils.needsUpdate = true; if (reste === 0 || direct) profils.needsUpdate = true; direct = false; u.dore.value = glisser(u.dore.value, orBut, 5, dt); const p = groupe.getObjectByName('pied'), r = Math.max(rayon(0, 0), rayon(0, 1)) * 0.8; p.scale.set(r, 0.05, r); },
    etiquettes(e) {
      const petit = ecran.largeur - ecran.gauche < 700, t = petit ? 14 : 17, y = (age) => 0.05 + (age / AGES) * HAUT, cote = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), ici = (s, h) => projeter(v.set(cote.x * s, h, cote.z * s)), bord = (age, s) => { const h = age / AGES; return Math.max(rayon(h, 0), rayon(h, 1)) * s; };
      const regle = ici(-0.98, 1)?.x ?? 0, x0 = Math.max(ecran.gauche + 14, regle - 40);
      for (let a = 0; a <= 100; a += 20) { const p = ici(bord(a, -1) - 0.03, y(a)); if (!p) continue; ecrire(textes.age(a), x0, p.y, { taille: t, gras: 600, couleur: '#6d4a3d', ancre: 'gauche' }); const debut = x0 + (petit ? 50 : 62); if (p.x > debut) dessiner((c) => { c.strokeStyle = 'rgba(109, 74, 61, .38)'; c.lineWidth = 1; c.beginPath(); c.moveTo(debut, p.y); c.lineTo(p.x, p.y); c.stroke(); }); }
      // « Hommes » et « Femmes » sont peints sur la porcelaine : ils tournent avec elle.
      for (const f of [0, 1]) { const a = f ? 1.0 : Math.PI - 1.0, h = 9 / AGES, r = rayon(h, f), face = (Math.cos(a) * camera.position.x + Math.sin(a) * camera.position.z) / Math.hypot(camera.position.x, camera.position.z); if (face < 0.3) continue; const p = projeter(v.set(Math.cos(a) * r, y(9), Math.sin(a) * r)); if (p) ecrire(textes[f ? 'femmes' : 'hommes'], p.x, p.y, { taille: t, gras: 700, couleur: '#1c3a9c', contour: 'rgba(251, 248, 243, .9)' }); }
      if (e.naissance) { const age = e.temps - e.naissance - 0.5, p = age >= 0 && age <= 100 && ici(bord(age, 1) + 0.05, y(age)); if (p) ecrire(textes.toi(Math.floor(age)), p.x, p.y, { taille: t + 2, gras: 700, couleur: '#7a4d00', contour: 'rgba(255, 246, 225, .9)', ancre: 'gauche' }); }
      for (const [texte, de, a] of textes.reperes(e)) { const age = e.temps - (de + a + 1) / 2; if (age < 3 || age > 97) continue; const p = ici(bord(age, 1) + 0.05, y(age)); if (p) texte.split('\n').forEach((l, k, tout) => ecrire(l, p.x, p.y + (k - (tout.length - 1) / 2) * t * 1.3, { taille: t - (k ? 1 : 0), gras: k ? 500 : 700, marge: 0, ancre: 'gauche' })); }
    },
  };
}

/** Le présentoir tournant : un petit vase par département, du plus jeune au plus âgé. */
export function creerCollection({ nombre, lireTous, textes, soleil }) {
  // Sur un téléphone, trois étages au lieu de quatre : les noms ont la place de tenir entre deux rangées.
  const petit = innerWidth < 900, ETAGES = petit ? 3 : 4, COLONNES = Math.ceil(nombre / ETAGES), R = petit ? 4.1 : 3.2, PAS = petit ? 1.5 : 1.25, TAILLE = 0.39, SOMMET = (ETAGES * PAS) / 2 + 0.1, groupe = new T.Group(), profils = texture(nombre * 2), cible = new Float32Array(AGES * nombre * 2), u = { profils: { value: profils }, annee: { value: 2026 }, naissance: { value: 2000 }, dore: { value: 0 }, trait: { value: 0.55 }, ...encres() };
  const places = Array.from({ length: nombre }, () => ({ rang: 0, a: 0, y: 0, vu: false })), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), E = new T.Vector3(), haut = new T.Vector3(0, 1, 0); let vases = null, orBut = 0, bouge = true, choisi = -1, montres = 0, cran = null; const d = profils.image.data, v = new T.Vector3();
  const angle = (rang) => ((Math.floor(rang / ETAGES) + 0.5) / COLONNES) * 2 * Math.PI, etage = (rang) => ((ETAGES - 1) / 2 - (rang % ETAGES)) * PAS;
  return {
    groupe, places,
    creer() {
      const { tour, index } = petit ? grille(52, 30) : grille(64, 36), g = new T.InstancedBufferGeometry(), vide = new Float32Array(tour.count * 3); g.setAttribute('position', new T.BufferAttribute(vide, 3)); g.setAttribute('normal', new T.BufferAttribute(vide.slice(), 3)); g.setAttribute('tour', tour); g.setIndex(index);
      g.setAttribute('rangee', new T.InstancedBufferAttribute(Float32Array.from({ length: nombre }, (_, i) => i), 1).setUsage(T.DynamicDrawUsage)); g.setAttribute('vif', new T.InstancedBufferAttribute(new Float32Array(nombre).fill(1), 1).setUsage(T.DynamicDrawUsage));
      vases = new T.InstancedMesh(g, tourner(new T.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 0.75, side: T.DoubleSide }), u, { plusieurs: true }), nombre); vases.customDepthMaterial = tourner(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), u, { peinte: false, plusieurs: true }); vases.castShadow = vases.receiveShadow = true; vases.frustumCulled = false; groupe.add(vases);
      const bois = new T.MeshStandardMaterial({ color: 0xc98a6c, roughness: 0.85, envMapIntensity: 0.35 }); for (let k = 0; k < ETAGES; k++) { const s = new T.Mesh(new T.RingGeometry(R - 0.34, R + 0.34, 128), bois); s.rotation.x = -Math.PI / 2; const bord = new T.Mesh(new T.CylinderGeometry(R + 0.34, R + 0.34, 0.03, 128, 1, true), bois); s.position.y = etage(k) - 0.005; bord.position.y = etage(k) - 0.02; s.receiveShadow = true; groupe.add(s, bord); }
      const fond = new T.Mesh(new T.CylinderGeometry(R - 0.34, R - 0.34, SOMMET * 2, 96), new T.MeshStandardMaterial({ color: 0xe2b29b, roughness: 1, envMapIntensity: 0.3 })); fond.receiveShadow = true; groupe.add(fond);
    },
    cadre(_, photo) {
      Object.assign(limites, { elMin: -0.12, elMax: 0.45, azMin: -Infinity, azMax: Infinity, zoomMin: 0.4, zoomMax: 1.7 }); mouvement.tourne = 0.045; mouvement.balance = 0;
      const t = Math.tan((camera.fov * Math.PI) / 360), l = photo || (ecran.largeur - ecran.gauche) / ecran.hauteur, h = photo ? 1 : (ecran.hauteur - ecran.haut - ecran.bas) / ecran.hauteur;
      // Les vases de devant sont plus près de l'œil que l'axe du présentoir : on recule d'autant.
      const largeur = l / h < 1.2 ? 2.5 : 3.6, hauteur = (petit ? 2.3 : 2.35) + R * t * h, y = petit ? -0.12 : -0.08, loin = Math.max(largeur / l, hauteur / h) / t;
      // L'œil se place juste au-dessus de l'étage du haut : on voit les tablettes sans voir derrière le présentoir.
      return { x: 0, y, z: 0, largeur, hauteur, az: angle(choisi >= 0 ? places[choisi].rang : 0), el: Math.asin(Math.min(0.3, (etage(0) + 0.3 - y) / loin)), oeil: true };
    },
    /** ordre : le rang de chaque département ; lireTous remplit les profils. */
    regler(e, rangs) { lireTous(e.temps, cible); rangs.forEach((r, i) => { places[i].la = r >= 0; if (r >= 0) places[i].rang = r; }); u.annee.value = e.temps; if (e.naissance) u.naissance.value = e.naissance; orBut = e.naissance && e.temps > e.naissance ? 1 : 0; choisi = e.lieu ? e.lieu.i : -1; bouge = true; if (!groupe.visible) cran = null; },
    presence(p) { groupe.scale.setScalar(Math.max(0.001, 0.6 + 0.4 * p)); groupe.visible = p > 0.01; },
    image(dt) {
      let reste = 0; for (let i = 0; i < d.length; i++) { const x = glisser(d[i], cible[i], 8, dt); reste += Math.abs(x - cible[i]); d[i] = x; } if (reste > 1e-4 || bouge) { profils.needsUpdate = true; bouge = reste > 1e-4; } u.dore.value = glisser(u.dore.value, orBut, 5, dt); const { vif, rangee } = vases.geometry.attributes;
      // Les vases du fond sont cachés par le présentoir : on ne les dessine que s'ils dépassent, vus d'en haut.
      const loin = Math.hypot(camera.position.x, camera.position.z), vers = Math.atan2(camera.position.x, camera.position.z), bord = ((SOMMET - Math.abs(camera.position.y)) * (2 * R - 0.34)) / Math.max(0.1, loin - R + 0.34) < HAUT * TAILLE - PAS / 2 - 0.1 + 0.05 ? -1.1 : Math.cos(Math.acos(Math.min(1, (R - 0.34) / loin)) + 0.7); let n = 0, somme = 0;
      places.forEach((p, i) => { const a = angle(p.rang), y = etage(p.rang); if (!p.vu) { p.a = a; p.y = y; p.vu = true; } p.a = glisser(p.a, a, 4, dt); p.y = glisser(p.y, y, 4, dt); p.s = glisser(p.s ?? 0, p.la ? TAILLE : 0, 6, dt); if (p.s < 1e-3 || Math.cos(p.a - vers) < bord) return; const s = p.s; rangee.array[n] = i; somme += (i + 1) * (i + 1); vases.setMatrixAt(n, M.compose(P.set(Math.sin(p.a) * R, p.y, Math.cos(p.a) * R), Q.setFromAxisAngle(haut, p.a), E.setScalar(s))); vif.array[n] = choisi < 0 || choisi === i ? 1 : 0; n += 1; });
      vases.count = n; vases.instanceMatrix.needsUpdate = vif.needsUpdate = rangee.needsUpdate = true; if (somme !== montres) { montres = somme; ombrer(); }
      // Le soleil suit le regard, par petits crans : aucun vase ne reste dans l'ombre du présentoir.
      const c = Math.round(vers / 0.03); if (c !== cran) { cran = c; soleil(c * 0.03); ombrer(); }
    },
    etiquettes(e) {
      const c = Math.atan2(camera.position.x, camera.position.z), petit = ecran.largeur - ecran.gauche < 700; const l = places.map((p, i) => [!p.la ? 9 : Math.abs(((p.a - c + 9 * Math.PI) % (2 * Math.PI)) - Math.PI), p, i]).filter((q) => q[0] < 0.62).sort((a, b) => (b[2] === choisi) - (a[2] === choisi) || a[0] - b[0]);
      for (const [, p, i] of l) { const q = projeter(v.set(Math.sin(p.a) * (R + 0.36), p.y - 0.045, Math.cos(p.a) * (R + 0.36))), base = q && projeter(v.set(Math.sin(p.a) * (R + 0.18), p.y, Math.cos(p.a) * (R + 0.18))); if (base) { q.y = Math.max(q.y, base.y + 3); const [nom, x] = textes.vase(i, e), sous = p.rang % ETAGES < ETAGES - 1 && projeter(v.set(Math.sin(p.a) * R, p.y - PAS + HAUT * TAILLE, Math.cos(p.a) * R)); if (ecrire(nom, q.x, q.y + (petit ? 10 : 13), { taille: petit ? 12 : 14, gras: 700, marge: 2 }) && (!sous || sous.y > q.y + (petit ? 36 : 40))) ecrire(x, q.x, q.y + (petit ? 26 : 30), { taille: petit ? 12 : 14, gras: 500, marge: 0, force: true }); } }
    },
    toucher(x, y) { let mieux = null, min = 60; for (let i = 0; i < nombre; i++) { const p = places[i], q = projeter(v.set(Math.sin(p.a) * R, p.y + TAILLE, Math.cos(p.a) * R)), c = Math.cos(p.a) * camera.position.z + Math.sin(p.a) * camera.position.x; if (!q || c < 0) continue; const dd = Math.hypot(q.x - x, (q.y - y) * 0.6); if (dd < min) { min = dd; mieux = i; } } return mieux; },
  };
}

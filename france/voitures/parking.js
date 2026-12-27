// Le parking : cent voitures, une par centième du parc. Quand la répartition change, les voitures sautent et changent de couleur.
import * as T from '../commun/three.js';
import { ecran, borner, glisser, limites, mouvement, rayon, graine, calme } from '../commun/scene.js';
import { lineaire, hexa } from '../commun/outils.js';

const LARGE = 0.64, LONG = 1.08, NOMBRE = 100;

/** Une petite voiture en trois morceaux : la peinture, les vitres, et les roues avec les phares. */
function modele() {
  const forme = (p) => { const s = new T.Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const extruder = (p, l, b, n = 3) => { const g = new T.ExtrudeGeometry(forme(p), { depth: l - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: n, steps: 1 }); g.translate(0, 0, -(l - 2 * b) / 2); g.rotateY(-Math.PI / 2); return g.index ? g.toNonIndexed() : g; };
  const caisse = extruder([[-0.44, 0.13], [-0.46, 0.22], [-0.44, 0.29], [-0.38, 0.32], [0.2, 0.32], [0.3, 0.3], [0.41, 0.265], [0.455, 0.215], [0.45, 0.13]], 0.47, 0.045), toit = extruder([[-0.335, 0.505], [-0.3, 0.535], [0.03, 0.535], [0.075, 0.508]], 0.36, 0.022, 2);
  const vitres = extruder([[-0.385, 0.33], [-0.335, 0.49], [0.075, 0.49], [0.2, 0.33]], 0.375, 0.022, 2), propre = (g) => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal'].includes(n)) g.deleteAttribute(n); return g; };
  const colorer = (g, c) => { const k = lineaire(hexa(c)), n = g.attributes.position.count; g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => k[i % 3]), 3)); return g; }, details = [];
  for (const z of [-0.265, 0.27]) for (const x of [-1, 1]) { const r = new T.CylinderGeometry(0.098, 0.098, 0.075, 20).toNonIndexed(); r.rotateZ(Math.PI / 2); r.translate(x * 0.212, 0.098, z); details.push(colorer(propre(r), '#23262e')); const j = new T.CylinderGeometry(0.05, 0.05, 0.08, 14).toNonIndexed(); j.rotateZ(Math.PI / 2); j.translate(x * 0.213, 0.098, z); details.push(colorer(propre(j), '#dfe5ea')); }
  for (const x of [-1, 1]) { const p = new T.SphereGeometry(0.036, 12, 8).toNonIndexed(); p.scale(1, 1, 0.5); p.translate(x * 0.155, 0.235, 0.492); details.push(colorer(propre(p), '#fff6cf')); const f = new T.BoxGeometry(0.055, 0.05, 0.03).toNonIndexed(); f.translate(x * 0.165, 0.245, -0.497); details.push(colorer(propre(f), '#e3263a')); }
  const plaque = new T.BoxGeometry(0.13, 0.035, 0.02).toNonIndexed(); plaque.translate(0, 0.165, 0.497); details.push(colorer(propre(plaque), '#ffffff'));
  return { peinture: T.mergeGeometries([propre(caisse), propre(toit)]), vitres: propre(vitres), details: T.mergeGeometries(details) };
}

export function creerParking({ couleurs }) {
  const groupe = new T.Group(), M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), E = new T.Vector3(), haut = new T.Vector3(0, 1, 0), teintes = couleurs.map((c) => lineaire(hexa(c))), pale = lineaire(hexa('#dbe4e6'));
  let colonnes = 10, peinture, vitres, details, bornes, dalle, lignes, arbres, presence = 0, choix = -1; const voitures = Array.from({ length: NOMBRE }, (_, i) => ({ i, type: 4, but: 4, saut: 1, attente: 0, borne: 0, c: [...teintes[4]], arrive: 0 }));
  /** La première rangée est devant ; on remplit de gauche à droite. */
  const place = (i) => { const r = Math.floor(i / colonnes), c = i % colonnes, R = Math.ceil(NOMBRE / colonnes); return [(c - (colonnes - 1) / 2) * LARGE, ((R - 1) / 2 - r) * LONG]; };
  function tracer() {
    const R = Math.ceil(NOMBRE / colonnes), l = colonnes * LARGE + 0.5, p = R * LONG + 0.5; dalle.geometry.dispose(); dalle.geometry = new T.RoundedBoxGeometry(l, 0.12, p, 4, 0.05); lignes.count = 0; let k = 0;
    for (let r = 0; r < R; r++) for (let c = 0; c <= colonnes; c++) lignes.setMatrixAt(k++, M.compose(P.set((c - colonnes / 2) * LARGE, 0.0015, ((R - 1) / 2 - r) * LONG), Q.identity(), E.set(0.03, 0.003, LONG * 0.8))); lignes.count = k; lignes.instanceMatrix.needsUpdate = true;
    const bord = []; for (let i = 0; i < 26; i++) { const a = graine(i + 3), cote = i % 4, x = cote < 2 ? (cote ? 1 : -1) * (l / 2 + 0.5 + a * 1.1) : (graine(i * 7) - 0.5) * (l + 2), z = cote < 2 ? (graine(i * 5 + 1) - 0.5) * p : -(p / 2 + 0.5 + a * 1.2); if (z < p * 0.3 && (colonnes === 20 || (cote < 2 && (cote || z > -p * 0.2)))) bord.push([x, z, 0.34 + graine(i * 3) * 0.3]); }
    arbres.forEach((m, q) => { m.count = bord.length; bord.forEach(([x, z, s], i) => m.setMatrixAt(i, M.compose(P.set(x, -0.1 + (q ? s * 1.25 : s * 0.35), z), Q.identity(), q ? E.setScalar(s) : E.set(s * 0.16, s * 0.9, s * 0.16)))); m.instanceMatrix.needsUpdate = true; });
  }
  return {
    groupe,
    creer() {
      const g = modele(), inst = (geo, mat, n = NOMBRE) => { const m = new T.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; groupe.add(m); return m; };
      peinture = inst(g.peinture, new T.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.18, envMapIntensity: 0.7 })); vitres = inst(g.vitres, new T.MeshPhysicalMaterial({ color: 0x2c4450, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.1 })); details = inst(g.details, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.6 }));
      const poteau = new T.RoundedBoxGeometry(0.09, 0.42, 0.07, 3, 0.03).toNonIndexed(), ecranBorne = new T.BoxGeometry(0.055, 0.09, 0.01).toNonIndexed(); poteau.translate(0, 0.21, 0); ecranBorne.translate(0, 0.33, 0.037); const teindre = (q, c) => { const k = lineaire(hexa(c)); q.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: q.attributes.position.count * 3 }, (_, i) => k[i % 3]), 3)); q.deleteAttribute('uv'); return q; };
      bornes = inst(T.mergeGeometries([teindre(poteau, '#ffffff'), teindre(ecranBorne, '#1746ff')]), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
      dalle = new T.Mesh(new T.BoxGeometry(1, 0.12, 1), new T.MeshStandardMaterial({ color: 0xd6dfe2, roughness: 0.95, envMapIntensity: 0.4 })); dalle.position.y = -0.06; dalle.receiveShadow = dalle.castShadow = true; groupe.add(dalle); lignes = inst(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 400); lignes.castShadow = false;
      arbres = [inst(new T.CylinderGeometry(1, 1.2, 1, 8), new T.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 1 }), 30), inst(new T.IcosahedronGeometry(1, 2), new T.MeshStandardMaterial({ color: 0x4fae7d, roughness: 0.95, envMapIntensity: 0.4 }), 30)]; tracer();
    },
    cadre() {
      Object.assign(limites, { elMin: 0.12, elMax: 1.5, azMin: -Infinity, azMax: Infinity, zoomMin: 0.16, zoomMax: 1.6 }); mouvement.tourne = 0; mouvement.balance = 0.12; const c = ecran.largeur - ecran.gauche > 640 ? 20 : 10; if (c !== colonnes) { colonnes = c; if (dalle) tracer(); }
      return colonnes === 10 ? { x: 0, y: 0, z: 0.35, largeur: 4.95, hauteur: 4.35, az: 0.3, el: 0.76 } : { x: 0.1, y: 0, z: 0.2, largeur: 8.1, hauteur: 3.9, az: 0.3, el: 0.68 };
    },
    /** parts : combien de voitures sur cent pour chaque énergie, dans l'ordre des couleurs. */
    regler(parts, energie) { choix = energie; let i = 0; parts.forEach((n, type) => { for (let k = 0; k < n && i < NOMBRE; k++, i++) { const v = voitures[i]; if (v.but !== type) { v.but = type; v.attente = (i % colonnes) * 0.025 + Math.floor(i / colonnes) * 0.03; v.saut = 0; } } }); },
    presence(p) { presence = p; groupe.visible = p > 0.002; dalle.scale.setScalar(Math.max(0.001, 0.8 + 0.2 * p)); },
    image(dt) {
      voitures.forEach((v, i) => {
        if (v.saut < 1) { v.attente -= dt; if (v.attente <= 0) v.saut = calme ? 1 : Math.min(1, v.saut + dt * 2.1); if (v.saut > 0.45) v.type = v.but; } const [x, z] = place(i), retard = ((i % colonnes) + Math.floor(i / colonnes) * 2) / 40, a = borner(presence * 1.9 - retard), s = Math.sin(v.saut * Math.PI), chute = (1 - a) ** 2 * 3;
        P.set(x, s * 0.55 + chute, z); Q.setFromAxisAngle(haut, v.saut < 1 ? v.saut * Math.PI * 2 : 0); E.setScalar(Math.max(0.001, Math.min(1, a * 3))); M.compose(P, Q, E); for (const m of [peinture, vitres, details]) m.setMatrixAt(i, M);
        const but = choix >= 0 && choix !== v.type ? teintes[v.type].map((c, k) => c * 0.16 + pale[k] * 0.84) : teintes[v.type]; for (let k = 0; k < 3; k++) v.c[k] = glisser(v.c[k], but[k], 14, dt); peinture.setColorAt(i, { r: v.c[0], g: v.c[1], b: v.c[2], toArray(t, o) { t[o] = v.c[0]; t[o + 1] = v.c[1]; t[o + 2] = v.c[2]; } });
        v.borne = glisser(v.borne, v.type === 0 && a > 0.9 ? 1 : 0, 7, dt); bornes.setMatrixAt(i, M.compose(P.set(x + 0.3, 0, z + 0.44), Q.identity(), E.set(1, Math.max(0.001, v.borne), 1)));
      }); for (const m of [peinture, vitres, details, bornes]) m.instanceMatrix.needsUpdate = true; peinture.instanceColor.needsUpdate = true;
    },
    /** L'énergie de la voiture touchée. */
    toucher(x, y) { peinture.computeBoundingSphere(); vitres.computeBoundingSphere(); const c = rayon(x, y).intersectObjects([peinture, vitres], false)[0]; return c ? voitures[c.instanceId].type : null; },
  };
}

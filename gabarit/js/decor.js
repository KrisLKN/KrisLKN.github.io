// Le matériel : barres, haltères, bancs, poulies… placé dans les mains ou au sol.
import * as T from '../vendor/three.js';

const V = (x, y, z) => new T.Vector3(x, y, z), Y = V(0, 1, 0);
const acier = new T.MeshStandardMaterial({ color: '#8d9299', roughness: 0.35, metalness: 0.7 }), fonte = new T.MeshStandardMaterial({ color: '#23252b', roughness: 0.6 });
const mousse = new T.MeshStandardMaterial({ color: '#2f323a', roughness: 0.75 }), jaune = new T.MeshStandardMaterial({ color: '#ffd21f', roughness: 0.55 }), tapisM = new T.MeshStandardMaterial({ color: '#e7e4dc', roughness: 0.95 }), cable = new T.MeshStandardMaterial({ color: '#4a4e57', roughness: 0.5 });
const boite = (w, h, d, m, r = 0.02) => new T.Mesh(new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m);
const tube = (r, l, m, seg = 20) => new T.Mesh(new T.CylinderGeometry(r, r, l, seg), m);
const place = (o, x, y, z) => { o.position.set(x, y, z); return o; };
// Oriente un cylindre (axe y) entre deux points.
function relie(o, a, b, etire = true) { const d = b.clone().sub(a), l = d.length() || 1e-4; o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(Y, d.normalize()); if (etire) o.scale.y = l; }
const cylindreX = (o) => { o.rotation.z = Math.PI / 2; return o; };

function haltere(r) {
  const g = new T.Group(); g.add(tube(0.014, 0.17, acier));
  for (const s of [-1, 1]) { const d = tube(r, 0.055, fonte, 8); d.position.y = s * 0.095; g.add(d); const c = tube(r * 0.55, 0.012, jaune, 20); c.position.y = s * 0.126; g.add(c); }
  return g;
}
function barre(r, long = 1.75) {
  const g = new T.Group(); g.add(tube(0.0145, long, acier));
  for (const s of [-1, 1]) { const d = tube(r, 0.045, fonte, 40); d.position.y = s * (long / 2 - 0.14); const c = tube(r * 0.72, 0.047, jaune, 40); c.position.copy(d.position); const e = tube(r * 0.6, 0.049, fonte, 40); e.position.copy(d.position); g.add(d, c, e); }
  return g;
}

const OBJETS = {
  tapis: ({ z = -0.35, travers }) => ({ fixe: [place(boite(travers ? 1.95 : 0.72, 0.012, travers ? 0.72 : 1.95, tapisM, 0.006), travers ? -0.45 : 0, 0.004, travers ? 0 : z)] }),
  banc: ({ incl = 0, z = 0, travers, long = 1.2, assise }) => {
    const g = new T.Group(), h = 0.44;
    if (travers) { g.add(place(boite(1.15, 0.09, 0.3, mousse), 0, h - 0.045, 0)); for (const x of [-0.42, 0.42]) g.add(place(boite(0.05, h - 0.09, 0.26, acier), x, (h - 0.09) / 2, 0)); g.position.z = z; return { fixe: [g] }; }
    const dossier = boite(0.29, 0.085, incl ? 0.82 : long, mousse), a = (incl * Math.PI) / 180;
    if (incl) { const p = new T.Group(); p.position.set(0, h - 0.02, -0.06); dossier.position.set(0, -0.0425, -0.4); p.rotation.x = a; p.add(dossier); g.add(p, place(boite(0.29, 0.085, 0.34, mousse), 0, h - 0.0425, 0.14)); if (assise) p.position.z = -0.1; } else g.add(place(dossier, 0, h - 0.0425, long === 1.2 ? -0.33 : -0.05));
    g.add(place(boite(0.4, 0.05, 0.05, acier), 0, 0.025, 0.18), place(boite(0.4, 0.05, 0.05, acier), 0, 0.025, -0.72), place(boite(0.05, 0.05, 0.9, acier), 0, 0.03, -0.27), place(boite(0.05, 0.34, 0.05, acier), 0, 0.2, 0.12), place(boite(0.05, 0.34, 0.05, acier), 0, 0.2, -0.6));
    g.position.z = z;
    return { fixe: [g] };
  },
  siege: ({ h = 0.44, dossier, incl = 0 }) => {
    const g = new T.Group(); g.add(place(boite(0.36, 0.08, 0.42, mousse), 0, h - 0.04, 0.06), place(boite(0.06, h - 0.08, 0.06, acier), 0, (h - 0.08) / 2, 0.02), place(boite(0.44, 0.04, 0.5, acier), 0, 0.02, 0.02));
    if (dossier) { const p = new T.Group(); p.position.set(0, h, -0.13); p.rotation.x = (incl * Math.PI) / 180; p.add(place(boite(0.32, 0.6, 0.07, mousse), 0, 0.32, -0.035)); g.add(p); }
    return { fixe: [g] };
  },
  planche: ({ y = 0.4, z = 0, long = 0.5 }) => { const g = new T.Group(); g.add(place(boite(0.36, 0.08, long, mousse), 0, y - 0.04, z)); for (const s of [-1, 1]) g.add(place(boite(0.3, y - 0.08, 0.05, acier), 0, (y - 0.08) / 2, z + s * (long / 2 - 0.08))); return { fixe: [g] }; },
  repose: ({ z, y }) => ({ fixe: [(() => { const b = place(boite(0.5, 0.34, 0.04, acier), 0, y, z); b.rotation.x = -0.45; return b; })()] }),
  mur: ({ z }) => ({ fixe: [place(boite(1.5, 2.1, 0.08, tapisM, 0.01), 0, 1.05, z + 0.04)] }),
  montant: ({ x, z }) => ({ fixe: [place(boite(0.1, 2.1, 0.1, tapisM, 0.01), x, 1.05, z + 0.05)] }),
  boite: ({ h, z }) => ({ fixe: [place(boite(0.55, h, 0.42, tapisM, 0.015), 0, h / 2, z)] }),
  marche: ({ h, z }) => ({ fixe: [place(boite(0.6, h, 0.2, mousse, 0.015), 0, h / 2, z)] }),
  barreFixe: ({ y, bas }) => { const g = new T.Group(); g.add(place(cylindreX(tube(0.017, 1.4, acier)), 0, y, 0)); for (const x of [-0.7, 0.7]) g.add(place(boite(0.06, y + 0.03, 0.06, fonte), x, (y + 0.03) / 2, 0), place(boite(0.07, 0.04, bas ? 0.7 : 1.0, fonte), x, 0.02, 0)); return { fixe: [g] }; },
  paralleles: ({ x, y }) => { const g = new T.Group(); for (const s of [-1, 1]) { const b = tube(0.018, 0.75, acier); b.rotation.x = Math.PI / 2; g.add(place(b, s * x, y, 0.05)); for (const z of [-0.28, 0.38]) g.add(place(boite(0.045, y, 0.045, fonte), s * x, y / 2, z)); g.add(place(boite(0.06, 0.04, 0.95, fonte), s * x, 0.02, 0.05)); } return { fixe: [g] }; },
  lombaire: () => { const g = new T.Group(), p = boite(0.42, 0.12, 0.26, mousse, 0.05); p.rotation.x = -0.75; g.add(place(p, 0, 0.82, 0.02), place(boite(0.05, 0.8, 0.05, acier), 0, 0.4, 0.02), place(boite(0.5, 0.04, 1.1, acier), 0, 0.02, -0.2)); const q = boite(0.44, 0.04, 0.26, acier); q.rotation.x = 0.62; g.add(place(q, 0, 0.22, -0.42), place(cylindreX(tube(0.045, 0.4, mousse)), 0, 0.42, -0.6)); return { fixe: [g] }; },
  presse: () => {
    const g = new T.Group(), dos = new T.Group(); dos.position.set(0, 0.4, -0.27); dos.rotation.x = -0.8; dos.add(place(boite(0.42, 0.85, 0.09, mousse), 0, 0.42, -0.06)); const as = boite(0.42, 0.08, 0.34, mousse); as.rotation.x = -0.35; g.add(dos, place(as, 0, 0.34, -0.12), place(boite(0.6, 0.05, 1.6, acier), 0, 0.03, 0.1));
    const pl = new T.Group(); pl.add(boite(0.62, 0.42, 0.04, acier)); for (const s of [-1, 1]) pl.add(place(cylindreX(tube(0.2, 0.05, fonte, 36)), s * 0.4, 0, 0.12)); pl.rotation.x = -Math.PI / 4;
    const rails = [-0.28, 0.28].map((x) => { const r = tube(0.018, 1, acier); relie(r, V(x, 0.25, 0.1), V(x, 1.45, 1.3)); return r; });
    return { fixe: [g, ...rails], libre: [pl], suivre: (e) => { const m = e.W['pied.L'].clone().add(e.W['pied.R']).multiplyScalar(0.5); pl.position.set(0, m.y + 0.09, m.z + 0.03); } };
  },
  halteres: ({ poids }) => { const h = [haltere(poids), haltere(poids)]; return { libre: h, suivre: (e) => ['.L', '.R'].forEach((s, i) => { h[i].position.copy(e.mains[s].prise); h[i].quaternion.setFromUnitVectors(Y, e.mains[s].axe); }) }; },
  haltereG: ({ poids }) => { const h = haltere(poids); return { libre: [h], suivre: (e) => { h.position.copy(e.mains['.L'].prise); h.quaternion.setFromUnitVectors(Y, e.mains['.L'].axe); } }; },
  haltereDeux: ({ poids, debout }) => { const h = haltere(poids); return { libre: [h], suivre: (e) => { const a = e.mains['.L'], b = e.mains['.R'], q = a.doigts.clone().add(b.doigts).normalize(); h.position.copy(a.prise).add(b.prise).multiplyScalar(0.5); if (debout) h.position.addScaledVector(Y, -0.03); h.quaternion.setFromUnitVectors(Y, debout ? Y : q); } }; },
  barre: ({ poids, long }) => { const b = barre(poids, long); return { libre: [b], suivre: (e) => { const g = e.mains['.L'].prise, d = e.mains['.R'].prise; relie(b, d, g, false); } }; },
  barreHanches: ({ poids }) => { const b = barre(poids); b.rotation.z = Math.PI / 2; return { libre: [b], suivre: (e) => { const h = e.W['cuisse.L'].clone().add(e.W['cuisse.R']).multiplyScalar(0.5), av = V(0, 0, 1).applyQuaternion(e.Q.bassin); b.position.copy(h).addScaledVector(av, 0.135); } }; },
  kettlebell: () => { const g = new T.Group(), s = new T.Mesh(new T.SphereGeometry(0.098, 28, 20), fonte), a = new T.Mesh(new T.TorusGeometry(0.052, 0.014, 12, 28), acier); s.position.y = -0.155; a.position.y = -0.035; a.scale.set(1.25, 1, 1); const j = new T.Mesh(new T.TorusGeometry(0.0985, 0.007, 8, 36), jaune); j.position.y = -0.155; j.rotation.x = Math.PI / 2; g.add(s, a, j); return { libre: [g], suivre: (e) => { const a1 = e.mains['.L'], b = e.mains['.R'], d = a1.doigts.clone().add(b.doigts).normalize(); g.position.copy(a1.prise).add(b.prise).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(V(0, -1, 0), d); } }; },
  ballon: () => { const b = new T.Mesh(new T.SphereGeometry(0.105, 28, 20), jaune); return { libre: [b], suivre: (e) => b.position.copy(e.mains['.L'].pos).add(e.mains['.R'].pos).multiplyScalar(0.5).addScaledVector(e.mains['.L'].doigts, 0.09) }; },
  poulies: ({ x, y, z }) => { const g = new T.Group(); for (const s of [-1, 1]) g.add(place(boite(0.09, 2.15, 0.09, fonte), s * x, 1.07, z), place(boite(0.35, 0.04, 0.6, fonte), s * x, 0.02, z), place(boite(0.06, 0.12, 0.1, jaune), s * (x - 0.07), y, z)); const c = [0, 1].map(() => tube(0.004, 1, cable, 8)), p = [0, 1].map(() => tube(0.013, 0.13, acier)); return { fixe: [g], libre: [...c, ...p], suivre: (e) => ['.L', '.R'].forEach((s, i) => { const m = i ? -1 : 1; relie(c[i], V(m * (x - 0.07), y, z), e.mains[s].prise); p[i].position.copy(e.mains[s].prise); p[i].quaternion.setFromUnitVectors(Y, e.mains[s].axe); }) }; },
  poulieHaute: ({ y, z, barre: large, corde }) => {
    const g = new T.Group(); g.add(place(boite(0.12, Math.max(2.3, y + 0.1), 0.1, fonte), 0, Math.max(2.3, y + 0.1) / 2, z + (y > 2 ? 0.75 : 0.2)), place(boite(0.6, 0.04, 0.6, fonte), 0, 0.02, z + (y > 2 ? 0.7 : 0.15)), place(boite(0.07, 0.07, y > 2 ? 0.8 : 0.2, fonte), 0, y + 0.03, z + (y > 2 ? 0.38 : 0.1)), place(cylindreX(tube(0.05, 0.035, jaune, 24)), 0, y, z));
    const c = tube(0.004, 1, cable, 8), b = tube(0.013, large || 0.1, acier), k = corde ? [0, 1].map(() => tube(0.011, 1, tapisM, 10)) : [];
    return { fixe: [g], libre: [c, ...(corde ? k : [b])], suivre: (e) => { const l = e.mains['.L'].prise, r = e.mains['.R'].prise, m = l.clone().add(r).multiplyScalar(0.5), o = V(0, y, z); if (corde) { const n = m.clone().lerp(o, Math.min(0.5, 0.16 / m.distanceTo(o))); relie(c, o, n); k.forEach((x, i) => relie(x, n, i ? r : l)); } else { relie(c, o, m); relie(b, r, l, false); } } };
  },
  poulieBasse: ({ y, z }) => { const g = new T.Group(); g.add(place(boite(0.12, 1.2, 0.1, fonte), 0, 0.6, z + 0.2), place(boite(0.6, 0.04, 0.5, fonte), 0, 0.02, z + 0.15), place(boite(0.05, 0.05, 0.2, fonte), 0, y, z + 0.1), place(cylindreX(tube(0.05, 0.035, jaune, 24)), 0, y, z)); const c = tube(0.004, 1, cable, 8), p = [0, 1].map(() => tube(0.013, 0.12, acier)), t = tube(0.01, 1, acier, 10); return { fixe: [g], libre: [c, ...p, t], suivre: (e) => { const l = e.mains['.L'].prise, r = e.mains['.R'].prise, m = l.clone().add(r).multiplyScalar(0.5), av = m.clone().add(V(0, 0, 0.09)); relie(c, V(0, y, z), av); relie(t, l, r); p.forEach((x, i) => { x.position.copy(i ? r : l); x.quaternion.setFromUnitVectors(Y, e.mains[i ? '.R' : '.L'].axe); }); } }; },
  rouleau: ({ devant }) => { const r = cylindreX(tube(0.045, 0.42, mousse)), a = tube(0.02, 1, acier); return { libre: [r, a], suivre: (e) => { const m = e.W['pied.L'].clone().add(e.W['pied.R']).multiplyScalar(0.5), g = e.W['jambe.L'].clone().add(e.W['jambe.R']).multiplyScalar(0.5), n = V(0, 0, 1).applyQuaternion(e.Q['jambe.L']); r.position.copy(m).lerp(g, 0.12).addScaledVector(n, devant ? 0.085 : -0.1); const x = g.clone(); x.x = 0.26; const y = r.position.clone(); y.x = 0.26; relie(a, x, y); } }; },
  genoux: () => { const b = cylindreX(tube(0.055, 0.44, mousse)); return { libre: [b], suivre: (e) => { const g = e.W['jambe.L'].clone().add(e.W['jambe.R']).multiplyScalar(0.5); b.position.set(0, g.y + 0.1, g.z - 0.07); } }; },
  coussins: ({ dedans }) => { const c = [0, 1].map(() => boite(0.05, 0.18, 0.24, mousse)); return { libre: c, suivre: (e) => ['.L', '.R'].forEach((s, i) => { const k = e.W['jambe' + s], h = e.W['cuisse' + s], m = i ? -1 : 1; c[i].position.copy(k).lerp(h, 0.2).add(V(m * (dedans ? -0.105 : 0.105), 0.0, 0)); c[i].rotation.y = Math.atan2(k.x - h.x, k.z - h.z); }) }; },
};
export function fabriquer(liste) {
  const groupe = new T.Group(), suites = [];
  for (const [nom, options] of liste || []) {
    const o = OBJETS[nom](options || {});
    [...(o.fixe || []), ...(o.libre || [])].forEach((m) => groupe.add(m));
    if (o.suivre) suites.push(o.suivre);
  }
  return { groupe, suivre: (etat) => suites.forEach((f) => f(etat)) };
}

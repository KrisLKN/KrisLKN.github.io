// Le corps 3D : maillage, déformation selon les mesures, squelette et poses.
import * as T from '../vendor/three.js';
import { NOMS, peindre } from './muscles.js';

const V = (x, y, z) => new T.Vector3(x, y, z), RAD = Math.PI / 180;
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const PLATRE = new T.Color('#c9c5be'), SHORT = new T.Color('#2a2c33');

let source = null;
export function charger(base = 'data/') {
  return (source ??= Promise.all([fetch(base + 'corps.json').then((r) => r.json()), fetch(base + 'corps.bin').then((r) => r.arrayBuffer())]).then(([info, bin]) => {
    const types = { int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, float32: Float32Array }, blocs = {};
    for (const [nom, [debut, taille, type]] of Object.entries(info.blocs)) blocs[nom] = new types[type](bin, debut, taille);
    return { info, blocs };
  }).catch((e) => { source = null; throw e; }));
}

/* Mesures : le tour d'un membre est le périmètre de l'enveloppe convexe d'une coupe, comme un mètre ruban. */
export const MESURES = {
  taille: { nom: 'Tour de taille', os: ['lombes', 'dos', 'bassin', 'thorax'], y: (J) => J.dos[1] - 0.02 },
  poitrine: { nom: 'Tour de poitrine', os: ['thorax', 'dos', 'clavicule.L', 'clavicule.R'], y: (J) => J['bras.L'][1] - 0.115 },
  hanches: { nom: 'Tour de hanches', os: ['bassin', 'cuisse.L', 'cuisse.R', 'lombes'], y: (J) => J['cuisse.L'][1] - 0.05 },
  cou: { nom: 'Tour de cou', os: ['cou', 'tete', 'thorax'], y: (J) => J.cou[1] + 0.045 },
  bras: { nom: 'Tour de bras', os: ['bras.L'], entre: ['bras.L', 'avantbras.L', 0.56] },
  cuisse: { nom: 'Tour de cuisse', os: ['cuisse.L', 'bassin'], entre: ['cuisse.L', 'jambe.L', 0.26] },
  mollet: { nom: 'Tour de mollet', os: ['jambe.L'], entre: ['jambe.L', 'pied.L', 0.3] },
};
function perimetre(points) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const tour = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const h = [...tour(points), ...tour([...points].reverse())];
  return h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0);
}

export class Corps {
  constructor({ info, blocs }) {
    Object.assign(this, { info, blocs, noms: info.noms });
    this.n = info.sommets;
    this.nb = info.noms.length;
    this.pos = new Float32Array(blocs.positions);
    this.rep = info.reperes.map((r) => [...r]);
    const g = (this.geo = new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.pos), 3));
    g.setIndex(new T.BufferAttribute(blocs.triangles, 1));
    g.setAttribute('skinIndex', new T.BufferAttribute(blocs.os, 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(blocs.poids, 4, true));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.n * 3), 3));
    g.computeVertexNormals();
    this.zones = peindre(this.pos, g.attributes.normal.array, Array.from({ length: this.n }, (_, i) => blocs.os[4 * i]), this.noms, this.rep, blocs.triangles);
    this.os = this.noms.map((nom) => { const b = new T.Bone(); b.name = nom; return b; });
    info.parents.forEach((p, i) => p >= 0 && this.os[p].add(this.os[i]));
    this.objet = new T.Group();
    this.peau = new T.SkinnedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }));
    this.peau.frustumCulled = false;
    this.peau.add(this.os[0]);
    this.objet.add(this.peau);
    this.yeux = [0, 1].map(() => { const m = new T.Mesh(new T.SphereGeometry(0.0118, 16, 12), new T.MeshStandardMaterial({ color: '#b9b5ae', roughness: 0.4 })); this.os[this.noms.indexOf('tete')].add(m); return m; });
    this.coupes = this.preparerCoupes();
    this.colorer({});
    this.installer();
  }
  // Squelette posé aux articulations du corps actuel, sans rotation.
  installer() {
    const { parents } = this.info;
    this.art = this.rep.map((r) => V(...r));
    this.os.forEach((b, i) => { const p = parents[i] >= 0 ? this.art[parents[i]] : V(0, 0, 0); b.position.copy(this.art[i]).sub(p); b.quaternion.identity(); });
    // L'attache se fait à l'origine, même si le corps est affiché ailleurs.
    const lieu = this.objet.position.clone();
    this.objet.position.set(0, 0, 0);
    this.objet.updateMatrixWorld(true);
    this.peau.bind(new T.Skeleton(this.os), new T.Matrix4());
    this.objet.position.copy(lieu);
    this.objet.updateMatrixWorld(true);
    this.yeux.forEach((m, i) => m.position.copy(this.art[this.nb + i]).sub(this.art[this.noms.indexOf('tete')]).add(V(0, 0, 0.0005)));
    const A = (n) => this.art[this.noms.indexOf(n)], L = (a, b) => A(a).distanceTo(A(b));
    this.D = { bras: L('bras.L', 'avantbras.L'), avant: L('avantbras.L', 'main.L'), cuisse: L('cuisse.L', 'jambe.L'), tibia: L('jambe.L', 'pied.L'), cheville: A('pied.L').y, hanche: A('cuisse.L').x, epaule: A('bras.L').x };
    this.D.membre = this.D.bras + this.D.avant;
    this.D.jambe = this.D.cuisse + this.D.tibia;
    // Repères de repos des membres
    this.repos = {};
    for (const s of ['.L', '.R']) {
      const u = A('avantbras' + s).clone().sub(A('bras' + s)).normalize(), f = A('main' + s).clone().sub(A('avantbras' + s)).normalize();
      const h = A('doigts' + s).clone().sub(A('main' + s)).normalize(), pouce = A('pouce' + s).clone().sub(A('main' + s)).normalize();
      let paume = h.clone().cross(pouce).normalize();
      if (paume.dot(A('phalanges' + s).clone().sub(A('doigts' + s))) < 0) paume.negate();
      const c = A('jambe' + s).clone().sub(A('cuisse' + s)).normalize(), t = A('pied' + s).clone().sub(A('jambe' + s)).normalize();
      this.repos[s] = { u, f, n: u.clone().cross(f).normalize(), h, paume, c, t };
    }
  }

  /* Déformation */
  melange(formes) {
    const { info, blocs } = this, pos = new Float32Array(blocs.positions), rep = info.reperes.map((r) => [...r]);
    for (const [nom, w] of Object.entries(formes)) {
      if (!w) continue;
      const ids = blocs[nom + '#i'], d = blocs[nom + '#d'], k = info.formes[nom].pas * w;
      for (let j = 0; j < ids.length; j++) { const i = ids[j] * 3; pos[i] += d[3 * j] * k; pos[i + 1] += d[3 * j + 1] * k; pos[i + 2] += d[3 * j + 2] * k; }
      info.formes[nom].reperes.forEach((r, i) => { for (let a = 0; a < 3; a++) rep[i][a] += r[a] * w; });
    }
    return { pos, rep };
  }
  preparerCoupes() {
    // Pour chaque mesure, les arêtes traversées par le plan de coupe, sur le corps de base.
    const { triangles, os } = this.blocs, J = Object.fromEntries(this.noms.map((n, i) => [n, this.info.reperes[i]])), out = {};
    for (const [nom, m] of Object.entries(MESURES)) {
      let c, axe;
      if (m.y) { c = [0, m.y(J), 0]; axe = [0, 1, 0]; } else { const [a, b, t] = m.entre; axe = J[b].map((v, i) => v - J[a][i]); const l = Math.hypot(...axe); axe = axe.map((v) => v / l); c = J[a].map((v, i) => v + (J[b][i] - v) * t); }
      const ok = m.os.map((o) => this.noms.indexOf(o)), P = this.blocs.positions, h = (i) => (P[3 * i] - c[0]) * axe[0] + (P[3 * i + 1] - c[1]) * axe[1] + (P[3 * i + 2] - c[2]) * axe[2];
      const aretes = new Map();
      for (let t = 0; t < triangles.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = triangles[t + k], b = triangles[t + ((k + 1) % 3)], ha = h(a), hb = h(b);
        if (ha * hb >= 0 || !ok.includes(os[4 * a]) || !ok.includes(os[4 * b])) continue;
        if (m.entre && nom === 'cuisse' && P[3 * a] < 0) continue;
        aretes.set(Math.min(a, b) * 65536 + Math.max(a, b), [a, b, ha / (ha - hb)]);
      }
      const u = Math.abs(axe[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], e1 = [axe[1] * u[2] - axe[2] * u[1], axe[2] * u[0] - axe[0] * u[2], axe[0] * u[1] - axe[1] * u[0]], l = Math.hypot(...e1), a1 = e1.map((v) => v / l), a2 = [axe[1] * a1[2] - axe[2] * a1[1], axe[2] * a1[0] - axe[0] * a1[2], axe[0] * a1[1] - axe[1] * a1[0]];
      out[nom] = { aretes: [...aretes.values()], a1, a2 };
    }
    return out;
  }
  mesurer(nom, pos, echelle = 1) {
    const { aretes, a1, a2 } = this.coupes[nom];
    return 100 * echelle * perimetre(aretes.map(([a, b, t]) => { const p = [0, 1, 2].map((k) => pos[3 * a + k] * (1 - t) + pos[3 * b + k] * t); return [p[0] * a1[0] + p[1] * a1[1] + p[2] * a1[2], p[0] * a2[0] + p[1] * a2[1] + p[2] * a2[2]]; }));
  }
  // mesures en cm : { stature, taille, poitrine, … } ; celles qui manquent suivent la silhouette.
  ajuster(sexe, mesures = {}) {
    const f = sexe === 'femme' ? 'f' : 'h', socle = sexe === 'femme' ? { femme: 1 } : {}, voulues = Object.keys(MESURES).filter((m) => mesures[m] > 0);
    const sommet = (pos) => { let y = 0; for (let i = 1; i < pos.length; i += 3) if (pos[i] > y) y = pos[i]; return y; };
    const calcul = (formes) => { const r = this.melange(formes), e = mesures.stature > 0 ? mesures.stature / 100 / sommet(r.pos) : 1; return { ...r, e }; };
    const compose = (x) => { const o = { ...socle }; if (x.poids) o[`${f}:poids${x.poids > 0 ? '+' : '-'}`] = Math.abs(x.poids); if (x.muscle) o[`${f}:muscle${x.muscle > 0 ? '+' : '-'}`] = Math.abs(x.muscle); for (const m of voulues) if (x[m]) o[m + (x[m] > 0 ? '+' : '-')] = Math.abs(x[m]); return o; };
    const x = { poids: 0, muscle: 0 }, erreur = (r) => voulues.reduce((s, m) => s + ((this.mesurer(m, r.pos, r.e) - mesures[m]) / mesures[m]) ** 2, 0);
    if (voulues.length) {
      // 1. Silhouette générale la plus proche, 2. ajustement fin mesure par mesure.
      let mieux = [Infinity];
      for (let p = -1; p <= 1; p += 0.25) for (let m = -1; m <= 1; m += 0.5) { const y = { poids: p, muscle: m }, s = erreur(calcul(compose(y))) + 0.0006 * (p * p + m * m); if (s < mieux[0]) mieux = [s, y]; }
      Object.assign(x, mieux[1]);
      for (const m of voulues) x[m] = 0;
      for (let tour = 0; tour < 6; tour++) for (const m of voulues) {
        const r = calcul(compose(x)), ici = this.mesurer(m, r.pos, r.e), ecart = mesures[m] - ici;
        if (Math.abs(ecart) < 0.1) continue;
        const y = { ...x, [m]: x[m] + (ecart > 0 ? 0.15 : -0.15) }, q = calcul(compose(y)), pente = (this.mesurer(m, q.pos, q.e) - ici) / (y[m] - x[m]);
        if (Math.abs(pente) > 0.5) x[m] = Math.max(-1.3, Math.min(1.6, x[m] + ecart / pente));
      }
    }
    const { pos, rep, e } = calcul(compose(x));
    for (let i = 0; i < pos.length; i++) pos[i] *= e;
    this.pos = pos;
    this.rep = rep.map((r) => r.map((v) => v * e));
    this.geo.attributes.position.array.set(pos);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.installer();
    this.stature = sommet(pos);
    return Object.fromEntries(Object.keys(MESURES).map((m) => [m, this.mesurer(m, pos)]));
  }

  // teintes : { muscle: couleur }
  colorer(teintes) {
    const c = this.geo.attributes.color.array, { id, force } = this.zones, P = this.blocs.positions, col = NOMS.map((m) => (teintes[m] ? new T.Color(teintes[m]) : null)), t = new T.Color();
    const H = this.info.reperes[this.noms.indexOf('cuisse.L')];
    for (let i = 0; i < this.n; i++) {
      const y = P[3 * i + 1], x = Math.abs(P[3 * i]), o = this.noms[this.blocs.os[4 * i]].split('.')[0];
      const short = o === 'bassin' || o === 'cuisse' || o === 'lombes' ? Math.max(0, Math.min(1, (H[1] + 0.05 - y) / 0.012)) * Math.max(0, Math.min(1, (y - H[1] + 0.16) / 0.012)) : 0;
      t.copy(PLATRE).lerp(SHORT, short);
      const k = id[i] ? col[id[i] - 1] : null;
      if (k) t.lerp(k, Math.min(1, force[i] * 1.25) * (1 - 0.1 * short));
      c[3 * i] = t.r; c[3 * i + 1] = t.g; c[3 * i + 2] = t.b;
    }
    this.geo.attributes.color.needsUpdate = true;
  }
  muscleA(face, point) {
    // Muscle sous le doigt : vote des trois sommets du triangle touché.
    const votes = {};
    for (const i of [face.a, face.b, face.c]) if (this.zones.force[i] > 0.3) votes[this.zones.id[i]] = (votes[this.zones.id[i]] || 0) + this.zones.force[i];
    const [k] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0] || [];
    return k ? NOMS[k - 1] : null;
  }

  // Le ruban : points de la coupe d'une mesure sur le corps dans sa pose actuelle, dans l'ordre du tour.
  ruban(nom) {
    this.peau.updateMatrixWorld(true);
    const P = this.geo.attributes.position, a = V(0, 0, 0), b = V(0, 0, 0), pts = this.coupes[nom].aretes.map(([i, j, t]) => { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j); this.peau.applyBoneTransform(i, a); this.peau.applyBoneTransform(j, b); return a.clone().lerp(b, t); });
    const c = pts.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / pts.length), n = V(0, 0, 0);
    // Plan moyen de la coupe
    for (let i = 0; i < pts.length; i += 3) n.add(pts[i].clone().sub(c).cross(pts[(i + Math.floor(pts.length / 3)) % pts.length].clone().sub(c)).multiplyScalar(1).multiplyScalar(Math.sign(pts[i].clone().sub(c).cross(pts[(i + Math.floor(pts.length / 3)) % pts.length].clone().sub(c)).dot(Y)) || 1));
    n.normalize();
    const e = X.clone().addScaledVector(n, -X.dot(n)).normalize(), f = n.clone().cross(e), plan = pts.map((p) => { const d = p.clone().sub(c); return [d.dot(e), d.dot(f)]; });
    // Enveloppe convexe : le ruban passe par-dessus les creux.
    const tri = [...plan].sort((p, q) => p[0] - q[0] || p[1] - q[1]), demi = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    return { centre: c, points: [...demi(tri), ...demi([...tri].reverse())].map(([u, w]) => c.clone().addScaledVector(e, u * 1.02).addScaledVector(f, w * 1.02)), normale: n };
  }

  /* Pose. Angles en degrés, longueurs en mètres. Voir mouvements.js pour les poses. */
  poser(p) {
    const Q = {}, W = {}, { parents } = this.info, A = (n) => this.art[this.noms.indexOf(n)];
    const euler = (x = 0, y = 0, z = 0) => new T.Quaternion().setFromAxisAngle(Y, y * RAD).multiply(new T.Quaternion().setFromAxisAngle(X, x * RAD)).multiply(new T.Quaternion().setFromAxisAngle(Z, z * RAD));
    const place = (n, parent) => { W[n] = A(n).clone().sub(A(parent)).applyQuaternion(Q[parent]).add(W[parent]); };
    const [bx, by, bz] = p.bassin || [0, 0, 0], [fx, fy, fz] = p.tronc || [0, 0, 0];
    Q.bassin = p.qBassin ? p.qBassin.clone() : euler(bx, by, bz);
    W.bassin = V(0, 0, 0);
    [['lombes', 'bassin', 0.4], ['dos', 'lombes', 0.3], ['thorax', 'dos', 0.3]].forEach(([n, q, k]) => { Q[n] = p.qThorax ? p.qBassin.clone().slerp(p.qThorax, { lombes: 0.4, dos: 0.7, thorax: 1 }[n]) : Q[q].clone().multiply(euler(fx * k, fy * k, fz * k)); place(n, q); });
    const [tx, ty, tz] = p.tete || [0, 0, 0];
    Q.cou = Q.thorax.clone().multiply(euler(tx * 0.5, ty * 0.5, tz * 0.5)); place('cou', 'thorax');
    Q.tete = Q.cou.clone().multiply(euler(tx * 0.5, ty * 0.5, tz * 0.5)); place('tete', 'cou');
    // Deux directions -> rotation qui emmène (a0, n0) sur (a, n)
    const cadre = (a, n) => { const s = n.clone().addScaledVector(a, -n.dot(a)).normalize(); return new T.Matrix4().makeBasis(a, s, a.clone().cross(s)); };
    const vers = (a0, n0, a, n) => new T.Quaternion().setFromRotationMatrix(cadre(a, n).multiply(cadre(a0, n0).transpose()));
    const cote = (o, s) => (s === '.R' && o?.R) || o || {};
    const deux = (debut, cible, l1, l2, pole) => {
      const v = cible.clone().sub(debut), L = Math.max(0.05, Math.min(l1 + l2 - 0.0008, v.length())), a = v.normalize(), q = pole.clone().addScaledVector(a, -pole.dot(a)).normalize(), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      const m = debut.clone().addScaledVector(a, x).addScaledVector(q, y), fin = debut.clone().addScaledVector(a, L);
      return { u: m.clone().sub(debut).normalize(), f: fin.clone().sub(m).normalize(), n: q.clone().cross(a).normalize() };
    };
    // Direction d'un membre d'après des angles : [avant, écart, pliure, rotation]
    const angles = ([av = 0, ec = 0, pli = 0, rot = 0], m, base, sens) => {
      const q = base.clone().multiply(new T.Quaternion().setFromAxisAngle(X, -av * RAD)).multiply(new T.Quaternion().setFromAxisAngle(Z, m * ec * RAD)), u = V(0, -1, 0).applyQuaternion(q), n = V(-sens, 0, 0).applyQuaternion(q).applyAxisAngle(u, m * rot * RAD);
      return { u, n, f: u.clone().applyAxisAngle(n, pli * RAD) };
    };
    // Directions libres (mouvement filmé) : l'axe de pliure vient des deux segments, ou d'un axe par défaut si le membre est tendu.
    const libre = (u, f, defaut) => { const n = u.clone().cross(f), k = n.length(); if (k < 0.12) n.copy(defaut); else { n.normalize(); if (k < 0.35) n.lerp(defaut, (0.35 - k) / 0.23).normalize(); } return { u: u.clone(), f: f.clone(), n }; };
    const mains = {}, repere = (r) => (r === 'monde' ? new T.Quaternion() : r === 'bassin' ? Q.bassin : Q.thorax);
    const vec = (v, m, q) => V(v[0] * m, v[1], v[2]).applyQuaternion(q);
    const jambes = () => { for (const s of ['.L', '.R']) {
      const m = s === '.L' ? 1 : -1, j = cote(p.jambes, s), R = this.repos[s];
      place('cuisse' + s, 'bassin');
      let r;
      if (j.u) r = libre(j.u, j.f, X.clone().applyQuaternion(Q.bassin), 1);
      else if (j.cible) r = deux(W['cuisse' + s], V(j.cible[0] * m, j.cible[1], j.cible[2]).add(j.relatif ? W['cuisse' + s] : (this.decalage || V(0, 0, 0))), this.D.cuisse, this.D.tibia, vec(j.genou || [0.15, 0, 1], m, repere(j.repere || 'monde')));
      else r = angles(j.angles || [0, 4, 2, 0], m, j.repere === 'monde' ? new T.Quaternion() : Q.bassin, -1);
      // Au repos la jambe est presque droite : l'axe du genou est celui de gauche à droite.
      const n0 = V(1, 0, 0);
      const nn = j.cible ? r.n.clone() : r.n.clone();
      if (nn.dot(V(1, 0, 0).applyQuaternion(Q.bassin)) < 0) nn.negate();
      Q['cuisse' + s] = vers(R.c, n0, r.u, nn);
      place('jambe' + s, 'cuisse' + s);
      Q['jambe' + s] = vers(R.t, n0, r.f, nn);
      place('pied' + s, 'jambe' + s);
      if (j.pied) Q['pied' + s] = euler(j.pied[0] || 0, (j.pied[1] || 0) * m, 0);
      else Q['pied' + s] = Q['jambe' + s].clone().multiply(new T.Quaternion().setFromAxisAngle(X, (j.pointe || 0) * RAD));
      place('orteils' + s, 'pied' + s);
      Q['orteils' + s] = Q['pied' + s].clone().multiply(new T.Quaternion().setFromAxisAngle(X, (j.orteils || 0) * RAD));
    } };
    const bras = () => { for (const s of ['.L', '.R']) {
      const m = s === '.L' ? 1 : -1, b = cote(p.bras, s), R = this.repos[s], [mont, avance] = b.epaule || [0, 0];
      Q['clavicule' + s] = Q.thorax.clone().multiply(new T.Quaternion().setFromAxisAngle(Z, m * mont * RAD)).multiply(new T.Quaternion().setFromAxisAngle(Y, -m * avance * RAD));
      place('clavicule' + s, 'thorax');
      place('bras' + s, 'clavicule' + s);
      const q = repere(b.repere);
      let r;
      if (b.u) r = libre(b.u, b.f, X.clone().negate().applyQuaternion(Q.thorax), 1);
      else if (b.cible) {
        // Cible du poignet : depuis l'épaule (en longueurs de bras) ou un point fixe du décor.
        const c = b.fixe ? V(b.cible[0] * m, b.cible[1], b.cible[2]).add(this.decalage || V(0, 0, 0)) : vec(b.cible, m, q).multiplyScalar(this.D.membre).add(W['bras' + s]);
        r = deux(W['bras' + s], c, this.D.bras, this.D.avant, vec(b.coude || [0.5, -1, -0.5], m, q));
      } else r = angles(b.angles || [0, 8, 12, 0], m, q, 1);
      Q['bras' + s] = vers(R.u, R.n, r.u, r.n);
      place('avantbras' + s, 'bras' + s);
      const fore = vers(R.f, R.n, r.f, r.n);
      const h = b.doigts ? vec(b.doigts, m, q).normalize() : r.f.clone();
      // prono : 0 paume vers le haut, 90 paumes face à face, 180 paume vers le bas.
      const pa = b.paume ? vec(b.paume, m, q) : r.n.clone().cross(r.f).applyAxisAngle(r.f, m * (b.prono || 0) * RAD);
      const hand = vers(R.h, R.paume, h, pa);
      // La torsion de l'avant-bras se répartit entre le coude et le poignet.
      const rel = fore.clone().invert().multiply(hand), ax = R.f, t = 2 * Math.atan2(rel.x * ax.x + rel.y * ax.y + rel.z * ax.z, rel.w), tw = Math.atan2(Math.sin(t), Math.cos(t));
      Q['avantbras' + s] = fore.clone().multiply(new T.Quaternion().setFromAxisAngle(ax, tw * 0.3));
      place('poignet' + s, 'avantbras' + s);
      W['poignet' + s] = A('poignet' + s).clone().sub(A('avantbras' + s)).applyQuaternion(fore).add(W['avantbras' + s]);
      Q['poignet' + s] = fore.clone().multiply(new T.Quaternion().setFromAxisAngle(ax, tw * 0.75));
      W['main' + s] = A('main' + s).clone().sub(A('avantbras' + s)).applyQuaternion(fore).add(W['avantbras' + s]);
      Q['main' + s] = hand;
      place('doigts' + s, 'main' + s);
      const serre = b.prise ?? 1, axe = h.clone().cross(pa).normalize(), plie = (qq, d) => new T.Quaternion().setFromAxisAngle(axe, d * RAD).multiply(qq);
      Q['doigts' + s] = plie(hand, 62 * serre);
      place('phalanges' + s, 'doigts' + s);
      Q['phalanges' + s] = plie(hand, 165 * serre);
      place('pouce' + s, 'main' + s);
      Q['pouce' + s] = new T.Quaternion().setFromAxisAngle(h, -m * 28 * serre * RAD).multiply(hand);
      const plat = pa.clone().addScaledVector(h, -pa.dot(h)).normalize();
      mains[s] = { pos: W['main' + s], paume: plat, doigts: h, axe, prise: W['main' + s].clone().addScaledVector(h, 0.085 * this.D.membre / 0.55).addScaledVector(plat, 0.032) };
    } };
    // Ancrage : une première passe trouve le décalage, la seconde pose les membres fixés au décor.
    this.decalage = V(0, 0, 0);
    const lieu = p.lieu ? V(...p.lieu) : null, ancre = p.ancre || 'bassin';
    const point = () => (ancre === 'mains' ? mains['.L'].prise.clone().add(mains['.R'].prise).multiplyScalar(0.5) : ancre === 'pieds' ? W['pied.L'].clone().add(W['pied.R']).multiplyScalar(0.5) : ancre === 'epaules' ? W['bras.L'].clone().add(W['bras.R']).multiplyScalar(0.5) : ancre === 'hanches' ? W['cuisse.L'].clone().add(W['cuisse.R']).multiplyScalar(0.5) : W[ancre].clone());
    if (['mains', 'bassin', 'epaules'].includes(ancre) || W[ancre]) { if (ancre === 'epaules' || ancre === 'mains') bras(); if (ancre === 'hanches') jambes(); }
    if (ancre === 'hanches') { place('cuisse.L', 'bassin'); place('cuisse.R', 'bassin'); }
    if (ancre === 'pieds') jambes();
    const glisse = lieu ? lieu.clone().sub(point()) : V(0, 0, 0);
    this.decalage = glisse.clone().negate();
    jambes(); bras();
    for (const n in W) W[n].add(glisse);
    for (const s in mains) mains[s].prise.add(glisse);
    // Rotations du monde -> rotations locales des os
    this.noms.forEach((n, i) => {
      const b = this.os[i], q = parents[i] >= 0 ? this.noms[parents[i]] : null;
      if (!q) { b.position.copy(W[n]); b.quaternion.copy(Q[n]); return; }
      const inv = Q[q].clone().invert();
      b.position.copy(W[n]).sub(W[q]).applyQuaternion(inv);
      b.quaternion.copy(inv.multiply(Q[n]));
    });
    return (this.etat = { W, Q, mains });
  }
}

// Ce qui habille le globe : monuments miniatures et nuages.
import * as T from '../vendor/three.js';
import { vec, norme, comb, croix, pdt, borne, lon180 } from './geo.js';
import { PLACES, VILLES3D, modele, matiere } from './modeles.js';

export class Decor {
  constructor(globe) {
    this.globe = globe; this.monuments = []; this.voir = { monuments: 1, nuages: 1 }; this.groupe = new T.Group(); globe.scene.add(this.groupe); this.colonnes = []; globe.avantRendu.push(() => { this.placer(); this.souffler(); this.dresser(); });
    const t = document.createElement('canvas'); t.width = t.height = 64; const c = t.getContext('2d'), d = c.createRadialGradient(32, 32, 2, 32, 32, 32); d.addColorStop(0, 'rgba(4,20,28,.55)'); d.addColorStop(0.55, 'rgba(4,20,28,.28)'); d.addColorStop(1, 'rgba(4,20,28,0)'); c.fillStyle = d; c.fillRect(0, 0, 64, 64);
    this.tache = new T.MeshBasicMaterial({ map: new T.CanvasTexture(t), transparent: true, depthWrite: false }); this.disque = new T.PlaneGeometry(1, 1);
  }
  installer(reperes) {
    const lieux = new Map(reperes.lieux.map((l) => [l[0], l])), l = [...PLACES.map(([nom, m, rang]) => { const q = lieux.get(nom); return q && { nom, m, rang, lon: q[1], lat: q[2], pays: q[3], type: q[4] }; }), ...VILLES3D.map(([nom, pays, lon, lat, rang]) => ({ nom, m: nom, rang, lon, lat, pays, type: 'ville' }))].filter(Boolean);
    this.monuments = l.sort((a, b) => b.rang - a.rang).map((q) => ({ ...q, v: vec(q.lon, q.lat), k: 0 })); this.globe.sale = true;
  }
  creer(q) { const g = modele(q.m); if (!g) return null; const o = new T.Group(), m = new T.Mesh(g, matiere), b = new T.Mesh(this.disque, this.tache); m.matrixAutoUpdate = b.matrixAutoUpdate = false; m.frustumCulled = b.frustumCulled = false; b.renderOrder = 1; o.add(b, m); o.m = m; o.b = b; this.groupe.add(o); return o; }
  // Règle d'affichage (choix) : 26 à 74 pixels de haut selon le zoom, jamais deux monuments l'un sur l'autre.
  placer() {
    const g = this.globe, { pos, haut, dr, N } = g.base3, d = g.vue.d, e = g.echelle || 1, px = borne(27 + 40 * (1 - Math.min(1, d / 2.2)) + Math.min(g.f / 60, 12), 26, 78) * e, pris = (this.epingles?.() || []).map((m) => { const p = g.projeter(m.lon, m.lat); return p.vu ? [p.x, p.y, 1] : null; }).filter(Boolean), kr = Math.cos(g.vue.inc / 57.3), actif = this.voir.monuments && g.vue.d > 0.012; let bouge = false; this.zones = [];
    for (const q of this.monuments) {
      const p = g.projeter3(q.v), bord = pdt(q.v, N) - 1 / (1 + d), vu = actif && p.vu && bord > 0.05 * (1 - 1 / (1 + d)) && p.x > -60 && p.x < g.W + 60 && p.y > -30 && p.y < g.H + 90; let ok = vu;
      if (vu) { const w = px * 0.86; if (pris.some((b) => (b[2] ? Math.abs(b[0] - p.x) < w * 0.7 && b[1] - p.y < 26 && b[1] - p.y > -px : Math.abs(b[0] - p.x) < w && Math.abs(b[1] - p.y) < px * 0.95))) ok = false; else pris.push([p.x, p.y]); }
      const but = ok ? 1 : 0, k = q.k + (but - q.k) * (this.fige ? 1 : 0.24); if (Math.abs(k - but) > 0.01) bouge = true; q.k = Math.abs(k - but) > 0.01 ? k : but;
      if (q.k <= 0.01) { if (q.o) q.o.visible = false; continue; } q.o ??= this.creer(q); if (!q.o) { q.k = 0; continue; } q.o.visible = true;
      const s = (px * q.k * p.z) / g.f, H = norme(comb(q.v, 0.3 + (1 - kr) * 1.4, haut, kr)), vers = norme([pos[0] - q.v[0], pos[1] - q.v[1], pos[2] - q.v[2]]); let Z = norme(comb(vers, 1, H, -pdt(vers, H))); const X0 = croix(H, Z), a = 0.42, X = comb(X0, Math.cos(a), Z, -Math.sin(a)); Z = comb(Z, Math.cos(a), X0, Math.sin(a));
      const b = q.v.map((x) => x * 1.0006); q.o.m.matrix.set(X[0] * s, H[0] * s, Z[0] * s, b[0], X[1] * s, H[1] * s, Z[1] * s, b[1], X[2] * s, H[2] * s, Z[2] * s, b[2], 0, 0, 0, 1); const E = norme([-q.v[2] * 0 - q.v[2], 0, q.v[0]]), U = q.v, Y = croix(U, E), r = s * 1.25; q.o.b.matrix.set(E[0] * r, Y[0] * r, U[0], b[0], E[1] * r, Y[1] * r, U[1], b[1], E[2] * r, Y[2] * r, U[2], b[2], 0, 0, 0, 1); q.o.m.matrixWorldNeedsUpdate = q.o.b.matrixWorldNeedsUpdate = true;
      if (q.k > 0.6) this.zones.push({ x: p.x, y: p.y - px * 0.36, w: px * 0.8, h: px * 0.95, lieu: q });
    }
    if (bouge) requestAnimationFrame(() => { g.sale = true; });
  }
  /* Colonnes du budget : une par étape, empilées par catégorie, hautes de 26 à 96 pixels */
  mettreColonnes(l) { for (const c of this.colonnes) this.globe.scene.remove(c.o); const g = (this.cube ??= new T.CylinderGeometry(0.5, 0.5, 1, 28)); this.colonnes = l.map((q) => { const o = new T.Group(); let y = 0; for (const [coul, part] of q.parts) { const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: coul })); m.scale.set(1, part, 1); m.position.y = y + part / 2; y += part; o.add(m); } o.matrixAutoUpdate = false; o.frustumCulled = false; o.traverse((m) => { m.frustumCulled = false; }); this.globe.scene.add(o); return { ...q, o, k: 0, v: vec(q.lon, q.lat) }; }); this.globe.sale = true; }
  dresser() { const g = this.globe; let bouge = false; for (const q of this.colonnes) { const p = g.projeter3(q.v); q.o.visible = p.vu; if (!p.vu) continue; if (q.k < 1) { q.k = Math.min(1, q.k + (this.fige ? 1 : 0.045)); bouge = true; } const e = (g.echelle || 1) * (p.z / g.f), h = (26 + 70 * q.haut) * e * (1 - (1 - q.k) ** 3), l = 17 * e, U = q.v, E = norme([-U[2], 0, U[0]]), Y = croix(E, U); q.o.matrix.set(E[0] * l, U[0] * h, Y[0] * l, U[0], E[1] * l, U[1] * h, Y[1] * l, U[1], E[2] * l, U[2] * h, Y[2] * l, U[2], 0, 0, 0, 1); q.o.matrixWorldNeedsUpdate = true; q.o.updateMatrixWorld(true); } if (bouge) requestAnimationFrame(() => { g.sale = true; }); }
  /* Nuages : petites boules réunies, qui dérivent doucement vers l'est. Décor, pas une météo. */
  nuages() {
    const boule = (x, y, z, r) => { const g = new T.IcosahedronGeometry(r, 2); g.scale(1, 0.72, 1); g.translate(x, y, z); return g; }, formes = [[[0, 0, 0, 0.5], [0.52, -0.06, 0.05, 0.36], [-0.5, -0.05, -0.04, 0.38], [0.16, 0.2, -0.1, 0.36], [-0.9, -0.12, 0, 0.22], [0.92, -0.12, 0.04, 0.22]], [[0, 0, 0, 0.44], [0.46, -0.04, -0.1, 0.32], [-0.42, -0.06, 0.1, 0.3], [0.1, 0.12, 0.2, 0.3]]].map((l) => T.mergeGeometries(l.map((b) => boule(...b)).map((g) => { g.deleteAttribute('uv'); return g; })));
    const m = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9fb4ba, emissiveIntensity: 0.55, transparent: true, opacity: 0.94 }); this.matNuage = m; let s = 7; const h = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    this.nues = formes.map((g, i) => { const n = 15, o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.liste = Array.from({ length: n }, () => ({ lon: h() * 360 - 180, lat: (Math.asin(h() * 1.7 - 0.85) * 180) / Math.PI, t: 0.05 + h() * 0.045, r: h() * 6.28, v: 0.5 + h() * 0.7, a: 0.05 + h() * 0.02 })); this.globe.scene.add(o); return o; });
  }
  souffler() {
    const d = this.globe.vue.d, k = this.voir.nuages ? borne((d - 0.7) / 0.7, 0, 1) : 0; if (!k) { this.nues?.forEach((o) => { o.visible = false; }); return; } if (!this.nues) this.nuages();
    const t = ((this.horloge ?? performance.now()) / 1000) * 0.35, m = new T.Matrix4(); this.matNuage.opacity = 0.93 * k;
    for (const o of this.nues) { o.visible = true; o.liste.forEach((q, i) => { const lon = lon180(q.lon + t * q.v), n = vec(lon, q.lat), E = norme([-Math.sin(lon / 57.3), 0, -Math.cos(lon / 57.3)]), Y = croix(n, E), c = Math.cos(q.r), s = Math.sin(q.r), X = comb(E, c, Y, s), Z = croix(X, n), e = q.t * (0.6 + 0.4 * k), p = n.map((x) => x * (1 + q.a)); m.set(X[0] * e, n[0] * e, Z[0] * e, p[0], X[1] * e, n[1] * e, Z[1] * e, p[1], X[2] * e, n[2] * e, Z[2] * e, p[2], 0, 0, 0, 1); o.setMatrixAt(i, m); }); o.instanceMatrix.needsUpdate = true; }
  }
}

// La scène 3D : le corps, le matériel, le mètre, la caméra tournante.
import * as T from '../vendor/three.js';
import { charger, Corps } from './corps.js';
import { MOUVEMENTS, poseA } from './mouvements.js';
import { fabriquer } from './decor.js';
import { versPose, imageA } from './film.js';

const V = (x, y, z) => new T.Vector3(x, y, z), RAD = Math.PI / 180;
const calme = matchMedia('(prefers-reduced-motion: reduce)');
export const REPOS = { lieu: [0, 0, 0], ancre: 'pieds', bassin: [0, 0, 0], bras: { angles: [2, 17, 12, 0], prono: 95, prise: 0.35, repere: 'monde' }, jambes: { angles: [0, 5, 1, 0], pied: [0, 8] } };

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.rendu = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = false;
    this.monde = new T.Scene();
    this.monde.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture;
    this.monde.environmentIntensity = 0.5;
    this.soleil = new T.DirectionalLight(0xffffff, 1.9);
    this.monde.add(this.soleil);
    this.cam = new T.PerspectiveCamera(28, 1, 0.1, 60);
    this.vue = { az: 25, el: 6, d: 4.4, cible: V(0, 0.9, 0) };
    this.zoom = 1;
    this.t = 0; this.vitesse = 1; this.lecture = false; this.mvt = null;
    this.ombre = this.creerOmbre();
    this.ombre2 = this.creerOmbre();
    this.ombre2.visible = false;
    this.metre = this.creerMetre();
    this.monde.add(this.ombre, this.ombre2, this.metre);
    this.gestes();
    new ResizeObserver(() => this.taille()).observe(canvas.parentElement);
  }
  async demarrer() {
    this.donnees = await charger();
    this.corps = new Corps(this.donnees);
    this.monde.add(this.corps.objet);
    this.taille();
  }
  creerOmbre() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    d.addColorStop(0, 'rgba(20,21,26,.38)'); d.addColorStop(0.5, 'rgba(20,21,26,.15)'); d.addColorStop(1, 'rgba(20,21,26,0)');
    g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    const m = new T.Mesh(new T.PlaneGeometry(1.3, 0.9), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.002;
    return m;
  }
  // Le mètre ruban vertical, gradué en centimètres réels.
  creerMetre() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 2048;
    const g = c.getContext('2d'), px = 2048 / 210;
    g.fillStyle = '#ffd21f'; g.fillRect(0, 0, 128, 2048); g.fillStyle = '#14151a';
    g.font = '700 34px Archivo, sans-serif'; g.textBaseline = 'middle';
    for (let k = 0; k <= 210; k++) { const y = 2048 - k * px, l = k % 10 === 0 ? 50 : k % 5 === 0 ? 34 : 18; g.fillRect(0, y - 1, l, k % 10 === 0 ? 4 : 2); if (k % 10 === 0 && k && k < 210) g.fillText(k, 56, y); }
    const tex = new T.CanvasTexture(c); tex.anisotropy = 8; tex.colorSpace = 'srgb';
    const m = new T.Mesh(new T.PlaneGeometry(0.115, 2.1), new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }));
    m.position.set(-0.72, 1.05, 0);
    return m;
  }
  taille() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.rendu.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.dessiner();
  }
  dessiner() {
    if (this.attente) return;
    this.attente = true;
    requestAnimationFrame(() => { this.attente = false; this.image(); });
  }
  image() {
    if (!this.corps) return;
    const { az, el, d, cible } = this.vue, a = az * RAD, e = el * RAD, k = (d / this.zoom) * Math.max(1, (this.large || 0.72) / this.cam.aspect);
    this.cam.position.set(cible.x + Math.sin(a) * Math.cos(e) * k, cible.y + Math.sin(e) * k, cible.z + Math.cos(a) * Math.cos(e) * k);
    this.cam.lookAt(cible);
    this.soleil.position.copy(this.cam.position).add(V(-Math.cos(a) * 1.5, 3.2, Math.sin(a) * 1.5));
    if (this.metre.visible) { const s = V(-Math.cos(a), 0, Math.sin(a)), l = this.ecartMetre || 0.66; this.metre.position.set(s.x * l - Math.sin(a) * 0.2, 1.05, s.z * l - Math.cos(a) * 0.2); this.metre.rotation.y = a; }
    this.rendu.render(this.monde, this.cam);
  }
  viser(v, vite) {
    const de = { az: this.vue.az, el: this.vue.el, d: this.vue.d, c: this.vue.cible.clone() }, c = v.cible ? V(...v.cible) : de.c, t0 = performance.now(), ms = vite || calme.matches ? 1 : 600, moi = (this.visee = {});
    const az = de.az + ((((v.az ?? de.az) - de.az + 540) % 360) - 180);
    this.zoom = 1;
    const pas = (now) => {
      if (this.visee !== moi) return;
      const t = Math.min(1, (now - t0) / ms), k = t * t * (3 - 2 * t);
      this.vue.az = de.az + (az - de.az) * k; this.vue.el = de.el + ((v.el ?? de.el) - de.el) * k; this.vue.d = de.d + ((v.d ?? de.d) - de.d) * k; this.vue.cible.lerpVectors(de.c, c, k);
      this.image();
      if (t < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }

  /* Corps au repos, face au mètre */
  repos({ metre = true, viser = true, az = 0 } = {}) {
    this.arreter();
    this.seul();
    this.metre.visible = metre;
    const c = this.corps;
    c.poser({ ...REPOS, lieu: [0, c.D.cheville, 0] });
    this.ombre.visible = true; this.ombre.position.set(0, 0.002, 0.02);
    this.large = 0.72;
    const h = c.stature || 1.73;
    if (viser) this.viser({ az, el: 4, d: 2.3 * h + 0.35, cible: [metre ? -0.08 : 0, h * 0.5, 0] });
    else this.dessiner();
  }
  // Le ruban jaune autour d'une partie du corps
  ruban(nom) {
    this.anneau?.removeFromParent(); this.anneau?.geometry.dispose(); this.anneau = null;
    if (nom) {
      const { points, centre, normale } = this.corps.ruban(nom), pos = [], idx = [], n = points.length;
      points.forEach((p) => { const o = p.clone().sub(centre).normalize().multiplyScalar(0.004); for (const s of [-1, 1]) { const q = p.clone().add(o).addScaledVector(normale, s * 0.011); pos.push(q.x, q.y, q.z); } });
      for (let i = 0; i < n; i++) { const a = 2 * i, b = 2 * ((i + 1) % n); idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      this.anneau = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#ffd21f', roughness: 0.5, side: T.DoubleSide, emissive: '#ffd21f', emissiveIntensity: 0.25 }));
      this.monde.add(this.anneau);
    }
    this.dessiner();
  }
  seul() {
    this.ruban(null);
    this.decor?.groupe.removeFromParent(); this.decor = null; this.mvt = null;
    this.decor2?.groupe.removeFromParent(); this.decor2 = null; this.mvt2 = null; this.film = null;
    if (this.autre) { this.autre.objet.visible = false; this.ombre2.visible = false; }
    this.corps.objet.position.x = 0;
  }
  second() { if (!this.autre) { this.autre = new Corps(this.donnees); this.monde.add(this.autre.objet); } this.autre.objet.visible = true; this.ombre2.visible = true; return this.autre; }
  // Deux corps côte à côte
  duo(ecart = 0.46) {
    const a = this.corps, b = this.second();
    this.arreter();
    this.decor?.groupe.removeFromParent(); this.decor = null; this.mvt = null; this.ruban(null);
    a.objet.position.x = -ecart; b.objet.position.x = ecart;
    for (const c of [a, b]) c.poser({ ...REPOS, lieu: [0, c.D.cheville, 0] });
    this.ombre.visible = true; this.ombre.position.set(-ecart, 0.002, 0.02); this.ombre2.position.set(ecart, 0.002, 0.02);
    this.metre.visible = false;
    this.large = 1.15;
    this.viser({ az: 0, el: 4, d: 4.3, cible: [0, 0.88, 0] });
  }

  /* Un exercice animé */
  exercice(e, { viser = true } = {}) {
    this.seul();
    this.metre.visible = false;
    if (e.mvt === 'film') {
      // Exercice filmé : on rejoue les points enregistrés.
      this.film = e; this.cycle = (e.temps || 3) * (e.aller ? 2 : 1); this.large = 1; this.t = 0; this.mvt = { film: true }; this.decor = fabriquer([]);
      this.ombre.visible = true; this.poserMvt();
      if (viser) this.viser({ az: 35, el: 8, d: 4.1, cible: [0, 0.82, 0] });
      return this.jouer();
    }
    const m = (this.mvt = MOUVEMENTS[e.mvt](this.corps.D, e.opt || {}));
    this.decor = fabriquer(m.decor);
    this.monde.add(this.decor.groupe);
    this.cycle = e.unite === 'temps' && e.cardio ? (e.rythme || 0.6) * 2 : m.tenir ? 4 : m.boucle ? 4 : e.cardio ? 2.2 : 4;
    this.large = 1.18;
    this.ombre.visible = !['couche', 'ecarte', 'barreFront', 'curlJambes', 'presse'].includes(e.mvt);
    this.t = 0.02;
    this.poserMvt();
    const [cy, d] = m.cadre;
    if (viser) this.viser({ az: m.vue[0], el: m.vue[1], d: d * 1.12, cible: m.cible || [0, cy, 0] });
    if (calme.matches) { this.t = 0.5; this.poserMvt(); this.dessiner(); } else this.jouer();
  }
  // Duel : le même exercice, avec le corps d'une autre date à côté.
  duel(e, mesures, sexe) {
    this.exercice(e, { viser: false });
    if (this.film) return;
    const b = this.second(), large = (this.mvt.decor || []).some(([n]) => ['barre', 'barreHanches', 'poulies'].includes(n)) ? 1.3 : (this.mvt.decor || []).some(([n]) => ['barreFixe', 'banc', 'tapis'].includes(n)) ? 0.95 : 0.7;
    b.ajuster(sexe, mesures); b.colorer({});
    this.mvt2 = MOUVEMENTS[e.mvt](b.D, e.opt || {});
    this.decor2 = fabriquer(this.mvt2.decor);
    this.monde.add(this.decor2.groupe);
    this.corps.objet.position.x = this.decor.groupe.position.x = large; b.objet.position.x = this.decor2.groupe.position.x = -large;
    this.ombre2.visible = this.ombre.visible;
    this.large = large > 1 ? 2.9 : 0.55 + large * 1.35;
    this.poserMvt();
    this.viser({ az: 10, el: 10, d: this.mvt.cadre[1] * 1.15, cible: [large > 1 ? 0.2 : 0, this.mvt.cadre[0], 0] });
  }
  poserMvt() {
    const e = this.corps.poser(this.film ? versPose(imageA(this.film.images, this.t, this.film.aller), this.corps, this.film.debout !== false) : poseA(this.mvt, this.t));
    this.decor.suivre(e);
    if (this.mvt2) { const f = this.autre.poser(poseA(this.mvt2, this.t)); this.decor2.suivre(f); const c = f.W.bassin.clone().add(f.W['pied.L']).add(f.W['pied.R']).multiplyScalar(1 / 3); this.ombre2.position.set(c.x + this.autre.objet.position.x, 0.002, c.z); }
    const b = e.W.bassin.clone().add(e.W['pied.L']).add(e.W['pied.R']).multiplyScalar(1 / 3);
    this.ombre.position.set(b.x + this.corps.objet.position.x, 0.002, b.z);
  }
  jouer(images) {
    this.lecture = true;
    const moi = (this.tour = {});
    let avant = performance.now();
    const pas = (now) => {
      if (this.tour !== moi || !this.lecture) return;
      const dt = Math.max(0, Math.min(0.1, (now - avant) / 1000)); avant = now;
      if (images) images(dt); else if (this.mvt) { this.t += (dt / this.cycle) * this.vitesse; this.poserMvt(); }
      if (!document.hidden) this.image();
      requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }
  arreter() { this.lecture = false; this.tour = null; }
  a(t) { this.arreter(); this.t = t; if (this.mvt) this.poserMvt(); this.dessiner(); }

  /* Doigts et souris */
  gestes() {
    const el = this.canvas, doigts = new Map();
    let bouge = 0, ecart = 0;
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); bouge = 0; ecart = 0; this.visee = null; });
    el.addEventListener('pointermove', (e) => {
      const p = doigts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      doigts.set(e.pointerId, [e.clientX, e.clientY]);
      bouge += Math.abs(dx) + Math.abs(dy);
      if (doigts.size === 2) { const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) this.zoom = Math.max(0.7, Math.min(4, (this.zoom * d) / ecart)); ecart = d; } else { this.vue.az -= dx * 0.45; this.vue.el = Math.max(-25, Math.min(80, this.vue.el + dy * 0.35)); }
      this.dessiner();
    });
    const fin = (e) => { if (!doigts.delete(e.pointerId)) return; ecart = 0; if (e.type === 'pointerup' && bouge < 8 && this.surMuscle) this.surMuscle(this.toucher(e)); };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = Math.max(0.7, Math.min(4, this.zoom * Math.exp(-e.deltaY * 0.0012))); this.dessiner(); }, { passive: false });
  }
  toucher(e) {
    const r = this.canvas.getBoundingClientRect(), rayon = new T.Raycaster(), m = this.corps.peau;
    rayon.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam);
    m.computeBoundingSphere(); m.boundingBox = null;
    const [t] = rayon.intersectObject(m);
    return t ? this.corps.muscleA(t.face, t.point) : null;
  }
}

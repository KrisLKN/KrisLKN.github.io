import * as T from '../vendor/three.js';
import { geometry, sizeOf, paletteOf, extra, turn } from './cube-state.js';
import { rotate } from './puzzles.js';

const HOME = { yaw: 0.62, pitch: 0.5, lift: 0 };
const EMPTY = '#7d828b';
const AXES = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function roundedSquare(size, r) {
  const s = new T.Shape(), h = size / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0);
  s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2);
  s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
function arrowShape(half, g) {
  const s = new T.Shape(), w = 0.1 + g, tip = 1.28 + g * 1.4, neck = tip - 0.52 - g * 0.9, wing = 0.34 + g * 1.7;
  const pts = half
    ? [[-1.15 - g, -w], [neck - 0.42, -w], [neck - 0.42, -wing], [neck, -w - 0.02], [neck, -wing], [tip, 0], [neck, wing], [neck, w + 0.02], [neck - 0.42, wing], [neck - 0.42, w], [-1.15 - g, w]]
    : [[-1.15 - g, -w], [neck, -w], [neck, -wing], [tip, 0], [neck, wing], [neck, w], [-1.15 - g, w]];
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

export class Cube3D {
  // mode : 'play' (tourner les rangées), 'paint' (colorier), 'view' (seulement regarder)
  constructor(canvas, state, { onTurn, onPaint }) {
    Object.assign(this, { canvas, state: [...state], onTurn, onPaint, mode: 'play', yaw: HOME.yaw, pitch: HOME.pitch, busy: false });
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(26, 1, 1, 60);
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    this.sun = new T.DirectionalLight(0xffffff, 1.35);
    this.scene.add(this.sun);
    this.root = new T.Group();
    this.pivot = new T.Group();
    this.scene.add(this.root);
    this.root.add(this.pivot);
    this.arrowsAndShadow();
    this.bind();
    this.setState(state);
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }

  // Un petit cube mesure 1 ; l'ensemble est réduit pour garder la même taille à l'écran.
  build(n) {
    this.n = n;
    this.puzzle = extra.get(n) || null;
    this.home = this.puzzle?.view || HOME;
    this.cubies?.forEach((c) => c.removeFromParent());
    this.tiles?.forEach((t) => { t.material.dispose(); if (t.geometry.own) t.geometry.dispose(); });
    if (this.puzzle) return this.buildPuzzle();
    this.root.scale.setScalar(3 / n);
    const m = n - 1;
    const body = new T.RoundedBoxGeometry(0.985, 0.985, 0.985, n > 4 ? 2 : 4, 0.11);
    const dark = new T.MeshStandardMaterial({ color: '#141519', roughness: 0.5 });
    this.cubies = [];
    const at = new Map();
    for (let x = -m; x <= m; x += 2) for (let y = -m; y <= m; y += 2) for (let z = -m; z <= m; z += 2) {
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < m) continue;
      const g = new T.Group();
      g.position.set(x / 2, y / 2, z / 2);
      g.add(new T.Mesh(body, dark));
      g.userData.home = [x, y, z];
      this.root.add(g);
      this.cubies.push(g);
      at.set([x, y, z] + '', g);
    }
    const tile = new T.ExtrudeGeometry(roundedSquare(0.8, 0.13), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.022, bevelSegments: 3, curveSegments: 8 });
    this.tiles = geometry(n).facelets.map((f, i) => {
      const m = new T.Mesh(tile, new T.MeshStandardMaterial({ roughness: 0.32 }));
      const n = new T.Vector3(...f.normal);
      m.quaternion.setFromUnitVectors(AXES[2], n);
      m.position.copy(n).multiplyScalar(0.485);
      m.userData.i = i;
      at.get(f.pos + '').add(m);
      return m;
    });
  }

  // Chaque case : une tuile arrondie posée sur une pyramide sombre qui va jusqu'au centre.
  buildPuzzle() {
    const p = this.puzzle, dark = new T.MeshStandardMaterial({ color: '#141519', roughness: 0.5, side: T.DoubleSide });
    this.root.scale.setScalar(p.scale);
    this.cubies = [];
    this.tiles = p.stickers.map((s, i) => {
      const g = new T.Group(), n = new T.Vector3(...s.normal), mid = new T.Vector3(...s.mid);
      g.userData.home = [0, 0, 0];
      g.userData.i = i;
      const out = s.poly.map((q) => new T.Vector3(...q)), verts = [];
      out.forEach((a, k) => { const b = out[(k + 1) % out.length]; verts.push(...mid, ...a, ...b, 0, 0, 0, ...b, ...a); });
      const body = new T.BufferGeometry();
      body.own = true;
      body.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      body.computeVertexNormals();
      g.add(new T.Mesh(body, dark));
      // Contour dans le plan de la face, rentré et arrondi.
      const turnTo = new T.Quaternion().setFromUnitVectors(AXES[2], n), back = turnTo.clone().invert();
      const flat = out.map((v) => { const q = v.clone().sub(mid).applyQuaternion(back); return new T.Vector2(q.x, q.y); });
      if (flat.reduce((a, q, k) => a + q.cross(flat[(k + 1) % flat.length]), 0) < 0) flat.reverse();
      const gap = 0.03 / p.scale, inset = flat.map((q, k) => {
        const a = flat[(k + flat.length - 1) % flat.length], b = flat[(k + 1) % flat.length];
        const u = q.clone().sub(a).normalize(), v = b.clone().sub(q).normalize(), bis = new T.Vector2(-u.y - v.y, u.x + v.x).normalize();
        return q.clone().addScaledVector(bis, gap / Math.max(0.3, bis.dot(new T.Vector2(-u.y, u.x))));
      });
      const shape = new T.Shape();
      inset.forEach((q, k) => {
        const a = inset[(k + inset.length - 1) % inset.length], b = inset[(k + 1) % inset.length], p1 = q.clone().lerp(a, 0.16), p2 = q.clone().lerp(b, 0.16);
        k ? shape.lineTo(p1.x, p1.y) : shape.moveTo(p1.x, p1.y);
        shape.quadraticCurveTo(q.x, q.y, p2.x, p2.y);
      });
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 5 });
      geo.own = true;
      const t = new T.Mesh(geo, new T.MeshStandardMaterial({ roughness: 0.32 }));
      t.quaternion.copy(turnTo);
      t.position.copy(mid);
      t.userData.i = i;
      g.add(t);
      this.root.add(g);
      this.cubies.push(g);
      return t;
    });
  }

  arrowsAndShadow() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(18,20,28,.42)'); grad.addColorStop(0.45, 'rgba(18,20,28,.2)'); grad.addColorStop(1, 'rgba(18,20,28,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const shadow = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    this.shadow = shadow;
    this.scene.add(shadow);

    const ink = new T.MeshBasicMaterial({ color: '#101114', side: T.DoubleSide }), rim = new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide });
    const pair = (half) => [new T.ShapeGeometry(arrowShape(half, 0.055)), new T.ShapeGeometry(arrowShape(half, 0))];
    const single = pair(false), double = pair(true);
    const make = (geo) => {
      const a = new T.Group(), back = new T.Mesh(geo[0], rim), front = new T.Mesh(geo[1], ink);
      front.position.z = 0.012;
      a.add(back, front);
      a.visible = false;
      this.root.add(a);
      return a;
    };
    this.arrows = { single: [0, 1, 2, 3].map(() => make(single)), double: [0, 1, 2, 3].map(() => make(double)) };
  }

  setState(state) {
    if (sizeOf(state) !== this.n) this.build(sizeOf(state));
    this.state = [...state];
    this.rest();
    const colors = paletteOf(state);
    this.tiles.forEach((t, i) => t.material.color.set(state[i] < 0 ? EMPTY : colors[state[i]].hex));
    this.draw();
  }
  rest() {
    for (const c of this.cubies) {
      if (c.parent !== this.root) this.root.add(c);
      c.position.set(...c.userData.home.map((v) => v / 2));
      c.quaternion.identity();
    }
  }
  axisOf(m) { return m.p ? new T.Vector3(...this.puzzle.moves[m.base].axis) : AXES[m.axis]; }
  angleOf(m) { return m.p ? this.puzzle.moves[m.base].step * m.times : (m.q * Math.PI) / 2; }

  // Flèches posées sur les quatre côtés de la rangée à tourner.
  hint(move) {
    [...this.arrows.single, ...this.arrows.double].forEach((a) => (a.visible = false));
    // Pyraminx, Skewb, Megaminx : la partie à tourner est déjà un peu tournée, dans le bon sens.
    if (this.puzzle) {
      this.rest();
      if (move) { this.grab(move); this.pivot.quaternion.setFromAxisAngle(this.axisOf(move), Math.sign(this.angleOf(move)) * 0.2); }
      return this.draw();
    }
    // Le cube entier qui tourne n'a pas de flèche : le texte suffit.
    if (move && move.layers.length < this.n) {
      const mid = move.layers.reduce((a, b) => a + b, 0) / move.layers.length / 2;
      const set = Math.abs(move.q) === 2 ? this.arrows.double : this.arrows.single;
      const axis = AXES[move.axis];
      let k = 0;
      for (let a = 0; a < 3; a++) {
        if (a === move.axis) continue;
        for (const s of [1, -1]) {
          const n = AXES[a].clone().multiplyScalar(s);
          const dir = axis.clone().cross(n).multiplyScalar(Math.sign(move.q));
          const g = set[k++];
          g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir, n.clone().cross(dir), n));
          g.position.copy(axis).multiplyScalar(mid).addScaledVector(n, this.n / 2 + 0.06);
          g.scale.set(this.n / 3, Math.min(1, 0.7 + this.n / 10), 1);
          g.visible = true;
        }
      }
    }
    this.draw();
  }

  grab(m) {
    this.pivot.quaternion.identity();
    this.cubies.filter((c) => (m.p ? this.puzzle.moves[m.base].moving[c.userData.i] : m.layers.includes(c.userData.home[m.axis]))).forEach((c) => this.pivot.add(c));
  }
  tween(ms, step) {
    if (calm.matches) ms = Math.min(ms, 120);
    return new Promise((done) => {
      const t0 = performance.now();
      const frame = (now) => {
        const t = Math.min(1, Math.max(0, (now - t0) / ms));
        step(ease(t));
        this.draw();
        t < 1 ? requestAnimationFrame(frame) : done();
      };
      requestAnimationFrame(frame);
    });
  }
  async turn(move, ms = 420) {
    this.busy = true;
    this.hint(null);
    this.grab(move);
    const angle = this.angleOf(move), axis = this.axisOf(move);
    await this.tween(Math.abs(angle) > 2.2 ? ms * 1.4 : ms, (t) => this.pivot.quaternion.setFromAxisAngle(axis, angle * t));
    this.setState(turn(this.state, move));
    this.busy = false;
  }
  // Image fixe d'un mouvement en cours (t de 0 à 1), pour l'export vidéo.
  pose(move, t) {
    if (this.posed !== move) { this.hint(null); this.grab(move); this.posed = move; }
    this.pivot.quaternion.setFromAxisAngle(this.axisOf(move), this.angleOf(move) * ease(t));
    this.render();
  }
  recenter(extra = 0) {
    const HOME = this.home;
    const y0 = this.yaw, p0 = this.pitch;
    const y1 = HOME.yaw + Math.round((y0 - HOME.yaw) / (2 * Math.PI)) * 2 * Math.PI + extra;
    return this.tween(extra ? 1500 : 450, (t) => { this.yaw = y0 + (y1 - y0) * t; this.pitch = p0 + (HOME.pitch - p0) * t; });
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * Math.min(1, w / h));
    this.reach = 2.72 / Math.sin(half);
    this.camera.updateProjectionMatrix();
    this.draw();
  }
  draw() {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => { this.queued = false; this.render(); });
  }
  render() {
    const { yaw, pitch, reach = 14 } = this, cam = this.camera, lift = this.home.lift;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(reach);
    cam.position.y += lift;
    cam.lookAt(0, lift - 0.12, 0);
    this.sun.position.set(Math.sin(yaw - 0.5) * 6, 9, Math.cos(yaw - 0.5) * 6);
    this.shadow.position.y = this.puzzle ? { pyraminx: -1.05, skewb: -1.6, megaminx: -1.8 }[this.n] : -1.85;
    this.renderer.render(this.scene, cam);
    this.onFrame?.();
  }

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    // Le premier objet touché, jamais une case cachée derrière un joint : on prend la tuile la plus proche de la même pièce.
    const hit = ray.intersectObjects(this.cubies, true)[0];
    if (!hit) return -1;
    if (hit.object.userData.i !== undefined) return hit.object.userData.i;
    const at = new T.Vector3(), near = hit.object.parent.children.filter((t) => t.userData.i !== undefined).map((t) => [t.getWorldPosition(at).distanceTo(hit.point), t.userData.i]).sort((x, y) => x[0] - y[0])[0];
    return near ? near[1] : -1;
  }
  toScreen(v) {
    const p = v.clone().project(this.camera), r = this.canvas.getBoundingClientRect();
    return new T.Vector2((p.x * r.width) / 2, (-p.y * r.height) / 2);
  }

  bind() {
    const el = this.canvas;
    let g = null;
    el.addEventListener('pointerdown', (e) => {
      if (g) return;
      el.setPointerCapture(e.pointerId);
      const cell = this.pick(e);
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, cell, moved: false, layer: null };
    });
    el.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      const drag = new T.Vector2(e.clientX - g.x, e.clientY - g.y);
      if (!g.moved && drag.length() < 9) return;
      if (!g.moved) {
        g.moved = true;
        if (this.mode === 'play' && g.cell >= 0 && !this.busy) g.layer = this.chooseLayer(g.cell, drag);
      }
      if (g.layer) {
        g.layer.angle = drag.dot(g.layer.dir) / g.layer.unit;
        this.pivot.quaternion.setFromAxisAngle(g.layer.spin, g.layer.angle);
      } else {
        this.yaw -= (e.clientX - g.lx) * 0.009;
        this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + (e.clientY - g.ly) * 0.009));
      }
      g.lx = e.clientX; g.ly = e.clientY;
      this.draw();
    });
    const end = async (e) => {
      if (!g || e.pointerId !== g.id) return;
      const { moved, cell, layer } = g;
      g = null;
      if (!moved && this.mode === 'paint' && cell >= 0) this.onPaint(cell);
      if (!layer) return;
      const from = layer.angle, count = Math.round(from / layer.step), to = count * layer.step;
      await this.tween(160, (t) => this.pivot.quaternion.setFromAxisAngle(layer.spin, from + (to - from) * t));
      const move = layer.make(count);
      this.setState(turn(this.state, move));
      this.busy = false;
      if (count % layer.order) this.onTurn(move);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  chooseLayer(cell, drag) {
    if (this.puzzle) return this.choosePart(cell, drag);
    const f = geometry(this.n).facelets[cell], k = 1.5 / this.n, n = new T.Vector3(...f.normal);
    const o = new T.Vector3(...f.pos).multiplyScalar(k).addScaledVector(n, k);
    let best = null;
    for (let a = 0; a < 3; a++) {
      if (f.normal[a]) continue;
      const v = this.toScreen(o.clone().addScaledVector(AXES[a], 0.5)).sub(this.toScreen(o)), len = v.length();
      const score = Math.abs(v.normalize().dot(drag)) / drag.length();
      if (!best || score > best.score) best = { score, dir: v, tangent: AXES[a], unit: Math.max(len, 9) * 3 };
    }
    const w = n.clone().cross(best.tangent), axis = [w.x, w.y, w.z].findIndex((c) => Math.abs(c) > 0.5);
    if (w.getComponent(axis) < 0) best.dir.negate();
    this.busy = true;
    const make = (q) => ({ axis, layers: [f.pos[axis]], q });
    this.grab(make(1));
    return { make, spin: AXES[axis], step: Math.PI / 2, order: 4, dir: best.dir, unit: best.unit, angle: 0 };
  }
  // Parmi les parties qui contiennent la case, celle dont le mouvement suit le mieux le doigt.
  choosePart(cell, drag) {
    const p = this.puzzle, mid = p.stickers[cell].mid, at = (v) => this.toScreen(new T.Vector3(...v).multiplyScalar(p.scale)), o = at(mid);
    let best = null;
    for (const base in p.moves) {
      const m = p.moves[base];
      if (!m.moving[cell]) continue;
      const v = at(rotate(mid, m.axis, 0.2)).sub(o), len = v.length(), score = (Math.abs(v.dot(drag)) / drag.length()) * (len > 1 ? 1 / Math.sqrt(len) : 0.2);
      if (!best || score > best.score) best = { score, base, m, dir: v.clone().normalize(), unit: Math.max(len * 5, 40) * (m.order === 3 ? 0.5 : 0.7) };
    }
    if (!best) return null;
    this.busy = true;
    const make = (k) => p.move(best.base, k);
    this.grab(make(1));
    return { make, spin: new T.Vector3(...best.m.axis), step: best.m.step, order: best.m.order, dir: best.dir, unit: best.unit, angle: 0 };
  }
}

import * as T from '../vendor/three.js';
import { geometry, sizeOf, COLORS, turn } from './cube-state.js';

const HOME = { yaw: 0.62, pitch: 0.5 };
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
    this.cubies?.forEach((c) => c.removeFromParent());
    this.tiles?.forEach((t) => t.material.dispose());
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

  arrowsAndShadow() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(18,20,28,.42)'); grad.addColorStop(0.45, 'rgba(18,20,28,.2)'); grad.addColorStop(1, 'rgba(18,20,28,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const shadow = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.85;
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
    for (const c of this.cubies) {
      if (c.parent !== this.root) this.root.add(c);
      c.position.set(...c.userData.home.map((v) => v / 2));
      c.quaternion.identity();
    }
    this.tiles.forEach((t, i) => t.material.color.set(state[i] < 0 ? EMPTY : COLORS[state[i]].hex));
    this.draw();
  }

  // Flèches posées sur les quatre côtés de la rangée à tourner.
  hint(move) {
    [...this.arrows.single, ...this.arrows.double].forEach((a) => (a.visible = false));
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

  grab(axis, layers) {
    this.pivot.quaternion.identity();
    this.cubies.filter((c) => layers.includes(c.userData.home[axis])).forEach((c) => this.pivot.add(c));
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
    this.grab(move.axis, move.layers);
    const angle = (move.q * Math.PI) / 2;
    await this.tween(Math.abs(move.q) === 2 ? ms * 1.4 : ms, (t) => this.pivot.quaternion.setFromAxisAngle(AXES[move.axis], angle * t));
    this.setState(turn(this.state, move));
    this.busy = false;
  }
  recenter(extra = 0) {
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
    requestAnimationFrame(() => {
      this.queued = false;
      const { yaw, pitch, reach = 14 } = this, cam = this.camera;
      cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(reach);
      cam.lookAt(0, -0.12, 0);
      this.sun.position.set(Math.sin(yaw - 0.5) * 6, 9, Math.cos(yaw - 0.5) * 6);
      this.renderer.render(this.scene, cam);
      this.onFrame?.();
    });
  }

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    const hit = ray.intersectObjects(this.tiles)[0];
    return hit ? hit.object.userData.i : -1;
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
        this.pivot.quaternion.setFromAxisAngle(AXES[g.layer.axis], g.layer.angle);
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
      const q = Math.round(layer.angle / (Math.PI / 2)), from = layer.angle, to = (q * Math.PI) / 2;
      await this.tween(160, (t) => this.pivot.quaternion.setFromAxisAngle(AXES[layer.axis], from + (to - from) * t));
      const move = { axis: layer.axis, layers: layer.layers, q };
      this.setState(turn(this.state, move));
      this.busy = false;
      if (q % 4) this.onTurn(move);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  chooseLayer(cell, drag) {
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
    this.grab(axis, [f.pos[axis]]);
    return { axis, layers: [f.pos[axis]], dir: best.dir, unit: best.unit, angle: 0 };
  }
}

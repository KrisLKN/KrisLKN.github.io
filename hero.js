/* Hero 3D : un nuage de points de données qui se réorganise selon les 4 étapes
   du pipeline (Collecter → Modéliser → Analyser → Restituer) et réagit à la souris. */
(function () {
  var canvas = document.getElementById("heroCanvas");
  var listeners = [];
  window.Hero = {
    step: 0,
    setStep: function () {},
    onStep: function (cb) { listeners.push(cb); },
    setTheme: function () {},
    ok: false
  };
  if (!canvas || !window.THREE) return;

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (e) { return; }

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var small = window.innerWidth < 700;
  var N = small ? 2600 : 4600;
  var STEP_MS = 4200;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 11);
  var group = new THREE.Group();
  scene.add(group);

  /* ---------- formations ---------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }

  function cloud() { // Collecter : flux de données dispersées
    var out = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) {
      var r = 1.4 + Math.pow(Math.random(), 0.8) * 2.2;
      var th = Math.random() * Math.PI * 2, ph = Math.acos(rand(-1, 1));
      out[i * 3] = r * Math.sin(ph) * Math.cos(th) * 1.25;
      out[i * 3 + 1] = r * Math.cos(ph) * 0.8;
      out[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    return out;
  }

  function cubeSurface(cx, cy, cz, s) {
    var f = Math.floor(Math.random() * 6), u = rand(-s, s), v = rand(-s, s);
    var p = [0, 0, 0], ax = f % 3, sign = f < 3 ? 1 : -1;
    p[ax] = s * sign; p[(ax + 1) % 3] = u; p[(ax + 2) % 3] = v;
    return [cx + p[0], cy + p[1], cz + p[2]];
  }

  function star() { // Modéliser : schéma en étoile (1 table de faits + 4 dimensions)
    var out = new Float32Array(N * 3);
    var dims = [[-3, 1.7, 0.6], [3, 1.7, -0.6], [-3, -1.7, -0.6], [3, -1.7, 0.6]];
    for (var i = 0; i < N; i++) {
      var k = Math.random(), p;
      if (k < 0.34) p = cubeSurface(0, 0, 0, 1.05);
      else if (k < 0.78) { var d = dims[i % 4]; p = cubeSurface(d[0], d[1], d[2], 0.62); }
      else {
        var dd = dims[i % 4], t = Math.random();
        p = [dd[0] * t + gauss() * 0.04, dd[1] * t + gauss() * 0.04, dd[2] * t + gauss() * 0.04];
      }
      out[i * 3] = p[0]; out[i * 3 + 1] = p[1]; out[i * 3 + 2] = p[2];
    }
    return out;
  }

  function bars() { // Analyser : histogramme 3D
    var out = new Float32Array(N * 3);
    var cols = 6, rows = 3, w = 0.62, gap = 0.95;
    var heights = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++)
      heights.push(0.8 + Math.abs(Math.sin(c * 1.3 + r * 0.9)) * 2.6 + c * 0.32);
    for (var i = 0; i < N; i++) {
      var b = i % (cols * rows), cc = b % cols, rr = Math.floor(b / cols);
      var h = heights[b];
      var x = (cc - (cols - 1) / 2) * gap, z = (rr - (rows - 1) / 2) * gap;
      var face = Math.random();
      var px, py, pz;
      if (face < 0.15) { px = x + rand(-w / 2, w / 2); py = h; pz = z + rand(-w / 2, w / 2); }
      else {
        py = Math.random() * h;
        if (Math.random() < 0.5) { px = x + (Math.random() < 0.5 ? -w / 2 : w / 2); pz = z + rand(-w / 2, w / 2); }
        else { px = x + rand(-w / 2, w / 2); pz = z + (Math.random() < 0.5 ? -w / 2 : w / 2); }
      }
      out[i * 3] = px; out[i * 3 + 1] = py - 2.1; out[i * 3 + 2] = pz;
    }
    return out;
  }

  function surface() { // Restituer : courbe de tendance + surface de dashboard
    var out = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) {
      var x, y, z;
      if (i % 5 === 0) { // courbe de tendance qui monte
        var t = Math.random();
        x = -4 + t * 8; z = 0;
        y = -1.2 + t * 2.8 + Math.sin(t * 9) * 0.35 + gauss() * 0.03;
        z = 1.6 + gauss() * 0.03;
      } else {
        x = rand(-4, 4); z = rand(-2.2, 1.4);
        y = -1.6 + Math.sin(x * 0.9) * 0.45 + Math.cos(z * 1.4 + x * 0.4) * 0.35;
      }
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    }
    return out;
  }

  var shapes = [cloud(), star(), bars(), surface()];

  /* ---------- particules ---------- */
  var pos = new Float32Array(shapes[0]);
  var offset = new Float32Array(N * 3);
  var speed = new Float32Array(N);
  var phase = new Float32Array(N);
  var colors = new Float32Array(N * 3);
  for (var i = 0; i < N; i++) { speed[i] = rand(0.035, 0.085); phase[i] = Math.random() * 6.28; }

  var geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  function sprite() {
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  var mat = new THREE.PointsMaterial({
    size: small ? 0.1 : 0.095, map: sprite(), vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
  });
  var points = new THREE.Points(geo, mat);
  group.add(points);

  var palette = {};
  function setTheme(theme) {
    var light = theme === "light";
    palette.a = new THREE.Color(light ? "#e0a100" : "#ffc629");
    palette.b = new THREE.Color(light ? "#2f5fe0" : "#5b8cff");
    palette.c = new THREE.Color(light ? "#0f172a" : "#e9edf7");
    mat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.opacity = light ? 0.85 : 1;
    mat.needsUpdate = true;
    for (var i = 0; i < N; i++) {
      var r = (i * 9301 + 49297) % 233280 / 233280, col;
      if (r < 0.42) col = palette.a; else if (r < 0.86) col = palette.b; else col = palette.c;
      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }
    geo.attributes.color.needsUpdate = true;
  }
  setTheme(document.documentElement.dataset.theme);

  /* ---------- interaction ---------- */
  var mouse = new THREE.Vector2(9, 9), target = { x: 0, y: 0 }, hover = false;
  var ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  var hit = new THREE.Vector3(), local = new THREE.Vector3();

  window.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    if (e.clientY > r.bottom) { hover = false; return; }
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    target.x = mouse.x; target.y = mouse.y; hover = true;
  }, { passive: true });
  canvas.addEventListener("pointerleave", function () { hover = false; });

  var step = 0, timer = null, visible = true;
  function setStep(s, manual) {
    step = (s + shapes.length) % shapes.length;
    window.Hero.step = step;
    listeners.forEach(function (cb) { cb(step, manual); });
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (reduced || !visible) return;
    timer = setTimeout(function () { setStep(step + 1, false); }, STEP_MS);
  }
  canvas.addEventListener("click", function () { setStep(step + 1, true); });

  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    var wide = w > 960;
    group.position.x = wide ? 2.6 : 0;
    group.position.y = wide ? 0 : (w < 640 ? 1.6 : 0.6);
    var sc = wide ? 0.82 : Math.max(0.55, Math.min(0.82, w / 1000));
    group.scale.setScalar(sc);
  }
  window.addEventListener("resize", resize);
  resize();

  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible) { schedule(); loop(); } else clearTimeout(timer);
  }).observe(canvas);

  var raf = 0, t0 = performance.now();
  function loop() {
    cancelAnimationFrame(raf);
    if (!visible) return;
    raf = requestAnimationFrame(loop);
    var t = (performance.now() - t0) / 1000;
    var tgt = shapes[step];

    // souris → point local dans le groupe
    var repel = hover && !reduced;
    if (repel) {
      ray.setFromCamera(mouse, camera);
      ray.ray.intersectPlane(plane, hit);
      local.copy(hit); group.worldToLocal(local);
    }
    var R = 1.25, R2 = R * R;
    for (var i = 0; i < N; i++) {
      var ix = i * 3, iy = ix + 1, iz = ix + 2, k = reduced ? 1 : speed[i];
      var wob = step === 0 ? 0.18 : 0.04;
      var tx = tgt[ix] + Math.sin(t * 0.8 + phase[i]) * wob;
      var ty = tgt[iy] + Math.cos(t * 0.7 + phase[i]) * wob;
      var tz = tgt[iz];
      pos[ix] += (tx - pos[ix]) * k; pos[iy] += (ty - pos[iy]) * k; pos[iz] += (tz - pos[iz]) * k;

      var ox = offset[ix], oy = offset[iy], oz = offset[iz];
      if (repel) {
        var dx = pos[ix] - local.x, dy = pos[iy] - local.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          var d = Math.sqrt(d2) || 0.001, f = (1 - d / R) * 0.9;
          ox += (dx / d * f - ox) * 0.2; oy += (dy / d * f - oy) * 0.2; oz += (f * 0.6 - oz) * 0.2;
        }
      }
      offset[ix] = ox * 0.92; offset[iy] = oy * 0.92; offset[iz] = oz * 0.92;
    }
    // position affichée = position + offset (on écrit dans un tampon séparé)
    var attr = geo.attributes.position.array;
    if (attr === pos) { geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); attr = geo.attributes.position.array; }
    for (var j = 0; j < N * 3; j++) attr[j] = pos[j] + offset[j];
    geo.attributes.position.needsUpdate = true;

    var autoY = reduced ? 0 : t * 0.12;
    group.rotation.y += ((autoY + target.x * 0.5) - group.rotation.y) * 0.05;
    group.rotation.x += ((-target.y * 0.25 + 0.12) - group.rotation.x) * 0.05;
    renderer.render(scene, camera);
  }

  window.Hero.setStep = function (s) { setStep(s, true); };
  window.Hero.setTheme = setTheme;
  window.Hero.ok = true;
  document.documentElement.classList.add("webgl");
  loop();
  schedule();
})();

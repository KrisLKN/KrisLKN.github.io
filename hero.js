/* Accueil 3D : des milliers de points de données, calculés par la carte graphique.
   Intro : les points forment « KRIS LOKOUN », puis racontent le pipeline
   Collecter → Modéliser → Analyser → Restituer. Ils réagissent à la souris. */
(function () {
  var canvas = document.getElementById("heroCanvas");
  var listeners = [];
  var H = window.Hero = {
    shape: 0, ok: false,
    setStep: function () {}, onStep: function (cb) { listeners.push(cb); },
    setTheme: function () {}, start: function () { document.documentElement.classList.remove("intro"); }
  };
  if (!canvas || !window.THREE) return;

  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: true, powerPreference: "high-performance" }); }
  catch (e) { return; }
  if (!renderer.getContext()) return;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var small = Math.min(window.innerWidth, window.innerHeight) < 700;
  var N = small ? 7000 : 15000;
  var HOLD = 4600, MORPH = 1.7;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 12);
  var group = new THREE.Group();
  scene.add(group);

  /* ---------- formations ---------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
  function make(fn) { var a = new Float32Array(N * 3); for (var i = 0; i < N; i++) { var p = fn(i); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; } return a; }

  function textShape() {
    var c = document.createElement("canvas"), W = 1400, Hh = 520;
    c.width = W; c.height = Hh;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "700 230px Geist, Inter, 'Segoe UI', Arial, sans-serif";
    g.fillText("KRIS", W / 2, Hh * 0.27);
    g.fillText("LOKOUN", W / 2, Hh * 0.75);
    var data = g.getImageData(0, 0, W, Hh).data, pts = [];
    for (var y = 0; y < Hh; y += 3) for (var x = 0; x < W; x += 3) if (data[(y * W + x) * 4 + 3] > 128) pts.push([x, y]);
    var sc = 7.6 / W;
    return make(function () {
      var p = pts[(Math.random() * pts.length) | 0] || [W / 2, Hh / 2];
      return [(p[0] - W / 2) * sc + rand(-0.012, 0.012), -(p[1] - Hh / 2) * sc + rand(-0.012, 0.012), gauss() * 0.12];
    });
  }
  function cloud() {
    return make(function (i) {
      if (i % 7 === 0) { // flux de données qui entrent
        var t = Math.random(), a = (i % 5) * 1.256;
        return [Math.cos(a) * (5.5 - t * 3.2), Math.sin(a) * 0.6 + gauss() * 0.15 + (t - 0.5) * 0.8, Math.sin(a) * (5.5 - t * 3.2) * 0.5];
      }
      var r = 1.2 + Math.pow(Math.random(), 0.9) * 1.9, th = Math.random() * 6.283, ph = Math.acos(rand(-1, 1));
      return [r * Math.sin(ph) * Math.cos(th) * 1.2, r * Math.cos(ph) * 0.85, r * Math.sin(ph) * Math.sin(th)];
    });
  }
  function cubeSurface(cx, cy, cz, s) {
    var f = (Math.random() * 6) | 0, p = [0, 0, 0], ax = f % 3;
    p[ax] = f < 3 ? s : -s; p[(ax + 1) % 3] = rand(-s, s); p[(ax + 2) % 3] = rand(-s, s);
    return [cx + p[0], cy + p[1], cz + p[2]];
  }
  function star() {
    var dims = [[-2.6, 1.6, 0.5], [2.6, 1.6, -0.5], [-2.6, -1.6, -0.5], [2.6, -1.6, 0.5]];
    return make(function (i) {
      var k = Math.random();
      if (k < 0.32) return cubeSurface(0, 0, 0, 1.0);
      if (k < 0.74) { var d = dims[i % 4]; return cubeSurface(d[0], d[1], d[2], 0.58); }
      var dd = dims[i % 4], t = Math.random();
      return [dd[0] * t + gauss() * 0.03, dd[1] * t + gauss() * 0.03, dd[2] * t + gauss() * 0.03];
    });
  }
  function bars() {
    var cols = 6, rows = 3, w = 0.6, gap = 0.92, hs = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) hs.push(0.7 + Math.abs(Math.sin(c * 1.3 + r * 0.9)) * 2.3 + c * 0.3);
    return make(function (i) {
      var b = i % (cols * rows), cc = b % cols, rr = (b / cols) | 0, h = hs[b];
      var x = (cc - (cols - 1) / 2) * gap, z = (rr - (rows - 1) / 2) * gap, px, py, pz;
      if (Math.random() < 0.16) { px = x + rand(-w / 2, w / 2); py = h; pz = z + rand(-w / 2, w / 2); }
      else {
        py = Math.random() * h;
        if (Math.random() < 0.5) { px = x + (Math.random() < 0.5 ? -w / 2 : w / 2); pz = z + rand(-w / 2, w / 2); }
        else { px = x + rand(-w / 2, w / 2); pz = z + (Math.random() < 0.5 ? -w / 2 : w / 2); }
      }
      return [px, py - 1.9, pz];
    });
  }
  function surface() {
    return make(function (i) {
      if (i % 5 === 0) { var t = Math.random(); return [-3.8 + t * 7.6, -1.1 + t * 2.7 + Math.sin(t * 9) * 0.33 + gauss() * 0.025, 1.5 + gauss() * 0.025]; }
      var x = rand(-3.8, 3.8), z = rand(-2.1, 1.3);
      return [x, -1.5 + Math.sin(x * 0.9) * 0.42 + Math.cos(z * 1.4 + x * 0.4) * 0.33, z];
    });
  }

  var shapes = [textShape(), cloud(), star(), bars(), surface()];

  /* ---------- géométrie + shader ---------- */
  var geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(shapes[0]), 3));
  for (var s = 0; s < 5; s++) geo.setAttribute("p" + s, new THREE.BufferAttribute(shapes[s], 3));
  var rnd = new Float32Array(N * 4);
  for (var i = 0; i < N; i++) {
    var r = Math.random();
    rnd[i * 4] = Math.random();                       // retard de transition
    rnd[i * 4 + 1] = r < 0.06 ? rand(1.8, 2.6) : rand(0.6, 1.15); // taille (quelques points brillants)
    rnd[i * 4 + 2] = Math.random() * 6.283;           // phase
    rnd[i * 4 + 3] = r < 0.42 ? 0 : r < 0.88 ? 1 : 2; // couleur
  }
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 4));

  var uniforms = {
    uFrom: { value: 0 }, uTo: { value: 0 }, uProg: { value: 1 }, uTime: { value: 0 },
    uMouse: { value: new THREE.Vector3(99, 99, 0) }, uMouseOn: { value: 0 },
    uPixel: { value: renderer.getPixelRatio() }, uSize: { value: small ? 2.3 : 2.0 },
    uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() },
    uLight: { value: 0 }, uFocus: { value: 12 }
  };
  var mat = new THREE.ShaderMaterial({
    uniforms: uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: [
      "attribute vec3 p0; attribute vec3 p1; attribute vec3 p2; attribute vec3 p3; attribute vec3 p4; attribute vec4 aRnd;",
      "uniform float uFrom, uTo, uProg, uTime, uMouseOn, uPixel, uSize, uFocus;",
      "uniform vec3 uMouse, uA, uB, uC;",
      "varying vec3 vColor; varying float vAlpha;",
      "vec3 pick(float k){ if(k<0.5) return p0; if(k<1.5) return p1; if(k<2.5) return p2; if(k<3.5) return p3; return p4; }",
      "void main(){",
      "  vec3 a = pick(uFrom), b = pick(uTo);",
      "  float t = clamp((uProg - aRnd.x*0.45)/0.55, 0.0, 1.0); t = t*t*(3.0-2.0*t);",
      "  vec3 pos = mix(a, b, t);",
      "  float arc = sin(t*3.14159);",
      "  pos += vec3(sin(aRnd.z*3.0), cos(aRnd.z*2.0), sin(aRnd.z)) * arc * 0.9;",
      "  float wob = (uTo > 0.5 && uTo < 1.5) ? 0.14 : 0.025;",
      "  pos += vec3(sin(uTime*0.8+aRnd.z), cos(uTime*0.7+aRnd.z*1.3), sin(uTime*0.6+aRnd.z*0.7)) * wob;",
      "  vec2 d = pos.xy - uMouse.xy; float dist = length(d);",
      "  float f = smoothstep(1.35, 0.0, dist) * uMouseOn;",
      "  pos.xy += (d / max(dist, 0.001)) * f * 0.85; pos.z += f * 0.9;",
      "  vec4 mv = modelViewMatrix * vec4(pos, 1.0);",
      "  float blur = clamp(abs(-mv.z - uFocus) / 4.5, 0.0, 1.0);",
      "  gl_PointSize = uSize * aRnd.y * uPixel * (12.0 / -mv.z) * (1.0 + blur * 1.2) * (1.0 + f * 0.8);",
      "  gl_Position = projectionMatrix * mv;",
      "  vColor = aRnd.w < 0.5 ? uA : (aRnd.w < 1.5 ? uB : uC);",
      "  vColor = mix(vColor, uA, f * 0.7);",
      "  vAlpha = mix(1.0, 0.28, blur);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform float uLight; varying vec3 vColor; varying float vAlpha;",
      "void main(){",
      "  float d = length(gl_PointCoord - 0.5);",
      "  if (d > 0.5) discard;",
      "  float core = smoothstep(0.5, 0.0, d);",
      "  float glow = exp(-d*d*14.0);",
      "  float a = (core*0.75 + glow*0.45) * vAlpha;",
      "  vec3 col = uLight > 0.5 ? vColor : vColor * (0.75 + core*0.7);",
      "  gl_FragColor = vec4(col, a * (uLight > 0.5 ? 0.9 : 1.0));",
      "}"
    ].join("\n")
  });
  var points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  function setTheme(theme) {
    var light = theme === "light";
    uniforms.uA.value.set(light ? "#059669" : "#10b981");
    uniforms.uB.value.set(light ? "#0f766e" : "#5eead4");
    uniforms.uC.value.set(light ? "#8a939b" : "#e7ecef");
    uniforms.uSize.value = (small ? 2.3 : 2.0) * (light ? 1.15 : 1);
    uniforms.uLight.value = light ? 1 : 0;
    mat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.needsUpdate = true;
  }
  setTheme(document.documentElement.dataset.theme);

  /* ---------- étapes ---------- */
  var shape = 0, timer = null, visible = true, started = false, morphStart = -10;
  function go(k, manual) {
    if (k === shape && uniforms.uProg.value >= 1) return;
    uniforms.uFrom.value = shape; uniforms.uTo.value = k;
    shape = k; H.shape = k; morphStart = clock();
    if (k !== 0) document.documentElement.classList.remove("intro");
    if (reduced) uniforms.uProg.value = 1;
    listeners.forEach(function (cb) { cb(k, manual); });
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (reduced || !visible || !started) return;
    timer = setTimeout(function () { go(shape >= 4 ? 1 : shape + 1, false); }, shape === 0 ? 3900 : HOLD);
  }
  canvas.addEventListener("click", function () { if (started) go(shape >= 4 ? 1 : shape + 1, true); });

  /* ---------- interaction & mise en page ---------- */
  var mouse = new THREE.Vector2(9, 9), tilt = { x: 0, y: 0 }, hover = false;
  var ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  window.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    if (e.clientY > r.bottom || e.clientY < r.top) { hover = false; return; }
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    tilt.x = mouse.x; tilt.y = mouse.y; hover = true;
  }, { passive: true });
  canvas.addEventListener("pointerleave", function () { hover = false; });

  var layout = { x: 0, y: 0, s: 1 }, wide = false;
  function target() {
    var w = canvas.clientWidth;
    wide = w > 960;
    var phone = w < 640;
    if (shape === 0) return { x: 0, y: wide ? 0.1 : (phone ? 1.4 : 1.2), s: wide ? 1.05 : Math.max(0.45, w / 900) };
    if (wide) {
      var halfW = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
      var frac = Math.min(0.56, Math.max(0.46, 0.46 + (1400 - w) / 1400 * 0.3));
      return { x: halfW * frac, y: 0, s: Math.min(0.8, 0.78 * Math.max(0.6, w / 1500)) };
    }
    return { x: 0, y: phone ? 2.75 : 1.2, s: phone ? 0.46 : Math.min(0.7, w / 1100) };
  }
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    uniforms.uPixel.value = renderer.getPixelRatio() * Math.min(1.2, h / 800);
  }
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  resize();
  var t0 = target(); layout.x = t0.x; layout.y = t0.y; layout.s = t0.s;

  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible) { schedule(); loop(); } else clearTimeout(timer);
  }).observe(canvas);

  var start = performance.now();
  function clock() { return (performance.now() - start) / 1000; }
  var raf = 0, local = new THREE.Vector3();
  function loop() {
    cancelAnimationFrame(raf);
    if (!visible) return;
    raf = requestAnimationFrame(loop);
    var t = clock(), dt = Math.min(0.1, t - (loop.last || t)); loop.last = t;
    uniforms.uTime.value = t;
    if (!reduced) uniforms.uProg.value = Math.min(1, (t - morphStart) / MORPH);

    var tg = target(), k = 1 - Math.exp(-dt * 2.6);
    layout.x += (tg.x - layout.x) * k; layout.y += (tg.y - layout.y) * k; layout.s += (tg.s - layout.s) * k;
    group.position.set(layout.x, layout.y, 0); group.scale.setScalar(layout.s);

    var autoY = reduced || shape === 0 ? 0 : t * 0.1;
    var ty = shape === 0 ? tilt.x * 0.18 : autoY + tilt.x * 0.45;
    group.rotation.y += (ty - group.rotation.y) * 0.05;
    group.rotation.x += ((-tilt.y * (shape === 0 ? 0.12 : 0.22) + (shape === 0 ? 0 : 0.12)) - group.rotation.x) * 0.05;
    group.updateMatrixWorld();

    var on = hover && !reduced ? 1 : 0;
    uniforms.uMouseOn.value += (on - uniforms.uMouseOn.value) * 0.1;
    if (hover) {
      ray.setFromCamera(mouse, camera);
      if (ray.ray.intersectPlane(plane, hit)) { local.copy(hit); group.worldToLocal(local); uniforms.uMouse.value.copy(local); }
    }
    renderer.render(scene, camera);
  }

  H.setStep = function (k) { if (!started) H.start(); go(k, true); };
  H.setTheme = setTheme;
  H.start = function () {
    if (started) return; started = true;
    if (reduced) { go(1, false); return; }
    // les points arrivent depuis un nuage dispersé pour former le nom
    uniforms.uFrom.value = 1; uniforms.uTo.value = 0; morphStart = clock();
    schedule();
  };
  H.ok = true;
  document.documentElement.classList.add("webgl");
  uniforms.uFrom.value = 1; uniforms.uTo.value = 0; uniforms.uProg.value = 0; morphStart = 1e9;
  loop();
})();

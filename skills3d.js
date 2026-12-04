/* Constellation 3D des compétences : chaque compétence est reliée aux projets
   et expériences où elle a été utilisée. Glisser pour tourner, survoler pour
   voir les liens, cliquer une compétence pour filtrer les projets. */
(function () {
  var box = document.getElementById("constellation");
  if (!box || !window.THREE || !window.SITE) return;
  var S = window.SITE;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
  if (!renderer.getContext()) return;
  box.classList.add("ready");

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  box.appendChild(renderer.domElement);
  var labels = document.createElement("div"); labels.className = "cst-labels"; box.appendChild(labels);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = 10.5;
  var world = new THREE.Group(); scene.add(world);

  /* ---------- graphe ---------- */
  function lang() { return document.documentElement.lang === "en" ? "en" : "fr"; }
  function tr(o) { return typeof o === "string" ? o : (o[lang()] || o.fr); }
  var hubs = [];
  S.projects.forEach(function (p) { hubs.push({ type: "project", id: p.id, label: p.title, skills: p.skills }); });
  S.timeline.forEach(function (t, i) {
    if (!t.tags.length) return;
    hubs.push({ type: "xp", id: "xp" + i, label: t.org.split("·")[0].trim(), skills: t.tags });
  });
  var groupOf = {};
  S.skills.forEach(function (g, gi) { g.items.forEach(function (s) { groupOf[s] = gi; }); });
  var skillNames = Object.keys(groupOf);
  hubs.forEach(function (h) { h.skills.forEach(function (s) { if (groupOf[s] === undefined) { groupOf[s] = 2; skillNames.push(s); } }); });

  var nodes = [], edges = [];
  // hubs répartis sur une sphère (spirale de Fibonacci)
  hubs.forEach(function (h, i) {
    var y = 1 - (i + 0.5) / hubs.length * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
    h.pos = new THREE.Vector3(Math.cos(th) * r * 3.8, y * 2.6, Math.sin(th) * r * 3.8);
    h.kind = "hub"; h.idx = nodes.length; nodes.push(h);
  });
  skillNames.forEach(function (s, i) {
    var linked = hubs.filter(function (h) { return h.skills.indexOf(s) > -1; });
    var c = new THREE.Vector3();
    if (linked.length) { linked.forEach(function (h) { c.add(h.pos); }); c.multiplyScalar(1 / linked.length); }
    var dir = c.lengthSq() > 0.01 ? c.clone().normalize() : new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    var jitter = new THREE.Vector3(Math.sin(i * 12.9898) , Math.cos(i * 78.233), Math.sin(i * 39.425)).multiplyScalar(1.5);
    var p = dir.multiplyScalar(linked.length ? 2.1 + 0.9 * Math.random() : 4.4).add(jitter);
    if (p.length() > 4.8) p.setLength(4.8);
    if (p.length() < 1.4) p.setLength(1.4);
    var n = { kind: "skill", label: s, group: groupOf[s], pos: p, idx: nodes.length, links: linked.length };
    nodes.push(n);
    linked.forEach(function (h) { edges.push([n.idx, h.idx]); });
  });

  var groupColors = ["#ffc629", "#5b8cff", "#34d399", "#f472b6"];

  // points (halo par sommet)
  var pg = new THREE.BufferGeometry(), pp = new Float32Array(nodes.length * 3), pc = new Float32Array(nodes.length * 3), ps = new Float32Array(nodes.length);
  nodes.forEach(function (n, i) {
    pp[i * 3] = n.pos.x; pp[i * 3 + 1] = n.pos.y; pp[i * 3 + 2] = n.pos.z;
    var col = new THREE.Color(n.kind === "hub" ? "#ffffff" : groupColors[n.group % 4]);
    pc[i * 3] = col.r; pc[i * 3 + 1] = col.g; pc[i * 3 + 2] = col.b;
    ps[i] = n.kind === "hub" ? 26 : 9 + Math.min(n.links, 3) * 3;
  });
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(pc, 3));
  pg.setAttribute("size", new THREE.BufferAttribute(ps, 1));
  var pmat = new THREE.ShaderMaterial({
    uniforms: { uPixel: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float size; attribute vec3 color; varying vec3 vC; uniform float uPixel; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*uPixel*(10./-mv.z); gl_Position=projectionMatrix*mv; }",
    fragmentShader: "varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; float a=smoothstep(.5,.0,d); a=a*a*0.9+exp(-d*d*40.)*0.6; gl_FragColor=vec4(vC,a); }"
  });
  world.add(new THREE.Points(pg, pmat));

  function lineGeo(list) {
    var a = new Float32Array(list.length * 6);
    list.forEach(function (e, i) { var A = nodes[e[0]].pos, B = nodes[e[1]].pos; a.set([A.x, A.y, A.z, B.x, B.y, B.z], i * 6); });
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3)); return g;
  }
  var baseMat = new THREE.LineBasicMaterial({ color: 0x8aa0d6, transparent: true, opacity: 0.16 });
  world.add(new THREE.LineSegments(lineGeo(edges), baseMat));
  var hiMat = new THREE.LineBasicMaterial({ color: 0xffc629, transparent: true, opacity: 0.9 });
  var hiLines = new THREE.LineSegments(new THREE.BufferGeometry(), hiMat); world.add(hiLines);

  // couleurs reprises de la palette CSS (thème clair ou sombre)
  function applyTheme() {
    var cs = getComputedStyle(document.documentElement), v = function (k) { return cs.getPropertyValue(k).trim(); };
    var light = document.documentElement.dataset.theme !== "dark";
    var gc = [v("--g0"), v("--g1"), v("--g2"), v("--g3")], hub = new THREE.Color(v("--text") || "#16181d");
    nodes.forEach(function (n, i) {
      var col = n.kind === "hub" ? hub : new THREE.Color(gc[n.group % 4] || "#e2572b");
      pc[i * 3] = col.r; pc[i * 3 + 1] = col.g; pc[i * 3 + 2] = col.b;
    });
    pg.attributes.color.needsUpdate = true;
    pmat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending; pmat.needsUpdate = true;
    baseMat.color.set(v("--muted") || "#5d6068"); baseMat.opacity = light ? 0.22 : 0.18;
    hiMat.color.set(v("--accent") || "#e2572b");
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // étiquettes HTML
  nodes.forEach(function (n) {
    var el = document.createElement(n.kind === "skill" && n.links ? "button" : "span");
    el.className = "cst-label " + (n.kind === "hub" ? "hub hub-" + n.type : "skill g" + (n.group % 4));
    if (el.tagName === "BUTTON") el.type = "button";
    el.textContent = n.label;
    el.addEventListener("pointerenter", function () { highlight(n.idx); });
    el.addEventListener("pointerleave", function () { highlight(-1); });
    el.addEventListener("focus", function () { highlight(n.idx); });
    el.addEventListener("blur", function () { highlight(-1); });
    el.addEventListener("click", function () {
      if (n.kind === "skill" && n.links) document.dispatchEvent(new CustomEvent("skill-select", { detail: n.label }));
      if (n.kind === "hub" && n.type === "project") document.dispatchEvent(new CustomEvent("open-case", { detail: n.id }));
    });
    if (n.kind === "hub" && n.type === "project") el.setAttribute("role", "button"), el.tabIndex = 0;
    n.el = el; labels.appendChild(el);
  });

  var active = -1;
  function highlight(i) {
    active = i;
    box.classList.toggle("focus", i > -1);
    var linked = {};
    if (i > -1) {
      linked[i] = true;
      var list = edges.filter(function (e) { return e[0] === i || e[1] === i; });
      list.forEach(function (e) { linked[e[0]] = true; linked[e[1]] = true; });
      hiLines.geometry.dispose(); hiLines.geometry = lineGeo(list);
    } else { hiLines.geometry.dispose(); hiLines.geometry = new THREE.BufferGeometry(); }
    nodes.forEach(function (n, k) { n.el.classList.toggle("on", !!linked[k]); });
  }

  /* ---------- rotation à la souris / au doigt ---------- */
  var rot = { x: 0.25, y: 0 }, vel = { x: 0, y: 0.0025 }, drag = null;
  box.addEventListener("pointerdown", function (e) {
    if (e.target.closest(".cst-label")) return;
    drag = { x: e.clientX, y: e.clientY }; box.setPointerCapture(e.pointerId); box.classList.add("dragging");
  });
  box.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    vel.y = dx * 0.005; vel.x = dy * 0.004;
  });
  function endDrag() { drag = null; box.classList.remove("dragging"); }
  box.addEventListener("pointerup", endDrag); box.addEventListener("pointercancel", endDrag);

  function resize() {
    var w = box.clientWidth, h = box.clientHeight;
    renderer.setSize(w, h); camera.aspect = w / h;
    camera.position.z = w < 640 ? 15.5 : (w / h < 1.6 ? 11.5 : 9.6);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(box);
  resize();

  var visible = false, raf = 0, v = new THREE.Vector3();
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) loop(); }, { rootMargin: "100px" }).observe(box);
  function loop() {
    cancelAnimationFrame(raf);
    if (!visible) return;
    raf = requestAnimationFrame(loop);
    if (!drag) { vel.y += ((reduced || active > -1 ? 0 : 0.0025) - vel.y) * 0.04; vel.x *= 0.94; }
    rot.y += vel.y; rot.x = Math.max(-0.9, Math.min(0.9, rot.x + vel.x));
    world.rotation.set(rot.x, rot.y, 0);
    world.updateMatrixWorld();
    renderer.render(scene, camera);
    var w = box.clientWidth, h = box.clientHeight;
    nodes.forEach(function (n) {
      v.copy(n.pos).applyMatrix4(world.matrixWorld);
      var depth = (v.z + 4.5) / 9; // 0 = fond, 1 = devant
      v.project(camera);
      var x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      var st = n.el.style;
      st.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-50%) scale(" + (0.78 + depth * 0.32).toFixed(3) + ")";
      st.opacity = active > -1 ? "" : (0.32 + depth * 0.68).toFixed(2);
      st.zIndex = (depth * 100) | 0;
    });
  }
})();

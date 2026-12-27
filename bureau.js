/* Portfolio « bureau 3D » : une pièce où chaque objet ouvre une section.
   Écran → Projets · Tableau blanc → Parcours · Étagère → Compétences ·
   Diplôme → À propos · Téléphone → Contact. Réutilise data.js (window.SITE). */
(function () {
  var S = window.SITE, root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lang = "fr"; try { lang = localStorage.getItem("kl-lang") || "fr"; } catch (e) {}
  function tr(o) { return o == null ? "" : (typeof o === "string" ? o : (o[lang] || o.fr || "")); }
  function t(k) { return tr(S.ui[k]); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var canvas = $("#office");
  if (!window.THREE || !canvas) return fallback();
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true }); } catch (e) { return fallback(); }
  if (!renderer.getContext()) return fallback();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  var scene = new THREE.Scene();
  scene.background = new THREE.Color("#0b0d10");
  scene.fog = new THREE.Fog("#0b0d10", 11, 20);
  var camera = new THREE.PerspectiveCamera(45, 1, 0.05, 50);

  /* ---------- matériaux ---------- */
  function mat(c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, metalness: 0.05 }, o || {})); }
  var M = {
    floor: mat("#3a3029", { roughness: 0.9 }), wall: mat("#252c35"), wall2: mat("#20262e"),
    wood: mat("#4a3a2e", { roughness: 0.7 }), woodDark: mat("#33281f"), metal: mat("#2a3038", { metalness: 0.6, roughness: 0.4 }),
    black: mat("#0e1114", { roughness: 0.5 }), white: mat("#e9eeec", { roughness: 0.6 }), accent: mat("#10b981", { roughness: 0.5 }),
    teal: mat("#5eead4"), amber: mat("#fbbf24"), sky: mat("#7dd3fc"), slate: mat("#64748b"), plant: mat("#2f7d62"), pot: mat("#d6d3d1")
  };
  function box(w, h, d, m, x, y, z, parent) {
    var o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true; (parent || scene).add(o); return o;
  }
  function cyl(rt, rb, h, m, x, y, z, parent, seg) {
    var o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 20), m); o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true; (parent || scene).add(o); return o;
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  function wrap(g, text, x, y, maxW, lh) {
    var words = String(text).split(" "), line = "";
    for (var i = 0; i < words.length; i++) {
      var test = line + words[i] + " ";
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); line = words[i] + " "; y += lh; }
      else line = test;
    }
    g.fillText(line, x, y); return y + lh;
  }

  /* ---------- la pièce ---------- */
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), M.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  box(9, 4, 0.1, M.wall, 0, 2, -3.05);                 // mur du fond
  box(0.1, 4, 9, M.wall2, -4.05, 2, 0.4);              // mur de gauche
  box(9, 0.12, 0.04, M.woodDark, 0, 0.06, -2.99);      // plinthes
  box(0.04, 0.12, 9, M.woodDark, -3.99, 0.06, 0.4);
  // tapis
  var rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), mat("#1f3b33", { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.005, -0.9); rug.receiveShadow = true; scene.add(rug);
  // fenêtre (lumière froide)
  var win = new THREE.Group(); scene.add(win); win.position.set(3.4, 2.1, -2.99);
  box(1.3, 1.5, 0.06, M.woodDark, 0, 0, 0, win);
  var glass = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.35), new THREE.MeshBasicMaterial({ color: "#20344a" })); glass.position.z = 0.035; win.add(glass);
  box(0.04, 1.35, 0.04, M.woodDark, 0, 0, 0.05, win); box(1.15, 0.04, 0.04, M.woodDark, 0, 0, 0.05, win);

  /* ---------- objets interactifs ---------- */
  var hotspots = [];
  function hotspot(group, id, label, view) { group.userData.section = id; hotspots.push({ group: group, id: id, label: label, view: view }); scene.add(group); return group; }

  // bureau
  var desk = new THREE.Group(); scene.add(desk); desk.position.set(0, 0, -1.75);
  box(2.6, 0.07, 1.1, M.wood, 0, 0.76, 0, desk);
  [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]].forEach(function (p) { box(0.06, 0.74, 0.06, M.metal, p[0], 0.37, p[1], desk); });
  box(0.5, 0.55, 0.9, M.woodDark, 0.95, 0.47, 0, desk); // caisson
  // chaise
  var chair = new THREE.Group(); scene.add(chair); chair.position.set(0.1, 0, -0.75); chair.rotation.y = 0.25;
  box(0.55, 0.08, 0.5, M.black, 0, 0.5, 0, chair); box(0.55, 0.6, 0.07, M.black, 0, 0.85, 0.24, chair);
  cyl(0.03, 0.03, 0.42, M.metal, 0, 0.27, 0, chair); cyl(0.28, 0.28, 0.03, M.metal, 0, 0.05, 0, chair, 5);
  box(0.5, 0.05, 0.05, M.accent, 0, 1.13, 0.24, chair);
  // clavier, souris, tasse, plante, lampe
  box(0.62, 0.025, 0.2, M.black, 0, 0.81, -1.45);
  box(0.07, 0.025, 0.11, M.black, 0.45, 0.81, -1.42);
  var mug = cyl(0.05, 0.045, 0.11, M.accent, 0.72, 0.85, -1.5); cyl(0.045, 0.045, 0.005, mat("#3b2a1f"), 0.72, 0.905, -1.5).castShadow = false;
  cyl(0.11, 0.08, 0.16, M.pot, -1.1, 0.88, -2.0);
  for (var i = 0; i < 7; i++) { var lf = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.35, 5), M.plant); lf.position.set(-1.1 + Math.sin(i) * 0.05, 1.1, -2.0 + Math.cos(i * 2) * 0.05); lf.rotation.set(Math.sin(i) * 0.4, i, Math.cos(i) * 0.4); lf.castShadow = true; scene.add(lf); }
  var lamp = new THREE.Group(); scene.add(lamp); lamp.position.set(1.05, 0.8, -2.0);
  cyl(0.1, 0.12, 0.03, M.metal, 0, 0, 0, lamp); var arm = box(0.025, 0.55, 0.025, M.metal, 0, 0.28, 0, lamp); arm.rotation.z = 0.25;
  var shade = cyl(0.04, 0.13, 0.14, M.accent, -0.1, 0.55, 0.05, lamp); shade.rotation.z = 0.5;
  var lampLight = new THREE.PointLight("#ffd9a8", 1.1, 4, 2); lampLight.position.set(0.85, 1.25, -1.9); lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); scene.add(lampLight);

  // 1) écran → Projets
  var screenTex = canvasTex(1024, 600, function (g, w, h) {
    var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#0f1a17"); gr.addColorStop(1, "#0b0d10"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#10b981"; g.fillRect(0, 0, w, 46); g.fillStyle = "#04140d"; g.font = "700 26px Geist, Inter, Arial"; g.fillText("projets.exe", 24, 32);
    g.fillStyle = "#e7ecef"; g.font = "600 50px Geist, Inter, Arial"; g.fillText(lang === "fr" ? "Mes projets" : "My projects", 48, 130);
    S.projects.slice(0, 4).forEach(function (p, i) {
      var y = 190 + i * 96; g.fillStyle = "#15191f"; g.fillRect(48, y, w - 96, 78);
      g.fillStyle = "#10b981"; g.fillRect(48, y, 8, 78);
      g.fillStyle = "#e7ecef"; g.font = "600 30px Geist, Inter, Arial"; g.fillText(p.title, 76, y + 34);
      g.fillStyle = "#98a2ab"; g.font = "22px Geist, Inter, Arial"; g.fillText(p.skills.slice(0, 4).join(" · "), 76, y + 64);
    });
  });
  var monitor = new THREE.Group(); monitor.position.set(0, 0.79, -2.05);
  box(0.25, 0.02, 0.18, M.metal, 0, 0.01, 0, monitor); box(0.05, 0.32, 0.04, M.metal, 0, 0.17, -0.02, monitor);
  box(1.22, 0.72, 0.05, M.black, 0, 0.66, 0, monitor);
  var scr = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.64), new THREE.MeshBasicMaterial({ map: screenTex })); scr.position.set(0, 0.66, 0.027); monitor.add(scr);
  var scrGlow = new THREE.PointLight("#10b981", 0.35, 2.2, 2); scrGlow.position.set(0, 1.45, -1.8); scene.add(scrGlow);
  hotspot(monitor, "projects", "nav.projects", { pos: [0, 1.48, -0.95], look: [0, 1.45, -2.05] });

  // 2) tableau blanc → Parcours
  var boardTex = canvasTex(1200, 720, function (g, w, h) {
    g.fillStyle = "#f4f6f5"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#0f766e"; g.lineWidth = 6; g.beginPath(); g.moveTo(70, 380); g.lineTo(w - 70, 380); g.stroke();
    g.fillStyle = "#0b0d10"; g.font = "600 58px Geist, Inter, Arial"; g.fillText(lang === "fr" ? "Mon parcours" : "My journey", 70, 110);
    var items = S.timeline.slice().reverse(), n = items.length;
    items.forEach(function (it, i) {
      var x = 110 + i * ((w - 220) / Math.max(1, n - 1)), up = i % 2 === 0;
      g.fillStyle = it.current ? "#10b981" : "#0f766e"; g.beginPath(); g.arc(x, 380, it.current ? 20 : 14, 0, 7); g.fill();
      g.fillStyle = "#334155"; g.font = "600 24px Geist, Inter, Arial"; g.textAlign = "center";
      g.fillText(tr(it.when), x, up ? 330 : 440);
      g.fillStyle = "#0b0d10"; g.font = "700 26px Geist, Inter, Arial";
      var title = tr(it.title); if (title.length > 26) title = title.slice(0, 24) + "…";
      g.fillText(title, x, up ? 290 : 480);
      g.fillStyle = "#475569"; g.font = "22px Geist, Inter, Arial"; var org = it.org.split("·")[0].trim(); g.fillText(org, x, up ? 255 : 515);
      g.textAlign = "left";
    });
    g.strokeStyle = "#10b981"; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 135); g.quadraticCurveTo(300, 150, 520, 132); g.stroke();
  });
  var board = new THREE.Group(); board.position.set(-2.35, 2.2, -2.97);
  box(2.3, 1.42, 0.05, M.metal, 0, 0, 0, board);
  var bsurf = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.32), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.35 })); bsurf.position.z = 0.03; board.add(bsurf);
  box(0.9, 0.04, 0.08, M.metal, 0, -0.74, 0.05, board);
  box(0.12, 0.025, 0.025, M.accent, -0.2, -0.71, 0.06, board); box(0.12, 0.025, 0.025, mat("#0f766e"), 0.0, -0.71, 0.06, board);
  hotspot(board, "journey", "nav.journey", { pos: [-2.35, 2.15, 0.15], look: [-2.35, 2.15, -2.97] });

  // 3) étagère → Compétences
  var shelf = new THREE.Group(); shelf.position.set(-3.75, 0, -0.6); shelf.rotation.y = Math.PI / 2;
  box(1.8, 2.3, 0.05, M.woodDark, 0, 1.15, -0.2, shelf);
  [-0.88, 0.88].forEach(function (x) { box(0.05, 2.3, 0.45, M.wood, x, 1.15, 0, shelf); });
  [0.05, 0.6, 1.15, 1.7, 2.27].forEach(function (y) { box(1.8, 0.04, 0.45, M.wood, 0, y, 0, shelf); });
  var bookMats = [M.accent, M.teal, M.amber, M.sky, M.slate, mat("#0f766e"), mat("#e7ecef")];
  [0.07, 0.62, 1.17].forEach(function (y, row) {
    var x = -0.8;
    while (x < 0.75) {
      var bw = 0.05 + Math.random() * 0.05, bh = 0.32 + Math.random() * 0.15;
      var b = box(bw, bh, 0.3, bookMats[(Math.random() * bookMats.length) | 0], x + bw / 2, y + bh / 2, 0, shelf);
      if (Math.random() < 0.12) b.rotation.z = 0.25;
      x += bw + 0.01;
      if (row === 1 && x > -0.1 && x < 0.3) x = 0.32; // place pour l'enseigne
    }
  });
  var skillTex = canvasTex(512, 256, function (g, w, h) {
    g.fillStyle = "#10b981"; g.fillRect(0, 0, w, h); g.fillStyle = "#04140d"; g.font = "700 54px Geist, Inter, Arial"; g.textAlign = "center";
    g.fillText(lang === "fr" ? "Compétences" : "Skills", w / 2, 110); g.font = "30px Geist, Inter, Arial"; g.fillText("Power BI · SQL · Python · dbt", w / 2, 175);
  });
  var sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshStandardMaterial({ map: skillTex })); sign.position.set(0.1, 1.93, 0.2); shelf.add(sign);
  box(0.25, 0.25, 0.25, M.accent, 0.5, 1.84, 0, shelf); box(0.2, 0.18, 0.2, M.white, -0.55, 1.81, 0, shelf);
  hotspot(shelf, "skills", "nav.skills", { pos: [-1.6, 1.45, -0.6], look: [-3.75, 1.3, -0.6] });

  // 4) diplôme → À propos
  var dipTex = canvasTex(700, 520, function (g, w, h) {
    g.fillStyle = "#f7f5ef"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c8b98d"; g.lineWidth = 10; g.strokeRect(24, 24, w - 48, h - 48);
    g.textAlign = "center"; g.fillStyle = "#0b0d10"; g.font = "600 40px Geist, Inter, Arial"; g.fillText(S.person.first + " " + S.person.last, w / 2, 140);
    g.font = "600 28px Geist, Inter, Arial"; g.fillStyle = "#0f766e"; g.fillText(lang === "fr" ? "BUT Science des Données" : "Data Science bachelor (BUT)", w / 2, 220);
    g.font = "24px Geist, Inter, Arial"; g.fillStyle = "#475569"; g.fillText("IUT de Lille · VCOD", w / 2, 265);
    g.fillText(lang === "fr" ? "RGPD · CNIL · 4 modules validés" : "GDPR · CNIL · 4 modules", w / 2, 330);
    g.fillStyle = "#10b981"; g.beginPath(); g.arc(w / 2, 415, 42, 0, 7); g.fill(); g.fillStyle = "#04140d"; g.font = "700 30px Geist, Inter, Arial"; g.fillText("KL", w / 2, 426);
  });
  var dip = new THREE.Group(); dip.position.set(1.55, 2.05, -2.97);
  box(0.92, 0.7, 0.04, M.woodDark, 0, 0, 0, dip);
  var dsurf = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.6), new THREE.MeshStandardMaterial({ map: dipTex, roughness: 0.5 })); dsurf.position.z = 0.025; dip.add(dsurf);
  hotspot(dip, "about", "nav.about", { pos: [1.55, 2.0, -1.45], look: [1.55, 2.0, -2.97] });

  // 5) téléphone → Contact
  var phoneTex = canvasTex(256, 480, function (g, w, h) {
    g.fillStyle = "#0b0d10"; g.fillRect(0, 0, w, h); g.fillStyle = "#10b981"; g.beginPath(); g.arc(w / 2, 170, 60, 0, 7); g.fill();
    g.fillStyle = "#04140d"; g.font = "700 44px Geist, Inter, Arial"; g.textAlign = "center"; g.fillText("@", w / 2, 186);
    g.fillStyle = "#e7ecef"; g.font = "600 34px Geist, Inter, Arial"; g.fillText(lang === "fr" ? "Contact" : "Contact", w / 2, 300);
    g.fillStyle = "#98a2ab"; g.font = "22px Geist, Inter, Arial"; g.fillText(lang === "fr" ? "Écrivez-moi" : "Get in touch", w / 2, 340);
  });
  var phone = new THREE.Group(); phone.position.set(-0.98, 0.86, -1.55); phone.rotation.set(-0.35, 0.35, 0);
  box(0.16, 0.3, 0.015, M.black, 0, 0, 0, phone);
  var pscr = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.27), new THREE.MeshBasicMaterial({ map: phoneTex })); pscr.position.z = 0.009; phone.add(pscr);
  box(0.2, 0.05, 0.14, M.metal, 0, -0.08, -0.06, phone); // support
  hotspot(phone, "contact", "nav.contact", { pos: [-0.75, 1.15, -0.95], look: [-0.98, 0.9, -1.55] });

  /* ---------- lumières ---------- */
  scene.add(new THREE.HemisphereLight("#d6ecff", "#2a2018", 0.95));
  scene.add(new THREE.AmbientLight("#ffffff", 0.18));
  var sun = new THREE.DirectionalLight("#dbe8ff", 0.85); sun.position.set(4, 5, 2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -5; sun.shadow.camera.right = 5; sun.shadow.camera.top = 5; sun.shadow.camera.bottom = -5; scene.add(sun);
  var fill = new THREE.PointLight("#10b981", 0.25, 6, 2); fill.position.set(-2.5, 2.6, 0.5); scene.add(fill);

  /* ---------- étiquettes HTML ---------- */
  var labelBox = $("#labels");
  hotspots.forEach(function (h) {
    var b = document.createElement("button"); b.type = "button"; b.className = "hs"; b.dataset.section = h.id;
    b.innerHTML = '<span class="hs-dot"></span><span class="hs-txt">' + esc(t(h.label)) + "</span>";
    b.addEventListener("click", function () { open(h.id); });
    b.addEventListener("pointerenter", function () { hover(h); }); b.addEventListener("pointerleave", function () { hover(null); });
    h.el = b; labelBox.appendChild(b);
    var bb = new THREE.Box3().setFromObject(h.group); h.anchor = bb.getCenter(new THREE.Vector3()); h.anchor.y = bb.max.y + 0.08;
  });

  /* ---------- caméra ---------- */
  var HOME = { pos: [2.9, 2.35, 2.55], look: [-0.6, 1.15, -1.7] };
  var cam = { pos: new THREE.Vector3().fromArray(HOME.pos), look: new THREE.Vector3().fromArray(HOME.look) };
  var goal = { pos: cam.pos.clone(), look: cam.look.clone() }, current = null, mouse = new THREE.Vector2(), par = new THREE.Vector2();
  function homeView() {
    var a = canvas.clientWidth / canvas.clientHeight;
    if (a < 0.8) return { pos: [3.4, 2.7, 4.4], look: [-0.9, 1.2, -1.6] };
    return HOME;
  }
  function setGoal(v, now) { goal.pos.fromArray(v.pos); goal.look.fromArray(v.look); if (now || reduced) { cam.pos.copy(goal.pos); cam.look.copy(goal.look); } }

  /* ---------- interaction ---------- */
  var ray = new THREE.Raycaster(), hovered = null;
  function pick(e) {
    var r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    var hits = ray.intersectObjects(hotspots.map(function (h) { return h.group; }), true);
    for (var i = 0; i < hits.length; i++) { var o = hits[i].object; while (o && !o.userData.section) o = o.parent; if (o) return hotspots.filter(function (h) { return h.id === o.userData.section; })[0]; }
    return null;
  }
  function hover(h) {
    if (hovered === h) return; hovered = h;
    canvas.style.cursor = h ? "pointer" : "";
    hotspots.forEach(function (x) { x.el.classList.toggle("on", x === h); });
  }
  canvas.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect(); par.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    if (!current) hover(pick(e));
  });
  canvas.addEventListener("click", function (e) { var h = pick(e); if (h) open(h.id); });

  /* ---------- panneaux ---------- */
  var panel = $("#panel"), body = $("#panelBody");
  function open(id) {
    var h = hotspots.filter(function (x) { return x.id === id; })[0]; if (!h) return;
    current = id; hover(null); root.classList.add("focus");
    var view = h.view;
    if (canvas.clientWidth > 700) { // le panneau occupe la droite : on décale la caméra pour garder l'objet à gauche
      var p = new THREE.Vector3().fromArray(h.view.pos), l = new THREE.Vector3().fromArray(h.view.look);
      var dir = l.clone().sub(p), right = dir.clone().cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(dir.length() * 0.32);
      view = { pos: p.add(right).toArray(), look: l.add(right).toArray() };
    }
    setGoal(view);
    body.innerHTML = RENDER[id](); body.scrollTop = 0;
    panel.hidden = false; requestAnimationFrame(function () { panel.classList.add("open"); });
    document.querySelectorAll(".dock button").forEach(function (b) { b.classList.toggle("is-active", b.dataset.section === id); });
    try { history.replaceState(null, "", "#" + id); } catch (e) {}
  }
  function close() {
    if (!current) return; current = null; setGoal(homeView()); root.classList.remove("focus");
    panel.classList.remove("open"); setTimeout(function () { if (!current) panel.hidden = true; }, 350);
    document.querySelectorAll(".dock button").forEach(function (b) { b.classList.remove("is-active"); });
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
  }
  $("#panelClose").addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  document.querySelectorAll(".dock button").forEach(function (b) { b.addEventListener("click", function () { current === b.dataset.section ? close() : open(b.dataset.section); }); });

  /* ---------- rendu ---------- */
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 60 : 45; camera.updateProjectionMatrix();
    if (!current) setGoal(homeView(), true);
  }
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  resize();
  setGoal(homeView(), true);

  var last = performance.now(), v = new THREE.Vector3();
  (function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    var k = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
    cam.pos.lerp(goal.pos, k); cam.look.lerp(goal.look, k);
    var sway = current || reduced ? 0 : 1;
    camera.position.set(cam.pos.x + par.x * 0.25 * sway, cam.pos.y - par.y * 0.12 * sway, cam.pos.z);
    camera.lookAt(cam.look);
    lampLight.intensity = 1.05 + Math.sin(now / 900) * 0.04;
    renderer.render(scene, camera);
    var w = canvas.clientWidth, hh = canvas.clientHeight;
    hotspots.forEach(function (h) {
      v.copy(h.anchor).project(camera);
      var vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      h.el.style.transform = "translate(" + ((v.x * 0.5 + 0.5) * w).toFixed(1) + "px," + ((-v.y * 0.5 + 0.5) * hh).toFixed(1) + "px) translate(-50%,-100%)";
      h.el.style.opacity = vis && !current ? 1 : 0; h.el.style.pointerEvents = vis && !current ? "auto" : "none";
    });
  })(last);

  setTimeout(function () { root.classList.remove("loading"); var m = location.hash.slice(1); if (RENDER[m]) open(m); }, 300);

  /* ---------- contenus des panneaux ---------- */
  var TOOL = { "Python": "python", "PostgreSQL": "postgresql", "Oracle": "oracle", "DuckDB": "duckdb", "dbt": "dbt", "Pandas": "pandas", "Jupyter": "jupyter", "R": "r",
    "scikit-learn": "scikitlearn", "Streamlit": "streamlit", "Git": "git", "GitHub Actions": "githubactions", "Qlik Sense": "qlik", "QGIS": "qgis", "Observable": "observable" };
  var TOOLC = { "SQL Server": "microsoftsqlserver", "Playwright": "playwright" };
  var MONO = { "Power BI": "BI", "Power Apps": "PA", "Power Automate": "PA", "Excel (VBA)": "XL", "SAS": "SAS", "SSIS": "IS", "Matplotlib": "MP", "Folium": "FO", "BeautifulSoup": "BS" };
  function ico(n) {
    if (TOOL[n]) return '<i class="ico" style="--ico:url(assets/img/tools/' + TOOL[n] + '.svg)"></i>';
    if (TOOLC[n]) return '<img class="ico-c" src="assets/img/tools/' + TOOLC[n] + '.svg" alt="">';
    if (MONO[n]) return '<i class="ico-m">' + MONO[n] + "</i>";
    return "";
  }
  function tag(n) { return '<span class="tag">' + ico(n) + esc(n) + "</span>"; }
  var arrow = ' <span aria-hidden="true">↗</span>';
  var RENDER = {
    projects: function () {
      return '<p class="kicker">' + esc(t("projects.kicker")) + '</p><h2>' + esc(t("projects.title")) + '</h2>' + S.projects.filter(function (p) { return !p.perso; }).map(function (p) {
        return '<article class="card"><img src="' + p.img + '" alt="" loading="lazy"><div class="card-b"><p class="mini">' + esc(tr(p.kicker)) + '</p><h3>' + esc(p.title) + '</h3><p>' + esc(tr(p.text)) + '</p>' +
          '<div class="metrics">' + p.metrics.map(function (m) { return '<div><b>' + esc(m.v) + '</b><span>' + esc(tr(m.l)) + '</span></div>'; }).join("") + '</div>' +
          '<div class="tags">' + p.skills.map(tag).join("") + '</div><div class="links">' +
          '<a class="btn primary" href="index.html#case-' + p.id + '">' + esc(t("projects.case")) + ' →</a>' +
          (p.demo ? '<a class="btn" href="' + p.demo + '" target="_blank" rel="noopener">' + esc(t("projects.demo")) + arrow + '</a>' : "") +
          '<a class="btn" href="' + p.github + '" target="_blank" rel="noopener">GitHub' + arrow + '</a></div></div></article>';
      }).join("") + '<h2 class="perso-t">' + esc(tr(S.perso.title)) + '</h2><p>' + esc(tr(S.perso.text)) + '</p><div class="perso-g">' + S.projects.filter(function (p) { return p.perso; }).map(function (p) {
        return '<a href="' + p.demo + '" target="_blank" rel="noopener"><img src="' + (p.vig || p.img) + '" alt="" loading="lazy"><b>' + esc(p.title) + '</b><span>' + esc(tr(p.line)) + '</span></a>';
      }).join("") + '</div>';
    },
    journey: function () {
      return '<p class="kicker">' + esc(t("journey.kicker")) + '</p><h2>' + esc(t("journey.title")) + '</h2><ol class="tl">' + S.timeline.map(function (it) {
        return '<li class="' + (it.current ? "now" : "") + '"><p class="mini">' + esc(tr(it.when)) + (it.current ? ' · <b>' + esc(t("journey.now")) + '</b>' : "") + '</p><h3>' + esc(tr(it.title)) + '</h3><p class="org">' + esc(it.org) + '</p>' +
          (tr(it.text) ? '<p>' + esc(tr(it.text)) + '</p>' : "") + (it.tags.length ? '<div class="tags">' + it.tags.map(tag).join("") + '</div>' : "") +
          (it.id && window.XP && window.XP[it.id] ? '<a class="btn" href="index.html#case-xp-' + it.id + '">' + esc(t("journey.more")) + ' →</a>' : "") +
          (it.case ? '<a class="btn" href="index.html#case-' + it.case + '">' + esc(t("journey.more")) + ' →</a>' : "") + '</li>';
      }).join("") + '</ol>';
    },
    skills: function () {
      return '<p class="kicker">' + esc(t("skills.kicker")) + '</p><h2>' + esc(t("skills.title")) + '</h2>' + S.skills.map(function (g) {
        return '<section class="grp"><h3>' + esc(tr(g.title)) + '</h3><div class="tags">' + g.items.map(tag).join("") + '</div></section>';
      }).join("");
    },
    about: function () {
      return '<p class="kicker">' + esc(t("about.kicker")) + '</p><div class="about-h"><img src="assets/img/portrait.jpg" alt="' + esc(S.person.first + " " + S.person.last) + '"><h2>' + esc(t("about.title")) + '</h2></div>' +
        '<p>' + esc(t("about.p1")) + '</p><p>' + esc(t("about.p2")) + '</p><p>' + esc(t("about.p3")) + '</p><dl>' +
        [["about.lang", "about.langs"], ["about.soft", "about.softs"], ["about.cert", "about.certs"]].map(function (k) { return '<div><dt>' + esc(t(k[0])) + '</dt><dd>' + esc(t(k[1])) + '</dd></div>'; }).join("") + '</dl>' +
        '<blockquote>“' + esc(tr(S.reco.quote)) + '”<cite>' + esc(S.reco.name) + ' · ' + esc(tr(S.reco.role)) + '</cite></blockquote>';
    },
    contact: function () {
      return '<p class="kicker">' + esc(t("contact.kicker")) + '</p><h2>' + esc(t("contact.title")) + '</h2><p>' + esc(t("contact.lead")) + '</p><div class="contact">' +
        '<a class="btn primary" href="mailto:' + S.person.email + '">' + esc(t("contact.write")) + ' · ' + esc(S.person.email) + '</a>' +
        '<a class="btn" href="' + S.person.linkedin + '" target="_blank" rel="noopener">LinkedIn' + arrow + '</a>' +
        '<a class="btn" href="' + S.person.github + '" target="_blank" rel="noopener">GitHub' + arrow + '</a>' +
        '<a class="btn" href="' + S.person.cv + '" target="_blank" rel="noopener">' + esc(t("nav.cv")) + arrow + '</a></div>';
    }
  };

  function fallback() { root.classList.remove("loading"); root.classList.add("no-webgl"); }
})();

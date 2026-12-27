/* Accueil « galerie » : carrousel 3D courbe de projets, index, profil et fiche projet. Code original (Three.js r128). */
(function () {
  "use strict";
  var S = window.SITE, C = window.CASES || {}, X = window.XP || {}, SC = window.SCHEMAS || {};
  var root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };
  var lang = "fr";
  try { lang = localStorage.getItem("kl-lang") || "fr"; } catch (e) {}
  root.lang = lang;

  function tr(o) { return o && typeof o === "object" && !Array.isArray(o) ? (o[lang] != null ? o[lang] : o.fr) : o; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var L = {
    profile: { fr: "Profil", en: "Profile" }, close: { fr: "Fermer", en: "Close" },
    feat: { fr: "Sélection", en: "Featured" }, index: { fr: "Index", en: "Index" },
    office: { fr: "Bureau 3D", en: "3D office" },
    hint: { fr: "Faites défiler ou glissez · cliquez pour ouvrir", en: "Scroll or drag · click to open" },
    context: { fr: "Contexte", en: "Context" }, goals: { fr: "Objectifs", en: "Goals" }, how: { fr: "Démarche", en: "Approach" },
    schema: { fr: "Schéma", en: "Diagram" }, results: { fr: "Résultats", en: "Results" }, team: { fr: "Équipe", en: "Team" },
    company: { fr: "L'entreprise", en: "The company" }, missions: { fr: "Missions", en: "Work" },
    demo: { fr: "Démo", en: "Demo" }, details: { fr: "Page détaillée", en: "Detailed page" }, next: { fr: "Projet suivant", en: "Next project" },
    skills: { fr: "Compétences", en: "Skills" }, numbers: { fr: "En chiffres", en: "In numbers" }, facts: { fr: "Repères", en: "Facts" },
    reco: { fr: "Recommandation", en: "Recommendation" }, classic: { fr: "Version classique", en: "Classic version" },
    journey: { fr: "Parcours", en: "Journey" },
    open: { fr: "Ouvrir", en: "Open" }, caseStudy: { fr: "Étude de cas", en: "Case study" }, online: { fr: "projets en ligne", en: "live projects" }
  };

  /* ---------- contenus ---------- */
  var TL = {};
  S.timeline.forEach(function (it) { if (it.id) TL[it.id] = it; });
  var ALL = S.projects.map(function (p) { return { id: p.id, kind: "case", p: p, cover: "assets/img/covers/" + p.id + ".jpg" }; });
  ["vdl", "aio"].forEach(function (id) {
    if (X[id] && TL[id]) ALL.push({ id: "xp-" + id, raw: id, kind: "xp", x: X[id], tl: TL[id], cover: "assets/img/covers/" + id + ".jpg" });
  });
  /* L'espace « Projets perso » : un seul écran dans le carrousel, tous les projets à l'intérieur. */
  var PERSO = ALL.filter(function (it) { return it.p && it.p.perso; });
  var HUB = { id: "perso", kind: "hub", cover: "assets/img/covers/perso.jpg" };
  var ITEMS = ALL.filter(function (it) { return PERSO.indexOf(it) < 0; });
  if (PERSO.length) ITEMS.splice(1, 0, HUB);
  function title(it) { return it.kind === "hub" ? tr(S.perso.title) : it.kind === "case" ? it.p.title : it.tl.org.split("·")[0].trim(); }
  function kicker(it) { return it.kind === "hub" ? PERSO.length + " " + tr(L.online) : it.kind === "case" ? tr(it.p.kicker) : tr(it.tl.title) + " · " + tr(it.tl.when); }
  function find(id) { return id === HUB.id && PERSO.length ? HUB : ALL.filter(function (it) { return it.id === id; })[0]; }
  /* place dans le carrousel : un projet perso est rangé derrière l'écran « Projets perso » */
  function byId(id) { var it = find(id); return it ? ITEMS.indexOf(PERSO.indexOf(it) < 0 ? it : HUB) : -1; }

  /* ---------- schéma (colonnes de boîtes reliées) ---------- */
  function schemaSvg(cols) {
    var W = 980, bw = 156, bh = 56, gap = 22, n = cols.length, colW = W / n;
    var maxRows = Math.max.apply(null, cols.map(function (c) { return c.length; }));
    var H = maxRows * bh + (maxRows - 1) * gap + 40;
    var pos = cols.map(function (c, i) {
      var tot = c.length * bh + (c.length - 1) * gap, y0 = (H - tot) / 2;
      return c.map(function (nd, j) { return { x: colW * (i + 0.5), y: y0 + j * (bh + gap) + bh / 2, nd: nd }; });
    });
    var edges = "", nodes = "";
    for (var i = 0; i < n - 1; i++) pos[i].forEach(function (a) {
      pos[i + 1].forEach(function (b) {
        var x1 = a.x + bw / 2, x2 = b.x - bw / 2, mx = (x1 + x2) / 2;
        edges += '<path class="sch-edge" d="M' + x1 + ',' + a.y + ' C' + mx + ',' + a.y + ' ' + mx + ',' + b.y + ' ' + x2 + ',' + b.y + '"/>';
      });
    });
    pos.forEach(function (c) {
      c.forEach(function (p) {
        var t = tr(p.nd.t), s = p.nd.s ? tr(p.nd.s) : "";
        nodes += '<g class="sch-node" transform="translate(' + (p.x - bw / 2) + ',' + (p.y - bh / 2) + ')"><rect width="' + bw + '" height="' + bh + '" rx="6"/>' +
          '<text x="' + bw / 2 + '" y="' + (s ? 24 : 33) + '" class="t" style="font-size:' + Math.min(15, (bw - 16) / (t.length * 0.56)).toFixed(1) + 'px">' + esc(t) + '</text>' +
          (s ? '<text x="' + bw / 2 + '" y="42" class="s" style="font-size:' + Math.min(11.5, (bw - 14) / (s.length * 0.62)).toFixed(1) + 'px">' + esc(s) + '</text>' : "") + '</g>';
      });
    });
    return '<div class="schema"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(tr(L.schema)) + '">' +
      '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="sch-arrow"/></marker></defs>' +
      edges + nodes + '</svg></div>';
  }

  /* ---------- fiche projet ---------- */
  function blk(label, html) { return html ? '<section class="blk"><h3>' + esc(tr(label)) + '</h3><div>' + html + '</div></section>' : ""; }
  function fig(src, cap, credit, cls) {
    var c = credit ? '<a href="' + esc(credit.page || "#") + '" target="_blank" rel="noopener">' + (lang === "fr" ? "Photo : " : "Photo: ") + esc(credit.auteur || "") + ' · ' + esc(credit.licence || "") + ' · Wikimedia Commons</a>' : "";
    return '<figure class="' + (cls || "") + '"><img src="' + esc(src) + '" alt="' + esc(cap || "") + '" loading="lazy">' +
      (cap || c ? '<figcaption><span>' + esc(cap || "") + '</span>' + c + '</figcaption>' : "") + '</figure>';
  }
  function list(arr, tag) { return arr && arr.length ? '<' + tag + '>' + arr.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join("") + '</' + tag + '>' : ""; }
  function gallery(g) { return (g || []).map(function (x) { return fig(x[0], tr(x[1]), null, "frame"); }).join(""); }

  function out(href, label, cls) { return '<a class="' + (cls || "") + '" href="' + esc(href) + '" target="_blank" rel="noopener">' + label + '</a>'; }
  function hubHtml() {
    function links(p) { return '<p class="hub-lnk">' + out(p.demo, esc(tr(L.open)) + " ↗") + '<button type="button" data-open="' + p.id + '">' + esc(tr(L.caseStudy)) + '</button></p>'; }
    function words(p) { return '<div class="hub-w"><h3>' + out(p.demo, esc(p.title)) + '</h3><p>' + esc(tr(p.line)) + '</p>' + links(p) + '</div>'; }
    var big = PERSO.filter(function (it) { return it.p.parts; }), small = PERSO.filter(function (it) { return !it.p.parts; });
    return '<div class="hub"><header><h2 id="sheetTitle">' + esc(tr(S.perso.title)) + '</h2><p class="lead">' + esc(tr(S.perso.text)) + '</p></header>' +
      big.map(function (it) {
        return '<section class="hub-big"><div class="hub-parts">' + it.p.parts.map(function (x) {
          return out(x.href, '<img src="' + esc(x.img) + '" alt="" loading="lazy"><b>' + esc(tr(x.t)) + '</b>');
        }).join("") + '</div>' + words(it.p) + '</section>';
      }).join("") +
      '<div class="hub-grid">' + small.map(function (it) {
        return '<article>' + out(it.p.demo, '<img src="' + esc(it.p.vig || it.p.img) + '" alt="" loading="lazy">', "hub-img") + words(it.p) + '</article>';
      }).join("") + '</div></div>';
  }

  function sheetHtml(it) {
    if (it.kind === "hub") return hubHtml();
    var inHub = PERSO.indexOf(it) > -1, row = inHub ? PERSO : ITEMS;
    var left = "", right = "", nextIt = row[(row.indexOf(it) + 1) % row.length];
    if (it.kind === "case") {
      var p = it.p, c = C[p.id] || {}, meta = tr(c.meta) || [], main = p.demo || p.details || p.github;
      left = '<h2 id="sheetTitle">' + esc(p.title) + '</h2><p class="lead">' + esc(tr(p.text)) + '</p>' +
        '<div class="pills">' + (main ? '<a class="go" href="' + esc(main) + '" target="_blank" rel="noopener" aria-label="' + esc(tr(L.demo)) + '">↗</a>' : "") +
        meta.slice(1).map(function (m) { return '<span class="pill">' + esc(m) + '</span>'; }).join("") + '</div>' +
        '<div class="nums">' + (p.metrics || []).map(function (m) { return '<div><b>' + esc(m.v) + '</b><span>' + esc(tr(m.l)) + '</span></div>'; }).join("") + '</div>' +
        '<p class="tools">' + (p.skills || []).map(esc).join(" · ") + '</p>' +
        '<div class="out">' + (p.demo ? '<a href="' + esc(p.demo) + '" target="_blank" rel="noopener">' + esc(tr(L.demo)) + ' ↗</a>' : "") +
        (p.details ? '<a href="' + esc(p.details) + '" target="_blank" rel="noopener">' + esc(tr(L.details)) + ' ↗</a>' : "") +
        (p.github ? '<a href="' + esc(p.github) + '" target="_blank" rel="noopener">GitHub ↗</a>' : "") + '</div>';
      right = fig(it.cover, "", null) +
        blk(L.context, c.context ? '<p>' + esc(tr(c.context)) + '</p>' : "") +
        blk(L.goals, list(tr(c.goals), "ol")) +
        (SC[p.id] ? schemaSvg(SC[p.id]) : "") +
        blk(L.how, c.approach ? '<p>' + esc(tr(c.approach)) + '</p>' : "") +
        blk(L.results, c.results ? '<p class="big">' + esc(tr(c.results)) + '</p>' : "") +
        gallery(c.gallery) +
        (c.photo ? fig(c.photo.src, tr(c.photo.cap), c.photo.credit) : "") +
        blk(L.team, c.team ? '<p>' + esc(tr(c.team)) + '</p>' : "");
    } else {
      var x = it.x, tl = it.tl, ph = x.photos || [];
      left = '<h2 id="sheetTitle">' + esc(title(it)) + '</h2><p class="sub">' + esc(tr(tl.title)) + '</p>' +
        '<p class="lead">' + esc(tr(tl.text)) + '</p>' +
        '<div class="pills"><span class="pill">' + esc(tr(tl.when)) + '</span><span class="pill">' + esc(tl.org.split("·").slice(1).join("·").trim() || (lang === "fr" ? "Stage" : "Internship")) + '</span></div>' +
        '<p class="tools">' + (tl.tags || []).map(esc).join(" · ") + '</p>';
      right = (ph[0] ? fig(ph[0].src, tr(ph[0].cap), ph[0].credit) : "") +
        blk(L.company, x.company ? '<p>' + esc(tr(x.company)) + '</p>' : "") +
        blk(L.missions, list(tr(x.missions), "ol")) +
        (SC[it.raw] ? schemaSvg(SC[it.raw]) : "") +
        blk(L.results, x.results ? '<p class="big">' + esc(tr(x.results)) + '</p>' : "") +
        ph.slice(1).map(function (p2) { return fig(p2.src, tr(p2.cap), p2.credit); }).join("") +
        gallery(x.gallery);
    }
    right += '<button class="next" type="button" data-open="' + nextIt.id + '"><span>' + esc(tr(L.next)) + '</span><b>' + esc(title(nextIt)) + ' →</b></button>';
    if (inHub) left = '<button class="back" type="button" data-open="perso">← ' + esc(tr(S.perso.title)) + '</button>' + left;
    return '<div class="sheet-l">' + left + '</div><div class="sheet-r">' + right + '</div>';
  }

  var openId = null, lastFocus = null;
  var hubScroll = 0;
  function openSheet(id, silent) {
    var i = byId(id); if (i < 0 || id === openId) return;
    var from = openId; if (from === HUB.id) hubScroll = $("#sheet").scrollTop;
    if (!from) { lastFocus = document.activeElement; hubScroll = 0; }
    openId = id;
    $("#sheetIn").innerHTML = sheetHtml(find(id)); $("#sheet").classList.toggle("is-hub", id === HUB.id);
    $("#sheetWrap").hidden = false; $("#sheet").scrollTop = id === HUB.id ? hubScroll : 0;
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add("sheet-open"); }); });
    $("#sheet").focus({ preventScroll: true });
    goTo(i);
    /* « Retour » du téléphone : la fiche revient à l'espace perso, puis l'espace perso à la galerie. */
    if (!silent) try {
      var depth = (history.state && history.state.depth) || 0, deeper = !from || (from === HUB.id && id !== HUB.id);
      if (id === HUB.id && from && depth > 1) return history.back();
      history[deeper ? "pushState" : "replaceState"]({ depth: deeper ? depth + 1 : depth }, "", "#case-" + id);
    } catch (e) {}
  }
  function hideSheet() {
    if (!openId) return;
    openId = null; root.classList.remove("sheet-open");
    setTimeout(function () { if (!openId) $("#sheetWrap").hidden = true; }, 900);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!openId) return;
    var depth = (history.state && history.state.depth) || 0; hideSheet();
    try { if (depth) history.go(-depth); else history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  }
  $("#sheetX").addEventListener("click", closeSheet);
  $("#sheetWrap").addEventListener("click", function (e) {
    if (e.target === this) return closeSheet();
    var b = e.target.closest("[data-open]"); if (b) openSheet(b.dataset.open);
  });

  /* ---------- index et profil ---------- */
  function renderIndex() {
    $("#indexList").innerHTML = ITEMS.map(function (it) { return '<button type="button" data-open="' + it.id + '">' + esc(title(it)) + '</button>'; }).join("<i>·</i>");
    $("#indexTl").innerHTML = S.timeline.map(function (it) {
      return '<li class="' + (it.current ? "now" : "") + '"><span>' + esc(tr(it.when)) + '</span><span>' + esc(tr(it.title)) + ' <em>· ' + esc(it.org) + '</em></span></li>';
    }).join("");
  }
  function renderProfile() {
    var P = S.person, u = function (k) { return esc(tr(S.ui[k])); };
    $("#profileIn").innerHTML =
      '<img class="me" src="assets/img/portrait.jpg" alt="Kris Lokoun" width="216" height="216">' +
      '<p class="lead">' + u("hero.lead") + '</p><p>' + u("about.p1") + '</p><p>' + u("about.p2") + '</p><p>' + u("about.p3") + '</p>' +
      '<p class="mono">' + u("hero.badge") + '</p>' +
      '<div class="links"><a href="' + esc(P.linkedin) + '" target="_blank" rel="noopener">LinkedIn</a><a href="' + esc(P.github) + '" target="_blank" rel="noopener">GitHub</a>' +
      '<a href="mailto:' + esc(P.email) + '">E-mail</a><a href="' + esc(P.cv) + '" target="_blank" rel="noopener">CV</a><a href="bureau.html">' + esc(tr(L.office)) + '</a><a href="classique.html">' + esc(tr(L.classic)) + '</a></div>' +
      '<h3>' + esc(tr(L.numbers)) + '</h3><div class="nums">' + S.stats.map(function (s) { return '<div><b>' + esc(Number(s.value).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB") + s.suffix) + '</b><span>' + esc(tr(s.label)) + '</span></div>'; }).join("") + '</div>' +
      '<h3>' + esc(tr(L.skills)) + '</h3><div class="sk">' + S.skills.map(function (g) { return '<div><b>' + esc(tr(g.title)) + '</b><span>' + g.items.map(esc).join(" · ") + '</span></div>'; }).join("") + '</div>' +
      '<h3>' + esc(tr(L.facts)) + '</h3><p class="mono">' + u("about.langs") + '<br>' + u("about.softs") + '<br>' + u("about.certs") + '<br>' + u("about.loc") + '</p>' +
      (S.reco ? '<h3>' + esc(tr(L.reco)) + '</h3><blockquote>« ' + esc(tr(S.reco.quote)) + ' »<cite>' + esc(S.reco.name) + ' · ' + esc(tr(S.reco.role)) + '</cite></blockquote>' : "");
  }
  function setProfile(on) {
    $("#profile").hidden = !on; root.classList.toggle("profile-open", on);
    $("#profileBtn").textContent = tr(on ? L.close : L.profile);
    if (on) $("#profile").scrollTop = 0;
  }
  var view = "feat", hasGL = true;
  function setView(v) {
    view = v; root.classList.toggle("view-index", v === "index");
    $("#index").hidden = v !== "index";
    $("#viewFeat").classList.toggle("on", v === "feat"); $("#viewIndex").classList.toggle("on", v === "index");
    $("#peek").classList.remove("on");
  }
  $("#profileBtn").addEventListener("click", function () { setProfile($("#profile").hidden); });
  $("#viewFeat").addEventListener("click", function () { setProfile(false); if (hasGL) setView("feat"); });
  $("#viewIndex").addEventListener("click", function () { setProfile(false); setView("index"); });
  $("#index").addEventListener("click", function (e) { var b = e.target.closest("[data-open]"); if (b) openSheet(b.dataset.open); });
  var peek = $("#peek"), peekImg = peek.querySelector("img");
  $("#index").addEventListener("pointerover", function (e) {
    var b = e.target.closest("[data-open]");
    if (b) { peekImg.src = ITEMS[byId(b.dataset.open)].cover; peek.classList.add("on"); } else peek.classList.remove("on");
  });
  $("#index").addEventListener("pointermove", function (e) { peek.style.transform = "translate(" + (e.clientX + 26) + "px," + (e.clientY + 26) + "px)"; });

  function renderTexts() {
    $("#role").textContent = tr(S.ui["hero.role"]);
    $("#langBtn").textContent = lang === "fr" ? "EN" : "FR";
    $("#profileBtn").textContent = tr($("#profile").hidden ? L.profile : L.close);
    $("#viewFeat").textContent = tr(L.feat); $("#viewIndex").textContent = tr(L.index);
    $("#officeLnk").textContent = tr(L.office); $("#hint").textContent = tr(L.hint);
    renderIndex(); renderProfile(); setCaption(front, true);
    if (openId) $("#sheetIn").innerHTML = sheetHtml(find(openId));
  }
  $("#langBtn").addEventListener("click", function () {
    lang = lang === "fr" ? "en" : "fr"; root.lang = lang;
    try { localStorage.setItem("kl-lang", lang); } catch (e) {}
    renderTexts();
  });

  /* ---------- légende du projet au centre ---------- */
  var front = 0, cap = $("#cap"), capGo = $("#capGo"), capTimer = 0;
  function setCaption(i, now) {
    var it = ITEMS[i], put = function () {
      $("#capKicker").textContent = kicker(it); $("#capTitle").textContent = title(it);
      $("#count").textContent = ("0" + (i + 1)).slice(-2) + " / " + ("0" + ITEMS.length).slice(-2);
      cap.classList.remove("swap");
    };
    clearTimeout(capTimer);
    if (now) return put();
    cap.classList.add("swap"); capTimer = setTimeout(put, 220);
  }
  cap.addEventListener("click", function () { openSheet(ITEMS[front].id); });
  capGo.addEventListener("click", function () { openSheet(ITEMS[front].id); });

  /* ---------- carrousel 3D ---------- */
  var REPEAT = ITEMS.length >= 10 ? 1 : 2, N = ITEMS.length * REPEAT, STEP = Math.PI * 2 / N;
  var PW = 2.55, PH = PW * 10 / 16, FOV = 35;
  /* rayon adapté au nombre de panneaux : ils ne se chevauchent jamais, quel que soit le nombre de projets */
  var R = Math.max(5.2, PW / (STEP - 0.075));
  var angle = -1.1, target = 0, dragging = false, moved = 0, snapT = 0, intro = 0, mx = 0, my = 0;
  function goTo(i) {
    var cur = Math.round(target / STEP), k = ((cur % ITEMS.length) + ITEMS.length) % ITEMS.length, d = i - k;
    if (d > ITEMS.length / 2) d -= ITEMS.length; if (d < -ITEMS.length / 2) d += ITEMS.length;
    target = (cur + d) * STEP;
  }
  function snapSoon(ms) { clearTimeout(snapT); snapT = setTimeout(function () { target = Math.round(target / STEP) * STEP; }, ms || 170); }
  function busy() { return openId || !$("#profile").hidden || view === "index"; }

  var canvas = $("#gl"), renderer, scene, camera, ring, panels = [], ray, dist = 5.2;
  try {
    if (!window.THREE) throw new Error("three");
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch (e) { hasGL = false; }

  if (hasGL) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 1);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    ring = new THREE.Group(); scene.add(ring);
    ray = new THREE.Raycaster();

    var geo = new THREE.PlaneGeometry(PW, PH, 40, 1), pos = geo.attributes.position;
    for (var v = 0; v < pos.count; v++) { var a = pos.getX(v) / R; pos.setXYZ(v, R * Math.sin(a), pos.getY(v), R * Math.cos(a)); }
    pos.needsUpdate = true; geo.computeBoundingSphere();

    var blank = new THREE.DataTexture(new Uint8Array([18, 18, 18, 255]), 1, 1, THREE.RGBAFormat); blank.needsUpdate = true;
    var VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
    var FRAG = "precision highp float; uniform sampler2D map; uniform float dim; uniform float op; uniform vec2 size; uniform float rad; uniform float zoom; varying vec2 vUv;" +
      "void main(){ vec2 p = (vUv - 0.5) * size; vec2 q = abs(p) - size * 0.5 + rad; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;" +
      "float a = 1.0 - smoothstep(-0.006, 0.006, d); if (a < 0.01) discard; vec2 uv = (vUv - 0.5) / zoom + 0.5; vec3 c = texture2D(map, uv).rgb;" +
      "float sh = smoothstep(0.55, 0.0, vUv.y) * 0.38; c *= (1.0 - sh); gl_FragColor = vec4(c * dim, a * op); }";

    var loaded = 0, loader = new THREE.TextureLoader(), texes = [];
    var done = function () { loaded++; real = loaded / ITEMS.length; };
    ITEMS.forEach(function (it, i) {
      texes[i] = loader.load(it.cover, function (t) { t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; done(); }, undefined, done);
    });
    for (var s = 0; s < N; s++) {
      var mat = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true,
        uniforms: { map: { value: texes[s % ITEMS.length] || blank }, dim: { value: 1 }, op: { value: 0 }, size: { value: new THREE.Vector2(PW, PH) }, rad: { value: 0.085 }, zoom: { value: 1 } }
      });
      var m = new THREE.Mesh(geo, mat); m.rotation.y = s * STEP; m.userData.slot = s; ring.add(m); panels.push(m);
    }
    var grid = new THREE.GridHelper(90, 90, 0x3a3a3a, 0x262626);
    grid.position.y = -PH / 2 - 0.42; grid.material.transparent = true; grid.material.opacity = 0.9; scene.add(grid);
    scene.fog = new THREE.Fog(0x000000, 6, 22);

    var resize = function () {
      var w = window.innerWidth, h = window.innerHeight, asp = w / h;
      renderer.setSize(w, h, false); camera.aspect = asp;
      var share = asp > 1.25 ? 0.42 : asp > 0.8 ? 0.62 : 0.9;
      dist = PW / (share * 2 * Math.tan(FOV * Math.PI / 360) * asp);
      camera.updateProjectionMatrix();
      scene.fog.near = dist * 0.95; scene.fog.far = dist + R * 2.4;
    };
    window.addEventListener("resize", resize); resize();

    /* interactions */
    window.addEventListener("wheel", function (e) {
      if (busy()) return;
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) d *= 32;
      target += Math.max(-140, Math.min(140, d)) * 0.0021; snapSoon(190); touch();
    }, { passive: true });
    var px = 0, downX = 0, downY = 0;
    canvas.addEventListener("pointerdown", function (e) { dragging = true; moved = 0; px = downX = e.clientX; downY = e.clientY; canvas.classList.add("drag"); try { canvas.setPointerCapture(e.pointerId); } catch (err) {} clearTimeout(snapT); });
    canvas.addEventListener("pointermove", function (e) {
      mx = e.clientX / window.innerWidth * 2 - 1; my = e.clientY / window.innerHeight * 2 - 1;
      if (!dragging) return;
      var dx = e.clientX - px; px = e.clientX; moved = Math.max(moved, Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY));
      target -= dx / window.innerWidth * (window.innerWidth < 700 ? 1.5 : 1.05);
      if (moved > 6) touch();
    });
    var up = function (e) {
      if (!dragging) return; dragging = false; canvas.classList.remove("drag");
      if (moved <= 6) pick(e.clientX, e.clientY); else snapSoon(60);
    };
    canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", function () { dragging = false; canvas.classList.remove("drag"); snapSoon(60); });
    var pick = function (x, y) {
      ray.setFromCamera(new THREE.Vector2(x / window.innerWidth * 2 - 1, -(y / window.innerHeight * 2 - 1)), camera);
      var hit = ray.intersectObjects(panels)[0]; if (!hit) return;
      var slot = hit.object.userData.slot, cur = Math.round(target / STEP), d = slot - (((cur % N) + N) % N);
      if (d > N / 2) d -= N; if (d < -N / 2) d += N;
      if (d === 0) openSheet(ITEMS[slot % ITEMS.length].id); else { target = (cur + d) * STEP; touch(); }
    };
  }
  var touched = false;
  function touch() { if (!touched) { touched = true; $("#hint").classList.add("off"); } }
  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if (openId) closeSheet(); else if (!$("#profile").hidden) setProfile(false); return; }
    if (busy() || !hasGL) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { target = (Math.round(target / STEP) + 1) * STEP; touch(); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { target = (Math.round(target / STEP) - 1) * STEP; touch(); }
    else if (e.key === "Enter" && document.activeElement === document.body) openSheet(ITEMS[front].id);
  });

  /* ---------- boucle de rendu ---------- */
  var last = performance.now(), tmp = hasGL ? new THREE.Vector3() : null, Y = hasGL ? new THREE.Vector3(0, 1, 0) : null, isMoving = false;
  function place(el, lx, ly, rot) {
    var a = lx / R; tmp.set(R * Math.sin(a), ly, R * Math.cos(a)).applyAxisAngle(Y, rot).project(camera);
    el.style.transform = "translate(" + ((tmp.x + 1) / 2 * window.innerWidth).toFixed(1) + "px," + ((1 - tmp.y) / 2 * window.innerHeight).toFixed(1) + "px)" + (el === cap ? " translateY(-100%)" : "");
  }
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (document.hidden) return;
    if (isReady) intro = Math.min(1, intro + dt * 0.9);
    var prev = angle; angle += (target - angle) * (1 - Math.exp(-dt * (dragging ? 14 : 5.2)));
    var speed = Math.abs(angle - prev) / Math.max(dt, 0.001), ie = 1 - Math.pow(1 - intro, 3);
    ring.rotation.y = -angle;
    ring.position.y = (1 - ie) * -0.5;
    camera.position.set(mx * 0.22, 0.42 - my * 0.1, R + dist + Math.min(1.2, speed * 0.35));
    camera.lookAt(mx * 0.05, -0.02, R);
    var f = ((Math.round(angle / STEP) % N) + N) % N;
    for (var i = 0; i < N; i++) {
      var d = i * STEP - angle; d = Math.atan2(Math.sin(d), Math.cos(d)); var ad = Math.abs(d), u = panels[i].material.uniforms;
      var k = Math.min(1, Math.max(0, (ad - 0.12) / 1.1));
      u.dim.value = 1 - 0.62 * k * k * (3 - 2 * k);
      u.op.value = ie; u.zoom.value = 1.06 - 0.06 * Math.max(0, 1 - ad / STEP);
      panels[i].visible = ad < 1.75;
    }
    var fi = f % ITEMS.length;
    if (fi !== front) { front = fi; setCaption(front); }
    var mv = dragging && moved > 6 || Math.abs(target - angle) > 0.035;
    if (mv !== isMoving) { isMoving = mv; root.classList.toggle("moving", mv); }
    var rot = f * STEP - angle;
    place(cap, -PW / 2 + 0.13, -PH / 2 + 0.14, rot);
    place(capGo, PW / 2 - 0.1, -PH / 2 + 0.1, rot);
    renderer.render(scene, camera);
  }

  /* ---------- intro de chargement : présentation en quatre temps, barre et pourcentage ---------- */
  var isReady = false, real = 0, introP = 0, introStep = -1, introT0 = performance.now(), introSwap = 0;
  var seen = false; try { seen = sessionStorage.getItem("kl-intro") === "1"; } catch (e) {}
  var deep = /^#(case-|perso|profil|profile|index)/.test(location.hash);
  var INTRO_MS = deep ? 500 : seen ? 1500 : 5600;
  var LINES = [
    { h: { fr: "Kris LOKOUN", en: "Kris LOKOUN" }, s: { fr: "Bonjour, bienvenue dans mon portfolio", en: "Hello, welcome to my portfolio" } },
    { h: { fr: "Data Analyst & Business Intelligence", en: "Data Analyst & Business Intelligence" }, s: { fr: "Power BI · SQL · Python · ETL · automatisation", en: "Power BI · SQL · Python · ETL · automation" } },
    { h: { fr: "Alternant chez La Poste Groupe", en: "Apprentice at La Poste Groupe" }, s: { fr: "BUT Science des Données · IUT de Lille · 3ᵉ année", en: "Data Science bachelor · IUT de Lille · year 3" } },
    { h: { fr: "Des données du terrain aux décisions.", en: "From field data to decisions." }, s: { fr: "5 h → 3 min d'extraction · 1 M+ enregistrements · 29 tests dbt", en: "5 h → 3 min extraction · 1M+ records · 29 dbt tests" } }
  ];
  function introLine(i) {
    var h = $("#introLine"), sub = $("#introSub"), L1 = LINES[i];
    var put = function () {
      h.innerHTML = tr(L1.h).split(" ").map(function (w, k) { return '<span><b style="transition-delay:' + (k * 55) + 'ms">' + esc(w) + '</b></span>'; }).join(" ");
      sub.textContent = tr(L1.s);
      requestAnimationFrame(function () { requestAnimationFrame(function () { h.classList.remove("out"); h.classList.add("in"); sub.classList.add("in"); }); });
    };
    clearTimeout(introSwap);
    [].forEach.call($("#introSteps").children, function (d, k) { d.classList.toggle("on", k <= i); });
    if (introStep < 0 || INTRO_MS < 2000) { h.classList.remove("in"); put(); }
    else { h.classList.add("out"); h.classList.remove("in"); sub.classList.remove("in"); introSwap = setTimeout(put, 330); }
    introStep = i;
  }
  function ready() {
    if (isReady) return; isReady = true;
    try { sessionStorage.setItem("kl-intro", "1"); } catch (e) {}
    root.classList.remove("loading");
    setTimeout(function () { $("#intro").hidden = true; }, 1400);
  }
  function introTick() {
    if (isReady) return;
    var el = performance.now() - introT0, timed = Math.min(1, el / INTRO_MS), cap2 = el > 9000 || !hasGL ? 1 : real;
    var goal = Math.min(timed, cap2); introP += (goal - introP) * 0.14; if (goal - introP < 0.002) introP = goal;
    var pct = Math.round(introP * 100);
    $("#introBar").style.transform = "scaleX(" + introP.toFixed(4) + ")";
    $("#introPct").style.left = (introP * 100).toFixed(2) + "%"; $("#introPct").textContent = pct + "%";
    var st = INTRO_MS < 2000 ? 0 : Math.min(LINES.length - 1, Math.floor(introP * LINES.length));
    if (st !== introStep) introLine(st);
    if (introP >= 1) return setTimeout(ready, INTRO_MS < 2000 ? 150 : 700);
    requestAnimationFrame(introTick);
  }
  $("#introSkip").addEventListener("click", ready);
  $("#introSkip").textContent = lang === "fr" ? "Passer l'intro" : "Skip intro";
  $("#introLoc").textContent = tr(S.ui["about.loc"]);
  requestAnimationFrame(introTick);

  /* ---------- démarrage ---------- */
  renderTexts();
  if (hasGL) { requestAnimationFrame(frame); }
  else { root.classList.add("no-gl"); $("#viewFeat").hidden = true; document.querySelector(".corner.bl i").hidden = true; setView("index"); }
  function fromHash() {
    var m = /^#case-(.+)$/.exec(location.hash) || (location.hash === "#perso" && ["", "perso"]);
    if (m && byId(m[1]) >= 0) return openSheet(m[1], true);
    hideSheet();
    if (!location.hash) return;
    if (location.hash === "#profil" || location.hash === "#profile") setProfile(true);
    else if (location.hash === "#index") setView("index");
  }
  window.addEventListener("popstate", fromHash); fromHash();
})();

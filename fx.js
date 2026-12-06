/* Effets « cinéma » : images de projets déformées au survol (WebGL), zoom vers
   l'étude de cas, titres révélés mot à mot, défilement fluide, volets de
   transition, bandes cinéma de l'intro et son d'ambiance optionnel. */
(function () {
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* =============== 1. Titres révélés mot à mot =============== */
  function splitHeadings() {
    $$("main h2[data-i18n]").forEach(function (h) {
      var txt = h.textContent;
      if (h.dataset.split === txt) return;
      h.dataset.split = txt;
      h.classList.add("split");
      h.innerHTML = txt.split(" ").map(function (w, i) {
        return '<span class="w"><span style="--i:' + i + '">' + w.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }) + "</span></span>";
      }).join(" ");
    });
  }
  splitHeadings();
  document.addEventListener("click", function (e) { if (e.target.closest("#langBtn")) setTimeout(splitHeadings, 0); });

  /* =============== 2. Défilement fluide =============== */
  var lenis = null;
  if (window.Lenis && fine && !reduced) {
    lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
    new MutationObserver(function () {
      if (root.classList.contains("no-scroll") || root.classList.contains("loading")) lenis.stop(); else lenis.start();
    }).observe(root, { attributes: true, attributeFilter: ["class"] });
    if (root.classList.contains("loading")) lenis.stop();
    root.classList.add("lenis");
  }
  var panel = $(".case-panel"); if (panel) panel.setAttribute("data-lenis-prevent", "");

  /* =============== 3. Volets de transition sur les liens d'ancre =============== */
  var wipe = document.createElement("div"); wipe.className = "wipe"; wipe.setAttribute("aria-hidden", "true");
  wipe.innerHTML = '<span class="wipe-label"></span>';
  document.body.appendChild(wipe);
  var wiping = false;
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a || reduced || wiping || e.metaKey || e.ctrlKey) return;
    var id = a.getAttribute("href"); if (id.length < 2) return;
    var target = document.querySelector(id); if (!target) return;
    e.preventDefault(); wiping = true;
    $(".wipe-label", wipe).textContent = (a.textContent || "").trim() || "";
    wipe.className = "wipe in";
    sound.whoosh();
    setTimeout(function () {
      var y = target.getBoundingClientRect().top + window.scrollY - (id === "#hero" ? 0 : 0);
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
      try { history.replaceState(null, "", id); } catch (err) {}
      wipe.className = "wipe in out";
      setTimeout(function () { wipe.className = "wipe"; wiping = false; }, 650);
    }, 560);
  }, true);

  /* =============== 4. Zoom de l'image vers l'étude de cas =============== */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-case]"); if (!b) return;
    e.stopPropagation();
    var card = b.closest(".project"), img = card && $(".screen.s1 img", card);
    if (!img || reduced) { document.dispatchEvent(new CustomEvent("open-case", { detail: b.dataset.case })); return; }
    var r = img.getBoundingClientRect();
    var clone = img.cloneNode(); clone.className = "zoom-clone";
    clone.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px";
    document.body.appendChild(clone);
    sound.whoosh();
    document.dispatchEvent(new CustomEvent("open-case", { detail: b.dataset.case }));
    requestAnimationFrame(function () {
      var hero = $(".case-hero img"); if (!hero) { clone.remove(); return; }
      var t = hero.getBoundingClientRect();
      clone.style.left = t.left + "px"; clone.style.top = (t.top - 20) + "px";
      clone.style.width = t.width + "px"; clone.style.height = Math.min(t.height, 460) + "px";
      clone.style.borderRadius = "16px";
      setTimeout(function () { clone.style.opacity = "0"; }, 520);
      setTimeout(function () { clone.remove(); }, 900);
    });
  }, true);

  /* =============== 5. Images de projets déformées (WebGL) =============== */
  (function distort() {
    if (!window.THREE || !fine || reduced) return;
    var canvas = document.createElement("canvas"); canvas.className = "fx-distort";
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false }); } catch (e) { return; }
    if (!renderer.getContext()) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    var scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var U = {
      uTex: { value: null }, uTime: { value: 0 }, uHover: { value: 0 }, uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uRes: { value: new THREE.Vector2(1, 1) }, uImg: { value: new THREE.Vector2(1, 1) }
    };
    var mat = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: [
        "uniform sampler2D uTex; uniform float uTime, uHover; uniform vec2 uMouse, uRes, uImg; varying vec2 vUv;",
        "void main(){",
        "  float sc = max(uRes.x / uImg.x, uRes.y / uImg.y); vec2 size = uImg * sc;",
        "  vec2 off = vec2((uRes.x - size.x) * 0.5, uRes.y - size.y);",
        "  vec2 p = vUv * uRes; vec2 iuv = (p - off) / size;",
        "  vec2 m = uMouse; float d = distance(vUv * vec2(uRes.x / uRes.y, 1.), m * vec2(uRes.x / uRes.y, 1.));",
        "  float ring = sin(d * 26. - uTime * 4.5) * 0.012 * smoothstep(0.55, 0.0, d);",
        "  vec2 dir = normalize(vUv - m + 1e-4);",
        "  vec2 wave = vec2(sin(iuv.y * 14. + uTime * 2.2), cos(iuv.x * 11. + uTime * 1.7)) * 0.0045;",
        "  vec2 q = iuv + (dir * ring + wave) * uHover;",
        "  float shift = 0.006 * uHover * smoothstep(0.6, 0.0, d);",
        "  vec4 c = texture2D(uTex, q);",
        "  c.r = texture2D(uTex, q + vec2(shift, 0.)).r; c.b = texture2D(uTex, q - vec2(shift, 0.)).b;",
        "  gl_FragColor = c;",
        "}"
      ].join("\n")
    });
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    var loader = new THREE.TextureLoader(), cache = {}, host = null, target = 0, raf = 0, t0 = performance.now(), mouse = { x: 0.5, y: 0.5 };

    function tex(src, cb) {
      if (cache[src]) return cb(cache[src]);
      loader.load(src, function (t) { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; cache[src] = t; cb(t); });
    }
    function size() {
      if (!host) return;
      var w = host.clientWidth, h = host.clientHeight - 20;
      renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
      U.uRes.value.set(w, h);
    }
    function loop() {
      raf = requestAnimationFrame(loop);
      U.uTime.value = (performance.now() - t0) / 1000;
      U.uHover.value += (target - U.uHover.value) * 0.08;
      U.uMouse.value.x += (mouse.x - U.uMouse.value.x) * 0.15; U.uMouse.value.y += (mouse.y - U.uMouse.value.y) * 0.15;
      renderer.render(scene, cam);
      if (target === 0 && U.uHover.value < 0.01) { cancelAnimationFrame(raf); raf = 0; if (canvas.parentNode) canvas.parentNode.removeChild(canvas); host = null; }
    }
    function enter(stage) {
      var s1 = $(".screen.s1", stage), img = s1 && $("img", s1); if (!img) return;
      tex(img.currentSrc || img.src, function (t) {
        if (host !== s1) { host = s1; s1.appendChild(canvas); }
        U.uTex.value = t; U.uImg.value.set(t.image.width, t.image.height);
        size(); target = 1; if (!raf) loop();
      });
    }
    document.addEventListener("pointerover", function (e) {
      var st = e.target.closest && e.target.closest(".project .stage");
      if (st && (!host || !st.contains(host))) enter(st);
    });
    document.addEventListener("pointermove", function (e) {
      if (!host) return;
      var r = host.getBoundingClientRect();
      var inside = e.clientX >= r.left - 40 && e.clientX <= r.right + 40 && e.clientY >= r.top - 40 && e.clientY <= r.bottom + 40;
      if (!inside && !(e.target.closest && e.target.closest(".project .stage"))) { target = 0; return; }
      mouse.x = (e.clientX - r.left) / r.width; mouse.y = 1 - (e.clientY - r.top - 20) / (r.height - 20);
      target = 1;
    }, { passive: true });
    window.addEventListener("resize", size);
  })();

  /* =============== 6. Bandes cinéma de l'intro =============== */
  var bars = document.createElement("div"); bars.className = "cine"; bars.setAttribute("aria-hidden", "true");
  bars.innerHTML = '<div class="cine-top"><span>Kris Lokoun</span><span>Portfolio — ' + new Date().getFullYear() + '</span></div>' +
    '<div class="cine-bot"><span>Data · Business Intelligence · Automatisation</span><span class="cine-count">00</span></div>';
  document.body.appendChild(bars);
  if (!reduced && root.classList.contains("intro")) {
    var n = 0, cnt = $(".cine-count", bars);
    var iv = setInterval(function () { n = Math.min(100, n + 3 + (Math.random() * 4 | 0)); cnt.textContent = (n < 10 ? "0" : "") + n; if (n >= 100) clearInterval(iv); }, 60);
    new MutationObserver(function () { if (!root.classList.contains("intro")) bars.classList.add("off"); })
      .observe(root, { attributes: true, attributeFilter: ["class"] });
  } else bars.classList.add("off");

  /* =============== 7. Son d'ambiance (coupé par défaut) =============== */
  var sound = (function () {
    var ctx = null, master = null, on = false, pad = [];
    function init() {
      if (ctx) return;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520; lp.Q.value = 0.6; lp.connect(master);
      var lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.06; lfoG.gain.value = 220; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
      [[110, "sine", 0.5], [164.81, "triangle", 0.18], [220.4, "sine", 0.22], [329.6, "sine", 0.06]].forEach(function (d) {
        var o = ctx.createOscillator(), g = ctx.createGain(); o.type = d[1]; o.frequency.value = d[0]; g.gain.value = d[2];
        o.connect(g); g.connect(lp); o.start(); pad.push(o);
      });
    }
    function set(v) {
      on = v; store("kl-sound", v ? "1" : "0");
      var b = $("#soundBtn"); if (b) { b.setAttribute("aria-pressed", v); b.classList.toggle("on", v); }
      if (v) { init(); if (!ctx) return; ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2.5); }
      else if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6); }
    }
    function blip(freq, dur, vol) {
      if (!on || !ctx) return;
      var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = "sine"; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    }
    function whoosh() {
      if (!on || !ctx) return;
      var len = ctx.sampleRate * 0.7, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
      var src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
      src.buffer = buf; bp.type = "bandpass"; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.6);
      g.gain.value = 0.05; src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(t);
    }
    return { set: set, get: function () { return on; }, blip: blip, whoosh: whoosh };
  })();

  var sb = $("#soundBtn");
  if (sb) {
    sb.addEventListener("click", function () { sound.set(!sound.get()); });
    if (store("kl-sound") === "1") { // préférence mémorisée : reprend au premier geste
      var resume = function () { sound.set(true); window.removeEventListener("pointerdown", resume); window.removeEventListener("keydown", resume); };
      window.addEventListener("pointerdown", resume); window.addEventListener("keydown", resume);
    }
  }
  document.addEventListener("pointerover", function (e) {
    var el = e.target.closest && e.target.closest("a, button");
    if (el && el !== sound._last) { sound._last = el; sound.blip(1100, 0.05, 0.012); }
    if (!el) sound._last = null;
  });
  if (window.Hero) window.Hero.onStep(function () { sound.whoosh(); });
})();

/* Verre fluide : reflet qui suit le pointeur sur les cartes, et carte projet cliquable en entier */
(function () {
  var CARDS = ".stat, .tl-card, .project, .skill-group, .video-card, .reco, .facts div, .constellation, .case-flow";
  var last = null, raf = 0, ev = null;
  function paint() {
    raf = 0;
    var c = ev.target.closest ? ev.target.closest(CARDS) : null;
    if (last && last !== c) { last.style.removeProperty("--gx"); last.style.removeProperty("--gy"); }
    if (c) {
      var r = c.getBoundingClientRect();
      c.style.setProperty("--gx", (ev.clientX - r.left) + "px");
      c.style.setProperty("--gy", (ev.clientY - r.top) + "px");
    }
    last = c;
  }
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("pointermove", function (e) { ev = e; if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
  }
  document.addEventListener("click", function (e) {
    var card = e.target.closest(".project");
    if (!card || e.target.closest("a, button, [data-case]")) return;
    var b = card.querySelector("[data-case]");
    if (b) b.click();
  });
})();

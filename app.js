(function () {
  var S = window.SITE, root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var lang = store("kl-lang") || "fr";
  function tr(o) { return o == null ? "" : (typeof o === "string" ? o : (o[lang] || o.fr || "")); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var ICONS = {
    bars: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 20V11M12 20V4M19 20v-7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    db: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>',
    code: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/></svg>',
    spark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-6 4 3 4-7 5 5"/><circle cx="21" cy="12" r="0.5"/></svg>'
  };

  /* ---------- rendu ---------- */
  var activeFilter = "all", activeSkill = null;

  function renderStatic() {
    root.lang = lang;
    $$("[data-i18n]").forEach(function (el) { el.textContent = tr(S.ui[el.dataset.i18n]); });
    $("#langBtn").textContent = lang === "fr" ? "EN" : "FR";
    $("#recoQuote").textContent = tr(S.reco.quote);
    $("#recoName").textContent = S.reco.name;
    $("#recoRole").textContent = tr(S.reco.role);
    $("#mailBtn").href = "mailto:" + S.person.email;
    $("#lnkLinkedin").href = S.person.linkedin;
    $("#lnkGithub").href = S.person.github;
  }

  function renderStats() {
    $("#statsGrid").innerHTML = S.stats.map(function (s, i) {
      return '<div class="stat reveal" style="transition-delay:' + (i * 80) + 'ms"><div class="stat-value"><span class="num" data-to="' + s.value + '">' +
        (reduced ? fmt(s.value) : "0") + '</span><span class="unit">' + esc(s.suffix) + '</span></div><p class="stat-label">' + esc(tr(s.label)) + '</p></div>';
    }).join("");
  }
  function fmt(n) { return Math.round(n).toLocaleString(lang === "fr" ? "fr-FR" : "en-US"); }

  function renderTimeline() {
    $("#timeline").innerHTML = '<span class="rail" aria-hidden="true"></span>' + S.timeline.map(function (t) {
      return '<li class="tl-item reveal' + (t.current ? " current" : "") + '"><span class="tl-dot"></span><div class="tl-card"><div>' +
        '<div class="tl-when">' + esc(tr(t.when)) + (t.current ? '<span class="tl-now">' + esc(tr(S.ui["journey.now"])) + '</span>' : "") + '</div>' +
        '<h3>' + esc(tr(t.title)) + '</h3><p class="tl-org">' + esc(t.org) + '</p>' +
        (tr(t.text) ? '<p class="tl-text">' + esc(tr(t.text)) + '</p>' : "") +
        (t.tags.length ? '<div class="tags">' + t.tags.map(function (g) { return '<span class="tag">' + esc(g) + '</span>'; }).join("") + '</div>' : "") +
        '</div>' + (t.img ? '<img class="tl-img" src="' + t.img + '" alt="" loading="lazy">' : "") + '</div></li>';
    }).join("");
  }

  function renderFilters() {
    var html = '<button class="chip' + (activeFilter === "all" && !activeSkill ? " is-active" : "") + '" data-f="all">' + esc(tr(S.ui["projects.all"])) + '</button>';
    html += S.filters.map(function (f) {
      return '<button class="chip' + (activeFilter === f.id && !activeSkill ? " is-active" : "") + '" data-f="' + f.id + '">' + esc(tr(f.label)) + '</button>';
    }).join("");
    if (activeSkill) html += '<button class="chip skill-filter" data-f="all" title="×">' + esc(activeSkill) + '  ×</button>';
    $("#filters").innerHTML = html;
  }

  var arrow = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  function renderProjects() {
    $("#projectList").innerHTML = S.projects.map(function (p) {
      return '<article class="project reveal" data-id="' + p.id + '">' +
        '<div class="project-media"><img class="img1" src="' + p.img + '" alt="' + esc(p.title) + '" loading="lazy">' +
        (p.img2 ? '<img class="img2" src="' + p.img2 + '" alt="" loading="lazy"><button class="media-toggle" type="button">⇄ ' + (lang === "fr" ? "Autre vue" : "Other view") + '</button>' : "") + '</div>' +
        '<div class="project-body"><p class="project-kicker">' + esc(tr(p.kicker)) + '</p><h3>' + esc(p.title) + '</h3>' +
        '<p class="project-text">' + esc(tr(p.text)) + '</p>' +
        '<div class="metrics">' + p.metrics.map(function (m) { return '<div class="metric"><b>' + esc(m.v) + '</b><span>' + esc(tr(m.l)) + '</span></div>'; }).join("") + '</div>' +
        '<div class="tags">' + p.skills.map(function (s) { return '<span class="tag" data-skill="' + esc(s) + '">' + esc(s) + '</span>'; }).join("") + '</div>' +
        '<div class="project-links">' +
        '<a class="link-btn primary" href="' + p.details + '" target="_blank" rel="noopener">' + esc(tr(S.ui["projects.details"])) + ' ' + arrow + '</a>' +
        (p.demo ? '<a class="link-btn" href="' + p.demo + '" target="_blank" rel="noopener">' + esc(tr(S.ui["projects.demo"])) + ' ' + arrow + '</a>' : "") +
        '<a class="link-btn" href="' + p.github + '" target="_blank" rel="noopener">GitHub ' + arrow + '</a>' +
        '</div></div></article>';
    }).join("");
    applyFilter();
  }

  function skillUses(name) {
    var n = 0;
    S.projects.forEach(function (p) { if (p.skills.indexOf(name) > -1) n++; });
    S.timeline.forEach(function (t) { if (t.tags.indexOf(name) > -1) n++; });
    return n;
  }
  function renderSkills() {
    $("#skillGroups").innerHTML = S.skills.map(function (g, i) {
      return '<div class="skill-group reveal" style="transition-delay:' + (i * 70) + 'ms"><h3><span class="sg-icon">' + (ICONS[g.icon] || "") + '</span>' + esc(tr(g.title)) + '</h3><div class="skill-list">' +
        g.items.map(function (s) {
          var inProj = S.projects.some(function (p) { return p.skills.indexOf(s) > -1; });
          var n = skillUses(s);
          return '<button class="skill' + (inProj ? "" : " none") + '" type="button" data-skill="' + esc(s) + '"' + (inProj ? "" : " tabindex=\"-1\"") + '>' + esc(s) +
            (n ? '<span class="count">×' + n + '</span>' : "") + '</button>';
        }).join("") + '</div></div>';
    }).join("");
  }

  function applyFilter() {
    var shown = 0;
    $$(".project").forEach(function (el) {
      var p = S.projects.filter(function (x) { return x.id === el.dataset.id; })[0];
      var ok = activeSkill ? p.skills.indexOf(activeSkill) > -1 : (activeFilter === "all" || p.cat.indexOf(activeFilter) > -1);
      el.classList.toggle("is-hidden", !ok);
      $$(".tag", el).forEach(function (t) { t.classList.toggle("match", !!activeSkill && t.dataset.skill === activeSkill); });
      if (ok) shown++;
    });
    $("#projectsEmpty").hidden = shown > 0;
  }

  function renderAll() {
    renderStatic(); renderStats(); renderTimeline(); renderFilters(); renderProjects(); renderSkills();
    observeReveals(); bindCards(); counters();
  }

  /* ---------- interactions ---------- */
  $("#filters").addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    activeFilter = b.dataset.f; activeSkill = null;
    renderFilters(); applyFilter();
  });
  $("#skillGroups").addEventListener("click", function (e) {
    var b = e.target.closest(".skill"); if (!b || b.classList.contains("none")) return;
    activeSkill = b.dataset.skill; activeFilter = "all";
    renderFilters(); applyFilter();
    $("#projects").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  });
  $("#projectList").addEventListener("click", function (e) {
    var b = e.target.closest(".media-toggle"); if (b) b.parentNode.classList.toggle("swap");
  });

  $("#langBtn").addEventListener("click", function () {
    lang = lang === "fr" ? "en" : "fr"; store("kl-lang", lang); renderAll();
  });
  $("#themeBtn").addEventListener("click", function () {
    var t = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = t; store("kl-theme", t);
    if (window.Hero) window.Hero.setTheme(t);
  });
  var menuBtn = $("#menuBtn"), links = $(".nav-links");
  menuBtn.addEventListener("click", function () {
    var o = links.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", o);
  });
  links.addEventListener("click", function (e) { if (e.target.tagName === "A") { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); } });

  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }
  $("#copyBtn").addEventListener("click", function () {
    var done = function () { toast(tr(S.ui["contact.copied"]) + " : " + S.person.email); };
    if (navigator.clipboard) navigator.clipboard.writeText(S.person.email).then(done, function () { toast(S.person.email); });
    else toast(S.person.email);
  });

  // étapes du hero
  var steps = $$(".step"), stepsBox = $(".steps");
  steps.forEach(function (b) { b.addEventListener("click", function () { window.Hero.setStep(+b.dataset.step); }); });
  window.Hero.onStep(function (s) {
    steps.forEach(function (b, i) {
      b.classList.remove("is-active"); void b.offsetWidth; // relance l'animation de progression
      b.classList.toggle("is-active", i === s); b.setAttribute("aria-selected", i === s);
    });
  });
  if (!window.Hero.ok || reduced) stepsBox.classList.add("paused");
  if (!window.Hero.ok) $(".hero-hint").hidden = true;

  // scroll : nav, barre de progression, rail de la timeline, lien actif
  var nav = $(".nav"), bar = $(".progress span"), sections = $$("main section[id]");
  function onScroll() {
    var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle("scrolled", y > 30);
    bar.style.width = (h > 0 ? y / h * 100 : 0) + "%";
    var tl = $("#timeline"), rail = $(".rail", tl);
    if (rail) {
      var r = tl.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
      rail.style.height = (p * (r.height - 16)) + "px";
    }
    var cur = "";
    sections.forEach(function (s) { if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id; });
    $$(".nav-links a").forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + cur); });
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  // apparition au défilement
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }) : null;
  function observeReveals() {
    $$(".reveal:not(.in)").forEach(function (el) { if (io && !reduced) io.observe(el); else el.classList.add("in"); });
  }

  // compteurs
  function counters() {
    if (reduced || !io) return;
    var cio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; cio.unobserve(e.target);
        var el = e.target, to = +el.dataset.to, t0 = performance.now(), d = 1400;
        (function tick(now) {
          var k = Math.min(1, (now - t0) / d), ease = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt(to * ease);
          if (k < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    $$(".num").forEach(function (n) { cio.observe(n); });
  }

  // effets au survol (souris uniquement)
  function bindCards() {
    if (!finePointer || reduced) return;
    $$(".project").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty("--mx", x * 100 + "%"); card.style.setProperty("--my", y * 100 + "%");
        card.style.transform = "perspective(1200px) rotateY(" + ((x - 0.5) * 3) + "deg) rotateX(" + ((0.5 - y) * 3) + "deg)";
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });
  }
  if (finePointer && !reduced) {
    var glow = $(".cursor-glow");
    document.body.classList.add("has-pointer");
    window.addEventListener("pointermove", function (e) { glow.style.left = e.clientX + "px"; glow.style.top = e.clientY + "px"; }, { passive: true });
    var photo = $(".photo-frame");
    photo.addEventListener("pointermove", function (e) {
      var r = photo.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      photo.style.transform = "perspective(900px) rotateY(" + x * 10 + "deg) rotateX(" + -y * 10 + "deg)";
    });
    photo.addEventListener("pointerleave", function () { photo.style.transform = ""; });
    $$(".magnetic").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = "translate(" + (e.clientX - r.left - r.width / 2) * 0.18 + "px," + (e.clientY - r.top - r.height / 2) * 0.25 + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
  }

  renderAll();
  onScroll();
})();

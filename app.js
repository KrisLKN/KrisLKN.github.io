(function () {
  var S = window.SITE, C = window.CASES || {}, root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var lang = store("kl-lang") || "fr";
  function tr(o) { return o == null ? "" : (typeof o === "string" ? o : (o[lang] || o.fr || "")); }
  function t(k) { return tr(S.ui[k]); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var ICONS = {
    bars: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 20V11M12 20V4M19 20v-7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    db: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>',
    code: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/></svg>',
    spark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-6 4 3 4-7 5 5"/></svg>'
  };
  var arrow = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  var GROUP_COLORS = ["var(--g0)", "var(--g1)", "var(--g2)", "var(--g3)"];

  /* ---------- chargement ---------- */
  var loader = $("#loader"), bar = $("#loaderBar"), loaded = false, prog = 0;
  (function tick() {
    if (loaded) return;
    prog += (92 - prog) * 0.06; bar.style.width = prog + "%";
    requestAnimationFrame(tick);
  })();
  function finishLoading() {
    if (loaded) return; loaded = true;
    bar.style.width = "100%";
    setTimeout(function () {
      root.classList.remove("loading");
      loader.classList.add("done");
      setTimeout(function () { loader.remove(); }, 900);
      if (window.Hero && window.Hero.ok) window.Hero.start(); else root.classList.remove("intro");
      openFromHash();
    }, 280);
  }
  if (document.readyState === "complete") setTimeout(finishLoading, 200);
  else window.addEventListener("load", finishLoading);
  setTimeout(finishLoading, 3500);

  /* ---------- rendu ---------- */
  var activeFilter = "all", activeSkill = null;

  function renderStatic() {
    root.lang = lang;
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $("#langBtn").textContent = lang === "fr" ? "EN" : "FR";
    $("#loaderTxt") && ($("#loaderTxt").textContent = lang === "fr" ? "Chargement des données…" : "Loading data…");
    $("#recoQuote").textContent = tr(S.reco.quote);
    $("#recoName").textContent = S.reco.name;
    $("#recoRole").textContent = tr(S.reco.role);
    $("#mailBtn").href = "mailto:" + S.person.email;
    $("#lnkLinkedin").href = S.person.linkedin;
    $("#lnkGithub").href = S.person.github;
    var lg = $("#cstLegend");
    if (lg) lg.innerHTML = '<span><i class="dot hub"></i>' + esc(t("skills.legend.hub")) + '</span>' +
      S.skills.map(function (g, i) { return '<span><i class="dot" style="background:' + GROUP_COLORS[i % 4] + '"></i>' + esc(tr(g.title)) + '</span>'; }).join("");
  }

  function fmt(n) { return Math.round(n).toLocaleString(lang === "fr" ? "fr-FR" : "en-US"); }
  function renderStats() {
    $("#statsGrid").innerHTML = S.stats.map(function (s, i) {
      return '<div class="stat reveal" style="transition-delay:' + (i * 80) + 'ms"><div class="stat-value"><span class="num" data-to="' + s.value + '">' +
        (reduced ? fmt(s.value) : "0") + '</span><span class="unit">' + esc(s.suffix) + '</span></div><p class="stat-label">' + esc(tr(s.label)) + '</p></div>';
    }).join("");
  }

  /* logos des logiciels (Simple Icons CC0, Devicon MIT) ; monogramme si pas de logo libre */
  var TOOL_SVG = { "Python": "python", "PostgreSQL": "postgresql", "Oracle": "oracle", "DuckDB": "duckdb", "dbt": "dbt", "Pandas": "pandas",
    "Jupyter": "jupyter", "R": "r", "scikit-learn": "scikitlearn", "Streamlit": "streamlit", "Git": "git", "GitHub Actions": "githubactions",
    "Qlik Sense": "qlik", "QGIS": "qgis", "Observable": "observable" };
  var TOOL_COLOR = { "SQL Server": "microsoftsqlserver", "Playwright": "playwright" };
  var TOOL_MONO = { "Power BI": "BI", "Power Apps": "PA", "Power Automate": "PA", "Excel (VBA)": "XL", "SAS": "SAS", "SSIS": "IS",
    "Matplotlib": "MP", "Folium": "FO", "BeautifulSoup": "BS" };
  function toolIcon(name) {
    if (TOOL_SVG[name]) return '<i class="ico" style="--ico:url(assets/img/tools/' + TOOL_SVG[name] + '.svg)" aria-hidden="true"></i>';
    if (TOOL_COLOR[name]) return '<img class="ico-c" src="assets/img/tools/' + TOOL_COLOR[name] + '.svg" alt="" aria-hidden="true">';
    if (TOOL_MONO[name]) return '<i class="ico-m" aria-hidden="true">' + TOOL_MONO[name] + '</i>';
    return "";
  }
  function tagHtml(name, attrs) { return '<span class="tag"' + (attrs || "") + '>' + toolIcon(name) + esc(name) + '</span>'; }

  var X = window.XP || {}, SCH = window.SCHEMAS || {};
  function logoHtml(it) {
    var x = X[it.id];
    if (x && x.logo) return '<span class="tl-logo"><img src="' + x.logo + '" alt="' + esc(it.org) + '" loading="lazy"></span>';
    if (x && x.mark) return '<span class="tl-logo mark">' + esc(x.mark) + '</span>';
    if (it.logo) return '<span class="tl-logo"><img src="' + it.logo + '" alt="" loading="lazy"></span>';
    return "";
  }

  /* schéma d'architecture animé (SVG) */
  function schemaSvg(cols) {
    var W = 980, bw = 156, bh = 56, gap = 22, n = cols.length, colW = W / n;
    var maxRows = Math.max.apply(null, cols.map(function (c) { return c.length; }));
    var H = maxRows * bh + (maxRows - 1) * gap + 40;
    var pos = cols.map(function (c, i) {
      var tot = c.length * bh + (c.length - 1) * gap, y0 = (H - tot) / 2;
      return c.map(function (nd, j) { return { x: colW * (i + 0.5), y: y0 + j * (bh + gap) + bh / 2, nd: nd }; });
    });
    var edges = "", nodes = "", k = 0;
    for (var i = 0; i < n - 1; i++) pos[i].forEach(function (a) {
      pos[i + 1].forEach(function (b) {
        var x1 = a.x + bw / 2, x2 = b.x - bw / 2, mx = (x1 + x2) / 2;
        edges += '<path class="sch-edge" style="--k:' + (k++) + '" d="M' + x1 + ',' + a.y + ' C' + mx + ',' + a.y + ' ' + mx + ',' + b.y + ' ' + x2 + ',' + b.y + '"/>';
      });
    });
    pos.forEach(function (c, i) {
      c.forEach(function (p) {
        var title = tr(p.nd.t), sub = p.nd.s ? tr(p.nd.s) : "";
        nodes += '<g class="sch-node" style="--c:' + i + '" transform="translate(' + (p.x - bw / 2) + ',' + (p.y - bh / 2) + ')">' +
          '<rect width="' + bw + '" height="' + bh + '" rx="12"/>' +
          '<text x="' + bw / 2 + '" y="' + (sub ? 24 : 33) + '" class="t" style="font-size:' + Math.min(15, (bw - 16) / (title.length * 0.56)).toFixed(1) + 'px">' + esc(title) + '</text>' +
          (sub ? '<text x="' + bw / 2 + '" y="42" class="s" style="font-size:' + Math.min(11.5, (bw - 14) / (sub.length * 0.62)).toFixed(1) + 'px">' + esc(sub) + '</text>' : "") + '</g>';
      });
    });
    return '<div class="schema"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Schéma">' +
      '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="sch-arrow"/></marker></defs>' +
      edges + nodes + '</svg></div>';
  }

  function renderTimeline() {
    $("#timeline").innerHTML = '<span class="rail" aria-hidden="true"></span>' + S.timeline.map(function (it) {
      return '<li class="tl-item reveal' + (it.current ? " current" : "") + '"><span class="tl-dot"></span><div class="tl-card"><div>' +
        '<div class="tl-when">' + esc(tr(it.when)) + (it.current ? '<span class="tl-now">' + esc(t("journey.now")) + '</span>' : "") + '</div>' +
        '<h3>' + esc(tr(it.title)) + '</h3><p class="tl-org">' + esc(it.org) + '</p>' +
        (tr(it.text) ? '<p class="tl-text">' + esc(tr(it.text)) + '</p>' : "") +
        (it.tags.length ? '<div class="tags">' + it.tags.map(function (g) { return tagHtml(g); }).join("") + '</div>' : "") +
        (X[it.id] || it.case ? '<button class="tl-more" type="button" ' + (it.case ? 'data-case="' + it.case + '"' : 'data-xp="' + it.id + '"') + '>' + esc(t("journey.more")) + ' <span aria-hidden="true">→</span></button>' : "") +
        '</div>' + logoHtml(it) + '</div></li>';
    }).join("");
  }

  function renderFilters() {
    var html = '<button class="chip' + (activeFilter === "all" && !activeSkill ? " is-active" : "") + '" data-f="all">' + esc(t("projects.all")) + '</button>';
    html += S.filters.map(function (f) {
      return '<button class="chip' + (activeFilter === f.id && !activeSkill ? " is-active" : "") + '" data-f="' + f.id + '">' + esc(tr(f.label)) + '</button>';
    }).join("");
    if (activeSkill) html += '<button class="chip skill-filter" data-f="all">' + esc(activeSkill) + ' <span aria-hidden="true">×</span></button>';
    $("#filters").innerHTML = html;
  }

  function renderProjects() {
    var perso = S.projects.filter(function (p) { return p.perso; });
    $("#projectList").innerHTML = S.projects.filter(function (p) { return !p.perso; }).map(function (p, i) {
      return '<article class="project reveal" data-id="' + p.id + '">' +
        '<div class="stage"><div class="stage-inner">' +
        (p.img2 ? '<div class="screen s2"><img src="' + p.img2 + '" alt="" loading="lazy"></div>' : "") +
        '<div class="screen s1"><span class="screen-bar"><i></i><i></i><i></i></span><img src="' + p.img + '" alt="' + esc(p.title) + '" loading="lazy"></div>' +
        '</div><span class="stage-num">0' + (i + 1) + '</span></div>' +
        '<div class="project-body"><p class="project-kicker">' + esc(tr(p.kicker)) + '</p><h3>' + esc(p.title) + '</h3>' +
        '<p class="project-text">' + esc(tr(p.text)) + '</p>' +
        '<div class="metrics">' + p.metrics.map(function (m) { return '<div class="metric"><b>' + esc(m.v) + '</b><span>' + esc(tr(m.l)) + '</span></div>'; }).join("") + '</div>' +
        '<div class="tags">' + p.skills.map(function (s) { return tagHtml(s, ' data-skill="' + esc(s) + '"'); }).join("") + '</div>' +
        '<div class="project-links">' +
        '<button class="link-btn primary" type="button" data-case="' + p.id + '">' + esc(t("projects.case")) + ' <span aria-hidden="true">→</span></button>' +
        (p.demo ? '<a class="link-btn" href="' + p.demo + '" target="_blank" rel="noopener">' + esc(t("projects.demo")) + ' ' + arrow + '</a>' : "") +
        '<a class="link-btn" href="' + p.github + '" target="_blank" rel="noopener">GitHub ' + arrow + '</a>' +
        '</div></div></article>';
    }).join("") + (perso.length ? '<section class="perso" id="perso"><h3>' + esc(tr(S.perso.title)) + '</h3><p>' + esc(tr(S.perso.text)) + '</p><div class="perso-grid">' + perso.map(function (p) {
      return '<article class="project ptile" data-id="' + p.id + '"><a class="ptile-img" href="' + p.demo + '" target="_blank" rel="noopener" tabindex="-1"><img src="' + (p.vig || p.img) + '" alt="" loading="lazy"></a>' +
        '<h4><a href="' + p.demo + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></h4><p>' + esc(tr(p.line)) + '</p>' +
        '<p class="ptile-lnk"><a href="' + p.demo + '" target="_blank" rel="noopener">' + esc(t("projects.demo")) + ' ' + arrow + '</a><button type="button" data-case="' + p.id + '">' + esc(t("projects.case")) + '</button></p></article>';
    }).join("") + '</div></section>' : "");
    applyFilter();
  }

  function skillUses(name) {
    var n = 0;
    S.projects.forEach(function (p) { if (p.skills.indexOf(name) > -1) n++; });
    S.timeline.forEach(function (it) { if (it.tags.indexOf(name) > -1) n++; });
    return n;
  }
  function renderSkills() {
    $("#skillGroups").innerHTML = S.skills.map(function (g, i) {
      return '<div class="skill-group reveal" style="--gc:' + GROUP_COLORS[i % 4] + ';transition-delay:' + (i * 70) + 'ms"><h3><span class="sg-icon">' + (ICONS[g.icon] || "") + '</span>' + esc(tr(g.title)) + '</h3><div class="skill-list">' +
        g.items.map(function (s) {
          var inProj = S.projects.some(function (p) { return p.skills.indexOf(s) > -1; }), n = skillUses(s);
          return '<button class="skill' + (inProj ? "" : " none") + '" type="button" data-skill="' + esc(s) + '"' + (inProj ? "" : ' tabindex="-1"') + '>' + toolIcon(s) + esc(s) +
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
      $$(".tag", el).forEach(function (tg) { tg.classList.toggle("match", !!activeSkill && tg.dataset.skill === activeSkill); });
      if (ok) shown++;
    });
    var box = $("#perso"); if (box) box.classList.toggle("is-hidden", !$$(".ptile", box).some(function (el) { return !el.classList.contains("is-hidden"); }));
    $("#projectsEmpty").hidden = shown > 0;
    stageScroll();
  }

  function renderAll() {
    renderStatic(); renderStats(); renderTimeline(); renderFilters(); renderProjects(); renderSkills();
    observeReveals(); bindCards(); counters(); bindCursorTargets();
    if (openCase) renderCase(openCase);
  }

  /* ---------- étude de cas ---------- */
  var caseEl = $("#case"), openCase = null, lastFocus = null;
  function photoFig(ph, cls) {
    var c = ph.credit || {};
    return '<figure class="place ' + (cls || "") + '"><img src="' + ph.src + '" alt="' + esc(tr(ph.cap)) + '" loading="lazy">' +
      '<figcaption><span>' + esc(tr(ph.cap)) + '</span><a href="' + esc(c.page || "#") + '" target="_blank" rel="noopener">' +
      (lang === "fr" ? "Photo : " : "Photo: ") + esc(c.auteur || "") + ' · ' + esc(c.licence || "") + ' · Wikimedia Commons</a></figcaption></figure>';
  }

  function renderXp(id) {
    var it = S.timeline.filter(function (x) { return x.id === id; })[0], x = X[id];
    if (!it || !x) return;
    var h = '<header class="case-head xp-head">' + logoHtml(it).replace("tl-logo", "tl-logo big") +
      '<div><p class="project-kicker">' + esc(tr(it.when)) + '</p><h2 id="caseTitle">' + esc(tr(it.title)) + '</h2><p class="case-lead">' + esc(it.org) + '</p></div></header>';
    if (x.photos && x.photos.length) h += '<div class="places' + (x.photos.length > 1 ? ' two' : '') + '">' + x.photos.map(function (ph, i) { return photoFig(ph, i ? "" : "main"); }).join("") + '</div>';
    h += '<div class="case-grid"><section><h3>' + esc(t("xp.company")) + '</h3><p>' + esc(tr(x.company)) + '</p></section>' +
      '<section><h3>' + esc(t("xp.missions")) + '</h3><ol class="case-goals">' + tr(x.missions).map(function (g) { return '<li>' + esc(g) + '</li>'; }).join("") + '</ol></section></div>';
    if (SCH[id]) h += '<section><h3>' + esc(t("xp.schema")) + '</h3>' + schemaSvg(SCH[id]) + '</section>';
    h += '<section><h3>' + esc(t("xp.results")) + '</h3><p class="xp-result">' + esc(tr(x.results)) + '</p></section>';
    h += '<section><h3>' + esc(t("xp.tools")) + '</h3><div class="tags">' + it.tags.map(function (s) { return tagHtml(s); }).join("") + '</div></section>';
    if (x.gallery && x.gallery.length) h += '<section><h3>' + esc(t("case.gallery")) + '</h3><div class="case-gallery">' + x.gallery.map(function (g) {
      return '<button type="button" class="gal-item" data-src="' + g[0] + '" data-cap="' + esc(tr(g[1])) + '"><img src="' + g[0] + '" alt="' + esc(tr(g[1])) + '" loading="lazy"><span>' + esc(tr(g[1])) + '</span></button>';
    }).join("") + '</div></section>';
    $("#caseBody").innerHTML = h;
  }

  function renderCase(id) {
    if (id.indexOf("xp-") === 0) return renderXp(id.slice(3));
    var p = S.projects.filter(function (x) { return x.id === id; })[0], c = C[id];
    if (!p || !c) return;
    var h = '<header class="case-head"><p class="project-kicker">' + esc(tr(p.kicker)) + '</p><h2 id="caseTitle">' + esc(p.title) + '</h2>' +
      '<p class="case-lead">' + esc(tr(p.text)) + '</p>' +
      '<div class="case-meta">' + tr(c.meta).map(function (m) { return '<span>' + esc(m) + '</span>'; }).join("") + '</div>' +
      '<div class="metrics">' + p.metrics.map(function (m) { return '<div class="metric"><b>' + esc(m.v) + '</b><span>' + esc(tr(m.l)) + '</span></div>'; }).join("") + '</div></header>';
    h += '<figure class="case-hero"><img src="' + p.img + '" alt="' + esc(p.title) + '"></figure>';
    if (c.photo) h += photoFig(c.photo, "wide");
    h += '<div class="case-grid"><section><h3>' + esc(t("case.context")) + '</h3><p>' + esc(tr(c.context)) + '</p></section>' +
      '<section><h3>' + esc(t("case.goals")) + '</h3><ol class="case-goals">' + tr(c.goals).map(function (g) { return '<li>' + esc(g) + '</li>'; }).join("") + '</ol></section></div>';
    if (SCH[id]) h += '<section><h3>' + esc(t("case.schema")) + '</h3>' + schemaSvg(SCH[id]) + '</section>';
    else h += '<section class="case-flow-wrap"><h3>' + esc(t("case.flow")) + '</h3><div class="case-flow">' +
      c.flow.map(function (f, i) { return (i ? '<span class="flow-arrow" style="--i:' + i + '"></span>' : "") + '<span class="flow-node" style="--i:' + i + '">' + esc(f) + '</span>'; }).join("") + '</div></section>';
    h += '<div class="case-grid"><section><h3>' + esc(t("case.approach")) + '</h3><p>' + esc(tr(c.approach)) + '</p></section>' +
      '<section><h3>' + esc(t("case.results")) + '</h3><p>' + esc(tr(c.results)) + '</p></section></div>';
    if (c.gallery && c.gallery.length > 1) h += '<section><h3>' + esc(t("case.gallery")) + '</h3><div class="case-gallery">' + c.gallery.map(function (g) {
      return '<button type="button" class="gal-item" data-src="' + g[0] + '" data-cap="' + esc(tr(g[1])) + '"><img src="' + g[0] + '" alt="' + esc(tr(g[1])) + '" loading="lazy"><span>' + esc(tr(g[1])) + '</span></button>';
    }).join("") + '</div></section>';
    if (c.team) h += '<section><h3>' + esc(t("case.team")) + '</h3><p>' + esc(tr(c.team)) + '</p></section>';
    h += '<div class="tags case-tags">' + p.skills.map(function (s) { return tagHtml(s); }).join("") + '</div>';
    h += '<div class="project-links case-links">' + (p.demo ? '<a class="link-btn primary" href="' + p.demo + '" target="_blank" rel="noopener">' + esc(t("projects.demo")) + ' ' + arrow + '</a>' : "") +
      '<a class="link-btn' + (p.demo ? "" : " primary") + '" href="' + p.github + '" target="_blank" rel="noopener">GitHub ' + arrow + '</a>' +
      (p.details ? '<a class="link-btn" href="' + p.details + '" target="_blank" rel="noopener">' + esc(t("projects.page")) + ' ' + arrow + '</a>' : "") + '</div>';
    $("#caseBody").innerHTML = h;
  }
  function showCase(id, push) {
    if (!C[id] && !(id.indexOf("xp-") === 0 && X[id.slice(3)])) return;
    openCase = id; lastFocus = document.activeElement;
    renderCase(id);
    caseEl.hidden = false; root.classList.add("no-scroll");
    $(".case-panel").scrollTop = 0;
    requestAnimationFrame(function () { caseEl.classList.add("open"); $(".case-panel").focus(); });
    if (push !== false) try { history.replaceState(null, "", "#case-" + id); } catch (e) {}
  }
  function hideCase() {
    if (!openCase) return;
    openCase = null; caseEl.classList.remove("open"); root.classList.remove("no-scroll");
    setTimeout(function () { if (!openCase) caseEl.hidden = true; }, 350);
    try { history.replaceState(null, "", "#projects"); } catch (e) {}
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  function openFromHash() { var m = location.hash.match(/^#case-([\w-]+)/); if (m) showCase(m[1], false); }
  caseEl.addEventListener("click", function (e) {
    if (e.target.closest("[data-close]")) return hideCase();
    var g = e.target.closest(".gal-item"); if (g) showLightbox(g.dataset.src, g.dataset.cap);
  });
  var lb = $("#lightbox");
  function showLightbox(src, cap) { $("img", lb).src = src; $("p", lb).textContent = cap; lb.hidden = false; requestAnimationFrame(function () { lb.classList.add("open"); }); }
  function hideLightbox() { lb.classList.remove("open"); setTimeout(function () { lb.hidden = true; }, 250); }
  lb.addEventListener("click", hideLightbox);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!lb.hidden) hideLightbox(); else hideCase();
  });
  document.addEventListener("open-case", function (e) { showCase(e.detail); });

  /* ---------- interactions ---------- */
  $("#filters").addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    activeFilter = b.dataset.f; activeSkill = null; renderFilters(); applyFilter();
  });
  function selectSkill(name) {
    activeSkill = name; activeFilter = "all"; renderFilters(); applyFilter();
    $("#projects").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }
  $("#skillGroups").addEventListener("click", function (e) {
    var b = e.target.closest(".skill"); if (!b || b.classList.contains("none")) return; selectSkill(b.dataset.skill);
  });
  document.addEventListener("skill-select", function (e) { selectSkill(e.detail); });
  $("#timeline").addEventListener("click", function (e) {
    var b = e.target.closest("[data-xp]"); if (b) showCase("xp-" + b.dataset.xp);
  });
  $("#projectList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-case]"); if (b) showCase(b.dataset.case);
  });

  $("#langBtn").addEventListener("click", function () { lang = lang === "fr" ? "en" : "fr"; store("kl-lang", lang); renderAll(); });
  $("#themeBtn").addEventListener("click", function () {
    var th = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = th; store("kl-theme", th);
    if (window.Hero) window.Hero.setTheme(th);
  });
  var menuBtn = $("#menuBtn"), links = $(".nav-links");
  menuBtn.addEventListener("click", function () { var o = links.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", o); });
  links.addEventListener("click", function (e) { if (e.target.tagName === "A") { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); } });

  function toast(msg) {
    var el = $("#toast"); el.textContent = msg; el.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }
  $("#copyBtn").addEventListener("click", function () {
    var done = function () { toast(t("contact.copied") + " : " + S.person.email); };
    if (navigator.clipboard) navigator.clipboard.writeText(S.person.email).then(done, function () { toast(S.person.email); });
    else toast(S.person.email);
  });

  // étapes du hero (boutons 0-3 ↔ formes 1-4 ; la forme 0 est le nom)
  var steps = $$(".step"), stepsBox = $(".steps");
  steps.forEach(function (b) { b.addEventListener("click", function () { window.Hero.setStep(+b.dataset.step + 1); }); });
  window.Hero.onStep(function (s) {
    steps.forEach(function (b, i) {
      b.classList.remove("is-active"); void b.offsetWidth;
      b.classList.toggle("is-active", i === s - 1); b.setAttribute("aria-selected", i === s - 1);
    });
  });
  if (!window.Hero.ok || reduced) stepsBox.classList.add("paused");
  if (!window.Hero.ok) { $(".hero-hint").hidden = true; steps[0].classList.add("is-active"); }

  /* ---------- défilement ---------- */
  var nav = $(".nav"), pbar = $(".progress span"), sections = $$("main section[id]");
  function stageScroll() {
    if (reduced) return;
    $$(".project:not(.is-hidden) .stage-inner").forEach(function (st) {
      var r = st.getBoundingClientRect(), c = (r.top + r.height / 2) / innerHeight; // 0 = haut, 1 = bas
      if (c < -0.5 || c > 1.5) return;
      var k = Math.max(-1, Math.min(1, (c - 0.5) * 2));
      st.style.setProperty("--ry", (k * -16 - 8).toFixed(2) + "deg");
      st.style.setProperty("--rx", (8 + k * 6).toFixed(2) + "deg");
      st.style.setProperty("--ty", (k * 18).toFixed(1) + "px");
    });
  }
  function onScroll() {
    var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle("scrolled", y > 30);
    pbar.style.width = (h > 0 ? y / h * 100 : 0) + "%";
    var tl = $("#timeline"), rail = $(".rail", tl);
    if (rail) {
      var r = tl.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
      rail.style.height = (p * (r.height - 16)) + "px";
    }
    var cur = "";
    sections.forEach(function (s) { if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id; });
    $$(".nav-links a").forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + cur); });
    stageScroll();
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }) : null;
  function observeReveals() { $$(".reveal:not(.in)").forEach(function (el) { if (io && !reduced) io.observe(el); else el.classList.add("in"); }); }

  function counters() {
    if (reduced || !io) return;
    var cio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; cio.unobserve(e.target);
        var el = e.target, to = +el.dataset.to, t0 = performance.now(), d = 1500;
        (function tick(now) {
          var k = Math.min(1, (now - t0) / d), ease = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt(to * ease);
          if (k < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    $$(".num").forEach(function (n) { cio.observe(n); });
  }

  /* ---------- effets souris ---------- */
  function bindCards() {
    if (!finePointer || reduced) return;
    $$(".project").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", (e.clientX - r.left) / r.width * 100 + "%");
        card.style.setProperty("--my", (e.clientY - r.top) / r.height * 100 + "%");
      });
    });
  }
  var cursor = $(".cursor");
  function bindCursorTargets() {
    if (!finePointer || reduced) return;
    $$("a, button, .gal-item, #heroCanvas, .cst-label").forEach(function (el) {
      if (el._cur) return; el._cur = true;
      el.addEventListener("pointerenter", function () { cursor.classList.add("big"); });
      el.addEventListener("pointerleave", function () { cursor.classList.remove("big"); });
    });
  }
  if (finePointer && !reduced) {
    var glow = $(".cursor-glow"), dot = $(".cursor-dot"), ring = $(".cursor-ring");
    var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    document.body.classList.add("has-pointer");
    window.addEventListener("pointermove", function (e) {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = "translate(" + mx + "px," + my + "px)";
      glow.style.left = mx + "px"; glow.style.top = my + "px";
      if (e.target.closest && e.target.closest(".cst-label")) cursor.classList.add("big");
    }, { passive: true });
    (function follow() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      ring.style.transform = "translate(" + rx + "px," + ry + "px)";
      requestAnimationFrame(follow);
    })();
    document.addEventListener("pointerdown", function () { cursor.classList.add("press"); });
    document.addEventListener("pointerup", function () { cursor.classList.remove("press"); });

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

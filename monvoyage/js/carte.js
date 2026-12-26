// Dessin de la carte du monde dans un canvas. Chaque couche va dans une couleur, le globe les mélange ensuite :
// rouge = terre, vert = eau peu profonde (ou pays choisi, sur la terre), bleu = frontières.
const D2 = (a) => { const n = a.length / 2, p = new Float64Array(a.length); let x = 0, y = 0; for (let i = 0; i < n; i++) { p[2 * i] = x += a[2 * i]; p[2 * i + 1] = y += a[2 * i + 1]; } return p; };
function preparer(j, usage) {
  const [sx, sy, tx, ty] = j.t, arcs = j.a.map((a) => { const p = D2(a); let o = 1e9, e = -1e9, s = 1e9, n = -1e9; for (let i = 0; i < p.length; i += 2) { let x = p[i] * sx + tx; const y = (p[i + 1] = p[i + 1] * sy + ty); if (i) { while (x - p[i - 2] > 180) x -= 360; while (x - p[i - 2] < -180) x += 360; } p[i] = x; if (x < o) o = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; } return { p, o, e, s, n, u: 0 }; });
  const formes = [];
  j.p.forEach(([code, polys]) => polys.forEach((r) => {
    let o = 1e9, e = -1e9, s = 1e9, n = -1e9;
    // dec : décalage de chaque arc (multiple de 360°) pour que l'anneau reste continu au passage du 180e méridien
    const dec = r.map((l) => { let bout = null; return l.map((i) => { const a = arcs[i < 0 ? ~i : i], N = a.p.length, x0 = i < 0 ? a.p[N - 2] : a.p[0], x1 = i < 0 ? a.p[0] : a.p[N - 2], d = bout === null ? 0 : Math.round((bout - x0) / 360) * 360; bout = x1 + d; a.u++; if (a.o + d < o) o = a.o + d; if (a.e + d > e) e = a.e + d; if (a.s < s) s = a.s; if (a.n > n) n = a.n; return d; }); });
    formes.push({ code, r, dec, o, e, s, n });
  }));
  return { arcs, formes, usage };
}
export class Carte {
  constructor() { this.jeux = {}; this.attente = {}; }
  // '50' : contours légers, toujours là. '10' : contours fins, chargés au premier zoom.
  charger(nom, base = '') { return (this.attente[nom] ??= fetch(`${base}data/monde-${nom}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => { this.jeux[nom] = Object.fromEntries(Object.entries(j).map(([k, v]) => [k, preparer(v)])); }).catch((e) => { delete this.attente[nom]; throw e; })); }
  dessiner(ctx, w, h, { o, e, s, n }, { choix = [], halo = 1, trait = 1, lignes = null, theme = null } = {}) {
    const fin = (e - o) / w < 0.03 && this.jeux['10'], monde = (fin || this.jeux['50']).pays, eaux = this.jeux['50'], kx = w / (e - o), ky = h / (n - s), m = 60 / kx, decal = [];
    for (const d of [-720, -360, 0, 360, 720]) if (e - d > -400 && o - d < 400) decal.push(d);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const vu = (b, d) => b.e + d > o - m && b.o + d < e + m && b.n > s - m && b.s < n + m;
    const suivre = (a, d, inverse, suite) => { const p = a.p, N = p.length / 2; let px = 1e9, py = 1e9; for (let i = 0; i < N; i++) { const k = inverse ? N - 1 - i : i, x = (p[2 * k] + d - o) * kx, y = (n - p[2 * k + 1]) * ky; if (i === 0 && !suite) ctx.moveTo(x, y); else if (i === N - 1 || Math.abs(x - px) + Math.abs(y - py) > 0.7) ctx.lineTo(x, y); else continue; px = x; py = y; } };
    const formes = (jeu, garde) => { ctx.beginPath(); for (const d of decal) for (const f of jeu.formes) if (vu(f, d) && (!garde || garde(f))) f.r.forEach((l, q) => { l.forEach((i, k) => suivre(jeu.arcs[i < 0 ? ~i : i], d + f.dec[q][k], i < 0, k > 0)); ctx.closePath(); }); };
    const traits = (jeu, garde) => { ctx.beginPath(); for (const d of decal) for (const a of jeu.arcs) if (garde(a) && vu(a, d)) suivre(a, d, false, false); };
    // Pays colorés : une couleur par pays, débordant un peu sur la mer pour que le bord reste franc.
    if (theme) {
      ctx.fillStyle = ctx.strokeStyle = theme._ || '#d8dee0'; ctx.fillRect(0, 0, w, h);
      const parCouleur = new Map(); for (const f of monde.formes) { const c = theme[f.code] || theme._; if (c) (parCouleur.get(c) || parCouleur.set(c, new Set()).get(c)).add(f.code); }
      for (const passe of [1, 0]) for (const [c, codes] of parCouleur) { formes(monde, (f) => codes.has(f.code)); if (passe) { ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.stroke(); } else { ctx.fillStyle = c; ctx.fill('evenodd'); } }
      return;
    }
    // eau claire autour des côtes, du plus large au plus étroit
    const cote = (a) => a.u < 2 && a.s > -84.5 && !(a.e - a.o < 0.01 && Math.abs(Math.abs(a.o) - 180) < 0.02);
    traits(monde, cote);
    ctx.globalCompositeOperation = 'lighten';
    for (const [l, v] of [[34, 46], [25, 84], [17, 126], [10, 176], [5, 226]]) { ctx.lineWidth = l * halo; ctx.strokeStyle = `rgb(0,${v},0)`; ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    formes(monde); ctx.fillStyle = '#f00'; ctx.fill('evenodd');
    if (choix.length) { const c = new Set(choix); formes(monde, (f) => c.has(f.code)); ctx.fillStyle = '#ff0'; ctx.fill('evenodd'); }
    formes(eaux.lacs); ctx.fillStyle = 'rgb(0,190,0)'; ctx.fill('evenodd');
    if (kx > 8) { traits(eaux.fleuves, () => true); ctx.lineWidth = Math.min(2.6, 0.5 + kx / 60) * trait; ctx.strokeStyle = 'rgba(0,200,0,.75)'; ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter';
    traits(monde, (a) => a.u > 1); ctx.lineWidth = 1.5 * trait; ctx.strokeStyle = 'rgb(0,0,235)'; ctx.stroke();
    if (lignes) { ctx.beginPath(); for (const l of lignes) l.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x - o) * kx, (n - y) * ky)); ctx.lineWidth = 2 * trait; ctx.strokeStyle = 'rgb(0,0,120)'; ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  // Contour d'un pays dans un carré : la plus grande terre et ses voisines, sans les territoires lointains.
  silhouette(code, taille) {
    const m = this.jeux['50'].pays, l = m.formes.filter((f) => f.code === code); if (!l.length) return null; const aire = (f) => (f.e - f.o) * (f.n - f.s) * Math.cos((((f.s + f.n) / 2) * Math.PI) / 180), g = l.reduce((a, b) => (aire(b) > aire(a) ? b : a)), cx = (g.o + g.e) / 2, cy = (g.s + g.n) / 2, r = Math.max(3, Math.max(g.e - g.o, g.n - g.s) * 0.75), p = l.filter((f) => Math.abs((f.o + f.e) / 2 - cx) < r && Math.abs((f.s + f.n) / 2 - cy) < r), o = Math.min(...p.map((f) => f.o)), e = Math.max(...p.map((f) => f.e)), s0 = Math.min(...p.map((f) => f.s)), n = Math.max(...p.map((f) => f.n)), c = Math.cos((((s0 + n) / 2) * Math.PI) / 180), k = taille / Math.max((e - o) * c, n - s0, 1e-3), dx = (taille - (e - o) * c * k) / 2, dy = (taille - (n - s0) * k) / 2, t = new Path2D();
    for (const f of p) f.r.forEach((a, q) => { let prem = true; a.forEach((i, j) => { const u = m.arcs[i < 0 ? ~i : i].p, N = u.length / 2; for (let z = 0; z < N; z++) { const w = i < 0 ? N - 1 - z : z, x = dx + (u[2 * w] + f.dec[q][j] - o) * c * k, y = dy + (n - u[2 * w + 1]) * k; if (prem) { t.moveTo(x, y); prem = false; } else t.lineTo(x, y); } }); t.closePath(); }); return t;
  }
  // Pays sous un point. Règle : point dans le contour, le plus fin disponible.
  pays(lon, lat) {
    const m = (this.jeux['10'] || this.jeux['50'])?.pays;
    if (!m) return '';
    for (const f of m.formes) for (const D of [0, -360, 360]) if (lon + D >= f.o && lon + D <= f.e && lat >= f.s && lat <= f.n) {
      let dedans = false;
      for (let li = 0; li < f.r.length; li++) { const l = f.r[li]; let ax = null, ay = null, fx, fy; const arete = (x1, y1, x2, y2) => { if (y1 > lat !== y2 > lat && lon + D < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) dedans = !dedans; };
        for (let ai = 0; ai < l.length; ai++) { const i = l[ai], p = m.arcs[i < 0 ? ~i : i].p, N = p.length / 2, dc = f.dec[li][ai]; for (let q = 0; q < N; q++) { const k = i < 0 ? N - 1 - q : q, x = p[2 * k] + dc, y = p[2 * k + 1]; if (ax === null) { fx = x; fy = y; } else arete(ax, ay, x, y); ax = x; ay = y; } }
        arete(ax, ay, fx, fy); }
      if (dedans) return f.code;
    }
    return '';
  }
}

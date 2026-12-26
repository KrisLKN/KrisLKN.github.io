// Tout ce qui s'écrit par-dessus le globe : noms, étapes, lieux, photos. Et les gestes.
import { borne, lon180, vec, pdt } from './geo.js';
import { STYLES } from './globe.js';

export const COULEURS = { etape: '#ff6a45', hotel: '#3f6fe0', resto: '#f2a900', visite: '#8a4fd0', transport: '#0c2a36', autre: '#5b7680', envie: '#e0457b', resultat: '#ff6a45', moi: '#0b84ff' };
const ENCRE = '#0c2a36', POLICE = '"Sofia Sans", system-ui, sans-serif', TITRE = '"Sofia Sans Extra Condensed", "Sofia Sans", sans-serif';
// Petits dessins des repères, dans un carré de 24.
export const ICONES = {
  hotel: 'M4 18v-9M4 15h16v3M20 15v-2.5a2.5 2.5 0 0 0-2.5-2.5H10v5M7 12.6a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8',
  resto: 'M7.5 4v7M5 4v4.5a2.5 2.5 0 0 0 5 0V4M7.5 11v9M16.5 20v-6h-2V7.5c0-2 1-3.5 2-3.5z',
  visite: 'M4 19h16M5.5 19v-8M9.8 19v-8M14.2 19v-8M18.5 19v-8M3.5 11h17L12 5z',
  transport: 'M12 3.5c1 0 1.6 1 1.6 2.4v3.6l6.4 4v1.9l-6.4-2v3.7l1.9 1.5v1.4L12 19l-3.5 1v-1.4l1.9-1.5v-3.7l-6.4 2v-1.9l6.4-4V5.9c0-1.4.6-2.4 1.6-2.4z',
  autre: 'M12 6v12M6 12h12', envie: 'M12 19S5 14.6 5 9.8A3.8 3.8 0 0 1 12 7.7a3.8 3.8 0 0 1 7 2.1C19 14.6 12 19 12 19z', maison: 'M5 11.5 12 5l7 6.5M7 10v9h10v-9',
};
const traces = new Map(); export const trace = (k) => traces.get(k) || (traces.set(k, new Path2D(ICONES[k])), traces.get(k));

// Du froid au chaud. Le texte reste foncé : toutes ces couleurs sont claires.
const TEMPS = [[-20, 190, 200, 245], [0, 170, 215, 245], [12, 175, 230, 205], [22, 250, 225, 130], [30, 255, 178, 110], [40, 255, 138, 110]];
const teinteTemp = (v) => { let i = 0; while (i < TEMPS.length - 2 && v > TEMPS[i + 1][0]) i++; const a = TEMPS[i], b = TEMPS[i + 1], x = borne((v - a[0]) / (b[0] - a[0]), 0, 1); return `rgb(${[1, 2, 3].map((k) => Math.round(a[k] + (b[k] - a[k]) * x)).join(',')})`; };

export class Calque {
  constructor(toile, globe) {
    Object.assign(this, { toile, globe, ctx: toile.getContext('2d'), marques: [], images: new Map(), voir: { pays: 1, villes: 1, lieux: 1, photos: 1 }, zones: [], reperes: null, pays: null });
    globe.apres.push(() => this.dessiner()); this.gestes();
  }
  taille(w, h, r) { this.toile.width = Math.round(w * r); this.toile.height = Math.round(h * r); this.r = r; }
  mettre(marques) { this.marques = marques; this.globe.sale = true; }
  // Texte avec contour, pour rester lisible sur la terre comme sur l'eau.
  texte(c, t, x, y, { taille = 13, gras = 600, police = POLICE, aligne = 'center', encre, bord, epais = 3.4, italique = false } = {}) { c.font = `${italique ? 'italic ' : ''}${gras} ${taille}px ${police}`; c.textAlign = aligne; c.textBaseline = 'middle'; if (bord) { c.lineJoin = 'round'; c.lineWidth = epais; c.strokeStyle = bord; c.strokeText(t, x, y); } c.fillStyle = encre; c.fillText(t, x, y); }
  dessiner(c = this.ctx, { W = this.globe.W, H = this.globe.H, r = this.r, k = 1, fixe = false } = {}) {
    const g = this.globe, S = STYLES[g.style], clair = S.clair, v = g.vue, pris = [], cadre = g.cadre(); this.zones = (this.decor?.zones || []).slice(); this.mes ??= new Map();
    if (!fixe) { c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); }
    if (!fixe && this.obstacles) pris.push(...this.obstacles()); // Un nom ne passe jamais sous un bouton, et n'est jamais coupé par le bord de l'écran.
    const libre = (x, y, w, h, garder = true) => { const b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (b[0] < 5 || b[2] > W - 5 || pris.some((p) => p[0] < b[2] && p[2] > b[0] && p[1] < b[3] && p[3] > b[1])) return false; if (garder) pris.push(b); return true; };
    const large = (t, f) => { const q = f + t; let l = this.mes.get(q); if (!l) { c.font = f; l = c.measureText(t).width; this.mes.set(q, l); } return l; };
    const dans = (p) => p.vu && p.x > -40 && p.x < W + 40 && p.y > -20 && p.y < H + 20, N = vec(v.lon, v.lat), face = (lon, lat, s = 0.18) => v.d < 0.6 || pdt(vec(lon, lat), N) > 1 / (1 + v.d) + s * (1 - 1 / (1 + v.d));
    const encre = clair ? ENCRE : '#ffffff', bord = clair ? 'rgba(255,255,255,.82)' : 'rgba(4,16,26,.78)';
    /* Repères du voyage, du moins au plus important */
    const marques = this.marques.map((m) => ({ m, p: g.projeter(m.lon, m.lat, m.alt || 0) })).filter(({ m, p }) => dans(p) && (this.voir[m.type === 'photo' ? 'photos' : 'lieux'] || m.type === 'etape' || m.type === 'resultat')).sort((a, b) => (a.m.rang || 0) - (b.m.rang || 0) || a.p.y - b.p.y);
    for (const { m, p } of marques) { const t = m.type === 'etape' ? 26 * k : m.type === 'photo' ? 40 * k : 22 * k; pris.push([p.x - t / 2, p.y - t / 2 - (m.type === 'resultat' ? 20 * k : m.type === 'photo' ? 38 * k : 0), p.x + t / 2, p.y + (m.type === 'photo' ? -8 * k : t / 2)]); }
    for (const z of this.decor?.zones || []) if (!marques.some(({ p }) => Math.abs(p.x - z.x) < 6)) pris.push([z.x - z.w * 0.4, z.y - z.h * 0.42, z.x + z.w * 0.4, z.y + z.h * 0.36]);
    // Du plus important au moins important. Une ville où l'on passe deux fois n'est écrite qu'une fois.
    const nommer = [], ecrits = [];
    for (const { m, p } of [...marques].sort((a, b) => (b.m.actif ? 1 : 0) - (a.m.actif ? 1 : 0) || (b.m.rang || 0) - (a.m.rang || 0))) if (m.nom && m.type !== 'photo') { if (ecrits.some((q) => q.nom === m.nom && Math.hypot(q.x - p.x, q.y - p.y) < 40 * k)) continue; ecrits.push({ nom: m.nom, x: p.x, y: p.y }); const gros = m.actif || m.type === 'resultat' || m.type === 'etape', f = `${gros ? 700 : 600} ${(gros ? 14 : 12.5) * k}px ${POLICE}`, l = large(m.nom, f), h = (gros ? 24 : 18) * k, e = (m.type === 'resultat' ? 30 : 15) * k; for (const [dx, dy] of [[0, e + h / 2 + (m.type === 'resultat' ? -22 * k : 0)], [0, -e - h / 2 - (m.type === 'resultat' ? 12 * k : 0)], [l / 2 + e + 6 * k, 0], [-l / 2 - e - 6 * k, 0]]) if (libre(p.x + dx, p.y + dy, l + 14 * k, h)) { nommer.push({ m, x: p.x + dx, y: p.y + dy, l, h, gros }); break; } }
    /* Pays, villes et lieux connus */
    if (this.voir.pays && this.pays && v.d > 0.045) for (const [code, q] of this.triPays()) {
      const px = Math.sqrt(q.k) * (g.f / v.d) * 0.0174; if (px < (g.choix.includes(code) ? 16 : 34) * k) continue; if (px > 1500 * k) continue;
      const p = g.projeter(...q.e); if (!dans(p) || !face(...q.e)) continue;
      const t = borne(9.5 + px / 46, 11, 17) * k, f = `650 ${t}px ${POLICE}`, l = large(q.n, f); if (l > px * 1.9 || !libre(p.x, p.y, l + 10 * k, t * 1.5)) continue;
      c.globalAlpha = 0.92; this.texte(c, q.n, p.x, p.y, { taille: t, gras: 650, encre, bord, epais: 3.6 * k }); c.globalAlpha = 1;
    }
    if (this.voir.villes && this.reperes) {
      const seuil = v.d > 2 ? 6.85 : v.d > 1.2 ? 6.5 : v.d > 0.6 ? 6.1 : v.d > 0.3 ? 5.8 : 5.4; let n = 0;
      const poser = (nom, lon, lat, cap, type) => { if (!face(lon, lat, 0.3)) return; const p = g.projeter(lon, lat); if (!dans(p) || p.x < 6 || p.x > W - 6) return; const t = (cap ? 12.5 : 12) * k, f = `600 ${t}px ${POLICE}`, deg = this.temps?.get(nom), chaud = deg === undefined || deg === null ? '' : `${String(Math.round(deg) || 0).replace('-', '−')}°`, l0 = large(nom, f), l = l0 + (chaud ? large(chaud, f) + 14 * k : 0), droite = p.x + l + 16 < W; if (!libre(p.x + (droite ? 1 : -1) * (l / 2 + 7 * k), p.y, l + 12 * k, t * 1.35)) return; n++;
        c.beginPath(); c.arc(p.x, p.y, (cap ? 3.2 : 2.5) * k, 0, 7); c.fillStyle = type ? COULEURS.visite : clair ? ENCRE : '#fff'; c.fill(); c.lineWidth = 1.4 * k; c.strokeStyle = clair ? '#fff' : ENCRE; c.stroke();
        this.texte(c, nom, p.x + (droite ? 7 : -7) * k, p.y, { taille: t, aligne: droite ? 'left' : 'right', encre, bord, epais: 3.2 * k }); if (chaud) { const lc = l - l0 - 4 * k, xc = droite ? p.x + 7 * k + l0 + 4 * k : p.x - 7 * k - l0 - 4 * k - lc; c.beginPath(); c.roundRect(xc, p.y - t * 0.72, lc, t * 1.4, 5 * k); c.fillStyle = teinteTemp(deg); c.fill(); this.texte(c, chaud, xc + lc / 2, p.y + 0.5, { taille: t, gras: 700, encre: ENCRE }); } this.zones.push({ x: p.x + (droite ? 1 : -1) * (l / 2 + 4), y: p.y, w: l + 22, h: 30, lieu: { nom, lon, lat, ville: !type, type } }); };
      for (const q of this.reperes.villes) { if (n > 46) break; if (q[4] + (q[5] ? 0.55 : 0) >= seuil) poser(q[0], q[1], q[2], q[5]); }
      if (v.d < 0.9) for (const q of this.reperes.lieux) { if (n > 60) break; poser(q[0].replace(/ \(.*\)/, ''), q[1], q[2], 0, q[4]); }
      if (v.d < 0.42 && this.voisinage) for (const q of this.voisinage(v)) { if (n > 60) break; poser(q.nom, q.lon, q.lat, 0); }
    }
    /* Dessin des repères */
    for (const { m, p } of marques) this.marque(c, m, p, k, clair);
    for (const { m, x, y, l, h, gros } of nommer) { const plein = m.actif || m.type === 'resultat'; c.beginPath(); c.roundRect(x - l / 2 - 7 * k, y - h / 2, l + 14 * k, h, 6 * k); c.fillStyle = plein ? ENCRE : 'rgba(255,255,255,.94)'; c.fill(); this.texte(c, m.nom, x, y + 0.5, { taille: (gros ? 14 : 12.5) * k, gras: gros ? 700 : 600, encre: plein ? '#fff' : ENCRE }); this.zones.push({ x, y, w: l + 16, h: 34, marque: m }); }
  }
  triPays() { return (this._tri ??= Object.entries(this.pays).filter(([, q]) => q.k > 0).sort((a, b) => b[1].k - a[1].k)); }
  marque(c, m, p, k, clair) {
    const { x, y } = p, col = m.couleur || COULEURS[m.cat] || COULEURS[m.type] || ENCRE; c.save();
    if (m.type === 'photo') { const t = (m.actif ? 58 : 44) * k, i = this.images.get(m.id), h = t * 0.5 + 15 * k; c.strokeStyle = '#fff'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.translate(x, y - h); c.rotate(m.angle || 0); c.shadowColor = 'rgba(6,24,34,.35)'; c.shadowBlur = 8 * k; c.shadowOffsetY = 2 * k; c.fillStyle = '#fff'; c.fillRect(-t / 2, -t / 2, t, t); c.shadowColor = 'transparent'; const q = t - 6 * k; if (i) { const s = Math.min(i.width, i.height); c.drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, -q / 2, -q / 2, q, q); } else { c.fillStyle = '#d5e0e2'; c.fillRect(-q / 2, -q / 2, q, q); }
      if (m.nb > 1) { c.rotate(-(m.angle || 0)); c.beginPath(); c.arc(t / 2 - 2, -t / 2 + 2, 11 * k, 0, 7); c.fillStyle = COULEURS.etape; c.fill(); this.texte(c, String(m.nb), t / 2 - 2, -t / 2 + 2.5, { taille: 12 * k, gras: 700, encre: ENCRE }); }
      this.zones.push({ x, y: y - h, w: t + 8, h: t + 8, marque: m });
    } else if (m.type === 'resultat') { const s = 1.25 * k; c.translate(x, y); c.scale(s, s); c.shadowColor = 'rgba(6,24,34,.4)'; c.shadowBlur = 7; c.shadowOffsetY = 2; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-3, -9, -11, -13, -11, -21); c.arc(0, -21, 11, Math.PI, 0); c.bezierCurveTo(11, -13, 3, -9, 0, 0); c.fillStyle = col; c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); c.beginPath(); c.arc(0, -21, 4, 0, 7); c.fillStyle = ENCRE; c.fill(); this.zones.push({ x, y: y - 22 * k, w: 40, h: 52, marque: m }); }
    else if (m.type === 'moi') { c.beginPath(); c.arc(x, y, 15 * k, 0, 7); c.fillStyle = 'rgba(11,132,255,.2)'; c.fill(); c.beginPath(); c.arc(x, y, 7 * k, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2.6 * k; c.strokeStyle = '#fff'; c.stroke(); }
    else {
      const t = (m.type === 'etape' ? (m.actif ? 15 : 12.5) : m.actif ? 14 : 10.5) * k; c.shadowColor = 'rgba(6,24,34,.35)'; c.shadowBlur = 6 * k; c.shadowOffsetY = 1.5 * k; c.beginPath(); c.arc(x, y, t, 0, 7); c.fillStyle = col; c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 2.4 * k; c.strokeStyle = '#fff'; c.stroke();
      if (m.num) this.texte(c, String(m.num), x, y + 0.8 * k, { taille: (m.actif ? 18 : 16) * k, gras: 800, police: TITRE, encre: ENCRE });
      else if (m.icone || m.cat) { const i = trace(m.icone || m.cat), s = (t * 1.24) / 24; c.translate(x - 12 * s, y - 12 * s); c.scale(s, s); c.lineWidth = 2.1; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = m.cat === 'resto' || m.type === 'etape' ? ENCRE : '#fff'; c.stroke(i); }
      this.zones.push({ x, y, w: Math.max(40, t * 2.4), h: Math.max(40, t * 2.4), marque: m });
    }
    c.restore();
  }
  toucher(x, y) { let q = null, d = 1e9; for (const z of this.zones) { const dx = Math.abs(x - z.x), dy = Math.abs(y - z.y); if (dx <= z.w / 2 && dy <= z.h / 2) { const e = Math.hypot(dx, dy) - (z.marque ? 40 : 0) - (z.marque?.rang || 0); if (e < d) { d = e; q = z; } } } return q; }
  /* ---- Gestes : tourner, pincer, incliner, toucher, appuyer longtemps ---- */
  gestes() {
    const el = this.toile, g = this.globe, doigts = new Map(); let prise = null, debut = null, pince = null, minuteur = 0, dernier = 0;
    const pos = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const echelle = () => (g.vue.d / g.f) * 57.3;
    const saisir = (x, y) => { prise = { p: g.sous(x, y), x, y }; };
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 1) return; try { el.setPointerCapture(e.pointerId); } catch {} const [x, y] = pos(e); doigts.set(e.pointerId, [x, y]); g.arreter(); g.tenu = true; this.surPrise?.();
      if (doigts.size === 1) { saisir(x, y); debut = { x, y, t: performance.now(), bouge: false, incline: e.button === 1 || e.ctrlKey || e.shiftKey }; clearTimeout(minuteur); minuteur = setTimeout(() => { if (debut && !debut.bouge && doigts.size === 1) { const p = g.sous(x, y); debut.long = true; if (p) { navigator.vibrate?.(18); this.surAppui?.(p, x, y); } } }, 520); }
      else { clearTimeout(minuteur); if (debut) debut.bouge = true; const [a, b] = [...doigts.values()]; pince = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ay: a[1], by: b[1] }; }
    });
    el.addEventListener('pointermove', (e) => {
      const [x, y] = pos(e); if (!doigts.has(e.pointerId)) { if (e.pointerType === 'mouse') el.style.cursor = this.toucher(x, y) ? 'pointer' : 'grab'; return; }
      const av = doigts.get(e.pointerId); doigts.set(e.pointerId, [x, y]);
      if (doigts.size === 1 && prise && !debut?.long) {
        if (!debut.bouge && Math.hypot(x - debut.x, y - debut.y) < 7) return; if (!debut.bouge) { debut.bouge = true; clearTimeout(minuteur); saisir(x, y); el.style.cursor = 'grabbing'; }
        if (debut.incline) { g.vue.inc = borne(g.vue.inc - (y - av[1]) * 0.3, 0, 68); g.vue.cap = lon180(g.vue.cap + (x - av[0]) * 0.3); g.sale = true; return; }
        const t = performance.now(), l0 = g.vue.lon, a0 = g.vue.lat; g.poserCamera(); const p = prise.p && g.sous(x, y);
        if (p && Math.abs(p[1]) < 80) g.tourner(borne(lon180(prise.p[0] - p[0]), -25, 25), prise.p[1] - p[1]); else { const q = Math.min(0.42, echelle()), c = Math.cos(g.vue.cap / 57.3), s = Math.sin(g.vue.cap / 57.3), dx = x - av[0], dy = y - av[1]; g.tourner(-(dx * c - dy * s) * q, (dy * c + dx * s) * q); if (prise.p) prise.p = g.sous(x, y) || null; }
        const dt = Math.max(8, t - dernier); dernier = t; if (dt < 90) { const f = 16.7 / dt; g.vitesse = [g.vitesse[0] * 0.55 + lon180(g.vue.lon - l0) * f * 0.45, g.vitesse[1] * 0.55 + (g.vue.lat - a0) * f * 0.45]; }
      } else if (doigts.size === 2 && pince) {
        const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dy1 = a[1] - pince.ay, dy2 = b[1] - pince.by;
        if (g.vue.d < 1.2 && Math.sign(dy1) === Math.sign(dy2) && Math.abs(dy1) > 1 && Math.abs(dy2) > 1 && Math.abs(d - pince.d) < 5) g.vue.inc = borne(g.vue.inc - (my - pince.y) * 0.35, 0, 68);
        g.poserCamera(); if (d > 10 && pince.d > 10) g.zoomer(pince.d / d, mx, my); pince = { d, x: mx, y: my, ay: a[1], by: b[1] }; g.vitesse = [0, 0];
      }
    });
    const fin = (e) => {
      if (!doigts.has(e.pointerId)) return; const [x, y] = pos(e); doigts.delete(e.pointerId); clearTimeout(minuteur); el.style.cursor = 'grab';
      if (doigts.size === 1) { const [q] = doigts.values(); saisir(...q); pince = null; return; } g.tenu = false; pince = null;
      if (debut && !debut.bouge && !debut.long && e.type === 'pointerup') { const t = performance.now(), z = this.toucher(x, y); g.vitesse = [0, 0]; if (this.double && t - this.double.t < 320 && Math.hypot(x - this.double.x, y - this.double.y) < 30) { this.double = null; clearTimeout(this.attente); const p = g.sous(x, y); if (p) g.aller({ ...g.vue, lon: p[0], lat: p[1], d: g.vue.d * 0.45 }, { ms: 420 }); } else { this.double = { t, x, y }; if (z) this.surClic?.(z, x, y); else { clearTimeout(this.attente); this.attente = setTimeout(() => this.surVide?.(g.sous(x, y), x, y), 330); } } }
      else if (performance.now() - dernier > 90) g.vitesse = [0, 0]; debut = null; prise = null;
    };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
    el.addEventListener('wheel', (e) => { e.preventDefault(); g.arreter(); const [x, y] = pos(e); g.poserCamera(); g.zoomer(Math.exp(borne(e.deltaY, -120, 120) * (e.ctrlKey ? 0.01 : 0.0021)), x, y); this.surPrise?.(); }, { passive: false });
    el.addEventListener('keydown', (e) => { const q = echelle() * 60, m = { ArrowLeft: [-q, 0], ArrowRight: [q, 0], ArrowUp: [0, q], ArrowDown: [0, -q] }[e.key]; if (m) { g.tourner(...m); e.preventDefault(); } else if (e.key === '+' || e.key === '=') g.zoomer(0.8); else if (e.key === '-') g.zoomer(1.25); else return; this.surPrise?.(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

// Petites aides : création d'éléments, stockage, graphiques.
export const $ = (id) => document.getElementById(id);
// h('div.classe', { onclick }, enfants…) ; les textes passent toujours par des nœuds de texte.
export function h(nom, props, ...enfants) {
  const [balise, ...classes] = nom.split('.'), e = document.createElement(balise || 'div');
  if (classes.length) e.className = classes.join(' ');
  if (props !== null && props !== undefined && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { enfants.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on') || k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden') e[k] = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...enfants.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  if (balise === 'button' && !e.type) e.type = 'button';
  if (balise === 'button') e.type = props?.type || 'button';
  return e;
}
const PREFIXE = 'gabarit-';
export const garde = {
  lire(k, defaut) { try { const v = JSON.parse(localStorage.getItem(PREFIXE + k)); return v ?? defaut; } catch { return defaut; } },
  ecrire(k, v) { try { localStorage.setItem(PREFIXE + k, JSON.stringify(v)); return true; } catch { return false; } },
  retirer(k) { try { localStorage.removeItem(PREFIXE + k); } catch {} },
  tout() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PREFIXE)) o[k.slice(PREFIXE.length)] = JSON.parse(localStorage.getItem(k)); } } catch {} return o; },
};
export const nombre = (v, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '–' : v.toLocaleString('fr-FR', { maximumFractionDigits: d }));
export const signe = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${nombre(Math.abs(v), d)}`;
export const dateTexte = (d, long) => { const x = typeof d === 'string' ? new Date(`${d}T12:00`) : new Date(d); return x.toLocaleDateString('fr-FR', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
export function segments(items, actif, choisir, nom) {
  return h('div.seg', { role: 'group', 'aria-label': nom }, items.map(([v, t]) => h('button', { 'aria-pressed': String(v === actif), onclick: (e) => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); choisir(v); } }, t)));
}
const NS = 'http://www.w3.org/2000/svg', svg = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t !== undefined) e.textContent = t; return e; };
// Courbe : points [{ d, v }], cible facultative.
export function courbe(points, { unite = '', cible, haut = 150 } = {}) {
  const boite = h('div.courbe', { tabindex: 0, role: 'img', 'aria-label': points.map((p) => `${dateTexte(p.d)} : ${nombre(p.v)} ${unite}`).join(', ') });
  const dessin = () => {
    const w = boite.clientWidth;
    if (!w) return;
    const vs = points.map((p) => p.v).concat(cible ? [cible] : []), mn = Math.min(...vs), mx = Math.max(...vs), pad = Math.max((mx - mn) * 0.15, 0.5), a = mn - pad, b = mx + pad, t = points.map((p) => +new Date(p.d)), t0 = t[0], t1 = t.at(-1) || t0;
    const g = 8, dr = 44, x = (v) => g + ((w - g - dr) * (t1 === t0 ? 0.5 : (v - t0) / (t1 - t0))), y = (v) => 10 + (haut - 36) * (1 - (v - a) / (b - a)), s = svg('svg', { width: w, height: haut });
    for (const v of [mn, mx]) s.append(svg('line', { x1: g, x2: w - dr, y1: y(v), y2: y(v), stroke: 'var(--trait)' }));
    if (cible) s.append(svg('line', { x1: g, x2: w - dr, y1: y(cible), y2: y(cible), stroke: 'var(--encre)', 'stroke-dasharray': '4 4' }), svg('text', { x: w - dr + 6, y: y(cible) + 4, class: 'ax' }, nombre(cible)));
    if (points.length > 1) s.append(svg('polyline', { points: points.map((p, i) => `${x(t[i])},${y(p.v)}`).join(' '), fill: 'none', stroke: 'var(--encre)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
    points.forEach((p, i) => { if (points.length < 25 || i === points.length - 1) s.append(svg('circle', { cx: x(t[i]), cy: y(p.v), r: i === points.length - 1 ? 6 : 3.5, fill: i === points.length - 1 ? 'var(--jaune)' : 'var(--encre)', stroke: 'var(--encre)', 'stroke-width': 2 })); });
    const der = points.at(-1);
    if (!cible || Math.abs(y(cible) - y(der.v)) > 14) s.append(svg('text', { x: w - dr + 6, y: y(der.v) + 4, class: 'ax fort' }, nombre(der.v)));
    s.append(svg('text', { x: g, y: haut - 6, class: 'ax' }, dateTexte(points[0].d)));
    if (points.length > 1) s.append(svg('text', { x: w - dr, y: haut - 6, class: 'ax', 'text-anchor': 'end' }, dateTexte(der.d)));
    boite.replaceChildren(s);
  };
  new ResizeObserver(dessin).observe(boite);
  return boite;
}
let audio = null;
export function bip(f = 880, ms = 120) { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.18, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + ms / 1000); } catch {} }
export function dire(texte) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(texte); u.lang = 'fr-FR'; speechSynthesis.speak(u); } catch {} }
export function telecharger(nom, texte, type = 'application/json') { const a = h('a', { href: URL.createObjectURL(new Blob([texte], { type })), download: nom }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

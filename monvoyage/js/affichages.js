// Choisir ce qu'on voit sur le globe : style, calques, couleurs des pays.
import { h, interrupteur, decalage, heureA } from './dom.js';
import { declarer, montrer, peindre, globe, calque, modifierGlobe, rafraichir, dire } from './app.js';
import { monde } from './villes.js';
import { STYLES } from './globe.js';
import * as S from './services.js';
import { D, sauver, depuis } from './donnees.js';
import { phase } from './modele.js';

const PASTEL = ['#f7cda9', '#cfe4b5', '#f6e39f', '#f3bdb6', '#c6d9ef', '#dccdea', '#b9dfd4'], VIDE = '#e9eef0';
const GRIS = '#c9d3d6', DEC = ['#7a3fa0', '#9a5fc0', '#b98cd8', '#d6bdea', '#ffd9cc', '#ffb39e', '#ff8d6e', '#f2643c', '#c9431d'];
export const visites = () => new Set([...D.visites, ...D.voyages.filter((v) => ['apres', 'pendant'].includes(phase(v))).flatMap((v) => v.etapes.map((e) => e.pays))]);
/* Thèmes : une couleur par pays, et la légende qui va avec */
const THEMES = {
  aucun: { nom: 'Aucune' },
  visites: { nom: 'Pays visités', faire: () => { const s = visites(), futur = new Set(D.voyages.filter((v) => ['avant', 'libre'].includes(phase(v))).flatMap((v) => v.etapes.map((e) => e.pays))), t = { _: GRIS }; for (const c of futur) t[c] = '#ffcf9e'; for (const c of s) t[c] = '#ff6a45'; return { t, l: [['#ff6a45', s.size > 1 ? `${s.size} pays visités` : `${s.size} pays visité`], futur.size ? ['#ffcf9e', 'Bientôt'] : null] }; } },
  decalage: { nom: 'Décalage horaire', faire: () => { const m = depuis(), tz = m?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone, moi = decalage(tz), t = { _: GRIS }; for (const c in monde.pays) { const z = monde.pays[c].z?.[0]; if (!z) continue; const d = decalage(z) - moi; t[c] = Math.abs(d) < 0.01 ? '#7fd0c0' : DEC[d < 0 ? Math.max(0, 3 - Math.floor((Math.abs(d) - 0.01) / 3)) : Math.min(8, 4 + Math.floor((d - 0.01) / 3))]; } return { t, titre: `Heure de la capitale, comparée à ${m?.nom || 'ici'}`, l: [['#7fd0c0', 'Même heure'], [DEC[3], '−1 à −3 h'], [DEC[1], '−7 à −9 h'], [DEC[4], '+1 à +3 h'], [DEC[7], '+10 h et plus']] }; } },
  monnaie: { nom: 'Monnaie', faire: () => { const t = { _: GRIS }, g = { EUR: '#3f8fd0', USD: '#5aa469', XOF: '#f2a900', XAF: '#f2a900', GBP: '#c0567a', AUD: '#8a6fd0' }; for (const c in monde.pays) { const m = monde.pays[c].m || []; const k = Object.keys(g).find((x) => m.includes(x)); if (k) t[c] = g[k]; } return { t, l: [[g.EUR, 'Euro'], [g.USD, 'Dollar américain'], [g.XOF, 'Franc CFA'], [g.GBP, 'Livre sterling'], [g.AUD, 'Dollar australien'], [GRIS, 'Une autre monnaie']] }; } },
  francais: { nom: 'On y parle français', faire: () => { const t = { _: GRIS }; let n = 0; for (const c in monde.pays) if (monde.pays[c].l?.includes('fra')) { t[c] = '#3f6fe0'; n++; } return { t, l: [['#3f6fe0', `Français langue officielle (${n} pays et territoires)`]] }; } },
  gauche: { nom: 'On roule à gauche', faire: () => { const t = { _: GRIS }; for (const c in monde.pays) if (monde.pays[c].g) t[c] = '#f2a900'; return { t, l: [['#f2a900', 'À gauche'], [GRIS, 'À droite']] }; } },
};
export function appliquerTheme(ms = 350) {
  const r = D.reglages, th = THEMES[r.theme] || THEMES.aucun, q = th.faire?.(), zone = document.getElementById('legende');
  const couleurs = q ? q.t : r.style === 'politique' ? Object.fromEntries([['_', VIDE], ...Object.entries(monde.pays).map(([c, p]) => [c, PASTEL[p.t % 7]])]) : null;
  zone.replaceChildren(...(q ? [h('div', h('b', q.titre || th.nom), h('div.rangs', q.l.filter(Boolean).map(([c, t]) => h('span', h('i', { style: `--c:${c}` }), t))))] : []));
  globe.mettreTheme(couleurs).then(() => globe.mettreStyle(r.style, ms)); if (!couleurs || r.style !== globe.style) globe.mettreStyle(r.style, ms); temperatures();
}
/* Températures du moment dans les grandes villes */
let grandes = null;
async function temperatures() { if (!D.reglages.temp) { calque.temps = null; globe.sale = true; return; } grandes ??= [...monde.villes].sort((a, b) => b[4] + (b[5] ? 0.9 : 0) - a[4] - (a[5] ? 0.9 : 0)).slice(0, 120); try { const { v } = await S.temperatures(grandes); calque.temps = new Map(grandes.map((q, i) => [q[0], v[i]])); } catch (e) { calque.temps = null; D.reglages.temp = 0; sauver('reglages'); dire(S.direErreur(e)); } globe.sale = true; }

function affichages(_, garder) {
  const r = D.reglages, v = r.voir, maj = () => { sauver('reglages'); modifierGlobe(); globe.mettreStyle(r.style, 250); peindre(); }, bas = (k, t, sous) => interrupteur(t, !!v[k], (on) => { v[k] = on ? 1 : 0; maj(); }, sous), reg = (k, t, sous, f) => interrupteur(t, !!r[k], (on) => { r[k] = on ? 1 : 0; maj(); f?.(); }, sous);
  montrer({ garder, titre: 'Affichages', pos: 'mi', corps: [
    h('div.styles', { role: 'group', 'aria-label': 'Style du globe' }, Object.entries(STYLES).map(([k, s]) => h('button', { 'aria-pressed': String(r.style === k), onclick: (e) => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); r.style = k; sauver('reglages'); appliquerTheme(450); } }, h(`span.apercu.s-${k}`, { 'aria-hidden': 'true' }), h('b', s.nom)))),
    h('section.section', h('h2', 'Colorer les pays'), h('div.puces', Object.entries(THEMES).map(([k, t]) => h('button.puce', { 'aria-pressed': String(r.theme === k), onclick: () => { r.theme = k; sauver('reglages'); appliquerTheme(); rafraichir(); } }, t.nom)))),
    h('section.section', h('h2', 'Sur le globe'), h('div.interrupteurs', bas('trajets', 'Mon voyage', 'Étapes et trajets'), bas('monuments', 'Monuments en 3D'), bas('pays', 'Noms des pays'), bas('villes', 'Villes et lieux connus'), bas('photos', 'Mes photos'), bas('nuages', 'Nuages', 'Un décor, pas la météo'), reg('jour', 'Jour et nuit en direct', `Il est ${heureA(Intl.DateTimeFormat().resolvedOptions().timeZone)} ici`), reg('temp', 'Températures du moment', '120 grandes villes, avec du réseau', temperatures), reg('front', 'Frontières'), reg('quad', 'Quadrillage'), reg('tourne', 'Rotation automatique'))),
    h('p.source', 'Images de la Terre : NASA. Contours : Natural Earth ; ils montrent la situation de fait et ne valent pas prise de position. Villes : GeoNames.')] });
}
declarer({ affichages });

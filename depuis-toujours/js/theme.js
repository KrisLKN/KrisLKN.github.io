// Un thème depuis toujours : on suit son évolution étape par étape, la Terre vole d'un lieu à l'autre et la courbe avance.
// Pour ajouter un thème, on ajoute un fichier dans themes/ : rien ne change ici.
import * as M from './moteur.js';
import * as Monde from './monde.js';
import * as Noms from './noms.js';
import * as Fiche from './fiche.js';
import { glisse, tenue } from './gestes.js';
import { $, borne, lerp, doux, etat, dit, nombre, dateEcrite, el, donnees } from './outils.js';

const boite = $('#theme'), bas = el('div', { id: 'theme-bas' }); boite.append(bas); const T0 = 7; // secondes par étape
let liste = null, id = null, E = [], k = 0, suit = false, temps = 0, vol = null, depuis = 0, annee = -300000, vises = new Set(); const oeil = { lat: 20, lon: 10, altitude: 14000, inclinaison: 0, azimut: 0 };
const L = () => (etat.langue === 'fr' ? 'fr' : 'en'), th = () => liste.find((t) => t.id === id);

/* ---------- Choisir un thème ---------- */
function ecrireChoix() {
  bas.className = 'choix'; bas.replaceChildren(el('h2', {}, dit(['Quel thème ?', 'Which theme?'])), el('p', {}, dit(['Suis un sujet du début à aujourd\'hui. De nouveaux thèmes arrivent un par un.', 'Follow one subject from its start to today. New themes arrive one by one.'])), el('div', { class: 'themes' }, liste.map((t) => el('button', { type: 'button', class: 'porte grande', onclick: () => globalThis.film.ouvrir(`#/theme/${t.id}`) }, el('b', {}, t[L()][0]), el('small', {}, `${t[L()][1]}, ${t.n} ${dit(['étapes', 'steps'])}`)))));
}

/* ---------- La courbe : une étape, un point ; échelle qui multiplie par dix ---------- */
const NS = 'http://www.w3.org/2000/svg', svg = (n, a) => { const e = document.createElementNS(NS, n); for (const x in a) e.setAttribute(x, a[x]); return e; };
function courbe() {
  const W = Math.max(280, bas.clientWidth - 32), H = 104, g = 44, vs = E.map((e) => e.v).filter(Boolean), a = Math.floor(Math.log10(Math.min(...vs))), b = Math.ceil(Math.log10(Math.max(...vs))), X = (i) => g + 8 + i * (W - g - 18) / (E.length - 1), Y = (v) => H - 14 - (Math.log10(v) - a) / (b - a) * (H - 30), s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'progres', role: 'img', 'aria-label': th()[L()][2] });
  for (let i = a; i <= b; i++) { s.append(svg('line', { x1: g, x2: W, y1: Y(10 ** i), y2: Y(10 ** i), class: 'grille' })); const t = svg('text', { x: g - 5, y: Y(10 ** i) + 4 }); t.textContent = nombre(10 ** i); if (b - a < 4 || (i - a) % 2 === 0) s.append(t); }
  // Le trait plein suit la plus grande vitesse atteinte jusque-là
  let max = null, d = ''; E.slice(0, k + 1).forEach((e, i) => { if (e.v && (max == null || e.v > max)) { d += max == null ? `M${X(i)},${Y(e.v)}` : `L${X(i)},${Y(max)}L${X(i)},${Y(e.v)}`; max = e.v; } else if (max != null) d += `L${X(i)},${Y(max)}`; }); s.append(svg('path', { d, class: 'record' }));
  E.forEach((e, i) => { const y = e.v ? Y(e.v) : H - 8, c = svg('circle', { cx: X(i), cy: y, r: i === k ? 7 : e.v ? 4.5 : 3, class: (i === k ? 'ici' : i < k ? 'passe' : 'futur') + (e.v ? '' : ' sans') }), z = svg('rect', { x: X(i) - (W - g) / E.length / 2, y: 0, width: (W - g) / E.length, height: H, fill: 'transparent' }); z.style.cursor = 'pointer'; z.onclick = () => aller(i, true); s.append(c, z); }); return s;
}
const fleche = (d, nom, f, off) => { const b = el('button', { type: 'button', 'aria-label': nom, onclick: f, class: 'fleche' }); b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; b.disabled = off; return b; };
function ecrire() {
  const e = E[k], [titre, texte, lieu, mesure] = e[L()], t = th()[L()]; bas.className = ''; const lire = el('button', { type: 'button', class: 'rond', 'aria-label': suit ? dit(['Arrêter', 'Stop']) : dit(['Suivre tout seul', 'Play']), onclick: () => suivre(!suit) }); lire.innerHTML = '<svg viewBox="0 0 24 24"><path class="l" d="M8 5.2v13.6L19 12z"/><path class="p" d="M8 5v14M16 5v14"/></svg>';
  bas.replaceChildren(el('div', { class: 'theme-tete' }, el('p', { class: 'date-theme' }, dateEcrite(e.an)), el('p', { class: 'compte-theme' }, `${k + 1} / ${E.length}`)), el('h2', {}, titre), el('p', { class: 'texte' }, texte), el('p', { class: 'mesure' }, mesure || '\u00a0'),
    el('div', { class: 'legende-courbe' }, el('span', {}, t[2]), el('button', { type: 'button', class: 'lien', onclick: expliquer }, dit(['Lire ce graphique', 'Read this chart']))), courbe(), el('div', { class: 'barre-theme' }, fleche('M15 5l-7 7 7 7', dit(['Étape précédente', 'Previous step']), () => aller(k - 1, true), k === 0), lire, fleche('M9 5l7 7-7 7', dit(['Étape suivante', 'Next step']), () => aller(k + 1, true), k === E.length - 1), el('p', { class: 'petit' }, `${lieu}. `, el('a', { href: e.s[1], target: '_blank', rel: 'noopener' }, dit(['Source', 'Source'])))));
}
const expliquer = () => { const t = th()[L()]; suivre(false); Fiche.montrer([el('h2', {}, t[2]), el('p', {}, t[3]), el('p', {}, dit(['Le trait plein suit la plus grande valeur atteinte jusque-là.', 'The solid line follows the highest value reached so far.'])), el('div', { class: 'liens' }, Fiche.bouton(dit(['Compris', 'Got it']), Fiche.fermer, true))]); };
function suivre(v) { suit = v; temps = 0; if (v && k === E.length - 1) return aller(0, false); bas.classList.toggle('joue', v); document.body.classList.toggle('suit', v); const b = bas.querySelector('.rond'); b?.setAttribute('aria-label', v ? dit(['Arrêter', 'Stop']) : dit(['Suivre tout seul', 'Play'])); }
export function aller(i, main) {
  if (i < 0 || i >= E.length) return; if (main) suit = false; k = i; temps = 0; const e = E[i], a = { ...oeil }, b = { lat: e.lat, lon: e.lon, altitude: e.altitude * (M.W < M.H ? 1.15 : 1), inclinaison: 52, azimut: 0 }; b.lat -= 0; vol = { a, b, u: 0, d: 2.3, bond: M.bondEntre(a, b, .8), an: annee }; depuis = 0; history.replaceState(null, '', `#/theme/${id}/${i + 1}`); ecrire(); document.body.classList.toggle('suit', suit); M.preparer(Monde.epoqueDe(E[Math.min(E.length - 1, i + 1)].an).matiere);
}

/* ---------- L'écran ---------- */
export async function entrer({ quoi, suite }) {
  await Promise.all([Monde.chargerEtats(), donnees('themes/themes.json').then((x) => { liste = x; })]); suit = false; const t = liste.find((x) => x.id === quoi); if (!t) { id = null; E = []; ecrireChoix(); return; } if (id !== t.id) { id = t.id; E = await donnees(`themes/${t.id}.json`); annee = E[0].an; } for (const ep of Monde.EPOQUES) document.fonts.load(`24px ${ep.matiere}`).catch(() => {}); aller(borne((+suite || 1) - 1, 0, E.length - 1), false);
}
export function sortir() { suit = false; id = null; Noms.effacer(); Fiche.fermer(); document.body.classList.remove('suit'); }
export const prendre = () => { vol = null; if (suit) suivre(false); return oeil; };
export function avancer(dt) {
  if (!liste) return null; const X = globalThis.film.Explorer, large = M.W > 900; X.viseCadre(large ? -.17 : 0, large ? -.06 : (bas.offsetHeight - 70) / 2 / M.H - (id ? .055 : 0), dt); if (!id || !E.length) { if (!glisse(oeil, dt) && !tenue()) oeil.lon += dt * 2.4; oeil.inclinaison = lerp(oeil.inclinaison, 0, Math.min(1, dt * 3)); oeil.altitude = lerp(oeil.altitude, large ? 12000 : 17000, Math.min(1, dt * 3)); return Monde.terreDe(-300000, oeil, dt); }
  const e = E[k]; if (vol) { vol.u = Math.min(1, vol.u + dt / vol.d); const u = doux(0, 1, vol.u), o = M.entre(vol.a, vol.b, u, vol.bond); Object.assign(oeil, M.versLieu(o.P), { altitude: o.altitude, inclinaison: o.inclinaison, azimut: o.azimut }); const f = (x) => (x < -20000 ? x : x), v = lerp(f(vol.an), f(e.an), u); annee = vol.u >= 1 ? e.an : Math.round(v) || 1; if (vol.u >= 1) vol = null; } else { depuis += dt; annee = e.an; if (!glisse(oeil, dt) && !tenue()) oeil.azimut += dt * 1.6; if (suit) { temps += dt; if (temps > T0) { if (k < E.length - 1) aller(k + 1, false); else suivre(false); } } }
  const t = Monde.terreDe(borne(annee, -4540e6, 2026), oeil, dt), mat = Monde.epoqueDe(e.an).matiere; t.m = { type: 'plan' }; t.u = vol ? borne((vol.u - .72) / .28, 0, 1) * .3 : borne(.3 + depuis * .1, 0, .7); t.p = { id: `theme-${id}-${k}`, objet: e.objet, matiere: mat, angle: e.objet === 'roue' ? .25 : .82, lieux: [{ lat: e.lat, lon: e.lon }] }; return t;
}
export function apres(e, dt) {
  const c = getComputedStyle(document.body), encre = c.getPropertyValue('--encre').trim(), voile = c.getPropertyValue('--voile').trim(), l = []; if (id && E[k] && !vol) { const q = E[k], [x, y, vu] = M.ecran(M.vecteur(q.lat, q.lon)), t = q[L()][2].split(',')[0]; if (vu) l.push({ cle: 'lieu' + k, x, y: y + 30, f: 14.5, lignes: [t], w: Noms.largeur(t, 'Texte'), police: 'Texte' }); }
  const av = id && k > 0 && vol ? [E[k - 1], E[k]] : null; Noms.dessiner(l, [2, 60, M.W - 2, M.H], dt, encre, voile, av);
}
export const langue = () => { if (etat.mode !== 'theme' || !liste) return; if (id) ecrire(); else ecrireChoix(); }; export const habiller = () => {};
export function touche(ev) { if (ev.key === 'ArrowRight') aller(k + 1, true); else if (ev.key === 'ArrowLeft') aller(k - 1, true); else if (ev.code === 'Space') { ev.preventDefault(); suivre(!suit); } }
// Un geste rapide de côté sur le texte change d'étape
let x0 = null; bas.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true }); bas.addEventListener('touchend', (e) => { if (!x0 || !id) return; const dx = e.changedTouches[0].clientX - x0[0], dy = e.changedTouches[0].clientY - x0[1]; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) aller(k + (dx < 0 ? 1 : -1), true); x0 = null; }, { passive: true });
addEventListener('resize', () => { if (etat.mode === 'theme' && id) ecrire(); });

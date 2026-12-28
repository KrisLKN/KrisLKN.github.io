// Le chef d'orchestre : les écrans, les adresses, la langue et la boucle d'images.
import * as M from './moteur.js';
import * as Film from './film.js';
import * as Monde from './monde.js';
import * as Explorer from './explorer.js';
import * as Frise from './frise.js';
import * as Pays from './pays.js';
import * as Recit from './recit.js';
import * as Vie from './vie.js';
import * as Jeu from './jeu.js';
import * as Theme from './theme.js';
import * as Questions from './questions.js';
import * as Son from './son.js';
import * as Fiche from './fiche.js';
import * as Noms from './noms.js';
import { main } from './gestes.js';
import { $, $$, borne, doux, etat, dit, el, dateEcrite, retenir, memoire } from './outils.js';
const { F } = Film;

/* ---------- L'accueil : la Terre en magma, qui tourne ---------- */
const Accueil = {
  oeil: { lat: 12, lon: -30, altitude: 11500, inclinaison: 0, azimut: 0 },
  avancer(dt) { this.oeil.lon += dt * 2.2; const p = M.W < M.H; Explorer.viseCadre(p ? 0 : .20, p ? .215 : 0, dt); return Monde.terreDe(-4400e6, { ...this.oeil, altitude: p ? 14500 : 11000 }, dt); },
  prendre() { return this.oeil; },
};
const ECRANS = {
  accueil: Accueil,
  film: { avancer: (dt) => { Explorer.viseCadre(M.W > 900 ? .16 : 0, 0, dt); return Film.avancer(dt); }, apres: (e) => { Film.textes(e); Film.majFrise(); }, prendre: () => { Film.prendre(); return etat.libre; }, touche: Film.touche, toucher: () => $('#lire').click(), sortir: () => { Film.lire(false); etat.libre = etat.retour = null; document.body.classList.remove('libre', 'attend'); } },
  explorer: Explorer,
  frise: Frise,
  pays: Pays,
  jeu: Jeu,
  theme: Theme,
};
export let ecran = ECRANS.accueil; let derniere = null, transit = null;
main.prendre = () => ecran.prendre?.(); main.toucher = (x, y) => ecran.toucher?.(x, y);

/* ---------- Changer d'écran ---------- */
export async function aller(mode, quoi = {}) {
  if (!ECRANS[mode]) return; const avant = etat.mode, change = avant !== mode; if ($('#menu').open) $('#menu').close(); if ($('#question').open) $('#question').close();
  if (change) { ecran.sortir?.(); etat.mode = mode; document.body.dataset.mode = mode; ecran = ECRANS[mode]; if (derniere) { transit = { de: derniere, u: 0 }; } if (mode !== 'film') Monde.remettre(derniere ? (derniere.vers && derniere.masque > .5 ? derniere.vers : derniere.mat) : undefined); }
  try { await ecran.entrer?.(quoi); } catch (x) { console.warn(mode, x); } if (change && mode === 'film') Film.oublier();
}
// Les adresses : #/an/1492, #/pays/FR, #/frise, #/jeu, #chapitre-4, #plan-04-7
export function lireAdresse() {
  const h = decodeURIComponent(location.hash); let m;
  if ((m = h.match(/^#\/an\/(-?\d+)$/))) { const plus = suite2; suite2 = null; return aller('explorer', { an: borne(+m[1] || 1, -4540e6, 2026), ...plus }); }
  if ((m = h.match(/^#\/(pays|frise|jeu|theme)(?:\/([\w-]+))?(?:\/(\d+|film|vie(?:-[a-z0-9]+)?))?/)) && ECRANS[m[1]]) return aller(m[1], { quoi: m[2], suite: m[3] });
  if ((m = h.match(/^#chapitre-(\d+)/)) && F.chapitres[m[1] - 1]) { Film.aller(F.chapitres[m[1] - 1].debut); return partirFilm(); }
  if ((m = h.match(/^#plan-(\d\d-\d+)/))) { const p = Film.plans.find((x) => x.id === m[1]); if (p) { Film.aller(p.debut); return partirFilm(); } }
  return aller('accueil');
}
export const partirFilm = () => aller('film').then(() => Film.lire(true));
addEventListener('hashchange', () => { if (!muet) lireAdresse(); muet = false; }); let muet = false;
// Ce qu'il faut montrer en arrivant : un État, un lieu
let suite2 = null; export const ouvrirAn = (an, plus) => { suite2 = plus; ouvrir(`#/an/${an}`); };
export const ouvrir = (h) => { if (location.hash === h) lireAdresse(); else location.hash = h; };

/* ---------- Langue ---------- */
export function ecrireLangue() {
  document.documentElement.lang = etat.langue; const l = $('#langue'); l.textContent = etat.langue === 'fr' ? 'EN' : 'FR'; l.setAttribute('aria-label', etat.langue === 'fr' ? 'English' : 'Français'); for (const x of $$('[data-fr]')) x.textContent = x.dataset[etat.langue]; for (const x of $$('[data-aide]')) x.setAttribute('aria-label', x.dataset.aide.split('|')[etat.langue === 'fr' ? 0 : 1]);
  $('#marque').setAttribute('aria-label', 'Menu'); if (Film.reprise) { const d = $('#demarrer'); d.lastElementChild.textContent = dit([`Reprendre au chapitre ${Film.reprise.chapitre + 1} : `, `Resume at chapter ${Film.reprise.chapitre + 1}: `]) + F.chapitres[Film.reprise.chapitre].titre[etat.langue]; }
  Film.ecrireVitesse(); Film.oublier(); Explorer.langue(); for (const e of Object.values(ECRANS)) if (e !== Explorer) e.langue?.(); Questions.langue(); Son.langue(); remplirMenu();
}
$('#langue').onclick = () => { etat.langue = etat.langue === 'fr' ? 'en' : 'fr'; retenir({ langue: etat.langue }); Fiche.fermer(); ecrireLangue(); };

/* ---------- Menu ---------- */
const LIEUX = [['accueil', '#/', ["L'accueil", 'Home'], ['', '']], ['film', '#chapitre-1', ['Le film', 'The film'], ['16 minutes', '16 minutes']], ['explorer', '#/an/1492', ['Explorer la Terre', 'Explore the Earth'], ['à toutes les dates', 'at any date']], ['pays', '#/pays', ['Un pays', 'A country'], ['depuis toujours', 'since forever']], ['theme', '#/theme', ['Un thème', 'A theme'], ['étape par étape', 'step by step']], ['frise', '#/frise', ['La frise', 'The river'], ["5 400 ans d'États", '5,400 years of states']], ['jeu', '#/jeu', ['Le jeu', 'The game'], ['où, quand, qui', 'where, when, who']]];
function remplirMenu() {
  $('#lieuxDuSite').replaceChildren(...LIEUX.filter(([id]) => ECRANS[id]).map(([id, h, nom, note]) => el('button', { type: 'button', onclick: () => (id === 'film' ? partirFilm() : ouvrir(h)), 'aria-current': etat.mode === id ? 'page' : null }, dit(nom), el('small', {}, dit(note)))));
  $('#chapitres').replaceChildren(...F.chapitres.map((c, k) => { const b = el('button', { type: 'button', class: 'chapitre' + (M.DECOR[c.matiere].clair ? ' clair' : ''), onclick: () => { Film.aller(c.debut); partirFilm(); }, 'aria-current': etat.mode === 'film' && Film.chapitreIci() === k ? 'true' : null }, el('b', { style: { fontFamily: `${c.matiere}, serif` } }, `${k + 1}. ${c.titre[etat.langue]}`), el('small', {}, periode(c.periode))); b.style.setProperty('--fond', M.DECOR[c.matiere].fond[0]); b.style.backgroundImage = `linear-gradient(90deg, ${M.DECOR[c.matiere].fond[0]} 58%, transparent 88%), url(./donnees/bande_${c.id}.webp?v=6)`; return b; }));
}
import { entreDeux } from './outils.js';
const periode = ([a, b]) => entreDeux(a, b);
const menu = $('#menu'); $('#marque').onclick = () => { remplirMenu(); menu.showModal(); menu.scrollTop = 0; if (etat.joue) Film.lire(false); }; $('#menu .fermer').onclick = () => menu.close(); menu.addEventListener('click', (e) => { if (e.target === menu) menu.close(); });
$('#demander').onclick = $('#chercher').onclick = () => { if (etat.joue) Film.lire(false); Questions.ouvrir(); };
$('#voirSources').onclick = () => { remplirMenu(); menu.showModal(); $('#sources').scrollIntoView(); };
$('#demarrer').onclick = () => { if (Film.reprise && etat.t === 0) Film.aller(Film.reprise.debut); partirFilm(); }; $('#depart').onclick = () => { Film.aller(0); partirFilm(); }; if (Film.reprise) $('#depart').hidden = false;
for (const b of $$('[data-va]')) b.onclick = () => ouvrir(b.dataset.va);
const plein = $('#plein'); if (document.documentElement.requestFullscreen) { plein.hidden = false; plein.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }
addEventListener('keydown', (e) => { if (menu.open || $('#question').open || /INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; if (e.target.tagName === 'BUTTON' && e.code === 'Space') return; ecran.touche?.(e); });

/* ---------- La boucle ---------- */
function apparence(e) { const mat = e.vers && e.masque > .5 ? e.vers : e.mat, b = document.body; const s = !!(M.DECOR[mat].clair || (e.espace || 0) > .5); if (b.dataset.matiere === mat && b.classList.contains('sombre') === s) return; b.dataset.matiere = mat; b.classList.toggle('sombre', s); Son.suivre(mat); ecran.habiller?.(); }
let avantH = 0;
export function image1(dt) {
  M.U.uT.value += dt; let e = ecran.avancer(dt); if (!e) return; if (transit) { transit.u = Math.min(1, transit.u + dt / 1.3); e = Monde.fondre(transit.de, e, transit.u); if (transit.u >= 1) transit = null; }
  derniere = e; M.rendre(e); apparence(e); ecran.apres?.(e, dt);
}
function boucle(h) { if (etat.fige) { avantH = h; return requestAnimationFrame(boucle); } const dt = Math.min(.1, (h - avantH) / 1000); avantH = h; if (dt > 0) { image1(dt); M.surveiller(dt); } requestAnimationFrame(boucle); }
const auxDimensions = () => { M.taille(); Noms.tailleNoms(); }; addEventListener('resize', auxDimensions); auxDimensions();

globalThis.film = { etat, F, ...Film, M, Monde, Explorer, Frise, Pays, Recit, Vie, Jeu, Theme, Questions, Son, Noms, aller, ouvrir, ouvrirAn, image1, get derniere() { return derniere; }, get total() { return Film.total; } };
document.fonts.addEventListener('loadingdone', () => ecran.habiller?.()); document.body.dataset.mode = 'accueil'; Monde.remettre('magma'); ecrireLangue();
await Promise.all([M.image('alt_540.webp').p, M.image('pente_540.webp').p, M.image('cote_540.webp').p, document.fonts.load('20px magma')]);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./hors-ligne.js').catch(() => {});
document.body.classList.remove('rate'); document.body.classList.add('pret'); for (const b of $$('#accueil button')) b.disabled = false; requestAnimationFrame((h) => { avantH = h; boucle(h); }); if (location.hash.length > 1) lireAdresse(); Film.precharger(0);

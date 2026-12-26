// La coquille : messages, fenêtres, plein écran, feuille qui glisse, onglets, retour. Elle ne sait rien du ciel.
import { $, h, ico } from './dom.js';

let minuterie = 0;
export function dire(texte, action, faire) { const b = h('div', h('span', texte), action ? h('button', { onclick: () => { $('annonce').replaceChildren(); faire(); } }, action) : null); $('annonce').replaceChildren(b); clearTimeout(minuterie); minuterie = setTimeout(() => { if (b.isConnected) $('annonce').replaceChildren(); }, action ? 7500 : 3600); }
export const taire = () => $('annonce').replaceChildren();
/* Fenêtre au-dessus de tout. Renvoie la fonction qui la ferme. */
let avantBoite = null, finBoite = null;
export function dialogue(titre, contenu, { fin } = {}) {
  if (!$('dialogue').hidden) fermerDialogue(); avantBoite = document.activeElement; finBoite = fin || null;
  const d = h('div', { role: 'dialog', 'aria-modal': 'true', 'aria-label': titre, tabindex: '-1' }, h('div.entre', h('h2', titre), h('button.carre', { 'aria-label': 'Fermer', onclick: () => fermerDialogue() }, ico('croix'))), contenu);
  $('dialogue').replaceChildren(d); $('dialogue').hidden = false; d.focus({ preventScroll: true }); return fermerDialogue;
}
export function fermerDialogue() { if ($('dialogue').hidden) return; $('dialogue').hidden = true; $('dialogue').replaceChildren(); const f = finBoite; finBoite = null; if (avantBoite?.isConnected) avantBoite.focus({ preventScroll: true }); f?.(); }
export const confirmer = (titre, texte, oui, faire, danger = true) => dialogue(titre, [h('p', texte), h('div.actions', h('button.btn', { onclick: () => fermerDialogue() }, 'Annuler'), h(`button.btn.${danger ? 'danger' : 'fort'}`, { onclick: () => { fermerDialogue(); faire(); } }, oui))]);
/* Écran entier : scènes en 3D. Le ciel se met en pause derrière. */
let finPlein = null;
export function pleinEcran(contenu, fin) { fermerPlein(); $('plein').replaceChildren(contenu); $('plein').hidden = false; finPlein = fin; return fermerPlein; }
export function fermerPlein() { if ($('plein').hidden) return; $('plein').hidden = true; $('plein').replaceChildren(); const f = finPlein; finPlein = null; f?.(); }
export const enPlein = () => !$('plein').hidden;

/* ---- Feuille : fermée, à mi-hauteur ou grande sur téléphone ; panneau sur le côté sinon ---- */
export const cote = () => innerWidth >= 900 || (innerWidth > innerHeight && innerHeight < 560 && innerWidth >= 640);
let pos = 'ferme', yFeuille = 0, dire1 = () => {}, cacher = 0;
export const suivreMarges = (f) => { dire1 = f; }; export const position = () => pos;
const hauteurs = () => { const H = $('feuille').offsetHeight, d = $('corps').lastElementChild, nat = d && !ecran().plein ? d.offsetTop + d.offsetHeight + 26 : H, haut = Math.max(0, H - nat); return { haut, mi: Math.max(haut, H - Math.round(innerHeight * 0.54)), ferme: H + 30 }; };
export function poser(p = pos) {
  pos = p; const f = $('feuille'), a = document.querySelector('.app'), c = cote(), ouverte = p !== 'ferme'; a.classList.toggle('cote', c); a.classList.toggle('ouverte', ouverte); clearTimeout(cacher);
  if (ouverte) f.hidden = false; else cacher = setTimeout(() => { if (pos === 'ferme') f.hidden = true; }, c ? 0 : 330);
  if (c) { f.style.translate = ''; dire1({ h: 0, b: 0, g: ouverte && !f.hidden ? f.offsetLeft + f.offsetWidth : $('onglets').offsetWidth, d: 0 }, ouverte); return; }
  const x = hauteurs(); yFeuille = x[p]; f.style.translate = `0 ${yFeuille}px`; f.classList.toggle('haute', p === 'haut'); dire1({ h: 60, b: $('onglets').offsetHeight + (ouverte ? f.offsetHeight - x[p === 'haut' ? 'mi' : p] : 96), g: 0, d: 0 }, ouverte);
}
export function glisser() {
  const f = $('feuille'), c = $('corps'); let g = null;
  const debut = (y, x, cible) => { g = { y, x, y0: yFeuille, t: performance.now(), corps: c.contains(cible), sens: null, vy: 0, py: y }; };
  const bouge = (y, x, e) => {
    if (!g || cote()) return; const dy = y - g.y, dx = x - g.x;
    if (!g.sens) { if (Math.hypot(dx, dy) < 6) return; if (Math.abs(dx) > Math.abs(dy)) { g.sens = 'non'; return; } g.sens = !g.corps || (pos === 'mi' && hauteurs().haut < hauteurs().mi - 2 && dy < 0) || (c.scrollTop <= 0 && dy > 0) ? 'feuille' : 'non'; if (g.sens === 'feuille') { f.classList.add('tire'); g.y = y; } }
    if (g.sens !== 'feuille') return; if (e.cancelable) e.preventDefault(); const a = hauteurs(), t = performance.now(); g.vy = 0.6 * g.vy + 0.4 * ((y - g.py) / Math.max(1, t - g.t)); g.t = t; g.py = y; yFeuille = Math.min(a.ferme, Math.max(a.haut, g.y0 + y - g.y)); f.style.translate = `0 ${yFeuille}px`;
  };
  const fin = () => { if (!g) return; const s = g.sens, v = g.vy; g = null; if (s !== 'feuille') return; f.classList.remove('tire'); const a = hauteurs(), vise = yFeuille + v * 180; if (vise > a.mi + (a.ferme - a.mi) * 0.42) { fermer(); return; } poser(Math.abs(a.haut - vise) <= Math.abs(a.mi - vise) ? 'haut' : 'mi'); };
  f.addEventListener('touchstart', (e) => { if (e.touches.length === 1 && !e.target.closest('input[type=range],.bande')) debut(e.touches[0].clientY, e.touches[0].clientX, e.target); }, { passive: true });
  f.addEventListener('touchmove', (e) => bouge(e.touches[0].clientY, e.touches[0].clientX, e), { passive: false }); f.addEventListener('touchend', fin); f.addEventListener('touchcancel', fin);
  const s = (e) => bouge(e.clientY, e.clientX, e), l = () => { fin(); removeEventListener('pointermove', s); removeEventListener('pointerup', l); };
  $('tete').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.target.closest('button,input')) return; debut(e.clientY, e.clientX, e.target); addEventListener('pointermove', s); addEventListener('pointerup', l); });
  c.addEventListener('wheel', (e) => { if (!cote() && pos === 'mi' && e.deltaY > 0) poser('haut'); }, { passive: true });
  f.addEventListener('focusin', (e) => { if (!cote() && pos === 'mi' && c.contains(e.target) && (e.target.matches('input:not([type=checkbox]):not([type=range]),textarea,select') || e.target.getBoundingClientRect().bottom > innerHeight - $('onglets').offsetHeight)) poser('haut'); });
}

/* ---- Écrans et retour ---- */
const ecrans = {}, ONGLETS = [['ciel', 'Ciel', 'viser'], ['soir', 'Ce soir', 'lune'], ['espace', 'Espace', 'planete'], ['jouer', 'Jouer', 'manette'], ['carnet', 'Carnet', 'carnet']]; export const declarer = (o) => Object.assign(ecrans, o);
let pile = [{ nom: 'ciel', onglet: 'ciel' }], sortie = [], change = () => {};
export const suivreEcran = (f) => { change = f; };
// Ce qu'un écran veut arrêter quand on le quitte (animation, minuterie, position).
export const enSortant = (f) => sortie.push(f);
const quitter = () => { const s = sortie; sortie = []; for (const f of s) try { f(); } catch (e) { console.error(e); } };
export const ecran = () => pile.at(-1);
export function montrer({ titre, sous, boutons, corps, pos: p, garder = false, plein = false }) {
  const e = ecran(), onglet = ONGLETS.some((x) => x[0] === e.nom), c = $('corps'), haut = c.scrollTop, avant = pile.length > 1 && pile.at(-2).nom !== 'ciel';
  $('tete').replaceChildren(...[avant ? h('button.carre', { 'aria-label': 'Retour', onclick: reculer }, ico('retour')) : null, h('div.large', h('h1', titre), sous ? h('p.sous', sous) : null), boutons, onglet ? null : h('button.carre', { 'aria-label': 'Fermer', onclick: fermer }, ico('croix'))].flat().filter(Boolean));
  $('feuille').hidden = false; /* visible d'abord : un élément caché ne défile pas */ c.replaceChildren(...[corps].flat(4).filter((x) => x !== null && x !== undefined && x !== false && x !== '')); c.scrollTop = garder ? haut : e.scroll || 0; if (!garder) e.scroll = 0;
  e.plein = plein; if (garder && pos !== 'ferme') { if (!cote()) poser(pos); } else { if (pos === 'ferme' && !cote()) { $('feuille').style.translate = `0 ${$('feuille').offsetHeight + 30}px`; void $('feuille').offsetWidth; } poser(e.pos || p || (onglet ? 'haut' : 'mi')); e.pos = null; }
}
function lancer(garder) { const e = ecran(); quitter(); for (const b of $('onglets').children) { if (b.dataset.k === e.onglet) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); } if (e.nom === 'ciel') { document.activeElement?.blur?.(); poser('ferme'); change(e); return; } const f = ecrans[e.nom]; if (!f) throw new Error(`écran ${e.nom}`); f(e.arg, garder); change(e); }
export function ouvrir(nom, arg) { const e = ecran(); e.scroll = $('corps').scrollTop; e.pos = pos === 'ferme' ? null : pos; pile.push({ nom, arg, onglet: e.onglet }); lancer(); }
// Depuis la barre du haut : l'écran s'ouvre au-dessus de l'onglet, sans empiler les précédents.
export function ouvrirSeul(nom, arg) { if (pile.length > 1) { pile = pile.slice(0, 1); } ouvrir(nom, arg); }
export function remplacer(nom, arg) { Object.assign(ecran(), { nom, arg, scroll: 0, pos: null }); lancer(); }
export const rafraichir = () => { if (ecran().nom !== 'ciel') lancer(true); };
export function aller(onglet, arg) { pile = [{ nom: onglet, arg, onglet }]; lancer(); }
export const fermer = () => aller('ciel');
export function reculer() {
  if (!$('dialogue').hidden) { fermerDialogue(); return true; } if (enPlein()) { fermerPlein(); return true; }
  if (pile.length > 1) { pile.pop(); lancer(); return true; } if (ecran().nom !== 'ciel') { aller('ciel'); return true; } return false;
}
// La touche « retour » du téléphone recule d'un écran au lieu de quitter la page.
let piege = false; const poserPiege = () => { if (!piege) { piege = true; history.pushState({ ciel: 1 }, ''); } };
addEventListener('popstate', () => { if (!piege) return; piege = false; if (reculer()) poserPiege(); else history.back(); }); addEventListener('pointerup', poserPiege);
addEventListener('keydown', (e) => { if (e.key === 'Escape') reculer(); });
$('dialogue').addEventListener('pointerdown', (e) => { if (e.target === $('dialogue')) fermerDialogue(); });
export function monterOnglets() { $('onglets').replaceChildren(...ONGLETS.map(([k, t, i]) => h('button', { 'data-k': k, 'aria-current': k === 'ciel' ? 'page' : null, onclick: () => { if (ecran().nom === k && k !== 'ciel' && !cote()) aller('ciel'); else aller(k); } }, ico(i), t))); }
export const attente = () => h('div.attente', { role: 'status', 'aria-label': 'Chargement' }, h('i'), h('i'), h('i'));
// Une rangée de liste : image, titre, détail, valeur à droite.
export const rang = (image, titre, detail, { bout, sousBout, faire, fleche = true } = {}) => h(faire ? 'button.rang' : 'div.rang', { onclick: faire }, image, h('span.large', h('b', titre), detail ? h('small', detail) : null), bout ? h('span.bout', bout, sousBout ? h('small', sousBout) : null) : null, faire && fleche ? ico('suite') : null);

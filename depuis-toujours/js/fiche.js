// La fiche : un panneau en bas sur téléphone, à droite sur ordinateur. Tous les textes y entrent comme du texte, jamais comme du code.
import { $, el, dit, etat } from './outils.js';

const boite = $('#fiche'); let auDepart = null;
export const ouverte = () => !boite.hidden;
export const croix = () => { const b = el('button', { type: 'button', class: 'fermer', 'aria-label': dit(['Fermer', 'Close']) }); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; return b; };
export function montrer(contenu, quandFerme) {
  const f = auDepart; auDepart = null; f?.(true); const x = croix(); x.onclick = () => fermer(); boite.replaceChildren(x, ...contenu.filter(Boolean)); boite.hidden = false; boite.scrollTop = 0; boite.style.animation = 'none'; void boite.offsetWidth; boite.style.animation = ''; auDepart = quandFerme; document.body.classList.add('fichee');
}
export function fermer() { if (boite.hidden) return; boite.hidden = true; document.body.classList.remove('fichee'); const f = auDepart; auDepart = null; f?.(false); }
export const hauteur = () => (boite.hidden ? 0 : boite.offsetHeight);

// Une liste de lignes à toucher : [gauche, nom, détail, action]
export const liste = (lignes) => el('ul', { class: 'liste' }, lignes.map(([gauche, nom, detail, action]) => el('li', {}, el('button', { type: 'button', onclick: action }, gauche && el('em', {}, gauche), el('span', {}, el('b', {}, nom), detail && el('small', {}, detail))))));
export const lien = (texte, adresse, fort) => el('a', { href: adresse, target: '_blank', rel: 'noopener', class: fort ? 'fort' : '' }, texte);
export const bouton = (texte, action, fort) => el('button', { type: 'button', onclick: action, class: fort ? 'fort' : '' }, texte);
export const wikipedia = (titre, langue = etat.langue) => `https://${langue}.wikipedia.org/wiki/${encodeURIComponent(titre.replace(/ /g, '_'))}`;

// Une petite courbe pleine, avec un repère à la date affichée
export function courbe(points, an, titre) {
  const W = 340, H = 74, a = points[0][0], b = points.at(-1)[0], max = Math.max(...points.map((p) => p[1])) || 1, X = (t) => (b === a ? W / 2 : (t - a) / (b - a) * (W - 4) + 2), Y = (v) => H - 4 - v / max * (H - 12);
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', titre); s.setAttribute('class', 'courbe');
  let d = `M${X(a)},${H}`; points.forEach(([t, v], i) => { if (i) d += `L${X(t).toFixed(1)},${Y(points[i - 1][1]).toFixed(1)}`; d += `L${X(t).toFixed(1)},${Y(v).toFixed(1)}`; }); d += `L${X(b)},${H}Z`;
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.append(p); if (an != null && an >= a && an <= b) { const l = document.createElementNS(ns, 'line'); for (const [k, v] of [['x1', X(an)], ['x2', X(an)], ['y1', 0], ['y2', H]]) l.setAttribute(k, v); s.append(l); } return s;
}

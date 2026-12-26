// Chercher un astre : tout est sur l'appareil.
import { h, ico } from './dom.js';
import { IDS } from './astres.js';
import { cat, C, choisir, viseur, V } from './ciel.js';
import { montrer, fermer, ouvrir, rang, cote } from './coquille.js';
import { miniature } from './vignettes.js';
import { phraseCourte, position, magDe } from './fiche.js';
const prendre = (o) => { if (cote()) { choisir(o); ouvrir('fiche', o); } else { fermer(); choisir(o); } };
const ligne = (o) => h('li', rang(miniature(cat, o), cat.nom(o), phraseCourte(o), { faire: () => prendre(o), fleche: false }));
const GROUPES = { planetes: ['Soleil, Lune, planètes', () => IDS.map((k) => ({ t: 'astre', k }))], constellations: ['Constellations', () => [...cat.constellations.keys()].map((k) => ({ t: 'const', k })).sort((a, b) => cat.nom(a).localeCompare(cat.nom(b), 'fr'))], etoiles: ['Étoiles', () => [...cat.noms].filter(([, x]) => x[0]).map(([k]) => ({ t: 'etoile', k })).sort((a, b) => cat.mag[a.k] - cat.mag[b.k]).slice(0, 80)], objets: ['Galaxies et amas', () => cat.objets.map((x, k) => ({ t: 'objet', k }))], figures: ['Figures connues', () => cat.figures.map((x, k) => ({ t: 'figure', k }))] };
// Ce qui est bien placé maintenant, du plus brillant au plus faible.
export function visibles(max = 10) { const l = [...IDS.filter((x) => x !== 'Sun' && x !== 'Uranus' && x !== 'Neptune').map((k) => ({ t: 'astre', k })), ...cat.constellations.map((c, k) => ({ t: 'const', k })).filter((o) => cat.constellations[o.k].facile === 1)]; return l.map((o) => [o, position(o)[1], o.t === 'astre' ? -20 : magDe(o)]).filter((x) => x[1] > 12).sort((a, b) => a[2] - b[2] || b[1] - a[1]).slice(0, max).map((x) => x[0]); }
export function ecranRecherche(arg = {}) {
  const res = h('ul.liste'), titre = h('h2', ''), groupes = h('div.puces', Object.entries(GROUPES).map(([k, [n]]) => h('button.puce', { 'aria-pressed': 'false', onclick: (e) => { const a = e.currentTarget.getAttribute('aria-pressed') === 'true'; for (const b of groupes.children) b.setAttribute('aria-pressed', 'false'); champ.value = ''; if (a) { accueil(); return; } e.currentTarget.setAttribute('aria-pressed', 'true'); titre.textContent = n; res.replaceChildren(...GROUPES[k][1]().map(ligne)); } }, n)));
  const accueil = () => { titre.textContent = V.altSoleil > -6 ? 'Au-dessus de l’horizon' : 'Bien placés maintenant'; res.replaceChildren(...visibles().map(ligne)); };
  const champ = h('input', { type: 'search', id: 'cherche', placeholder: 'Mars, Orion, Sirius, Andromède…', 'aria-label': 'Chercher dans le ciel', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', value: arg.q || '', oninput: () => { for (const b of groupes.children) b.setAttribute('aria-pressed', 'false'); const q = champ.value.trim(); if (!q) { accueil(); return; } const l = cat.chercher(q); titre.textContent = l.length ? 'Résultats' : 'Rien trouvé'; res.replaceChildren(...(l.length ? l.map(ligne) : [h('li', h('p.note', { style: 'padding:12px 0' }, 'Essaie un nom de planète, d’étoile ou de constellation, ou un numéro comme M31.'))])); }, onkeydown: (e) => { if (e.key === 'Enter') { const l = cat.chercher(champ.value.trim(), 1); if (l[0]) { champ.blur(); prendre(l[0]); } } } });
  montrer({ titre: viseur.actif ? 'Vers quoi te guider ?' : 'Chercher', pos: 'haut', plein: true, corps: [champ, groupes, h('div.section', titre, res)] }); accueil(); if (matchMedia('(pointer: fine)').matches) champ.focus();
}

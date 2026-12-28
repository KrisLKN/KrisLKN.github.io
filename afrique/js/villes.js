// Les villes d'un pays : les voir sur le globe, savoir ce qu'elles étaient avant, et les placer soi-même.
import * as G from './globe.js';
import * as C from './carte.js';
import { montrerGuerre } from './fleches.js';
import { nommer, viser } from './oeil.js';
import { A, AP, AV, borne, bouton, drap, el, feuille, figure, L, lg, nf, nomP, ouvrir, t, X } from './outils.js';
import { enDetail } from './detail.js';
import { cadrerPays, charger, decouvrir, quand, scenes } from './pays.js';

// [nom, en anglais, latitude, longitude, à savoir, en anglais, photo, est-ce la capitale, les étapes du pays qui en parlent, les guerres passées par là]
let ici = null, jeu = null; export const quitterVilles = () => { ici = jeu = null; };
const HAUT = 1 + G.BASE + .002, nomV = (v) => v[L()], grand = (c) => { const b = G.GLOBE.bornes_pays[c]; return Math.max((b[3] - b[1]) * 111, (b[2] - b[0]) * 111 * Math.cos((b[1] + b[3]) / 2 * G.rad)); };
const point = (cle, v, classe) => ({ cle: `. ${cle}`, texte: '', lat: v[2], lon: v[3], r: HAUT, point: true, classe: `point ${classe || ''}` }), nom = (v, classe) => ({ cle: v[0], texte: nomV(v), lat: v[2], lon: v[3], r: HAUT, dessus: true, classe: `ville ${classe || ''}` });
const ordre = (l, k) => [...l.filter((v, i) => i === k), ...l.filter((v, i) => i !== k && v[7]), ...l.filter((v, i) => i !== k && !v[7])];
function poser(c, k = -1) { const l = A.villes[c]; nommer(ordre(l, k).flatMap((v) => [point(v[0], v, v === l[k] ? 'choisie' : v[7] ? 'capitale' : ''), nom(v, v === l[k] ? 'choisie' : '')])); }
function carte(c) { C.dater(2026, { royaumes: false, colonies: false, drapeaux: [] }); G.U.uFront.value = 1; C.choisir(c); C.montrerLiens([]); montrerGuerre(null); }
// La ville la plus proche de l'endroit touché, si elle est à moins de 34 pixels
export function toucherVille(x, y, sol) {
  if (jeu) { if (sol) repondre(sol); return true; } if (!ici) return false; let k = -1, d = 34; A.villes[ici].forEach((v, i) => { const [px, py, ok] = G.ecran(G.placer(v[2], v[3], HAUT)), w = Math.min(Math.hypot(px - x, py - y), Math.hypot(px - x, py - 20 - y)); if (ok && w < d) { d = w; k = i; } }); if (k < 0) return false; ouvrir(`#/pays/${ici}/grandes-villes/${k + 1}`); return true;
}
const tete = (c, titre, aide, va, plus) => el('div', { class: 'tete' }, drap(c), el('h2', plus || {}, titre), bouton(X, aide, () => ouvrir(va)));

export function villes(c, i) {
  const l = A.villes[c], v = l[i]; quitterVilles(); ici = c; carte(c); decouvrir(c, 'grandes-villes'); if (v) return une(c, i); cadrerPays(c, 1.2); poser(c);
  feuille.replaceChildren(tete(c, t('Ses villes', 'Its cities'), t(`Revenir : ${nomP(c)}`, `Back to ${nomP(c)}`), `#/pays/${c}`), el('div', { class: 'pays villesP' }, el('button', { type: 'button', class: 'plein', onclick: () => ouvrir(`#/pays/${c}/grandes-villes/jeu`) }, t('Place-les toi-même', 'Place them yourself')), el('div', { class: 'starsG' }, l.map((x, k) => el('button', { type: 'button', onclick: () => ouvrir(`#/pays/${c}/grandes-villes/${k + 1}`) }, x[6] ? el('img', { class: 'petiteV', src: `./photos/${x[6]}.webp`, alt: '', loading: 'lazy' }) : null, el('span', {}, el('b', {}, nomV(x)), el('small', {}, x[4 + L()])))))));
}
async function une(c, i) {
  const l = A.villes[c], v = l[i], va = (d) => ouvrir(`#/pays/${c}/grandes-villes/${i + d + 1}`), av = bouton(AV, t('Ville précédente', 'Previous city'), () => va(-1)), ap = bouton(AP, t('Ville suivante', 'Next city'), () => va(1)); av.disabled = !i; ap.disabled = i === l.length - 1; poser(c, i); viser(v[2], v[3], borne(grand(c) * .5, 330, 1300), 32); const passe = el('div', { class: 'passe' });
  feuille.replaceChildren(tete(c, nomV(v), t('Revenir aux villes', 'Back to the cities'), `#/pays/${c}/grandes-villes`, { class: 'titreG' }), el('div', { class: 'pays ficheP villeP' }, v[6] ? figure(v[6], nomV(v)) : null, v[7] ? el('p', { class: 'genre' }, t('Capitale', 'Capital')) : null, el('p', { class: 'dit' }, v[4 + L()]), passe, enDetail(`v-${c}-${i}`, c)), el('div', { class: 'temps' }, el('div', { class: 'manettes' }, av, ap, el('small', {}, `${i + 1} / ${l.length}`))));
  const S = scenes(c), iL = S.findIndex((s) => s.genre === 'libre'), GU = v[9].length ? await charger('guerres.json').catch(() => []) : [], faits = [...v[8].map((k) => { const e = A.pays[c].etapes[k], n = S.findIndex((s) => s.d === e[1] && s.titre === e[2 + L()]); return [+e[1].slice(0, e[1][0] === '-' ? 9 : 4), quand(e[1]), e[2 + L()], `#/pays/${c}/film/${n + (iL > 0 && n >= iL ? 1 : 0)}`]; }), ...GU.filter((g) => v[9].includes(g[0])).map((g) => [g[1], quand(String(g[1])), g[3 + L()], `#/guerres/${g[0]}`])].sort((a, b) => a[0] - b[0]);
  if (faits.length) passe.append(el('h3', {}, t("Ce qui s'est passé ici", 'What happened here')), ...faits.map((f) => el('button', { type: 'button', onclick: () => ouvrir(f[3]) }, el('b', {}, f[1]), el('span', {}, f[2]))));
}

/* ---------- Le jeu : toucher l'endroit où se trouve la ville ---------- */
const km = (a, b) => { const q = G.vers(a[0], a[1]).angleTo(G.vers(b[0], b[1])); return Math.round(q * G.RAYON); }, record = (c, v) => { try { const o = JSON.parse(localStorage.getItem('afrique-villes') || '{}'); if (v !== undefined && !(o[c] <= v)) { o[c] = v; localStorage.setItem('afrique-villes', JSON.stringify(o)); } return o[c]; } catch { return undefined; } };
export function jouerVilles(c) {
  quitterVilles(); const l = [...A.villes[c]]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  jeu = { c, l, k: 0, faits: [], touche: null }; carte(c); cadrerPays(c, 1.25); demander();
}
function demander() {
  const j = jeu, { c, l, k } = j, v = l[k], fini = !v, trouvees = l.slice(0, k).flatMap((x) => [point(x[0], x, 'bonne'), nom(x)]); if (!j.touche) nommer(trouvees);
  const corps = el('div', { class: 'defi' });
  if (fini) { const m = Math.round(j.faits.reduce((s, x) => s + x, 0) / l.length), avant = record(c), mieux = avant === undefined || m < avant; record(c, m); decouvrir(c, 'grandes-villes'); corps.append(el('p', { class: 'fin' }, t(`${nf(m)} km d'écart`, `${nf(m)} km off`)), el('p', {}, t('En moyenne, entre ton doigt et la ville.', 'On average, between your finger and the city.')), avant === undefined ? '' : el('p', {}, mieux ? t(`C'est ton meilleur score. Avant : ${nf(avant)} km.`, `Your best score. Before: ${nf(avant)} km.`) : t(`Ton meilleur score : ${nf(avant)} km.`, `Your best score: ${nf(avant)} km.`)), el('div', { class: 'rangee' }, el('button', { type: 'button', class: 'plein', onclick: () => jouerVilles(c) }, t('Rejouer', 'Play again')), el('button', { type: 'button', class: 'vide', onclick: () => ouvrir(`#/pays/${c}/grandes-villes`) }, t('Voir ses villes', 'See its cities')))); } else {
    corps.append(el('div', { class: 'points' }, l.map((_, i) => el('i', { class: i < j.faits.length ? 'oui' : '' }))), el('p', {}, j.touche ? t('Ton point est en rouge, la ville en vert', 'Your point is red, the city is green') : t(`Touche le globe : où est cette ville ?`, 'Tap the globe: where is this city?')), el('p', { class: 'fin' }, nomV(v)));
    if (j.touche) corps.append(el('p', { class: 'ecart', 'aria-live': 'polite' }, t(`À ${nf(j.faits[k])} km`, `${nf(j.faits[k])} km away`)), el('p', {}, v[4 + L()]), el('button', { type: 'button', class: 'plein', onclick: () => { j.touche = null; j.k++; demander(); } }, k < l.length - 1 ? t('Ville suivante', 'Next city') : t('Voir mon score', 'See my score')));
  }
  feuille.replaceChildren(tete(c, t('Place ses villes', 'Place its cities'), t('Revenir aux villes', 'Back to the cities'), `#/pays/${c}/grandes-villes`, { class: 'titreG' }), corps);
}
function repondre(p) { const j = jeu, v = j.l[j.k]; if (!v || j.touche) return; j.touche = [p.lat, p.lon]; j.faits[j.k] = km(j.touche, [v[2], v[3]]); demander(); nommer([...j.l.slice(0, j.k).map((x) => point(x[0], x, 'bonne')), { cle: 'toi', texte: '', lat: p.lat, lon: p.lon, r: HAUT, point: true, classe: 'point toi' }, point(v[0], v, 'bonne'), nom(v)]); }

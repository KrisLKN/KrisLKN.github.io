// Les peuples et les langues d'un pays : un point par langue, une couleur par famille, et le nom des peuples sur le globe.
import * as G from './globe.js';
import * as C from './carte.js';
import { montrerGuerre } from './fleches.js';
import { nommer, viser } from './oeil.js';
import { borne, bouton, drap, el, feuille, L, lg, nf, nomP, ouvrir, t, X } from './outils.js';
import { enDetail } from './detail.js';
import { cadrerPays, charger, decouvrir } from './pays.js';
import { garder, montrerPoint, pointSous, semer } from './semis.js';

export const FAMILLES = [
  [['Bantoues', 'Bantu'], '#1f5fbf', ['swahili, zoulou, lingala, shona, kikongo', 'Swahili, Zulu, Lingala, Shona, Kikongo']],
  [['Atlantique-Congo, hors bantou', 'Atlantic-Congo, other than Bantu'], '#0b7285', ['wolof, peul, yoruba, igbo, twi', 'Wolof, Fulani, Yoruba, Igbo, Twi']],
  [['Mandé', 'Mande'], '#d9480f', ['bambara, dioula, malinké, soninké', 'Bambara, Dyula, Malinke, Soninke']],
  [['Afro-asiatiques', 'Afro-Asiatic'], '#c2255c', ['arabe, amazigh, haoussa, somali, amharique', 'Arabic, Amazigh, Hausa, Somali, Amharic']],
  [['Nilotiques', 'Nilotic'], '#6741d9', ['luo, dinka, maasaï', 'Luo, Dinka, Maasai']],
  [['À clics', 'Click languages'], '#14181b', ['nama et les langues des San', 'Nama and the languages of the San']],
  [['Austronésiennes', 'Austronesian'], '#2b8a3e', ['malgache', 'Malagasy']],
  [['Autres familles', 'Other families'], '#7a5c2e', ['songhaï, kanouri, dogon, nubien', 'Songhai, Kanuri, Dogon, Nubian']],
  [['Indo-européennes et créoles', 'Indo-European and creoles'], '#5c6770', ['afrikaans, créole mauricien, créole du Cap-Vert', 'Afrikaans, Mauritian Creole, Cape Verdean Creole']],
];
let P = null, ici = null; export const preparerPeuples = () => charger('peuples.json').then((x) => (P = x)), peuplesDe = (c) => P?.[c] || [];
export const quitterPeuples = () => { if (ici) semer(null); ici = null; };
const nom = (p) => p[L()], poser = (c, k = -1) => nommer([...peuplesDe(c).filter((_, i) => i === k), ...peuplesDe(c).filter((_, i) => i !== k)].map((p) => ({ cle: p[0], texte: nom(p), lat: p[2], lon: p[3], r: 1 + G.BASE + .004, classe: p === peuplesDe(c)[k] ? 'peuple choisi' : 'peuple' })));

export async function peuples(c) {
  quitterPeuples(); const moi = (ici = { c, l: [] }); C.dater(2026, { royaumes: false, colonies: false, drapeaux: [] }); G.U.uFront.value = 1; C.choisir(c); C.montrerLiens([]); montrerGuerre(null); cadrerPays(c, 1.2); poser(c); decouvrir(c, 'peuples');
  const dit = el('p', { class: 'touchee', 'aria-live': 'polite' }, t('Chaque point est une langue. Touche-les.', 'Each dot is a language. Tap them.')), corps = el('div', { class: 'pays peuplesP' }), chiffre = el('div', { class: 'langues' }); ici.dit = dit;
  corps.append(chiffre, el('h3', {}, t('Ses peuples', 'Its peoples')), el('div', { class: 'starsG' }, peuplesDe(c).map((p, i) => { const b = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); poser(c, i); for (const d of b.parentNode.parentNode.querySelectorAll('.detail')) d.remove(); b.after(enDetail(`p-${c}-${i}`, c)); const g = G.GLOBE.bornes_pays[c]; viser(p[2], p[3], borne((g[3] - g[1]) * 60, 420, 1500), 26); } }, el('span', {}, el('b', {}, nom(p)), el('small', {}, p[4 + L()]))); b.dataset.i = i; return b; })), el('p', { class: 'signe' }, t("Un pays compte souvent bien plus de peuples. Voici ceux qu'on rencontre le plus dans son histoire.", 'A country often has many more peoples. These are the ones you meet most in its history.')));
  feuille.replaceChildren(el('div', { class: 'tete' }, drap(c), el('h2', {}, t('Ses peuples', 'Its peoples')), bouton(X, t(`Revenir : ${nomP(c)}`, `Back to ${nomP(c)}`), () => ouvrir(`#/pays/${c}`))), dit, corps);
  const D = await charger('langues.json').catch(() => null); if (ici !== moi || !D) return; const l = D.langues.filter((x) => x[7].split(' ').includes(c)), sur = l.filter((x) => G.lirePays(x[2], x[3]) > 0), cap = C.A.pays[c].cap, loin = Math.max(.1, ...sur.map((x) => Math.hypot(x[2] - cap[2], x[3] - cap[3])));
  Object.assign(moi, { l: sur, D }); semer(sur.map((x) => [x[2], x[3], FAMILLES[x[4]][1], x[4], Math.hypot(x[2] - cap[2], x[3] - cap[3]) / loin]), l.length > 200 ? 6 : l.length > 60 ? 8 : l.length > 20 ? 10 : 12);
  const m = l.filter((x) => x[6]).length, F = FAMILLES.map((f, i) => [i, l.filter((x) => x[4] === i).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]), ex = el('p', { class: 'exemples', 'aria-live': 'polite' }), boutons = F.map(([i, n]) => { const b = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { const deja = b.getAttribute('aria-pressed') === 'true'; for (const x of boutons) x.setAttribute('aria-pressed', !deja && x === b); garder(deja ? -1 : i); montrerPoint(-1); ex.textContent = deja ? '' : `${t('Par exemple : ', 'For example: ')}${FAMILLES[i][2][L()]}.`; } }, el('i', { style: `background:${FAMILLES[i][1]}` }), `${FAMILLES[i][0][L()]} : ${nf(n)}`); return b; });
  chiffre.append(el('div', { class: 'nombre' }, el('b', {}, nf(l.length))), el('p', { class: 'unite' }, l.length > 1 ? t('langues parlées', 'languages spoken') : t('langue parlée', 'language spoken')), el('p', { class: 'rang' }, m ? t(`Glottolog en classe ${nf(m)} parmi les langues menacées.`, `Glottolog lists ${nf(m)} of them as threatened.`) : t('Selon Glottolog.', 'According to Glottolog.')), el('div', { class: 'legende' }, boutons), ex);
}
// Toucher un point : le nom de la langue, sa famille, et le nombre de pays où on la parle
export function toucherPeuple(x, y) {
  if (!ici) return false; const k = pointSous(x, y); if (k < 0) return Boolean(ici.l.length && G.sous(x, y)?.pays === C.CODES.indexOf(ici.c) + 1); const q = ici.l[k], n = q[7].split(' ').length, nomL = (lg === 'fr' && q[1]) || q[0]; montrerPoint(k);
  ici.dit.replaceChildren(el('i', { style: `background:${FAMILLES[q[4]][1]}` }), el('span', {}, el('b', {}, nomL), el('small', {}, `${FAMILLES[q[4]][0][L()]}. ${n > 1 ? t(`Parlée dans ${n} pays d'Afrique.`, `Spoken in ${n} African countries.`) : t('Parlée seulement ici.', 'Spoken only here.')}${q[6] ? t(' Menacée.', ' Threatened.') : ''}`))); return true;
}

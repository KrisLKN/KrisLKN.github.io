// Apprendre le ciel en jouant : trouver une constellation, ou la reconnaître. Dix questions, dans le ciel de ce soir.
import { h, ico, nombre, segments } from './dom.js';
import { borne, azAlt, fois, transp, angle, auVent, hauteurMots } from './maths.js';
import { E, ici, temps, garder } from './etat.js';
import { matrice, constellationDe, nuit, soleilA } from './astres.js';
import { leConst } from './catalogue.js';
import { cat, V, C, jeu, viseur, arreterViser, regarder, peindreBas, choisir, cadrer } from './ciel.js';
import { montrer, aller, ouvrir, rang, dire, poser, cote } from './coquille.js';
import { miniature } from './vignettes.js';

const NIVEAUX = { facile: ['Facile', 'Les plus connues, avec leurs traits', 1], moyen: ['Moyen', 'Deux fois plus de constellations', 2], dur: ['Difficile', 'Toutes, et sans les traits', 3] }, MODES = { ou: ['Où est-elle ?', 'On te donne un nom, tu la trouves dans le ciel.', 'viser'], qui: ['Qui est-ce ?', 'Une constellation s’allume, tu donnes son nom.', 'oeil'] }, NB = 10;
const APPRIS = 2; // reconnue du premier coup deux fois : elle est « apprise » (choix)
export const apprises = () => Object.entries(E.scores.appris || {}).filter(([, n]) => n >= APPRIS).map(([id]) => id);
let mode = 'qui', niveau = 'facile';
export function ecranJeu(_, g) {
  const a = apprises(), mieux = E.scores[`${mode}-${niveau}`], choix = (o, v, f) => Object.entries(o).map(([k, [t, d, i]]) => h('button.carte', { 'aria-pressed': String(k === v), style: `text-align:left;gap:4px;align-content:start;width:100%;border:2px solid ${k === v ? 'var(--or)' : 'transparent'}`, onclick: () => { f(k); ecranJeu(null, true); } }, typeof i === 'string' ? ico(i) : null, h('b', { style: 'font-weight:640;font-size:18px;line-height:1.15' }, t), h('span.note', { style: 'line-height:1.22' }, d)));
  montrer({ titre: 'Apprends le ciel', sous: 'Dix questions sur le ciel de ce soir.', garder: g, pos: 'haut', corps: [
    h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:9px' }, choix(MODES, mode, (k) => { mode = k; })), h('div.section', h('h2', 'Niveau'), segments(Object.entries(NIVEAUX).map(([k, [t]]) => [k, t]), niveau, (k) => { niveau = k; ecranJeu(null, true); }, 'Niveau'), h('p.note', NIVEAUX[niveau][1])),
    h('button.btn.fort', { style: 'min-height:58px;font-size:19px', onclick: lancer }, ico('lecture'), 'Jouer'), mieux ? h('p.note', { style: 'text-align:center' }, `Ton meilleur score ici : ${mieux} sur 100.`) : null,
    h('div.carte', h('div.entre', h('h2', 'Constellations apprises'), h('b', `${a.length} sur 88`)), h('div.barre', h('i', { style: `width:${(a.length / 88) * 100}%` })), h('p.note', a.length ? 'Reconnues du premier coup, deux fois.' : 'Une constellation est apprise quand tu la reconnais du premier coup, deux fois.'))] });
}
const melanger = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/* ---- Une partie ---- */
let P = null; const zone = h('div', { id: 'jeu' });
export function lancer() {
  if (viseur.actif) arreterViser(); const l = ici(); let quand = null; if (soleilA(temps.date, l) > -7) { const N = nuit(temps.date, l); quand = N.noir ? +N.noir + 36e5 : +N.debut + 36e5 * 3; } if (quand) temps.aller(quand); const M = matrice(temps.date, l), haut = (k) => azAlt(fois(M, cat.constellations[k].u))[1], n = NIVEAUX[niveau][2], tous = [...cat.constellations.keys()], visibles = tous.filter((k) => haut(k) > (n === 1 ? 14 : 18)); let pool = visibles.filter((k) => cat.constellations[k].facile <= n); if (pool.length < 6) pool = visibles.filter((k) => cat.constellations[k].facile <= n + 1);
  // Les moins connues reviennent plus souvent.
  const su = E.scores.appris || {}, tirage = melanger(pool).sort((a, b) => (su[cat.constellations[a].id] || 0) - (su[cat.constellations[b].id] || 0) + (Math.random() - 0.5) * 2).slice(0, NB); if (tirage.length < 4) { dire('Pas assez de constellations visibles ici en ce moment.'); return; }
  P = { mode, niveau, liste: melanger(tirage), pool: visibles, i: -1, points: 0, bilan: [], avant: E.reglages, direct: !quand }; aller('ciel'); choisir(null); document.querySelector('.app').classList.add('joue'); jeu.prend = true; jeu.toucher = toucher; V.fortes.clear(); V.figure = null; V.reglages = { ...E.reglages, nomsConst: 0, nomsEtoiles: 0, objets: 0, frontieres: 0, ecliptique: 0, grille: 0, equateur: 0, jourEtoile: 1, dessins: 1, traits: niveau === 'dur' && mode === 'ou' ? 0 : 1, sol: 1 }; document.querySelector('.app').append(zone); suivante();
}
function finir() { V.reglages = P.avant; jeu.prend = false; jeu.toucher = null; V.fortes.clear(); zone.remove(); document.querySelector('.app').classList.remove('joue'); if (!P.direct) temps.maintenant(); P = null; poser('ferme'); peindreBas(C.choisi, true); }
const nomC = (k) => leConst(cat.constellations[k].id, cat.constellations[k].nom);
function cadre(...c) { zone.replaceChildren(h('div.sceneHaut', h('button.rond', { 'aria-label': 'Arrêter la partie', onclick: () => { finir(); aller('jouer'); } }, ico('croix')), h('div.pastille', h('div', { style: 'display:flex;justify-content:space-between;gap:10px;font-size:15px;font-weight:600' }, h('span', `Question ${Math.min(P.i + 1, P.liste.length)} sur ${P.liste.length}`), h('span', `${P.points} points`)), h('div.barre', { style: 'margin-top:6px' }, h('i', { style: `width:${(P.i / P.liste.length) * 100}%` })))), h('div.question', c)); requestAnimationFrame(() => { const q = zone.querySelector('.question'); if (q) cadrer(cote() ? { h: 74, b: 12, g: 0, d: q.offsetWidth + 24 } : { h: 74, b: q.offsetHeight + 24, g: 0, d: 0 }); }); }
const par = () => Math.round(100 / P.liste.length);
function suivante() {
  P.i++; V.fortes.clear(); if (P.i >= P.liste.length) { bilan(); return; } const k = (P.k = P.liste[P.i]); P.essais = 0; P.aide = false; P.fini = false;
  if (P.mode === 'ou') { V.reglages.dessins = 0; if (V.vue.champ < 60 || V.vue.champ > 110) V.aller({ az: V.vue.az, alt: borne(V.vue.alt, 18, 60), champ: 84 }, { ms: 600 }); cadre(h('div.carte', h('h2', { style: 'font-size:25px' }, `Où est ${nomC(k)} ?`), h('p.note', { id: 'dit' }, 'Fais glisser le ciel, puis touche au bon endroit.'), h('div.actions', h('button.btn', { onclick: indice }, 'Un indice'), h('button.btn', { onclick: () => reponse(false) }, 'Je passe')))); return; }
  V.reglages.dessins = 0; V.fortes.set(k, 1); regarder({ t: 'const', k }, { suivre: false }); const pres = P.pool.filter((x) => x !== k).sort((a, b) => Math.abs(cat.constellations[a].facile - cat.constellations[k].facile) - Math.abs(cat.constellations[b].facile - cat.constellations[k].facile) + (Math.random() - 0.5) * 1.4), noms = melanger([k, ...pres.slice(0, 3)]); cadre(h('div.carte', h('h2', 'Quelle est cette constellation ?'), h('div.choixQ', noms.map((x) => h('button.btn', { onclick: (e) => { if (P.fini) return; for (const [i, b] of [...e.currentTarget.parentNode.children].entries()) { if (noms[i] === k) b.classList.add('bon'); b.disabled = true; b.style.opacity = noms[i] === k || noms[i] === x ? 1 : 0.4; } if (x !== k) e.currentTarget.classList.add('faux'); setTimeout(() => P && reponse(x === k), 520); } }, cat.constellations[x].nom)))));
}
function indice() { const [az, alt] = azAlt(V.versHorizon(cat.constellations[P.k].u)); P.aide = true; const d = document.getElementById('dit'); if (d) d.textContent = alt > 72 ? 'Presque au-dessus de ta tête.' : `Cherche ${auVent(az)}, ${hauteurMots(alt)}.`; }
// Touché juste : dans ses frontières, ou à moins de 3° de l'une de ses étoiles (choix).
function toucher(x, y) {
  if (!P || P.mode !== 'ou' || P.fini) return; const u = fois(transp(V.M), V.sous(x, y)), id = constellationDe(u), c = cat.constellations[P.k]; if (id === c.id || c.lignes.flat().some((i) => angle(cat.u(i), u) < 3)) { reponse(true); return; }
  P.essais++; navigator.vibrate?.([20, 40, 20]); const autre = cat.parId[id], d = document.getElementById('dit'); if (P.essais >= 3) { reponse(false); return; } if (d) d.textContent = `Ça, c’est ${nomC(autre)}. Encore ${3 - P.essais} essai${P.essais < 2 ? 's' : ''}.`; V.fortes.clear(); V.fortes.set(autre, 0.7);
}
function reponse(bon) {
  if (P.fini) return; P.fini = true; const k = P.k, c = cat.constellations[k], pts = bon ? Math.round(par() * (P.essais ? 0.5 : 1) * (P.aide ? 0.7 : 1)) : 0; P.points = Math.min(100, P.points + pts); P.bilan.push([k, bon, pts]); if (bon && !P.essais && !P.aide) { E.scores.appris = E.scores.appris || {}; E.scores.appris[c.id] = Math.min(9, (E.scores.appris[c.id] || 0) + 1); garder('scores'); } if (bon) navigator.vibrate?.(30); V.reglages.dessins = 1; V.fortes.clear(); V.fortes.set(k, 1); regarder({ t: 'const', k }, { suivre: false });
  cadre(h('div.carte', h('div.entre', h('h2', bon ? (P.essais ? 'Trouvé !' : 'Bravo !') : `C’était ${nomC(k)}`), h('span', { class: `badge ${bon ? 'oui' : ''}` }, pts ? `+ ${pts}` : '0 point')), h('p', h('b', c.nom), ` : ${c.figure}. ${c.texte}`), h('button.btn.fort', { onclick: suivante }, P.i + 1 < P.liste.length ? 'Suivante' : 'Voir le résultat')));
}
function bilan() { const p = P.points, cle = `${P.mode}-${P.niveau}`, record = p > (E.scores[cle] || 0), l = P.bilan; if (record) { E.scores[cle] = p; garder('scores'); } finir(); aller('jouer'); ouvrir('bilan', { p, record, l, mieux: E.scores[cle] }); }
export function ecranBilan({ p, record, l, mieux }, g) { montrer({ titre: `${p} sur 100`, sous: record ? 'Ton meilleur score à ce niveau !' : mieux ? `Ton meilleur score : ${mieux}` : '', garder: g, pos: 'haut', corps: [h('button.btn.fort', { onclick: lancer }, ico('lecture'), 'Rejouer'), h('ul.liste', l.map(([k, bon, pts]) => h('li', rang(miniature(cat, { t: 'const', k }), cat.constellations[k].nom, bon ? 'Trouvée' : 'À revoir', { bout: `${nombre(pts)}`, faire: () => ouvrir('fiche', { t: 'const', k }) }))))] }); }

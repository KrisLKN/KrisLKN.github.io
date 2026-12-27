// Le jeu : dix questions, où, quand, qui, avant ou après. Tout sort de nos fichiers, rien n'est envoyé.
import * as M from './moteur.js';
import * as Monde from './monde.js';
import * as Noms from './noms.js';
import * as Son from './son.js';
import * as Fiche from './fiche.js';
import { regle } from './temps.js';
import { glisse } from './gestes.js';
import { dateExacte } from './explorer.js';
import { largeur } from './noms.js';
import { $, RAYON, borne, doux, etat, dit, nombre, el, entreDeux, donnees, retenir, memoire } from './outils.js';

const boite = $('#jeu'), haut = el('div', { id: 'jeu-haut' }), bas = el('div', { id: 'jeu-bas' }), oeil = { lat: 28, lon: 12, altitude: 13500, inclinaison: 0, azimut: 0 }; boite.append(haut, bas);
const GENRES = [['tout', ['Tout', 'All']], ['ou', ['Où ?', 'Where?']], ['quand', ['Quand ?', 'When?']], ['qui', ['Qui ?', 'Who?']], ['ordre', ['Avant ou après ?', 'Before or after?']]], TOTAL = 10;
let B = null, genre = 'tout', partie = null, q = null, an = -4400e6, epingle = null, vrai = null, vol = null, temps = null; const nom = (x) => (etat.langue === 'fr' ? x.nom : x.en || x.nom);
async function charger() {
  if (B) return; const lire = async (id, k) => (await Promise.all(Array.from({ length: k }, async (_, i) => { const [x, f, e] = await Promise.all([donnees(`${id}_${i + 1}.json`), donnees(`${id}_${i + 1}_fr.json`), donnees(`${id}_${i + 1}_en.json`)]); return x.nom.map((n, j) => ({ nom: n, en: x.en[j] || n, n: x.n[j], de: x.de[j], a: x.a[j], lat: x.lat[j], lon: x.lon[j], pd: x.pd?.[j] || 9, d: [f.d[j], e.d[j]], w: [f.w[j] || n, e.w[j] || x.en[j] || n], lieu: [f.lieux[f.lieu[j]], e.lieux[e.lieu[j]]] })); }))).flat().sort((a, b) => b.n - a.n);
  const [gens, faits, monuments] = await Promise.all([lire('gens', 4), lire('faits', 3), lire('monuments', 1)]), sobre = (x) => !/\d{4}/.test(x.nom) && !/génocide|shoah|massacre|attentat|fusillade|tuerie|pogrom|viol/i.test(x.nom); B = { gens: gens.filter((x) => x.pd === 9 && x.d[0]).slice(0, 700), faits: faits.filter((x) => x.pd === 9 && sobre(x)).slice(0, 330), monuments: monuments.filter((x) => x.pd >= 9).slice(0, 260) }; if (!B.gens.length) B.gens = gens.slice(0, 700);
}
const hasard = (l) => l[Math.floor(Math.random() * l.length)], maj = (s) => s && s[0].toUpperCase() + s.slice(1);
// Le nom ne doit pas donner la réponse : « bataille de Waterloo » ne sert pas à « où ? »
const donne = (x) => { const s = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), l = s(x.lieu?.[0]); return l && s(x.nom).includes(l.split(/[ ,-]/)[0]); };

/* ---------- Fabriquer une question ---------- */
function fabriquer(g) {
  const deja = partie.vus, neuf = (l) => { for (let i = 0; i < 60; i++) { const x = hasard(l); if (!deja.has(x.nom)) { deja.add(x.nom); return x; } } return hasard(l); };
  if (g === 'ou') { const x = neuf([...B.monuments.slice(0, 150), ...B.faits.filter((y) => !donne(y) && !/jeux olympiques|guerre|programme/i.test(y.nom)).slice(0, 130)]); return { g, x, an: x.de, titre: maj(nom(x)), aide: dit(['Touche la Terre à cet endroit.', 'Touch the Earth at that place.']) }; }
  if (g === 'quand') { const x = neuf([...B.faits.filter((y) => !/\d/.test(y.nom)).slice(0, 220), ...B.monuments.slice(0, 80)]); return { g, x, an: 1000, titre: maj(nom(x)), aide: x.d[etat.langue === 'fr' ? 0 : 1] && !/\d{3}/.test(x.d[0] + x.d[1]) ? maj(x.d[etat.langue === 'fr' ? 0 : 1]) : dit(['Tire la règle jusqu\'à la bonne année.', 'Drag the ruler to the right year.']) }; }
  if (g === 'qui') { const l = etat.langue === 'fr' ? 0 : 1, prop = B.gens.filter((y) => y.d[l] && !y.d[l].toLowerCase().includes(nom(y).split(' ').pop().toLowerCase())), x = neuf(prop.length ? prop : B.gens), pres = B.gens.filter((y) => y !== x && Math.abs(y.de - x.de) < 90 && y.nom !== x.nom), mot = (t) => (t || '').split(' ')[0], meme = pres.filter((y) => mot(y.d[l]) === mot(x.d[l])), choix = [x]; for (const s of [meme, pres, B.gens]) for (let i = 0; i < 30 && choix.length < 4; i++) { const y = hasard(s.length ? s : B.gens); if (!choix.includes(y)) choix.push(y); } return { g, x, an: x.de, titre: maj(x.d[l]) || maj(x.lieu[l]) || '', aide: `${entreDeux(x.de, x.a ?? null)}${x.lieu[l] ? dit([`, naissance : ${x.lieu[l]}`, `, born in ${x.lieu[l]}`]) : ''}`, choix: choix.sort(() => Math.random() - .5) }; }
  const l = [...B.faits.slice(0, 240), ...B.monuments.slice(0, 90)].filter((y) => !/\d{3}/.test(y.nom)); let x = neuf(l), y = neuf(l), n = 0; while ((Math.abs(x.de - y.de) < Math.max(4, (2026 - Math.max(x.de, y.de)) * .04) || Math.abs(x.de - y.de) > 700) && n++ < 300) y = hasard(l); return { g: 'ordre', x, y, an: -4400e6, titre: dit(['Lequel est arrivé en premier ?', 'Which came first?']), aide: '', choix: [x, y] };
}

/* ---------- Écrire ---------- */
const bouton = (t, f, c = '') => el('button', { type: 'button', class: c, onclick: f }, t);
function accueil() {
  partie = q = epingle = vrai = null; an = 1492; haut.replaceChildren(); document.body.classList.remove('jouant'); const r = memoire.record || 0;
  bas.replaceChildren(el('h2', {}, dit(['Dix questions', 'Ten questions'])), el('p', {}, dit(['Où, quand, qui, avant ou après. 1 000 points par question.', 'Where, when, who, before or after. 1,000 points per question.'])), el('div', { class: 'puces large' }, GENRES.map(([id, n]) => { const b = bouton(dit(n), () => { genre = id; accueil(); }); b.setAttribute('aria-pressed', String(genre === id)); return b; })), r ? el('p', { class: 'petit' }, dit([`Ton record : ${nombre(r)} points sur 10 000`, `Your best: ${nombre(r)} points out of 10,000`])) : '', el('div', { class: 'liens' }, bouton(dit(['Commencer', 'Start']), commencer, 'fort')));
}
async function commencer() { bas.replaceChildren(el('p', {}, dit(['Je prépare les questions…', 'Preparing the questions…']))); try { await charger(); } catch { bas.replaceChildren(el('p', {}, dit(['Les questions ne se chargent pas. Vérifie ta connexion.', 'The questions will not load. Check your connection.'])), el('div', { class: 'liens' }, bouton(dit(['Réessayer', 'Try again']), commencer, 'fort'))); return; } partie = { n: 0, points: 0, vus: new Set(), detail: [] }; document.body.classList.add('jouant'); suivante(); }
function suivante() {
  if (partie.n >= TOTAL) return fin(); partie.n++; epingle = vrai = null; vol = null; const g = genre === 'tout' ? ['ou', 'quand', 'qui', 'ordre'][(partie.n - 1) % 4] : genre; q = fabriquer(g); an = q.an; q.reponse = null; if (q.g === 'ou') Object.assign(oeil, { altitude: M.W < M.H ? 14500 : 11500, inclinaison: 0, azimut: 0 }); ecrire();
}
const entete = () => el('p', { class: 'compte' }, el('span', {}, `${partie.n} / ${TOTAL}`), el('b', {}, `${nombre(partie.points)} ${dit(['points', 'points'])}`));
function ecrire() {
  const t = GENRES.find((x) => x[0] === q.g)[1]; haut.replaceChildren(entete(), el('p', { class: 'genre' }, dit(t)), el('h2', { class: q.titre.length > 46 ? 'long' : '' }, q.titre), q.aide && el('p', {}, q.aide)); bas.replaceChildren(); temps = null;
  if (q.g === 'ou') bas.append(el('div', { class: 'liens' }, bouton(dit(['Je valide', 'Confirm']), valider, 'fort')), ); if (q.g === 'ou') bas.querySelector('button').disabled = !epingle;
  if (q.g === 'quand') { const c = el('canvas', { class: 'regle' }), d = el('p', { class: 'date-jeu' }, dateExacte(an)); bas.append(el('div', { class: 'ligne' }, d, el('div', { class: 'liens' }, bouton(dit(['Je valide', 'Confirm']), valider, 'fort'))), c); temps = regle(c, (x) => { an = borne(x, -3400, 2026); d.textContent = dateExacte(an); }); temps.aller(an); }
  if (q.choix) bas.append(el('div', { class: 'choix-jeu' }, q.choix.map((x) => { const b = bouton(maj(nom(x)), () => { q.reponse = x; valider(); }); b.dataset.i = q.choix.indexOf(x); return b; })));
}
const km = (a, b) => M.vecteur(a.lat, a.lon).angleTo(M.vecteur(b.lat, b.lon)) * RAYON;
function valider() {
  if (q.finie) return; let p = 0, mot = ''; const x = q.x; q.finie = true;
  // Points : ces barèmes sont des choix. Où : moitié à 1 000 km. Quand : la marge grandit avec l'ancienneté.
  if (q.g === 'ou') { const d = km(epingle, x); p = d < 60 ? 1000 : Math.round(1000 * Math.pow(.5, (d - 60) / 1000)); mot = d < 60 ? dit(['En plein dessus !', 'Spot on!']) : dit([`À ${nombre(+d.toPrecision(2))} km.`, `${nombre(+d.toPrecision(2))} km away.`]); vrai = { lat: x.lat, lon: x.lon, nom: maj(nom(x)) }; vol = { a: { ...oeil }, b: { lat: x.lat, lon: x.lon, altitude: borne(d * 2.6 + 2400, 3400, 13000), inclinaison: 0, azimut: 0 }, u: 0 }; }
  if (q.g === 'quand') { const d = Math.abs(an - x.de), m = Math.max(5, (2026 - x.de) * .05); p = d === 0 ? 1000 : Math.round(1000 * Math.pow(.5, d / m)); mot = d === 0 ? dit(['Pile la bonne année !', 'Exactly the right year!']) : dit([`À ${nombre(d)} an${d > 1 ? 's' : ''} près : c'était en ${dateExacte(x.de)}.`, `${nombre(d)} year${d > 1 ? 's' : ''} off: it was ${dateExacte(x.de)}.`]).replace('en an ', "en l'an "); temps?.aller(x.de, true); an = x.de; vrai = { lat: x.lat, lon: x.lon, nom: maj(nom(x)) }; vol = { a: { ...oeil }, b: { lat: x.lat, lon: x.lon, altitude: 6500, inclinaison: 0, azimut: 0 }, u: 0 }; }
  if (q.g === 'qui') { p = q.reponse === x ? 1000 : 0; mot = p ? dit(['Oui !', 'Yes!']) : dit([`Non, c'était ${nom(x)}.`, `No, it was ${nom(x)}.`]); vrai = { lat: x.lat, lon: x.lon, nom: nom(x) }; vol = { a: { ...oeil }, b: { lat: x.lat, lon: x.lon, altitude: 6500, inclinaison: 0, azimut: 0 }, u: 0 }; }
  if (q.g === 'ordre') { const premier = q.x.de <= q.y.de ? q.x : q.y; p = q.reponse === premier ? 1000 : 0; mot = `${p ? dit(['Oui !', 'Yes!']) : dit(['Non.', 'No.'])} ${maj(nom(q.x))} : ${dateExacte(q.x.de)}. ${maj(nom(q.y))} : ${dateExacte(q.y.de)}.`; q.bon = premier; }
  partie.points += p; Son.signal(p >= 500); navigator.vibrate?.(p >= 500 ? 20 : [30, 40, 30]); for (const b of bas.querySelectorAll('.choix-jeu button')) { const c = q.choix[b.dataset.i]; b.disabled = true; b.classList.add(c === (q.bon || x) ? 'bon' : c === q.reponse ? 'faux' : 'autre'); }
  haut.querySelector('.compte').replaceWith(entete()); const w = etat.langue === 'fr' ? 0 : 1; const r = el('div', { class: 'resultat' }, el('p', { class: 'plus' }, `+ ${nombre(p)}`), el('p', {}, mot), el('div', { class: 'liens' }, bouton(partie.n < TOTAL ? dit(['Suivante', 'Next']) : dit(['Voir mon score', 'See my score']), suivante, 'fort'), Fiche.lien('Wikipédia', Fiche.wikipedia(x.w[w])))); if (q.choix) bas.append(r); else { bas.replaceChildren(r); } haut.querySelector('p:not(.compte):not(.genre)')?.remove(); r.querySelector('button').focus({ preventScroll: true });
}
function fin() {
  const s = partie.points, record = s > (memoire.record || 0); if (record) retenir({ record: s }); haut.replaceChildren(); document.body.classList.remove('jouant'); q = null; vrai = epingle = null;
  bas.replaceChildren(el('h2', {}, `${nombre(s)} ${dit(['points', 'points'])}`), el('p', {}, record ? dit(['C\'est ton record.', 'That is your best.']) : dit([`Ton record est de ${nombre(memoire.record)} points.`, `Your best is ${nombre(memoire.record)} points.`])), el('div', { class: 'liens' }, bouton(dit(['Rejouer', 'Play again']), commencer, 'fort'), bouton(dit(['Changer de jeu', 'Change game']), accueil)));
}

/* ---------- L'écran ---------- */
export async function entrer() { await Monde.chargerEtats(); charger().catch(() => {}); if (!partie || !q) accueil(); }
export function sortir() { Noms.effacer(); document.body.classList.remove('jouant'); partie = q = null; epingle = vrai = null; }
export const prendre = () => { vol = null; return oeil; };
export function toucher(x, y) { if (q?.g !== 'ou' || q.finie) return; const p = M.sousLeDoigt(x, y); if (!p) return; epingle = p; bas.querySelector('button').disabled = false; }
export function avancer(dt) {
  if (vol) { vol.u = Math.min(1, vol.u + dt / 1.5); const e = M.entre(vol.a, vol.b, doux(0, 1, vol.u), M.bondEntre(vol.a, vol.b, .4)); Object.assign(oeil, M.versLieu(e.P), { altitude: e.altitude, inclinaison: 0, azimut: 0 }); if (vol.u >= 1) vol = null; } else if (!glisse(oeil, dt) && !q) oeil.lon += dt * 2.2; temps?.avancer(dt, 0);
  const g = M.W > 900, h = haut.offsetHeight + 60, b = bas.offsetHeight; globalThis.film.Explorer.viseCadre(g ? -.12 : 0, g ? 0 : (b - h) / 2 / M.H, dt); return Monde.terreDe(borne(an, -4540e6, 2026), oeil, dt);
}
export function apres(e, dt) {
  const corps = getComputedStyle(document.body), encre = corps.getPropertyValue('--encre').trim(), voile = corps.getPropertyValue('--voile').trim(), l = [], mettre = (p, cle, t, c) => { const P = M.vecteur(p.lat, p.lon), [x, y, vu] = M.ecran(P); if (vu) l.push({ cle, x, y, f: 17, lignes: [t], w: largeur(t, 'Texte'), police: 'Texte', point: true, epingle: c }); };
  if (vrai) mettre(vrai, 'vrai', vrai.nom, '#ff8a30'); if (epingle) mettre(epingle, 'moi', vrai ? dit(['Toi', 'You']) : dit(['Ici ?', 'Here?']), vrai ? encre : '#ff8a30'); Noms.dessiner(l, [2, 60, M.W - 2, M.H], dt, encre, voile, vrai && epingle ? [epingle, vrai] : null);
}
export const habiller = () => temps?.refaire(); export const langue = () => { if (etat.mode !== 'jeu') return; if (q && !q.finie) { partie.n--; suivante(); } else if (!q) accueil(); };
export function touche(e) { if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) bas.querySelector('.fort:not(:disabled)')?.click(); const p = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (p && temps && !q.finie) { e.preventDefault(); temps.aller(borne(temps.an + p * (e.shiftKey ? 50 : 1), -3400, 2026)); an = temps.an; $('.date-jeu').textContent = dateExacte(an); } }

// La coquille : globe en fond, feuille qui glisse, onglets, recherche, retour. Chaque écran vit dans son propre fichier.
import { $, h, ico, calme, sansAccent, de } from './dom.js';
import { Globe, STYLES, LOIN } from './globe.js';
import { Calque } from './calque.js';
import { Traces } from './traces.js';
import { Decor } from './decor.js';
import { chargerMonde, monde, prechauffer, villesVue, situer, nomPays } from './villes.js';
import { etat as reseau } from './services.js';
import { D, chargerDonnees, sauver, voyage, surEchec, depuis } from './donnees.js';
import { trajets, calendrier, phase } from './modele.js';
import { actif, menageCache } from './coffre.js';
import { pastille } from './identite.js';

export let globe, calque, traces, decor;
/* ---- Éléments communs ---- */
export function drapeau(code, classe = '') { const i = monde.pays[code]?.d; if (i === undefined) return h(`span.drap${classe}`, { 'aria-hidden': 'true', style: 'background:var(--ciel)' }); return h(`span.drap${classe}`, { 'aria-hidden': 'true', style: `background-position:${((i % 16) / 15) * 100}% ${(Math.floor(i / 16) / 15) * 100}%` }); }
let minuterie = 0;
export function dire(texte, action, faire) { const b = h('div', h('span', texte), action ? h('button', { onclick: () => { $('annonce').replaceChildren(); faire(); } }, action) : null); $('annonce').replaceChildren(b); clearTimeout(minuterie); minuterie = setTimeout(() => { if (b.isConnected) $('annonce').replaceChildren(); }, action ? 7000 : 3400); }
/* Boîte de dialogue. Renvoie la fonction qui la ferme. */
let avantBoite = null, finBoite = null;
export function dialogue(titre, contenu, { fin } = {}) {
  if (!$('dialogue').hidden) fermerDialogue(); avantBoite = document.activeElement; finBoite = fin || null;
  const d = h('div', { role: 'dialog', 'aria-modal': 'true', 'aria-label': titre, tabindex: '-1' }, h('div.entre', h('h2', titre), h('button.carre', { 'aria-label': 'Fermer', onclick: () => fermerDialogue() }, ico('croix'))), contenu);
  $('dialogue').replaceChildren(d); $('dialogue').hidden = false; d.focus({ preventScroll: true }); return fermerDialogue;
}
export function fermerDialogue() { if ($('dialogue').hidden) return; $('dialogue').hidden = true; $('dialogue').replaceChildren(); const f = finBoite; finBoite = null; avantBoite?.isConnected && avantBoite.focus({ preventScroll: true }); f?.(); }
export const confirmer = (titre, texte, oui, faire) => dialogue(titre, [h('p', texte), h('div.actions', h('button.btn', { onclick: () => fermerDialogue() }, 'Annuler'), h('button.btn.danger', { onclick: () => { fermerDialogue(); faire(); } }, oui))]);
/* Écran entier, au-dessus de tout (maquette, film, passeport) */
let finPlein = null;
export function pleinEcran(contenu, fin) { fermerPlein(); $('plein').replaceChildren(contenu); $('plein').hidden = false; finPlein = fin; globe.arretee = true; return fermerPlein; }
export function fermerPlein() { if ($('plein').hidden) return; $('plein').hidden = true; $('plein').replaceChildren(); globe.arretee = false; globe.sale = true; const f = finPlein; finPlein = null; f?.(); }

/* ---- Feuille : trois hauteurs sur téléphone, panneau fixe sur grand écran ---- */
const cote = () => innerWidth >= 900 || (innerWidth > innerHeight && innerHeight < 560 && innerWidth >= 640);
let pos = 'mi', yFeuille = 0;
const hauteurs = () => { const H = $('feuille').offsetHeight, nav = $('onglets').offsetHeight, t = $('tete').offsetHeight; return { haut: 0, mi: Math.max(0, H - Math.round(innerHeight * 0.52)), bas: Math.max(0, H - nav - t - 4) }; };
export function poser(p = pos, ms = 340) {
  pos = p; const f = $('feuille'); if (cote()) { globe?.marges({ h: 70, b: 10, d: 0, g: f.offsetLeft + f.offsetWidth }, ms); f.classList.add('haute'); return; }
  const a = hauteurs(); yFeuille = a[p]; f.style.setProperty('--y', `${yFeuille}px`); f.classList.toggle('haute', p === 'haut'); f.classList.toggle('basse', p === 'bas');
  const vis = f.offsetHeight - a[p === 'haut' ? 'mi' : p]; document.querySelector('.app').style.setProperty('--visible', `${vis}px`); globe?.marges({ h: 64, b: vis, g: 0, d: 0 }, ms); $('corps').inert = p === 'bas';
}
export const position = () => pos;
function glisser() {
  const f = $('feuille'), c = $('corps'); let g = null;
  const debut = (y, x, cible) => { g = { y, x, y0: yFeuille, t: performance.now(), corps: c.contains(cible), sens: null, vy: 0, py: y }; };
  const bouge = (y, x, e) => {
    if (!g || cote()) return; const dy = y - g.y, dx = x - g.x;
    if (!g.sens) { if (Math.hypot(dx, dy) < 6) return; if (Math.abs(dx) > Math.abs(dy)) { g.sens = 'non'; return; } g.sens = !g.corps || pos !== 'haut' || (c.scrollTop <= 0 && dy > 0) ? 'feuille' : 'non'; if (g.sens === 'feuille') { f.classList.add('tire'); g.y = y; } }
    if (g.sens !== 'feuille') return; if (e.cancelable) e.preventDefault(); const a = hauteurs(), t = performance.now(); g.vy = 0.6 * g.vy + 0.4 * ((y - g.py) / Math.max(1, t - g.t)); g.t = t; g.py = y; yFeuille = Math.min(a.bas + 20, Math.max(0, g.y0 + y - g.y)); f.style.setProperty('--y', `${yFeuille}px`);
  };
  const fin = () => { if (!g) return; const s = g.sens, v = g.vy; g = null; if (s !== 'feuille') return; f.classList.remove('tire'); const a = hauteurs(), o = ['haut', 'mi', 'bas'], vise = yFeuille + v * 170; let p = o.reduce((m, x) => (Math.abs(a[x] - vise) < Math.abs(a[m] - vise) ? x : m), 'mi'); if (Math.abs(v) > 0.45) { const i = o.indexOf(pos), k = o.filter((x) => (v < 0 ? a[x] < yFeuille + 4 : a[x] > yFeuille - 4)); if (k.length) p = v < 0 ? k.at(-1) : k[0]; if (p === pos && i >= 0) p = o[Math.min(2, Math.max(0, i + (v > 0 ? 1 : -1)))]; } poser(p); };
  f.addEventListener('touchstart', (e) => { if (e.touches.length === 1) debut(e.touches[0].clientY, e.touches[0].clientX, e.target); }, { passive: true });
  f.addEventListener('touchmove', (e) => bouge(e.touches[0].clientY, e.touches[0].clientX, e), { passive: false });
  f.addEventListener('touchend', fin); f.addEventListener('touchcancel', fin);
  const s = (e) => bouge(e.clientY, e.clientX, e), l = () => { fin(); removeEventListener('pointermove', s); removeEventListener('pointerup', l); };
  $('tete').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.target.closest('button,input')) return; debut(e.clientY, e.clientX, e.target); addEventListener('pointermove', s); addEventListener('pointerup', l); });
  c.addEventListener('wheel', (e) => { if (!cote() && pos !== 'haut' && e.deltaY > 0) poser('haut'); }, { passive: true });
  f.addEventListener('focusin', (e) => { if (!cote() && pos !== 'haut' && c.contains(e.target) && (e.target.matches('input:not([type=checkbox]),textarea,select') || e.target.getBoundingClientRect().bottom > innerHeight - $('onglets').offsetHeight)) poser('haut'); });
}

/* ---- Écrans et retour ---- */
const ecrans = {}; export const declarer = (o) => Object.assign(ecrans, o);
const pile = []; let sortie = [];
// Ce qu'un écran veut arrêter quand on le quitte (animation, minuterie, géolocalisation).
export const enSortant = (f) => sortie.push(f);
const quitter = () => { const s = sortie; sortie = []; for (const f of s) try { f(); } catch (e) { console.error(e); } };
export const ecran = () => pile.at(-1);
export function montrer({ titre, sous, boutons, tete, corps, pied, pos: p, garder = false }) {
  const e = ecran(), retour = pile.length > 1, c = $('corps'), haut = c.scrollTop;
  $('tete').replaceChildren(h('button.poignee', { 'aria-label': 'Agrandir ou réduire', onclick: () => poser(pos === 'haut' ? 'bas' : pos === 'mi' ? 'haut' : 'mi') }), h('div.titres', retour ? h('button.carre.retour', { 'aria-label': 'Retour', onclick: reculer }, ico('retour')) : null, h('div.t', h('h1', titre), sous ? h('small', sous) : null), boutons || null), ...(tete ? [tete].flat() : []));
  c.replaceChildren(...[corps].flat(4).filter((x) => x !== null && x !== undefined && x !== false && x !== '')); $('pied').hidden = !pied; $('pied').replaceChildren(...[pied].flat(3).filter(Boolean));
  c.scrollTop = garder ? haut : e?.scroll || 0; if (e && !garder) e.scroll = 0;
  if (!garder) { poser(e?.pos || p || (pos === 'bas' ? 'mi' : pos)); if (e) e.pos = null; } else if (pos === 'bas') poser('bas', 0);
}
const lancer = (garder) => { const e = ecran(); quitter(); for (const b of $('onglets').children) b.toggleAttribute('aria-current', b.dataset.k === e.onglet); const f = ecrans[e.nom]; if (!f) throw new Error(`écran ${e.nom}`); f(e.arg, garder); };
export function ouvrir(nom, arg) { const e = ecran(); if (e) { e.scroll = $('corps').scrollTop; e.pos = pos; } pile.push({ nom, arg, onglet: e?.onglet || 'explorer' }); lancer(); }
export function remplacer(nom, arg) { const e = ecran(); Object.assign(e, { nom, arg, scroll: 0, pos: null }); lancer(); }
export const rafraichir = () => { const e = ecran(); if (e) { e.garder = true; lancer(true); e.garder = false; } };
export function aller(onglet, arg) { const deja = pile.length === 1 && ecran().onglet === onglet && pos === 'bas'; pile.length = 0; pile.push({ nom: onglet, arg, onglet }); viderRecherche(); choix.lieu = null; choix.resultats = []; choix.autour = []; choix.jour = null; choix.vue = null; lancer(); if (deja) poser('mi'); }
export function reculer() {
  if (!$('dialogue').hidden) { fermerDialogue(); return true; } if (!$('plein').hidden) { fermerPlein(); return true; }
  if (pile.length > 1) { const p = pile.pop(); if (p.nom === 'recherche') viderRecherche(); if (p.nom === 'lieu') choix.lieu = null; choix.autour = []; lancer(); return true; }
  if (pos === 'haut' && !cote()) { poser('mi'); return true; } if (ecran()?.onglet !== 'explorer') { aller('explorer'); return true; } return false;
}
let piege = false; const poserPiege = () => { if (!piege) { piege = true; history.pushState({ monvoyage: 1 }, ''); } };
addEventListener('popstate', () => { if (!piege) return; piege = false; if (reculer()) poserPiege(); else history.back(); }); addEventListener('pointerup', poserPiege);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('dialogue').hidden) fermerDialogue(); else if (!$('plein').hidden) fermerPlein(); else if (pile.length > 1) reculer(); } });
$('dialogue').addEventListener('pointerdown', (e) => { if (e.target === $('dialogue')) fermerDialogue(); });

/* ---- Barre du haut ---- */
let champ, effacer;
function barre() {
  let t = 0; champ = h('input', { type: 'search', placeholder: 'Ville, pays, hôtel, monument…', 'aria-label': 'Chercher un lieu', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', onfocus: () => { if (ecran()?.nom !== 'recherche') ouvrir('recherche', { q: champ.value }); }, oninput: () => { effacer.hidden = !champ.value; clearTimeout(t); t = setTimeout(() => { if (ecran()?.nom === 'recherche') remplacer('recherche', { q: champ.value }); else ouvrir('recherche', { q: champ.value }); }, 110); } });
  effacer = h('button', { 'aria-label': 'Effacer', hidden: true, onclick: () => { const r = ecran()?.nom === 'recherche'; viderRecherche(); if (r) reculer(); } }, ico('croix'));
  const f = h('div.recherche', { role: 'search', onclick: (e) => { if (!e.target.closest('button')) champ.focus(); } }, ico('loupe'), champ, effacer);
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); champ.blur(); const a = { q: champ.value, valide: true }; if (ecran()?.nom === 'recherche') remplacer('recherche', a); else ouvrir('recherche', a); } });
  $('haut').replaceChildren(f, h('button.rond', { 'aria-label': 'Choisir les affichages du globe', onclick: () => { if (ecran()?.nom === 'affichages') reculer(); else ouvrir('affichages'); } }, ico('couches')), h('button.rond', { 'aria-label': 'Mon compte', onclick: () => ecran()?.nom !== 'compte' && ouvrir('compte') }));
  moi();
}
export const viderRecherche = () => { if (champ) { champ.value = ''; champ.blur(); effacer.hidden = true; } };
export const chercherTexte = (q) => { champ.value = q; effacer.hidden = !q; };
export function moi() { const c = actif(), b = $('haut').lastElementChild; b.replaceChildren(c && c.nom !== 'Moi' ? pastille(c) : ico('personne')); }
const ONGLETS = [['explorer', 'Explorer', 'boussole'], ['voyage', 'Voyage', 'trajet'], ['preparer', 'Préparer', 'valise'], ['budget', 'Budget', 'bourse'], ['souvenirs', 'Souvenirs', 'photo']];
function outils() {
  const nord = h('button', { 'aria-label': 'Remettre le nord en haut', hidden: true, onclick: () => globe.aller({ ...globe.vue, inc: 0, cap: 0 }, { ms: 500 }) }, ico('boussole')), relief = h('button', { 'aria-label': 'Vue inclinée', onclick: () => { const v = globe.vue, i = v.inc > 8 ? 0 : 56; globe.aller({ ...v, inc: i, cap: i ? v.cap : 0, d: i ? Math.min(v.d, 0.75) : v.d }, { ms: 800 }); } }, '3D');
  $('outils').replaceChildren(nord, relief, h('button', { 'aria-label': 'Survoler cet endroit en avion', onclick: () => import('./survol.js').then((s) => s.survoler()) }, ico('avion')), h('button', { 'aria-label': 'Ma position', onclick: () => ouvrir('ici') }, ico('cible')), h('div.paire', h('button', { 'aria-label': 'Zoomer', onclick: () => globe.aller({ ...globe.vue, d: globe.vue.d * 0.55 }, { ms: 350 }) }, ico('plus')), h('button', { 'aria-label': 'Dézoomer', onclick: () => globe.aller({ ...globe.vue, d: globe.vue.d * 1.8 }, { ms: 350 }) }, ico('moins'))));
  globe.surVue = (v) => { nord.hidden = v.inc < 3 && Math.abs(v.cap) < 3; nord.firstChild.style.rotate = `${-v.cap}deg`; relief.setAttribute('aria-pressed', String(v.inc > 8)); };
}

/* ---- Ce que montre le globe ---- */
export const choix = { lieu: null, resultats: [], autour: [], jour: null, photos: null, vue: null, moi: null, sansVoyage: false };
let signature = '';
export function peindre(o = {}) {
  Object.assign(choix, o); const v = voyage(), voir = D.reglages.voir, m = [], routes = [], avec = v && voir.trajets && !choix.sansVoyage;
  if (avec) {
    if (v.depart) m.push({ id: 'maison', type: 'etape', icone: 'maison', nom: v.depart.nom, lon: v.depart.lon, lat: v.depart.lat, rang: 50, lieu: v.depart });
    v.etapes.forEach((e, i) => m.push({ id: `e${e.id}`, type: 'etape', num: i + 1, nom: e.nom, lon: e.lon, lat: e.lat, rang: 60 - i, actif: choix.etape === e.id, etape: e }));
    const c = calendrier(v), p = phase(v), auj = v.debut ? Math.round((Date.now() - new Date(`${v.debut}T00:00:00`)) / 864e5 - 0.5) : -1;
    for (const t of trajets(v)) routes.push({ id: t.id, de: [t.de.lon, t.de.lat], a: [t.a.lon, t.a.lat], mode: t.mode, fait: p === 'apres' || (p === 'pendant' && t.jour < auj) ? 1 : 0 }); void c;
  }
  if (choix.jour) { choix.jour.forEach((l, i) => l.lat !== null && l.lat !== undefined && m.push({ id: `l${l.id}`, type: 'lieu', cat: l.type, num: l.type === 'hotel' ? 0 : l.num, nom: l.nom, lon: l.lon, lat: l.lat, rang: 40 - i, lieuVoyage: l })); }
  for (const l of choix.autour) if (!l.loinCache || globe.vue.d < 0.03) m.push({ id: `a${l.id}`, type: 'lieu', cat: l.cat, nom: l.nom, lon: l.lon, lat: l.lat, rang: l.connu ? 20 : 10, lieu: l, actif: choix.lieu && choix.lieu.id === l.id });
  for (const l of choix.resultats) if (!choix.lieu) m.push({ id: `r${l.nom}${l.lat}`, type: 'resultat', nom: l.nom, lon: l.lon, lat: l.lat, rang: 70, lieu: l });
  if (choix.lieu && !choix.lieu.estPays) m.push({ id: 'choisi', type: 'resultat', nom: choix.lieu.nom.replace(/ \(.*\)/, ''), lon: choix.lieu.lon, lat: choix.lieu.lat, rang: 90, lieu: choix.lieu, actif: 1 });
  if (choix.moi) m.push({ id: 'moi', type: 'moi', lon: choix.moi.lon, lat: choix.moi.lat, rang: 45 });
  for (const e of D.envies) if (voir.envies !== 0 && !e.estPays) m.push({ id: `v${e.nom}`, type: 'lieu', cat: 'envie', nom: e.nom, lon: e.lon, lat: e.lat, rang: 5, lieu: e, envie: 1 });
  if (choix.photos && voir.photos) m.push(...choix.photos);
  // Un même lieu ne s'écrit qu'une fois : le repère le plus important reste.
  const noms = new Map(); for (const q of [...m].sort((a, b) => (b.actif ? 1 : 0) - (a.actif ? 1 : 0) || b.rang - a.rang)) if (q.nom) { const k = sansAccent(q.nom), l = noms.get(k) || []; if (l.some((x) => Math.abs(x.lat - q.lat) < 0.04 && Math.abs(x.lon - q.lon) < 0.04)) q.double = 1; else noms.set(k, [...l, q]); }
  const vus = m.filter((q) => !q.double); if (choix.lieu) for (const q of vus) if (q.etape && Math.abs(q.lat - choix.lieu.lat) < 0.04 && Math.abs(q.lon - choix.lieu.lon) < 0.04 && !vus.some((x) => x.id === 'choisi')) q.actif = true;
  calque.voir = { ...voir, photos: 1, lieux: 1 }; calque.mettre(vus);
  if (choix.jour?.length) { const pts = choix.jour.filter((l) => l.lat !== null && l.lat !== undefined); for (let i = 1; i < pts.length; i++) routes.push({ id: `j${i}`, de: [pts[i - 1].lon, pts[i - 1].lat], a: [pts[i].lon, pts[i].lat], mode: 'pied', fait: 1, coul: 0x0c2a36 }); }
  const s = JSON.stringify(routes); if (s !== signature) { signature = s; traces.mettre(routes); traces.vehicule(null, null); }
  const pays = choix.lieu?.estPays ? [choix.lieu.pays] : avec ? [...new Set(v.etapes.map((e) => e.pays).filter(Boolean))] : [], k = pays.join(); if (k !== globe.choix.join()) { globe.choix = pays; globe.dessinerBase(); }
  decor.voir = { monuments: voir.monuments, nuages: voir.nuages }; globe.sale = true;
}
// Après un film ou une affiche : on repose les trajets de l'écran.
export const redessiner = () => { signature = ''; peindre(); };
// Déplace la caméra vers un lieu ou un groupe de lieux.
export function viser(x, o = {}) { if (!x || (Array.isArray(x) && !x.length)) return Promise.resolve(false); if (Array.isArray(x) && x.length > 1) return globe.aller(globe.vuePour(x.map((p) => (Array.isArray(p) ? p : [p.lon, p.lat])), { part: 0.72, min: 0.006, ...o }), o); const p = Array.isArray(x) ? x[0] : x, q = Array.isArray(p) ? { lon: p[0], lat: p[1] } : p, d = o.d ?? (q.estPays ? Math.min(LOIN, Math.max(0.09, Math.sqrt(q.k || 6) * 0.062)) : q.genre === 'ile' || q.genre === 'nature' ? 0.13 : q.ville ? 0.05 : q.point ? 0.09 : 0.02); return globe.aller({ lon: q.lon, lat: q.lat, d, inc: o.inc ?? 0, cap: o.cap ?? 0 }, o); }
export const voirVoyage = (v = voyage(), o) => { const p = v ? [...(v.depart ? [v.depart] : []), ...v.etapes] : []; return p.length ? viser(p.length > 1 ? p : p[0], o) : Promise.resolve(false); };
let tour = 0;
// Un véhicule parcourt le voyage une fois, puis s'arrête : le globe redevient calme et la batterie est tranquille.
export function promener(v = voyage()) {
  arreterPromenade(); if (!v || calme() || !D.reglages.voir.trajets) return; const l = traces.liste.filter((r) => !String(r.id).startsWith('j')); if (!l.length) return; const debut = performance.now() + 700, durees = l.map((r) => 1100 + Math.min(2600, r.ch.w * 3400)), total = durees.reduce((a, b) => a + b, 0), moi = ++tour;
  const f = (t) => { if (moi !== tour) return false; let x = t - debut; if (x < 0) return false; if (x > total) { arreterPromenade(); return false; } let i = 0; while (x > durees[i]) { x -= durees[i]; i++; } const k = x / durees[i]; traces.vehicule(l[i].id, k * k * (3 - 2 * k)); return true; }; f.promenade = true; globe.mouvant.add(f); enSortant(arreterPromenade);
}
export function arreterPromenade() { tour++; for (const f of globe.mouvant) if (f.promenade) globe.mouvant.delete(f); traces.vehicule(null, null); globe.sale = true; }

const crediter = (t) => { if ($('credit').textContent !== t) $('credit').textContent = t; };
export const modifierGlobe = () => { const r = D.reglages; Object.assign(globe.reglages, { quad: r.quad, jour: r.jour, front: r.front }); globe.manege = r.tourne ? 2.2 : 0; };
function brancher() {
  calque.pays = monde.pays; calque.reperes = monde; calque.decor = decor; decor.installer(monde); decor.epingles = () => calque.marques.filter((m) => m.type === 'etape' || m.type === 'resultat');
  let ob = { l: [], t: -1e9 }; calque.obstacles = () => { const t = performance.now(); if (t - ob.t > 350) { ob = { t, l: [...document.querySelectorAll('#haut > *, #outils > *, #legende, #feuille, #credit')].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect()).filter((b) => b.width).map((b) => [b.left - 2, b.top - 2, b.right + 2, b.bottom + 2]) }; } return ob.l; };
  let vv = { l: [], t: 0, enCours: false };
  calque.voisinage = () => { const t = performance.now(); if (!vv.enCours && t - vv.t > 260) { const b = globe.bornesVue(), k = b && [b.o, b.e, b.s, b.n].map((x) => x.toFixed(b.e - b.o < 2 ? 2 : 1)).join(); if (b && k !== vv.k) { vv.k = k; vv.t = t; vv.enCours = true; villesVue(b.o, b.e, b.s, b.n, 70).then((l) => { vv.l = l; globe.sale = true; }).finally(() => { vv.enCours = false; }); } } return vv.l; };
  const versLieu = (l) => { champ.blur(); if (ecran()?.nom === 'lieu') remplacer('lieu', l); else ouvrir('lieu', l); };
  calque.surClic = (z) => { const m = z.marque; if (m) { if (m.surClic) return m.surClic(m); if (m.etape) return ouvrir('etape', m.etape.id); if (m.lieuVoyage) return ouvrir('lieuVoyage', m.lieuVoyage.id); if (m.lieu) return versLieu(m.lieu); return; } if (z.lieu) versLieu(completer(z.lieu)); };
  calque.surVide = async (p) => { champ.blur(); if (!p) { if (!cote()) poser('bas'); return; } if (globe.vue.d > 0.1) { const c = await globe.paysA(...p); if (c && monde.pays[c]) return versLieu({ nom: nomPays(c), pays: c, estPays: true, lon: monde.pays[c].e?.[0] ?? p[0], lat: monde.pays[c].e?.[1] ?? p[1], tz: monde.pays[c].z?.[0], k: monde.pays[c].k }); } if (!cote()) poser(pos === 'bas' ? 'mi' : 'bas'); };
  calque.surAppui = async (p) => { champ.blur(); const s = await situer(...p), pres = s?.proche && s.proche.km < 3 ? s.proche.nom : null; versLieu({ nom: pres ? `Près ${de(pres)}` : 'Point choisi', lon: +p[0].toFixed(5), lat: +p[1].toFixed(5), pays: s?.pays || await globe.paysA(...p), tz: s?.tz, point: true, proche: s?.proche }); };
  calque.surPrise = () => { champ.blur(); arreterPromenade(); if (!cote() && pos === 'haut') poser('mi'); };
}
// Un nom touché sur le globe devient un lieu complet (pays, fuseau).
export function completer(l) { const q = monde.lieux.find((x) => x[0] === l.nom || x[0].replace(/ \(.*\)/, '') === l.nom); if (q) return { nom: q[0], lon: q[1], lat: q[2], pays: q[3], genre: q[4], tz: monde.fuseaux[q[6]] }; const v = monde.villes.find((x) => x[0] === l.nom && Math.abs(x[2] - l.lat) < 0.1); return { nom: l.nom, lon: l.lon, lat: l.lat, pays: l.pays || v?.[3] || '', ville: true, ...(l.tz ? { tz: l.tz } : {}) }; }

export async function demarrer() {
  chargerDonnees(); reseau.actif = !!D.reglages.enLigne; surEchec(() => dire('Plus de place pour enregistrer. Fais une sauvegarde, puis libère de la place.'));
  const app = document.querySelector('.app'); app.classList.toggle('cote', cote());
  globe = new Globe($('globe')); calque = new Calque($('calque'), globe); traces = new Traces(globe); decor = new Decor(globe);
  const taille = () => { app.classList.toggle('cote', cote()); const r = Math.min(devicePixelRatio || 1, 2), rg = Math.min(r, Math.max(1, Math.sqrt(3.2e6 / (innerWidth * innerHeight)))); globe.taille(innerWidth, innerHeight, rg); calque.taille(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 3)); poser(pos, 0); };
  barre(); $('onglets').replaceChildren(...ONGLETS.map(([k, t, i]) => h('button', { 'data-k': k, onclick: () => aller(k) }, ico(i), h('span', t))));
  modifierGlobe(); globe.style = D.reglages.style in STYLES ? D.reglages.style : 'atlas';
  await Promise.all([chargerMonde(), import('./explorer.js'), import('./lieu.js'), import('./voyage.js'), import('./preparer.js'), import('./budget.js'), import('./souvenirs.js'), import('./affichages.js'), import('./compte.js')]);
  for (const x of [app, document.documentElement, document.body]) x.addEventListener('scroll', () => { x.scrollTop = 0; x.scrollLeft = 0; });
  globe.surRepos = () => { if (['satellite', 'atlas'].includes(globe.style) && reseau.actif && navigator.onLine !== false) import('./satellite.js').then((s) => s.detailler(globe, crediter)); else crediter(''); };
  brancher(); outils(); glisser(); globe.mettreStyle(globe.style, 0); const d = depuis(); if (d) Object.assign(globe.vue, { lon: d.lon + 6, lat: d.lat * 0.55 });
  taille(); let tr = 0; addEventListener('resize', () => { cancelAnimationFrame(tr); tr = requestAnimationFrame(taille); }); new ResizeObserver(() => { if (pos === 'bas') poser('bas', 0); }).observe($('tete'));
  const { appliquerTheme } = await import('./affichages.js');
  const onglet = location.hash.slice(1); pile.push({ nom: ONGLETS.some(([k]) => k === onglet) ? onglet : 'explorer', onglet: ONGLETS.some(([k]) => k === onglet) ? onglet : 'explorer' }); lancer(); poser(pos, 0);
  document.fonts.ready.then(() => { calque.mes = null; globe.sale = true; }); globe.pret.then(() => { $('charge').hidden = true; appliquerTheme(0); setTimeout(prechauffer, 1500); setTimeout(menageCache, 9000); }).catch((e) => { console.error(e); $('charge').textContent = 'Le globe ne s’est pas chargé. Vérifie ta connexion, puis recharge la page.'; });
  globe.cadran = 0; if (!calme()) { const v = { ...globe.vue }; Object.assign(globe.vue, { lon: v.lon - 70, d: LOIN * 1.35 }); globe.pret.then(() => globe.aller({ ...v, d: LOIN }, { ms: 1900 })); }
}
export { cote, sansAccent };

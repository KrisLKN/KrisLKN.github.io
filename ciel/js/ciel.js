// Le ciel vivant : boucle de dessin, astre choisi, visée au téléphone, flèche, calage de la boussole, caméra.
import { $, h, ico, svg, nombre, calme } from './dom.js';
import { DEG, borne, azAlt, angle, ecartAngle, pdt, horizon, transp, fois, auVent } from './maths.js';
import { E, ici, temps, garder } from './etat.js';
import { CORPS, constellationDe, positions } from './astres.js';
import { leConst } from './catalogue.js';
import { Voute } from './voute.js';
import { Calque } from './calque.js';
import { Viseur, possible } from './capteurs.js';
import { declinaison } from './magnetisme.js';
import { dire, taire, dialogue, enPlein, suivreMarges, ouvrir, aller, ecran, cote } from './coquille.js';
import { miniature } from './vignettes.js';
import { phraseCourte, prochaineFois, article } from './fiche.js';

export let cat, V, C, viseur; let magnetisme = null, ratio = 1, dernier = 0, lents = 0, periode = 0, marges = { h: 60, b: 160, g: 0, d: 0 }, videoFlux = null, champAvant = 78, eveil = null;
export const jeu = { prend: false }; // un jeu en cours commande lui-même les constellations allumées
export const extras = new Set(); // choses ajoutées au ciel : station spatiale, radiant d'étoiles filantes
export function monter(catalogue) {
  cat = catalogue; V = new Voute($('ciel'), cat); C = new Calque($('calque'), V, cat); viseur = new Viseur(V); V.reglages = E.reglages; ratio = Math.min(devicePixelRatio || 1, 2.5);
  C.obstacles = () => obstacles; C.surTouche = (o, x, y) => { if (jeu.prend) { jeu.toucher?.(x, y); return; } choisir(o, { va: false }); }; C.surDouble = (x, y) => { if (jeu.prend) { jeu.toucher?.(x, y); return; } const o = C.sous(x, y, 1.2); if (o && !viseur.actif) choisir(o); else V.aller({ ...vers(V.sous(x, y)), champ: V.vue.champ * 0.45 }, { ms: 420 }); };
  C.surGlisse = () => { if (viseur.actif && !calage) { arreterViser(); dire('Tu explores au doigt.', 'Viser', viser); } }; C.surZoom = () => { if (V.camera) { E.reglages.champCamera = borne(V.vue.champ, 30, 90); V.vue.champ = E.reglages.champCamera; garder('reglages'); } };
  suivreMarges((m) => { marges = m; }); new ResizeObserver(dimensionner).observe($('ciel')); new ResizeObserver(() => document.documentElement.style.setProperty('--hbas', `${$('bas').offsetHeight}px`)).observe($('bas')); dimensionner(); V.situer(temps.date, ici(), true); V.poserCamera(); V.atmosphere(); fetch(new URL('../data/magnetisme.json', import.meta.url)).then((r) => r.json()).then((m) => { magnetisme = m; corriger(); }).catch(() => {}); V.faibles().catch(() => {}); rouge(); requestAnimationFrame(boucle);
}
export const cadrer = (m) => { marges = m; };
const vers = (d) => { const [az, alt] = azAlt(d); return { az, alt: borne(alt, -88, 88) }; };
export function dimensionner() { const r = $('ciel').getBoundingClientRect(); if (!r.width) return; V.taille(r.width, r.height, ratio); C.taille(r.width, r.height, Math.max(ratio, Math.min(devicePixelRatio || 1, 2))); }
export const corriger = () => { if (magnetisme) viseur.decl = declinaison(magnetisme, ici().lat, ici().lon, new Date()); };
export const rouge = () => document.documentElement.classList.toggle('rouge', !!E.reglages.rouge);

/* ---- Boucle : 60 images par seconde quand ça bouge, 30 au repos, rien quand on ne regarde pas ---- */
function boucle(t) {
  requestAnimationFrame(boucle); if (document.hidden || enPlein()) { dernier = t; return; }
  const m = V.marge, but = viseur.actif ? { h: 0, b: 0, g: 0, d: 0 } : marges, ecart = Math.abs(m.h - but.h) + Math.abs(m.b - but.b) + Math.abs(m.g - but.g), vif = V.anim || viseur.actif || C.presse || V.vitesse[0] || V.vitesse[1] || temps.vitesse > 1 || ecart > 0.5 || V.fondu; if (!vif && t - dernier < 30) return;
  const brut = t - dernier, dt = Math.min(0.1, brut / 1000); dernier = t; if (vif && brut < 400) { lents = brut > 36 ? lents + 1 : Math.max(0, lents - 0.4); if (lents > 26 && ratio > 1.05) { ratio = Math.max(1, ratio * 0.8); lents = 0; dimensionner(); } }
  const k = 1 - Math.exp(-dt * 9); for (const c of ['h', 'b', 'g', 'd']) m[c] = Math.abs(but[c] - m[c]) < 0.4 ? but[c] : m[c] + (but[c] - m[c]) * k;
  V.situer(temps.date, ici()); V.anim?.pas(t); if (V.cible && !V.anim) Object.assign(V.vue, V.cible()); const [a, b] = V.vitesse; if ((a || b) && !C.presse) { V.tourner(a * dt, b * dt); const q = Math.exp(-dt * 3.4), n = Math.hypot(a, b) * q; V.vitesse = n < 0.4 ? [0, 0] : [a * q, b * q]; }
  viseur.pas(dt); if (t - periode > 170) { periode = t; observer(); } V.fondu = V.eclairer(dt); C.extra = [...extras].flatMap((f) => f() || []); V.rendre(t); if (viseur.actif) guider();
}
/* Ce qui est au milieu de l'écran : la constellation s'allume, le cartel suit */
let obstacles = [], milieu = null, cleCartel = '', noteCartel = 0, bas0 = '';
export const auCentre = () => milieu;
function observer() {
  obstacles = [...document.querySelectorAll('#haut > *, #cote > *, #bas > * > *, #bas > .cartel')].map((e) => { const r = e.getBoundingClientRect(); return [r.left - 4, r.top - 3, r.right + 4, r.bottom + 3]; });
  const u = fois(transp(V.M), horizon(V.vue.az, V.vue.alt)), id = constellationDe(u), k = cat.parId[id]; milieu = k ?? null; const ch = C.choisi;
  if (!jeu.prend) { const f = new Map(); if (ch?.t === 'const') f.set(ch.k, 1); else { if (k !== undefined && V.vue.champ > 9 && V.vue.champ < 175 && (E.reglages.traits || E.reglages.dessins)) f.set(k, V.vue.champ < 130 ? 0.85 : 0.5); if (ch?.t === 'etoile') { const c = cat.parId[cat.constEtoile(ch.k)]; if (c !== undefined) f.set(c, 0.95); } } V.fortes.clear(); for (const [a, b] of f) V.fortes.set(a, b); V.figure = ch?.t === 'figure' ? ch.k : null; }
  V.solForce = ch && !viseur.actif && V.versHorizon(C.dir(ch))[2] < -0.01 ? (V.vue.champ < 7 ? 0 : 0.42) : 0.985; $('mire').hidden = !viseur.actif;
  let o = ch; if (viseur.actif && !calage) { const h0 = horizon(V.vue.az, V.vue.alt); if (!ch || angle(V.versHorizon(C.dir(ch)), h0) > 7) { o = C.sous(V.W / 2, V.H / 2, 1.3); if (k !== undefined && (!o || (o.t === 'etoile' && cat.mag[o.k] > 3 && V.vue.champ > 26))) o = { t: 'const', k }; } } peindreBas(o);
  if (viseur.actif && viseur.source === 'ios' && viseur.precision > 25 && !alerte) { alerte = 1; dire(`Boussole imprécise : environ ${Math.round(viseur.precision)}° d’erreur possible.`, 'Caler', caler); }
}
let alerte = 0;

/* ---- Bas de l'écran : cartel et commandes ---- */
export function peindreBas(o = C.choisi, force) {
  const etat = [viseur.actif, V.camera, !!calage, temps.direct, jeu.prend, ecran().nom === 'ciel' || cote()].join(), cle = o ? cat.cle(o) : '', now = performance.now(); if (!force && etat === bas0 && cle === cleCartel && now - noteCartel < 4000) return;
  if (jeu.prend || calage) { if (etat !== bas0 || force) { bas0 = etat; if (jeu.prend) $('bas').replaceChildren(); } return; }
  const meme = !force && etat === bas0; bas0 = etat; noteCartel = now; if (meme && cle === cleCartel) { const s = $('bas').querySelector('.cartel small'); if (s && o) s.textContent = phraseCourte(o); return; } cleCartel = cle;
  if ($('bas').hidden === (ecran().nom === 'ciel' || cote())) $('bas').hidden = !$('bas').hidden;
  const cartel = o ? h('div.cartel', h('button', { style: 'display:flex;align-items:center;gap:12px;flex:1', 'aria-label': `Fiche : ${cat.nom(o)}`, onclick: () => { C.choisi = o; ouvrir('fiche', o); } }, miniature(cat, o), h('span.large', h('b', cat.nom(o)), h('small', phraseCourte(o))), ico('suite')), C.choisi && cat.cle(C.choisi) === cle ? h('button.carre', { 'aria-label': 'Ne plus suivre', onclick: () => choisir(null) }, ico('croix')) : null) : null;
  const gauche = viseur.actif ? [h('button.puce', { 'aria-pressed': String(!!V.camera), onclick: camera }, ico('camera'), 'Caméra'), h('button.puce', { onclick: caler }, ico('boussole'), 'Caler')] : [temps.direct ? null : h('button.puce', { onclick: () => temps.maintenant() }, ico('horloge'), 'Maintenant')];
  $('bas').replaceChildren(...[cartel, h('div.rangee', h('div.gauche', gauche), possible() ? h(`button.viser${viseur.actif ? '.actif' : ''}`, { onclick: viser }, ico(viseur.actif ? 'croix' : 'viser'), viseur.actif ? 'Arrêter' : 'Viser le ciel') : null)].filter(Boolean));
}

/* ---- Choisir un astre, une étoile, une constellation ---- */
export function choisir(o, { va = true } = {}) { C.choisi = o; arrive = 0; $('guide').hidden = true; peindreBas(o, true); if (o && va && !viseur.actif) regarder(o); if (o?.k === 'Sun' && viseur.actif) dire('Ne regarde jamais le Soleil en face, même à travers l’écran.'); }
export const champPour = (o) => (o.t === 'const' ? borne(cat.etendue(o.k) * 2.1, 26, 110) : o.t === 'figure' ? borne(Math.max(...cat.figures[o.k].lignes.flat().map((i) => angle(cat.u(i), cat.figures[o.k].u))) * 4.4, 8, 130) : o.t === 'objet' ? borne((cat.objets[o.k].taille || 6) / 60 * 9, 5, 34) : o.t === 'etoile' ? 42 : 46);
export const regarder = (o, { champ = champPour(o), ms, suivre = true } = {}) => V.aller(() => vers(V.versHorizon(C.dir(o))), { champ, suivre, ms });

/* ---- Visée ---- */
export async function viser() {
  if (viseur.actif) { arreterViser(); return false; } if (!possible()) { dire('Cet appareil n’a pas de capteur de mouvement. Glisse le ciel au doigt.'); return false; }
  try { await viseur.demarrer(); } catch (e) { dialogue(e.message === 'refus' ? 'Capteurs refusés' : 'Pas de capteur', [h('p', e.message === 'refus' ? 'Le téléphone n’a pas donné l’accès au mouvement et à l’orientation. Recharge la page, touche « Viser le ciel », puis choisis « Autoriser ».' : 'Cet appareil n’envoie pas sa position dans l’espace. Tu peux glisser le ciel au doigt.'), e.message === 'refus' ? h('button.btn.fort', { onclick: () => location.reload() }, 'Recharger la page') : null]); return false; }
  taire(); if (ecran().nom !== 'ciel' && !cote()) aller('ciel'); corriger(); temps.direct || temps.maintenant(); alerte = 0; if (V.vue.champ > 80 || V.vue.champ < 30) V.vue.champ = 62; peindreMire(); peindreBas(C.choisi, true); veiller(true); geste();
  if (viseur.source === 'relatif' && !viseur.cale) dialogue('Le nord est inconnu', [h('p', 'Ce téléphone ne dit pas où est le nord. Cale le ciel sur un astre que tu vois, et tout tombera à sa place.'), h('button.btn.fort', { onclick: () => { document.querySelector('#dialogue .carre').click(); caler(); } }, 'Caler le ciel')]);
  return true;
}
export function arreterViser() { if (V.camera) camera(); fermerCalage(false); viseur.arreter(); V.vue.roulis = 0; V.sale = true; $('guide').hidden = true; $('mire').hidden = true; veiller(false); peindreBas(C.choisi, true); }
// Garde l'écran allumé pendant la visée.
async function veiller(oui) { try { if (oui) eveil = await navigator.wakeLock?.request('screen'); else { await eveil?.release(); eveil = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && viseur?.actif) veiller(true); });
function peindreMire() { $('mire').replaceChildren(svg('svg', { viewBox: '0 0 62 62' }, svg('circle', { cx: 31, cy: 31, r: 23 }), svg('path', { d: 'M31 2v8M31 52v8M2 31h8M52 31h8' }))); $('mire').className = calage ? 'cale' : ''; }
// Au départ : montre le geste, le temps que la boussole soit lue.
function geste() {
  const d = h('div.geste', { 'aria-hidden': 'true' }, h('div.tel'), h('b', 'Tiens ton téléphone à plat, puis lève-le vers le ciel')), f = h('div', { style: 'position:absolute;inset:0;display:grid;place-items:center;background:rgb(4 8 20 / .66);z-index:6;padding:30px' }, d), t0 = performance.now(); document.querySelector('.app').append(f); f.onclick = () => f.remove();
  const v = () => { if (!f.isConnected) return; const t = performance.now() - t0, leve = viseur.F && viseur.F[2] > -0.35; if (!viseur.actif || t > 9000 || (t > 1900 && viseur.pret && leve)) { f.remove(); if (viseur.actif && !viseur.cale && viseur.source !== 'relatif' && !sessionStorage.dit) { try { sessionStorage.dit = 1; } catch {} setTimeout(() => viseur.actif && !calage && dire('Le ciel te semble décalé ? Cale la boussole.', 'Caler', caler), 5200); } } else setTimeout(v, 120); }; v();
}
/* La flèche qui mène à l'astre cherché */
let arrive = 0;
function guider() {
  const o = C.choisi, g = $('guide'); if (!o || calage || jeu.prend) { g.hidden = true; return; } const ht = V.versHorizon(C.dir(o)), F = horizon(V.vue.az, V.vue.alt), d = angle(F, ht), p = V.projeter(ht), dedans = p && Math.hypot(p.x - V.W / 2, p.y - V.H / 2) < Math.min(V.W, V.H) * 0.3, now = performance.now();
  if (dedans) { if (!arrive) { arrive = now; navigator.vibrate?.(35); } if (now - arrive > 2200) { g.hidden = true; return; } } else if (arrive && now - arrive > 2200 && p && p.x > 0 && p.x < V.W && p.y > 0 && p.y < V.H) { g.hidden = true; return; } else if (!dedans) arrive = 0;
  g.hidden = false; const fl = (g.fl ??= h('div.fl', ico('fleche'))), t1 = (g.t1 ??= h('b')), t2 = (g.t2 ??= h('small')); if (!fl.isConnected) g.replaceChildren(fl, h('div.mots', t1, t2)); const B = V.B, x = ht[0] * B[0] + ht[1] * B[1] + ht[2] * B[2], y = ht[0] * B[3] + ht[1] * B[4] + ht[2] * B[5], a = Math.atan2(x, y); fl.hidden = dedans; if (!dedans) { const R = Math.min(V.W, V.H) * 0.27; fl.style.transform = `translate(${Math.sin(a) * R}px, ${-Math.cos(a) * R}px) rotate(${a}rad)`; }
  const nom = cat.nom(o), [az, alt] = azAlt(ht), da = ecartAngle(az, V.vue.az), dh = alt - V.vue.alt, plat = Math.abs(da) * Math.cos(Math.min(80, Math.abs(V.vue.alt)) / DEG); if (dedans) { t1.textContent = nom; t2.textContent = alt < -0.5 ? 'C’est là, sous l’horizon' : 'C’est là'; return; }
  t1.textContent = plat > Math.abs(dh) ? `Tourne à ${da > 0 ? 'droite' : 'gauche'}` : dh > 0 ? 'Lève le téléphone' : 'Baisse le téléphone'; t2.textContent = `${nom} : encore ${Math.round(d)}°${alt < -0.5 ? ', sous l’horizon' : ''}`;
}

/* ---- Caler la boussole sur un astre que l'on voit vraiment ---- */
export let calage = null;
export function reperes() { // du plus brillant au moins brillant, ni trop bas ni trop haut
  const jour = V.altSoleil > -5, l = []; for (const id of ['Moon', 'Venus', 'Jupiter', 'Mars', 'Saturn']) l.push([{ t: 'astre', k: id }, V.mags[id]]); for (let i = 0; i < cat.n && cat.mag[i] < 1.5; i++) if (cat.noms.get(i)?.[0]) l.push([{ t: 'etoile', k: i }, cat.mag[i]]); return l.map(([o, m]) => ({ o, m, alt: azAlt(V.versHorizon(C.dir(o)))[1] })).filter((x) => x.alt > 7 && x.alt < 68 && x.m < (jour ? -5 : 1.5)).sort((a, b) => a.m - b.m).slice(0, 6);
}
export function caler() {
  if (!viseur.actif) return; taire(); calage = { avant: [viseur.calage, viseur.cale] }; $('guide').hidden = true; peindreMire(); peindreBas(null, true); C.tirer = (d) => { viseur.caler(viseur.calage - d); if (!calage.main) { calage.main = true; if (calage.o) centrer(calage.o); else choixCalage(); } }; choixCalage();
}
function choixCalage() {
  const l = reperes(), bouton = (t, f, fort) => h(`button.btn${fort ? '.fort' : ''}`, { onclick: f }, t);
  $('bas').replaceChildren(carteCalage('Caler la boussole', calage.main ? 'Le ciel est-il bien posé sur le vrai ?' : l.length ? 'Choisis un astre que tu vois vraiment dans le ciel.' : 'Aucun astre brillant n’est bien placé. Fais glisser le ciel au doigt pour le poser sur un repère que tu connais.', l.length && !calage.main ? h('div.puces', l.map(({ o }) => h('button.puce', { onclick: () => centrer(o) }, cat.nom(o)))) : null, h('div.actions', bouton('Annuler', () => fermerCalage(true)), viseur.cale && !calage.main ? bouton('Effacer', () => { viseur.oublier(); fermerCalage(false); dire('Correction effacée.'); }) : null, calage.main || !l.length ? bouton('C’est bon', () => { fermerCalage(false); dire('Boussole corrigée.'); }, true) : null)));
}
const carteCalage = (titre, texte, ...c) => h('div.carte', { style: 'background:var(--panneau);border:1px solid var(--or);width:100%;max-width:460px' }, h('h2', titre), h('p', texte), ...c);
function centrer(o) {
  calage.o = o; C.choisi = o; const l = article(o); $('bas').replaceChildren(carteCalage(`Mets ${l} au centre`, `Dans la réalité : vise ${l} avec le dos du téléphone, au milieu du cercle. Avec la caméra, c’est plus facile. Tu peux aussi faire glisser le ciel au doigt.`, h('div.actions', h('button.btn', { 'aria-pressed': String(!!V.camera), onclick: camera }, ico('camera'), 'Caméra'), h('button.btn.fort', { onclick: () => valider(o) }, 'C’est au centre')), h('button.lien', { style: 'justify-self:center;min-height:36px', onclick: () => fermerCalage(!calage.main) }, calage.main ? 'Garder le réglage au doigt' : 'Annuler')));
}
function valider(o, quandMeme) {
  const [az, alt] = azAlt(V.versHorizon(C.dir(o))), m = viseur.mesurer([az, alt]); // La hauteur vient du gyroscope, elle est fiable : elle sert de contrôle.
  if (Math.abs(m.haut) > 8 && !quandMeme) { $('bas').replaceChildren(carteCalage('Es-tu sûr ?', `Tu vises à ${Math.round(viseur.F ? azAlt(viseur.F)[1] : 0)}° de haut. ${article(o, true)} est à ${Math.round(alt)}°.`, h('div.actions', h('button.btn', { onclick: () => valider(o, true) }, 'Garder quand même'), h('button.btn.fort', { onclick: () => centrer(o) }, 'Recommencer')))); return; }
  viseur.caler(m.d); const n = Math.round(Math.abs(m.d)); fermerCalage(false); dire(n < 1 ? 'La boussole était déjà juste.' : `Boussole corrigée de ${n}°.`);
}
export function fermerCalage(annuler) { if (!calage) return; if (annuler) { const [d, c] = calage.avant; if (c) viseur.caler(d); else viseur.oublier(); } calage = null; C.tirer = null; if (viseur.actif) peindreMire(); peindreBas(C.choisi, true); }

/* ---- Caméra derrière le ciel ---- */
export async function camera() {
  const v = $('camera'); if (V.camera) { for (const t of videoFlux?.getTracks() || []) t.stop(); videoFlux = null; v.srcObject = null; v.hidden = true; V.camera = false; V.K = 1; V.vue.champ = champAvant; peindreBas(C.choisi, true); if (calage?.o) centrer(calage.o); return; }
  if (!navigator.mediaDevices?.getUserMedia) { dire('Pas de caméra accessible sur cet appareil.'); return; }
  try { videoFlux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); } catch (e) { dire(e.name === 'NotAllowedError' ? 'Accès à la caméra refusé.' : 'La caméra ne répond pas.'); return; }
  if (!viseur.actif) { for (const t of videoFlux.getTracks()) t.stop(); return; } v.srcObject = videoFlux; v.hidden = false; v.play().catch(() => {}); champAvant = V.vue.champ; V.camera = true; V.K = 0; V.vue.champ = E.reglages.champCamera; peindreBas(C.choisi, true); if (calage?.o) centrer(calage.o); else dire('Pince l’écran si le ciel et l’image n’ont pas la même taille.');
}
export { prochaineFois };

// Le film d'un pays : la caméra reste au-dessus de lui, le temps passe, ses frontières changent et ses grands moments s'arrêtent à l'écran.
import * as M from './moteur.js';
import * as Monde from './monde.js';
import * as Noms from './noms.js';
import { versX, versAn } from './temps.js';
import { glisse, tenue } from './gestes.js';
import { $, RAYON, borne, lerp, doux, etat, dit, nombre, dateEcrite, dateCourte, el } from './outils.js';

const boite = $('#pays'), bas = el('div', { id: 'recit' }); bas.hidden = true; boite.append(bas);
let pays = null, L = [], total = 0, t = 0, joue = false, k = -1, an = 2026, ferme = null, descente = 0, chefs = [], ecrits = {}; const oeil = { lat: 0, lon: 0, altitude: 4000, inclinaison: 0, azimut: 0 };
export const actif = () => !!pays;
const cote = () => bas.offsetWidth < M.W * .7; // le panneau est sur le côté
const l01 = () => (etat.langue === 'fr' ? 0 : 1), maj = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ''), nomEtat = (e) => Monde.E.noms[e][l01()];

/* ---------- Qui tenait ce territoire, année par année ---------- */
export function suite(f) { // [État, de, à, part au plus, [date, part]…] : celui qui en tenait le plus à chaque date
  const s = [], T = f.tenue || []; for (let i = 0; i < T.length; i += 3) { const [d, e, p] = T.slice(i, i + 3), fin = (T[i + 3] ?? 2027) - 1, av = s.at(-1); if (av && av[0] === e) { av[2] = fin; av[3] = Math.max(av[3], p); av[4].push([d, p]); } else s.push([e, d, fin, p, [[d, p]]]); } return s.filter((x) => x[0] >= 0);
}
const partA = (x, a) => { let p = 0; for (const [d, q] of x[4]) if (d <= a) p = q; return p; };
export const chefA = (f, a) => { // qui était à la tête de l'État qui tenait ce sol : calculé d'avance, [date, rang ou -1, titre]…
  const t = f.tete || []; let k = -1; for (let i = 0; i < t.length && t[i] <= a; i += 3) k = i; return k < 0 || t[k + 1] < 0 ? null : { chef: f.chefs[t[k + 1]], poste: f.postes[t[k + 2]] };
};

/* ---------- Le déroulé ---------- */
// Choix : 36 moments au plus, pour deux minutes environ
const PLACES = { fait: 13, regne: 3, etat: 9, monument: 2, gens: 2, chef: 5 }, DUREES = { trace: 3, naissance: 4, fait: 3.4, regne: 2.8, chef: 2.8, etat: 2.6, monument: 2.6, gens: 2.4, fin: 4 };
function moments(f) {
  const l = [], deux = (x) => ({ titre: [maj(x[0]), maj(x[1] || x[0])], texte: [maj(x[6]), maj(x[7])], lat: x[4], lon: x[5] });
  if (f.traces?.vieille) { const [a, b, n] = f.traces.vieille; l.push({ g: 'trace', an: Math.round((a + b) / 2), titre: ['La plus ancienne trace humaine de nos données', 'The oldest human trace in our data'], texte: [n || '', n || ''] }); }
  const dits = new Set(), etats = suite(f).filter((x) => x[2] - x[1] >= 3 && x[3] >= 15 && !dits.has(x[0]) && dits.add(x[0])), rang = [...etats].sort((a, b) => (b[2] - b[1]) * b[3] - (a[2] - a[1]) * a[3]).slice(0, PLACES.etat); for (const [e, d, , p] of etats.filter((x) => rang.includes(x))) l.push({ g: 'etat', an: d, etat: e, titre: Monde.E.noms[e].slice(0, 2), texte: [`Au plus fort, il tient ${p} % du pays d'aujourd'hui.`, `At its height, it holds ${p}% of today's country.`] });
  if (f.naissance?.[0] != null) l.push({ g: 'naissance', an: f.naissance[0], titre: ['Naissance du pays', 'The country is born'], texte: [f.naissance[1], f.naissance[2]] });
  // Les plus connus d'abord, mais jamais deux fois la même année, et au plus quatre par siècle
  const pris = new Set(), siecles = {}, cle = (s) => s.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase(), noms = new Set(l.map((m) => cle(m.titre[0]))); let n = 0, r = 0; for (const x of f.faits || []) { const s = Math.floor(x[2] / 100), regne = x[9] === 1; if ((regne ? r >= PLACES.regne : n >= PLACES.fait) || pris.has(x[2]) || (siecles[s] || 0) >= 5 || noms.has(cle(x[0]))) continue; noms.add(cle(x[0])); pris.add(x[2]); siecles[s] = (siecles[s] || 0) + 1; if (regne) r++; else n++; l.push({ g: regne ? 'regne' : 'fait', an: x[2], a: x[3], ...deux(x) }); }
  // Ceux qui l'ont dirigé : les plus connus, une fois chacun
  for (const i of (f.grands || []).slice(0, PLACES.chef)) { const c = f.chefs[i]; l.push({ g: 'chef', an: c[3], titre: [c[0], c[1] || c[0]], texte: f.postes[c[2]].map((p, k) => maj(p) + (c[4] == null ? [', en poste', ', in office'][k] : `, ${[`jusqu'en`, 'until'][k]} ${dateCourte(c[4])}`)) }); }
  for (const x of (f.monuments || []).slice(0, PLACES.monument)) l.push({ g: 'monument', an: x[2], ...deux(x) }); for (const x of (f.gens || []).filter((x) => !(f.chefs || []).some((c) => c[0] === x[0])).slice(0, n > 9 ? PLACES.gens : PLACES.gens + 3)) l.push({ g: 'gens', an: x[2], ...deux(x) });
  l.sort((a, b) => a.an - b.an || (a.g === 'etat' ? -1 : 1)); l.push({ g: 'fin', an: 2026, titre: ["Aujourd'hui", 'Today'], texte: ['', ''] });
  // Un temps d'arrêt par moment ; le voyage de l'un à l'autre dure un peu plus quand l'écart est grand
  let x = 0; l.forEach((m, i) => { const av = l[i - 1]; m.trajet = av ? borne(.3 + .5 * Math.log10(1 + Math.abs(m.an - av.an)), .35, 2) : 0; m.part = x; x += m.trajet; m.debut = x; m.duree = DUREES[m.g]; x += m.duree; m.fin = x; }); total = x; return l;
}
const GENRES = { trace: ['Première trace', 'First trace'], etat: ['Un nouvel État', 'A new state'], naissance: ['Le pays', 'The country'], fait: ['Événement', 'Event'], regne: ['Un ancien État', 'A former state'], chef: ['À sa tête', 'In charge'], monument: ['Construit ici', 'Built here'], gens: ['Naissance', 'Birth'], fin: ['', ''] };

/* ---------- Entrer, sortir ---------- */
export function duree(f) { const g = total; moments(f); const d = total; total = g; return d; }
export function commencer(f, nom, vue, quitter) {
  pays = f; ferme = quitter; L = moments(f); t = 0; k = -1; descente = 0; ecrits = {}; an = L[0].an; Object.assign(oeil, { lat: f.centre[0], lon: f.centre[1], altitude: vueDe(f), inclinaison: 0, azimut: 0 }); bas.hidden = false; boite.classList.add('raconte'); dessiner(nom); lire(true); for (const m of L) M.preparer(Monde.epoqueDe(m.an).matiere);
}
const vueDe = (f) => borne(f.rayon * Math.PI / 180 * RAYON * (M.W < M.H ? 5.2 : 4.1), 1700, 15000);
export function arreter(muet) { if (!pays) return; pays = null; joue = false; bas.hidden = true; boite.classList.remove('raconte'); document.body.classList.remove('raconte-joue'); Noms.effacer(); const q = ferme; ferme = null; if (muet !== true) q?.(); }
export function lire(v) { if (v && t >= total - .05) { t = 0; k = -1; } joue = v; bas.classList.toggle('joue', v); document.body.classList.toggle('raconte-joue', v); bas.querySelector('.rond')?.setAttribute('aria-label', dit(v ? ['Pause', 'Pause'] : ['Lire', 'Play'])); }
export const aller = (i) => { const m = L[borne(i, 0, L.length - 1)]; t = m.debut + .4; };

/* ---------- Le panneau ---------- */
let Q = {}; function dessiner(nom) { serree = '';
  const bouton = (d, aide, f, c) => { const b = el('button', { type: 'button', class: c, 'aria-label': aide, onclick: f }); b.innerHTML = d; return b; }, trait = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  Q = { nom: el('p', { class: 'recit-pays' }, nom), an: el('p', { class: 'recit-an' }), etat: el('span', {}), part: el('span', {}), chef: el('p', { class: 'recit-chef' }), genre: el('p', { class: 'recit-genre' }), titre: el('h2', {}), texte: el('p', { class: 'texte' }), moment: el('div', { class: 'recit-moment', 'aria-live': 'off' }), regle: el('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': dit(['Le temps', 'Time']) }) };
  Q.moment.append(Q.genre, Q.titre, Q.texte); Q.regle.oninput = () => { t = Q.regle.value / 1000 * (total - .01); if (joue) lire(false); }; Q.regle.style.setProperty('--reperes', L.map((m) => { const p = (m.debut / total * 100).toFixed(2); return `linear-gradient(90deg, transparent calc(${p}% - 1px), currentColor calc(${p}% - 1px) calc(${p}% + 1px), transparent calc(${p}% + 1px))`; }).join(','));
  bas.replaceChildren(el('div', { class: 'recit-tete' }, el('div', {}, Q.nom, Q.an), bouton(trait('M6 6l12 12M18 6L6 18'), dit(['Fermer', 'Close']), () => arreter(), 'fermer')), el('p', { class: 'recit-etat' }, Q.etat, Q.part), Q.chef, Q.moment, Q.regle, el('div', { class: 'barre-theme' }, bouton(trait('M15 5l-7 7 7 7'), dit(['Moment précédent', 'Previous moment']), () => aller(k - 1), 'fleche'), bouton('<svg viewBox="0 0 24 24"><path class="l" d="M8 5.2v13.6L19 12z"/><path class="p" d="M8 5v14M16 5v14"/></svg>', '', () => lire(!joue), 'rond'), bouton(trait('M9 5l7 7-7 7'), dit(['Moment suivant', 'Next moment']), () => aller(k + 1), 'fleche'), Q.lien = el('button', { type: 'button', class: 'lien', onclick: () => { const m = L[Math.max(0, k)]; globalThis.film.Explorer.depuisPays(m.an, m.lat != null ? { lat: m.lat, lon: m.lon, nom: m.titre[l01()], repere: true } : { lat: pays.centre[0], lon: pays.centre[1], altitude: 5000 }); } }, dit(['Voir sur la Terre', 'See on the Earth']))));
}
const poser = (q, v) => { if (ecrits[q] === v) return; ecrits[q] = v; Q[q].textContent = v; };
// La date rétrécit si elle est trop longue pour sa police : mesurée quand sa longueur ou l'époque change
let serree = ''; function serrer() { const c = `${(ecrits.an || '').length}|${document.body.dataset.matiere}|${document.fonts.status}|${bas.clientWidth}`; if (c === serree) return; serree = c; Q.an.style.setProperty('--serre', 1); const r = Q.an.clientWidth / Q.an.scrollWidth; if (r < 1) Q.an.style.setProperty('--serre', (r * .95).toFixed(3)); }
function ecrire(m, visible) {
  poser('an', dateEcrite(Math.abs(an) > 1e6 ? an : Math.round(an) || 1)); const e = an >= Monde.PREMIERE ? tenant(an) : null; poser('part', e ? `\u00a0· ${partA(e, an)}${dit([' %', '%'])}` : ''); poser('etat', e ? nomEtat(e[0]) : an >= Monde.PREMIERE ? dit(['Aucun État dessiné ici', 'No state drawn here']) : dit(['Avant les États', 'Before states'])); const c = an > -3400 && !(an < -1000 && m && !['etat', 'chef'].includes(m.g)) ? chefA(pays, an) : null; /* avant 1000 av. J.-C., deux dates approchées de deux sources ne se comparent pas : la pyramide de Khéops tomberait sous Khéphren */ const nc = c ? (l01() ? c.chef[1] || c.chef[0] : c.chef[0]) : '', pc = c ? c.poste[l01()] : ''; poser('chef', c ? (nc.length + pc.length < 44 ? `${nc}, ${pc}` : nc) : '\u00a0');
  if (m) { poser('genre', GENRES[m.g][l01()]); poser('titre', m.titre[l01()] || m.titre[0]); poser('texte', m.texte[l01()] || ''); } serrer(); Q.moment.style.opacity = visible; if (document.activeElement !== Q.regle || joue) Q.regle.value = Math.round(t / total * 1000); Q.regle.setAttribute('aria-valuetext', ecrits.an || '');
}
let S = null, Spour = null; function tenant(a, f = pays) { if (Spour !== f) { S = suite(f); Spour = f; } return S.find((x) => x[1] <= a && a <= x[2]); }

/* ---------- À chaque image ---------- */
export const prendre = () => oeil;
export function avancer(dt, bloc, quatDe) {
  descente = Math.min(1, descente + dt / 1.5); if (joue) { t = Math.min(total - .01, t + dt); if (t >= total - .02) lire(false); } glisse(oeil, dt);
  let i = L.findIndex((m) => t < m.fin); if (i < 0) i = L.length - 1; const m = L[i], av = L[i - 1], u = m.trajet ? doux(0, 1, borne((t - m.part) / m.trajet, 0, 1)) : 1; an = !av || u >= 1 ? m.an : versAn(lerp(versX(av.an), versX(m.an), u)); if (Math.abs(an) < 1) an = 1; const la = t >= m.debut - .15; k = la ? i : Math.max(0, i - 1);
  ecrire(la ? m : av || m, la ? doux(m.debut - .15, m.debut + .35, t) * (m.g === 'fin' ? 1 : 1 - doux(m.fin - .3, m.fin, t)) : 0);
  const large = cote(), X = globalThis.film.Explorer; X.viseCadre(large ? -(bas.offsetWidth + 20) / 2 / M.W : 0, large ? 0 : (bas.offsetHeight - 60) / 2 / M.H, dt); const e = Monde.terreDe(Math.round(an) || 1, oeil, dt); bloc?.regler({ position: 0, montee: 1 - doux(0, 1, descente), quat: quatDe(an).quat, op: 1, mat: e.mat, vers: e.vers, masque: e.masque, fil: descente >= 1 }); const te = an >= Monde.PREMIERE && e.et ? tenant(an) : null; if (te) { const a = Monde.numero(te[0], e.et[0]), b = Monde.numero(te[0], e.et[1]); if (a || b) e.choix = [a || 999, b || 999, .45]; } return e;
}
export function apres(e, dt) {
  const c = getComputedStyle(document.body), encre = c.getPropertyValue('--encre').trim(), voile = c.getPropertyValue('--voile').trim(), l = [], m = L[k]; if (m && m.lat != null && t >= m.debut - .1 && t < m.fin) { const [x, y, vu] = M.ecran(M.vecteur(m.lat, m.lon)), n = m.titre[l01()] || m.titre[0], court = n.length > 26 ? n.slice(0, n.lastIndexOf(' ', 25)) + '…' : n; const w = Noms.largeur(court, 'Texte') * 16, serre = x + w + 20 > M.W && x - w - 20 < 0 ? Noms.couper(court, 'Texte') : null; if (vu) l.push({ cle: 'moment' + k, x, y, f: 16, lignes: serre ? serre.lignes : [court], w: serre ? serre.w : w / 16, police: 'Texte', point: true, epingle: '#ff8a30', choisi: true }); }
  l.push(...globalThis.film.Explorer.nomsDesEtats(e, c.getPropertyValue('--titre').trim() || 'Texte')); const large = cote(), r = bas.getBoundingClientRect(); Noms.dessiner(large ? l.filter((n) => n.x + (n.point ? 14 + n.w * n.f : n.w * n.f / 2) < r.left || n.y < r.top - 40) : l, [4, 62, (large && r.top < 80 ? r.left : M.W) - 4, large ? M.H : M.H - bas.offsetHeight], dt, encre, voile);
}
export function touche(ev) { if (ev.code === 'Space') { ev.preventDefault(); lire(!joue); } else if (ev.key === 'ArrowRight') aller(k + 1); else if (ev.key === 'ArrowLeft') aller(k - 1); else if (ev.key === 'Escape') arreter(); }
export const toucher = () => lire(!joue);
export const langue = (nom) => { if (!pays) return; ecrits = {}; const j = joue; dessiner(nom); lire(j); };

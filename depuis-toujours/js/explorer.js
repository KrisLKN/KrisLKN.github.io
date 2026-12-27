// Explorer : la Terre à la date de son choix. On tire la règle du temps, on tourne la Terre, on touche un État ou un point.
import * as M from './moteur.js';
import * as Monde from './monde.js';
import * as Noms from './noms.js';
import * as Fiche from './fiche.js';
import * as Points from './points.js';
import { regle } from './temps.js';
import { glisse, tenue } from './gestes.js';
import { $, RAYON, borne, doux, etat, dit, nombre, dateEcrite, entreDeux, el } from './outils.js';

let repere = null; export let an = 1492; let defile = false, choisi = null, vol = null, prete = false;
export const oeil = { lat: 32, lon: 14, altitude: 11000, inclinaison: 0, azimut: 0 };
const bas = $('#explorer .bas'), champ = $('#an'), resume = $('#resume');
const temps = regle($('#regle'), (x) => { an = x; aChange = true; }); let aChange = true;

/* ---------- Entrer, sortir, adresse ---------- */
export async function entrer(quoi = {}) {
  for (const ep of Monde.EPOQUES) document.fonts.load(`15px ${ep.matiere}`).catch(() => {}); await Monde.chargerEtats(); prete = true; if (quoi.an != null) { an = quoi.an; temps.aller(an); } else temps.aller(an); aChange = true; if (quoi.etat != null) { const p = Monde.E.phases.find((q) => q[0] === quoi.etat && q[1] <= an && an <= q[2]); if (p) viser({ lat: p[5], lon: p[4], altitude: altitudePour(p) }); montrerEtat(quoi.etat); } else if (quoi.lat != null) viser(quoi); else if (M.W < M.H && !quoi.garde) oeil.altitude = 14500; repere = quoi.repere ? quoi : null; ecrireAdresse(); Points.preparer();
}
export const depuisPays = (x, plus) => globalThis.film.ouvrirAn(Math.round(x) || 1, plus);
export function sortir() { arreter(); Fiche.fermer(); choisi = null; Noms.effacer(); Points.cacher(); }
let attente = 0; function ecrireAdresse() { clearTimeout(attente); attente = setTimeout(() => { if (etat.mode === 'explorer' && /^#\/an\//.test(location.hash)) history.replaceState(null, '', `#/an/${an}`); }, 350); }
export function arreter() { defile = false; document.body.classList.remove('defile'); $('#defiler').setAttribute('aria-label', dit(['Faire défiler le temps', 'Let time run'])); }
$('#defiler').onclick = () => { if (defile) return arreter(); defile = true; document.body.classList.add('defile'); $('#defiler').setAttribute('aria-label', dit(['Arrêter le temps', 'Stop time'])); if (an >= 2025) temps.aller(-540e6); };
export const allerA = (x, doucement = true) => { arreter(); if (doucement) temps.aller(x, true); else { temps.aller(x); an = x; aChange = true; } };
// La caméra vole vers un lieu ; un geste l'arrête
export function viser(v) { const a = { ...oeil }, b = { lat: v.lat, lon: v.lon, altitude: v.altitude || Math.min(oeil.altitude, 7000), inclinaison: v.inclinaison || 0, azimut: 0 }; vol = { a, b, u: 0, d: 1.5, bond: M.bondEntre(a, b, .6) }; }

/* ---------- À chaque image ---------- */
export const prendre = () => { vol = null; return oeil; };
export function avancer(dt) {
  if (!prete) return null; temps.avancer(dt, defile ? 52 : 0); if (defile && an >= 2026) arreter(); if (temps.tenue && defile) arreter();
  if (vol) { vol.u = Math.min(1, vol.u + dt / vol.d); const e = M.entre(vol.a, vol.b, doux(0, 1, vol.u), vol.bond); Object.assign(oeil, M.versLieu(e.P), { altitude: e.altitude, inclinaison: e.inclinaison, azimut: e.azimut }); if (vol.u >= 1) vol = null; } else glisse(oeil, dt);
  // La Terre se place dans l'espace laissé libre par le texte et la fiche
  const large = M.W > 900, cache = large ? 200 : Math.max(bas.offsetHeight - 78, Fiche.hauteur()); viseCadre(large && Fiche.ouverte() ? -.10 : 0, (cache - 56) / 2 / M.H, dt);
  const e = Monde.terreDe(an, oeil, dt); if (choisi && e.et) { const a = Monde.numero(choisi.etat, e.et[0]), b = Monde.numero(choisi.etat, e.et[1]); if (a || b) e.choix = [a || 999, b || 999, 1]; }
  Points.avancer(an, dt, e); if (aChange || Points.aChange()) { aChange = false; ecrire(); ecrireAdresse(); } return e;
}
export function viseCadre(x, y, dt) { const c = M.cadre, k = Math.min(1, dt * 6); if (Math.abs(c.x - x) + Math.abs(c.y - y) < .0006) return; c.x += (x - c.x) * k; c.y += (y - c.y) * k; M.cadrer(); }
let dernierTexte = '';
// Ici la date est choisie, pas estimée : ni « vers », ni arrondi
export const dateExacte = (a) => (a < 0 && a >= -12000 ? `${nombre(-a)} ${dit(['av. J.-C.', 'BC'])}` : dateEcrite(a));
// Une police d'époque très large rétrécit pour ne pas passer sous le bouton
function ajuster() { champ.style.fontSize = ''; const place = bas.clientWidth - 32 - 66, w = champ.scrollWidth; if (w > place) champ.style.fontSize = `${parseFloat(getComputedStyle(champ).fontSize) * place / w}px`; }
function ecrire() {
  const t = dateExacte(an); if (t !== dernierTexte) { dernierTexte = t; champ.textContent = t; ajuster(); const r = $('#regle'); r.setAttribute('aria-valuenow', an); r.setAttribute('aria-valuetext', t); }
  resume.textContent = compter(); if (Fiche.ouverte() && panneau) panneau();
}
function compter() { const ep = Monde.epoqueDe(an).titre[etat.langue], l = Points.comptes(an), n = Monde.E && an >= Monde.PREMIERE ? Monde.actifs(Monde.carteDe(an)).length : 0; return [ep, n ? `${nombre(n)} ${dit(n > 1 ? ['États', 'states'] : ['État', 'state'])}` : '', ...l.slice(0, 1)].filter(Boolean).join(' · '); }
export const habiller = () => { temps.refaire(); ajuster(); Points.langue(); };
export function langue() { dernierTexte = ''; const r = $('#regle'); r.setAttribute('aria-label', dit(['Date', 'Date'])); r.setAttribute('aria-valuemin', -4540000000); r.setAttribute('aria-valuemax', 2026); aChange = true; Points.langue(); temps.refaire(); arreter(); }

/* ---------- Les noms sur la Terre ---------- */
const pixels = (P) => { // points d'écran par degré, à cet endroit
  const { est } = M.reperesLocaux(P), a = M.ecran(P), b = M.ecran(P.clone().addScaledVector(est, .0175).normalize()); return Math.hypot(a[0] - b[0], a[1] - b[1]);
};
// Choix : un État porte son nom s'il occupe au moins 18 points d'écran
export function nomsDesEtats(e, police) {
  if (!e.et) return []; const l = etat.langue === 'fr' ? 0 : 1, noms = [];
    const d = e.et[1], prets = []; for (const i of Monde.actifs(d)) { const p = Monde.E.phases[i]; if (!p[6]) continue; const P = M.vecteur(p[5], p[4]); if (P.dot(M.camera.position) < 1.12) continue; const [x, y] = M.ecran(P); if (x < -80 || x > M.W + 80 || y < 20 || y > M.H) continue; const k = pixels(P); prets.push([p, k, x, y, Math.sqrt(p[3]) / 222 * k]); }
    prets.sort((a, b) => b[4] - a[4]);
    // Choix : un État porte son nom s'il occupe au moins 18 points d'écran ; le nom grandit avec le pays
    for (const [p, k, x, y, cote] of prets) { const ch = choisi?.etat === p[0]; if (cote < 9 && !ch) continue; const nom = Monde.E.noms[p[0]][l], c = Noms.couper(nom, police), f = Math.min(borne(p[6] * k * c.f * 1.12, 11.5, 30), M.W * .5 / c.w); noms.push({ cle: 'e' + p[0], x, y, f: ch ? Math.max(14, f) : f, lignes: c.lignes, w: c.w, police }); if (noms.length > 160) break; }
  return noms;
}
export function apres(e, dt) {
  const corps = getComputedStyle(document.body), encre = corps.getPropertyValue('--encre').trim(), voile = corps.getPropertyValue('--voile').trim(), police = corps.getPropertyValue('--titre').trim() || 'Texte', noms = [], l = etat.langue === 'fr' ? 0 : 1;
  noms.push(...Points.noms(e, encre)); if (repere) { const P = M.vecteur(repere.lat, repere.lon), [x, y, vu] = M.ecran(P), t = repere.nom || dit(['Ici', 'Here']); if (vu) noms.unshift({ cle: 'repere', x, y, f: 17, lignes: [t], w: Noms.largeur(t, 'Texte'), police: 'Texte', point: true, epingle: '#ff8a30', choisi: true }); } if (choisi) noms.sort((a, b) => (b.choisi ? 1 : 0) - (a.choisi ? 1 : 0));
  // Un grand État écrit son nom avant les points, un petit après
  if (Points.active('etats')) { const t = nomsDesEtats(e, police); noms.unshift(...t.filter((n) => n.f >= 21)); noms.push(...t.filter((n) => n.f < 21)); if (repere || choisi) noms.sort((a, b) => (b.choisi ? 1 : 0) - (a.choisi ? 1 : 0)); }
  const bord = M.W > 900 && Fiche.ouverte() ? M.W - 420 : M.W, fond = M.H - (M.W > 900 ? bas.offsetHeight - 70 : Math.max(bas.offsetHeight - 70, Fiche.hauteur())); Noms.dessiner(noms, [4, 62, bord - 4, fond], dt, encre, voile);
}

/* ---------- Toucher ---------- */
let panneau = null;
export async function toucher(x, y) {
  arreter(); repere = null; const q = Points.sous(x, y); if (q) { choisi = null; return ficher(q); } const p = M.sousLeDoigt(x, y); if (!p) { Fiche.fermer(); return; }
  const r = await Monde.etatEn(p.lat, p.lon, an).catch(() => null); if (!r) { Fiche.fermer(); choisi = null; return; } montrerEtat(r.etat);
}
export function ficher(q) { panneau = null; Fiche.montrer(q.fiche(), () => { Points.choisir(null); }); Points.choisir(q); }
const km2 = (v) => `${nombre(+v.toPrecision(3))} km²`;
export function montrerEtat(id) { choisi = { etat: id }; ficheEtat(id, null, [], () => { choisi = null; }); }
// La fiche d'un État sert aussi à la frise : date fixe si elle est donnée, date de la règle sinon
export function ficheEtat(id, fixe, plus, quandFerme) {
  const la = () => fixe ?? an, n = Monde.E.noms[id], ph = Monde.E.phases.filter((p) => p[0] === id).sort((a, b) => a[1] - b[1]), debut = ph[0][1], fin = Math.max(...ph.map((p) => p[2])), haut = ph.reduce((a, p) => (p[3] > a[3] ? p : a));
  const points = []; for (const d of [...new Set(ph.flatMap((p) => [p[1], p[2]]))].sort((a, b) => a - b)) points.push([d, ph.filter((p) => p[1] <= d && d <= p[2]).reduce((s, p) => s + p[3], 0)]);
  const nom = n[etat.langue === 'fr' ? 0 : 1], ici = el('p', { class: 'petit' });
  const ecrireFiche = () => { const an = la(), v = ph.filter((p) => p[1] <= an && an <= p[2]).reduce((s, p) => s + p[3], 0); ici.textContent = v ? dit([`En ${dateExacte(an)} : environ ${km2(v)}.`, `In ${dateExacte(an)}: about ${km2(v)}.`]).replace('En an ', "En l'an ").replace('En il y a', 'Il y a') : dit(["À cette date, il n'est pas sur la carte.", 'At this date, it is not on the map.']); const g = Fiche.courbe(points, an, dit(['Surface au fil du temps', 'Area over time'])); $('#fiche .courbe')?.replaceWith(g); };
  const vers = (d) => () => { arreter(); temps.aller(d, true); const p = ph.find((q) => q[1] <= d && d <= q[2]) || haut; viser({ lat: p[5], lon: p[4], altitude: altitudePour(p) }); };
  Fiche.montrer([el('h2', {}, nom), el('p', {}, dit(['Sur la carte : ', 'On the map: ']) + entreDeux(debut, fin >= 2024 ? 2026 : fin)), Fiche.courbe(points, la(), ''), ici, el('p', { class: 'petit' }, dit([`Au plus grand : ${km2(haut[3])}, ${dateEcrite(haut[1])}.`, `At its largest: ${km2(haut[3])}, ${dateEcrite(haut[1])}.`])),
    el('div', { class: 'liens' }, plus, fixe == null && [Fiche.bouton(dit(['Son début', 'Its start']), vers(debut)), Fiche.bouton(dit(['Son sommet', 'Its peak']), vers(haut[1])), Fiche.bouton(dit(['Sa fin', 'Its end']), vers(Math.min(fin, 2026)))], n[3] && Fiche.lien('Wikipédia', etat.langue === 'fr' && n[3][0] ? Fiche.wikipedia(n[3][0], 'fr') : Fiche.wikipedia(n[3][1], 'en')))], (remplace) => { panneau = null; if (!remplace) quandFerme?.(); });
  if (fixe == null) panneau = ecrireFiche; ecrireFiche();
}
export const altitudePour = (p) => borne(Math.sqrt(p[3]) * 2.6 + 900, 1500, 12000);

/* ---------- La liste de l'année ---------- */
resume.onclick = () => { arreter(); choisi = null; ouvrirListe('etats'); };
function ouvrirListe(onglet) {
  const l = etat.langue === 'fr' ? 0 : 1, dispo = Points.onglets(an); if (!dispo.length) return; if (!dispo.some((o) => o.id === onglet)) onglet = dispo[0].id; const o = dispo.find((x) => x.id === onglet);
  const barre = el('div', { class: 'onglets', role: 'tablist' }, dispo.map((x) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(x.id === onglet), onclick: () => ouvrirListe(x.id) }, x.nom)));
  const lignes = onglet === 'etats' ? Monde.actifs(Monde.carteDe(an)).slice(0, 80).map((i) => { const p = Monde.E.phases[i]; return [null, Monde.E.noms[p[0]][l], km2(p[3]), () => { viser({ lat: p[5], lon: p[4], altitude: altitudePour(p) }); montrerEtat(p[0]); }]; }) : o.lignes(80).map((q) => [q.quand, q.nom, q.detail, () => { if (q.lat != null) viser({ lat: q.lat, lon: q.lon, altitude: Math.min(oeil.altitude, 5200) }); ficher(q); }]);
  Fiche.montrer([el('h2', {}, dateExacte(an)), barre, Fiche.liste(lignes)], () => {}); panneau = null;
}

/* ---------- Clavier ---------- */
export function touche(ev) {
  const pas = ev.shiftKey ? 100 : 1, k = { ArrowLeft: -pas, ArrowRight: pas, PageDown: -100, PageUp: 100 }[ev.key];
  if (k) { ev.preventDefault(); arreter(); if (an < -12000) temps.aller(an * (k > 0 ? .98 : 1.02)); else temps.aller(borne(an + k, -4540e6, 2026)); an = temps.an; aChange = true; } else if (ev.code === 'Space') { ev.preventDefault(); $('#defiler').click(); } else if (ev.key === 'Escape') Fiche.fermer();
}

// D'où tu regardes, et quand : ville, position, date, vitesse du temps.
import { h, ico, sansAccent, lireNombre, segments } from './dom.js';
import { borne } from './maths.js';
import { E, ici, temps, garder, heure, jour, champs, instant, midi, tz, PARIS } from './etat.js';
import { matrice, positions, hauteur, nuit } from './astres.js';
import { corriger, V, C, peindreBas } from './ciel.js';
import { montrer, ouvrir, reculer, dire, rang, enSortant, attente, rafraichir } from './coquille.js';

/* ---- Villes, sans connexion ---- */
let atelier = null, numero = 0, pays = null; const attend = new Map();
function demander(f, ...a) {
  if (!atelier) { atelier = new Worker(new URL('./villes-atelier.js', import.meta.url), { type: 'module' }); atelier.onmessage = ({ data }) => { const p = attend.get(data.id); attend.delete(data.id); if (data.erreur) p?.[1](new Error(data.erreur)); else p?.[0](data.r); }; atelier.onerror = () => { for (const p of attend.values()) p[1](new Error('atelier')); attend.clear(); atelier = null; }; }
  return new Promise((ok, ko) => { attend.set(++numero, [ok, ko]); atelier.postMessage({ id: numero, f, a }); });
}
const lirePays = async () => (pays ??= await fetch(new URL('../data/pays.json', import.meta.url)).then((r) => r.json()));
lirePays().catch(() => {}); export const nomPays = (c) => pays?.[c]?.[0] || '';
export function lireCoordonnees(t) { const m = t.trim().match(/^(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([NS]?)\s*[;,\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([EOW]?)$/i); if (!m) return null; let a = lireNombre(m[1]), b = lireNombre(m[3]); if (/s/i.test(m[2])) a = -a; if (/[ow]/i.test(m[4])) b = -b; return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { nom: `${a.toFixed(2)}, ${b.toFixed(2)}`, lat: a, lon: b } : null; }
export async function chercherVille(q) { const c = lireCoordonnees(q); if (c) { const [v] = await demander('autour', c.lon, c.lat, 200, 1).catch(() => []); return [{ ...c, tz: v?.tz, pays: v?.pays }]; } if (sansAccent(q).length < 2) return []; const p = await lirePays().catch(() => ({})); return demander('chercher', q, 14, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.map(sansAccent)]))); }
// La position reste sur l'appareil : elle sert seulement au calcul du ciel.
export const maPosition = () => new Promise((ok, ko) => { if (!navigator.geolocation) { ko(new Error('absent')); return; } navigator.geolocation.getCurrentPosition(async ({ coords: c }) => { const lat = +c.latitude.toFixed(3), lon = +c.longitude.toFixed(3); await lirePays().catch(() => {}); const [v] = await demander('autour', lon, lat, 120, 1).catch(() => []); ok({ nom: v ? v.nom : `${lat.toFixed(2)}, ${lon.toFixed(2)}`, pays: v?.pays, tz: v?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone, lat, lon, gps: true }); }, (e) => ko(new Error(e.code === 1 ? 'refus' : 'echec')), { enableHighAccuracy: false, timeout: 12000, maximumAge: 6e5 }); });
export function choisirLieu(l) { E.lieu = { nom: l.nom, pays: l.pays, tz: l.tz, lat: l.lat, lon: l.lon, gps: l.gps }; E.villes = [E.lieu, ...E.villes.filter((v) => v.nom !== l.nom || v.pays !== l.pays)].slice(0, 6); garder('lieu', 'villes'); corriger(); peindreBas(C.choisi, true); }
// Bloc de choix d'un lieu, utilisé à l'entrée et dans les réglages.
export function blocLieu(fini) {
  const res = h('ul.liste'), poser = (l) => { choisirLieu(l); fini(l); }, ligne = (v) => h('li', rang(h('span.mini', { 'aria-hidden': 'true' }, ico('lieu')), v.nom, [v.region, nomPays(v.pays)].filter((x, i, t) => x && x !== v.nom && t.indexOf(x) === i).join(', '), { faire: () => poser(v), fleche: false })), anciens = () => { const l = E.villes.filter((v) => v.nom); res.replaceChildren(...(l.length ? l : [PARIS]).map(ligne)); }; let n = 0, m = 0;
  const champ = h('input', { type: 'search', id: 'ville', placeholder: 'Ville ou village', 'aria-label': 'Ville ou village', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'search', oninput: () => { clearTimeout(m); m = setTimeout(async () => { const q = champ.value.trim(), k = ++n; if (q.length < 2) { anciens(); return; } const l = await chercherVille(q).catch(() => null); if (k !== n) return; res.replaceChildren(...(l?.length ? l.map(ligne) : [h('li', h('p.note', { style: 'padding:14px 0' }, l ? 'Aucune ville trouvée. Tu peux aussi écrire « 50,63, 3,07 ».' : 'La liste des villes n’est pas encore sur cet appareil.'))])); }, 140); } });
  const gps = h('button.btn', { onclick: async () => { gps.disabled = true; try { poser(await maPosition()); } catch (e) { gps.disabled = false; dire(e.message === 'refus' ? 'Position refusée. Choisis une ville dans la liste.' : 'Position introuvable. Choisis une ville dans la liste.'); } } }, ico('cible'), 'Utiliser ma position');
  lirePays().catch(() => {}).then(anciens); return [gps, champ, res];
}
export function ecranLieu() { montrer({ titre: 'Choisir un lieu', sous: 'Le ciel change selon l’endroit.', pos: 'haut', plein: true, corps: [...blocLieu(() => { reculer(); dire(`Ciel de ${ici().nom}.`); }), h('p.source', 'Ta position reste sur ton téléphone. Villes : GeoNames (CC BY 4.0).')] }); }

/* ---- Moment : une journée entière sous le doigt, de midi à midi ---- */
const COUL = [[-0.8, '#5b8fd0'], [-6, '#3f5f9e'], [-12, '#27407a'], [-18, '#172a57']], teinte = (a) => (COUL.find((s) => a > s[0]) || [0, '#0b1636'])[1];
export function frise(t0, l = ici(), pas = 48) { const o = [], p = positions(new Date(t0 + 432e5), l); let deb = 0, c0 = null; for (let i = 0; i <= pas; i++) { const c = i === pas ? null : teinte(hauteur(matrice(new Date(t0 + ((i + 0.5) / pas) * 864e5), l), p.Sun.u)); if (c !== c0) { if (c0) o.push(h('i', { style: `left:${(deb / pas) * 100}%;width:${((i - deb) / pas) * 100 + 0.2}%;background:${c0}` })); deb = i; c0 = c; } } return h('div.frise', { 'aria-hidden': 'true' }, o); }
export function ecranMoment(_, garderPlace) {
  const ms = temps.ms, t0 = midi(ms), [j, hh] = champs(ms), titre = h('b', { style: 'font-size:21px;line-height:1.15' }), sous = h('span.note'), curseur = h('input', { type: 'range', id: 'curseur', min: 0, max: 1440, step: 1, value: Math.round((ms - t0) / 6e4), 'aria-label': 'Heure', oninput: () => { temps.aller(t0 + curseur.value * 6e4); ecrire(); } }), date = h('input', { type: 'date', id: 'date', value: j, min: '1600-01-01', max: '2400-12-31', onchange: () => { if (date.value) { temps.aller(instant(date.value, quand.value || '22:00')); rafraichir(); } } }), quand = h('input', { type: 'time', id: 'heure', value: hh, onchange: () => { if (quand.value) { temps.aller(instant(date.value, quand.value)); rafraichir(); } } });
  const ecrire = () => { titre.textContent = `${heure(temps.ms)}`; sous.textContent = `${jour(temps.ms, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`; }, sauter = (d) => () => { temps.aller(temps.ms + d, temps.direct ? 0 : temps.vitesse); rafraichir(); }; ecrire(); const n = setInterval(() => { ecrire(); if (temps.vitesse && !document.hidden) { const m0 = midi(temps.ms); if (m0 !== t0 && Math.abs(temps.vitesse) < 5e4) rafraichir(); else curseur.value = (temps.ms - m0) / 6e4; } }, 300); enSortant(() => clearInterval(n));
  const N = nuit(new Date(ms), ici()), vites = [[0, 'Arrêt'], [60, '1 min/s'], [600, '10 min/s'], [604800, '7 jours/s']];
  montrer({ titre: 'Lieu et moment', garder: garderPlace, pos: 'mi', corps: [
    h('button.carte', { style: 'text-align:left;grid-auto-flow:column;grid-template-columns:auto 1fr auto;align-items:center;width:100%', onclick: () => ouvrir('lieu') }, ico('lieu'), h('span', h('b', ici().nom), h('span.note', { style: 'display:block' }, nomPays(ici().pays) || 'Changer d’endroit')), ico('suite')),
    h('div.section', h('div.entre', h('div', { style: 'display:grid' }, titre, sous), temps.direct ? h('span.badge.oui', 'En direct') : h('button.puce', { onclick: () => { temps.maintenant(); rafraichir(); } }, 'Maintenant')), h('div', frise(t0), curseur, h('div.heures', { 'aria-hidden': 'true' }, ['midi', '18 h', 'minuit', '6 h', 'midi'].map((x) => h('span', x))))),
    h('div.actions', [['− 1 jour', -864e5], ['− 1 h', -36e5], ['+ 1 h', 36e5], ['+ 1 jour', 864e5]].map(([t, d]) => h('button.btn', { style: 'padding-inline:4px', onclick: sauter(d) }, t))),
    h('div.section', h('h3', 'Faire défiler le temps'), segments(vites, temps.direct ? null : temps.vitesse, (v) => { temps.accelerer(v); ecrire(); }, 'Vitesse')),
    h('div.deux', h('label.champ', 'Date', date), h('label.champ', 'Heure', quand)), N.coucher && N.lever ? h('div.puces', [['Coucher du Soleil', N.coucher], ['Nuit noire', N.noir], ['Lever du Soleil', N.lever]].filter((x) => x[1]).map(([t, d]) => h('button.puce', { onclick: () => { temps.aller(d); rafraichir(); } }, `${t}, ${heure(d)}`))) : null,
    h('p.source', `Heures affichées dans le fuseau du lieu (${tz().replace('_', ' ')}).`)] });
}

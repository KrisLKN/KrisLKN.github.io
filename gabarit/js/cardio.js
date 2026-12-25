// Course, vélo, marche… : saisie, suivi GPS et historique.
import { h, nombre, dateTexte, segments, courbe, bip } from './dom.js';
import { D, sauver } from './donnees.js';
import { CARDIO, allure } from './moteur.js';
import { horloge, dureeTexte, cleJour, debutSemaine } from './calculs.js';
import { pas, supprimer } from './seances.js';

let type = 'course';
export function saisirSortie(ctx, fini) {
  let km = 5, mn = 30, jour = cleJour();
  const res = h('p.gros', { role: 'status' }), maj = () => { res.textContent = allure(type, km, mn * 60); };
  const dessine = () => { maj(); ctx.feuille(h('div.entre', [h('h2', 'Ta sortie'), h('button.lien', { onclick: ctx.fermer }, 'Fermer')]), h('div.puces.plis', { role: 'group', 'aria-label': 'Activité' }, Object.entries(CARDIO).map(([k, c]) => h('button', { 'aria-pressed': String(k === type), onclick: () => { type = k; dessine(); } }, c.nom))),
    ['course', 'marche', 'velo'].includes(type) && 'geolocation' in navigator ? h('button.btn.noir', { onclick: () => { ctx.fermer(); suivre(ctx, fini); } }, 'Suivre en direct avec le GPS') : null,
    h('div.deux', h('label', 'Distance (km)', pas(km, { min: 0, max: 400, saut: 0.5, nom: 'Distance', change: (v) => { km = v; maj(); } })), h('label', 'Durée (min)', pas(mn, { min: 1, max: 900, saut: 5, nom: 'Durée', change: (v) => { mn = v; maj(); } }))), res,
    h('label', 'Date', h('input', { type: 'date', value: jour, max: cleJour(), onchange: (e) => { if (e.target.value) jour = e.target.value; } })),
    h('button.btn.fort', { onclick: () => { ranger({ d: jour === cleJour() ? Date.now() : +new Date(`${jour}T12:00`), type, km, temps: mn * 60 }); ctx.fermer(); fini(); } }, 'Enregistrer')); };
  dessine();
}
function ranger(s) { D.sorties.push(s); D.sorties.sort((a, b) => a.d - b.d); sauver('sorties'); }
const metres = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r), y = (b[0] - a[0]) * r; return Math.hypot(x, y) * 6371000; };
let garde = null;
export function arreterSuivi() { if (garde) { navigator.geolocation.clearWatch(garde.id); clearInterval(garde.t); garde.v?.release?.().catch(() => {}); garde = null; } }
async function suivre(ctx, fini) {
  arreterSuivi();
  let m = 0, der = null, debut = 0, cumul = 0, pause = false, km = 0;
  const grand = h('p.geant', '0,00'), temps = h('dd', '0:00'), all = h('dd', '–'), info = h('p.note', { role: 'status' }, 'Recherche du GPS…'), T = () => cumul + (pause || !debut ? 0 : (Date.now() - debut) / 1000);
  const g = (garde = {});
  const b = h('button.btn', { onclick: () => { pause = !pause; if (pause) { cumul += (Date.now() - debut) / 1000; der = null; } else debut = Date.now(); b.textContent = pause ? 'Reprendre' : 'Pause'; } }, 'Pause');
  ctx.app('jour seul');
  ctx.afficher(h('p.note', CARDIO[type].nom), grand, h('p.centre.note', 'kilomètres'), h('dl.chiffres', h('div', h('dt', 'Temps'), temps), h('div', h('dt', 'Allure moyenne'), all)), info, h('p.note.petit', 'Garde l’écran allumé : un site web ne peut pas suivre le GPS écran éteint. Seuls la distance et le temps sont gardés, pas ton trajet.'), h('div.ligne', b, h('button.btn.fort', { onclick: () => { const t = Math.round(T()); arreterSuivi(); if (m > 20) ranger({ d: Date.now(), type, km: Math.round(m / 10) / 100, temps: t }); fini(); } }, 'Terminer')), h('button.lien', { onclick: () => { arreterSuivi(); fini(); } }, 'Abandonner'));
  try { g.v = await navigator.wakeLock?.request('screen'); } catch {}
  g.t = setInterval(() => { temps.textContent = horloge(T()); if (m > 50) all.textContent = allure(type, m / 1000, T()); }, 500);
  g.id = navigator.geolocation.watchPosition((p) => {
    const { latitude: a, longitude: o, accuracy: pr } = p.coords;
    if (pr > 35) { info.textContent = `Signal GPS faible (${Math.round(pr)} m).`; return; }
    if (!debut) { debut = Date.now(); bip(1040, 200); }
    info.textContent = `GPS précis à ${Math.round(pr)} m.`;
    if (pause) return;
    const ici = [a, o, p.timestamp];
    if (der) { const d = metres(der, ici), dt = (ici[2] - der[2]) / 1000; if (d < Math.max(4, pr * 0.3)) return; if (dt > 0 && d / dt < 22) { m += d; grand.textContent = (m / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); if (Math.floor(m / 1000) > km) { km = Math.floor(m / 1000); bip(880, 250); } } }
    der = ici;
  }, (e) => { info.textContent = e.code === 1 ? 'La position n’est pas autorisée. Autorise-la, ou note ta sortie à la main.' : 'Pas de signal GPS pour l’instant.'; }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}
export function vueCardio(ctx, entete) {
  const l = D.sorties.filter((s) => s.type === type), sem = D.sorties.filter((s) => s.d >= +debutSemaine()), pts = l.filter((s) => s.km > 0).map((s) => ({ d: s.d, v: type === 'velo' ? (s.km / s.temps) * 3600 : s.temps / 60 / s.km })), refaire = () => vueCardio(ctx, entete);
  ctx.afficher(entete('Cardio'), h('button.btn.fort', { onclick: () => saisirSortie(ctx, refaire) }, 'Noter ou suivre une sortie'), sem.length ? h('p', `Cette semaine : ${nombre(sem.reduce((a, s) => a + s.km, 0))} km en ${dureeTexte(sem.reduce((a, s) => a + s.temps, 0))}.`) : null,
    h('div.puces', { role: 'group', 'aria-label': 'Activité' }, Object.entries(CARDIO).map(([k, c]) => h('button', { 'aria-pressed': String(k === type), onclick: () => { type = k; refaire(); } }, c.nom))),
    l.length ? [pts.length > 1 ? [h('h2', type === 'velo' ? 'Vitesse (km/h)' : 'Allure (minutes par km)'), courbe(pts, { unite: type === 'velo' ? 'km/h' : 'min/km' })] : null, h('ul.liste', [...l].reverse().slice(0, 40).map((s) => h('li.item', h('div.entre', h('span', h('b', `${nombre(s.km, 2)} km`), h('br'), h('small.note', `${dateTexte(s.d)}, ${horloge(s.temps)}`)), h('span', allure(type, s.km, s.temps)), supprimer(() => { D.sorties.splice(D.sorties.indexOf(s), 1); sauver('sorties'); refaire(); })))))] : h('p.note', 'Aucune sortie notée pour cette activité.'));
}

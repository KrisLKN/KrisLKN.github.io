import { $, h, garde, nombre, segments } from './dom.js';
import { D, sauver, actuel, pourCorps } from './donnees.js';
import { MUSCLES, NOMS } from './muscles.js';
import { EXERCICES, PAR_ID, MATERIEL, NIVEAUX, ZONES } from './exercices.js';
import { seriesParMuscle, debutSemaine, record, derniere, JOUR } from './calculs.js';
import { Scene } from './scene.js';
import { vueSeances, reprendre } from './seances.js';
import { vueSuivi } from './suivi.js';
import { vueCamera, fermerCamera } from './camera.js';

const ROUGE = '#cf2e3a', ROSE = '#f0a39a';
const scene = new Scene($('scene'));
export const ctx = { scene, afficher, feuille, fermer, aller, legende, outils, corpsActuel, choisirExercice, ficheExercice, couleursExercice };
let route = 'corps', retour = null;

function afficher(...contenu) { $('panneau').replaceChildren(...contenu.flat(4).filter(Boolean)); $('panneau').scrollTop = 0; }
function legende(l = []) { $('legende').replaceChildren(...l.map(([c, t]) => h('span', { style: `--c:${c}` }, t))); }
function outils(...b) { $('outils3d').replaceChildren(...b.filter(Boolean)); }
let avantFeuille = null;
function feuille(...contenu) {
  avantFeuille = document.activeElement;
  const d = h('div', { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, contenu);
  $('feuille').replaceChildren(d);
  $('feuille').hidden = false;
  d.focus({ preventScroll: true });
  return d;
}
function fermer() { $('feuille').hidden = true; $('feuille').replaceChildren(); avantFeuille?.focus?.({ preventScroll: true }); }
$('feuille').addEventListener('click', (e) => { if (e.target === $('feuille')) fermer(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('feuille').hidden) fermer(); });

// Remet le corps aux dernières mesures connues.
function corpsActuel() { scene.corps.ajuster(D.profil.sexe, pourCorps(actuel())); }

/* Navigation */
const ONGLETS = [['corps', 'Corps'], ['exercices', 'Exercices'], ['seances', 'Séances'], ['suivi', 'Suivi'], ['camera', 'Caméra']];
$('onglets').replaceChildren(...ONGLETS.map(([k, t]) => h('button', { 'data-k': k, onclick: () => aller(k) }, t)));
function aller(k, arg) {
  fermerCamera();
  if (route === 'exercices' && !arg && k !== 'exercices') retour = null;
  route = k;
  document.querySelector('.app').classList.toggle('grand', k === 'corps');
  for (const b of $('onglets').children) b.toggleAttribute('aria-current', b.dataset.k === k);
  outils(); legende(); fermer();
  scene.surMuscle = null;
  scene.corps.objet.visible = true;
  scene.corps.objet.position.x = 0;
  try { history.replaceState(null, '', '#' + k); } catch {}
  ({ corps: vueCorps, exercices: vueExercices, seances: vueSeances, suivi: vueSuivi, camera: vueCamera })[k](ctx, arg);
}

/* Corps : ce qui a été travaillé cette semaine */
let choisi = null, semaine = 0;
function vueCorps() {
  corpsActuel();
  scene.repos({ az: scene.vue.az > 90 || scene.vue.az < -90 ? 180 : 22 });
  scene.surMuscle = (m) => { if (m) montrerMuscle(m === choisi ? null : m); };
  outils(h('button', { onclick: () => scene.viser({ az: Math.cos((scene.vue.az * Math.PI) / 180) > 0 ? 180 : 0, el: 4 }) }, 'Face / dos'));
  dessinerCorps();
}
function montrerMuscle(m) { choisi = m; if (m) { const dos = MUSCLES[m].vue === 'dos', vuDos = Math.cos((scene.vue.az * Math.PI) / 180) < 0; if (dos !== vuDos) scene.viser({ az: dos ? 200 : 20, el: 4 }); } dessinerCorps(); if (m) $('panneau').scrollTop = 0; }
function dessinerCorps() {
  const debut = +debutSemaine() - semaine * 7 * JOUR, s = seriesParMuscle(D.journal, PAR_ID, debut, debut + 7 * JOUR), mx = Math.max(10, ...Object.values(s)), rien = !Object.keys(s).length;
  const teinte = (v) => `color-mix(in srgb, ${ROUGE} ${Math.round(25 + (75 * Math.min(v, 12)) / 12)}%, #c9c5be)`;
  const mel = (v) => { const k = 0.25 + 0.75 * Math.min(1, v / 12), a = [0xc9, 0xc5, 0xbe], b = [0xcf, 0x2e, 0x3a]; return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * k).toString(16).padStart(2, '0')).join(''); };
  scene.corps.colorer(choisi ? { [choisi]: ROUGE } : Object.fromEntries(Object.entries(s).filter(([, v]) => v > 0).map(([m, v]) => [m, mel(v)])));
  scene.dessiner();
  legende(choisi ? [[ROUGE, MUSCLES[choisi].nom]] : rien ? [] : [[mel(2), 'Peu de séries'], [mel(12), '12 séries ou plus']]);
  if (choisi) {
    const m = MUSCLES[choisi], l = EXERCICES.filter((e) => e.p.includes(choisi) && !e.genre), et = EXERCICES.filter((e) => e.genre && e.p.includes(choisi));
    return afficher(h('div.entre', [h('h1', m.nom), h('button.lien', { onclick: () => montrerMuscle(null) }, 'Fermer')]), h('p.note', m.role),
      h('p', `${semaine ? 'Semaine passée' : 'Cette semaine'} : ${nombre(s[choisi] || 0)} série${(s[choisi] || 0) >= 2 ? 's' : ''}.`),
      h('h2', 'Exercices qui le ciblent'), grille(l, 'corps'), et.length ? [h('h2', 'Pour l’échauffer ou l’étirer'), grille(et, 'corps')] : null);
  }
  afficher(h('h1', 'Ton corps cette semaine'),
    segments([[0, 'Cette semaine'], [1, 'Semaine passée']], semaine, (v) => { semaine = v; dessinerCorps(); }, 'Semaine'),
    rien ? h('p.note', 'Aucune série notée sur cette période. Touche un muscle pour voir les exercices qui le travaillent, ou lance une séance.') : h('p.note', 'Touche un muscle sur le corps ou dans la liste.'),
    rien ? h('button.btn.fort', { onclick: () => aller('seances') }, 'Choisir une séance') : null,
    h('div.barres', [...NOMS].sort((a, b) => (s[b] || 0) - (s[a] || 0)).map((m) => h('button', { onclick: () => montrerMuscle(m), 'aria-label': `${MUSCLES[m].nom}, ${nombre(s[m] || 0)} séries` }, h('span', MUSCLES[m].nom), s[m] ? h('i', { style: `width:${(100 * s[m]) / mx}%;background:${teinte(s[m])}` }) : h('span.vide'), h('span', nombre(s[m] || 0))))),
    h('p.note.petit', 'Une série compte 1 pour un muscle ciblé et 0,5 pour un muscle qui aide. C’est une règle choisie pour ce site.'));
}

/* Exercices */
const filtre = { q: '', zone: 'tout', muscle: '', mat: '', niv: 0 };
const carte = (e, action) => h('button.carte', { onclick: () => action(e) }, h('img', { src: `vignettes/${e.id}.webp`, alt: '', loading: 'lazy', width: 200, height: 200 }), h('b', e.nom), h('small', e.p.map((m) => MUSCLES[m].nom).join(', ')));
const grille = (l, depuis) => h('div.cartes', l.map((e) => carte(e, (x) => ficheExercice(x.id, depuis))));
const sansAccent = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function filtrer(f) {
  const q = sansAccent(f.q.trim());
  return EXERCICES.filter((e) => (f.zone === 'tout' ? !e.genre : f.zone === 'mobilite' ? e.genre : e.zone === f.zone) && (!f.muscle || e.p.includes(f.muscle) || e.s.includes(f.muscle)) && (!f.mat || e.mat.includes(f.mat)) && (!f.niv || e.niv === f.niv) && (!q || q.split(/\s+/).every((w) => sansAccent(`${e.nom} ${[...e.p, ...e.s].map((m) => MUSCLES[m].nom).join(' ')} ${e.mat.map((m) => MATERIEL[m]).join(' ')}`).includes(w))));
}
function catalogue(f, action) {
  const zone = h('div'), choix = (nom, cle, options) => h('select', { 'aria-label': nom, onchange: (e) => { f[cle] = cle === 'niv' ? +e.target.value : e.target.value; maj(); } }, options.map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = String(f[cle]) === String(v); return o; }));
  const maj = () => { const l = filtrer(f); puces.replaceChildren(...zones()); zone.replaceChildren(h('p.note.petit', { role: 'status' }, `${l.length} exercice${l.length > 1 ? 's' : ''}`), l.length ? h('div.cartes', l.map((e) => carte(e, action))) : h('p', 'Rien ne correspond. Enlève un filtre.')); };
  const zones = () => [['tout', 'Tous'], ...Object.entries(ZONES)].map(([k, t]) => h('button', { 'aria-pressed': String(f.zone === k), onclick: () => { f.zone = k; maj(); } }, t)), puces = h('div.puces', { role: 'group', 'aria-label': 'Zone' });
  maj();
  return [h('input', { type: 'search', placeholder: 'Chercher : squat, dos, haltères…', value: f.q, 'aria-label': 'Chercher un exercice', oninput: (e) => { f.q = e.target.value; maj(); } }), puces,
    h('div.trois', choix('Muscle', 'muscle', [['', 'Muscle'], ...NOMS.map((m) => [m, MUSCLES[m].nom])]), choix('Matériel', 'mat', [['', 'Matériel'], ...Object.entries(MATERIEL)]), choix('Niveau', 'niv', [[0, 'Niveau'], ...NIVEAUX.slice(1).map((t, i) => [i + 1, t])])), zone];
}
function vueExercices(_, id) {
  if (id) return ficheExercice(id, 'exercices');
  retour = null;
  corpsActuel();
  scene.corps.colorer({});
  scene.repos({ az: 22 });
  afficher(h('h1', 'Exercices'), catalogue(filtre, (e) => ficheExercice(e.id, 'exercices')));
}
// Sélecteur pour composer une séance
function choisirExercice(fait) {
  const f = { q: '', zone: 'tout', muscle: '', mat: '', niv: 0 };
  feuille(h('div.entre', [h('h2', 'Ajouter un exercice'), h('button.lien', { onclick: fermer }, 'Fermer')]), catalogue(f, (e) => { fermer(); fait(e.id); }));
}
function couleursExercice(e) {
  scene.corps.colorer({ ...Object.fromEntries(e.s.map((m) => [m, ROSE])), ...Object.fromEntries(e.p.map((m) => [m, ROUGE])) });
  legende([[ROUGE, e.genre === 'etire' ? 'Étirés' : 'Ciblés'], ...(e.s.length ? [[ROSE, 'Aident']] : [])]);
}
function commandes(e) {
  const lent = [1, 0.5, 0.25];
  let v = 0;
  const lire = h('button', { onclick: () => { if (scene.lecture) { scene.arreter(); lire.textContent = 'Lecture'; } else { scene.jouer(); lire.textContent = 'Pause'; } } }, scene.lecture ? 'Pause' : 'Lecture');
  return [lire, h('button', { onclick: (ev) => { v = (v + 1) % 3; scene.vitesse = lent[v]; ev.target.textContent = ['Vitesse normale', 'Ralenti ½', 'Ralenti ¼'][v]; } }, 'Vitesse normale'), h('button', { onclick: () => scene.viser({ az: scene.vue.az + 90 }) }, 'Tourner')];
}
function ficheExercice(id, depuis = 'exercices', fin) {
  const e = PAR_ID[id];
  if (!e) return aller('exercices');
  if (route !== 'exercices') { route = 'exercices'; document.querySelector('.app').classList.remove('grand'); for (const b of $('onglets').children) b.toggleAttribute('aria-current', b.dataset.k === 'exercices'); }
  retour = depuis;
  scene.surMuscle = null;
  scene.vitesse = 1;
  corpsActuel();
  couleursExercice(e);
  scene.exercice(e);
  outils(...commandes(e));
  const r = record(D.journal, id), d = derniere(D.journal, id), noms = (l) => l.map((m) => MUSCLES[m].nom).join(', ');
  const valeur = (x) => (x.kg ? `${nombre(x.kg)} kg × ${x.reps}` : x.temps ? `${x.temps} s` : `${x.reps} rép.`);
  afficher(h('article.fiche.pile', h('div.entre', [h('h1', e.nom), h('button.lien', { onclick: () => (fin ? fin() : aller(retour || 'exercices')) }, 'Retour')]),
    h('p.note', `${NIVEAUX[e.niv]}. ${e.mat.map((m) => MATERIEL[m]).join(', ')}.${e.cote ? ' Un côté après l’autre.' : ''}`),
    h('p', h('b', e.genre === 'etire' ? 'Étire : ' : 'Cible : '), noms(e.p), e.s.length ? [h('br'), h('b', 'Aident : '), noms(e.s)] : null),
    e.genre ? null : h('button.btn.fort', { onclick: () => ajouterA(e) }, 'Ajouter à une séance'),
    h('section', h('h2', 'Installation'), h('ol', e.pose.map((t) => h('li', t)))),
    h('section', h('h2', 'Exécution'), h('ol', e.fait.map((t) => h('li', t)))),
    h('section', h('h2', 'Respiration'), h('p', e.air)),
    h('section', h('h2', 'À éviter'), h('ul', e.non.map((t) => h('li', t)))),
    r ? h('section', h('h2', 'Tes séries'), h('p', `Meilleure : ${valeur(r)}. Dernière fois : ${d.sets.map(valeur).join(', ')}.`)) : null,
    e.var ? h('section', h('h2', 'À la place'), h('div.cartes', e.var.map((v) => carte(PAR_ID[v], (x) => ficheExercice(x.id, depuis, fin))))) : null,
    h('p.note.petit', 'Arrête si une douleur apparaît. En cas de blessure ou de problème de santé, demande l’avis d’un professionnel avant de commencer.')));
}
function ajouterA(e) {
  const item = () => ({ ex: e.id, series: 3, reps: e.unite === 'temps' ? 40 : e.iso ? 12 : 10, repos: e.iso ? 60 : 90 }), fait = (nom) => { sauver('seances'); feuille(h('h2', `Ajouté à « ${nom} »`), h('div.ligne', h('button.btn', { onclick: fermer }, 'Continuer'), h('button.btn.fort', { onclick: () => aller('seances') }, 'Voir mes séances'))); };
  const series = D.seances.filter((s) => s.type === 'series' || s.type === 'circuit');
  feuille(h('div.entre', [h('h2', 'Ajouter à une séance'), h('button.lien', { onclick: fermer }, 'Fermer')]), h('ul.liste', series.map((s) => h('li', h('button.rang', { onclick: () => { s.items.push(s.type === 'circuit' ? { ex: e.id } : item()); fait(s.nom); } }, h('span', h('b', s.nom), h('small', `${s.items.length} exercice${s.items.length > 1 ? 's' : ''}`)))))),
    h('button.btn.fort', { onclick: () => { const s = { id: 's' + Date.now(), nom: `Séance ${D.seances.length + 1}`, type: 'series', items: [item()] }; D.seances.push(s); fait(s.nom); } }, 'Nouvelle séance avec cet exercice'));
}

/* Démarrage */
scene.demarrer().then(() => {
  $('charge').hidden = true;
  const k = location.hash.slice(1);
  if (D.encours) { aller('seances'); reprendre(ctx); } else aller(ONGLETS.some(([o]) => o === k) ? k : 'corps');
}).catch((e) => { console.error(e); $('charge').textContent = 'Le corps en 3D ne s’est pas chargé. Vérifie ta connexion, puis recharge la page.'; });
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (scene.corps && k !== route && ONGLETS.some(([o]) => o === k)) aller(k); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
// Demande au navigateur de ne pas effacer les données quand la place manque.
navigator.storage?.persist?.().catch(() => {});
window.gabarit = { ctx, D, garde };

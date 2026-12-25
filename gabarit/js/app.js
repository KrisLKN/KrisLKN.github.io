import { $, h, garde, nombre, segments } from './dom.js';
import { menage, D, sauver, actuel, pourCorps } from './donnees.js';
import { MUSCLES, NOMS } from './muscles.js';
import { EXERCICES, PAR_ID, MATERIEL, NIVEAUX, ZONES, desinscrire, fantome } from './exercices.js';
import { seriesParMuscle, debutSemaine, record, derniere, JOUR } from './calculs.js';
import { Scene } from './scene.js';
import { etatMuscle, charge as chargeable } from './moteur.js';
import { vueJour, vuePlan, demarrage, fatigueNow } from './aujourdhui.js';
import { arreterSuivi } from './cardio.js';
import { vueRepas, fermerScan } from './repas.js';
import { vueCompte } from './compte.js';
import { vueCourriel } from './courriel.js';
import { actif, deconnecter, reste } from './coffre.js';
import { pastille } from './identite.js';
import { vueSeances } from './seances.js';
import { vueSuivi } from './suivi.js';
import { vueCamera, fermerCamera, cleCamera, filmerPerso } from './camera.js';

const ROUGE = '#cf2e3a', ROSE = '#f0a39a';
const scene = new Scene($('scene'));
export const ctx = { scene, afficher, feuille, fermer, aller, legende, outils, corpsActuel, choisirExercice, ficheExercice, couleursExercice, carte: (e, f) => carte(e, f), app: mode, installer, retourner, peindreFatigue, peindreSeance };
let route = 'jour', retour = null;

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

/* Présentation de l'écran : 'jour' et 'plan' laissent plus de place au contenu, 'guide' cache les onglets. */
function mode(m) { const a = document.querySelector('.app'), avant = a.className; a.classList.remove('jour', 'guide', 'grand', 'seul', 'plein'); if (m) a.classList.add(...m.split(' ')); if (a.className !== avant) scene.taille(); }
function retourner() { scene.viser({ az: Math.cos((scene.vue.az * Math.PI) / 180) > 0 ? 180 : 0, el: 4 }); }
const melange = (k, B = [0xcf, 0x2e, 0x3a]) => '#' + [0xc9, 0xc5, 0xbe].map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join('');
function peindreFatigue(f) {
  scene.corps.colorer(Object.fromEntries(Object.entries(f).filter(([, v]) => etatMuscle(v) !== 'pret').map(([m, v]) => [m, etatMuscle(v) === 'fatigue' ? '#e06a1b' : melange(etatMuscle(v) === 'recup' ? 0.6 : 0.25, [0xf0, 0xa8, 0x3a])])));
  scene.dessiner();
  legende(Object.values(f).some((v) => etatMuscle(v) !== 'pret') ? [['#e06a1b', 'Fatigué'], [melange(0.6, [0xf0, 0xa8, 0x3a]), 'Récupère']] : []);
}
function peindreSeance(items) {
  const m = {};
  items.forEach((i) => { const e = PAR_ID[i.ex]; e?.s.forEach((x) => { m[x] ??= ROSE; }); e?.p.forEach((x) => { m[x] = ROUGE; }); });
  scene.corps.colorer(m); scene.dessiner(); legende([[ROUGE, 'Au programme'], [ROSE, 'Aident']]);
}

/* Web app : installation et bouton retour du téléphone */
let invite = null;
const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; if (route === 'jour' && !D.encours && !document.querySelector('.guide, .seul')) aller('jour'); });
addEventListener('appinstalled', () => { invite = null; document.querySelectorAll('.installer').forEach((x) => x.remove()); });
function installer(discret) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (installee() || (!invite && !ios) || (discret && D.profil.sansApp)) return null;
  const lance = async () => {
    if (invite) { const i = invite; invite = null; i.prompt(); await i.userChoice.catch(() => {}); return; }
    feuille(h('div.entre', [h('h2', 'Installer sur iPhone ou iPad'), h('button.lien', { onclick: fermer }, 'Fermer')]), h('ol.etapesTexte', ['Ouvre cette page dans Safari.', 'Touche le bouton Partager, puis « Sur l’écran d’accueil ».', 'Lance ensuite Gabarit depuis son icône.'].map((t) => h('li', t))),
      h('p.note', D.journal.length || D.mesures.length || D.programme ? 'L’icône peut démarrer avec un espace vide. Avant, enregistre tes données dans Suivi, Mes données, puis restaure le fichier dans l’application installée.' : 'Fais-le avant de commencer : l’icône peut avoir son propre espace, séparé de Safari.'));
  };
  return h('div.installer', h('span.large', h('b', 'Installer l’application'), h('small', 'Plein écran, et sans connexion.')), h('button.btn.noir', { onclick: lance }, 'Installer'), discret ? h('button.fermer', { 'aria-label': 'Ne plus proposer', onclick: (e) => { D.profil.sansApp = true; sauver('profil'); e.target.closest('.installer').remove(); } }, '×') : null);
}
// Retour : ferme ce qui est ouvert, puis remonte d'un écran, puis quitte.
function reculer() {
  if (!$('feuille').hidden) { fermer(); return true; }
  const b = [...$('panneau').querySelectorAll('button.lien, button.retour')], cherche = (t) => b.find((x) => x.textContent === t), x = b.find((y) => y.classList.contains('retour') && !cherche('Retour')) || cherche('Retour') || cherche('Précédent') || cherche('Annuler') || cherche('Quitter');
  if (x) { x.click(); return true; }
  if (document.querySelector('.seul, .guide')) return true;
  if (route !== 'jour') { aller('jour'); return true; }
  return false;
}
let garderPile = false;
const piege = () => { if (!garderPile) { garderPile = true; history.pushState({ gabarit: 1 }, '', '#' + route); } };
addEventListener('popstate', () => { if (!garderPile) return; garderPile = false; if (reculer()) piege(); else history.back(); });
addEventListener('pointerup', piege);

// Pastille du profil, en haut à gauche de l'écran du jour.
function avatar() { const c = actif(), b = $('avatar'); b.hidden = route !== 'jour' || !c; if (c) { b.replaceChildren(pastille(c)); b.setAttribute('aria-label', `Mon compte, ${c.nom}`); b.onclick = () => aller('compte'); } }

/* Navigation */
const ONGLETS = [['jour', 'Aujourd’hui', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8.5 15l2.3 2.3 4.7-4.8'], ['plan', 'Programme', 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'], ['exercices', 'Exercices', 'M3 9v6M6 6.5v11M6 12h12M18 6.5v11M21 9v6'], ['corps', 'Corps', 'M12 3.2a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6zM5 11c4-1.6 10-1.6 14 0M9 10.6V15l-1.4 6M15 10.6V15l1.4 6M9 15h6'], ['suivi', 'Suivi', 'M4 19V5M4 19h16M7.5 15l3.5-4.5 3 2.5 5-7']];
$('onglets').replaceChildren(...ONGLETS.map(([k, t, icone]) => { const b = h('button', { 'data-k': k, onclick: () => aller(k) }, h('span', t)); b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icone}"/></svg>`); return b; }));
function aller(k, arg) {
  fermerCamera(); arreterSuivi(); fermerScan();
  if (route === 'exercices' && !arg && k !== 'exercices') retour = null;
  route = k;
  mode({ corps: 'grand', jour: 'jour', plan: 'jour' }[k]);
  for (const b of $('onglets').children) b.toggleAttribute('aria-current', b.dataset.k === ({ camera: 'exercices', repas: 'jour', compte: 'jour', courriel: 'suivi' }[k] || k));
  outils(); legende(); fermer(); avatar();
  scene.surMuscle = null;
  scene.corps.objet.visible = true;
  scene.corps.objet.position.x = 0;
  try { history.replaceState(history.state, '', '#' + k); } catch {}
  ({ jour: vueJour, plan: arg === 'seances' ? vueSeances : vuePlan, corps: vueCorps, exercices: vueExercices, suivi: vueSuivi, camera: vueCamera, repas: vueRepas, compte: vueCompte, courriel: vueCourriel })[k](ctx, arg);
}

/* Corps : ce qui a été travaillé cette semaine */
let choisi = null, semaine = 0, regard = 'travail';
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
  const bascule = segments([['travail', 'Travail'], ['fatigue', 'Récupération']], regard, (v) => { regard = v; dessinerCorps(); }, 'Affichage');
  if (regard === 'fatigue') {
    const f = fatigueNow(), T = { fatigue: 'Fatigué', recup: 'Récupère', pret: 'Prêt' };
    peindreFatigue(f);
    return afficher(h('h1', 'Ta récupération'), bascule, h('p.note', 'Une estimation d’après tes dernières séances et sorties.'),
      h('ul.liste', [...NOMS].sort((a, b) => (f[b] || 0) - (f[a] || 0)).map((m) => { const v = f[m] || 0, e = etatMuscle(v), t = v > 2 ? Math.ceil(24 * Math.log2(v / 2)) : 0; return h('li', h('button.rang', { onclick: () => montrerMuscle(m) }, h('span', h('b', MUSCLES[m].nom)), h(`span.bout.${e}`, h('b', T[e]), t ? h('small', `prêt dans environ ${t < 24 ? `${t} h` : `${Math.round(t / 24)} j`}`) : null))); })),
      h('p.note.petit', 'Règle choisie : chaque série compte 1 pour un muscle ciblé et 0,5 pour un muscle qui aide, puis diminue de moitié toutes les 24 h. Au-dessus de 4, le muscle est affiché fatigué ; sous 2, prêt. Tes sensations passent avant ce calcul.'));
  }
  afficher(h('h1', 'Ton corps cette semaine'), bascule,
    segments([[0, 'Cette semaine'], [1, 'Semaine passée']], semaine, (v) => { semaine = v; dessinerCorps(); }, 'Semaine'),
    rien ? h('p.note', 'Aucune série notée sur cette période. Touche un muscle pour voir les exercices qui le travaillent, ou lance une séance.') : h('p.note', 'Touche un muscle sur le corps ou dans la liste.'),
    rien ? h('button.btn.fort', { onclick: () => aller('jour') }, 'Voir ma séance') : null,
    h('div.barres', [...NOMS].sort((a, b) => (s[b] || 0) - (s[a] || 0)).map((m) => h('button', { onclick: () => montrerMuscle(m), 'aria-label': `${MUSCLES[m].nom}, ${nombre(s[m] || 0)} séries` }, h('span', MUSCLES[m].nom), s[m] ? h('i', { style: `width:${(100 * s[m]) / mx}%;background:${teinte(s[m])}` }) : h('span.vide'), h('span', nombre(s[m] || 0))))),
    h('p.note.petit', 'Une série compte 1 pour un muscle ciblé et 0,5 pour un muscle qui aide. C’est une règle choisie pour ce site.'));
}

/* Exercices */
const filtre = { q: '', zone: 'tout', muscle: '', mat: '', niv: 0 };
const carte = (e, action) => h('button.carte', { onclick: () => action(e) }, h('img', { src: e.vignette || `vignettes/${e.id}.webp`, alt: '', loading: 'lazy', width: 200, height: 200 }), h('b', e.nom), h('small', e.p.map((m) => MUSCLES[m].nom).join(', ')));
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
  mode('jour');
  afficher(h('div.entre', [h('h1', 'Exercices'), h('button.lien', { onclick: () => filmerPerso(ctx) }, 'Filmer le mien')]), catalogue(filtre, (e) => ficheExercice(e.id, 'exercices')));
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
  mode();
  if (route !== 'exercices') { route = 'exercices'; for (const b of $('onglets').children) b.toggleAttribute('aria-current', b.dataset.k === 'exercices'); }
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
    e.genre ? null : h('div.ligne', h('button.btn.fort', { onclick: () => ajouterA(e) }, 'Ajouter à une séance'), cleCamera(e.id) ? h('button.btn', { onclick: () => aller('camera', { ex: e.id, fini: () => ficheExercice(e.id, depuis) }) }, 'Me filmer') : null),
    h('section', h('h2', 'Installation'), h('ol', e.pose.map((t) => h('li', t)))),
    h('section', h('h2', 'Exécution'), h('ol', e.fait.map((t) => h('li', t)))),
    h('section', h('h2', 'Respiration'), h('p', e.air)),
    h('section', h('h2', 'À éviter'), h('ul', e.non.map((t) => h('li', t)))),
    r ? h('section', h('h2', 'Tes séries'), h('p', `Meilleure : ${valeur(r)}. Dernière fois : ${d.sets.map(valeur).join(', ')}.`)) : null,
    e.var ? h('section', h('h2', 'À la place'), h('div.cartes', e.var.map((v) => carte(PAR_ID[v], (x) => ficheExercice(x.id, depuis, fin))))) : null,
    e.perso ? h('button.btn', { onclick: () => { D.perso = D.perso.map((x) => (x.id === e.id ? { id: x.id, nom: x.nom, retire: true } : x)); desinscrire(e.id); fantome(e.id, e.nom); menage(); ['perso', 'seances', 'programme'].forEach(sauver); aller('exercices'); } }, 'Supprimer mon exercice') : null,
    h('p.note.petit', 'Arrête si une douleur apparaît. En cas de blessure ou de problème de santé, demande l’avis d’un professionnel avant de commencer.')));
}
function ajouterA(e) {
  const item = () => ({ ex: e.id, series: 3, reps: e.unite === 'temps' ? 40 : e.iso ? 12 : 10, repos: e.iso ? 60 : 90 }), fait = (nom) => { sauver('seances'); feuille(h('h2', `Ajouté à « ${nom} »`), h('div.ligne', h('button.btn', { onclick: fermer }, 'Continuer'), h('button.btn.fort', { onclick: () => aller('plan', 'seances') }, 'Voir mes séances'))); };
  const series = D.seances.filter((s) => s.type === 'series' || s.type === 'circuit');
  feuille(h('div.entre', [h('h2', 'Ajouter à une séance'), h('button.lien', { onclick: fermer }, 'Fermer')]), h('ul.liste', series.map((s) => h('li', h('button.rang', { onclick: () => { s.items.push(s.type === 'circuit' ? { ex: e.id } : item()); fait(s.nom); } }, h('span', h('b', s.nom), h('small', `${s.items.length} exercice${s.items.length > 1 ? 's' : ''}`)))))),
    h('button.btn.fort', { onclick: () => { const s = { id: 's' + Date.now(), nom: `Séance ${D.seances.length + 1}`, type: 'series', items: [item()] }; D.seances.push(s); fait(s.nom); } }, 'Nouvelle séance avec cet exercice'));
}

/* Démarrage */
scene.demarrer().then(() => {
  $('charge').hidden = true;
  const k = location.hash.slice(1), neuf = !D.profil.accueilli && !D.programme && !D.journal.length && !D.mesures.length;
  if (D.encours) aller('jour'); else if (k === 'repas' || k === 'scan') aller('repas', k === 'scan' ? 'scan' : undefined); else if (neuf) demarrage(ctx); else aller(ONGLETS.some(([o]) => o === k) ? k : 'jour');
}).catch((e) => { console.error(e); $('charge').textContent = 'Le corps en 3D ne s’est pas chargé. Vérifie ta connexion, puis recharge la page.'; });
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (scene.corps && k !== route && ONGLETS.some(([o]) => o === k)) aller(k); else if (scene.corps && k === 'scan') aller('repas', 'scan'); });
// Profil avec code : se verrouille après 30 minutes en arrière-plan, sauf séance en cours (choix).
let cache = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) cache = Date.now(); else if (cache && Date.now() - cache > 18e5 && actif()?.code && !reste() && !D.encours) deconnecter(); });
// Demande au navigateur de ne pas effacer les données quand la place manque.
navigator.storage?.persist?.().catch(() => {});
window.gabarit = { ctx, D, garde };

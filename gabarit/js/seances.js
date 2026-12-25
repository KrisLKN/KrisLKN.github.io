// Séances : listes, création, générateur, séance guidée et mode salle.
import { $, h, nombre, segments, dateTexte, bip, dire } from './dom.js';
import { D, sauver } from './donnees.js';
import { PROGRAMMES } from './programmes.js';
import { EXERCICES, PAR_ID, MATERIEL, NIVEAUX } from './exercices.js';
import { MUSCLES } from './muscles.js';
import { generer, duree, dureeTexte, horloge, derniere, record, max1, volume, accompagner, etatA, cleJour, JOUR } from './calculs.js';
import { adapter, conseiller, charge, disques, remplacants, fatigue } from './moteur.js';
import { pourCorps } from './donnees.js';
import { cleCamera } from './camera.js';

let ctx, ecran = 'miennes';
const copie = (o) => JSON.parse(JSON.stringify(o)), nouvelId = () => 's' + Date.now().toString(36);
const resume = (s) => `${s.items.length} exercice${s.items.length > 1 ? "s" : ""}, environ ${dureeTexte(duree(s, PAR_ID))}`;
const valeur = (x) => (x.kg ? `${nombre(x.kg)} kg × ${x.reps}` : x.temps ? `${x.temps} s` : `${x.reps} rép.`);

export function vueSeances(c) {
  ctx = c;
  ctx.corpsActuel();
  ctx.scene.corps.colorer({});
  ctx.scene.repos({ az: 22 });
  liste();
}
function liste() {
  const onglet = segments([['miennes', 'Mes séances'], ['pretes', 'Prêtes'], ['circuit', 'Générateur']], ecran, (v) => { ecran = v; liste(); }, 'Séances');
  const rang = (s) => h('li', h('button.rang', { onclick: () => apercu(s) }, h('span', h('b', s.nom), h('small', [s.note, resume(s)].filter(Boolean).join('. '))), h('span.bout', s.type === 'circuit' ? 'Circuit' : 'Séries')));
  let corps;
  if (ecran === 'miennes') corps = [D.seances.length ? h('ul.liste', D.seances.map(rang)) : h('p.note', 'Tu n’as pas encore de séance à toi. Pars d’une séance prête, laisse le générateur en proposer une, ou compose la tienne.'), h('button.btn.fort', { onclick: () => editer({ id: nouvelId(), nom: '', type: 'series', items: [] }, true) }, 'Composer une séance'),
    D.journal.length ? h('section.section', h('h2', 'Dernières séances faites'), h('ul.liste', [...D.journal].reverse().slice(0, 12).map((j) => h('li', h('button.rang', { onclick: () => detail(j) }, h('span', h('b', j.nom), h('small', `${dateTexte(j.d)}, ${dureeTexte(j.duree)}`)), h('span.bout', `${j.items.reduce((a, i) => a + i.sets.length, 0)} séries`)))))) : null];
  if (ecran === 'pretes') corps = PROGRAMMES.map((p) => h('section.section', h('h2', p.titre), h('ul.liste', p.liste.map(rang))));
  if (ecran === 'circuit') corps = generateur();
  ctx.app('jour');
  ctx.afficher(segments([['plan', 'Mon programme'], ['seances', 'Séances libres']], 'seances', (v) => ctx.aller('plan', v), 'Programme'), h('h1', 'Séances libres'), onglet, corps);
}

/* Aperçu */
function musclesDe(s) { const m = {}; s.items.forEach((i) => { const e = PAR_ID[i.ex]; e?.p.forEach((k) => { m[k] = 2; }); e?.s.forEach((k) => { m[k] ??= 1; }); }); return m; }
function apercu(s) {
  const mien = D.seances.includes(s), m = musclesDe(s);
  ctx.scene.repos({ az: 22 });
  ctx.scene.corps.colorer(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v === 2 ? '#cf2e3a' : '#f0a39a'])));
  ctx.legende([['#cf2e3a', 'Ciblés'], ['#f0a39a', 'Aident']]);
  ctx.outils(h('button', { onclick: () => ctx.scene.viser({ az: Math.cos((ctx.scene.vue.az * Math.PI) / 180) > 0 ? 180 : 0, el: 4 }) }, 'Face / dos'));
  let chauffe = true, etire = true;
  const coche = (t, v, f) => h('label.ligne', h('input', { type: 'checkbox', checked: v, onchange: (e) => f(e.target.checked) }), t);
  ctx.afficher(h('div.entre', [h('h1', s.nom), h('button.lien', { onclick: () => { ctx.legende(); ctx.outils(); ctx.scene.corps.colorer({}); liste(); } }, 'Retour')]),
    h('p.note', s.type === 'circuit' ? `${s.tours} tours, ${s.effort} s d’effort, ${s.repos} s de repos, ${s.pause} s entre les tours. Environ ${dureeTexte(duree(s, PAR_ID))}.` : `Environ ${dureeTexte(duree(s, PAR_ID))}, repos compris.`),
    h('div.section', coche('Échauffement adapté avant', chauffe, (v) => { chauffe = v; }), coche('Étirements adaptés après', etire, (v) => { etire = v; })),
    h('button.btn.fort', { onclick: () => commencer(s, chauffe, etire), disabled: !s.items.length }, 'Commencer'),
    h('ul.liste', s.items.map((i) => { const e = PAR_ID[i.ex]; return h('li', h('button.rang', { onclick: () => ctx.ficheExercice(i.ex, 'seances', () => { ctx.aller('plan', 'seances'); apercu(s); }) }, h('span', h('b', e.nom), h('small', e.p.map((k) => MUSCLES[k].nom).join(', '))), h('span.bout', s.type === 'circuit' ? `${s.effort} s` : `${i.series} × ${i.reps}${e.unite === 'temps' ? ' s' : ''}`))); })),
    h('div.ligne', mien ? h('button.btn', { onclick: () => editer(s) }, 'Modifier') : h('button.btn', { onclick: () => { const c = { ...copie(s), id: nouvelId() }; delete c.note; D.seances.push(c); sauver('seances'); ecran = 'miennes'; editer(c); } }, 'Copier et adapter'), mien ? supprimer(() => { D.seances.splice(D.seances.indexOf(s), 1); sauver('seances'); ctx.legende(); ctx.outils(); liste(); }) : null));
}
export function supprimer(action, texte = 'Supprimer') { let sur = false; return h('button.btn', { onclick: (e) => { if (sur) return action(); sur = true; e.target.textContent = 'Toucher encore pour supprimer'; } }, texte); }

/* Composer */
export function pas(v, { min = 0, max = 999, saut = 1, nom, change }) {
  const i = h('input', { type: 'number', inputmode: 'decimal', value: v, min, max, step: 'any', 'aria-label': nom, onchange: () => pose(parseFloat(i.value)), onfocus: () => i.select() });
  const pose = (x) => { x = Math.max(min, Math.min(max, Number.isFinite(x) ? Math.round(x * 100) / 100 : min)); i.value = x; change(x); };
  return h('div.pas', h('button', { 'aria-label': `Moins, ${nom}`, onclick: () => pose((parseFloat(i.value) || 0) - saut) }, '−'), i, h('button', { 'aria-label': `Plus, ${nom}`, onclick: () => pose((parseFloat(i.value) || 0) + saut) }, '+'));
}
function editer(s, neuve) {
  if (s.type === 'circuit') { s.tours ??= 3; s.effort ??= 40; s.repos ??= 20; s.pause ??= 60; }
  const garder = () => { if (D.seances.includes(s)) sauver('seances'); }, tout = () => editer(s, neuve), bouge = (i, d) => { const [x] = s.items.splice(i, 1); s.items.splice(i + d, 0, x); garder(); tout(); };
  ctx.legende(); ctx.outils();
  ctx.afficher(h('div.entre', [h('h1', neuve ? 'Nouvelle séance' : 'Modifier'), h('button.lien', { onclick: () => { if (neuve) liste(); else apercu(s); } }, neuve ? 'Annuler' : 'Terminé')]),
    h('label', 'Nom', h('input', { type: 'text', value: s.nom, maxlength: 60, placeholder: 'Séance du lundi', oninput: (e) => { s.nom = e.target.value; garder(); } })),
    segments([['series', 'Séries et répétitions'], ['circuit', 'Circuit au chronomètre']], s.type, (v) => { s.type = v; if (v === 'series') s.items.forEach((i) => { const e = PAR_ID[i.ex]; i.series ??= 3; i.reps ??= e.unite === 'temps' ? 40 : 10; i.repos ??= 90; }); garder(); tout(); }, 'Type'),
    s.type === 'circuit' ? h('div.reglages', [['Tours', 'tours', 1, 1, 12], ['Effort (s)', 'effort', 5, 10, 180], ['Repos (s)', 'repos', 5, 0, 180]].map(([t, k, saut, min, max]) => h('label', t, pas(s[k], { min, max, saut, nom: t, change: (v) => { s[k] = v; garder(); } })))) : null,
    h('ul.liste', s.items.map((it, i) => { const e = PAR_ID[it.ex]; return h('li.item', h('div.entre', h('b', e.nom), h('div.ligne', h('button.lien', { onclick: () => bouge(i, -1), disabled: !i, 'aria-label': `Monter ${e.nom}` }, 'Monter'), h('button.lien', { onclick: () => { s.items.splice(i, 1); garder(); tout(); }, 'aria-label': `Retirer ${e.nom}` }, 'Retirer'))),
      s.type === 'series' ? h('div.reglages', [['Séries', 'series', 1, 1, 12], [e.unite === 'temps' ? 'Durée (s)' : 'Répétitions', 'reps', e.unite === 'temps' ? 5 : 1, 1, 300], ['Repos (s)', 'repos', 15, 0, 600]].map(([t, k, saut, min, max]) => h('label', t, pas(it[k], { min, max, saut, nom: `${t}, ${e.nom}`, change: (v) => { it[k] = v; garder(); } })))) : null); })),
    h('button.btn', { onclick: () => ctx.choisirExercice((id) => { const e = PAR_ID[id]; s.items.push(s.type === 'circuit' ? { ex: id } : { ex: id, series: 3, reps: e.unite === 'temps' ? 40 : e.iso ? 12 : 10, repos: e.iso ? 60 : 90 }); garder(); tout(); }) }, 'Ajouter un exercice'),
    neuve ? h('button.btn.fort', { disabled: !s.items.length, onclick: () => { s.nom = s.nom.trim() || `Séance ${D.seances.length + 1}`; D.seances.push(s); sauver('seances'); ecran = 'miennes'; apercu(s); } }, 'Enregistrer la séance') : null);
}

/* Générateur */
const G = { minutes: 20, zones: ['haut', 'bas', 'tronc'], niveau: 1, type: 'circuit', dispo: null };
function generateur() {
  G.dispo ??= [...D.profil.dispo];
  const bascule = (l, k) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]), puces = (nom, options, actifs, f) => h('div.puces.plis', { role: 'group', 'aria-label': nom }, options.map(([k, t]) => h('button', { 'aria-pressed': String(actifs.includes(k)), onclick: () => { f(k); liste(); } }, t)));
  return [h('p.note', 'Dis ce que tu as, le site compose une séance équilibrée. Tu peux ensuite la modifier.'),
    h('h3', 'Type'), segments([['circuit', 'Circuit au chronomètre'], ['series', 'Séries']], G.type, (v) => { G.type = v; liste(); }, 'Type'),
    h('h3', 'Durée'), segments([10, 20, 30, 45, 60].map((m) => [m, `${m} min`]), G.minutes, (v) => { G.minutes = v; liste(); }, 'Durée'),
    h('h3', 'Zones'), puces('Zones', [['haut', 'Haut du corps'], ['bas', 'Bas du corps'], ['tronc', 'Tronc']], G.zones, (k) => { const z = bascule(G.zones, k); if (z.length) G.zones = z; }),
    h('h3', 'Niveau'), segments(NIVEAUX.slice(1).map((t, i) => [i + 1, t]), G.niveau, (v) => { G.niveau = v; liste(); }, 'Niveau'),
    h('h3', 'Matériel disponible'), puces('Matériel', Object.entries(MATERIEL).filter(([k]) => k !== 'aucun'), G.dispo, (k) => { G.dispo = bascule(G.dispo, k); D.profil.dispo = G.dispo; sauver('profil'); }),
    h('button.btn.fort', { onclick: () => { const g = generer(G, EXERCICES); if (!g) return; const s = { id: nouvelId(), nom: `${G.type === 'circuit' ? 'Circuit' : 'Séance'} ${G.minutes} min`, note: G.zones.length === 3 ? 'Corps entier' : G.zones.map((z) => ({ haut: 'Haut du corps', bas: 'Bas du corps', tronc: 'Tronc' })[z]).join(', '), ...g }; apercu(s); } }, 'Composer ma séance'),
    h('p.note.petit', 'Règles choisies : circuits à 40 s d’effort et 20 s de repos ; séries à 3 × 10, 90 s de repos.')];
}
function detail(j) {
  ctx.feuille(h('div.entre', [h('h2', j.nom), h('button.lien', { onclick: ctx.fermer }, 'Fermer')]), h('p.note', `${dateTexte(j.d, true)}, ${dureeTexte(j.duree)}${volume(j.items) ? `, ${nombre(volume(j.items), 0)} kg soulevés` : ''}`), h('ul.liste', j.items.map((i) => h('li.item', h('b', PAR_ID[i.ex]?.nom || i.ex), h('span.note', i.sets.map(valeur).join(', ') || 'Aucune série')))),
    supprimer(() => { D.journal = D.journal.filter((x) => x !== j); sauver('journal'); ctx.fermer(); liste(); }, 'Supprimer cette séance'));
}

/* ---- Séance en cours ---- */
let S = null, minuteur = 0, veille = null;
export function lancerSeance(c, a) { ctx = c; commencer(a, true, true); }
export function oublierEnCours() { D.encours = null; sauver('encours'); }
const nouvelles = (e, c, n) => Array.from({ length: n }, () => (e.unite === 'temps' ? { temps: c.temps } : { kg: c.kg || 0, reps: c.reps }));
async function eveil(oui) { try { if (oui) veille = await navigator.wakeLock?.request('screen'); else { await veille?.release(); veille = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (S && !document.hidden) eveil(true); });
function commencer(s, chauffe, etire, sur) {
  if (D.encours && !sur) return ctx.feuille(h('h2', 'Une séance est en pause'), h('p.note', `« ${D.encours.nom} », commencée le ${dateTexte(D.encours.debut)}.`), h('button.btn.fort', { onclick: () => { ctx.fermer(); reprendre(ctx); } }, 'La reprendre'), h('button.btn', { onclick: () => { ctx.fermer(); commencer(s, chauffe, etire, true); } }, 'L’abandonner et commencer celle-ci'));
  const etapes = [];
  if (s.type !== 'circuit' && !s.items[0]?.conseil) s = adapter(s, { journal: D.journal, forme: D.formes[cleJour()], fat: fatigue(D.journal, D.sorties, PAR_ID) }, PAR_ID, MUSCLES);
  if (chauffe) accompagner(s.items, 'chauffe', EXERCICES, PAR_ID).forEach((x) => etapes.push({ ...x, genre: 'chauffe' }));
  if (s.type === 'circuit') for (let t = 1; t <= s.tours; t++) s.items.forEach((i, k) => etapes.push({ ex: i.ex, genre: 'circuit', temps: s.effort, avant: k ? s.repos : t > 1 ? s.pause : 5, tour: t, tours: s.tours }));
  else s.items.forEach((i) => etapes.push({ ex: i.ex, genre: 'series', repos: i.repos, cible: [i.min, i.max], conseil: i.conseil, allege: !!s.allege, sets: nouvelles(PAR_ID[i.ex], i.conseil, i.series) }));
  if (etire) accompagner(s.items, 'etire', EXERCICES, PAR_ID).forEach((x) => etapes.push({ ...x, genre: 'etire' }));
  S = D.encours = { nom: s.nom, prog: s.prog, debut: Date.now(), k: 0, etapes };
  sauver('encours');
  eveil(true);
  etape();
}
export function reprendre(c) {
  ctx = c;
  S = D.encours;
  if (!S?.etapes?.length || S.etapes.some((x) => !PAR_ID[x.ex])) { abandonner(); return ctx.aller('jour'); }
  eveil(true); etape();
}
function abandonner() { arret(); S = null; D.encours = null; sauver('encours'); eveil(false); salle(false); }
function arret() { clearInterval(minuteur); minuteur = 0; }
const app = () => document.querySelector('.app');
function salle(oui) { app().classList.toggle('salle', oui); ctx.scene.taille(); }
const suivantes = () => S.etapes.slice(S.k + 1);
function tete(x) {
  const e = PAR_ID[x.ex], titre = { chauffe: 'Échauffement', etire: 'Étirements', circuit: `Tour ${x.tour} sur ${x.tours}`, series: `Exercice ${S.etapes.filter((y, i) => y.genre === 'series' && i <= S.k).length} sur ${S.etapes.filter((y) => y.genre === 'series').length}` }[x.genre];
  return h('div.entre', h('span', h('span.note', titre), h('h1', e.nom)), D.profil.salle ? null : h('button.lien', { onclick: () => ctx.feuille(h('div.fiche.pile', h('div.entre', [h('h2', e.nom), h('button.lien', { onclick: ctx.fermer }, 'Fermer')]), h('ol', [...e.pose, ...e.fait].map((t) => h('li', t))), h('h3', 'À éviter'), h('ul', e.non.map((t) => h('li', t))))) }, 'Rappel'));
}
function pied() {
  const x = S.etapes[S.k], fin = S.etapes.findIndex((y, i) => i > S.k && y.genre !== 'chauffe');
  return h('div.section', x.genre === 'chauffe' && fin > S.k + 1 ? h('button.lien', { onclick: () => aller(fin - S.k) }, 'Passer tout l’échauffement') : null, h('div.ligne', h('button.btn', { onclick: () => aller(-1), disabled: !S.k }, 'Précédent'), h('button.btn', { onclick: () => aller(1) }, S.k === S.etapes.length - 1 ? 'Terminer' : 'Passer')),
    h('div.entre', h('button.lien', { onclick: () => { D.profil.salle = !D.profil.salle; sauver('profil'); etape(true); } }, D.profil.salle ? 'Quitter le mode salle' : 'Mode salle'), h('button.lien', { onclick: () => { D.profil.voix = !D.profil.voix; sauver('profil'); etape(true); } }, `Voix : ${D.profil.voix ? 'oui' : 'non'}`), h('button.lien', { onclick: quitter }, 'Quitter')));
}
function quitter() {
  const fait = S.etapes.some((x) => x.fait || x.sets?.some((s) => s.ok));
  ctx.feuille(h('h2', 'Quitter la séance ?'), h('button.btn.fort', { onclick: () => { arret(); S = null; eveil(false); salle(false); ctx.fermer(); ctx.aller('jour'); } }, 'Mettre en pause'), fait ? h('button.btn', { onclick: () => { ctx.fermer(); terminer(); } }, 'Terminer et enregistrer') : null, h('button.btn', { onclick: () => { abandonner(); ctx.fermer(); ctx.aller('jour'); } }, 'Abandonner sans enregistrer'), h('button.lien', { onclick: ctx.fermer }, 'Continuer la séance'));
}
function aller(d) { arret(); S.repos = null; S.k += d; if (S.k >= S.etapes.length) return terminer(); S.k = Math.max(0, S.k); sauver('encours'); etape(); }
const parle = (t) => D.profil.voix && dire(t);

function etape(memeScene) {
  const x = S.etapes[S.k], e = PAR_ID[x.ex];
  ctx.app('jour seul');
  salle(!!D.profil.salle);
  if (!memeScene || ctx.scene.mvt === null) { ctx.scene.vitesse = 1; ctx.couleursExercice(e); ctx.scene.exercice(e); }
  ctx.outils(D.profil.salle ? null : h('button', { onclick: () => ctx.scene.viser({ az: ctx.scene.vue.az + 90 }) }, 'Tourner'));
  if (x.genre === 'series') return series(x, e, memeScene);
  chrono(x, e, memeScene);
}
// Étape au chronomètre : attente éventuelle, puis effort.
function chrono(x, e, meme) {
  const grand = h('p.geant', { role: 'timer' }), titre = h('h2'), zone = h('div.phase', titre, grand), marche = h('button.btn.fort.geant2');
  const T = meme && S.chrono ? S.chrono : (S.chrono = { phase: x.avant ? 'attente' : 'effort', reste: x.avant || x.temps, pause: x.genre !== 'circuit' && !x.avant });
  let der = null, avant = performance.now();
  const suite = suivantes()[0];
  const montrer = () => { const s = Math.ceil(T.reste); grand.textContent = s >= 60 ? horloge(s) : s; zone.className = `phase ${T.phase === 'effort' ? 'effort' : 'souffle'}`; titre.textContent = T.phase === 'attente' ? (x.tour > 1 && x === S.etapes.find((y) => y.tour === x.tour && y.genre === 'circuit') ? `Pause avant le tour ${x.tour}` : 'Prépare-toi') : e.cote && T.reste <= x.temps / 2 ? 'Change de côté' : x.genre === 'etire' ? 'Tiens' : 'À toi'; marche.textContent = T.pause ? (T.phase === 'effort' && T.reste === x.temps ? 'Démarrer' : 'Reprendre') : 'Pause'; };
  marche.onclick = () => { T.pause = !T.pause; avant = performance.now(); if (!T.pause && T.phase === 'effort' && T.reste === x.temps) bip(1040, 200); montrer(); };
  ctx.afficher(zone, tete(x), h('p.note', x.genre === 'circuit' || x.genre === 'series' ? e.fait[0] : e.fait.slice(0, 2).join(' ')), marche, suite && !D.profil.salle ? h('p.note', `Ensuite : ${PAR_ID[suite.ex].nom}`) : null, pied());
  montrer();
  if (!meme && T.phase === 'attente') parle(`${x.avant > 20 ? 'Repos. ' : ''}Prochain exercice : ${e.nom}`);
  arret();
  minuteur = setInterval(() => {
    const now = performance.now(), dt = (now - avant) / 1000; avant = now;
    if (T.pause) return;
    const moitie = T.phase === 'effort' && e.cote && T.reste > x.temps / 2 && T.reste - dt <= x.temps / 2;
    T.reste -= dt;
    if (moitie) { bip(700, 250); parle('Change de côté'); }
    const s = Math.ceil(T.reste);
    if (s !== der && s <= 3 && s > 0) bip(660, 90);
    der = s;
    if (T.reste <= 0) {
      if (T.phase === 'attente') { T.phase = 'effort'; T.reste = x.temps; bip(1040, 260); parle('C’est parti'); } else { x.fait = true; bip(520, 320); S.chrono = null; return aller(1); }
    }
    montrer();
  }, 100);
}
// Étape en séries : ce que Gabarit conseille, les séries, le repos, puis le ressenti.
const SEUIL_DUEL = 21; // jours : assez ancien pour montrer un écart (choix)
function ancien(ex) { let m = null; for (const j of D.journal) { const i = j.items.find((y) => y.ex === ex), age = (Date.now() - j.d) / JOUR; if (i && age >= SEUIL_DUEL && (!m || Math.abs(age - 30) < Math.abs((Date.now() - m.d) / JOUR - 30))) m = { d: j.d, sets: i.sets }; } return m; }
const meilleure = (l) => l.reduce((a, s) => ((max1(s.kg || 0, s.reps || 0) || s.reps || s.temps || 0) > (a ? max1(a.kg || 0, a.reps || 0) || a.reps || a.temps || 0 : -1) ? s : a), null);
function dessinDisques(kg) {
  const barre = D.profil.barre, r = disques(kg, barre, D.profil.disques);
  if (!(kg > 0)) return null;
  const texte = r.reste < 0 ? `Moins lourd que la barre (${barre} kg).` : `Barre ${barre} kg${r.cote.length ? `, de chaque côté : ${r.cote.map((d) => nombre(d, 2)).join(' + ')}` : ' seule'}${r.reste ? `. Avec tes disques, le plus proche est ${nombre(r.total, 2)} kg.` : ''}`;
  return h('div.disques', h('div.manchon', { 'aria-hidden': 'true' }, r.cote.map((d) => h('i', { style: `height:${28 + Math.sqrt(d) * 9}px;width:${d >= 10 ? 15 : d >= 5 ? 12 : 9}px` }))), h('span', texte));
}
function remplacer(x) {
  const e = PAR_ID[x.ex], l = remplacants(e, EXERCICES, { dispo: D.profil.dispo, niveau: Math.max(D.profil.niveau, e.niv), exclus: S.etapes.filter((y) => y.genre === 'series').map((y) => y.ex), fat: fatigue(D.journal, D.sorties, PAR_ID), journal: D.journal }), faits = x.sets.filter((s) => s.ok);
  const prend = (n) => { const c = conseiller(n, { series: x.sets.length, min: x.cible[0], max: x.cible[1] }, D.journal, { allege: x.allege }), y = { ex: n.id, genre: 'series', repos: x.repos, cible: n.unite === e.unite ? x.cible : n.unite === 'temps' ? [30, 60] : [8, 12], conseil: c, allege: x.allege, sets: nouvelles(n, c, Math.max(1, x.sets.length - faits.length)) }; if (faits.length) { x.sets = faits; S.etapes.splice(S.k + 1, 0, y); S.k++; } else S.etapes[S.k] = y; sauver('encours'); ctx.fermer(); etape(); };
  const plusTard = () => { const k = S.etapes.findLastIndex((y) => y.genre === 'series'); const [y] = S.etapes.splice(S.k, 1); S.etapes.splice(k, 0, y); sauver('encours'); ctx.fermer(); etape(); };
  ctx.feuille(h('div.entre', [h('h2', 'Machine prise ?'), h('button.lien', { onclick: ctx.fermer }, 'Fermer')]), S.etapes.slice(S.k + 1).some((y) => y.genre === 'series') && !faits.length ? h('button.btn.fort', { onclick: plusTard }, 'Le faire plus tard') : null, h('p.note', 'Ou remplace-le aujourd’hui par un exercice proche :'),
    h('ul.liste', l.map((n) => { const c = conseiller(n, { series: 3, min: x.cible[0], max: x.cible[1] }, D.journal, {}); return h('li', h('button.rang', { onclick: () => prend(n) }, h('img.mini', { src: n.vignette || `vignettes/${n.id}.webp`, alt: '', width: 56, height: 56 }), h('span.large', h('b', n.nom), h('small', n.mat.map((m) => MATERIEL[m]).join(', '))), h('span.bout', c.kg ? `${nombre(c.kg)} kg` : ''))); })));
}
function duel(x, e) {
  const a = ancien(x.ex), m = etatA(D.mesures, cleJour(new Date(a.d))), b = meilleure(a.sets), ici = x.sets.find((s) => !s.ok) || x.sets.at(-1);
  ctx.scene.duel(e, pourCorps(Object.keys(m).length ? m : etatA(D.mesures, cleJour())), D.profil.sexe);
  ctx.legende([['#c9c5be', `À gauche, le ${dateTexte(a.d)} : ${valeur(b)}`], ['#cf2e3a', `À droite, aujourd’hui : ${valeur(ici)}`]]);
}
function series(x, e) {
  const temps = e.unite === 'temps', reste = () => (S.repos ? Math.max(0, (S.repos - Date.now()) / 1000) : 0), i = x.sets.findIndex((s) => !s.ok), fini = i < 0, derniereEtape = S.k === S.etapes.length - 1, c = x.conseil || {}, enBarre = e.mat.includes('barre') && !temps;
  arret();
  const refaire = () => { sauver('encours'); series(x, e); };
  const valide = (k) => {
    const s = x.sets[k];
    s.ok = !s.ok;
    if (s.ok) {
      const r = record(D.journal, x.ex), v = max1(s.kg, s.reps) || (temps ? s.temps : s.reps), a = ancien(x.ex), va = a && meilleure(a.sets);
      s.record = !!r && r.charge === max1(s.kg, s.reps) > 0 && v > r.v + 1e-6;
      s.battu = !s.record && !!va && v > (max1(va.kg || 0, va.reps || 0) || va.reps || va.temps || 0) + 1e-6 && a.d;
      if (s.record) { bip(880, 120); setTimeout(() => bip(1320, 260), 140); parle('Nouveau record'); }
      for (let j = k + 1; j < x.sets.length; j++) if (!x.sets[j].ok && s.kg && !x.sets[j].touche) x.sets[j].kg = s.kg;
      S.repos = x.sets.every((q) => q.ok) && derniereEtape ? null : Date.now() + x.repos * 1000;
    }
    refaire();
  };
  const b = h('b', horloge(reste())), repos = reste() > 0 ? h('div.repos', { role: 'timer' }, h('span', h('span.petit', 'Repos'), h('br'), b), h('div.ligne', h('button.btn', { onclick: () => { S.repos += 15000; b.textContent = horloge(reste()); } }, '+15 s'), h('button.btn', { onclick: () => { S.repos = null; refaire(); } }, 'Passer'))) : null;
  if (repos) minuteur = setInterval(() => { const r = reste(); b.textContent = horloge(Math.ceil(r)); if (r <= 0) { S.repos = null; bip(1040, 350); parle(fini ? 'Exercice suivant' : 'Repos terminé'); if (fini) aller(1); else refaire(); } }, 200);
  const zoneDisques = h('div'), majDisques = () => { const s = x.sets.find((y) => !y.ok) || x.sets.at(-1); zoneDisques.replaceChildren(...[enBarre ? dessinDisques(s.kg) : null].filter(Boolean)); };
  const reglage = (s, k, cle, saut, max) => pas(s[cle], { saut, max, nom: `${{ kg: 'Charge en kg', reps: 'Répétitions', temps: 'Secondes' }[cle]}, série ${k + 1}`, change: (v) => { s[cle] = v; s.touche = true; sauver('encours'); majDisques(); } });
  majDisques();
  const conseil = fini ? null : h('div.conseil', h('b', temps ? `${c.temps ?? x.cible[0]} secondes` : c.kg ? `${nombre(c.kg)} kg × ${c.reps}` : c.neuf && charge(e) ? 'Trouve ta charge' : `${c.reps ?? x.cible[0]} répétitions`), h('small', c.raison || `De ${x.cible[0]} à ${x.cible[1]}.`));
  const bravo = x.sets.filter((s) => s.ok && s.record).at(-1), battu = x.sets.filter((s) => s.ok && s.battu).at(-1), medaille = bravo ? h('p.alerte', h('b', `Record : ${valeur(bravo)}`)) : battu ? h('p.alerte', h('b', `Tu bats ton toi du ${dateTexte(battu.battu)}.`)) : null;
  // Le ressenti sert à choisir la prochaine charge.
  const ressenti = h('div.pointage', h('b', 'C’était comment ?'), segments([['facile', 'Facile'], ['juste', 'Comme il faut'], ['dur', 'Très dur']], x.effort, (v) => { x.effort = v; refaire(); }, 'Ressenti'), h('span.note.petit', x.effort === 'facile' ? 'Noté : la charge montera la prochaine fois.' : x.effort === 'dur' ? 'Noté : la charge ne montera pas la prochaine fois.' : 'Ta réponse règle la prochaine charge.'));
  const suivante = h(`button.btn.fort${D.profil.salle ? '.geant2' : ''}`, { onclick: () => aller(1) }, derniereEtape ? 'Terminer la séance' : 'Exercice suivant');
  const aides = h('div.aides', h('button', { onclick: () => remplacer(x), disabled: fini }, 'Remplacer'), cleCamera(x.ex) && !fini ? h('button', { onclick: () => { arret(); salle(false); ctx.aller('camera', { ex: x.ex, fini: (n) => { if (n) { const s = x.sets.find((y) => !y.ok); if (s) { s.reps = n; s.touche = true; } } etape(); } }); } }, 'Me filmer') : null, ancien(x.ex) && !e.perso ? h('button', { onclick: () => duel(x, e) }, 'Duel') : null);
  if (D.profil.salle) {
    const s = x.sets[i];
    return ctx.afficher(repos, tete(x), s ? [h('h2', `Série ${i + 1} sur ${x.sets.length}`), conseil, temps ? h('label', 'Secondes', reglage(s, i, 'temps', 5, 600)) : [charge(e) || s.kg ? h('label', 'Charge (kg)', reglage(s, i, 'kg', 2.5, 500)) : null, h('label', 'Répétitions', reglage(s, i, 'reps', 1, 200))], zoneDisques, h('button.btn.fort.geant2', { onclick: () => valide(i) }, 'Série faite')] : [medaille, ressenti, suivante], aides, pied());
  }
  ctx.afficher(repos, tete(x), conseil, zoneDisques,
    h('div', h('div.serie.petit.note', h('span', ''), h('span', temps ? 'Secondes' : charge(e) ? 'Charge (kg)' : 'Lest (kg)'), h('span', temps ? '' : 'Répétitions'), h('span', '')), x.sets.map((s, k) => h(`div.serie${k === i ? '.ici' : ''}`, h('b', k + 1), temps ? [reglage(s, k, 'temps', 5, 600), h('span')] : [reglage(s, k, 'kg', 2.5, 500), reglage(s, k, 'reps', 1, 200)], h('button.ok', { 'aria-pressed': String(!!s.ok), 'aria-label': `Série ${k + 1} faite`, onclick: () => valide(k) }, 'Fait')))),
    medaille, fini ? [ressenti, suivante] : null, aides,
    h('button.lien', { onclick: () => { x.sets.push({ ...x.sets.at(-1), ok: false, record: false, battu: false }); refaire(); } }, 'Ajouter une série'), pied());
}
// Ce que la séance change pour la prochaine fois.
function suites(j) {
  const l = j.items.filter((i) => i.cible && !PAR_ID[i.ex].genre).map((i) => ({ e: PAR_ID[i.ex], i, c: conseiller(PAR_ID[i.ex], { series: 3, min: i.cible[0], max: i.cible[1] }, D.journal, {}) }));
  return l.length ? h('section.section', h('h2', 'La prochaine fois'), h('ul.liste', l.map(({ e, c }) => h('li.item', h('div.entre', h('span', h('b', e.nom), h('br'), h('small.note', c.raison)), h(`b${c.sens > 0 ? '.monte' : ''}`, `${c.sens > 0 ? '↑ ' : c.sens < 0 ? '↓ ' : ''}${c.temps ? `${c.temps} s` : c.kg ? `${nombre(c.kg)} kg` : `${c.reps} rép.`}`)))))) : null;
}
function terminer() {
  arret(); salle(false); eveil(false);
  const items = [];
  const ligne = (ex) => { let i = items.find((y) => y.ex === ex); if (!i) items.push((i = { ex, sets: [] })); return i; };
  for (const x of S.etapes) { if (x.genre === 'series') { const ok = x.sets.filter((s) => s.ok).map(({ kg, reps, temps }) => (temps ? { temps } : kg ? { kg, reps } : { reps })); if (ok.length) ligne(x.ex).sets.push(...ok); } else if (x.fait) ligne(x.ex).sets.push({ temps: x.temps }); }
  const records = S.etapes.flatMap((x) => (x.sets || []).filter((s) => s.ok && s.record).slice(-1).map((s) => [x.ex, s]));
  for (const x of S.etapes) if (x.genre === 'series') { const i = items.find((y) => y.ex === x.ex); if (i) { i.cible = x.cible; if (x.effort) i.effort = x.effort; } }
  const j = { d: S.debut, nom: S.nom, ...(S.prog ? { prog: S.prog } : {}), duree: Math.min(6 * 3600, Math.round((Date.now() - S.debut) / 1000)), items };
  S = D.encours = null; sauver('encours');
  if (!items.length) return ctx.aller('jour');
  D.journal.push(j); D.journal.sort((a, b) => a.d - b.d);
  const ok = sauver('journal');
  ctx.aller('jour');
  const m = musclesDe({ items: items.filter((i) => !PAR_ID[i.ex].genre) });
  ctx.scene.corps.colorer(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v === 2 ? '#cf2e3a' : '#f0a39a'])));
  ctx.scene.dessiner(); ctx.legende([['#cf2e3a', 'Travaillés'], ['#f0a39a', 'Ont aidé']]);
  const vol = volume(items);
  ctx.afficher(h('h1', 'Séance terminée'), ok ? null : h('p.alerte', 'Le navigateur n’a pas pu enregistrer la séance : son stockage est bloqué ou plein.'),
    h('dl.chiffres', h('div', h('dt', 'Durée'), h('dd', dureeTexte(j.duree))), h('div', h('dt', 'Séries'), h('dd', items.reduce((a, i) => a + (PAR_ID[i.ex].genre ? 0 : i.sets.length), 0))), vol ? h('div', h('dt', 'Soulevé'), h('dd', nombre(vol, 0), h('small', ' kg'))) : null),
    records.length ? h('section.section', h('h2', records.length > 1 ? 'Nouveaux records' : 'Nouveau record'), h('ul.liste', records.map(([ex, s]) => h('li.item', h('div.entre', h('b', PAR_ID[ex].nom), h('span', valeur(s))))))) : null,
    suites(j), h('button.btn.fort', { onclick: () => ctx.aller('jour') }, 'Terminer'), h('button.btn', { onclick: () => ctx.aller('corps') }, 'Voir ma récupération'));
}

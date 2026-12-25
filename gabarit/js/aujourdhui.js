// Démarrage guidé, écran du jour et programme.
import { h, nombre, segments, dateTexte, telecharger } from './dom.js';
import { D, sauver, actuel, champ, noter } from './donnees.js';
import { EXERCICES, PAR_ID, MATERIEL, NIVEAUX } from './exercices.js';
import { MUSCLES } from './muscles.js';
import { cleJour, duree, dureeTexte, JOUR } from './calculs.js';
import * as M from './moteur.js';
import { lancerSeance, reprendre, oublierEnCours, supprimer, pas } from './seances.js';
import { saisirSortie } from './cardio.js';
import { duJour } from './repas.js';
import { actif } from './coffre.js';
import { totaux } from './aliments.js';

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'], LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
let ctx;
const numJour = (d) => (new Date(`${d}T12:00`).getDay() + 6) % 7, dans = (d) => Math.round((new Date(`${d}T12:00`) - new Date(`${cleJour()}T12:00`)) / JOUR), quand = (d) => { const n = dans(d); return n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : n < 7 ? LONGS[numJour(d)] : dateTexte(d); };
export const fatigueNow = () => M.fatigue(D.journal, D.sorties, PAR_ID);
const dureeDe = (s) => duree({ type: 'series', items: s.items.map((i) => ({ ...i, reps: i.max ?? i.reps })) }, PAR_ID);
const Maj = (t) => t[0].toUpperCase() + t.slice(1);

/* ---- Démarrage : quatre questions, une par écran ---- */
const R = {};
export function demarrage(c, i = 0) {
  ctx = c;
  if (!i) Object.assign(R, { but: D.programme?.but || 'muscle', jours: D.programme?.jours || [0, 2, 4], niveau: D.profil.niveau, dispo: [...D.profil.dispo], lieu: null, refaire: !!D.programme || D.profil.accueilli });
  ctx.app('guide');
  ctx.outils(); ctx.legende();
  ctx.corpsActuel(); ctx.scene.corps.colorer({}); ctx.scene.repos({ az: 18 });
  const suite = (ok = true) => h('div.colle', h('button.btn.fort', { disabled: !ok, onclick: () => demarrage(ctx, i + 1) }, 'Continuer')), choix = (l, actif, f) => h('div.choix', { role: 'group' }, l.map(([k, t, n]) => h('button', { 'aria-pressed': String(actif(k)), onclick: () => { f(k); demarrage(ctx, i); } }, h('b', t), n ? h('small', n) : null)));
  const cadre = (titre, note, ...x) => ctx.afficher(h('div.entre', h('div.etapes', { role: 'img', 'aria-label': `Étape ${i + 1} sur 4` }, [0, 1, 2, 3].map((k) => h(`i${k <= i ? '.fait' : ''}`))), i ? h('button.lien', { onclick: () => demarrage(ctx, i - 1) }, 'Précédent') : h('button.lien', { onclick: () => { D.profil.accueilli = true; sauver('profil'); ctx.aller('jour'); } }, R.refaire ? 'Annuler' : 'Explorer d’abord')), h('h1', titre), note ? h('p.note', note) : null, x);
  if (i === 0) return cadre('Quel est ton but ?', 'Gabarit construit 8 semaines à partir de ta réponse. Tu pourras changer.', choix(Object.entries(M.BUTS).map(([k, b]) => [k, b.nom, b.note]), (k) => R.but === k, (k) => { R.but = k; }), ctx.installer(), suite());
  if (i === 1) return cadre('Quels sont tes jours d’entraînement ?', 'Choisis de 2 à 6 jours. Une séance manquée est décalée, jamais perdue.',
    h('div.semaine', { role: 'group', 'aria-label': 'Jours' }, JOURS.map((t, k) => h('button', { 'aria-pressed': String(R.jours.includes(k)), 'aria-label': LONGS[k], onclick: () => { R.jours = R.jours.includes(k) ? R.jours.filter((x) => x !== k) : [...R.jours, k].sort((a, b) => a - b); demarrage(ctx, 1); } }, t))),
    h('p', R.jours.length < 2 ? 'Choisis au moins 2 jours.' : R.jours.length > 6 ? 'Garde au moins un jour de repos.' : `${R.jours.length} séances par semaine : ${apercuDecoupe().join(', ')}.`),
    h('label', 'À quelle heure, en général ?', h('input', { type: 'time', value: D.profil.heure, onchange: (e) => { if (e.target.value) { D.profil.heure = e.target.value; sauver('profil'); } } })), suite(R.jours.length >= 2 && R.jours.length <= 6));
  if (i === 2) {
    const LIEUX = { salle: ['En salle', 'Barres, machines, poulies', ['halteres', 'banc', 'barre', 'poulie', 'machine', 'traction', 'kettlebell', 'paralleles', 'marche']], maison: ['À la maison, avec haltères', 'Haltères et banc', ['halteres', 'banc']], rien: ['Sans matériel', 'Poids du corps', []] }, lieu = Object.keys(LIEUX).find((k) => LIEUX[k][2].length === R.dispo.length && LIEUX[k][2].every((m) => R.dispo.includes(m)));
    return cadre('Ton lieu d’entraînement', null, choix(Object.entries(LIEUX).map(([k, [t, n]]) => [k, t, n]), (k) => lieu === k, (k) => { R.dispo = [...LIEUX[k][2]]; }),
      h('h2', 'Ton niveau'), segments(NIVEAUX.slice(1).map((t, k) => [k + 1, t]), R.niveau, (v) => { R.niveau = v; demarrage(ctx, 2); }, 'Niveau'),
      h('details', { open: !lieu }, h('summary', 'Régler matériel par matériel'), h('div.puces.plis', Object.entries(MATERIEL).filter(([k]) => k !== 'aucun').map(([k, t]) => h('button', { 'aria-pressed': String(R.dispo.includes(k)), onclick: () => { R.dispo = R.dispo.includes(k) ? R.dispo.filter((x) => x !== k) : [...R.dispo, k]; demarrage(ctx, 2); } }, t)))), suite());
  }
  const e = actuel(), vals = { stature: e.stature || champ('stature').depart, poids: e.poids || champ('poids').depart }, touche = {};
  const reg = (k) => { const x = champ(k); return h('label', `${x.nom} (${x.unite})`, pas(vals[k], { min: x.min, max: x.max, saut: k === 'poids' ? 0.5 : 1, nom: x.nom, change: (v) => { vals[k] = v; touche[k] = true; } })); };
  const fin = (avec) => { if (avec) noter(cleJour(), vals); Object.assign(D.profil, { niveau: R.niveau, dispo: R.dispo, accueilli: true }); sauver('profil'); D.programme = M.construire({ but: R.but, jours: R.jours, niveau: R.niveau, dispo: R.dispo, objectifs: D.objectifs, etat: actuel() }, PAR_ID); sauver('programme'); ctx.aller('jour'); };
  cadre('Ton corps', 'Le corps en 3D prend ta taille. Tu pourras ajouter tes tours de bras, de taille et le reste plus tard.', segments([['homme', 'Base homme'], ['femme', 'Base femme']], D.profil.sexe, (v) => { D.profil.sexe = v; sauver('profil'); demarrage(ctx, 3); }, 'Corps de base'), h('div.deux', reg('stature'), reg('poids')), h('button.btn.fort', { onclick: () => fin(true) }, 'Créer mon programme'), h('button.btn', { onclick: () => fin(false) }, 'Passer cette étape'));
}
function apercuDecoupe() { return M.construire({ but: R.but, jours: R.jours, niveau: R.niveau, dispo: R.dispo }, PAR_ID).seances.map((s) => s.nom); }

/* ---- Aujourd'hui ---- */
let minutes = 0, brut = false, autre = null;
export function vueJour(c) {
  ctx = c;
  ctx.app('jour');
  const f = fatigueNow(), forme = D.formes[cleJour()], P = D.programme, reste = P ? M.aFaire(P, D.journal) : [], cal = P ? M.calendrier(P, D.journal) : [], ici = cal[0], faite = D.journal.filter((j) => cleJour(new Date(j.d)) === cleJour()), repos = P && (!ici || dans(ici.d) > 0), heure = new Date().getHours();
  ctx.corpsActuel();
  ctx.scene.repos({ az: 22 });
  ctx.outils(h('button', { onclick: ctx.retourner }, 'Face / dos'));
  const qui = actif()?.nom, salut = (heure < 5 || heure >= 18 ? 'Bonsoir' : 'Bonjour') + (qui && qui !== 'Mon profil' ? ` ${qui}` : ''), tete = h('div', h('p.note', Maj(dateTexte(cleJour(), true))), h('h1', faite.length ? 'Séance faite' : repos ? 'Repos aujourd’hui' : P ? 'Ta séance du jour' : salut));
  if (D.encours) { const S = D.encours, n = (S.etapes || []).filter((x) => x.genre === 'series'), ok = n.filter((x) => x.sets.every((y) => y.ok)).length; ctx.peindreSeance(n); return ctx.afficher(h('div', h('p.note', Maj(dateTexte(cleJour(), true))), h('h1', 'Séance en pause')), h('section.hero', h('div', h('small', `Commencée le ${dateTexte(S.debut)}`), h('h2', S.nom), n.length ? h('p.petit', `${ok} exercice${ok > 1 ? 's' : ''} sur ${n.length}`) : null), h('button.btn.noir', { onclick: () => reprendre(ctx) }, 'Reprendre')), h('p.note', 'Tes séries déjà faites sont gardées.'), supprimer(() => { oublierEnCours(); ctx.aller('jour'); }, 'Abandonner cette séance')); }
  if (!P) { ctx.peindreFatigue(f); return ctx.afficher(tete, h('p', D.journal.length ? 'Crée un programme : Gabarit choisira ta séance, tes charges et tes jours de repos.' : 'Réponds à 4 questions. Gabarit construit ton programme, choisit ta séance chaque jour et ajuste tes charges.'), h('button.btn.fort', { onclick: () => demarrage(ctx) }, 'Créer mon programme'), h('button.btn', { onclick: () => ctx.aller('plan', 'seances') }, 'Faire une séance libre'), sorties(), ctx.installer(true)); }
  if (!reste.length) { ctx.peindreFatigue(f); return ctx.afficher(tete, h('h2', 'Tes 8 semaines sont terminées'), h('p', 'Reprends tes mesures, regarde le chemin parcouru, puis lance un nouveau programme.'), h('button.btn.fort', { onclick: () => demarrage(ctx) }, 'Nouveau programme'), h('button.btn', { onclick: () => ctx.aller('suivi', 'comparer') }, 'Comparer mon corps')); }
  if (faite.length || repos) {
    ctx.peindreFatigue(f);
    const las = Object.entries(f).filter(([, v]) => M.etatMuscle(v) !== 'pret').sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m]) => MUSCLES[m].nom.toLowerCase());
    return ctx.afficher(tete, bande(cal), forme || faite.length ? null : pointage(),
      las.length ? h('p', `Muscles qui récupèrent : ${las.join(', ')}.`) : faite.length ? null : h('p', 'Tes muscles sont prêts pour la suite.'),
      ici ? h('button.carteLarge', { onclick: () => { autre = [ici.s, ici.k]; seanceDuJour(f, forme, true); } }, h('small', `Prochaine séance, ${quand(ici.d)}`), h('b', P.seances[ici.k].nom), h('small', `Semaine ${ici.s} sur 8`)) : null, sorties(), h('button.lien', { onclick: () => ctx.ficheExercice('chat-vache', 'jour') }, 'Un peu de mobilité'), ctx.installer(true));
  }
  autre = null;
  seanceDuJour(f, forme, false, tete, cal);
}
function sorties() { const l = duJour(), t = totaux(l); return h('section.section', h('h2', 'Aussi aujourd’hui'), h('ul.liste', h('li.item.repasJour', h('button.rang', { onclick: () => ctx.aller('repas') }, h('span', h('b', 'Mes repas'), h('small', l.length ? `${Math.round(t.k).toLocaleString('fr-FR')} kcal, ${nombre(t.p, 0)} g de protéines` : 'Calories et protéines du jour'))), h('button.btn.fort', { onclick: () => ctx.aller('repas', 'scan') }, 'Scanner')), h('li', h('button.rang', { onclick: () => saisirSortie(ctx, () => ctx.aller('jour')) }, h('span', h('b', 'Course et cardio'), h('small', 'Noter une sortie ou la suivre au GPS')))))); }
// La semaine en un coup d'œil : fait, prévu, repos.
function bande(cal) {
  const d = new Date(), lundi = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7), 12);
  return h('div.bande', { role: 'list' }, JOURS.map((t, i) => { const x = new Date(lundi); x.setDate(x.getDate() + i); const k = cleJour(x), fait = D.journal.some((j) => cleJour(new Date(j.d)) === k) || D.sorties.some((j) => cleJour(new Date(j.d)) === k), prevu = cal.some((c) => c.d === k); return h(`span${fait ? '.fait' : prevu ? '.prevu' : ''}${k === cleJour() ? '.ici' : ''}`, { role: 'listitem', 'aria-label': `${LONGS[i]} : ${fait ? 'fait' : prevu ? 'prévu' : 'repos'}` }, h('small', t), h('b', x.getDate())); }));
}
// Sommeil et énergie en deux touches.
function pointage() {
  const k = cleJour(), f = D.formes[k] || {}, met = (c, v) => { D.formes[k] = { ...(D.formes[k] || {}), [c]: v }; sauver('formes'); if (D.formes[k].sommeil && D.formes[k].energie) vueJour(ctx); else { const n = pointage(); boite.replaceWith(n); } };
  const boite = h('div.pointage', h('b', 'Comment tu te sens ? La séance s’adapte.'), h('span.note.petit', 'Sommeil cette nuit'), segments([[4.5, '< 5 h'], [5.5, '5 à 6'], [6.5, '6 à 7'], [7.5, '7 à 8'], [8.5, '8 h +']], f.sommeil, (v) => met('sommeil', v), 'Sommeil'), h('span.note.petit', 'Énergie'), segments([[1, 'Vidé'], [2, 'Bas'], [3, 'Correct'], [4, 'Bien'], [5, 'Au top']], f.energie, (v) => met('energie', v), 'Énergie'));
  return boite;
}
function seanceDuJour(f, forme, avance, tete, cal) {
  const P = D.programme, [s, k] = autre || M.aFaire(P, D.journal)[0], base = M.seancePrevue(P, s, k, PAR_ID), a = M.adapter(base, { journal: D.journal, forme, fat: f, minutes, doux: !brut }, PAR_ID, MUSCLES), ec = autre ? null : M.echange(P, D.journal, f, PAR_ID), rafraichir = () => seanceDuJour(f, forme, avance, tete, cal), total = Math.round(dureeDe(base) / 60);
  ctx.peindreSeance(a.items, f);
  const conseil = (i) => { const c = i.conseil, e = PAR_ID[i.ex]; return c.temps ? `${c.temps} s` : c.kg ? `${nombre(c.kg)} kg × ${c.reps}` : c.neuf && M.charge(e) ? 'À régler' : `${c.reps} rép.`; };
  ctx.afficher(avance ? h('div.entre', [h('h1', 'Prochaine séance'), h('button.lien', { onclick: () => ctx.aller('jour') }, 'Retour')]) : tete, cal ? bande(cal) : null,
    h('section.hero', h('div', h('small', `Semaine ${s} sur 8. ${M.PHASES[s - 1]}`), h('h2', a.nom), h('p.petit', `${a.items.length} exercices, environ ${dureeTexte(dureeDe(a))}`)), h('button.btn.noir', { onclick: () => lancerSeance(ctx, a) }, 'Commencer')),
    (forme?.sommeil && forme?.energie) || avance ? null : pointage(),
    a.items.some((i) => i.conseil.neuf && M.charge(PAR_ID[i.ex])) ? h('p.note', '« À régler » : c’est ta première fois. Prends une charge avec laquelle il te resterait 2 répétitions.') : null,
    a.messages.length ? h('div.alerte.section', a.messages.map((m) => h('p', m)), M.formeBasse(forme) && !a.allege ? h('button.lien', { onclick: () => { brut = !brut; rafraichir(); } }, brut ? 'Alléger la séance' : 'Garder la séance normale') : null) : brut && M.formeBasse(forme) ? h('button.lien', { onclick: () => { brut = false; rafraichir(); } }, 'Alléger la séance') : null,
    ec ? h('div.entre.alerte', h('span', `${P.seances[ec[1]].nom} laisserait ces muscles au repos.`), h('button.lien', { onclick: () => { autre = ec; rafraichir(); } }, 'Échanger')) : null,
    h('ul.liste', a.items.map((i) => { const e = PAR_ID[i.ex]; return h('li', h('button.rang', { onclick: () => ctx.ficheExercice(i.ex, 'jour') }, e.vignette || !e.perso ? h('img.mini', { src: e.vignette || `vignettes/${e.id}.webp`, alt: '', width: 56, height: 56, loading: 'lazy' }) : null, h('span.large', h('b', e.nom), h('small', i.conseil.neuf ? e.p.map((m) => MUSCLES[m].nom).join(', ') : i.conseil.raison)), h('span.bout', h(`b${i.conseil.sens > 0 ? '.monte' : ''}`, `${i.conseil.sens > 0 ? '↑ ' : i.conseil.sens < 0 ? '↓ ' : ''}${conseil(i)}`), h('small', `${i.series} séries`)))); })),
    h('h3', 'Tu as combien de temps ?'), segments([[0, `Tout (${total} min)`], [45, '45'], [30, '30'], [20, '20 min']], minutes, (v) => { minutes = v; rafraichir(); }, 'Temps disponible'),
    h('div.ligne', h('button.btn', { onclick: () => { P.sautes.push([s, k]); sauver('programme'); autre = null; ctx.aller('jour'); } }, 'Passer cette séance'), h('button.btn', { onclick: () => ctx.aller('plan', 'seances') }, 'Séance libre')), sorties(), avance ? null : ctx.installer(true));
}

/* ---- Programme ---- */
let ouverte = 0;
export function vuePlan(c) {
  ctx = c;
  const P = D.programme, tete = segments([['plan', 'Mon programme'], ['seances', 'Séances libres']], 'plan', (v) => ctx.aller('plan', v), 'Programme');
  ctx.corpsActuel(); ctx.scene.repos({ az: 22 });
  if (!P) { ctx.scene.corps.colorer({}); return ctx.afficher(tete, h('h1', 'Programme'), h('p', 'Huit semaines construites à partir de ton but, de tes jours et de ton matériel. Les charges montent quand tu progresses, et baissent deux fois pour récupérer.'), h('button.btn.fort', { onclick: () => demarrage(ctx) }, 'Créer mon programme')); }
  const cal = M.calendrier(P, D.journal), fait = M.avanceeProg(P, D.journal), S = cal[0]?.s || 8, n = P.seances.length * 8, nf = [...fait].length, compte = {};
  P.seances.forEach((s) => s.ex.forEach((id) => PAR_ID[id]?.p.forEach((m) => { compte[m] = (compte[m] || 0) + 3; })));
  ctx.peindreSeance(P.seances.flatMap((s) => s.ex.map((ex) => ({ ex }))));
  const plus = (id, k, i) => { const e = PAR_ID[id], l = M.remplacants(e, EXERCICES, { dispo: D.profil.dispo, niveau: P.niveau, exclus: P.seances[k].ex, journal: D.journal }); ctx.feuille(h('div.entre', [h('h2', e.nom), h('button.lien', { onclick: ctx.fermer }, 'Fermer')]), h('p.note', 'Remplacer dans tout le programme par :'), h('div.cartes', l.map((x) => ctx.carte(x, () => { P.seances[k].ex[i] = x.id; sauver('programme'); vuePlan(ctx); ctx.fermer(); }))), h('div.ligne', h('button.btn', { onclick: () => { ctx.fermer(); ctx.ficheExercice(id, 'plan'); } }, 'Voir la fiche'), P.seances[k].ex.length > 2 ? h('button.btn', { onclick: () => { P.seances[k].ex.splice(i, 1); sauver('programme'); ctx.fermer(); vuePlan(ctx); } }, 'Retirer') : null)); };
  ctx.afficher(tete, h('div', h('h1', M.BUTS[P.but].nom), h('p.note', `${P.seances.length} séances par semaine, ${P.jours.map((j) => LONGS[j]).join(', ')}.${P.vises.length ? ` Accent sur : ${P.vises.map((m) => MUSCLES[m].nom.toLowerCase()).join(', ')}.` : ''}`)),
    h('div.jauge', { role: 'progressbar', 'aria-valuenow': nf, 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-label': 'Avancement' }, h('i', { style: `width:${(100 * nf) / n}%` })), h('p.note.petit', `${nf} séance${nf > 1 ? 's' : ''} sur ${n}. Fin prévue : ${cal.length ? dateTexte(cal.at(-1).d) : 'terminé'}.`),
    h('ol.semaines', M.PHASES.map((t, i) => { const s = i + 1, rest = cal.filter((x) => x.s === s); return h(`li${s === S ? '.ici' : s < S ? '.passe' : ''}`, h('b', s), h('span', t), h('small', rest.length ? `dès le ${dateTexte(rest[0].d)}` : 'faite')); })),
    h('h2', 'Tes séances'), P.seances.map((s, k) => { const q = M.seancePrevue(P, S, k, PAR_ID), proch = cal.find((x) => x.k === k); return h('details', { open: k === ouverte, ontoggle: (e) => { if (e.target.open) ouverte = k; } }, h('summary', h('span', h('b', s.nom), h('small', `${proch ? `${Maj(quand(proch.d))}. ` : ''}Environ ${dureeTexte(dureeDe(q))}`))), h('ul.liste', q.items.map((i, n2) => h('li', h('button.rang', { onclick: () => plus(i.ex, k, n2) }, h('span', h('b', PAR_ID[i.ex].nom), h('small', PAR_ID[i.ex].p.map((m) => MUSCLES[m].nom).join(', '))), h('span.bout', `${i.series} × ${i.min} à ${i.max}${PAR_ID[i.ex].unite === 'temps' ? ' s' : ''}`))))), h('button.lien', { onclick: () => ctx.choisirExercice((id) => { if (!P.seances[k].ex.includes(id)) P.seances[k].ex.push(id); sauver('programme'); vuePlan(ctx); }) }, 'Ajouter un exercice')); }),
    h('h2', 'Rappels'), h('p.note', 'Ajoute les séances restantes à l’agenda de ton téléphone : il te préviendra 30 minutes avant, même sans ouvrir Gabarit. Si le programme se décale, refais l’ajout.'),
    h('div.deux', h('label', 'Heure', h('input', { type: 'time', value: D.profil.heure, onchange: (e) => { if (e.target.value) { D.profil.heure = e.target.value; sauver('profil'); } } })), h('button.btn.fort.bas', { onclick: () => rappels(cal) }, 'Ajouter à l’agenda')),
    h('button.btn', { onclick: () => ctx.aller('courriel', { type: 'programme' }) }, 'Envoyer la semaine par e-mail'), h('div.ligne', h('button.btn', { onclick: () => demarrage(ctx) }, 'Refaire le programme'), supprimer(() => { D.programme = null; sauver('programme'); vuePlan(ctx); })));
}
async function rappels(cal) {
  const t = M.agenda(D.programme, cal, D.profil.heure, PAR_ID), f = new File([t], 'gabarit-seances.ics', { type: 'text/calendar' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } }
  telecharger('gabarit-seances.ics', t, 'text/calendar');
  ctx.feuille(h('h2', 'Fichier d’agenda créé'), h('p', 'Ouvre « gabarit-seances.ics » : ton agenda propose d’ajouter les séances avec leurs rappels.'), h('button.btn.fort', { onclick: ctx.fermer }, 'Compris'));
}

// Le moteur : objectif -> programme -> séance du jour -> séries faites -> séance suivante ajustée.
// Tous les seuils ci-dessous sont des choix du site, affichés tels quels dans l'interface.
import { max1, derniere, faisable, cleJour, debutSemaine, duree, JOUR } from './calculs.js';

export const REGLES = { demiVie: 24, fatigue: 4, recup: 2, sommeil: 6, energie: 2, pause: 21, semaines: 8, allegees: [4, 8] };
const H = 3600000;

/* ---- Fatigue : chaque série laisse une trace qui diminue de moitié toutes les 24 h ---- */
export const CARDIO = {
  course: { nom: 'Course', p: ['mollets', 'quadriceps'], s: ['ischios', 'fessiers'], allure: 'min/km' }, marche: { nom: 'Marche', p: [], s: ['mollets', 'fessiers'], allure: 'min/km' },
  velo: { nom: 'Vélo', p: ['quadriceps'], s: ['fessiers', 'mollets'], allure: 'km/h' }, rameur: { nom: 'Rameur', p: ['dorsaux', 'quadriceps'], s: ['hautdos', 'biceps', 'fessiers'], allure: 'min/500 m' }, natation: { nom: 'Natation', p: ['dorsaux'], s: ['epaulesAv', 'triceps', 'abdos'], allure: 'min/100 m' },
};
export function fatigue(journal, sorties, PAR_ID, now = Date.now()) {
  const out = {}, ajoute = (l, n, d) => { const k = n * 0.5 ** ((now - d) / H / REGLES.demiVie); if (k > 0.02) l.forEach((m) => { out[m] = (out[m] || 0) + k; }); };
  for (const j of journal) if (j.d <= now && now - j.d < 8 * JOUR) for (const i of j.items) { const e = PAR_ID[i.ex]; if (e && !e.genre) { ajoute(e.p, i.sets.length, j.d); ajoute(e.s, i.sets.length * 0.5, j.d); } }
  // Une sortie compte comme une série par tranche de 10 minutes.
  for (const s of sorties || []) if (s.d <= now && now - s.d < 8 * JOUR) { const c = CARDIO[s.type], n = s.temps / 600; if (c) { ajoute(c.p, n, s.d); ajoute(c.s, n * 0.5, s.d); } }
  return out;
}
export const etatMuscle = (v = 0) => (v >= REGLES.fatigue ? 'fatigue' : v >= REGLES.recup ? 'recup' : 'pret');

/* ---- Charge conseillée ---- */
export const charge = (e) => (e.mat.includes('barre') ? (e.zone === 'haut' ? 2.5 : 5) : e.mat.includes('halteres') ? 2 : e.mat.includes('machine') || e.mat.includes('poulie') ? 2.5 : e.mat.includes('kettlebell') ? 4 : 0);
export const palier = (e) => (e.mat.includes('barre') || e.mat.includes('machine') || e.mat.includes('poulie') ? 2.5 : e.mat.includes('kettlebell') && !e.mat.includes('halteres') ? 4 : 2);
const arrondi = (kg, e) => { const p = palier(e); return Math.max(0, Math.round(kg / p) * p); };
// cible : { series, min, max }. Renvoie { kg, reps, sens, raison } ou { temps, … }.
export function conseiller(e, cible, journal, { freiner = '', allege = false, now = Date.now() } = {}) {
  const d = derniere(journal, e.id), { min, max } = cible;
  if (e.unite === 'temps') {
    const t = d ? Math.max(...d.sets.map((s) => s.temps || 0)) : 0;
    if (!t) return { temps: min, sens: 0, raison: 'Première fois.' };
    if (allege) return { temps: Math.max(10, Math.round((t * 0.7) / 5) * 5), sens: -1, raison: 'Semaine allégée.' };
    return t >= max || freiner ? { temps: Math.min(t, max), sens: 0, raison: freiner || 'Tu tiens déjà la durée visée.' } : { temps: Math.min(max, t + 5), sens: 1, raison: `Dernière fois ${t} s : 5 s de plus.` };
  }
  if (!d) return { kg: 0, reps: min, sens: 0, neuf: true, raison: charge(e) ? 'Première fois : prends une charge avec laquelle il te resterait 2 répétitions.' : 'Première fois : arrête-toi quand il t’en reste 2.' };
  const kg = Math.max(...d.sets.map((s) => s.kg || 0)), faits = d.sets.filter((s) => (s.kg || 0) === kg).map((s) => s.reps || 0), jours = (now - d.d) / JOUR, it = [...journal].reverse().find((j) => j.items.some((i) => i.ex === e.id))?.items.find((i) => i.ex === e.id), effort = it?.effort, avant = it?.cible;
  const tous = faits.length >= Math.min(2, cible.series) && faits.every((r) => r >= max), rate = faits.filter((r) => r < min).length > faits.length / 2, bas = Math.min(...faits);
  if (!kg) {
    const mieux = Math.max(...faits);
    if (allege) return { kg: 0, reps: Math.max(3, Math.round(mieux * 0.7)), sens: -1, raison: 'Semaine allégée.' };
    if (freiner) return { kg: 0, reps: Math.max(1, bas), sens: 0, raison: freiner };
    return tous && charge(e) ? { kg: 0, reps: max, sens: 1, raison: `${max} répétitions partout : ajoute un peu de poids.` } : { kg: 0, reps: Math.min(Math.max(max, mieux), bas + 1), sens: 1, raison: `Dernière fois ${faits.join(', ')} : vise une répétition de plus.` };
  }
  const p = palier(e), moins = (k) => { const r = Math.min(arrondi(kg * k, e), kg - p); return r > 0 ? r : kg; };
  if (allege) return { kg: moins(0.9), reps: min, sens: -1, raison: 'Semaine allégée : 10 % de moins.' };
  if (jours > REGLES.pause) return { kg: moins(0.9), reps: min, sens: -1, raison: `Pas fait depuis ${Math.round(jours)} jours : reprise à 10 % de moins.` };
  if (avant && (avant[0] !== min || avant[1] !== max)) { const m = Math.max(...d.sets.map((s) => max1(s.kg || 0, s.reps || 0))), k = arrondi(m / (1 + (max + 1) / 30), e); return { kg: k || kg, reps: min, sens: Math.sign(k - kg), raison: `Nouvelle fourchette ${min} à ${max} : calculé depuis ton maximum estimé (${Math.round(m)} kg).` }; }
  if (rate) return { kg: moins(0.95), reps: min, sens: -1, raison: `Dernière fois sous ${min} répétitions : un peu moins lourd.` };
  if ((tous && effort !== 'dur') || (effort === 'facile' && bas >= min)) return freiner ? { kg, reps: max, sens: 0, raison: freiner } : { kg: kg + charge(e), reps: min, sens: 1, raison: tous ? `Dernière fois ${faits.join(', ')} : tu montes de ${String(charge(e)).replace('.', ',')} kg.` : `Dernière fois jugée facile : tu montes de ${String(charge(e)).replace('.', ',')} kg.` };
  return { kg, reps: freiner ? Math.max(min, bas) : Math.min(max, Math.max(min, bas + 1)), sens: 0, raison: freiner || `Même charge, vise ${Math.min(max, Math.max(min, bas + 1))} répétitions.` };
}

/* ---- Disques ---- */
export const DISQUES = [25, 20, 15, 10, 5, 2.5, 1.25];
export function disques(kg, barre = 20, dispo = DISQUES) {
  let r = (kg - barre) / 2;
  const cote = [];
  if (r < 0) return { cote, reste: kg - barre, total: barre };
  for (const d of [...dispo].sort((a, b) => b - a)) while (r >= d - 1e-9) { cote.push(d); r -= d; }
  return { cote, reste: Math.round(r * 200) / 100, total: Math.round((kg - r * 2) * 100) / 100 };
}

/* ---- Remplacer un exercice ---- */
export function remplacants(e, EXERCICES, { dispo, niveau = 3, exclus = [], fat = {}, journal = [] }) {
  return EXERCICES.filter((x) => x.id !== e.id && !x.genre && !(x.cardio && !e.cardio) && !exclus.includes(x.id) && x.niv <= Math.max(niveau, e.niv) && faisable(x, dispo) && x.p.some((m) => e.p.includes(m)))
    .map((x) => ({ x, note: x.p.filter((m) => e.p.includes(m)).length * 3 + x.s.filter((m) => e.s.includes(m)).length + (!!x.iso === !!e.iso ? 2 : 0) + (x.unite === e.unite ? 1 : 0) + ((e.var || []).includes(x.id) ? 2 : 0) + (x.mat.some((m) => !['aucun', 'banc'].includes(m) && e.mat.includes(m)) ? 0 : 1.5) + (e.mat.includes('aucun') === x.mat.includes('aucun') ? 1 : 0) + (derniere(journal, x.id) ? 0.5 : 0) - x.p.filter((m) => !e.p.includes(m) && etatMuscle(fat[m]) === 'fatigue').length }))
    .sort((a, b) => b.note - a.note).slice(0, 4).map((r) => r.x);
}

/* ---- Programme sur 8 semaines ---- */
const PLACES = {
  pecs1: ['couche-barre', 'couche-halteres', 'pompes'], pecs2: ['incline-halteres', 'dips', 'pompes-serrees'], pecs3: ['ecarte-poulie', 'ecarte'],
  dosV: ['tractions', 'tirage-vertical', 'tractions-supination', 'rowing-inverse'], dosH: ['rowing-barre', 'rowing-haltere', 'tirage-horizontal', 'rowing-inverse'], dosH2: ['tirage-horizontal', 'rowing-haltere', 'pullover', 'bird-dog'],
  epauleP: ['militaire', 'developpe-epaules', 'pike'], epauleL: ['laterales'], epauleA: ['face-pull', 'oiseau'],
  biceps1: ['curl-barre', 'curl-marteau'], biceps2: ['curl-incline', 'curl-marteau'], triceps1: ['triceps-poulie', 'triceps-nuque', 'pompes-serrees'], triceps2: ['barre-front', 'triceps-nuque'],
  quadri: ['squat-barre', 'presse', 'goblet', 'squat'], quadri2: ['bulgare', 'fente', 'montee'], quadri3: ['extension-jambes', 'montee'], charniere: ['souleve-roumain', 'hip-thrust', 'pont'], lourd: ['souleve', 'souleve-roumain', 'swing', 'pont'], fesses: ['hip-thrust', 'pont'], ischio: ['curl-jambes'], mollet: ['mollets', 'mollets-assis'], tronc: ['gainage', 'dead-bug'], tronc2: ['releve-jambes', 'genoux-suspendu', 'crunch'],
};
const P = 'pecs1 epauleP pecs2 epauleL triceps1 tronc', T = 'dosV dosH epauleA dosH2 biceps1 tronc2', J = 'quadri charniere quadri2 ischio mollet tronc';
const DECOUPES = {
  2: [['Corps entier A', 'quadri pecs1 dosH epauleL triceps1 tronc'], ['Corps entier B', 'charniere epauleP dosV quadri2 biceps1 tronc2']],
  debutant3: [['Corps entier A', 'quadri pecs1 dosH epauleL tronc'], ['Corps entier B', 'charniere epauleP dosV biceps1 triceps1'], ['Corps entier C', 'quadri2 pecs2 dosH2 fesses epauleA tronc2']],
  3: [['Poussée', P], ['Tirage', T], ['Jambes', J]],
  4: [['Haut A', 'pecs1 dosH epauleP dosV triceps1 biceps1'], ['Bas A', 'quadri charniere quadri3 mollet tronc'], ['Haut B', 'pecs2 dosV epauleL dosH2 epauleA biceps2 triceps2'], ['Bas B', 'lourd quadri2 fesses ischio mollet tronc2']],
  5: [['Pectoraux et triceps', 'pecs1 pecs2 pecs3 triceps1 triceps2 tronc'], ['Dos et biceps', 'dosV dosH dosH2 epauleA biceps1 biceps2'], ['Jambes et épaules', 'quadri charniere epauleP epauleL mollet'], ['Haut du corps', 'pecs1 dosH epauleP dosV triceps1 biceps1'], ['Bas du corps', 'lourd quadri2 fesses quadri3 ischio mollet']],
  6: [['Poussée A', P], ['Tirage A', T], ['Jambes A', J], ['Poussée B', 'epauleP pecs2 pecs3 epauleL triceps2 tronc'], ['Tirage B', 'dosH dosV dosH2 epauleA biceps2 tronc2'], ['Jambes B', 'lourd quadri2 quadri3 fesses mollet']],
};
export const BUTS = { muscle: { nom: 'Prendre du muscle', note: 'Séries de 6 à 15 répétitions.' }, force: { nom: 'Gagner en force', note: 'Séries courtes et lourdes sur les grands exercices.' }, forme: { nom: 'Être en forme', note: 'Séries de 10 à 15 répétitions, repos plus courts.' } };
export const JOURS_DEFAUT = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
// Muscles à renforcer d'après les objectifs de mesures et de charge.
const VISE = { bras: ['biceps', 'triceps'], brasG: ['biceps', 'triceps'], poitrine: ['pectoraux', 'dorsaux'], cuisse: ['quadriceps', 'ischios'], cuisseG: ['quadriceps', 'ischios'], mollet: ['mollets'], molletG: ['mollets'], hanches: ['fessiers'], cou: ['trapezes'] };
export function musclesVises(objectifs, etat, PAR_ID) { const l = new Set(); for (const [k, o] of Object.entries(objectifs)) { if (k.startsWith('ex:')) PAR_ID[k.slice(3)]?.p.forEach((m) => l.add(m)); else if (VISE[k] && o.v > (etat[k] || o.depart || 0)) VISE[k].forEach((m) => l.add(m)); } return [...l]; }
export function construire({ but, jours, niveau, dispo, objectifs = {}, etat = {} }, PAR_ID, now = new Date()) {
  const n = jours.length, plan = n === 3 && niveau === 1 ? DECOUPES.debutant3 : DECOUPES[n], voulus = Object.keys(objectifs).filter((k) => k.startsWith('ex:')).map((k) => k.slice(3)).filter((id) => PAR_ID[id] && faisable(PAR_ID[id], dispo));
  const semaine = [], seances = plan.map(([nom, places]) => {
    const pris = [];
    for (const place of places.split(' ')) {
      const l = PLACES[place].filter((id) => PAR_ID[id].niv <= niveau && faisable(PAR_ID[id], dispo) && !pris.includes(id));
      // Un exercice visé par un objectif passe devant ; sinon on évite de répéter celui d'une autre séance.
      const id = l.find((x) => voulus.includes(x)) ?? l.find((x) => !semaine.includes(x)) ?? l[0];
      if (id) { pris.push(id); semaine.push(id); }
    }
    // Peu de matériel : on complète avec ce qui est faisable, d'abord dans la même zone, d'abord ce qui n'est pas déjà pris.
    const zone = /Haut|Poussée|Tirage|Pectoraux|Dos/.test(nom) ? 'haut' : /Bas|Jambes/.test(nom) ? 'bas' : '';
    const reste = Object.values(PAR_ID).filter((e) => !e.genre && !e.cardio && !e.perso && e.niv <= niveau && faisable(e, dispo) && !pris.includes(e.id)).sort((a, b) => (semaine.includes(a.id) - semaine.includes(b.id)) * 2 + ((b.zone === zone) - (a.zone === zone)) * 3 + ((b.zone === 'tronc') - (a.zone === 'tronc')));
    while (pris.length < 4 && reste.length) { const e = reste.shift(); pris.push(e.id); semaine.push(e.id); }
    return { nom, ex: pris };
  });
  for (const id of voulus) if (!seances.some((s) => s.ex.includes(id))) { const e = PAR_ID[id], s = [...seances].sort((a, b) => b.ex.filter((x) => PAR_ID[x].p.some((m) => e.p.includes(m))).length - a.ex.filter((x) => PAR_ID[x].p.some((m) => e.p.includes(m))).length)[0]; s.ex.unshift(id); }
  return { id: 'p' + now.getTime().toString(36), debut: cleJour(now), but, niveau, jours: [...jours].sort((a, b) => a - b), vises: musclesVises(objectifs, etat, PAR_ID), seances, sautes: [] };
}
export const PHASES = ['Prise en main', 'Construction', 'Construction, une série de plus', 'Semaine allégée', 'Plus lourd', 'Plus lourd', 'Plus lourd, une série de plus', 'Semaine allégée et bilan'];
export function seancePrevue(prog, s, k, PAR_ID) {
  const allege = REGLES.allegees.includes(s), bloc = s > 4 ? 1 : 0, plus = s === 3 || s === 7 ? 1 : 0;
  const F = { muscle: { poly: [[8, 12], [6, 10]], iso: [[10, 15], [10, 15]], repos: [105, 60], series: [3, 3] }, force: { poly: [[4, 6], [3, 5]], iso: [[8, 12], [8, 12]], repos: [165, 75], series: [4, 2] }, forme: { poly: [[10, 15], [8, 12]], iso: [[12, 15], [12, 15]], repos: [60, 45], series: [3, 2] } }[prog.but];
  const items = prog.seances[k].ex.filter((id) => PAR_ID[id]).map((id, i) => {
    const e = PAR_ID[id], iso = !!e.iso, second = !iso && i > 1 && prog.but === 'force', [min, max] = e.unite === 'temps' ? [30, 60] : (iso ? F.iso : second ? [[6, 10], [6, 8]] : F.poly)[bloc];
    let series = F.series[iso ? 1 : 0] - (second ? 1 : 0) + (prog.niveau === 3 && !iso ? 1 : 0) + (iso ? 0 : plus) + (e.p.some((m) => prog.vises.includes(m)) ? 1 : 0);
    if (allege) series = Math.max(2, Math.round(series * 0.6));
    return { ex: id, series: Math.min(5, series), min, max, repos: F.repos[iso ? 1 : 0] };
  });
  return { nom: prog.seances[k].nom, type: 'series', prog: [prog.id, s, k], allege, items };
}
const marque = (a) => a.join('/');
export function avanceeProg(prog, journal) { return new Set([...journal.filter((j) => j.prog?.[0] === prog.id).map((j) => marque(j.prog)), ...prog.sautes.map((x) => marque([prog.id, ...x]))]); }
export function aFaire(prog, journal) { const f = avanceeProg(prog, journal), l = []; for (let s = 1; s <= REGLES.semaines; s++) prog.seances.forEach((_, k) => { if (!f.has(marque([prog.id, s, k]))) l.push([s, k]); }); return l; }
// Les séances restantes sont posées sur les prochains jours choisis : une séance manquée est décalée, pas perdue.
export function calendrier(prog, journal, now = new Date()) {
  const l = aFaire(prog, journal), out = [], fait = journal.some((j) => cleJour(new Date(j.d)) === cleJour(now) && j.prog?.[0] === prog.id), d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (cleJour(d) < prog.debut) { const [a, m, j] = prog.debut.split('-'); d.setFullYear(+a, +m - 1, +j); }
  if (fait) d.setDate(d.getDate() + 1);
  for (let g = 0; g < 400 && out.length < l.length; g++, d.setDate(d.getDate() + 1)) if (prog.jours.includes((d.getDay() + 6) % 7)) out.push({ d: cleJour(d), s: l[out.length][0], k: l[out.length][1] });
  return out;
}

/* ---- Adapter la séance au jour ---- */
export function formeBasse(f) { return !!f && ((f.sommeil > 0 && f.sommeil < REGLES.sommeil) || (f.energie > 0 && f.energie <= REGLES.energie)); }
const enListe = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
export function adapter(seance, { journal, forme, fat = {}, minutes = 0, doux = true, now = Date.now() }, PAR_ID, NOMS_M) {
  const messages = [], basse = doux && !seance.allege && formeBasse(forme), items = seance.items.map((i) => ({ ...i }));
  if (seance.allege) messages.push('Semaine allégée : moins de séries et 10 % de charge en moins, pour récupérer.');
  if (basse) { items.forEach((i) => { i.series = Math.max(2, i.series - 1); }); messages.push(`${forme.sommeil > 0 && forme.sommeil < REGLES.sommeil ? `Nuit de ${String(forme.sommeil).replace('.', ',')} h` : 'Énergie basse'} : une série de moins par exercice, et pas de hausse de charge aujourd’hui.`); }
  const las = [...new Set(items.flatMap((i) => PAR_ID[i.ex].p).filter((m) => etatMuscle(fat[m]) === 'fatigue'))];
  if (las.length && !seance.allege) messages.push(`${enListe(las.map((m) => NOMS_M[m].nom))} : encore en récupération, la charge n’augmente pas.`);
  if (minutes) {
    const t = () => duree({ type: 'series', items: items.map((i) => ({ ...i, reps: i.max })) }, PAR_ID) / 60, n = items.length, s0 = items.reduce((a, i) => a + i.series, 0);
    for (let g = 0; g < 40 && t() > minutes; g++) {
      const iso = items.filter((i) => PAR_ID[i.ex].iso || PAR_ID[i.ex].zone === 'tronc'), gros = [...items].reverse().find((i) => i.series > 2);
      if (iso.length && items.length > 2 && (iso.at(-1).series <= 2 || !gros)) items.splice(items.indexOf(iso.at(-1)), 1); else if (iso.some((i) => i.series > 2)) iso.filter((i) => i.series > 2).at(-1).series--; else if (gros && gros.series > 2) gros.series--; else if (items.length > 2) items.pop(); else break;
    }
    if (items.length < n || items.reduce((a, i) => a + i.series, 0) < s0) messages.push(`Raccourcie pour tenir en ${minutes} minutes : les grands exercices sont gardés en priorité.`);
  }
  for (const i of items) {
    const e = PAR_ID[i.ex], lasse = e.p.some((m) => las.includes(m)), min = i.min ?? i.reps, max = i.max ?? i.reps + (e.unite === 'temps' ? 15 : 2);
    i.min = min; i.max = max;
    i.conseil = conseiller(e, { series: i.series, min, max }, journal, { freiner: basse ? 'Journée allégée : même charge que la dernière fois.' : lasse ? 'Muscle encore en récupération : même charge que la dernière fois.' : '', allege: !!seance.allege, now });
  }
  return { ...seance, items, messages };
}
// Si la séance du jour vise des muscles fatigués, propose la séance de la même semaine qui les laisse tranquilles.
export function echange(prog, journal, fat, PAR_ID) {
  const l = aFaire(prog, journal);
  if (!l.length) return null;
  const poids = ([, k]) => { const p = prog.seances[k].ex.slice(0, 3).flatMap((id) => PAR_ID[id]?.p || []); return p.reduce((a, m) => a + (fat[m] || 0), 0) / (p.length || 1); }, ici = poids(l[0]), autres = l.filter((x) => x[0] === l[0][0]).slice(1);
  if (ici < REGLES.fatigue || !autres.length) return null;
  const m = autres.sort((a, b) => poids(a) - poids(b))[0];
  return poids(m) < ici * 0.6 ? m : null;
}

/* ---- Sommeil, énergie et performance ---- */
// Performance d'une séance : moyenne, sur ses exercices chargés, du maximum estimé du jour rapporté au meilleur des 60 jours d'avant.
export function performance(journal, j) {
  const r = [];
  for (const i of j.items) { const m = Math.max(0, ...i.sets.map((s) => max1(s.kg || 0, s.reps || 0))); if (!m) continue; let ref = 0; for (const a of journal) if (a.d < j.d && j.d - a.d < 60 * JOUR) for (const x of a.items) if (x.ex === i.ex) ref = Math.max(ref, ...x.sets.map((s) => max1(s.kg || 0, s.reps || 0))); if (ref) r.push(m / ref); }
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
}
export function comparerForme(journal, formes) {
  const pts = journal.map((j) => ({ f: formes[cleJour(new Date(j.d))], p: performance(journal, j) })).filter((x) => x.p && x.f), moy = (l) => (l.length ? l.reduce((a, x) => a + x.p, 0) / l.length : null), g = (k, t) => { const a = pts.filter((x) => x.f[k] > 0 && x.f[k] < t), b = pts.filter((x) => x.f[k] >= t); return { bas: moy(a), nb: a.length, haut: moy(b), nh: b.length }; };
  return { sommeil: g('sommeil', 7), energie: g('energie', 3), total: pts.length };
}

/* ---- Rappels : un fichier d'agenda, lu par le téléphone ---- */
export function agenda(prog, dates, heure, PAR_ID, avance = 30) {
  const [hh, mm] = heure.split(':'), p2 = (n) => String(n).padStart(2, '0'), esc = (t) => t.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'), u = new Date(), stamp = `${u.getUTCFullYear()}${p2(u.getUTCMonth() + 1)}${p2(u.getUTCDate())}T${p2(u.getUTCHours())}${p2(u.getUTCMinutes())}00Z`;
  // Une ligne d'agenda ne dépasse pas 75 octets : on replie.
  const plie = (l) => { const b = []; let c = '', n = 0; for (const ch of l) { const o = new TextEncoder().encode(ch).length; if (n + o > 73) { b.push(c); c = ' '; n = 1; } c += ch; n += o; } b.push(c); return b.join('\r\n'); };
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gabarit//FR', 'CALSCALE:GREGORIAN'];
  dates.forEach(({ d, s, k }, i) => { const j = d.replace(/-/g, ''), q = seancePrevue(prog, s, k, PAR_ID), dur = Math.max(20, Math.round(duree({ type: 'series', items: q.items.map((x) => ({ ...x, reps: x.max })) }, PAR_ID) / 300) * 5), fin = +hh * 60 + +mm + dur; l.push('BEGIN:VEVENT', `UID:${prog.id}-${s}-${k}@gabarit`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(u.getTime() / 60000) % 1e6}`, `DTSTART:${j}T${p2(hh)}${p2(mm)}00`, `DTEND:${j}T${p2(Math.min(23, Math.floor(fin / 60)))}${p2(fin >= 1440 ? 59 : fin % 60)}00`, `SUMMARY:${esc(`${q.nom} (semaine ${s})`)}`, `DESCRIPTION:${esc(q.items.map((x) => `${PAR_ID[x.ex].nom} : ${x.series} × ${x.min} à ${x.max}`).join('\n'))}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-PT${avance}M`, `DESCRIPTION:${esc(q.nom)}`, 'END:VALARM', 'END:VEVENT'); });
  return [...l, 'END:VCALENDAR'].map(plie).join('\r\n') + '\r\n';
}

/* ---- Allure ---- */
export function allure(type, km, s) { if (!(km > 0) || !(s > 0)) return ''; const mn = (x) => `${Math.floor(x / 60)}:${String(Math.round(x % 60) === 60 ? 59 : Math.round(x % 60)).padStart(2, '0')}`; return { 'min/km': `${mn(s / km)} /km`, 'km/h': `${((km / s) * 3600).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km/h`, 'min/500 m': `${mn(s / km / 2)} /500 m`, 'min/100 m': `${mn(s / km / 10)} /100 m` }[CARDIO[type].allure]; }

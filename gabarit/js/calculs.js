// Calculs du suivi. Les règles choisies sont écrites ici, et rappelées dans l'interface.
export const SECONDAIRE = 0.5; // une série compte 1 pour un muscle ciblé, 0,5 pour un muscle qui aide
export const JOUR = 86400000;
const deuxChiffres = (n) => String(n).padStart(2, '0');
export const cleJour = (d = new Date()) => `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;
export function debutSemaine(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

// Charge maximale estimée sur une répétition (formule d'Epley), pour comparer des séries différentes.
export const max1 = (kg, reps) => (kg > 0 && reps > 0 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : 0);

export function seriesParMuscle(journal, PAR_ID, debut, fin = Infinity) {
  const out = {};
  for (const s of journal) if (s.d >= debut && s.d < fin) for (const it of s.items) {
    const e = PAR_ID[it.ex], n = it.sets.length;
    if (!e || e.genre) continue;
    e.p.forEach((m) => { out[m] = (out[m] || 0) + n; });
    e.s.forEach((m) => { out[m] = (out[m] || 0) + n * SECONDAIRE; });
  }
  return out;
}
export function record(journal, ex, avant = Infinity) {
  let r = null;
  for (const s of journal) if (s.d < avant) for (const it of s.items) if (it.ex === ex) for (const x of it.sets) {
    const m = max1(x.kg, x.reps), v = m || x.reps || x.temps || 0;
    if (!r || (m > 0) > r.charge || ((m > 0) === r.charge && v > r.v)) r = { v, charge: m > 0, ...x, d: s.d };
  }
  return r;
}
export const derniere = (journal, ex) => { for (let i = journal.length - 1; i >= 0; i--) { const it = journal[i].items.find((x) => x.ex === ex); if (it) return { d: journal[i].d, sets: it.sets }; } return null; };
export const volume = (items) => items.reduce((t, it) => t + it.sets.reduce((a, x) => a + (x.kg || 0) * (x.reps || 0), 0), 0);

// Mesures : chaque relevé peut être partiel ; l'état à une date reprend la dernière valeur connue.
export function etatA(mesures, jour) { const out = {}; for (const m of mesures) if (m.d <= jour) for (const k in m) if (k !== 'd' && m[k] > 0) out[k] = m[k]; return out; }
export const serie = (mesures, cle) => mesures.filter((m) => m[cle] > 0).map((m) => ({ d: m.d, v: m[cle] }));
// Avancement d'un objectif entre la valeur de départ et la cible, de 0 à 1.
export function avancement(depart, actuel, cible) { if (depart === cible) return actuel === cible ? 1 : 0; return Math.max(0, Math.min(1, (actuel - depart) / (cible - depart))); }

/* Générateur */
const AU_CHOIX = new Set(['tirage-vertical', 'tirage-horizontal', 'rowing-inverse', 'shrug', 'souleve-roumain', 'goblet', 'squat-sumo', 'mollets', 'montee']);
export function faisable(e, dispo) {
  if (e.mat.includes('aucun')) return true;
  return AU_CHOIX.has(e.id) ? e.mat.some((m) => dispo.includes(m)) : e.mat.every((m) => dispo.includes(m));
}
// Circuit : 40 s d'effort, 20 s de repos, 60 s entre les tours. Séries : 3 séries de 10, 90 s de repos (choix).
export function generer({ minutes, zones, dispo, niveau, type, muscles = [] }, EXERCICES, alea = Math.random) {
  const pool = EXERCICES.filter((e) => !e.genre && e.niv <= niveau && faisable(e, dispo) && (muscles.length ? e.p.some((m) => muscles.includes(m)) : zones.includes(e.zone) || (e.zone === 'corps' && zones.length > 1)));
  const circuit = type === 'circuit', cible = circuit ? Math.max(4, Math.min(8, Math.round(minutes / 3.2))) : Math.max(3, Math.min(9, Math.round(minutes / 7)));
  const pris = [], couvert = {}, gestes = new Set();
  while (pris.length < cible) {
    let mieux = null;
    for (const e of pool) {
      if (pris.includes(e) || gestes.has(e.mvt)) continue;
      const neuf = e.p.reduce((s, m) => s + 1 / (1 + (couvert[m] || 0) * 2), 0) / e.p.length, avant = pris.at(-1);
      const note = neuf * 2 + (e.iso ? 0 : 0.7) + (circuit && e.cardio ? 0.5 : 0) + (circuit && !e.mat.includes('aucun') ? -0.2 : 0) - (avant && avant.zone === e.zone && zones.length > 1 ? 0.5 : 0) - (avant && avant.p.some((m) => e.p.includes(m)) ? 0.6 : 0) - (circuit && e.niv === 3 ? 0.6 : 0) + alea() * 0.8;
      if (!mieux || note > mieux.note) mieux = { e, note };
    }
    if (!mieux) break;
    pris.push(mieux.e);
    gestes.add(mieux.e.mvt);
    mieux.e.p.forEach((m) => { couvert[m] = (couvert[m] || 0) + 1; });
  }
  if (!pris.length) return null;
  if (circuit) { const tours = Math.max(1, Math.round((minutes * 60 + 60) / (pris.length * 60 + 60))); return { type, tours, effort: 40, repos: 20, pause: 60, items: pris.map((e) => ({ ex: e.id })) }; }
  pris.sort((a, b) => (a.iso || 0) - (b.iso || 0));
  return { type: 'series', items: pris.map((e) => ({ ex: e.id, series: 3, reps: e.unite === 'temps' ? 40 : e.iso ? 12 : 10, repos: e.iso ? 60 : 90 })) };
}
// Durée estimée en secondes : 4 s par répétition et 15 s de mise en place par série (choix).
export function duree(s, PAR_ID) {
  if (s.type === 'circuit') return s.tours * (s.items.length * (s.effort + s.repos)) + (s.tours - 1) * s.pause;
  return s.items.reduce((t, i) => { const e = PAR_ID[i.ex]; return t + i.series * ((e.unite === 'temps' ? i.reps : i.reps * 4) * (e.cote ? 2 : 1) + 15 + i.repos); }, 0);
}
export const dureeTexte = (s) => (s < 90 ? `${Math.round(s)} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${deuxChiffres(Math.round((s % 3600) / 60))}`);
export const horloge = (s) => `${Math.floor(s / 60)}:${deuxChiffres(Math.floor(s % 60))}`;

/* Échauffement et retour au calme : les mouvements qui couvrent le plus de muscles de la séance. */
export function accompagner(items, genre, EXERCICES, PAR_ID, nombre = 4) {
  const poids = {};
  for (const i of items) { const e = PAR_ID[i.ex]; if (!e) continue; e.p.forEach((m) => { poids[m] = (poids[m] || 0) + 2; }); e.s.forEach((m) => { poids[m] = (poids[m] || 0) + 1; }); }
  const reste = { ...poids }, pris = [], pool = EXERCICES.filter((e) => e.genre === genre);
  while (pris.length < nombre) {
    const note = (e) => e.p.reduce((s, m) => s + (reste[m] || 0), 0), e = pool.filter((x) => !pris.includes(x)).sort((a, b) => note(b) - note(a))[0];
    if (!e || !note(e)) break;
    pris.push(e);
    e.p.forEach((m) => { reste[m] = 0; });
  }
  // Au moins trois mouvements : on complète avec les plus généraux.
  for (const id of genre === 'chauffe' ? ['cercles-bras', 'chat-vache', 'rotation-thorax'] : ['enfant', 'etire-pectoraux', 'etire-ischios']) if (pris.length < 3 && !pris.includes(PAR_ID[id])) pris.push(PAR_ID[id]);
  return pris.map((e) => ({ ex: e.id, temps: genre === 'chauffe' ? 40 : e.cote ? 60 : 40 }));
}

/* Équilibre. Regroupements choisis ; un écart de plus d'un tiers est signalé. */
export const GROUPES = {
  poussee: ['pectoraux', 'epaulesAv', 'triceps'], tirage: ['dorsaux', 'hautdos', 'epaulesArr', 'biceps'],
  haut: ['pectoraux', 'epaulesAv', 'epaulesLat', 'epaulesArr', 'biceps', 'triceps', 'avantbras', 'trapezes', 'dorsaux', 'hautdos'], bas: ['fessiers', 'quadriceps', 'adducteurs', 'ischios', 'mollets'],
  avantCuisse: ['quadriceps'], arriereCuisse: ['ischios'],
};
export const total = (series, groupe) => GROUPES[groupe].reduce((s, m) => s + (series[m] || 0), 0);
export const desequilibre = (a, b) => { const mx = Math.max(a, b), mn = Math.min(a, b); return mx >= 4 && mn < mx * (2 / 3); };
export function bilanMois(journal, mesures, annee, mois, PAR_ID) {
  const d = +new Date(annee, mois, 1), f = +new Date(annee, mois + 1, 1), s = journal.filter((x) => x.d >= d && x.d < f), avant = journal.filter((x) => x.d < d), muscles = seriesParMuscle(s, PAR_ID, d, f), records = [];
  for (const ex of new Set(s.flatMap((x) => x.items.map((i) => i.ex)))) { const r = record(s, ex), v = record(avant, ex); if (v && r && r.charge === v.charge && r.v > v.v + 1e-6) records.push({ ex, avant: v, apres: r }); }
  const bord = (t) => { const x = new Date(t); return cleJour(x); }, debut = etatA(mesures, bord(d - JOUR)), fin = etatA(mesures, bord(f - 1)), ecarts = {};
  for (const k in fin) { const premiere = debut[k] ?? serie(mesures, k).find((p) => p.d >= bord(d) && p.d < bord(f))?.v; if (premiere && Math.abs(fin[k] - premiere) > 0.04) ecarts[k] = fin[k] - premiere; }
  return { seances: s.length, duree: s.reduce((a, x) => a + (x.duree || 0), 0), volume: s.reduce((a, x) => a + volume(x.items), 0), series: s.reduce((a, x) => a + x.items.reduce((q, i) => q + (PAR_ID[i.ex]?.genre ? 0 : i.sets.length), 0), 0), muscles, records, ecarts, jours: [...new Set(s.map((x) => new Date(x.d).getDate()))] };
}

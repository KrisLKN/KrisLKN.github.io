// Les données de la personne, gardées dans le navigateur.
import { garde } from './dom.js';
import { etatA, cleJour } from './calculs.js';
import { inscrire, fantome, PAR_ID } from './exercices.js';

const liste = (k) => { const v = garde.lire(k, []); return Array.isArray(v) ? v : []; };
export const D = {
  profil: { sexe: 'homme', niveau: 1, barre: 20, disques: [25, 20, 15, 10, 5, 2.5, 1.25], heure: '18:00', dispo: ['halteres', 'banc', 'barre', 'poulie', 'machine', 'traction', 'kettlebell', 'paralleles', 'marche'], salle: false, voix: true, ...garde.lire('profil', {}) },
  mesures: liste('mesures'), objectifs: garde.lire('objectifs', {}), seances: liste('seances'), journal: liste('journal'), refs: garde.lire('refs', {}), encours: garde.lire('encours', null),
  programme: garde.lire('programme', null), formes: garde.lire('formes', {}), sorties: liste('sorties'), perso: liste('perso'), repas: liste('repas'), aliments: liste('aliments'),
};
D.perso.forEach((x) => { try { if (x.retire) fantome(x.id, x.nom); else inscrire(x); } catch {} });
D.journal = D.journal.filter((j) => j && Array.isArray(j.items));
D.journal.forEach((j) => j.items.forEach((i) => fantome(i.ex)));
export function menage() {
  const la = (id) => PAR_ID[id] && !PAR_ID[id].retire;
  D.seances.forEach((s) => { s.items = (s.items || []).filter((i) => la(i.ex)); });
  D.programme?.seances?.forEach((s) => { s.ex = s.ex.filter(la); });
}
menage();
export function sauver(k) { return D[k] === null ? garde.retirer(k) : garde.ecrire(k, D[k]); }

// [clé, nom, unité, min, max, pas de la règle, valeur de départ homme, femme, où mesurer]
export const CHAMPS = [
  ['poids', 'Poids', 'kg', 35, 200, 0.5, 72, 60, 'Le matin, à jeun, toujours sur la même balance.'],
  ['stature', 'Taille debout', 'cm', 130, 215, 0.5, 175, 163, 'Pieds nus, dos contre un mur.'],
  ['taille', 'Tour de taille', 'cm', 50, 170, 0.5, 80, 70, 'Au plus fin du ventre, sans le rentrer, après avoir soufflé.'],
  ['poitrine', 'Tour de poitrine', 'cm', 60, 170, 0.5, 96, 88, 'À hauteur des aisselles, bras relâchés.'],
  ['hanches', 'Tour de hanches', 'cm', 60, 170, 0.5, 95, 96, 'Au plus large des fesses, pieds joints.'],
  ['bras', 'Tour de bras droit', 'cm', 18, 60, 0.5, 31, 26, 'Au milieu du bras, muscle relâché.'],
  ['brasG', 'Tour de bras gauche', 'cm', 18, 60, 0.5, 31, 26, 'Au milieu du bras, muscle relâché.'],
  ['cuisse', 'Tour de cuisse droite', 'cm', 35, 95, 0.5, 55, 54, 'En haut de la cuisse, sous le pli de la fesse.'],
  ['cuisseG', 'Tour de cuisse gauche', 'cm', 35, 95, 0.5, 55, 54, 'En haut de la cuisse, sous le pli de la fesse.'],
  ['mollet', 'Tour de mollet droit', 'cm', 22, 60, 0.5, 37, 35, 'Au plus large du mollet, debout.'],
  ['molletG', 'Tour de mollet gauche', 'cm', 22, 60, 0.5, 37, 35, 'Au plus large du mollet, debout.'],
  ['cou', 'Tour de cou', 'cm', 25, 60, 0.5, 38, 32, 'Sous la pomme d’Adam, sans serrer.'],
];
export const champ = (k) => { const [cle, nom, unite, min, max, pas, h, f, ou] = CHAMPS.find((c) => c[0] === k); return { cle, nom, unite, min, max, pas, depart: D.profil.sexe === 'femme' ? f : h, ou }; };
export const actuel = () => etatA(D.mesures, cleJour());
export const anneauDe = (k) => ({ brasG: 'bras', cuisseG: 'cuisse', molletG: 'mollet' }[k] || (['poids', 'stature'].includes(k) ? null : k));
// Mesures du corps 3D : gauche et droite sont moyennées, la taille debout a une valeur par défaut.
export function pourCorps(etat) {
  const o = { stature: etat.stature || champ('stature').depart }, moy = (a, b) => (a && b ? (a + b) / 2 : a || b);
  for (const k of ['taille', 'poitrine', 'hanches', 'cou']) if (etat[k]) o[k] = etat[k];
  for (const k of ['bras', 'cuisse', 'mollet']) { const v = moy(etat[k], etat[k + 'G']); if (v) o[k] = v; }
  return o;
}
export function noter(jour, valeurs) {
  let m = D.mesures.find((x) => x.d === jour);
  if (!m) { m = { d: jour }; D.mesures.push(m); D.mesures.sort((a, b) => a.d.localeCompare(b.d)); }
  Object.assign(m, valeurs);
  for (const k in m) if (k !== 'd' && !(m[k] > 0)) delete m[k];
  D.mesures = D.mesures.filter((x) => Object.keys(x).length > 1);
  return sauver('mesures');
}

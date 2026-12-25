// Séances et circuits prêts à l'emploi. S : [exercice, séries, répétitions ou secondes, repos].
const S = (id, nom, note, liste) => ({ id, nom, note, type: 'series', items: liste.map(([ex, series, reps, repos]) => ({ ex, series, reps, repos })) });
const C = (id, nom, note, tours, effort, repos, liste, pause = 60) => ({ id, nom, note, type: 'circuit', tours, effort, repos, pause, items: liste.map((ex) => ({ ex })) });
export const PROGRAMMES = [
  { titre: 'Semaine en 5 séances', liste: [
    S('p-1', 'Jour 1 : pectoraux et triceps', 'Salle', [['couche-barre', 4, 8, 120], ['incline-halteres', 3, 10, 90], ['ecarte-poulie', 3, 12, 60], ['dips', 3, 8, 90], ['triceps-poulie', 3, 12, 60], ['triceps-nuque', 3, 12, 60]]),
    S('p-2', 'Jour 2 : dos et biceps', 'Salle', [['tractions', 4, 6, 120], ['rowing-barre', 3, 8, 120], ['tirage-horizontal', 3, 10, 90], ['face-pull', 3, 15, 60], ['curl-barre', 3, 10, 60], ['curl-marteau', 3, 12, 60]]),
    S('p-3', 'Jour 3 : jambes et épaules', 'Salle', [['squat-barre', 4, 8, 150], ['souleve-roumain', 3, 10, 120], ['presse', 3, 12, 90], ['militaire', 3, 8, 120], ['laterales', 3, 15, 60], ['mollets', 4, 12, 60]]),
    S('p-4', 'Jour 4 : haut du corps', 'Salle', [['couche-halteres', 3, 10, 90], ['tirage-vertical', 3, 10, 90], ['developpe-epaules', 3, 10, 90], ['rowing-haltere', 3, 10, 60], ['oiseau', 3, 15, 60], ['curl-incline', 3, 12, 60], ['barre-front', 3, 12, 60]]),
    S('p-5', 'Jour 5 : bas du corps', 'Salle', [['souleve', 4, 5, 180], ['bulgare', 3, 10, 90], ['hip-thrust', 3, 10, 90], ['extension-jambes', 3, 15, 60], ['curl-jambes', 3, 12, 60], ['mollets-assis', 4, 15, 45]]),
  ] },
  { titre: 'Circuits sans matériel', liste: [
    C('c-1', 'Réveil', 'Débutant, corps entier', 2, 30, 15, ['jack', 'squat', 'bird-dog', 'pont', 'gainage'], 45),
    C('c-2', 'Corps entier', 'Débutant', 3, 40, 20, ['squat', 'pompes', 'pont', 'grimpeur', 'fente', 'gainage']),
    C('c-3', 'Cardio', 'Intermédiaire', 4, 30, 15, ['jack', 'burpee', 'squat', 'grimpeur', 'velo']),
    C('c-4', 'Tronc solide', 'Débutant', 3, 40, 20, ['gainage', 'dead-bug', 'gainage-lateral', 'crunch', 'bird-dog']),
    C('c-5', 'Haut du corps', 'Intermédiaire', 3, 35, 25, ['pompes', 'gainage', 'pike', 'grimpeur', 'pompes-serrees']),
  ] },
  { titre: 'À la maison, avec haltères', liste: [
    S('m-1', 'Corps entier', 'Débutant', [['goblet', 3, 12, 75], ['rowing-haltere', 3, 10, 60], ['developpe-epaules', 3, 10, 75], ['souleve-roumain', 3, 12, 75], ['pompes', 3, 10, 60], ['gainage', 3, 40, 45]]),
    C('m-2', 'Circuit haltères', 'Intermédiaire', 3, 40, 20, ['goblet', 'rowing-haltere', 'fente', 'laterales', 'souleve-roumain', 'curl-marteau']),
  ] },
];
export const TOUS = PROGRAMMES.flatMap((p) => p.liste);

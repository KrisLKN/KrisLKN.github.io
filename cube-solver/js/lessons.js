import { run, parse, inverseAll, geometry } from './cube-state.js';
import { solvedYellow, f2lCases } from './methods.js';
import { OLL, PLL, BEGINNER } from './algorithms.js';

const base = solvedYellow();
const { facelets } = geometry(3);
const kind = (p) => p.filter((v) => v).length; // 1 centre, 2 arête, 3 coin
// Ce qui reste en couleur dans chaque leçon ; le reste est gris.
const KEEP = {
  all: () => true,
  cross: (p) => kind(p) === 1 || (kind(p) === 2 && p[1] < 0),
  first: (p) => kind(p) === 1 || p[1] < 0,
  two: (p) => p[1] <= 0,
  yellowCross: (p, c) => p[1] <= 0 || (c === 3 && kind(p) < 3),
  yellow: (p, c) => p[1] <= 0 || c === 3,

};
// Le cas à montrer = la formule jouée à l'envers depuis le cube terminé.
export function caseState(alg, keep = 'all') {
  const masked = base.map((c, i) => (KEEP[keep](facelets[i].pos, c) ? c : -1));
  return run(masked, inverseAll(parse(alg)));
}

const demo = (label, alg, keep) => ({ label, alg, keep });
export const TRACKS = {
  beginner: [
    {
      title: 'Lire les codes', thumbs: 'iso',
      text: "Une lettre = une face à tourner d'un quart de tour dans le sens d'une horloge, comme si tu la regardais en face. Une apostrophe = le sens inverse. Un 2 = un demi-tour.",
      groups: [
        ['Les six faces', [['R', 'droite'], ["R'", 'droite, inverse'], ['R2', 'droite, demi-tour'], ['L', 'gauche'], ["L'", 'gauche, inverse'], ['U', 'haut'], ["U'", 'haut, inverse'], ['D', 'bas'], ["D'", 'bas, inverse'], ['F', 'avant'], ["F'", 'avant, inverse'], ['B', 'arrière'], ["B'", 'arrière, inverse']]],
        ['Enchaînements à connaître', [["R U R' U'", 'le plus utilisé'], ["R' F R F'", 'son cousin avec F']]],
        ['Tranches, doubles et cube entier', [['M', 'milieu vertical'], ['E', 'milieu horizontal'], ['S', 'milieu avant-arrière'], ['r', 'deux colonnes de droite'], ['f', "deux tranches de l'avant"], ['x', 'cube entier, comme R'], ['y', 'cube entier, comme U'], ['z', 'cube entier, comme F']]],
      ].map(([title, list]) => ({ title, demos: list.map(([alg, label]) => ({ label: alg, sub: label, alg, plain: true })) })),
    },
    {
      title: 'Croix blanche', thumbs: 'iso',
      text: 'Tiens le centre blanc en dessous. Place les quatre arêtes blanches autour de lui. Chaque arête doit aussi toucher le centre de son autre couleur.',
      groups: [{ title: 'Descendre une arête', demos: [demo('Blanc sur le dessus', 'F2', 'cross'), demo('Blanc sur le devant', "U' R' F R", 'cross')] }],
    },
    {
      title: 'Première couronne', thumbs: 'iso',
      text: "Amène un coin blanc en haut à droite, juste au-dessus de sa place. Répète R U R' U' jusqu'à ce que le coin soit descendu, blanc en dessous. Tourne ensuite le cube et recommence avec les autres coins.",
      groups: [{ title: 'Selon la direction du blanc', demos: [demo('Blanc à droite : une fois', "R U R' U'", 'first'), demo('Blanc dessus : trois fois', "R U R' U' R U R' U' R U R' U'", 'first'), demo('Blanc devant : cinq fois', Array(5).fill("R U R' U'").join(' '), 'first')] }],
    },
    {
      title: 'Deuxième couronne', thumbs: 'iso',
      text: "Cherche en haut une arête sans jaune. Tourne le haut pour que sa couleur de devant touche le bon centre. Envoie-la ensuite à droite ou à gauche.",
      groups: [{ title: "Descendre l'arête", demos: [demo("L'arête va à droite", BEGINNER.right, 'two'), demo("L'arête va à gauche", BEGINNER.left, 'two')] }],
    },
    {
      title: 'Face jaune', thumbs: 'top',
      text: "D'abord la croix jaune, avec une seule formule à répéter. Ensuite les coins : une autre formule à répéter jusqu'à ce que tout le dessus soit jaune.",
      groups: [
        { title: 'Faire la croix jaune', demos: [demo("Ligne : une fois, ligne à l'horizontale", BEGINNER.cross, 'yellowCross'), demo('Angle : deux fois, angle derrière à gauche', `${BEGINNER.cross} ${BEGINNER.cross}`, 'yellowCross'), demo('Point : la ligne puis l’angle', `${BEGINNER.cross} U2 ${BEGINNER.cross} ${BEGINNER.cross}`, 'yellowCross')] },
        { title: 'Finir la face jaune', demos: [demo('Trois coins à tourner', BEGINNER.face, 'yellow'), demo("Trois coins, dans l'autre sens", "R U2 R' U' R U' R'", 'yellow')] },
      ],
    },
    {
      title: 'Dernière couronne', thumbs: 'pll',
      text: 'Le dessus est jaune. Il reste à échanger les coins, puis les arêtes, et à aligner le haut.',
      groups: [{ title: 'Deux formules pour finir', demos: [demo('Échanger trois coins', BEGINNER.corners), demo('Échanger trois arêtes', BEGINNER.edges)] }],
    },
  ],
  pro: [
    {
      title: 'Croix en une fois', thumbs: 'iso',
      text: "Au lieu de placer les arêtes une par une, prévois toute la croix avant de commencer. Elle se fait toujours en 8 mouvements au plus. Garde-la en dessous pour voir les paires F2L.",
      groups: [{ title: 'Exemples', demos: [demo('4 mouvements', "F' R' D' R", 'cross'), demo('5 mouvements', "R2 F D' L F'", 'cross'), demo('6 mouvements', "D' R F2 L' B' D2", 'cross')] }],
    },
    {
      title: 'F2L', thumbs: 'iso', keep: 'two',
      text: "Les deux premières couronnes en même temps : un coin blanc et son arête s'assemblent en haut, puis entrent ensemble dans leur emplacement. Il y a 41 cas.",
      cases: f2lCases,
    },
    { title: 'OLL', thumbs: 'top', keep: 'yellow', text: "Une seule formule rend tout le dessus jaune. Il y a 57 cas : reconnais le dessin jaune, joue la formule.", cases: () => OLL },
    { title: 'PLL', thumbs: 'pll', keep: 'all', text: 'Une seule formule remet toutes les pièces du dessus à leur place. Il y a 21 cas, reconnaissables aux couleurs des côtés.', cases: () => PLL },
  ],
};
export function groupsOf(lesson) {
  return lesson.groups || [{ title: '', demos: lesson.cases().map((c) => ({ label: c.name, alg: c.alg, keep: lesson.keep, named: true })) }];
}
export function startOf(d) {
  return d.plain ? base : caseState(d.alg, d.keep);
}

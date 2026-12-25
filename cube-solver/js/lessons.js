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
  topCorners: (p, c) => p[1] <= 0 || c === 3 || kind(p) !== 2,
  yellow: (p, c) => p[1] <= 0 || c === 3,

};
// Le cas à montrer = la formule jouée à l'envers depuis le cube terminé.
export function caseState(alg, keep = 'all') {
  const masked = base.map((c, i) => (KEEP[keep](facelets[i].pos, c) ? c : -1));
  return run(masked, inverseAll(parse(alg)));
}

const demo = (label, alg, keep) => ({ label, alg, keep });
const named = (name, alg, keep, key = name) => ({ label: name, alg, keep, key, named: true });
const SHAPES = [['Point : aucune arête jaune', 'dot'], ['Ligne : deux arêtes face à face', 'line'], ['L : deux arêtes voisines', 'angle'], ['Croix : il ne reste que les coins', 'cross']];
export function shapeOf(alg) {
  const s = caseState(alg), on = [1, 5, 7, 3].map((i) => s[i] === 3), k = on.filter(Boolean).length;
  return k === 4 ? 'cross' : k === 0 ? 'dot' : on[0] === on[2] ? 'line' : 'angle';
}
const ollGroups = () => SHAPES.map(([title, shape]) => ({ title, demos: OLL.filter((c) => shapeOf(c.alg) === shape).map((c) => named(c.name, c.alg, 'yellow')) }));
const PLL_KINDS = [['Arêtes seules', 'Ua Ub H Z'], ['Coins seuls', 'Aa Ab E'], ['Deux coins voisins échangés', 'T F Ja Jb Ra Rb Ga Gb Gc Gd'], ['Deux coins en diagonale échangés', 'V Y Na Nb']];
const pll = (n) => PLL.find((c) => c.name === `PLL ${n}`);
const pllGroups = () => PLL_KINDS.map(([title, list]) => ({ title, demos: list.split(' ').map((n) => named(`PLL ${n}`, pll(n).alg, 'all')) }));
const CORNER_NAMES = ['H', 'Pi', 'U', 'T', 'L', 'Antisune', 'Sune'];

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
  middle: [
    {
      title: 'Dessus jaune en deux temps', thumbs: 'top', set: 'two',
      text: "Entre le débutant et le pro : 10 formules au lieu de 57. D'abord la croix jaune, puis les coins. Deux formules au plus à chaque résolution.",
      groups: [
        { title: 'Temps 1 : la croix jaune', demos: [named('Ligne', "F R U R' U' F'", 'yellowCross', '2T ligne'), named('Angle', "f R U R' U' f'", 'yellowCross', '2T angle'), named('Point', "F R U R' U' F' f R U R' U' f'", 'yellowCross', '2T point')] },
        { title: 'Temps 2 : les coins jaunes', demos: CORNER_NAMES.map((n, i) => named(n, OLL[20 + i].alg, 'yellow', OLL[20 + i].name)) },
      ],
    },
    {
      title: 'Dernière couronne en deux temps', thumbs: 'pll', set: 'two',
      text: "6 formules au lieu de 21. D'abord les coins, puis les arêtes. Sur les cas de coins, les arêtes sont grises : elles se règlent après.",
      groups: [
        { title: 'Temps 1 : les coins', demos: [named('Coins voisins (T)', pll('T').alg, 'topCorners', '2T coins T'), named('Coins en diagonale (Y)', pll('Y').alg, 'topCorners', '2T coins Y')] },
        { title: 'Temps 2 : les arêtes', demos: ['Ua', 'Ub', 'H', 'Z'].map((n) => named(`PLL ${n}`, pll(n).alg, 'all')) },
      ],
    },
  ],
  pro: [
    {
      title: 'Croix en une fois', thumbs: 'iso',
      text: "Au lieu de placer les arêtes une par une, prévois toute la croix avant de commencer. Elle se fait toujours en 8 mouvements au plus. Garde-la en dessous pour voir les paires F2L.",
      groups: [{ title: 'Exemples', demos: [demo('4 mouvements', "F' R' D' R", 'cross'), demo('5 mouvements', "R2 F D' L F'", 'cross'), demo('6 mouvements', "D' R F2 L' B' D2", 'cross')] }],
    },
    {
      title: 'F2L', thumbs: 'iso', set: 'f2l',
      text: "Les deux premières couronnes en même temps : un coin blanc et son arête s'assemblent en haut, puis entrent ensemble dans leur emplacement. Il y a 41 cas.",
      make: () => [{ title: '', demos: f2lCases().map((c) => named(c.name, c.alg, 'two')) }],
    },
    { title: 'OLL', thumbs: 'top', set: 'oll', text: "Une seule formule rend tout le dessus jaune. Il y a 57 cas : reconnais le dessin jaune, joue la formule.", make: ollGroups },
    { title: 'PLL', thumbs: 'pll', set: 'pll', text: 'Une seule formule remet toutes les pièces du dessus à leur place. Il y a 21 cas, reconnaissables aux couleurs des côtés.', make: pllGroups },
  ],
};
export const groupsOf = (lesson) => (lesson.groups ??= lesson.make());

// Séries d'entraînement : chaque carte connaît sa leçon et son groupe.
export const SETS = [['two', 'En 2 temps'], ['f2l', 'F2L'], ['oll', 'OLL'], ['pll', 'PLL']];
export function cardsOf(set) {
  return [...TRACKS.middle, ...TRACKS.pro].filter((l) => l.set === set).flatMap((l) => groupsOf(l).flatMap((group) => group.demos.map((demo) => ({ demo, group, lesson: l }))));
}
// Mauvaises réponses prises d'abord dans le même groupe, puis dans la même leçon.
export function choicesFor(card, random = Math.random) {
  const mix = (l) => l.map((x) => [random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const near = mix(card.group.demos.filter((d) => d !== card.demo));
  const far = mix(groupsOf(card.lesson).filter((g) => g !== card.group).flatMap((g) => g.demos));
  return mix([card.demo, ...[...near, ...far].slice(0, 3)]);
}
export function startOf(d) {
  return d.plain ? base : caseState(d.alg, d.keep);
}

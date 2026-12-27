// Les textes de la galaxie, en français et en anglais. Les chiffres viennent toujours des données.
export { t, nombre, virgule, rang, enumerer, enFrancais } from '../commun/outils.js';

const FR = {
  titre: 'La galaxie des prénoms',
  galaxie: 'Galaxie', montagnes: 'Montagnes', bulles: 'Bulles', france: 'France', course: 'Course',
  chercher: 'Tape ton prénom', comparerAvec: (n) => `Comparer ${n} avec…`, filles: 'Filles', garcons: 'Garçons', fille: 'fille', garcon: 'garçon',
  date: 'Année', naissancesDepuis: (a) => `naissances depuis ${a}`, auSommet: (a) => `au sommet, en ${a}`, meilleurRang: (g, a) => `meilleur rang, ${g}, en ${a}`, jamaisClasse: 'jamais classé', memeCourbe: (l) => `${l} ont la courbe la plus proche. Touche une étoile voisine.`, vraie: 'Vraie taille', annees: (a, b) => `${a} à ${b}`, decennie: (d, f) => `${d}-${f}`,
  inconnu: 'Aucun prénom ne commence comme ça dans le fichier de l’Insee. Il faut au moins 3 naissances la même année pour y être.',
  charge: 'Les étoiles s’allument…', panne: 'Les prénoms n’ont pas pu se charger. Recharge la page.', sans3d: 'La 3D n’est pas disponible sur cet appareil.',
  galaxieAide: (n, a, b) => `${n} prénoms donnés en France de ${a} à ${b}. Le tour donne l’époque, le centre réunit les prénoms de tous les temps.`,
  galaxieAnnee: (a, f, m) => `En ${a}, ${f} et ${m} sont les prénoms les plus donnés.`, galaxieAnneeSexe: (a, l) => `En ${a}, ${l} sont en tête.`, galaxieLumiere: 'L’aiguille de lumière tourne avec les années.', etoileDe: (n, a) => `L’étoile de ${n} est du côté de ${a}.`,
  montagnesTitre: 'Chaque prénom monte, puis redescend.', montagnesAide: 'Une montagne par prénom, ramenée à son propre sommet. Les plus anciennes sont au fond.',
  montagnesVrai: (a, n, an, b, m, bn) => `${a} culmine à ${n} naissances en ${an}, ${b} à ${m} en ${bn}.`, montagnesVraiAide: 'Les mêmes montagnes, toutes à la même échelle.',
  montagnesAnnee: (a) => `Le plan de lumière coupe les montagnes en ${a}.`, montagneDe: (n, an, x) => `${n} culmine en ${an}, avec ${x} naissances.`, compare: (l) => `${l}, à la même échelle.`, compareAide: 'Le sommet de chacun est écrit au-dessus de sa montagne.',
  bullesTitre: (a, n) => `En ${a}, ${n} prénoms font la moitié des naissances.`, bullesAide: (a, n, apres) => `Ce sont les bulles allumées. En ${a}, il en ${apres ? 'faut' : 'fallait'} ${n}. La surface suit le nombre de naissances.`, bulleDe: (n, a, x) => `${n} : ${x} naissances en ${a}.`, bulleVide: (n, a) => `Aucune naissance comptée pour ${n} en ${a}.`,
  franceTitre: (a, n, k, t) => `En ${a}, ${n} est en tête dans ${k} départements sur ${t}.`, franceAide: (g) => `Le prénom de ${g} le plus donné dans chaque département. Plus il domine, plus le département s’élève.`,
  franceDe: (n, d, x, g) => `${n} : ${d} en tête, avec ${x} naissances pour 1 000 ${g}.`, franceDeAide: (n, p) => `Là où ${n} est le plus donné, années ${p}. Fais défiler le temps.`, franceRare: (n, s) => `${n} est trop rare pour avoir sa carte.`, franceRareAide: (s) => `Il faut au moins ${s} naissances depuis 1900. C’est un choix, pour que la carte garde un sens.`, franceVide: (n, p) => `Aucune naissance comptée pour ${n}, années ${p}.`,
  courseTitre: (a, l) => `En ${a} : ${l}.`, courseAide: 'Les dix prénoms les plus donnés, année après année.',
  comparer: 'Comparer',
  recherche: 'Chercher un prénom',
};
const EN = {
  titre: 'The galaxy of first names',
  galaxie: 'Galaxy', montagnes: 'Mountains', bulles: 'Bubbles', france: 'France', course: 'Race',
  chercher: 'Type your first name', comparerAvec: (n) => `Compare ${n} with…`, filles: 'Girls', garcons: 'Boys', fille: 'girl', garcon: 'boy',
  date: 'Year', naissancesDepuis: (a) => `births since ${a}`, auSommet: (a) => `at its peak, in ${a}`, meilleurRang: (g, a) => `best rank, ${g}, in ${a}`, jamaisClasse: 'never ranked', memeCourbe: (l) => `${l} have the closest curve. Touch a nearby star.`, vraie: 'True size', annees: (a, b) => `${a} to ${b}`, decennie: (d, f) => `${d}-${f}`,
  inconnu: 'No name starts like this in the Insee file. A name needs at least 3 births in the same year to be listed.',
  charge: 'Lighting the stars…', panne: 'The names could not be loaded. Please reload the page.', sans3d: '3D is not available on this device.',
  galaxieAide: (n, a, b) => `${n} first names given in France from ${a} to ${b}. Going round is going through time; the centre gathers the names of all times.`,
  galaxieAnnee: (a, f, m) => `In ${a}, ${f} and ${m} are the most given names.`, galaxieAnneeSexe: (a, l) => `In ${a}, ${l} lead.`, galaxieLumiere: 'The beam of light turns with the years.', etoileDe: (n, a) => `The star of ${n} sits around ${a}.`,
  montagnesTitre: 'Every name rises, then falls.', montagnesAide: 'One mountain per name, scaled to its own peak. The oldest are at the back.',
  montagnesVrai: (a, n, an, b, m, bn) => `${a} peaks at ${n} births in ${an}, ${b} at ${m} in ${bn}.`, montagnesVraiAide: 'The same mountains, all on one scale.',
  montagnesAnnee: (a) => `The sheet of light cuts the mountains in ${a}.`, montagneDe: (n, an, x) => `${n} peaks in ${an}, with ${x} births.`, compare: (l) => `${l}, on the same scale.`, compareAide: 'Each peak is written above its mountain.',
  bullesTitre: (a, n) => `In ${a}, ${n} names make up half of all births.`, bullesAide: (a, n, apres) => `They are the lit bubbles. In ${a}, it ${apres ? 'takes' : 'took'} ${n}. The area follows the number of births.`, bulleDe: (n, a, x) => `${n}: ${x} births in ${a}.`, bulleVide: (n, a) => `No births counted for ${n} in ${a}.`,
  franceTitre: (a, n, k, t) => `In ${a}, ${n} leads in ${k} of ${t} departments.`, franceAide: (g) => `The most given ${g}’s name in each department. The more it dominates, the higher the department rises.`,
  franceDe: (n, d, x, g) => `${n}: ${d} leads, with ${x} births per 1,000 ${g}.`, franceDeAide: (n, p) => `Where ${n} is given most, years ${p}. Move through time.`, franceRare: (n) => `${n} is too rare to have its own map.`, franceRareAide: (s) => `It takes at least ${s} births since 1900. This is a choice, so that the map keeps a meaning.`, franceVide: (n, p) => `No births counted for ${n}, years ${p}.`,
  courseTitre: (a, l) => `In ${a}: ${l}.`, courseAide: 'The ten most given names, year after year.',
  comparer: 'Compare',
  recherche: 'Search a first name',
};
export const TEXTES = { fr: FR, en: EN };

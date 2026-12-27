// « Comment c'est fait » : la chaîne de données, les choix et les limites. Les chiffres viennent de donnees/climat.json.
import { nombre } from '../commun/outils.js';
import { page } from '../commun/methode.js';

const SQL = `-- Une station par département :
-- la plus proche de la préfecture,
-- en préférant la plaine à la montagne
select *
from distances
qualify row_number() over (
  partition by mesure, departement
  order by chez_lui desc,
           km + altitude / 10
) = 1;`;

export const methode = (fr, D) => page(fr, {
  projet: 'climat',
  chiffres: [[nombre(D.lignes), fr ? 'mois de relevés lus' : 'monthly records read'], [nombre(D.stations), fr ? 'stations dans les fichiers' : 'stations in the files'], ['96', fr ? 'départements de métropole' : 'mainland departments'], [String(D.controles), fr ? 'contrôles sur la base commune' : 'checks on the shared database']],
  etapes: fr ? [
    ['Récupérer', 'Deux jeux de données de Météo-France : les longues séries homogénéisées, et les relevés mensuels de toutes les stations.'],
    ['Transformer', 'DuckDB calcule la moyenne de chaque année, la normale de chaque station, puis retient une station par département.'],
    ['Contrôler', 'Aucune année manquante depuis 1961, une moyenne 1961-1990 égale à zéro partout, et les deux sources qui se rejoignent. Un seul échec bloque tout.'],
    ['Montrer', 'JavaScript et Three.js dessinent la spirale et la carte dans le navigateur. Il n’y a pas de serveur.'],
  ] : [
    ['Collect', 'Two datasets from Météo-France: the long homogenised series, and the monthly records of every station.'],
    ['Transform', 'DuckDB computes the mean of each year and the normal of each station, then keeps one station per department.'],
    ['Check', 'No missing year since 1961, a 1961-1990 mean equal to zero everywhere, and two sources that meet. A single failure stops everything.'],
    ['Show', 'JavaScript and Three.js draw the spiral and the map in the browser. There is no server.'],
  ],
  sql: SQL,
  choix: fr ? [
    'La normale est la moyenne de 1961 à 1990. C’est la plus ancienne période de trente ans que toutes les séries couvrent.',
    'Pour l’écart à la normale, je pars des séries homogénéisées : Météo-France y corrige les ruptures dues aux déménagements de stations et aux changements d’appareils.',
    'Un département est représenté par une station, celle qui est la plus proche de sa préfecture. Dix mètres d’altitude comptent comme un kilomètre, pour préférer la plaine à la montagne.',
    'Le Jura, la Lozère, la Meuse, les Hauts-de-Seine et la Seine-Saint-Denis n’ont pas de longue série corrigée : la spirale montre la plus proche, chez un voisin.',
    'Les jours à 30 °C et les jours de gel viennent des relevés bruts, parfois d’une autre station que la moyenne.',
  ] : [
    'The normal is the 1961-1990 mean, the oldest thirty-year period that every series covers.',
    'The gap to the normal starts from homogenised series, in which Météo-France corrects breaks caused by station moves and instrument changes.',
    'A department is represented by one station, the one closest to its main town. Ten metres of altitude count as one kilometre, so that plains are preferred to mountains.',
    'Jura, Lozère, Meuse, Hauts-de-Seine and Seine-Saint-Denis have no long corrected series: the spiral shows the nearest one, next door.',
    'Days at 30 °C and days of frost come from raw records, sometimes from another station than the mean.',
  ],
  limites: fr ? [
    `${D.fin} n’est pas finie : elle s’arrête au ${D.jour} décembre, et sera remplacée par l’année complète.`,
    'Les séries corrigées s’arrêtent fin 2024. Les mois suivants sont les relevés de la même station, sans correction.',
    'Une station n’est pas tout un département : la côte, la ville et la montagne peuvent avoir leurs propres écarts.',
    'Avant 1961, il manque des départements. Le chiffre de la France est alors la moyenne de ceux qui sont mesurés, vingt en 1951.',
    'L’outre-mer n’est pas dans la spirale : ses séries corrigées commencent en 1965 ou n’existent pas.',
  ] : [
    `${D.fin} is not over: it stops on ${D.jour} December and will be replaced by the full year.`,
    'Corrected series stop at the end of 2024. Later months are the records of the same station, without correction.',
    'One station is not a whole department: the coast, the city and the mountains can each have their own gap.',
    'Before 1961 some departments are missing. The figure for France is then the mean of those measured, twenty in 1951.',
    'Overseas departments are not in the spiral: their corrected series start in 1965 or do not exist.',
  ],
  sources: [
    ['https://www.data.gouv.fr/datasets/6569b2c4f1937611d4c8b1a3', fr ? 'Longues séries homogénéisées, Météo-France' : 'Long homogenised series, Météo-France', fr ? 'licence ouverte 2.0' : 'open licence 2.0'],
    ['https://www.data.gouv.fr/datasets/6569b3d7d193b4daf2b43edc', fr ? 'Données climatologiques mensuelles, Météo-France' : 'Monthly climate data, Météo-France', fr ? 'licence ouverte 2.0' : 'open licence 2.0'],
  ],
});

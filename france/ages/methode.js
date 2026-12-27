// « Comment c'est fait » : la chaîne de données, les choix et les limites. Les chiffres viennent de donnees/infos.json.
import { nombre } from '../commun/outils.js';
import { page } from '../commun/methode.js';

const SQL = `-- Contrôle : la somme des âges redonne
-- la population totale publiée,
-- partout et chaque année.
-- La requête doit renvoyer zéro ligne.
select a.departement, a.annee, a.sexe,
       a.somme, p.habitants
from (
  select departement, annee, sexe,
         sum(habitants) as somme
  from ages_departement
  group by all
) a
join brut_population_totaux p
  using (departement, annee, sexe)
where abs(a.somme - p.habitants) > 12;`;

export const methode = (fr, D) => page(fr, {
  chiffres: [[nombre(D.lignes), fr ? 'effectifs lus' : 'counts read'], ['121', fr ? 'pyramides nationales, de 1901 à 2026' : 'national pyramids, from 1901 to 2026'], ['101', fr ? 'départements' : 'departments'], [String(D.controles), fr ? 'contrôles sur la base commune' : 'checks on the shared database']],
  etapes: fr ? [
    ['Récupérer', 'Deux classeurs Excel de l’Insee : la France âge par âge depuis 1901, et les départements par tranche de cinq ans depuis 1975.'],
    ['Transformer', 'Python déplie les 173 feuilles en une table simple : lieu, année, sexe, âge, habitants. Aucun effectif n’est modifié.'],
    ['Contrôler', 'La somme des âges redonne la population publiée, les départements additionnés redonnent la France, et les deux classeurs concordent. Un seul échec bloque tout.'],
    ['Montrer', 'La carte graphique tourne le vase : elle calcule le rayon, la lumière et la peinture de chaque anneau. Il n’y a pas de serveur.'],
  ] : [
    ['Collect', 'Two Excel workbooks from Insee: France age by age since 1901, and departments by five-year group since 1975.'],
    ['Transform', 'Python unfolds the 173 sheets into one simple table: place, year, sex, age, people. No count is changed.'],
    ['Check', 'Ages add up to the published population, departments add up to France, and the two workbooks agree. A single failure stops everything.'],
    ['Show', 'The graphics card turns the vase: it computes the radius, the light and the paint of each ring. There is no server.'],
  ],
  sql: SQL,
  choix: fr ? [
    'Le rayon du vase suit le nombre d’habitants de chaque âge : les hommes à gauche, les femmes à droite, avec un passage progressif entre les deux. J’ajoute un petit rayon fixe, le col, pour que le vase ne finisse pas en pointe.',
    'Chaque lieu a sa propre échelle : son âge le plus nombreux, toutes années confondues, donne le plus grand rayon. On compare donc des formes, pas des tailles. Dans la collection, l’échelle est refaite chaque année.',
    'Entre deux 1er janvier, le vase suit les mêmes personnes : chaque anneau monte avec sa génération.',
    'Pour un département, l’Insee publie des tranches de cinq ans. Je fais passer une courbe douce par ces vingt points.',
    'Le bleu suit les enfants nés de 1946 à 1973. Les filets marquent les générations de dix ans en dix ans.',
  ] : [
    'The radius of the vase follows the number of people of each age: men on the left, women on the right, with a gradual shift in between. I add a small fixed radius, the neck, so that the vase does not end in a point.',
    'Each place has its own scale: its most common age, all years together, gives the largest radius. So we compare shapes, not sizes. In the collection, the scale is redone every year.',
    'Between two 1 January dates, the vase follows the same people: each ring rises with its generation.',
    'For a department, Insee publishes five-year groups. I draw a smooth curve through these twenty points.',
    'Blue follows the children born from 1946 to 1973. Thin lines mark generations every ten years.',
  ],
  limites: fr ? [
    'L’Insee ne publie pas de pyramide de 1915 à 1919 : le vase passe directement de 1914 à 1920.',
    'La France est ici la métropole, pour rester comparable depuis 1901. L’Alsace et la Moselle manquent avant 1920 et de 1939 à 1945, la Corse en 1944 et 1945.',
    'Les trois dernières années sont provisoires.',
    'Le détail par âge commence en 1990 en Guadeloupe, en Martinique, en Guyane et à La Réunion, et en 2014 à Mayotte.',
    'Pour un département, la part des plus jeunes et des plus âgés que toi est estimée à l’intérieur de ta tranche de cinq ans.',
  ] : [
    'Insee publishes no pyramid from 1915 to 1919: the vase goes straight from 1914 to 1920.',
    'France here means the mainland, to stay comparable since 1901. Alsace and Moselle are missing before 1920 and from 1939 to 1945, Corsica in 1944 and 1945.',
    'The last three years are provisional.',
    'Details by age start in 1990 in Guadeloupe, Martinique, French Guiana and La Réunion, and in 2014 in Mayotte.',
    'For a department, the share of people younger and older than you is estimated within your five-year group.',
  ],
  sources: [
    ['https://www.insee.fr/fr/statistiques/8999013', fr ? 'Données nationales de population, Insee' : 'National population data, Insee', fr ? 'licence ouverte' : 'open licence'],
    ['https://www.insee.fr/fr/statistiques/8721456', fr ? 'Estimations de population par département, Insee' : 'Population estimates by department, Insee', fr ? 'licence ouverte' : 'open licence'],
  ],
});

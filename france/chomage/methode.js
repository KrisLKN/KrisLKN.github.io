// « Comment c'est fait » : la chaîne de données, les choix et les limites. Les chiffres viennent de donnees/chomage.json.
import { nombre } from '../commun/outils.js';
import { page } from '../commun/methode.js';

const SQL = `-- Contrôle : 96 départements suivis
-- depuis début 1982, sans un trou.
-- La requête doit renvoyer zéro ligne.
select count(*)
from (
  select zone
  from chomage
  where length(zone) = 2
  group by zone
  having min(annee) = 1982
     and count(*) =
         max(annee * 4 + trimestre)
         - (1982 * 4 + 1) + 1
)
having count(*) <> 96;`;

export const methode = (fr, D, n) => page(fr, {
  chiffres: [[nombre(D.lignes), fr ? 'taux lus' : 'rates read'], [nombre(n), fr ? 'trimestres depuis 1982' : 'quarters since 1982'], ['100', fr ? 'départements suivis' : 'departments tracked'], [String(D.controles), fr ? 'contrôles sur la base commune' : 'checks on the shared database']],
  etapes: fr ? [
    ['Récupérer', 'Les taux de chômage localisés de l’Insee, lus dans sa banque de données (flux « TAUX-CHOMAGE », format SDMX).'],
    ['Transformer', 'DuckDB range chaque taux par zone, année et trimestre.'],
    ['Contrôler', 'Aucun trimestre manquant depuis 1982 dans les 96 départements de métropole, aucun taux hors de l’échelle. Un seul échec bloque tout.'],
    ['Montrer', 'JavaScript et Three.js dressent le massif dans le navigateur. Les courbes de niveau sont calculées par la carte graphique. Il n’y a pas de serveur.'],
  ] : [
    ['Collect', 'Local unemployment rates from Insee, read from its data bank (“TAUX-CHOMAGE” flow, SDMX format).'],
    ['Transform', 'DuckDB files each rate by area, year and quarter.'],
    ['Check', 'No missing quarter since 1982 in the 96 mainland departments, no rate off the scale. A single failure stops everything.'],
    ['Show', 'JavaScript and Three.js raise the mountains in the browser. Contour lines are computed by the graphics card. There is no server.'],
  ],
  sql: SQL,
  choix: fr ? [
    'Les départements sont rangés selon leur taux moyen depuis 1982, du plus bas devant au plus haut au fond.',
    'Le sol du massif est à 0 %. Une courbe de niveau fine vaut un point de chômage, une courbe épaisse vaut cinq points.',
    'Sur la ligne d’un département, l’altitude est exactement le taux publié. Entre deux lignes, la pente est seulement dessinée.',
    'Les couleurs sont celles d’une carte : vert pour les vallées, brun pour les hauteurs, blanc pour les sommets.',
  ] : [
    'Departments are sorted by their mean rate since 1982, the lowest in front and the highest at the back.',
    'The ground is at 0%. A thin contour line is worth one point of unemployment, a thick one five points.',
    'Along a department’s line, the altitude is exactly the published rate. Between two lines, the slope is only drawn.',
    'The colours are those of a map: green for valleys, brown for heights, white for summits.',
  ],
  limites: fr ? [
    'Le taux de chômage localisé suit la définition du Bureau international du travail, corrigée des variations saisonnières. Ce n’est pas le nombre d’inscrits à France Travail.',
    'Le dernier trimestre est une estimation : l’Insee peut le réviser à la publication suivante.',
    'La Guadeloupe, la Martinique, la Guyane et La Réunion sont suivies depuis 2014 : elles ont leur profil et leur place sur la carte, pas dans le massif. Mayotte n’a pas de taux trimestriel.',
    'Un taux ne dit pas combien de personnes sont concernées : un petit département peut monter aussi haut qu’un grand.',
  ] : [
    'The local unemployment rate follows the International Labour Office definition, seasonally adjusted. It is not the number of people registered at the job centre.',
    'The last quarter is an estimate: Insee may revise it in the next release.',
    'Guadeloupe, Martinique, French Guiana and La Réunion are tracked since 2014: they have a profile and a place on the map, not in the range. Mayotte has no quarterly rate.',
    'A rate does not say how many people are concerned: a small department can rise as high as a large one.',
  ],
  sources: [['https://www.insee.fr/fr/statistiques/series/102760732', fr ? 'Taux de chômage localisés, Insee' : 'Local unemployment rates, Insee', fr ? 'licence ouverte' : 'open licence']],
});

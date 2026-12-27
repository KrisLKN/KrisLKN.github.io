// « Comment c'est fait » : la chaîne de données, les choix et les limites. Les chiffres viennent de donnees/departements.json.
import { nombre } from '../commun/outils.js';
import { page } from '../commun/methode.js';

const SQL = `-- Treize carburants deviennent six énergies,
-- et seize colonnes d'années deviennent des lignes
with long as (
  unpivot brut_voitures
  on columns('PARC_.*')
  into name colonne value voitures
)
select commune, annee,
  case
    when carburant = 'Electrique' then 'electrique'
    when carburant like '% HR'    then 'rechargeable'
    when carburant like '% HNR'   then 'hybride'
    when carburant = 'Essence'    then 'essence'
    when carburant = 'Diesel'     then 'diesel'
    else 'autre'
  end as energie,
  sum(voitures) as voitures
from long
group by all;`;

export const methode = (fr, D) => page(fr, {
  chiffres: [[nombre(D.lignes), fr ? 'lignes lues' : 'rows read'], [nombre(D.communes), 'communes'], ['16', fr ? 'années, de 2011 à 2026' : 'years, from 2011 to 2026'], [String(D.controles), fr ? 'contrôles sur la base commune' : 'checks on the shared database']],
  etapes: fr ? [
    ['Récupérer', 'Le fichier du parc de véhicules par commune, publié par le service statistique du ministère de la Transition écologique.'],
    ['Transformer', 'DuckDB garde les voitures particulières, réunit les treize carburants en six énergies et passe les années en lignes.'],
    ['Contrôler', 'Seize années partout, et pas une voiture perdue entre le fichier et la base. Un seul échec bloque tout.'],
    ['Montrer', 'JavaScript et Three.js garent les cent voitures dans le navigateur. Les communes d’un département se chargent seulement quand tu en cherches une. Il n’y a pas de serveur.'],
  ] : [
    ['Collect', 'The file of vehicles by municipality, published by the statistics office of the Ministry for Ecological Transition.'],
    ['Transform', 'DuckDB keeps passenger cars, groups thirteen fuels into six types and turns years into rows.'],
    ['Check', 'Sixteen years everywhere, and not one car lost between the file and the database. A single failure stops everything.'],
    ['Show', 'JavaScript and Three.js park the hundred cars in the browser. The towns of a department load only when you search for one. There is no server.'],
  ],
  sql: SQL,
  choix: fr ? [
    'Une voiture garée vaut un pour cent du parc. Pour tomber sur cent, j’arrondis en dessous, puis je donne les places restantes aux plus grands restes. Les pourcentages exacts sont dans la légende.',
    '« Rechargeable » réunit les hybrides qui se branchent, « hybride » celles qui ne se branchent pas. « Autre » réunit le gaz, l’hydrogène et les carburants inconnus.',
    'Paris, Lyon et Marseille réunissent leurs arrondissements.',
    'Une borne de recharge apparaît devant chaque voiture électrique. C’est un décor, pas une donnée.',
  ] : [
    'One parked car is worth one per cent. To land on exactly one hundred, I round down, then give the remaining spots to the largest remainders. Exact percentages are in the legend.',
    '“Plug-in” groups hybrids that can be charged, “hybrid” those that cannot. “Other” groups gas, hydrogen and unknown fuels.',
    'Paris, Lyon and Marseille include their districts.',
    'A charging point appears in front of each electric car. It is scenery, not data.',
  ],
  limites: fr ? [
    'Une voiture est comptée dans la commune de sa carte grise. Les flottes d’entreprise et de location gonflent donc quelques communes : le choix « Particuliers » les retire.',
    'Le parc est compté au 1er janvier. Pour les voitures, les chiffres sont définitifs jusqu’en 2023 et provisoires ensuite.',
    'Ce sont les voitures en circulation, pas les ventes : le parc change bien plus lentement que les immatriculations.',
    'Dans une petite commune, une seule voiture peut faire bouger le pourcentage.',
  ] : [
    'A car is counted in the town of its registration papers. Company and rental fleets therefore inflate a few towns: the “Private” choice leaves them out.',
    'Cars are counted on 1 January. Figures are final up to 2023 and provisional after that.',
    'These are cars on the road, not sales: the stock changes much more slowly than registrations.',
    'In a small town, a single car can move the percentage.',
  ],
  sources: [['https://www.data.gouv.fr/datasets/689c430e4bdb87869ae1fce7', fr ? 'Parc de véhicules routiers, SDES' : 'Road vehicle stock, SDES', fr ? 'licence ouverte' : 'open licence']],
});

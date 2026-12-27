// « Comment c'est fait » : la chaîne de données, les choix et les limites. Les chiffres viennent de donnees/infos.json.
import { donnees } from './donnees.js';
import { nombre } from '../commun/outils.js';
import { page } from '../commun/methode.js';

const SQL = `-- Combien de prénoms font la moitié
-- des naissances, chaque année ?
with classe as (
  select annee, naissances, total,
    row_number() over (
      partition by annee
      order by naissances desc
    ) as place,
    sum(naissances) over (
      partition by annee
      order by naissances desc
      rows unbounded preceding
    ) as cumul
  from prenoms_france
  join prenoms_annee using (annee)
)
select annee,
  min(place) filter (
    cumul >= total / 2
  ) as pour_la_moitie
from classe
group by annee;`;

export function methode(fr) {
  const i = donnees.infos, n = nombre;
  return page(fr, {
    chiffres: [[n(i.lignes), fr ? 'lignes lues' : 'rows read'], [n(i.prenoms), fr ? 'étoiles, une par prénom et par sexe' : 'stars, one per name and sex'], [n(i.naissances), fr ? 'naissances comptées' : 'births counted'], [String(i.controles), fr ? 'contrôles sur la base commune' : 'checks on the shared database']],
    etapes: fr ? [
      ['Récupérer', 'Les deux fichiers des prénoms de l’Insee, édition de juillet 2026 : France entière et départements.'],
      ['Transformer', 'DuckDB nettoie les noms, résume chaque prénom, mesure la variété et prépare la carte.'],
      ['Contrôler', 'Années manquantes, doublons, arrondis, écart entre la France et ses départements. Un seul échec bloque tout.'],
      ['Montrer', 'JavaScript et Three.js dessinent les cinq graphes dans le navigateur. Il n’y a pas de serveur.'],
    ] : [
      ['Collect', 'The two first-name files from Insee, July 2026 edition: all of France, and by department.'],
      ['Transform', 'DuckDB cleans the names, sums up each one, measures variety and prepares the map.'],
      ['Check', 'Missing years, duplicates, rounding, gap between France and its departments. A single failure stops everything.'],
      ['Show', 'JavaScript and Three.js draw the five charts in the browser. There is no server.'],
    ],
    sql: SQL,
    choix: fr ? [
      'La place d’une étoile suit une règle simple. Les années font le tour d’une horloge de 130 ans. L’angle est la moyenne circulaire des années d’un prénom, pondérée par sa part des naissances au carré. La distance au centre dit s’il est resté fidèle à une époque. La hauteur suit son meilleur rang.',
      'Les montagnes montrent les deux prénoms de fille et les deux prénoms de garçon les plus donnés de chaque décennie, ou les quatre premiers si tu choisis un seul sexe.',
      `Un prénom a sa carte de France à partir de ${n(i.seuil_carte)} naissances depuis ${i.debut}.`,
      'La courbe la plus proche se cherche parmi les prénoms entrés un jour dans les 260 premiers.',
    ] : [
      'A star’s place follows a simple rule. The years run around a 130-year clock. The angle is the circular mean of a name’s years, weighted by its squared share of births. The distance to the centre tells whether it stayed true to one era. The height follows its best rank.',
      'The mountains show the two most given girls’ names and the two most given boys’ names of each decade, or the top four if you pick one sex.',
      `A name gets its own map from ${n(i.seuil_carte)} births since ${i.debut}.`,
      'The closest curve is searched among names that once entered the top 260.',
    ],
    limites: fr ? [
      'L’Insee arrondit chaque effectif au multiple de 5 le plus proche. Un total est donc une somme d’arrondis.',
      'Un prénom absent une année a été donné 2 fois ou moins cette année-là. Il en manque donc davantage dans les fichiers des départements.',
      'Le fichier compte les personnes nées en France, selon le premier prénom de l’état civil. Mayotte y entre en 2012.',
      'Kévin et Kevin sont deux prénoms différents dans le fichier : ils ont donc chacun leur étoile.',
    ] : [
      'Insee rounds every count to the nearest multiple of 5, so a total is a sum of rounded figures.',
      'A name missing in a given year was given twice or less that year. More names are therefore missing in the files by department.',
      'The file counts people born in France, by the first of their registered names. Mayotte joins in 2012.',
      'Kévin and Kevin are two different names in the file, so each has its own star.',
    ],
    sources: [['https://www.insee.fr/fr/statistiques/8595130?sommaire=8595113', fr ? 'Fichier des prénoms, Insee' : 'First names file, Insee', fr ? 'licence ouverte' : 'open licence']],
  });
}

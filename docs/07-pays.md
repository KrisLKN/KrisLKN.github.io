# 7. Un pays, couche par couche

Chacun ira d'abord voir le sien. La page répond à « qu'est-ce qui s'est passé ici, depuis toujours ? ».

## Ce que l'on voit

Le pays se détache du sol : un bloc à sa forme, coupé net, avec 14 couches sur la tranche. Aujourd'hui est en haut, la naissance de la Terre en bas. Chaque couche a la matière de son époque.

On fait défiler les cartes. Le bloc se creuse, la Terre change autour de lui, et avant 7 millions d'années **il voyage avec les continents**.

L'épaisseur des couches ne suit pas les années : à l'échelle vraie, l'histoire écrite serait plus fine qu'un cheveu.

## Le film du pays

Le bouton « Regarder son histoire » lance un film calculé en direct (`#/pays/FR/film`). La caméra reste au-dessus du pays, la date avance, les frontières changent. En bas : l'État qui tenait ce sol, sa part, et qui le dirigeait. Le temps s'arrête sur une trentaine de moments : première trace humaine, nouveaux États, grands événements, naissance du pays, dirigeants, monuments, personnes.

On peut avancer moment par moment, tirer la règle, ou aller voir la même date sur la Terre entière.

## Ce que dit chaque carte

| Époque | Contenu | Source |
|---|---|---|
| Aujourd'hui | Population, espérance de vie, richesse, mortalité des enfants, en courbes | Gapminder |
| Depuis 3400 av. J.-C. | Les États, avec la part du territoire qu'ils ont tenue au plus | Cliopatria |
| Avant 1800 | Population estimée, quand elle existe | Maddison |
| Aujourd'hui | La naissance du pays, en une date | `naissance-des-pays.csv`, contrôlée avec Wikipédia |
| Depuis 3400 av. J.-C. | Ceux qui l'ont dirigé, et ceux qui dirigeaient l'État qui le tenait | Wikidata |
| Toutes | Ses grands moments, choisis pour lui | Wikidata |
| Toutes | Personnes nées ici, monuments | Wikidata |
| Premiers humains | La plus ancienne trace datée, le nombre de traces | p3k14c |
| Dinosaures | Les genres trouvés dans ce sol | Paleobiology Database |
| Temps profond | La latitude du sol, la part sous la mer | PALEOMAP |

Quand une source n'a rien, la carte le dit : « Aucun État n'est dessiné ici dans la source à cette époque. Cela ne veut pas dire que personne n'y vivait. »

## La méthode

1. La forme du pays est celle d'aujourd'hui (Natural Earth). On garde la partie principale : le plus grand morceau et ce qui est à moins de 15 degrés de lui. La Guyane ne fait donc pas partie du bloc de la France. C'est un choix.
2. Pour chaque date de Cliopatria, on compte les points de l'image des frontières qui tombent dans cette forme.
3. Un État est gardé s'il a tenu au moins 8 % du pays. C'est un choix.
4. Le voyage : on suit des points du pays dans le modèle PALEOMAP tous les 5 millions d'années, et on cherche la rotation qui les suit au mieux.

`outils/pays.py` écrit une fiche par pays : 205 en tout.

### Ses grands moments

Avant, chaque pays montrait les événements les plus connus du monde arrivés chez lui. 123 pays en avaient moins de trois. Maintenant, `outils/histoire.py` cherche pour chacun :

1. On prend 34 000 événements et anciens États de Wikidata : guerres, révolutions, coups d'État, traités, séismes, royaumes, colonies.
2. Un événement va au pays où il a eu lieu, puis aux pays qui y ont pris part. Un événement qui touche plus de douze pays est l'histoire du monde, pas celle d'un pays.
3. Chacun reçoit une note : sa célébrité, multipliée par un poids selon son genre. Une indépendance compte plus qu'une inondation. Ces poids sont un choix, écrits en haut du fichier.
4. On garde 54 moments au plus, pas plus de 14 du même genre ni de 13 de la même époque.

### Ceux qui l'ont dirigé

La question du film est simple : **qui était à la tête de l'État qui tenait ce sol ?** Trajan pour la Gaule en 100, Émile Loubet pour le Sénégal en 1900, Senghor en 1960.

1. On prend dans Wikidata les postes de chef d'État, de monarque et de chef de gouvernement, et ceux qui les ont tenus.
2. Chaque poste est relié à son État, puis l'État à celui de nos cartes.
3. `donnees/qui-dirige.csv` complète : une colonie a le chef de sa métropole, Charlemagne porte le titre de roi des Francs. `donnees/mandats-corriges.csv` écarte une erreur ou ajoute un règne, avec la raison.
4. Un poste trop vague (« roi », « président ») ne compte pas, sauf si le pays est écrit à côté. Un maire, un évêque ou une région d'aujourd'hui ne dirigent pas le pays.
5. Un mandat sans date de fin n'est gardé que s'il est le dernier.

Depuis l'an 1, quelqu'un est nommé pour 61 % des dates où un État est dessiné. Ailleurs, la ligne reste vide : la source n'a personne, on n'invente pas.

## Contrôles

- Aucune fiche n'est vide. Aucune couche ne finit avant d'avoir commencé.
- L'Australie avait disparu de la carte : deux formes portent son code, et la plus petite avait pris sa place. Elles sont maintenant réunies.

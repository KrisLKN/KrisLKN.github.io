# 13. Les décisions

## Déjà prises

| Décision | Pourquoi | Si on change d'avis |
|---|---|---|
| Une matière par époque | C'est l'identité du projet | Il faut refaire `matieres.js` et l'intérêt tombe |
| Pas de serveur | GitHub Pages est gratuit, rien à surveiller | Les comptes et les scores en ligne deviennent possibles, avec un coût |
| Pas de modèle de langue | Une réponse fausse coûte plus cher que pas de réponse | Il ne ferait que reformuler un passage déjà trouvé |
| Pas de photo de personne connue | Droit à l'image | Portraits du Met, morts depuis plus d'un siècle |
| Pas de coupe franche dans le film | On ne perd jamais où l'on est | Le champ `raccord` accepte une nouvelle valeur |
| Frontières de Cliopatria seulement | Une seule source, une seule méthode, une seule licence | Comparer d'abord avec `historical-basemaps` |
| Français et anglais | Le portfolio est dans les deux langues | Chaque texte est écrit par paire dans le code |
| Pas d'assemblage | Le dossier s'ouvre tel quel | TypeScript et Vite, si le code devient trop gros |
| Un thème = un fichier CSV | On en ajoute un sans toucher au code | |
| Les noms restés après la fin d'un régime sont corrigés | Cliopatria garde « Second Empire » jusqu'en 1929 | Effacer la ligne dans `donnees/phases-corrigees.csv` |
| Les terres mal attribuées sont corrigées pays par pays | Dans le film d'un pays, une erreur de la source se voit tout de suite | Effacer la ligne dans `donnees/terres-corrigees.csv` |
| Les territoires disputés portent le nom employé par l'ONU | Sahara occidental, territoires palestiniens occupés : le site ne tranche pas | Changer le nom dans `donnees/noms-des-etats.csv` |
| Quand un pays et un voisin se partagent son sol, l'État du pays passe devant dès 15 % | La Grèce de 1834 tient moins de terres que l'Empire ottoman, mais c'est elle que l'on raconte | Le seuil est dans `outils/pays.py` |
| La naissance d'un pays est une seule date, écrite à la main | Wikidata en donne plusieurs, qui se contredisent. 190 dates sur 193 sont citées par l'article de Wikipédia du pays | `donnees/naissance-des-pays.csv` |
| Un lieu choisi à la main pour 170 événements | Une guerre se passe en beaucoup d'endroits | `donnees/lieux-des-evenements.csv` |
| La vie des gens se montre avec cent habitants, pas avec des courbes seules | « 39 habitants sur 100 » se comprend d'un coup d'œil | La courbe reste dessous |
| Les satellites sont à la bonne hauteur, mais placés au hasard sur leur orbite | Le catalogue GCAT est libre et ne donne pas leur place | CelesTrak la donne, mais n'écrit aucun droit de rediffusion |
| Les lampes sont des villes, pas une photo de nuit | Une photo de nuit montre l'argent autant que les gens | La NASA donne ses images libres de droits |

## Encore ouvertes

| Question | Pour l'instant |
|---|---|
| La voix | Non. Le son est là, coupé au départ |
| Le compte | Non. Tout reste sur l'appareil |
| Faire tourner les plaques entre deux reliefs anciens | L'image fond de l'un à l'autre. Seul le bloc d'un pays voyage vraiment |
| Les prochains thèmes | Écrire, se soigner, compter, manger, se battre, jouer au foot, construire haut, parler au loin |

# L'Afrique depuis toujours

![Le globe, l'Afrique en or](images/partage.jpg)

Le continent africain en 3D dans le navigateur, de sa naissance à aujourd'hui. Sans serveur, sans compte, en français et en anglais.

**[Voir le site](https://krislkn.github.io/afrique/)**

## Ce qu'on peut faire

- **Suivre l'histoire** : 54 moments, de la Pangée à 2026. Le globe montre les royaumes de l'époque et les liens avec le reste du monde.
- **Maîtriser un pays** : chacun des 54 pays, dans l'ordre. Avant, colonisé, libre, ses dirigeants, ses coups d'État, ses tournants.
- **Relever un défi** : cinq questions par pays. Quatre bonnes réponses, et son drapeau se plante sur le globe.
- **Placer les pays** : un jeu de carte.

## Ce qu'il y a dedans

| | |
|---|---|
| Moments du continent | 54 |
| Royaumes et empires | 78 |
| Liens avec le monde | 67 |
| Étapes de pays | 333 |
| Passages au pouvoir | 416 |
| Coups d'État, réussis ou ratés | 184 |
| Photos de lieux et d'objets | 383 |
| Portraits | 408 |

## Comment ça marche

- `js/globe.js` : le globe et l'Afrique en relief (Three.js et GLSL). Le continent bouge avec la dérive des plaques.
- `js/carte.js` : ce que montre la carte à une date, royaumes, colonies, drapeaux, liens.
- `js/app.js` : les écrans, les pays, les défis, le jeu.
- `donnees/` : le relief, les frontières et les textes, préparés avec Python.

## Ce qu'il faut savoir

- Les frontières des royaumes n'étaient pas des lignes. Les taches de couleur montrent leur cœur, pas une limite exacte.
- Les dates rondes des royaumes anciens sont des repères.
- Dans la liste des dirigeants, on trouve celui qui gouvernait vraiment : le président, ou le Premier ministre quand le chef de l'État n'a qu'un rôle d'honneur.

## Sources

Wikidata (CC0), Wikipédia pour la vérification, Natural Earth, ETOPO 2022 (NOAA), PALEOMAP PaleoDEMs (Scotese et Wright, 2018, CC BY 4.0), Blue Marble (NASA), SlaveVoyages, flag-icons (MIT), Three.js (MIT), Ojuju et Instrument Sans (SIL OFL). Les photos viennent de Wikimedia Commons : l'auteur et la licence de chacune sont écrits dans le site, page « Sources et photos ».

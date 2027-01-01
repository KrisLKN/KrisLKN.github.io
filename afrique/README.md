# L'Afrique depuis toujours

![Le globe, l'Afrique en or](images/partage.jpg)

Le continent africain en 3D dans le navigateur, de sa naissance à aujourd'hui. Sans serveur, sans compte, en français et en anglais.

**[Voir le site](https://krislkn.github.io/afrique/)**

## Ce qu'on peut faire

- **Suivre l'histoire** : 54 moments, de la Pangée à 2026. Le globe montre les royaumes de l'époque et les liens avec le reste du monde.
- **Découvrir un pays** : le film de son histoire, sa carte d'identité, ses dirigeants, ses stars, ses villes, ses peuples et ses langues, 17 thèmes qui bougent année par année, son équipe de foot, ses guerres.
- **Comprendre qui décide** : comment on vote, qui vote vraiment selon l'âge, la ville ou l'école, avec qui le pays s'entend et pourquoi il s'est fâché.
- **Voir les guerres** : 144 guerres, de l'Égypte ancienne à aujourd'hui, avec les armées sur le globe et les batailles une par une.
- **Regarder l'album** : animaux, monuments, cuisine… Chaque photo est rattachée à son pays.
- **Relever un défi** : cinq questions par pays. Quatre bonnes réponses, et son drapeau se plante sur le globe.
- **Comparer deux pays** : 17 thèmes face à face, de 1960 à 2024, leurs matchs de foot et leurs guerres communes.
- **Jouer avec la carte** : placer les 54 pays, puis les villes de chaque pays.

## Ce qu'il y a dedans

| | |
|---|---|
| Moments du continent | 54 |
| Royaumes et empires | 78 |
| Liens avec le monde | 67 |
| Étapes de pays | 333 |
| Passages au pouvoir | 416 |
| Coups d'État, réussis ou ratés | 184 |
| Guerres | 144 |
| Thèmes suivis année par année | 17 |
| Matchs des équipes nationales | tous, jusqu'à novembre 2026 |
| Photos de lieux et d'objets | 802 |
| Fiches de dirigeants | 381 |
| Villes placées sur le globe | 279 |
| Pages de détail en français : guerres, royaumes, villes, peuples | 667 |
| Encyclopédie | 37 920 pages reliées, dont 25 735 en français, et 3 061 avec une photo |
| Unesco, conflits, coutumes, langues, réfugiés | 5 bases de données |
| Règles de vote et qui décide | 54 pays, relus le 1er janvier 2027 |
| Alliances, ruptures, réconciliations | 209, chacune avec sa source |
| Qui vote, à qui on fait confiance | 42 pays, sondages de 2021 à 2025 |
| Votes à l'ONU | 54 pays, jusqu'en 2019 |
| Peuples | 202 |
| Langues, avec leur famille | 2 125 |
| Stars : sport, musique, cinéma, livres, sciences | 1 544 |
| Portraits | 1 115 |

## Comment ça marche

- `js/globe.js` : le globe et l'Afrique en relief (Three.js et GLSL). Le continent bouge avec la dérive des plaques.
- `js/carte.js` : ce que montre la carte à une date, royaumes, colonies, drapeaux, liens.
- `js/app.js` : les écrans du continent, les défis, le jeu, l'album.
- `js/pays.js` : l'accueil d'un pays, son film, ses thèmes, son équipe de foot.
- `js/gens.js` : les dirigeants et les stars. `js/guerres.js` et `js/fleches.js` : les guerres.
- `js/villes.js`, `js/peuples.js`, `js/semis.js` : les villes, les peuples, et un point par langue. `js/face.js` : deux pays face à face.
- `js/politique.js` : comment on vote, les alliances et les ruptures.
- `js/oeil.js` : la caméra, les gestes, les noms. `js/outils.js` : ce que tous partagent.
- `donnees/` : le relief, les frontières et les textes, préparés avec Python.

## Ce qu'il faut savoir

- Les frontières des royaumes n'étaient pas des lignes. Les taches de couleur montrent leur cœur, pas une limite exacte.
- Le Sahara occidental est montré à part, comme sur les cartes de l'ONU.
- Dans un sondage, on dit plus souvent avoir voté qu'on ne l'a fait. Les chiffres montrent ce que les gens déclarent.
- Les dates rondes des royaumes anciens sont des repères.
- Dans la liste des dirigeants, on trouve celui qui gouvernait vraiment : le président, ou le Premier ministre quand le chef de l'État n'a qu'un rôle d'honneur.

## Sources

Wikidata (CC0), Wikipédia (CC BY-SA 4.0), Banque mondiale (CC BY 4.0), GeoNames (CC BY 4.0), Glottolog 5.4 (CC BY 4.0), International football results (CC0), Natural Earth, ETOPO 2022 (NOAA), PALEOMAP PaleoDEMs (Scotese et Wright, 2018, CC BY 4.0), Blue Marble (NASA), SlaveVoyages, Afrobaromètre (rounds 9 et 10, www.afrobarometer.org), votes de l'Assemblée générale de l'ONU (Erik Voeten, paquet unvotes, MIT), flag-icons (MIT), Three.js (MIT), Ojuju et Instrument Sans (SIL OFL). Les photos viennent de Wikimedia Commons : l'auteur et la licence de chacune sont écrits dans le site, page « Sources et photos ».

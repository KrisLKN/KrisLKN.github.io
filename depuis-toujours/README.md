# Depuis toujours

![Une Terre en treize tranches, une matière par époque](images/partage.jpg)

La Terre à n'importe quelle date, de sa naissance à aujourd'hui, en 3D dans le navigateur. Sans serveur, sans compte.

**[Voir le site](https://krislkn.github.io/depuis-toujours/)** · **[Le plan complet du projet](https://github.com/KrisLKN/KrisLKN.github.io/tree/depuis-toujours)**

## Ce qu'on peut faire

- **Explorer** : tirer une règle du temps et voir la Terre à cette date. États, personnes, événements, monuments, villes, fossiles.
- **Un pays** : son sol découpé en 14 couches, une par époque. On descend, et le bloc voyage avec les continents.
- **Le film d'un pays** : deux minutes pour voir ses frontières changer, qui le tenait, qui le dirigeait, sa naissance et ses grands moments. Il y en a un pour chacun des 205 pays.
- **Un thème** : un sujet suivi étape par étape. Le premier est « Se déplacer », de la marche à la fusée.
- **La frise** : 5 400 ans d'États, comme un fleuve. La largeur d'un ruban suit la surface de l'État.
- **Le film** : 16 minutes, 13 chapitres, calculé en direct. On peut l'arrêter et tourner la Terre.
- **Le jeu** : dix questions, où, quand, qui.
- **Poser une question** : la réponse vient de Wikidata ou de Wikipédia, avec sa source. Sinon, le site dit « Je ne sais pas ».

En français et en anglais.

## Comment ça marche

```mermaid
flowchart LR
  A[Cliopatria, Wikidata, Scotese,<br>NOAA, Paleobiology Database…] -->|Python, DuckDB| B[images et fichiers compacts]
  C[13 fichiers JSON<br>un par chapitre du film] -->|film.py| D[film.json]
  T[un CSV par thème] -->|themes.py| B
  B --> E[Three.js et GLSL<br>dans le navigateur]
  D --> E
  Q[Wikidata et Wikipédia<br>en direct] --> E
```

- Le relief et les frontières sont rangés dans des images : la carte graphique lit une altitude ou un numéro d'État, pas une photo.
- Chaque point a une date de début et de fin. La carte graphique ne garde que ceux de la date affichée.
- Le film ne dépend que de l'instant. On peut donc avancer, reculer ou s'arrêter sans rien casser.
- Le site garde sur l'appareil ce qui a déjà été vu, et rouvre sans connexion.

| Fichier | Rôle |
|---|---|
| `js/app.js` | les écrans, les adresses, la langue |
| `js/moteur.js`, `js/matieres.js` | la Terre et ses 13 matières, en GLSL |
| `js/explorer.js`, `js/points.js`, `js/temps.js` | l'exploration, les couches de points, la règle du temps |
| `js/pays.js`, `js/bloc.js`, `js/recit.js` | le bloc de sol d'un pays, et son film |
| `js/vie.js`, `js/cent.js` | la vie des gens : le panneau et sa courbe, la scène aux cent habitants |
| `js/theme.js`, `js/objets.js` | les thèmes, et 47 objets construits par le code |
| `js/repondre.js` | le moteur de questions ; il tourne aussi dans Node, pour les essais |
| `donnees/` | tout ce que le site lit |
| `CREDITS.md` | les sources et leurs licences |

```bash
python -m http.server 8000     # puis ouvrir http://localhost:8000
```

Des adresses directes : `#/an/1492`, `#/pays/FR`, `#/pays/FR/film`, `#/theme/se-deplacer/7`, `#/frise`, `#chapitre-8`.

## Limites

- Les frontières anciennes sont des reconstitutions. Leurs dates peuvent être décalées de quelques années. 180 terres données au mauvais État par la source ont été corrigées, et les territoires disputés portent le nom employé par l'ONU.
- Les personnes et les événements viennent de Wikidata : l'Europe et l'époque récente y sont mieux couvertes.
- La forme des continents avant 540 millions d'années est inventée.
- Les glaces, les champs et les trajets du film sont dessinés à la main.
- Le catalogue des satellites donne leur hauteur et leur inclinaison, pas leur place sur l'orbite : elle est tirée au hasard.
- Les textes ont été vérifiés dans des sources, mais pas encore relus par une autre personne.

Un projet de Kris Lokoun, étudiant en BUT Science des Données à l'IUT de Lille.

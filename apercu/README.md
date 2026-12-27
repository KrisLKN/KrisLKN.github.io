# Depuis toujours

![Une Terre en treize tranches, une matière par époque](images/partage.jpg)

L'histoire du monde en 3D, de la naissance de la Terre à aujourd'hui. Un film de 16 minutes, calculé en direct par le navigateur : 13 chapitres, 99 plans, et une planète qui change de matière à chaque époque. On peut l'arrêter et la faire tourner à tout moment.

**[Voir la maquette](https://krislkn.github.io/depuis-toujours/)** · **[Lire le plan complet du projet](https://github.com/KrisLKN/KrisLKN.github.io/tree/depuis-toujours)**

C'est une maquette de travail : les textes sont encore en relecture, il n'y a pas de son.

## Comment ça marche

```mermaid
flowchart LR
  A[Cliopatria, Scotese,<br>NOAA, GeoNames, GCAT] -->|Python| B[images et points compacts]
  C[13 fichiers JSON<br>un par chapitre] -->|film.py| D[film.json]
  B --> E[Three.js et GLSL<br>dans le navigateur]
  D --> E
```

- Le film est une suite de plans écrits dans des fichiers texte : caméra, durée, date, phrase, lieux, objet.
- L'image ne dépend que de l'instant. On peut donc avancer, reculer ou s'arrêter sans rien casser.
- Le relief et les frontières sont rangés dans des images : la carte graphique lit une altitude ou un numéro d'État, pas une photo.

| Fichier | Rôle |
|---|---|
| `film.js` | le temps, la caméra, les gestes, les chapitres |
| `matieres.js` | les 13 matières de la Terre, en GLSL |
| `objets.js` | 33 objets en 3D, construits par le code |
| `donnees/` | relief, côtes, frontières, villes et satellites |
| `CREDITS.md` | les sources et leurs licences |

```bash
python -m http.server 8000     # puis ouvrir http://localhost:8000
```

`#chapitre-8` ouvre un chapitre, `#plan-08-6` ouvre un plan.

## Limites

- Les frontières anciennes sont des reconstitutions.
- La forme des continents avant 540 millions d'années est inventée.
- Les glaces, les champs et les trajets sont dessinés à la main.
- Le catalogue des satellites donne leur hauteur et leur inclinaison, pas leur place sur l'orbite : elle est tirée au hasard.

Un projet de Kris Lokoun, étudiant en BUT Science des Données à l'IUT de Lille.

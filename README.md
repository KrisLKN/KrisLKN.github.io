# Depuis toujours : le projet

![Les treize matières de la Terre, une par époque](docs/images/matieres.jpg)

L'histoire du monde en 3D, dans le navigateur, sans serveur. Cette branche contient le plan, les données et les outils. Le site est dans le dossier [`depuis-toujours/`](https://github.com/KrisLKN/KrisLKN.github.io/tree/main/depuis-toujours) de la branche `main`.

**[Voir le site](https://krislkn.github.io/depuis-toujours/)**

## Ce qu'il y a ici

| Dossier | Contenu |
|---|---|
| `docs/` | La vision, le parcours, la scène 3D, les données, les questions, les contrôles et les décisions |
| `cinematique/` | Chaque plan du film : caméra, durée, date, texte français et anglais |
| `donnees/` | 27 sources avec leur licence, 103 repères avec leur source |
| `questions/` | 47 tournures, 218 questions de test |
| `outils/` | Les programmes Python et Node : récupérer, préparer, dessiner, contrôler |
| `apercu/` | La maquette du film |

## Lancer

```bash
git clone --single-branch -b depuis-toujours https://github.com/KrisLKN/KrisLKN.github.io.git depuis-toujours
cd depuis-toujours
python -m http.server 8000 -d apercu     # puis ouvrir http://localhost:8000
python outils/verifier_plan.py           # contrôle le plan, les images et les questions
```

Il faut Python 3.12 et Node 20 ou plus. Les données reçues sont sur la branche `monde-data`.

Un projet de Kris Lokoun, étudiant en BUT Science des Données à l'IUT de Lille.

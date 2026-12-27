# Depuis toujours : le projet

![Les treize matières de la Terre, une par époque](docs/images/matieres.jpg)

L'histoire du monde en 3D, dans le navigateur, sans serveur. Cette branche contient le plan, les textes, les corrections et les outils. Le site est dans le dossier [`depuis-toujours/`](https://github.com/KrisLKN/KrisLKN.github.io/tree/main/depuis-toujours) de la branche `main`.

**[Voir le site](https://krislkn.github.io/depuis-toujours/)**

## Ce qu'il y a ici

| Dossier | Contenu |
|---|---|
| `docs/` | La vision, le parcours, la scène 3D, les données, les questions, les contrôles et les décisions |
| `cinematique/` | Chaque plan du film : caméra, durée, date, texte français et anglais |
| `donnees/` | Les sources avec leur licence, 103 repères avec leur source, et les corrections faites à la main : noms des États, terres données au mauvais État, naissance des pays, dirigeants, lieux des événements, noms des villes |
| `themes/` | Les thèmes, un fichier CSV chacun, avec la source de chaque étape |
| `questions/` | 47 tournures, 218 questions de test |
| `outils/` | Les programmes Python et Node : récupérer, préparer, dessiner, contrôler |

## Lancer

```bash
git clone --single-branch -b depuis-toujours https://github.com/KrisLKN/KrisLKN.github.io.git plan
cd plan
python outils/verifier_plan.py      # contrôle le plan, les images et les questions
python outils/themes.py             # vérifie et prépare les thèmes
```

Les programmes écrivent dans `site/donnees/` : pour les lancer tous, copier d'abord le dossier `depuis-toujours/` de `main` dans `site/`. Il faut Python 3.12 et Node 20 ou plus. Les données reçues sont sur la branche `monde-data`.

## Ajouter un thème

Une ligne dans `themes/themes.csv`, un fichier `themes/<nom>.csv` avec une étape par ligne (date, lieu, texte, mesure, source), puis `python outils/themes.py`.

Un projet de Kris Lokoun, étudiant en BUT Science des Données à l'IUT de Lille.

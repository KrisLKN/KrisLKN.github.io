# 10. La technique

## Les choix

| Sujet | Choix | Pourquoi |
|---|---|---|
| Site | Modules JavaScript, sans assemblage | On ouvre le dossier, ça marche. Rien à installer, rien à compiler |
| 3D | Three.js 0.188, version réduite aux morceaux utiles | 13 matières écrites en GLSL |
| Interface | HTML et CSS, sans cadre | Un seul écran, peu d'états |
| Données | Python 3.12, DuckDB, shapely | |
| Contrôles | Playwright et Python | |
| Mise en ligne | GitHub Pages | Gratuit, sans serveur |
| Suivi des visiteurs | Aucun | Rien à demander, rien à cacher |

Le code est en français : noms de fichiers, de fonctions et de variables.

## Les dossiers

```
├── cinematique/   les 13 chapitres du film, plan par plan
├── docs/          ce plan
├── donnees/       sources, repères, corrections faites à la main
├── themes/        un fichier CSV par thème
├── questions/     tournures et jeu de test
└── outils/        récupérer, préparer, contrôler
```

Le site lui-même est sur la branche `main`, dans `depuis-toujours/`.

## La règle d'or

**L'écran ne dépend que de l'instant et des choix.** Chaque écran est un module qui rend l'état de la Terre à montrer : l'œil, le relief, les frontières, la matière. Une seule boucle dessine. Passer d'un écran à l'autre, c'est fondre deux états.

C'est ce qui permet de tirer le temps dans les deux sens, de partager une adresse et de prendre une photo de contrôle à n'importe quel moment.

## Les fichiers servis

| Fichier | Quand | Poids |
|---|---|---|
| `film.json`, relief de départ | À l'ouverture | 1 Mo environ |
| `etats/e_<date>.webp` : un numéro d'État par point | Quand la règle passe sur cette date | 20 Ko |
| `gens_*`, `faits_*`, `monuments_*` : noms et dates d'un côté, textes par langue de l'autre | Quand la couche est allumée à cette époque | 20 à 730 Ko |
| `pays/<CODE>.json` | À l'ouverture du pays | 17 Ko |
| `villes_europe.json`, `fossiles.json`, `traces.json` | À la demande | 160 à 900 Ko |

Chaque adresse porte un numéro de version : l'appareil ne garde pas un vieux fichier.

## Ce qui part à l'extérieur

Quand on pose une question, ses mots partent à `wikidata.org` et à Wikipédia. Rien d'autre ne sort de l'appareil. La page le dit.

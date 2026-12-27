# La France en relief

Cinq projets en 3D avec des données publiques françaises, une seule base et les mêmes contrôles.

| Projet | La forme | Les données | Lignes lues |
|---|---|---|---|
| [La galaxie des prénoms](prenoms/) | une étoile par prénom, plus des montagnes, des bulles, une carte et une course | Insee, 1900-2025, France et départements | 4 694 185 |
| [La spirale du climat](climat/) | un escalier, une marche par année | Météo-France, 1951-2026, 5 182 stations | 2 127 349 |
| [Le vase des âges](ages/) | la pyramide des âges tournée comme un vase | Insee, 1901-2026, départements depuis 1975 | 235 680 |
| [La vague électrique](voitures/) | un parking de cent voitures | SDES, 2011-2026, 34 871 communes | 2 128 015 |
| [Le relief du chômage](chomage/) | un massif, une ligne par département | Insee, 1982-2026, tous les trimestres | 19 945 |

Tout est en français et en anglais, sur téléphone et sur ordinateur, sans serveur.

## Du fichier public au site

```mermaid
flowchart LR
  A[Insee, Météo-France,<br>SDES, IGN] -->|recuperer.py| B[fichiers compacts<br>Parquet, Excel, XML, zip]
  B -->|construire.py| C[(une base DuckDB)]
  C -->|sql/90_controles.sql| D{19 contrôles}
  D -->|un seul échec| E[rien n'est écrit]
  D -->|tout est bon| F[données des cinq sites<br>JSON et texte]
  F --> G[Three.js dans le navigateur]
```

1. `pipeline/recuperer.py` télécharge les fichiers publics sans changer un chiffre.
2. `pipeline/construire.py` les charge dans une base DuckDB, lance les requêtes de `pipeline/sql/`, puis les contrôles.
3. Si tout est bon, il écrit les données de chaque site dans `<projet>/donnees/`.

```bash
cd pipeline
pip install -r requirements.txt
python recuperer.py            # environ 5 minutes, télécharge dans sortie/
python construire.py sortie    # environ 20 secondes
cd .. && npm run verifier      # compare les fichiers écrits aux chiffres publiés
```

Le téléchargement tourne aussi sur GitHub, lancé à la main : la tâche est sur la branche [`france-atelier`](https://github.com/KrisLKN/KrisLKN.github.io/tree/france-atelier), les fichiers récupérés sont sur [`france-data`](https://github.com/KrisLKN/KrisLKN.github.io/tree/france-data).

## La base

| Table | Une ligne = |
|---|---|
| `departements` | un département, sa préfecture et sa position |
| `prenoms_france`, `prenoms_departement` | un prénom, un sexe, une année (et un département) |
| `temperatures_mois`, `climat`, `climat_jours` | un mois par station, une année par département |
| `stations` | la station météo retenue pour un département |
| `ages_france`, `ages_departement` | une année, un sexe, un âge (et un département) |
| `voitures`, `communes` | une commune, une année, une énergie, un type d'utilisateur |
| `chomage` | un trimestre, une zone |

Les choix et les limites de chaque sujet sont écrits dans chaque projet, sous « Comment c'est fait ».

## Le code

- `commun/` : le moteur partagé. `scene.js` (rendu, caméra, gestes, étiquettes), `application.js` (textes, frise, recherche, adresses, partage), `carte.js` (la France en relief), `territoires.js` (départements et villes).
- Un dossier par projet : `app.js` dit ce qu'on montre et ce qu'on en dit, un fichier dessine la forme, `textes.js` garde les deux langues, `methode.js` explique.
- `tests/verifier.mjs` : 35 vérifications sur les fichiers publiés.

JavaScript sans bibliothèque d'interface, Three.js pour la 3D, Python et DuckDB pour les données.

## Sources et licences

Voir [LICENCES.md](LICENCES.md). Données sous licence ouverte : Insee, Météo-France, SDES (ministère de la Transition écologique), IGN et Etalab.

Un projet de Kris Lokoun, étudiant en BUT Science des Données à l'IUT de Lille.

# 6. Les données

La liste complète, avec licences et adresses, est dans `donnees/sources.csv`. Tous les nombres ci-dessous ont été comptés dans les fichiers le 27 décembre 2026.

## Trois règles

1. **Pas de licence lisible, pas de donnée.** `outils/recuperer.py` refuse un fichier dont la licence manque, interdit la vente ou interdit la modification.
2. **Un chiffre affiché sort d'un fichier.** Jamais de la mémoire d'un modèle, jamais d'un calcul caché.
3. **Le doute se voit.** Une estimation s'écrit « environ », une reconstitution s'appelle « reconstitution ».

## Ce qui est déjà là

Tout est rangé sur la branche `monde-data` du dépôt `KrisLKN/krislkn.github.io`. Elle ne touche pas au site.

```bash
git clone --depth 1 --branch monde-data https://github.com/KrisLKN/krislkn.github.io donnees/recu
```

| Fichier | Contenu |
|---|---|
| `frontieres_cliopatria.zip` | États et frontières, de 3400 av. J.-C. à 2024 |
| `fresque/` | Relief d'aujourd'hui et relief ancien, déjà codés en images |
| `positions_anciennes.npz`, `positions_tres_anciennes.npz` | Place de chaque point de la Terre, tous les 5 millions d'années |
| `fossiles_*.parquet` | Découvertes et genres |
| `carbone_dates.parquet` | Dates au carbone 14 |
| `wd_personnes.parquet`, `wd_metiers.parquet` | Personnes et métiers |
| `wd_evenements.parquet`, `wd_oeuvres.parquet`, `wd_etats.parquet` | Événements, œuvres, États disparus |
| `richesse_mpd2023_web.xlsx` | Revenu et population depuis l'an 1 |
| `pays_*.csv` | Gapminder |
| `vie/` | Banque mondiale, PNUD, Our World in Data : la vie des gens |
| `langues_*.parquet`, `lieux_villes.parquet` | Langues, villes |
| `gcat_*.tsv.gz` | Satellites et lancements, catalogue GCAT |
| `questions_verifiees.csv`, `reperes_lus.csv` | Contrôles du jeu de test et des repères |
| `journal.json` | Ce que chaque téléchargement a reçu, et ses erreurs |

## La chaîne

```
donnees/recu  →  Python et DuckDB  →  fichiers compacts  →  site
 (fichiers reçus)    (nettoyage, contrôles)     (JSON, images)
```

- Un programme par source, dans `outils/`. Il se relance sans casser ce qui existe.
- Chaque programme finit par des contrôles : nombre de lignes, bornes, doublons. Un contrôle raté arrête tout.
- On n'écrit jamais dans les fichiers reçus.

## Le modèle

Une seule idée tient tout : **chaque chose a un lieu et une durée.** Le globe filtre sur les deux.

### `lieu`
| Champ | Type | Exemple |
|---|---|---|
| id | texte | `Q90` |
| nom_fr, nom_en | texte | Paris |
| latitude, longitude | nombre | 48,857 ; 2,352 |
| pays | code ISO | FR |

### `entite` : une personne, un événement, une œuvre, un État, un fossile
| Champ | Type | Règle |
|---|---|---|
| id | texte | Identifiant Wikidata, sinon préfixe de la source |
| genre | liste | `personne`, `evenement`, `oeuvre`, `etat`, `fossile`, `trace` |
| nom_fr, nom_en | texte | Jamais vide |
| debut, fin | entier | Année. Négatif avant notre ère, **pas d'année zéro** |
| precision | liste | `jour`, `annee`, `decennie`, `siecle`, `millenaire`, `million` |
| lieu | id | Peut manquer, et alors la chose n'est pas sur le globe |
| poids | entier | Nombre de langues de Wikipédia. Sert à choisir quoi montrer en premier |
| phrase_fr, phrase_en | texte | Une phrase, écrite par nous |
| source | texte | Une ligne de `sources.csv` |

### `fait` : ce qui répond aux questions
| Champ | Exemple |
|---|---|
| sujet | `Q90` |
| relation | `capitale`, voir `questions/relations.csv` |
| valeur | `Q142` ou `1889` ou `330` |
| unite | `m`, `km2`, vide |
| debut, fin | Quand le fait est vrai |
| source | `personnes` |

## Les pièges, un par source

Chacun a été rencontré dans les vrais fichiers.

### Cliopatria
- **Les ensembles.** « (Roman Empire) » entre parenthèses est un groupe, « Roman Empire » son membre. Garder l'un ou l'autre, jamais les deux : sinon les surfaces doublent.
- **Le début est presque vide.** 1 État en 3300 av. J.-C., 7 en 1200 av. J.-C., 43 en 500 av. J.-C. L'absence de couleur ne veut pas dire que personne n'y vit. Le site doit l'écrire.
- **Un point ne suffit pas.** Le point exact d'Istanbul tombe dans l'eau et ne rend qu'une seule ligne, fausse. Prendre plusieurs points par pays, dans les terres.
- **Des lignes très courtes.** Paris passe un an sous le « Grand Duchy of Berg ». Seuil choisi : on masque une couche de moins de 3 ans, sauf entre 1789 et 1815 et entre 1939 et 1945.
- **Les noms sont en anglais.** La colonne `Wikipedia` donne l'article anglais, donc le nom français par Wikidata.
- 11 formes sur 14 108 sont à réparer avant tout calcul de surface.
- **Des ensembles sans membre.** « (Roman Empire) » de 299 à 393 n'a pour membres que des personnes : Dioclétien, Maximien. Un ensemble est gardé quand 40 % de ses terres ne sont à personne d'autre.
- **Des terres au mauvais État.** L'Islande au Danemark jusqu'en 2024, la Tchécoslovaquie à l'URSS de 1969 à 1990, la Syrie à l'« Afrique britannique ». `donnees/terres-corrigees.csv` rend ces terres à leur État, une ligne par correction, avec la raison : 180 lignes.
- **Des indépendances en retard.** Beaucoup sont notées un à trois ans trop tard. Elles suivent maintenant `donnees/naissance-des-pays.csv`.
- **Des noms échangés.** De 1895 à 1897, l'Iran et les Indes néerlandaises ont le nom l'un de l'autre. `donnees/phases-corrigees.csv` : 56 lignes.

### Wikidata
- **Les noms propres manquent en français.** Pour beaucoup de personnes, le nom est rangé sous l'étiquette `mul` (toutes langues). Lire `fr`, puis `mul`, puis `en`.
- **Un même élément revient plusieurs fois** quand il a deux dates ou deux lieux. Garder le rang préféré.
- **La liste d'événements contient des intrus** (« philosophie », « football », pages internes). Filtrer sur la présence d'une date et d'un lieu : il en reste 1 820.
- **Le service refuse les demandes rapprochées.** Attendre au moins une minute entre deux grandes demandes.
- **Peu de choses avant 1500** : 497 personnes avant notre ère sur 19 721 datées. C'est un défaut de la source, pas de l'histoire. Le film et les fiches écrites à la main compensent.

### Relief ancien
- Les cartes sont en paliers : une côte peut faire des marches. On adoucit d'un cran.
- Un lieu d'aujourd'hui n'est pas à sa place d'alors. Il y a 230 millions d'années, Ischigualasto est à 45° sud et 34° ouest, pas à 30° sud et 68° ouest. Toujours passer par les fichiers de positions.

### Carbone 14
- Un âge au carbone 14 n'est pas une année. Il doit être calibré (courbe IntCal20) avant d'aller sur la frise.
- 80 % des dates viennent d'Europe et d'Amérique du Nord. Le vide ailleurs montre où l'on a fouillé, pas où l'on a vécu. **Le site doit l'écrire.**

### Maddison
- La population est en milliers.
- Beaucoup de cases vides avant 1820. Ne jamais relier deux points séparés de plus de 100 ans par un trait plein.

### La vie des gens
- L'indice de Gini de Gapminder remonte à 1800, mais il est calculé par un modèle et va jusqu'à des prévisions. On prend les enquêtes de la Banque mondiale, une par une.
- Certaines enquêtes mesurent ce que les gens gagnent, d'autres ce qu'ils dépensent. Les deux ne se comparent pas : un pays garde une seule sorte, celle de l'enquête la plus récente.
- Deux enquêtes ne sont reliées par un trait que si la Banque mondiale les juge comparables.
- Un CO₂ de zéro exact veut dire « pas de chiffre » : le Kosovo ne passe pas de rien à 2,7 tonnes en un an.
- Koweït, 1991 : 365 tonnes par habitant. Ce n'est pas une erreur, la source compte les puits de pétrole en feu.

## Ce qu'il ne faut pas utiliser

| Source | Pourquoi |
|---|---|
| HYDE 3.3 | Aucune licence trouvée sur les pages consultées |
| Reba et al., villes anciennes | Licence absente sur les fichiers, même si l'article est libre |
| A Brief History of Human Time | Le site refuse les programmes. À télécharger à la main, après avoir lu la licence |
| historical-basemaps | Licence GPL, et travail en cours selon ses auteurs. Seulement pour comparer |
| Photos de personnes connues | Droit à l'image et droit d'auteur |

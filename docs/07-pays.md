# 7. Un pays, couche par couche

C'est la page que chacun ira voir en premier : la sienne. Elle répond à « qu'est-ce qui s'est passé ici, depuis toujours ? ».

## Ce que l'on voit

La caméra descend sur le pays. Le sol se fend autour de sa frontière, et une **carotte** monte : un bloc à la forme du pays, coupé net, dont la tranche montre les époques empilées. Le sous-sol en bas, aujourd'hui en haut.

- Chaque couche a **la matière de son époque** : ardoise en bas, argile au milieu, points de couleur en haut.
- L'épaisseur ne suit pas les années. Avec une échelle vraie, l'histoire écrite serait plus fine qu'un cheveu. L'épaisseur est choisie, et **l'échelle est écrite à côté**.
- On fait défiler du doigt. La couche en face du regard sort un peu du bloc, sa date et sa phrase apparaissent.
- Un bouton « Voir ce moment sur la Terre » ramène au globe à cette date.

## Les couches, de bas en haut

| Couche | Ce qu'elle dit | Source | Quand il n'y a rien |
|---|---|---|---|
| **La dérive** | Où était ce pays il y a 540, 300, 150 et 66 millions d'années | `positions_*` | « Cette terre n'existait pas encore » |
| **Les fossiles** | Les dinosaures et reptiles trouvés ici | Paleobiology Database | « Aucune découverte dans notre source » |
| **La glace** | Sous la glace il y a 21 000 ans, ou pas | PaleoMIST | |
| **Les premières traces** | Les plus vieilles dates au carbone 14, calibrées | p3k14c | « Aucune date dans notre source » |
| **Les États** | Qui a tenu cette terre, siècle par siècle | Cliopatria | « Aucun État dans notre source avant … » |
| **Les gens** | La population, puis la vie : revenu, espérance de vie | Maddison, Gapminder | |
| **Les noms** | Les personnes nées ici les plus connues, une par siècle si possible | Wikidata | |
| **Les œuvres** | Ce qui a été fait ici | Wikidata | |
| **Aujourd'hui** | Capitale, langues, monnaie, villes de nuit | Wikidata, Glottolog, GeoNames | |

Les phrases « Aucune … dans notre source » sont obligatoires. Une couche vide et muette laisse croire qu'il ne s'est rien passé.

## Les États : la méthode

1. Prendre 12 à 40 points dans les terres du pays, répartis selon sa taille. Le nombre est un choix.
2. Pour chaque point, lister les États de Cliopatria qui le contiennent, avec leurs dates.
3. Regrouper les lignes qui se suivent sous le même nom.
4. Garder pour chaque date l'État qui couvre le plus de points, et noter les autres.
5. Masquer les couches de moins de 3 ans, sauf entre 1789 et 1815 et entre 1939 et 1945.
6. Traduire les noms par l'article Wikipédia.
7. Une personne relit la liste des pays les plus visités.

`donnees/exemple-carottes.csv` donne le résultat brut pour un seul point dans sept villes : 26 lignes pour Paris, 52 pour Bagdad. **Il contient des erreurs, et c'est utile** : la République arabe unie y dure de 1958 à 2013, alors que l'Égypte a quitté ce nom en 1971. On y voit pourquoi il faut les étapes 4 à 7.

## Les phrases

Une par couche, deux lignes au plus, au présent.

> **Du XVIe siècle à 1798**, Le Caire fait partie de l'Empire ottoman.

- **Les dates de Cliopatria sont des pas, pas des dates exactes.** Le fichier dit 1519 pour une conquête de 1517. On écrit donc le siècle, sauf si un repère vérifié donne l'année.
- On écrit « fait partie de », pas « appartient à ».
- Une conquête s'appelle une conquête. Une colonie s'appelle une colonie.
- On n'écrit pas « découverte » pour une terre habitée.

## La fiche courte, sur téléphone

```
┌──────────────────────────────┐
│ ←  Sénégal                   │
│                              │
│        ┌────────┐            │  La carotte, en 3D,
│        │ ░░░░░░ │ ◄ 1960     │  prend 60 % de l'écran
│        │ ▓▓▓▓▓▓ │            │
│        │ ▒▒▒▒▒▒ │            │
│        │ ██████ │            │
│        └────────┘            │
│ Depuis 1960                  │
│ Le Sénégal est indépendant.  │
│ Voir ce moment sur la Terre  │
└──────────────────────────────┘
```

## Contrôles

- Les 193 pays membres de l'ONU ont une page, et aucune n'est vide.
- Aucune couche ne finit avant d'avoir commencé. Deux couches d'États ne se chevauchent pas.
- La France, l'Égypte, la Chine, le Sénégal, le Mexique et l'Inde sont relus à la main avant la mise en ligne.
- Un pays s'ouvre en moins de 3 secondes sur une connexion 4G.

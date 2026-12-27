# 2. Parcours

Un seul écran, toujours le même : la Terre, la frise en bas, la barre de question en haut. Tout le reste vient se poser dessus et s'en va.

## L'écran, sur téléphone

```
┌──────────────────────────────┐
│ Un pays, une date, une question…  │  ← toujours là, 48 px de haut
│                              │
│                              │
│            ( Terre )         │  ← 60 % de la hauteur au moins
│                              │
│                              │
│  En 1492                     │  ← la date, écrite en grand
│  Christophe Colomb atteint   │  ← une phrase, jamais plus de deux lignes
│  les Bahamas.                │
│                              │
│ ▶  ──●──────────────────     │  ← la frise, avec les 13 chapitres
│ Frontières ▾     Tous les calques │
└──────────────────────────────┘
```

Sur ordinateur, la Terre prend tout l'écran. La barre de question est à gauche en haut, la phrase à gauche en bas, la frise sur toute la largeur.

## Les écrans

### Entrée
- La Terre d'aujourd'hui, de nuit, tourne lentement. La frise est au bout, à droite.
- Le titre « Depuis toujours », la barre de question, et un bouton « Regarder l'histoire du monde ».
- Sous la barre, trois exemples à toucher, tirés au sort parmi vingt : « La Terre au temps des dinosaures », « L'Égypte, couche par couche », « Qui a inventé l'imprimerie ? ».
- Rien d'autre. Pas de visite guidée, pas de fenêtre à fermer.

### Film
- Le texte est en bas, une phrase à la fois. Les noms de lieux sont écrits sur la Terre.
- Boutons : pause, chapitre précédent, chapitre suivant, vitesse (1 ou 1,5).
- **Toucher la Terre met le film en pause et donne la main**, à la date où l'on est. Une pastille « Reprendre le film » apparaît. C'est la transition la plus importante du projet : regarder et explorer sont le même endroit.

### Explorer
- La frise se tire au doigt. Un cran la fait passer d'un repère à l'autre.
- Un seul calque principal à la fois : Frontières, Villes, Personnes, Événements, Œuvres, Langues, Population. Les autres restent visibles, très discrets.
- Toucher la Terre ouvre une fiche courte : le lieu, ce qui s'y trouvait à cette date, et « Voir ce pays depuis toujours ».

### Pays
- Voir `docs/07-pays.md`.

### Réponse
```
┌──────────────────────────────┐
│ Qui a inventé l'imprimerie ? │
│                              │
│ Johannes Gutenberg met au    │  ← réponse courte
│ point l'imprimerie à caractères │
│ mobiles en Europe vers 1450. │
│ En Chine et en Corée, des    │  ← nuance, si elle compte
│ caractères mobiles existaient déjà. │
│                              │
│ Source : Wikidata, Wikipédia │  ← liens
│ [Voir en 1450] [Autre question] │
└──────────────────────────────┘
```
- Pendant ce temps, la Terre tourne vers le lieu et la frise glisse vers la date.
- Si le moteur n'est pas sûr, il le dit et propose les deux ou trois pages les plus proches.

### Jeu
- Voir `docs/09-questions.md`, partie « Jouer ».

### Frise 2D
- Voir `docs/08-frise-2d.md`.

## Les gestes

| Geste | Effet |
|---|---|
| Un doigt sur la Terre | La tourner |
| Deux doigts | S'approcher, s'éloigner, incliner |
| Un doigt sur la frise | Changer la date |
| Toucher un point | Ouvrir sa fiche |
| Toucher deux fois | S'approcher |
| Flèches gauche et droite | Repère précédent, repère suivant |
| Espace | Lire, mettre en pause |
| Barre oblique | Aller à la barre de question |
| Échap | Fermer ce qui est ouvert |

## Les adresses

Chaque état se partage par un lien.

| Adresse | Ouvre |
|---|---|
| `#/` | L'entrée |
| `#/an/1492` | La Terre à cette date |
| `#/an/-66000000` | Pareil, avant notre ère |
| `#/film/03` | Le chapitre 3 |
| `#/pays/FR` | La carotte de la France |
| `#/pays/FR/an/1200` | La même, arrêtée sur une couche |
| `#/question/qui-a-invente-l-imprimerie` | La question et sa réponse |
| `#/frise` | La grande frise 2D |

## Les cas à ne pas oublier

- **Chargement** : la Terre d'aujourd'hui s'affiche d'abord en basse définition. Jamais d'écran vide, jamais de roue qui tourne seule.
- **Sans réseau** : le film et les questions de premier niveau marchent encore, si la page a déjà été ouverte.
- **Mouvement réduit** : pas de caméra qui bouge. Le film devient une suite d'images fixes en fondu.
- **Rien trouvé** : « Je n'ai pas trouvé », puis une piste. Jamais une réponse approximative présentée comme sûre.
- **Vieux téléphone** : la finesse de la 3D baisse avant la vitesse. Les textes restent nets.

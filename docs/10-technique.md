# 10. La technique

## Les choix

| Sujet | Choix | Pourquoi |
|---|---|---|
| Langage | TypeScript, strict | Les plans, les faits et les textes ont une forme. Le compilateur la vérifie |
| Assemblage | Vite | Rapide, découpe par page, sort un dossier de fichiers simples |
| 3D | Three.js 0.188 | Déjà utilisé dans la maquette et dans mes autres projets |
| Interface | HTML, CSS, un peu de TypeScript. Pas de cadre | Un seul écran, peu d'états. Moins de poids, moins à apprendre |
| Données | Python 3.12, DuckDB | Déjà ma pile habituelle |
| Tests | Vitest pour le calcul, Playwright pour l'écran | |
| Mise en ligne | GitHub Pages, par une tâche GitHub | Gratuit, sans serveur |
| Suivi des visiteurs | Aucun | Rien à demander, rien à cacher |

Le code est en français, comme les autres projets : noms de fichiers, de fonctions et de variables. Pas d'accent dans les noms.

## Les dossiers

```
depuis-toujours/
├── apercu/            la maquette, référence visuelle. On ne la modifie pas : on la dépasse
├── cinematique/       les 13 chapitres, plan par plan
├── docs/              ce plan
├── donnees/           sources, repères, et les fichiers reçus (hors dépôt)
├── questions/         tournures et jeu de test
├── outils/            Python et Node : données, planche, contrôles
├── src/
│   ├── temps/         la frise, la date, la lecture du film
│   ├── terre/         globe, matières, caméra, calques, objets
│   ├── pays/          la carotte
│   ├── frise/         la grande frise 2D
│   ├── questions/     reconnaître, chercher, répondre
│   ├── jeu/
│   ├── donnees/       lecture des fichiers, un type par fichier
│   ├── textes/        fr.ts, en.ts
│   └── ecran/         ce qui se touche
├── tests/
└── public/donnees/    ce que le site lit
```

## La règle d'or

**L'écran est une fonction du temps et des choix.** Il y a un seul état :

```ts
type Etat = {
  mode: 'film' | 'explorer' | 'pays' | 'question' | 'frise' | 'jeu';
  annee: number;            // la date montrée
  oeil: Oeil;               // latitude, longitude, altitude, inclinaison, azimut
  calque: Calque;
  choisi?: string;          // l'entité ouverte
  langue: 'fr' | 'en';
};
dessiner(etat);             // ne lit que l'état, ne s'en souvient pas
```

La maquette marche déjà ainsi : `calculer(t)` donne tout ce qu'il faut voir à l'instant `t`. C'est ce qui permet de tirer la frise dans les deux sens, de partager un lien, et de prendre une photo de contrôle à n'importe quel moment.

## Les contrats entre les morceaux

| Morceau | Reçoit | Rend | Ne connaît pas |
|---|---|---|---|
| `terre` | un `Etat`, des données prêtes | une image | les questions, les textes |
| `questions` | un texte, une langue | une `Reponse` (voir `09-questions.md`) | la 3D |
| `temps` | les plans, une horloge | un `Etat` | la 3D |
| `donnees` | un nom de fichier | des objets typés | l'écran |

Un morceau ne lit jamais les fichiers internes d'un autre. Il passe par son `index.ts`.

## Les fichiers servis au site

| Fichier | Quand | Poids visé |
|---|---|---|
| `coeur.json` : pays, 104 repères, index des 300 noms les plus connus | Au départ | 150 Ko |
| `film/<chapitre>.json` et ses images | À l'approche du chapitre | 2 Mo |
| `index-noms.json` | Au premier appui dans la barre de question | 400 Ko |
| `faits/<00-ff>.json`, rangés par les deux derniers chiffres du sujet | À la demande | 20 Ko |
| `pays/<ISO>.json` | À l'ouverture du pays | 60 Ko |
| `personnes/<siècle>.json` | Quand la frise y passe | 80 Ko |

Budgets choisis. Un test échoue quand un fichier dépasse le double de son poids visé.

## Hors réseau

Un « service worker » garde le cœur, les polices et les chapitres déjà vus. L'écran dit ce qui manque : « Ce chapitre se charge avec du réseau ».

## Tous les téléphones

- Pas de WebGL 2 : on montre une image par plan, le texte et la frise. Rien n'est perdu de l'histoire.
- Téléphone lent : on baisse la définition, puis on retire les motifs fins, puis les objets. Jamais le texte.
- Écran de 320 à 2 560 pixels de large, dans les deux sens.
- Lecteur d'écran : la frise est une liste de repères, chaque plan est une phrase, chaque réponse est un texte.

## Ce qui part à l'extérieur

| Adresse | Quand | Ce que l'on envoie |
|---|---|---|
| `query.wikidata.org`, `www.wikidata.org` | Question sans réponse chez nous | Le sujet de la question |
| `fr.wikipedia.org`, `en.wikipedia.org` | Étage 4 | Les mots de la question |

Rien d'autre. Un interrupteur « Rester hors ligne » coupe les deux. La page « Comment c'est fait » le dit.

# 4. Cinématique

Ce document dit comment la caméra bouge, comment le texte arrive et comment une époque devient la suivante.

- Les plans eux-mêmes sont dans `cinematique/01-*.json` à `13-*.json`, au format décrit par `cinematique/schema.json`.
- `docs/03-chapitres.md` les montre sous forme de tableau. Ce fichier est fabriqué : on change le JSON, jamais le tableau.
- `apercu/` les joue pour de vrai. **C'est la référence visuelle.** Quand un texte de ce document et la maquette ne disent pas la même chose, la maquette a raison.

## Trois règles avant toutes les autres

1. **Un plan, une idée.** S'il faut deux phrases pour dire ce que montre un plan, il faut deux plans.
2. **Le regard d'abord, le texte ensuite.** Le texte arrive quand la caméra a fini l'essentiel de son mouvement, au moins 0,8 seconde après le début du plan.
3. **Un seul mouvement à la fois.** Si la caméra vole, la date avance peu. Si la date file, la caméra tourne à peine.

## Les dix mouvements

Les bornes ci-dessous sont celles du film tel qu'il est écrit.

Altitude : distance au sol, en kilomètres. Inclinaison : 0 = on regarde le centre de la Terre, 80 = on regarde l'horizon.

| Mouvement | Ce que fait la caméra | Durée | Altitude | Inclinaison | Quand | Jamais |
|---|---|---|---|---|---|---|
| `orbite` | Tourne lentement autour de la Terre entière | 7 à 10 s | 6 000 à 17 000 | 0 à 15 | Montrer un état du monde | Pour montrer un lieu |
| `plongee` | Descend vers un lieu, l'horizon apparaît à la fin | 7 à 10 s | 12 000 → 900 | 0 → 60 | Présenter un lieu | Trois fois de suite |
| `survol` | Suit la tête d'un trajet, ou longe une côte | 8 à 12 s | 700 à 13 000 | 5 à 60 | Suivre un voyage | Sans rien à suivre des yeux |
| `recul` | S'éloigne pour donner l'échelle | 8 à 9 s | 900 → 15 000 | 60 → 5 | Finir un chapitre, donner une étendue | Au début d'un chapitre |
| `arret` | Presque immobile, dérive de quelques degrés | 7 à 10 s | libre | libre | Faire filer la date, laisser un silence | Deux fois de suite |
| `grue` | Monte en gardant le même point au centre | 8 s | 1 100 → 13 000 | 60 → 5 | Passer du détail au contexte | Sans objet au premier plan |
| `traversee` | Vole d'un lieu à un autre en montant puis en descendant | 8 à 9 s | cloche | 30 → 55 | Relier deux événements | Pour moins de 1 500 km |
| `tranche` | La Terre s'ouvre, on voit les couches | 2 à 3 s | 500 à 8 000 | 70 | Ouvrir la page d'un pays | Dans le film |
| `envol` | Quitte la Terre, qui devient petite | 9 s | 1 500 → 150 000 | 0 | Lune, satellites | Ailleurs qu'aux chapitres 12 et 13 |
| `chute` | Suit un objet qui tombe ou qui part | 6 s | libre | libre | L'astéroïde | Plus d'une fois dans le film |

## Les courbes de vitesse

| Nom | Formule | Emploi |
|---|---|---|
| `douce` | `t*t*(3-2*t)` | Par défaut |
| `lente-fin` | `1-pow(1-t,3)` | Plongée, arrivée sur un lieu |
| `lente-debut` | `t*t*t` | Envol |
| `lineaire` | `t` | La date qui file |
| `ressort` | amorti critique, 0,45 s | Réponse à un geste, jamais dans le film |

## Le calcul d'un trajet

- **Position au-dessus du sol** : interpolation sur la sphère entre les deux points (grand cercle), jamais entre latitudes et longitudes.
- **Altitude** : interpolation du logarithme. Passer de 10 000 à 1 000 km doit sembler aussi rapide que de 1 000 à 100.
- **Orientation** : déduite du point visé, de l'inclinaison et de l'azimut. Pas de mélange de quaternions : l'horizon pencherait.
- **Trajet suivi** : avec `suivre`, le point visé est la tête du trajet. Le bateau, le train ou la caravane reste au centre, et c'est le monde qui défile.
- **Longs trajets** (`traversee`) : trajet de van Wijk et Nuij, « Smooth and efficient zooming and panning ». La caméra monte juste assez pour que la vitesse perçue reste constante. Réglage : ρ = 1,4.
- **Raccord** : le premier point d'un plan est le dernier du plan précédent. Sinon le plan porte `"raccord": "vol"`, et le moteur vole d'un lieu à l'autre en 1,9 seconde, sans texte. Il n'y a aucune coupe franche : la Terre tourne sous nos yeux, et on comprend où l'on va.
- **Arrivée** : dans une plongée, une traversée, une grue, un recul, une chute ou un envol, la caméra arrive aux trois quarts du plan. Le dernier quart est presque immobile, pour regarder.
- **Cadre** : l'angle de vue vaut 38 degrés sur le petit côté de l'écran. La Terre est décalée vers le haut sur téléphone, vers la droite sur ordinateur, pour laisser la place au texte.

## La date pendant un plan

- `annee` contient l'année de début et l'année de fin du plan. Les années avant notre ère sont négatives, sans année zéro : −44 est l'an 44 av. J.-C.
- La date écrite à l'écran s'arrondit selon l'époque : au million d'années avant −1 000 000, au millier d'années avant −12 000, à 50 ans avant −3 500, à 10 ans avant −1 000, à l'année ensuite. Ces paliers sont des choix.
- Écriture : « il y a 66 millions d'années », puis « vers 9 500 av. J.-C. », puis « en 1492 ». Jamais « −9500 » à l'écran.
- Quand une date est discutée, le texte dit « vers » ou « entre … et … ».

## Le texte dans l'image

| Règle | Valeur, choisie |
|---|---|
| Longueur d'une phrase | 90 caractères au plus, dans les deux langues |
| Durée d'un plan | 1,8 s au moins, plus 1 s pour 14 caractères |
| Texte visible en même temps | 1 phrase, et 3 noms de lieux au plus |
| Entrée | 0,45 s, fondu et montée de 8 px |
| Sortie | 0,3 s, fondu |
| Place | en bas à gauche, dans la zone libre de la frise |
| Contraste | 4,5 pour 1 au moins, vérifié sur l'image finale |

Le texte ne décrit pas ce que l'on voit. Il dit ce que l'image ne peut pas dire : une date, un nom, un nombre.

## Le dessin en 2D par-dessus la 3D

| Élément | Comment il arrive |
|---|---|
| **Nom de lieu** | Fondu, avec un point relié par un trait fin. Il s'efface à plus de 70 degrés du centre. |
| **Route** | Le trait se dessine dans le sens du voyage, en 60 % de la durée du plan. Un petit bateau ou une petite caravane en marque la tête. |
| **Front d'expansion** | Une tache d'encre qui gagne, avec un bord irrégulier. Jamais une flèche. |
| **Compteur** | Le nombre monte pendant 1,2 s puis s'arrête. Il est arrondi, et l'arrondi est écrit : « environ ». |
| **Petite courbe** | 160 × 48 px, sans axe, une valeur écrite au bout. |
| **Objet** | Un modèle en 3D posé sur la Terre, 40 à 90 px à l'écran. Un seul par plan. |

## Changer d'époque : les douze passages

La Terre ne disparaît jamais entre deux chapitres. Sa matière se transforme. Chaque passage dure 3,4 secondes. La caméra rejoint le départ du chapitre suivant pendant ce temps, et le titre du chapitre s'affiche en bas, dans les lettres de la nouvelle époque.

La maquette fait gagner la nouvelle matière par taches, de la même façon à chaque fois. Le tableau dit ce que chaque passage doit devenir dans le site final.

| De → vers | Ce que l'on voit | Comment le faire |
|---|---|---|
| 1 magma → 2 ardoise | La croûte refroidit et noircit, la mer se fige en pierre | L'émission tombe à 0, un bruit cellulaire dessine les dalles |
| 2 ardoise → 3 jungle | La pierre se fend, le vert pousse par les fentes | Le masque part des arêtes du même bruit |
| 3 jungle → 4 ocre | Flash blanc de l'impact, nuit, puis une torche éclaire une paroi | Exposition 1 → 12 → 0, puis lumière ponctuelle chaude |
| 4 ocre → 5 argile | La glace recule et laisse une terre humide | Le masque suit l'épaisseur de glace |
| 5 argile → 6 tablette | L'argile sèche, des signes s'y impriment | Déplacement de normales par la texture de signes |
| 6 tablette → 7 mosaïque | La terre cuite se casse en tesselles | Cellules de Voronoï, joints qui s'ouvrent de 0 à 8 % |
| 7 mosaïque → 8 enluminure | Les tesselles s'aplatissent, l'or coule entre elles | Joints qui se remplissent d'or, relief divisé par 3 |
| 8 enluminure → 9 gravure | La couleur s'en va, les tailles du burin apparaissent | Saturation → 0,15, hachures selon la lumière |
| 9 gravure → 10 lithographie | Trois encres viennent se poser, un peu décalées | Trois couches de couleur décalées de 1,5 px puis calées |
| 10 lithographie → 11 pellicule | Les couleurs brûlent, le grain monte | Saturation → 0, grain 0 → 0,12, vignettage |
| 11 pellicule → 12 quadrichromie | La couleur revient en points d'imprimerie | Trame à 4 couches, taille des points selon la valeur |
| 12 quadrichromie → 13 nuit électrique | Les points deviennent des lumières | Fond → bleu nuit, points → villes éclairées |

## Le son

Coupé par défaut, avec un bouton visible. Aucun fichier : tout est fabriqué par le navigateur (Web Audio). Une nappe par matière, un bruit bref par passage. Jamais de mélodie connue, jamais de voix.

| Matière | Nappe |
|---|---|
| Magma, ardoise | Souffle grave, 45 à 90 Hz |
| Jungle | Bruit filtré, petites notes aléatoires dans l'aigu |
| Ocre, argile | Percussions sourdes et rares |
| Tablette, mosaïque | Cordes pincées en gamme pentatonique |
| Enluminure | Accord tenu, quinte |
| Gravure, lithographie | Bois, vent, tic-tac |
| Pellicule | Ronron de projecteur, presque rien d'autre |
| Quadrichromie, nuit électrique | Synthèse douce, pulsation à 96 par minute |

## Mouvement réduit

Si l'appareil demande moins de mouvement, chaque plan devient sa dernière image, en fondu de 0,6 s. Les passages entre époques deviennent un fondu simple. Le texte ne change pas.

## Vérifier un plan sans le regarder défiler

`npm run planche` lance `outils/planche.mjs` et fabrique une planche contact : pour chaque plan, une image au début, au milieu et à la fin, avec la date et le texte. On y voit d'un coup d'œil un texte qui déborde, une Terre coupée ou un lieu mal cadré. **C'est cette planche que Kris regarde, pas le code.**

La machine contrôle déjà, sur chaque image et dans les deux langues :

- aucun texte ne sort de l'écran ni ne touche la frise ;
- deux noms de lieux ne se chevauchent pas, et chaque plan montre au moins un de ses lieux ;
- le contraste de la phrase est d'au moins 4,5 pour 1, celui de la date, plus grande, d'au moins 3 pour 1 ;
- aucun fichier ne manque, aucune erreur dans la console.

À ajouter : la Terre occupe entre 25 et 100 % de la zone libre, et le lieu nommé finit à moins de 60 % du centre.

La durée des plans et des chapitres est contrôlée par `outils/verifier_plan.py`.

L'outil existe déjà : `node outils/planche.mjs`. Il joue la maquette, prend les images et sort en erreur si un contrôle échoue.

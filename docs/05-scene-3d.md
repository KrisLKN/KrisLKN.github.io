# 5. La scène en 3D

La maquette `apercu/` montre déjà tout ce qui suit. Ce document dit comment c'est fait, ce qui est bon à garder et ce qui reste à faire mieux.

## La Terre

| Élément | Comment il est fait | Fichier |
|---|---|---|
| Sphère | 360 × 180 mailles, rayon 1. Le relief soulève les sommets. | `film.js` |
| Altitude | Image en niveaux de gris. 128 = niveau de la mer. Racine carrée de l'altitude, 8 000 m au plus. | `donnees/alt_*.webp` |
| Pente | Deux images l'une sous l'autre : vers l'est, vers le nord. Elles donnent les ombres. | `donnees/pente_*.webp` |
| Côte | Distance à la côte, en degrés, signée. Elle sert à tous les traits et à toutes les vagues. | `donnees/cote_*.webp` |
| Gros plans | 45 images de détail, quatre bandes chacune : altitude, deux pentes, côte. Un point vaut 2,4 à 5 km. | `donnees/gros_*.webp` |
| États | Une image par date, en numéros de teinte. Deux voisins n'ont jamais la même. | `donnees/etats_*.png` |

**Pourquoi l'altitude en racine carrée.** Une image n'a que 256 valeurs. La racine carrée en met beaucoup près de la mer, là où se jouent les côtes, et peu en haut des montagnes.

**Pourquoi la pente à part.** Calculée à partir de 256 valeurs d'altitude, l'ombre fait des marches d'escalier. Calculée une fois pour toutes à partir des vraies altitudes, elle est lisse.

**Lire une image de près et de loin.** De loin, on prend la moyenne des points voisins (niveau de mipmap calculé à la main), sinon la Terre scintille. De près, on adoucit entre les points, sinon on voit des carrés. Tout est dans la fonction `lisse()`. Ne pas utiliser le mipmap automatique : il fait apparaître une couture sur la ligne de changement de date.

## Les 13 matières

![Les 13 matières de la Terre](images/matieres.jpg)

Chaque matière est une fonction courte dans `apercu/matieres.js`. Elle reçoit un point de la Terre (altitude, pente, distance à la côte, État) et rend une couleur.

| # | Matière | Mer | Terre | Ce qui la rend vraie | Lettres |
|---|---|---|---|---|---|
| 1 | **Magma** | Lave, puis eau verte, puis bleue | Croûte noire, rouille, glace | Les failles se referment pendant le chapitre | Climate Crisis |
| 2 | **Ardoise** | Pierre polie, ammonites prises dedans | Calcaire en couches | Les strates suivent un relief adouci | Cabin Sketch |
| 3 | **Jungle** | Turquoise près des côtes | Cimes d'arbres, terres sèches, plages | Le grain des arbres garde la même taille à l'écran | Caprasimo |
| 4 | **Ocre** | Paroi nue | Pigment soufflé, contour au charbon | La torche éclaire le centre et tremble un peu | Finger Paint |
| 5 | **Argile** | Terre mouillée qui brille | Terre sèche craquelée | Les champs gagnent là où l'on cultive | Chango |
| 6 | **Tablette** | Signes en coin imprimés | Argile cuite, frontières gravées | Chaque signe a son bord éclairé | Faculty Glyphic |
| 7 | **Mosaïque** | Tesselles bleues en vagues | Tesselles de la couleur de l'État | Chaque tesselle est inclinée et brille à son tour | Cinzel |
| 8 | **Enluminure** | Bleu à écailles blanches | Parchemin, couleurs à losanges | L'or réagit au regard | Uncial Antiqua |
| 9 | **Gravure** | Traits fins, filets le long des côtes | Hachures selon l'ombre | L'épaisseur du trait est réglée en pixels | IM Fell English |
| 10 | **Lithographie** | Bleu-vert, grandes bandes | Aplats, grain de crayon | Les couleurs débordent un peu du trait | Abril Fatface |
| 11 | **Pellicule** | Noir | Gris | Grain, légers sauts de lumière | Special Elite |
| 12 | **Quadrichromie** | Points cyan | Points de quatre encres | Trame calée sur l'écran, pas sur la Terre | Shrikhand |
| 13 | **Nuit** | Bleu nuit | 78 558 villes, une lampe chacune | Les lampes sont des points : nettes à toute distance | Tilt Neon |

Toutes ces polices sont libres : OFL 1.1, sauf Special Elite en Apache 2.0. Le texte courant est en Figtree partout : on change d'époque par le titre et la date, jamais par la phrase à lire.

### Règles communes

- **Le motif garde sa taille à l'écran.** Quand la caméra s'éloigne, tesselles, arbres et hachures doublent de taille, avec un fondu entre les deux (`palier()`). Sans cela, le motif devient de la bouillie.
- **Les rangées suivent les parallèles** (`rangees()`). Le nombre de cases baisse vers les pôles, donc aucune case n'est étirée.
- **La lumière suit le regard**, en haut à gauche. Il n'y a pas de nuit du côté opposé : on perdrait la moitié de l'histoire.
- **Une frontière qui change gagne comme une encre**, par taches, jamais en fondu.

## Autour de la Terre

Fond, halo, étoiles et ornements sont un seul triangle plein écran, dessiné après la Terre et seulement là où elle n'est pas. Chaque matière a son fond : grain de papier, rayons d'affiche, points d'or, trame rose, étoiles.

## Les objets

33 objets sont fabriqués par le code, dans `apercu/objets.js`. Aucun modèle n'est téléchargé.

- Trois animaux viennent de silhouettes libres (PhyloPic), **gonflées en volume** par `outils/animaux.py` : on résout une équation de Poisson dans la silhouette et on prend la racine carrée. Une patte devient un cylindre, un ventre un ovoïde.
- Un objet par plan, posé au premier lieu du plan, ou le long du trajet si c'est un bateau, un train ou une caravane.
- Dans les époques dessinées, l'objet reçoit un contour d'encre.
- Un objet plat (tablette, os gravé, main) penche vers le regard.

**À faire mieux dans le site final** : les têtes de soldats, les chameaux et la presse sont simples. Le Smithsonian donne plus de 2 000 modèles 3D en licence CC0, à utiliser quand l'objet exact existe.

## Les autres calques

| Calque | Dans la maquette | À faire |
|---|---|---|
| Fossiles | Rien | 27 014 découvertes, à leur place ancienne, en petits points |
| Glaces | **Dessin approximatif**, quelques dômes | PaleoMIST : épaisseur tous les 2 500 ans sur 80 000 ans |
| Traces humaines | Rien | 173 946 dates au carbone 14 : la lumière des feux |
| Personnes | Rien | 19 252 personnes avec date et lieu de naissance |
| Événements | Rien | 1 820 événements datés et situés |
| Satellites | 17 240 points du catalogue GCAT : hauteur et inclinaison vraies, place sur l'orbite tirée au hasard | Garder GCAT et le dire. La vraie place demande les éléments d'orbite de CelesTrak, dont le droit de rediffusion n'est écrit nulle part |
| Lumières | 78 558 villes de plus de 4 000 habitants | Suffisant |

## Ce qui est approximatif dans la maquette, et qu'il faut dire

1. Avant 540 millions d'années, **la forme des continents est inventée** : personne ne la connaît.
2. Les glaces sont dessinées à la main.
3. Les zones cultivées du chapitre 5 sont des cercles autour des foyers connus.
4. Les trajets (Alexandre, Magellan, route de la soie) passent par les bonnes étapes, mais leur courbe est lissée.
5. Entre deux reliefs anciens, l'image fond de l'un à l'autre. Dans le site final, les plaques doivent tourner.

## Le poids et la vitesse

Budgets choisis, à mesurer sur un vrai téléphone.

| Quoi | Limite |
|---|---|
| Premier affichage | 2,5 Mo |
| Un plan | 600 Ko de plus |
| Triangles | 300 000 |
| Images par seconde, téléphone de milieu de gamme | 30 |
| Mémoire des images | 160 Mo |

La maquette pèse 20 Mo en tout, 130 000 triangles, et baisse la définition d'elle-même quand le téléphone ralentit. **Elle n'a été essayée que sur ordinateur.**

Pistes, dans l'ordre : compiler les matières à l'avance (déjà fait), réduire `cellules()` à 8 voisins au lieu de 27, cuire les motifs qui ne bougent pas dans une texture, baisser la définition pendant les mouvements.

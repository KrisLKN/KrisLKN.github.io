# 5. La scène en 3D

Ce document dit comment la Terre est faite, et ce qui reste approximatif.

## La Terre

| Élément | Comment il est fait | Fichier |
|---|---|---|
| Sphère | 360 × 180 mailles, rayon 1. Le relief soulève les sommets. | `moteur.js` |
| Altitude | Image en niveaux de gris. 128 = niveau de la mer. Racine carrée de l'altitude, 8 000 m au plus. | `donnees/alt_*.webp` |
| Pente | Deux images l'une sous l'autre : vers l'est, vers le nord. Elles donnent les ombres. | `donnees/pente_*.webp` |
| Côte | Distance à la côte, en degrés, signée. Elle sert à tous les traits et à toutes les vagues. | `donnees/cote_*.webp` |
| Gros plans | 45 images de détail, quatre bandes chacune : altitude, deux pentes, côte. Un point vaut 2,4 à 5 km. | `donnees/gros_*.webp` |
| États | Une image par date : chaque point porte le rang de son État, du plus grand au plus petit. 550 dates. | `donnees/etats/` |

**Pourquoi l'altitude en racine carrée.** Une image n'a que 256 valeurs. La racine carrée en met beaucoup près de la mer, là où se jouent les côtes, et peu en haut des montagnes.

**Pourquoi la pente à part.** Calculée à partir de 256 valeurs d'altitude, l'ombre fait des marches d'escalier. Calculée une fois pour toutes à partir des vraies altitudes, elle est lisse.

**Lire une image de près et de loin.** De loin, on prend la moyenne des points voisins (niveau de mipmap calculé à la main), sinon la Terre scintille. De près, on adoucit entre les points, sinon on voit des carrés. Tout est dans la fonction `lisse()`. Ne pas utiliser le mipmap automatique : il fait apparaître une couture sur la ligne de changement de date.

## Les 13 matières

![Les 13 matières de la Terre](images/matieres.jpg)

Chaque matière est une fonction courte dans `js/matieres.js`. Elle reçoit un point de la Terre (altitude, pente, distance à la côte, État) et rend une couleur.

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

47 objets sont fabriqués par le code, dans `js/objets.js`. Aucun modèle n'est téléchargé.

- Trois animaux viennent de silhouettes libres (PhyloPic), **gonflées en volume** par `outils/animaux.py` : on résout une équation de Poisson dans la silhouette et on prend la racine carrée. Une patte devient un cylindre, un ventre un ovoïde.
- Un objet par plan, posé au premier lieu du plan, ou le long du trajet si c'est un bateau, un train ou une caravane.
- Dans les époques dessinées, l'objet reçoit un contour d'encre.
- Un objet plat (tablette, os gravé, main) penche vers le regard.

**À faire mieux** : les têtes de soldats, les chameaux et la presse sont simples. Le Smithsonian donne plus de 2 000 modèles 3D en licence CC0, à utiliser quand l'objet exact existe.

## Les points

| Couche | Combien | D'où |
|---|---|---|
| Personnes | 19 139 | Wikidata, 40 langues ou plus, au lieu de naissance |
| Événements | 1 369 | Wikidata, 30 langues ou plus |
| Monuments | 1 137 | Wikidata, depuis leur construction |
| Villes d'Europe | 2 078, de 700 à 2000 | Buringh |
| Fossiles | Un point par genre et par lieu de fouille, à sa place d'alors | Paleobiology Database |
| Traces humaines | Une par lieu et par siècle | p3k14c |
| Lumières | 78 558 villes d'aujourd'hui | GeoNames |
| Satellites | 17 240 : hauteur et inclinaison vraies, place sur l'orbite tirée au hasard | GCAT |

Chaque point a une date de début, une date de fin et un poids. La carte graphique cache ceux qui ne sont pas de la date, et ceux qui sont trop peu connus pour la distance où l'on est.

## Ce qui est approximatif, et qu'il faut dire

1. Avant 540 millions d'années, **la forme des continents est inventée** : personne ne la connaît.
2. Les glaces sont dessinées à la main.
3. Les zones cultivées du chapitre 5 sont des cercles autour des foyers connus.
4. Les trajets (Alexandre, Magellan, route de la soie) passent par les bonnes étapes, mais leur courbe est lissée.
5. Entre deux reliefs anciens, l'image fond de l'un à l'autre. Les plaques ne tournent pas encore, sauf le bloc d'un pays.

## Le poids et la vitesse

Le site pèse 39 Mo en tout, mais on n'en charge qu'une petite partie : chaque fichier vient quand on en a besoin. La définition baisse d'elle-même quand le téléphone ralentit. **La vitesse n'a été mesurée que sur ordinateur.**

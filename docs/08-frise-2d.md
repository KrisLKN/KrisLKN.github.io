# 8. La grande frise en 2D

Le globe montre un moment. La frise montre tout, d'un seul coup d'œil. C'est la « fresque » au sens propre : un mur que l'on longe.

## Le fleuve des États

De gauche à droite, le temps. En hauteur, la surface tenue. Chaque État est un ruban qui naît, grossit, se partage et disparaît.

- Une bande par grande région : Afrique, Europe, Asie de l'Ouest, Asie du Sud, Asie de l'Est, Amériques, Océanie. Le découpage est celui de l'ONU, regroupé : c'est un choix, écrit dans la page.
- Dans une bande, les plus grands États au centre. L'ordre ne change pas d'une date à l'autre, sinon l'œil se perd.
- Les 40 États les plus grands de chaque région ont un nom. Les autres sont réunis dans un ruban « autres ». Le nombre est un choix.
- **Le fond change de matière avec l'époque**, comme la Terre : on marche d'une paroi peinte jusqu'à une ville la nuit.

Source : `Area` dans Cliopatria, un point tous les 25 ans avant 1500, tous les 10 ans ensuite.

## Le temps n'avance pas partout pareil

4,54 milliards d'années sur un mur de 10 mètres : l'histoire écrite tiendrait dans un centième de millimètre. La frise a donc trois morceaux, séparés par une vraie cassure dessinée.

| Morceau | De | À | Part de la largeur | Échelle |
|---|---|---|---|---|
| Temps profond | −4,54 milliards | −7 millions | 18 % | logarithme |
| Premiers humains | −7 millions | −3 300 | 22 % | logarithme |
| Histoire | −3 300 | aujourd'hui | 60 % | par morceaux : −3 300 à 500, 500 à 1500, 1500 à 1800, 1800 à aujourd'hui, 15 % chacun |

Ces parts sont des choix. La page le dit, et un bouton « Vraie échelle » montre l'histoire écrite se réduire à un trait. C'est un des moments forts du site.

## Ce qui se pose dessus

| Élément | Forme | Combien à la fois |
|---|---|---|
| Repères du film | Point, avec sa phrase au toucher | 104 |
| Personnes | Trait de la naissance à la mort | 60 au plus, les plus connues de la période |
| Événements | Losange | 40 au plus |
| Population mondiale | Courbe fine en bas | 1 |
| Question posée | Segment orange entre deux dates | 1 |

## Les gestes

- Un doigt : longer le mur. Deux doigts : s'approcher.
- Toucher un ruban : l'État s'allume sur toute sa durée, et une petite Terre en coin montre sa surface à cette date.
- « Voir sur la Terre » ouvre le globe à la même date, au même endroit.
- La position se partage : `#/frise/an/1200`.

## Technique

- Canvas 2D, dessiné par tuiles de 512 pixels, calculées une fois par niveau de zoom. Pas de SVG : il y a plus de mille rubans.
- Les noms sont du vrai texte HTML par-dessus, pour rester nets et lisibles par un lecteur d'écran.
- Tableau de secours sous la frise : siècle, région, cinq plus grands États. Même information, sans dessin.

## Les autres dessins en 2D

| Dessin | Où | Forme |
|---|---|---|
| Lignes de vie | Réponses sur des personnes | Traits superposés, zone commune colorée |
| Petite courbe | Pays, compteurs du film | 160 × 48 pixels, une seule valeur écrite |
| Comparaison de tailles | « Combien mesure … ? » | Silhouettes à la même échelle, un humain à côté |
| Carte à partager | Pays, réponse, score du jeu | Image 1080 × 1350, dans la matière de l'époque |

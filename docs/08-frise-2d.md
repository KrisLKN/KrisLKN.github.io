# 8. La grande frise

Le globe montre un moment. La frise montre tout, d'un seul coup d'œil : un mur que l'on longe.

## Le fleuve des États

Le temps descend sur un téléphone, et va vers la droite sur un écran large. Chaque État est un ruban qui naît, grossit, se partage et disparaît.

- **La largeur d'un ruban suit la surface de l'État, comparée à celle des autres États du moment.** Le fleuve a toujours la même largeur totale : il ne dit pas que la Terre entière est couverte.
- Les rubans sont rangés par région, et gardent leur ordre d'une date à l'autre. Sinon l'œil se perd.
- Huit régions : Amériques, Europe, Afrique, Proche-Orient, Steppes, Asie du Sud, Asie de l'Est, Asie du Sud-Est et Océanie. Ce découpage est un choix. Un bouton n'en montre qu'une.
- Le fond change de matière avec l'époque, comme la Terre.

Toucher un ruban ouvre la fiche de l'État, avec sa courbe de surface et un lien vers la Terre à cette date.

## Technique

Un canvas 2D. Le calcul est fait une fois pour le monde et une fois par région : 550 dates, plus de mille rubans. Un nom est écrit seulement s'il tient dans son ruban.

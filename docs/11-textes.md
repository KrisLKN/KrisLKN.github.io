# 11. Les textes

## Le ton

Quelqu'un de cultivé qui parle à un ami. Il va droit au fait, il ne fait pas la leçon, il dit quand on ne sait pas.

| On écrit | On n'écrit pas |
|---|---|
| À Uruk, on écrit pour compter le grain et les bêtes. | L'écriture, cette invention révolutionnaire… |
| Personne ne sait. | Les historiens se perdent en conjectures. |
| Environ 300 000 soldats meurent ou disparaissent. | Un véritable enfer. |
| La peste noire tue entre 30 et 60 % des Européens. | La peste a décimé l'Europe. |

- Présent, phrases courtes, une idée chacune.
- Pas d'exclamation, pas de superlatif sans nombre, pas de « incroyable ».
- Le nom d'usage en français, puis le nom local entre parenthèses sur la fiche.
- Les textes du film tiennent en 90 caractères.

## Les dates et les nombres

| Cas | Français | Anglais |
|---|---|---|
| Très ancien | il y a 66 millions d'années | 66 million years ago |
| Avant notre ère | vers 2560 av. J.-C. | around 2560 BC |
| Premier millénaire | an 476 | AD 476 |
| Ensuite | 1492 | 1492 |
| Milliers | 300 000 | 300,000 |
| Décimales | 1,5 °C | 1.5 °C |

Pas d'année zéro : après l'an 1 av. J.-C. vient l'an 1.

## Les sujets difficiles

Ils ont leur place. On les traite comme le reste : un fait, un nombre, une source.

**Guerres, massacres, esclavage, colonisation**
- Dire qui fait quoi, à la voix active. « Les nazis et leurs complices assassinent environ six millions de Juifs. »
- Donner la fourchette quand les historiens en donnent une.
- Aucun effet, aucune musique, aucun objet en 3D sur les plans 09-6, 11-2 et 11-7.
- Pas de photo de victimes.

**Conquêtes**
- Une terre habitée n'est pas « découverte ». Colomb *atteint* les Bahamas.
- « Les empires aztèque et inca tombent », et on dit pourquoi : la guerre, et surtout les maladies.

**Religions**
- Ce que les croyants tiennent pour vrai s'écrit « selon la tradition ». Ce que l'histoire établit s'écrit normalement.

**Frontières et noms disputés**
- On dit qui contrôle, qui revendique, et ce que dit l'ONU.
- Le trait d'une frontière disputée est en pointillés.
- On ne tranche pas.

**Origines humaines**
- « Peut-être », « le plus ancien connu », « notre lignée ». Jamais « le premier homme ».

**Un équilibre à tenir**
Le film ne raconte pas que l'Europe. Ses plans se passent en Asie (34), en Europe (26), aux Amériques (25), en Afrique (15) et en Océanie (4). Un plan peut compter pour deux régions, et le chapitre 1 ne compte pour aucune.
Règle choisie : aucune région sous 4 plans, aucune au-dessus de 36. `outils/verifier_plan.py` compte.

## Le français et l'anglais

- Les deux langues sont écrites, pas traduites mot à mot.
- Un texte absent dans une langue fait échouer le test.
- Les noms viennent de Wikidata, puis sont relus.

## La mise en page

- Jamais de texte clair sur fond clair, ni de texte qui sort de sa boîte. Contraste de 4,5 pour 1 au moins, **mesuré sur l'image finale** par `outils/planche.mjs`.
- 17 pixels au moins pour lire, 14 au moins pour un nom de lieu.
- Une police par époque pour les titres et les dates. Figtree pour tout le reste.

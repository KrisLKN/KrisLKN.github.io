# 12. Vérifier

Une étape est finie quand ses contrôles passent **et** que l'image a été regardée. L'un sans l'autre ne suffit pas.

## Une commande

```bash
npm run verifier
```

Elle lance tout ce qui suit, s'arrête à la première erreur et dit laquelle.

| Contrôle | Outil | Ce qui le fait échouer |
|---|---|---|
| Le plan lui-même | `outils/verifier_plan.py` | Un plan mal écrit, un repère inconnu, un texte trop long, une source sans licence |
| Les types | `tsc --noEmit` | Une erreur de type |
| Le calcul | Vitest | Une date, une caméra ou une réponse fausse |
| Les données | `python outils/controler_donnees.py` (à écrire) | Une borne dépassée, un doublon, un fichier trop lourd |
| Les questions | `npm run questions` | Moins de 8 bonnes réponses sur 10, ou une seule réponse inventée |
| L'image | `npm run planche` | Un texte qui sort, deux noms qui se chevauchent, un contraste trop faible |
| L'écran | Playwright | Un geste qui ne marche pas, une erreur dans la console |

## Ce que chaque sorte de test doit prouver

**Dates**
- −44 s'écrit « 44 av. J.-C. », et la veille du 1er janvier de l'an 1 est en l'an 1 av. J.-C.
- Aller de −4,54 milliards à 2026 sans que la date recule une seule fois.

**Caméra**
- Aller de Tokyo à Los Angeles passe par le Pacifique, pas par l'Europe.
- La caméra ne passe jamais sous le sol, même aux pôles.

**Questions**
- Le jeu de test entier, dans les deux langues, sans réseau pour l'étage 1.
- La même question avec des fautes, sans accents, sans majuscules.
- Chaque réponse affichée a une source. C'est testé sur l'écran, pas seulement dans le code.

**Image**
- La planche complète, en 390 × 844 et en 1360 × 800.
- On la regarde en entier. Elle fait partie de la livraison.

**Gestes**
- Regarder, pause, reprendre, tirer la frise, prendre la main, revenir.
- Bouton retour du téléphone : il ferme ce qui est ouvert avant de quitter.

## Relire l'histoire

Une machine ne sait pas si une phrase d'histoire est juste. Une autre personne relit chaque texte contre sa source et remplit une ligne par repère : juste, à nuancer, faux.

État au 27 décembre 2026 :
- **102 repères sur 104** ont une source ouverte et lue, et le passage y a été retrouvé. Le 103e est compté dans un fichier, le 104e est le plan de fin, sans fait.
- « Retrouvé » veut dire que l'article parle bien de ce fait, avec ce nombre ou ce nom. Ce n'est pas l'avis d'un historien. **Une personne doit relire les chapitres 9 à 12.**

## Sur un vrai téléphone

Rien de ce qui précède ne le remplace. À la fin de chaque étape qui touche à la 3D, on ouvre la page sur un téléphone et on note : fluide ou non, chaud ou non, lisible au soleil ou non.

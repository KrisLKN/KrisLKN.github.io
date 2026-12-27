# 12. Vérifier

Une étape est finie quand ses contrôles passent **et** que l'image a été regardée. L'un sans l'autre ne suffit pas.

| Contrôle | Outil | Ce qui le fait échouer |
|---|---|---|
| Le film | `outils/verifier_plan.py` | Un plan mal écrit, un repère inconnu, un texte trop long, une source sans licence |
| L'image du film | `outils/planche.mjs` | Un texte qui sort, deux noms qui se chevauchent, un contraste trop faible |
| Les thèmes | `outils/themes.py` | Une étape sans source, un objet inconnu, une date qui recule |
| Les questions | `outils/essai-questions.mjs` | Moins de 8 bonnes réponses sur 10, ou une réponse inventée |

Les 99 plans sont contrôlés en français et en anglais. Les écrans sont ouverts de 320 à 1 920 pixels de large, pour chercher les textes qui débordent et les erreurs.

## Relire l'histoire

Une machine ne sait pas si une phrase d'histoire est juste.

- **102 repères du film sur 104** ont une source ouverte et lue, et le passage y a été retrouvé. Le 103e est compté dans un fichier, le 104e est le plan de fin, sans fait.
- « Retrouvé » veut dire que l'article parle bien de ce fait, avec ce nombre ou ce nom. Ce n'est pas l'avis d'un historien. **Une personne doit relire les chapitres 9 à 12.**

## Sur un vrai téléphone

Les essais sont faits dans un navigateur d'ordinateur réglé comme un téléphone. Cela ne remplace pas un vrai téléphone : fluide ou non, chaud ou non, lisible au soleil ou non.

# 9. Les questions

On écrit une question de culture générale, on reçoit une phrase, sa source, et la Terre qui se tourne vers la réponse.

**La règle qui passe avant toutes les autres : mieux vaut « Je ne sais pas » qu'une réponse fausse.**

## Quatre étages, du plus sûr au plus large

| Étage | Comment | Réseau | Exemple |
|---|---|---|---|
| **1. Nos faits** | La question est reconnue, la réponse est lue dans `faits` | Non | « Quelle est la capitale du Pérou ? » |
| **2. Nos calculs** | Classement, écart, croisement de dates | Non | « Qui vivait en même temps que Mozart ? » |
| **3. Wikidata** | Même question, sujet absent de nos fichiers | Oui | « Quand est né [quelqu'un de moins connu] ? » |
| **4. Wikipédia** | On montre le passage qui répond, avec son lien | Oui | « Pourquoi le ciel est-il bleu ? » |

Si aucun étage ne répond, on dit « Je n'ai pas trouvé » et on propose les deux ou trois pages les plus proches.

### Et un modèle de langue ?

En option, éteint par défaut, et seulement pour **reformuler** un passage déjà trouvé à l'étage 4. Il ne répond jamais seul.

- Il tourne dans le navigateur (WebLLM ou Transformers.js). Rien ne part sur un serveur.
- Poids mesurés par d'autres : 335 Mo pour Qwen3 0.6B, 563 Mo pour Gemma 3 1B. On demande avant de télécharger, et on affiche le poids.
- La phrase produite est affichée **avec** le passage d'origine, jamais à sa place.
- Si un nombre ou un nom de la phrase produite n'est pas dans le passage, on jette la phrase.

## L'étage 1, pas à pas

```
« C'est qui qui a peint la joconde ? »
   │ 1. nettoyer      minuscules, accents, ponctuation, mots vides, fautes courantes
   │ 2. reconnaître   la tournure « qui a peint X »      → relation « auteur d'une image »
   │ 3. trouver X     « la joconde » → Q12418            → index des noms
   │ 4. vérifier      une joconde a-t-elle un auteur ?   → oui, le genre va avec la relation
   │ 5. lire          fait (Q12418, auteur) = Léonard de Vinci
   │ 6. écrire        « Léonard de Vinci a peint La Joconde. »
   └ 7. montrer       globe sur Florence, vers 1503, ligne de vie de l'auteur
```

- **Tournures** : `questions/relations.csv`, 47 relations, français et anglais. Une ligne de plus suffit pour apprendre une nouvelle question.
- **Index des noms** : tous les noms et surnoms français et anglais des entités, sans accents, triés par `poids`. « Victor Hugo » avant une rue Victor-Hugo.
- **Fautes** : distance d'une lettre jusqu'à 7 lettres, de deux au-delà. Ces seuils sont des choix.
- **Plusieurs sujets possibles** : si le deuxième a plus de la moitié du poids du premier, on demande « Lequel ? » avec deux boutons.
- **Grammaire** : *le Pérou, du Pérou, au Pérou* ; *l'Italie, d'Italie, en Italie*. L'article et la préposition sont rangés avec le nom du pays, jamais devinés.

## Les questions mal posées

| Cas | Réponse attendue |
|---|---|
| Le sujet n'a pas cette propriété (« la capitale de l'Afrique ») | « L'Afrique est un continent : elle n'a pas de capitale. » |
| Le fait est faux (« quand Napoléon a-t-il gagné Waterloo ») | On corrige, avec la date |
| C'est dans le futur | « Cela n'a pas encore eu lieu. » |
| Personne ne sait | « Aucune source sûre », et ce que l'on sait autour |
| C'est une opinion | Pas de verdict. Des repères : le plus cher, le plus vu |
| C'est la vie privée de quelqu'un | « Je ne réponds pas à ça. » |
| C'est disputé entre États | Qui dit quoi, qui contrôle, ce que dit l'ONU. Sans trancher |

## Une réponse, en données

```json
{
  "question": "Qui a peint La Joconde ?",
  "etage": 1,
  "phrase": "Léonard de Vinci a peint La Joconde.",
  "nuance": "",
  "sources": [{ "nom": "Wikidata", "adresse": "https://www.wikidata.org/wiki/Q12418" }],
  "montrer": { "lat": 43.77, "lon": 11.25, "annee": 1503, "altitude": 1200, "calque": "personnes", "ids": ["Q762"] },
  "suite": ["Où se trouve La Joconde ?", "Qui vivait en même temps que Léonard de Vinci ?"]
}
```

`montrer` et `sources` sont obligatoires. Sans `sources`, l'écran refuse d'afficher la réponse : c'est écrit dans le code, pas seulement ici.

## Le jeu de test

`questions/jeu-de-test.csv` : 218 questions, françaises et anglaises, avec la réponse attendue.

| Niveau attendu | Nombre | Ce que l'on vérifie |
|---|---|---|
| `base` | 152 | La bonne réponse, lue dans nos faits, avec sa source |
| `calcul` | 13 | Un classement, un écart ou un croisement juste |
| `passage` | 29 | Le bon passage, cité avec son lien |
| `refus` | 18 | Corriger la question, ou dire « Je ne sais pas » |
| `positions` | 6 | Présenter les positions, sans verdict |

Sur les 152 questions `base`, **151 réponses ont été retrouvées dans Wikidata par un programme** le 27 décembre 2026. La dernière, sur l'Alhambra, est à relire. Les niveaux `calcul`, `passage` et `positions` sont à relire aussi avant de s'y fier : la colonne « verifie dans Wikidata » y est vide.

**Seuils choisis pour mettre en ligne** : 8 bonnes réponses sur 10 au niveau `base`, et **zéro** réponse inventée au niveau `refus`.

Quand une vraie question échoue, on l'ajoute au jeu de test avant de corriger.

## Jouer

Les mêmes faits posent les questions, dans l'autre sens.

- **Où ?** On touche la Terre. Plus on est près, plus on gagne.
- **Quand ?** On tire la frise. La marge acceptée grandit avec l'ancienneté : 5 ans après 1800, 50 ans vers l'an 1000, 10 % avant l'écriture.
- **Qui ?** Quatre noms, de la même époque et du même métier. Un mauvais choix trop facile n'apprend rien.
- **Avant ou après ?** Deux événements, un doigt. C'est le plus rapide.

Une erreur revient le lendemain, puis trois jours après, puis sept. Tout est gardé sur le téléphone. Pas de compte, pas de classement.

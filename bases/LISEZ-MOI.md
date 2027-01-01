# Les bases de données

26 sources, sans clé et sans compte. Chaque ligne de `bases.json` contient la requête exacte. `{q}` est remplacé par les mots de `recherches`.

| Source | Ce qu'on y prend | Pour | Licence |
|---|---|---|---|
| Open Library | Des livres, les plus réédités d'abord | tous | notices libres |
| Projet Gutenberg | Des livres entiers, gratuits | tous | domaine public aux États-Unis |
| Internet Archive, livres | Des livres et revues numérisés | tous | selon le livre |
| Internet Archive, films | Des films et reportages anciens | tous | selon le film |
| OpenAlex | Les études les plus citées, en accès libre | tous | CC0 |
| HAL | La recherche française, à lire en ligne | tous | notices libres |
| Crossref | Livres et articles savants | tous | notices libres |
| Bibliothèque du Congrès | Photos et affiches anciennes, en lien | tous | selon l'image |
| Wikisource | Les textes d'époque, en entier | tous | domaine public |
| Wikiquote | Des citations avec leur source | tous | CC BY-SA 4.0 |
| Vikidia | Expliqué pour les 8-13 ans : parfait pour écrire simple | tous | CC BY-SA 3.0 |
| Podcasts | À écouter en chemin | tous | lien seulement |
| GDELT | La presse des trois derniers mois, pour l'actualité | tous | lien seulement |
| data.gouv.fr | Des tableaux de chiffres français | pays, theme | licence ouverte |
| Victoria and Albert Museum | Mode, design, objets | theme, personne | lien seulement |
| Metropolitan Museum | Compris dans l'étape « oeuvres » | theme, personne, pays | CC0 |
| Art Institute of Chicago | Tableaux et objets libres | theme, personne, pays | CC0 |
| Cleveland Museum of Art | Tableaux et objets libres | theme, personne, pays | CC0 |
| NASA | L'espace et la Terre | theme (si le sujet s’y prête) | domaine public en général |
| GBIF | Les espèces vivantes | theme, pays (si le sujet s’y prête) | CC BY 4.0 |
| MusicBrainz | Musiciens et groupes | theme, personne (si le sujet s’y prête) | CC0 |
| Open Food Facts | Des produits | theme (si le sujet s’y prête) | ODbL |
| Europe PMC | La médecine et le corps | theme (si le sujet s’y prête) | notices libres |
| Banque mondiale | 17 courbes année par année, étape « chiffres » | pays | CC BY 4.0 |
| Wikidata | Les questions sont dans requetes/ | tous | CC0 |
| Wikimedia Commons | Étape « images » | tous | selon l'image |

## Ajouter une source : une ligne

```json
{"nom": "Ma source", "genre": "livres", "pour": "*", "url": "https://site.org/api?q={q}", "liste": "results", "champs": {"t": "title", "q": "author", "an": "year", "u": "=https://site.org/{id}"}, "licence": "…", "dit": "…"}
```

- `liste` : le chemin jusqu'au tableau de résultats (`a.b.c`).
- `champs` : `t` titre, `q` auteur, `an` année, `le` date, `u` adresse, `n` importance. Un `*` prend tous les éléments d'une liste. Une valeur qui commence par `=` est un modèle.
- `si` : des mots ; la source ne sert que si l'un d'eux est dans le sujet.

Essayer une seule source : `python scripts/collecter.py sujets/NOM bases`.

## Ajouter des pages trouvées sur le web

Cherche avec ton outil de recherche, puis colle les adresses dans `sujets/NOM/liens.txt`, une par ligne. L'étape `sources` les ouvre avec les autres : titre, présentation, date et lien. Elle respecte `robots.txt`.

Bonnes recherches à faire, à recopier :

```
{sujet} exposition 2026            {sujet} podcast France Culture
{sujet} erreurs courantes          {sujet} site officiel
{sujet} débat historiens           {sujet} anecdotes vérifiées
{sujet} vidéo Arte                 {sujet} actualité
```

# Refaire le guide de la politique

1. Les données brutes sont sur la branche `savoir-donnees`, dossier `guide/`. Les mettre dans `recolte/guide/`, à côté de ce dossier.
2. Les textes écrits à la main sont dans `tables/` : gens, partis, chefs, liens, affaires, changements d'avis, grands votes, mots.
3. `python3 argent.py` puis `python3 batir.py` refont `site/donnees/`.
4. `node voir.mjs <site> <dossier d'images, ou -> 1280x800,390x844,320x568 '#/' '#/qui/jacques-chirac'` vérifie les pages.
5. Copier `site/` dans `politique-francaise/` sur `main`.

Pour relancer une récolte : changer `guide/a-faire.json` et pousser cette branche.

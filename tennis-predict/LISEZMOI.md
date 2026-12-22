# Pronostic tennis (ATP / WTA)
    pip install -r requirements.txt
    python3 pipeline.py                 # chaîne complète (la première fois : télécharge 155 Mo)
    python3 pipeline.py --entrainer     # force un réentraînement
    python3 predict.py atp "Sinner" "Alcaraz" --surface dur --sets 5

## Chaîne quotidienne
| Étape | Fichier | Rôle |
|---|---|---|
| 1. Collecte | `get_data.sh`, `fetch_espn.py` | Historique 2000 - mai 2026, puis résultats récents et classements ESPN |
| 2. Base | `db.py` | SQLite `data/tennis.db`, nettoyage, rapprochement des noms, contrôles qui bloquent la suite en cas d'anomalie |
| 3. Variables | `features.py`, `model.py` | 24 écarts entre joueurs et 9 éléments de contexte, calculés avec le passé seulement |
| 4. Entraînement | `learn.py` | Formule, KNN, réseau de neurones, arbres, puis arbitre. Tous les 7 jours |
| 5. Pronostics | `forecast.py` | Écrits avant le match dans `data/journal.csv`, vérifiés ensuite, puis export de la page |

Un nouveau modèle n'est activé que s'il n'est pas nettement moins bon que l'actif sur les matchs depuis 2024.
`.github/workflows/tennis.yml` lance la chaîne toutes les 6 heures. Les données fraîches vont sur la branche `tennis-data`, que la page lit : la branche `main` du portfolio n'est jamais modifiée par le robot.
Tests : `python3 test_markov.py`, `python3 test_live.py`.

## Limites
- Après mai 2026 : pas de statistiques de service, ni Challenger hommes, ni ITF.
- Flux ESPN non officiel : il peut changer sans préavis. Surfaces récentes déduites du lieu et de la date.
- Blessures, météo et cotes ignorées.
- Historique sous licence CC BY-NC-SA 4.0 (Jeff Sackmann / Tennis Abstract) : usage non commercial.

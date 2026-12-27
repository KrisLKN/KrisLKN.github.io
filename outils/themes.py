"""Un thème est un fichier themes/<id>.csv : une ligne par étape. Ce script vérifie tout et écrit site/donnees/themes/.

    python outils/themes.py

Pour ajouter un thème : une ligne dans themes/themes.csv, un fichier themes/<id>.csv avec les mêmes colonnes, puis relancer.
"""
import csv
import json
import os
import re

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = f"{ICI}/site/donnees/themes"
OBJETS = open(f"{ICI}/site/js/objets.js", encoding="utf8").read()


def lire(nom):
    return list(csv.DictReader(open(f"{ICI}/themes/{nom}.csv", encoding="utf8")))


# Un nombre et son unité restent sur la même ligne
def colle(t):
    return re.sub(r"(\d) (?=(m|km|km/h|cm|kg|ans|av\.|milliards?|millions?|BC|minutes|heures|jours|secondes|days|hours|seconds)\b)", "\\1\u00a0", t)


def main():
    os.makedirs(SORTIE, exist_ok=True)
    liste, erreurs = [], []
    for t in lire("themes"):
        etapes, avant = [], -5e9
        for n, e in enumerate(lire(t["id"]), 1):
            ou = f"{t['id']} étape {n}"
            for c in ("an", "lat", "lon", "titre_fr", "titre_en", "texte_fr", "texte_en", "lieu_fr", "lieu_en", "source", "adresse"):
                if not e[c].strip():
                    erreurs.append(f"{ou} : {c} est vide")
            if not e["adresse"].startswith("https://"):
                erreurs.append(f"{ou} : adresse de source invalide")
            if float(e["an"]) < avant:
                erreurs.append(f"{ou} : les dates ne se suivent pas")
            avant = float(e["an"])
            if e["objet"] and not re.search(rf"(\b|'){re.escape(e['objet'])}'?\s*:", OBJETS):
                erreurs.append(f"{ou} : l'objet {e['objet']} n'est pas dessiné")
            if max(len(e["texte_fr"]), len(e["texte_en"])) > 190:
                erreurs.append(f"{ou} : texte trop long ({len(e['texte_fr'])}, {len(e['texte_en'])})")
            etapes.append({"an": int(e["an"]), "lat": float(e["lat"]), "lon": float(e["lon"]), "altitude": int(e["altitude"] or 2400), "objet": e["objet"], "v": float(e["mesure"]) if e["mesure"] else None, "s": [e["source"], e["adresse"]], **{l: [colle(e[f"{c}_{l}"]) for c in ("titre", "texte", "lieu", "mesure")] for l in ("fr", "en")}})
        json.dump(etapes, open(f"{SORTIE}/{t['id']}.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
        liste.append({"id": t["id"], "n": len(etapes), "fr": [t["nom_fr"], t["resume_fr"], t["mesure_fr"], t["note_fr"]], "en": [t["nom_en"], t["resume_en"], t["mesure_en"], t["note_en"]]})
    json.dump(liste, open(f"{SORTIE}/themes.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print("\n".join(erreurs) or f"{len(liste)} thème(s), {sum(t['n'] for t in liste)} étapes, OK")


if __name__ == "__main__":
    main()

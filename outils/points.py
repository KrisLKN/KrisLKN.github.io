"""Fabrique les points de l'animatique : une lampe par ville, un point par satellite.

    python outils/points.py [dossier des fichiers reçus]      par défaut donnees/recu

Villes : GeoNames, CC BY 4.0. Satellites : GCAT de Jonathan McDowell, CC BY 4.0.
Le catalogue donne la hauteur et l'inclinaison de chaque orbite, pas la place du satellite dessus :
cette place est tirée au hasard, toujours de la même façon, et la page le dit.
"""
import base64
import csv
import gzip
import json
import os
import sys

import duckdb
import numpy as np

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECU = sys.argv[1] if len(sys.argv) > 1 else f"{ICI}/donnees/recu"
SORTIE = f"{ICI}/apercu/donnees"
HABITANTS = 4000      # choix : une lampe à partir de 4 000 habitants
ECLAT = 0.36          # choix : une ville dix fois plus peuplée brille 2,3 fois plus
RAYON = 6371.0
GRAINE = 2026


def ecrire(nom: str, valeurs: np.ndarray) -> None:
    with open(f"{SORTIE}/{nom}.json", "w") as f:
        json.dump({"b": base64.b64encode(valeurs.tobytes()).decode()}, f)
    print(nom, len(valeurs), "points")


def villes() -> None:
    """Trois nombres par ville : latitude × 360, longitude × 180, éclat × 1 000."""
    v = np.array(duckdb.connect().execute(
        f"""select cast(latitude as double), cast(longitude as double), cast(population as double)
            from '{RECU}/lieux_villes.parquet' where cast(population as double) >= {HABITANTS}
            order by 3 desc, 1, 2""").fetchall())
    assert 70_000 < len(v) < 90_000, len(v)
    ecrire("villes", np.stack([np.round(v[:, 0] * 360), np.round(v[:, 1] * 180), np.round(9000 * (v[:, 2] / 1e6) ** ECLAT)], 1).astype("<i2"))


def satellites() -> None:
    """Quatre nombres par satellite : rayon de l'orbite en rayons de la Terre × 2 000, inclinaison × 180, orientation × 90, place × 90."""
    with gzip.open(f"{RECU}/gcat_currentcat.tsv.gz", "rt", encoding="utf8", errors="replace") as f:
        noms = [c.strip().lstrip("#") for c in next(f).split("\t")]
        lignes = [dict(zip(noms, (c.strip() for c in x))) for x in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE) if x and not x[0].startswith("#")]
    actifs = [s for s in lignes if s["Active"] == "A" and s["ExpandedStatus"] == "In Earth orbit"]
    orbites = []
    for s in actifs:
        try:
            orbites.append(((float(s["Perigee"]) + float(s["Apogee"])) / 2 / RAYON + 1, float(s["Inc"])))
        except ValueError:
            continue
    o = np.array(orbites)
    o = o[(o[:, 0] > 1.02) & (o[:, 0] < 32)]
    assert len(o) > 0.98 * len(actifs), (len(o), len(actifs))
    hasard = np.random.default_rng(GRAINE).random((len(o), 2)) * 360
    print(len(actifs), "satellites notés actifs et en orbite autour de la Terre")
    ecrire("satellites", np.stack([np.round(o[:, 0] * 2000), np.round(o[:, 1] * 180), np.round(hasard[:, 0] * 90), np.round(hasard[:, 1] * 90)], 1).astype("<u2"))


villes()
satellites()

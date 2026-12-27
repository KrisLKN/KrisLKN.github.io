"""Dessine les États d'une ou plusieurs dates, à partir de Cliopatria (CC BY 4.0).

    python outils/frontieres.py -500 117 1914

Lit donnees/brut/cliopatria.geojson (à décompresser depuis https://zenodo.org/records/13363121).
Écrit apercu/donnees/etats_<date>.png : 2048 × 1024 points, un numéro de teinte de 0 à 12, multiplié par 20.
"""
import collections
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L, H, TEINTES = 2048, 1024, 12


def dessiner(dr: ImageDraw.ImageDraw, anneau: list, valeur: int) -> None:
    """Dessine un anneau, même s'il passe la ligne de changement de date ou entoure un pôle."""
    x0, decalage, p = None, 0, []
    for x, y in anneau:
        if x0 is not None:
            decalage += -360 if x - x0 > 180 else 360 if x - x0 < -180 else 0
        x0 = x
        p.append((x + decalage, y))
    if len(p) < 3:
        return
    if abs(p[-1][0] - p[0][0]) > 300:
        pole = -90 if sum(y for _, y in p) < 0 else 90
        p += [(p[-1][0], pole), (p[0][0], pole)]
    for d in (-360, 0, 360):
        q = [((x + d + 180) / 360 * L, (90 - y) / 180 * H) for x, y in p]
        if max(a for a, _ in q) >= 0 and min(a for a, _ in q) <= L:
            dr.polygon(q, fill=valeur)


def teinte(nom: str) -> int:
    """Le même État garde la même teinte d'une date à l'autre, sauf s'il touche un voisin de la même teinte."""
    h = 0
    for c in nom:
        h = (h * 31 + ord(c)) % 1000003
    return h % TEINTES + 1


def main() -> None:
    d = json.load(open(f"{ICI}/donnees/brut/cliopatria.geojson", encoding="utf8"))
    # Un nom entre parenthèses est un ensemble (« (Roman Empire) ») : on garde ses membres, jamais les deux
    etats = [f for f in d["features"] if f["properties"]["Type"] == "POLITY" and not f["properties"]["Name"].startswith("(")]
    for an in map(int, sys.argv[1:]):
        im = Image.new("I", (L, H), 0)
        dr, noms = ImageDraw.Draw(im), []
        for f in sorted((f for f in etats if f["properties"]["FromYear"] <= an <= f["properties"]["ToYear"]), key=lambda f: -f["properties"]["Area"]):
            noms.append(f["properties"]["Name"])
            g = f["geometry"]
            for poly in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
                dessiner(dr, poly[0], len(noms))
        a = np.asarray(im)
        voisins = collections.defaultdict(set)
        for A, B in ((a[:, 1:], a[:, :-1]), (a[1:], a[:-1])):
            q = (A != B) & (A > 0) & (B > 0)
            for x, y in set(zip(A[q].tolist(), B[q].tolist())):
                voisins[x].add(y)
                voisins[y].add(x)
        choix = np.zeros(len(noms) + 1, "uint8")
        for k, n in enumerate(noms, 1):
            pris, t = {int(choix[v]) for v in voisins[k] if choix[v]}, teinte(n)
            while t in pris and len(pris) < TEINTES:
                t = t % TEINTES + 1
            choix[k] = t
        Image.fromarray(choix[a] * 20).save(f"{ICI}/apercu/donnees/etats_{an}.png", optimize=True)
        print(an, len(noms), "États")


if __name__ == "__main__":
    main()

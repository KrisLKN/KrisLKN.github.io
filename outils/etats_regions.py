"""Pour chaque État : la région où il a eu le plus de terres, et le centre de ces terres. Lit toutes les cartes, point par point.

    python outils/etats_regions.py        écrit donnees/etats_regions.json
"""
import json
import os
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E = json.load(open(f"{ICI}/donnees/etats_brut.json", encoding="utf8"))
L, H = 2048, 1024
lon, lat = np.meshgrid((np.arange(L) + 0.5) * 360 / L - 180, 90 - (np.arange(H) + 0.5) * 180 / H)


def regions() -> np.ndarray:
    """Les 8 régions de la frise. Ces limites sont un choix, les mêmes que dans site/js/frise.js."""
    conditions = [
        (lon < -30, 0), ((lon > 110) & (lat < 0), 7), ((lat < -11) & (lon > 100), 7), ((lon >= 92) & (lat < 23.5) & (lon > 105) & (lat > 21.5), 6), ((lon >= 92) & (lat < 23.5), 7), ((lon > 150) & (lat < 25), 7),
        ((lat < 12) & (lon < 52), 2), ((lat < 31.7) & (lon < 34.5), 2), ((lat < 38) & (lon < 12) & (lon > -20) & ~((lat > 36) & (lon < -1)), 2), ((lat < 15.5) & (lon < 42), 2),
        ((lon > 34) & (lon < 61) & (lat < 41.5), 3), ((lon > 26.5) & (lon <= 34) & (lat < 41.8), 3), ((lon >= 61) & (lon < 92) & (lat < 35.5), 5), ((lon < 46) & (lat >= 35), 1), ((lon >= 98) & (lat < 43), 6), (lon > 122, 6)]
    r = np.full(lon.shape, 4)
    for c, v in reversed(conditions):
        r = np.where(c, v, r)
    return r


R, AIRE = regions(), np.cos(np.radians(lat))


def une_date(k: int) -> dict:
    d = E["dates"][k]
    duree = (E["dates"][k + 1] if k + 1 < len(E["dates"]) else 2025) - d
    actifs = sorted((i for i, p in enumerate(E["phases"]) if p[1] <= d <= p[2]), key=lambda i: (-E["phases"][i][3], i))
    a = np.asarray(Image.open(f"{ICI}/site/donnees/etats/e_{d}.webp").convert("L")).astype(int)
    n = len(actifs) + 1
    t = np.bincount((a * 8 + R).ravel(), AIRE.ravel(), n * 8).reshape(n, 8)
    x = np.bincount((a * 8 + R).ravel(), (AIRE * lon).ravel(), n * 8).reshape(n, 8)
    y = np.bincount((a * 8 + R).ravel(), (AIRE * lat).ravel(), n * 8).reshape(n, 8)
    # Un petit empire compte aussi : on prend la racine de la surface, fois la durée
    return {E["phases"][i][0]: (np.sqrt(t[j]) * duree, x[j] / np.maximum(t[j], 1e-9), y[j] / np.maximum(t[j], 1e-9)) for j, i in enumerate(actifs, 1)}


if __name__ == "__main__":
    poids = np.zeros((len(E["noms"]), 8))
    sx, sy = np.zeros_like(poids), np.zeros_like(poids)
    with ProcessPoolExecutor(3) as ex:
        for r in ex.map(une_date, range(len(E["dates"])), chunksize=8):
            for e, (t, x, y) in r.items():
                poids[e] += t
                sx[e] += t * x
                sy[e] += t * y
    r = poids.argmax(1)
    i = np.arange(len(r))
    sortie = [[int(r[k]), round(float(sx[k, r[k]] / max(poids[k, r[k]], 1e-9)), 1), round(float(sy[k, r[k]] / max(poids[k, r[k]], 1e-9)), 1)] for k in i]
    json.dump(sortie, open(f"{ICI}/donnees/etats_regions.json", "w"), separators=(",", ":"))
    noms = [n[0] for n in E["noms"]]
    grand = np.zeros(len(noms))
    for p in E["phases"]:
        grand[p[0]] = max(grand[p[0]], p[3])
    for g in range(8):
        print(g, ", ".join(noms[k] for k in sorted(np.nonzero(r == g)[0], key=lambda k: -grand[k])[:26]))

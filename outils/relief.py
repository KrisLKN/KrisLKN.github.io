"""Prépare les images de relief de l'animatique.

    python outils/recuperer.py relief_fin          télécharge ETOPO 2022 et PaleoDEM, écrit donnees/sortie/fresque/
    python outils/relief.py                        écrit apercu/donnees/alt_*, pente_*, cote_* et gros_*
    python outils/relief.py gros_25_34             refait seulement ce gros plan

Les terres et les mers d'aujourd'hui viennent de Natural Earth (paquet npm world-atlas, land-10m.json) :
sans lui, la vallée du Jourdain et les Pays-Bas seraient sous l'eau, parce qu'ils sont plus bas que la mer.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENTREE, SORTIE = f"{ICI}/donnees/sortie/fresque/", f"{ICI}/apercu/donnees/"


def coder(h: np.ndarray) -> np.ndarray:
    """Altitude en mètres vers 0-255 : 128 = niveau de la mer, racine carrée, 8 000 m au plus."""
    return np.clip(np.where(h >= 0, 128 + 127 * np.sqrt(np.clip(h, 0, 8000) / 8000), 128 - 128 * np.sqrt(np.clip(-h, 0, 8000) / 8000)), 0, 255).astype("uint8")


def decoder(v: np.ndarray) -> np.ndarray:
    v = v.astype("float32") - 128
    return np.where(v >= 0, v * v / 127**2 * 8000, -v * v / 128**2 * 8000)


def cote_monde(h: np.ndarray, largeur: int) -> Image.Image:
    """Distance signée à la côte, calculée sur la sphère : 128 sur la côte, 255 à 10 degrés dans les terres, 0 à 10 degrés au large."""
    H = largeur // 2
    terre = np.asarray(Image.fromarray(h.astype("float32")).resize((largeur, H), Image.BILINEAR)) > 0
    lat, lon = np.radians(90 - (np.arange(H) + 0.5) * 180 / H), np.radians((np.arange(largeur) + 0.5) * 360 / largeur - 180)
    X = np.stack([np.outer(np.cos(lat), np.cos(lon)), np.outer(np.cos(lat), np.sin(lon)), np.repeat(np.sin(lat)[:, None], largeur, 1)], -1)
    bord = (np.roll(terre, 1, 1) != terre) | (np.roll(terre, -1, 1) != terre)
    bord[:-1] |= terre[:-1] != terre[1:]
    bord[1:] |= terre[:-1] != terre[1:]
    d, _ = cKDTree(X[bord]).query(X.reshape(-1, 3))
    d = np.degrees(2 * np.arcsin(np.clip(d / 2, 0, 1))).reshape(H, largeur)
    v = 128 + np.where(terre, 1, -1) * np.sqrt(np.clip(d, 0, 10) / 10) * 127
    return Image.fromarray(np.clip(gaussian_filter(v, 0.6, mode=("nearest", "wrap")), 0, 255).astype("uint8"))


def anneaux(fichier: str) -> list:
    """Les contours des terres de world-atlas, déroulés quand ils passent la ligne de changement de date."""
    t = json.load(open(fichier))
    (ex, ey), (tx, ty), arcs, sortie = t["transform"]["scale"], t["transform"]["translate"], [], []
    for arc in t["arcs"]:
        x = y = 0
        p = []
        for dx, dy in arc:
            x, y = x + dx, y + dy
            p.append((x * ex + tx, y * ey + ty))
        arcs.append(p)
    for g in t["objects"]["land"]["geometries"]:
        for poly in g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]:
            for k, ids in enumerate(poly):
                p = []
                for i in ids:
                    q = arcs[i] if i >= 0 else arcs[~i][::-1]
                    p += q if not p else q[1:]
                x0, dec, r = None, 0, []
                for x, y in p:
                    if x0 is not None:
                        dec += -360 if x - x0 > 180 else 360 if x - x0 < -180 else 0
                    x0 = x
                    r.append((x + dec, y))
                if len(r) > 2:
                    if abs(r[-1][0] - r[0][0]) > 300:
                        r += [(r[-1][0], -90), (r[0][0], -90)]
                    sortie.append((k > 0, r))
    return sortie


def masque(an: list, ouest: float, sud: float, large: float, haut: float, L: int, H: int) -> np.ndarray:
    im = Image.new("L", (L * 2, H * 2), 0)
    d = ImageDraw.Draw(im)
    for trou, r in an:
        xs, ys = [x for x, _ in r], [y for _, y in r]
        for s in (-360, 0, 360):
            if max(ys) >= sud and min(ys) <= sud + haut and max(xs) + s >= ouest and min(xs) + s <= ouest + large:
                d.polygon([((x + s - ouest) / large * L * 2, (sud + haut - y) / haut * H * 2) for x, y in r], fill=0 if trou else 255)
    return np.asarray(im.resize((L, H), Image.BOX)).astype("float32") / 255


def gris(f: str) -> np.ndarray:
    return np.asarray(Image.open(ENTREE + f).convert("L"))


def ecrire(a: np.ndarray, f: str, q: int) -> None:
    """Écrit à côté, puis remplace : un arrêt en route ne laisse pas une image vide."""
    Image.fromarray(a).save(f"{SORTIE}{f}.tmp", "WEBP", quality=q, method=6)
    os.replace(f"{SORTIE}{f}.tmp", SORTIE + f)


def fondre(h: np.ndarray, m: np.ndarray) -> np.ndarray:
    return np.maximum(h, 10) * m + np.minimum(h, -10) * (1 - m)


def plans() -> list:
    return json.load(open(f"{ICI}/donnees/gros-plans.json", encoding="utf8"))


def gros_plan(g: dict, an: list) -> None:
    """Quatre bandes de 1 024 points : altitude, pente est, pente nord, distance à la côte."""
    a = gris(f"{g['nom']}_{g['taille']}.webp")
    m = masque(an, g["ouest"], g["sud"], g["largeur"], g["hauteur"], 1024, 1024)
    t, pas = m > 0.5, g["hauteur"] / 1024
    d = gaussian_filter(np.where(t, distance_transform_edt(t), distance_transform_edt(~t)) * pas - pas / 2, 0.6)
    c = np.clip(128 + np.where(t, 1, -1) * np.sqrt(np.clip(d, 0, 10) / 10) * 127, 0, 255).astype("uint8")
    ecrire(np.vstack([coder(fondre(decoder(a[:1024]), m)), a[1024:2048], a[2048:], c]), g["nom"] + ".webp", 72)


def main(terres: str) -> None:
    an = anneaux(terres)
    h, m = decoder(gris("terre-altitude.webp")), masque(an, -180, -90, 360, 180, 4096, 2048)
    ecrire(coder(fondre(h, m)), "alt_0.webp", 88)
    ecrire(np.vstack([gris("terre-pente-est.webp"), gris("terre-pente-nord.webp")]), "pente_0.webp", 74)
    net = np.where(m > 0.5, np.maximum(h, 10), np.minimum(h, -10))
    cote_monde(net, 2048).save(SORTIE + "cote_0.webp", quality=88)
    cote_monde(net + 120, 1024).save(SORTIE + "cote_glace.webp", quality=88)
    for f in sorted(os.listdir(ENTREE)):
        if f.startswith("ancien_"):
            a, age = gris(f), f[7:-5]
            H = a.shape[0] // 3
            alt = Image.fromarray(a[:H]).resize((2720, 1360), Image.BICUBIC)
            alt.save(f"{SORTIE}alt_{age}.webp", quality=82, method=6)
            ecrire(np.vstack([np.asarray(Image.fromarray(a[k * H : (k + 1) * H]).resize((2048, 1024), Image.BICUBIC)) for k in (1, 2)]), f"pente_{age}.webp", 72)
            cote_monde(decoder(np.asarray(alt)), 1024).save(f"{SORTIE}cote_{age}.webp", quality=88)
    for g in plans():
        gros_plan(g, an)


if __name__ == "__main__":
    terres = f"{ICI}/node_modules/world-atlas/land-10m.json"
    choisis = sys.argv[1:]
    if choisis:
        for g in plans():
            if g["nom"] in choisis:
                gros_plan(g, anneaux(terres))
    else:
        main(terres)

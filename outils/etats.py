"""Dessine les États à chaque époque, à partir de Cliopatria (CC BY 4.0) : une image par changement de la source.

    python outils/etats.py <cliopatria.geojson> <dossier de sortie> <world-atlas>

Écrit e_<année>.webp : 2048 × 1024 points, sans perte, un numéro par État à cette date (0 = personne dans la source).
terres-corrigees.csv : terres que la source donne au mauvais État (l'Islande au Danemark jusqu'en 2024), avec la raison.

Écrit etats_brut.json : les États, leur teinte, et pour chaque phase ses dates, sa surface et la place de son nom.
Le numéro d'un État à une date est son rang : États actifs triés par surface décroissante, puis par ordre dans le fichier.
"""
import collections
import csv
import json
import math
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapely
from contours import geometries
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.geometry import LineString, MultiPolygon, Polygon, box
from shapely.ops import split, unary_union

L, H, TEINTES = 2048, 1024, 12
FICHIER, SORTIE, ATLAS = sys.argv[1:4]
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def charger() -> list:
    d = json.load(open(FICHIER, encoding="utf8"))
    # Un nom entre parenthèses est un ensemble (« (Roman Empire) ») : on garde ses membres
    etats = [f for f in d["features"] if f["properties"]["Type"] == "POLITY" and not f["properties"]["Name"].startswith("(")]
    ensembles = [f for f in d["features"] if f["properties"]["Type"] == "POLITY" and f["properties"]["Name"].startswith("(") and not re.match(r"\((Personal union|Allegiance|Commonwealth)", f["properties"]["Name"])]
    return [fiche(f) for f in etats], [fiche(f) for f in ensembles]


def fiche(f: dict) -> dict:
    return {"nom": re.sub(r"^\((.*)\)$", r"\1", f["properties"]["Name"].strip()), "de": f["properties"]["FromYear"], "a": f["properties"]["ToYear"], "aire": round(f["properties"]["Area"]), "wiki": (f["properties"]["Wikipedia"] or "").strip(), "membre": f["properties"]["MemberOf"] or "",
             "anneaux": [p[0] for p in (f["geometry"]["coordinates"] if f["geometry"]["type"] == "MultiPolygon" else [f["geometry"]["coordinates"]])]}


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


def completer(etats: list, ensembles: list) -> list:
    """Certains ensembles n'ont pour membres que des personnes : Dioclétien et Maximien, les fils de Clovis, Charlemagne.
    Sans eux, l'Empire romain de 300 ou l'Empire carolingien disparaissent. On garde donc un ensemble quand 40 % de ses terres ne sont à personne d'autre."""
    ajoutes = []
    for an in sorted({g["de"] for g in ensembles}):
        im = Image.new("L", (L, H), 0)
        dr = ImageDraw.Draw(im)
        for e in etats + ajoutes:
            if e["de"] <= an <= e["a"]:
                for a in e["anneaux"]:
                    dessiner(dr, a, 1)
        pris = np.asarray(im) > 0
        # Le plus petit ensemble d'abord : la Francie occidentale avant l'Empire carolingien
        for g in sorted((g for g in ensembles if g["de"] == an), key=lambda g: g["aire"]):
            m = Image.new("L", (L, H), 0)
            dm = ImageDraw.Draw(m)
            for a in g["anneaux"]:
                dessiner(dm, a, 1)
            m = np.asarray(m) > 0
            if m.sum() >= 12 and (m & ~pris).sum() >= 0.4 * m.sum():
                ajoutes.append(g)
                pris |= m
    print(len(ajoutes), "ensembles gardés :", ", ".join(f"{n} ({k})" for n, k in collections.Counter(g["nom"] for g in ajoutes).most_common()), flush=True)
    return etats + ajoutes


def surface(g) -> float:
    return sum(shapely.transform(p, lambda a: np.c_[a[:, 0] * np.pi / 180, np.sin(np.radians(a[:, 1]))]).area for p in morceaux(g)) * 6371**2


def morceaux(g) -> list:
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if isinstance(p, Polygon) and not p.is_empty]


def anneaux(g) -> list:
    """Les anneaux d'une forme, sans trou : une forme trouée est coupée en travers de son trou."""
    r = []
    for p in morceaux(g):
        if p.interiors:
            x = p.interiors[0].centroid.x
            r += anneaux(split(p, LineString([(x, -91), (x, 91)])))
        elif len(p.exterior.coords) >= 4:
            r.append([list(c) for c in p.exterior.coords])
    return r


def derouler(anneau: list) -> list:
    p, d = [tuple(anneau[0][:2])], 0
    for (x0, *_), (x, y, *_) in zip(anneau, anneau[1:]):
        d += -360 if x - x0 > 180 else 360 if x - x0 < -180 else 0
        p.append((x + d, y))
    return p


def corriger(etats: list) -> list:
    """Donne à leur vrai État les terres de terres-corrigees.csv, aux dates dites. Le reste de la source ne bouge pas."""
    G = geometries(ATLAS)
    rang = {}
    for e in etats:
        rang.setdefault(e["nom"], len(rang))
    for c in csv.DictReader(open(f"{ICI}/donnees/terres-corrigees.csv", encoding="utf8")):
        de, a = int(c["de"]), int(c["a"])
        terre = unary_union([G[k][2] for k in c["pays"].split()])
        if c["lon_min"] or c["lon_max"]:
            terre = terre.intersection(box(float(c["lon_min"] or -180), -90, float(c["lon_max"] or 180), 90))
        # Les côtes et les frontières de la source ne tombent pas juste sur celles d'aujourd'hui : un petit débord
        large = terre.buffer(0.12)
        x0, y0, x1, y1 = large.bounds
        # « - » : personne ne perd, on ne remplit que les terres sans État
        if c["perdant"] == "-":
            autres = [(e["de"], e["a"], unary_union(f)) for e in etats if e["de"] <= a and e["a"] >= de for f in [[Polygon(derouler(r)).buffer(0) for r in e["anneaux"] if len(r) >= 4 and min(p[0] for p in r) <= x1 and max(p[0] for p in r) >= x0 and min(p[1] for p in r) <= y1 and max(p[1] for p in r) >= y0]] if f]
        reste, gains = [], []
        for e in etats:
            if e["nom"] == c["etat"] or e["a"] < de or e["de"] > a or (c["perdant"] and e["nom"] != c["perdant"]):
                reste.append(e)
                continue
            garde, pris = [], []
            for r in e["anneaux"]:
                xs, ys = [p[0] for p in r], [p[1] for p in r]
                if min(xs) > x1 or max(xs) < x0 or min(ys) > y1 or max(ys) < y0 or len(r) < 4:
                    garde.append(r)
                    continue
                p = Polygon(derouler(r)).buffer(0)
                q = p.intersection(large)
                if surface(q) < 1:
                    garde.append(r)
                    continue
                pris.append(q)
                garde += anneaux(p.difference(large).buffer(-0.02).buffer(0.02))
            if not pris:
                reste.append(e)
                continue
            pris = unary_union(pris)
            for d, f in ((e["de"], de - 1), (a + 1, e["a"])):
                if d <= f:
                    reste.append({**e, "de": d, "a": f})
            d, f = max(de, e["de"]), min(a, e["a"])
            if garde:
                reste.append({**e, "de": d, "a": f, "anneaux": garde, "aire": max(1, round(e["aire"] - surface(pris)))})
            gains.append((d, f, pris))
        vide = c["perdant"] == "-"
        if c["perdant"] and not vide and not gains:
            print("sans effet :", c["pays"], c["de"], c["etat"])
        # L'État qui reçoit : ses phases déjà là s'agrandissent, les années vides en reçoivent une nouvelle
        bornes = sorted({de, a + 1} | {x for e in reste if e["nom"] == c["etat"] and e["de"] <= a and e["a"] >= de for x in (e["de"], e["a"] + 1) if de < x <= a} | {x for d, f, _ in gains + (autres if c["perdant"] == "-" else []) for x in (d, f + 1) if de < x <= a})
        etats = []
        prets = []
        for e in reste:
            if e["nom"] == c["etat"] and e["de"] <= a and e["a"] >= de:
                prets.append(e)
            else:
                etats.append(e)
        for e in prets:
            for d, f in ((e["de"], de - 1), (a + 1, e["a"])):
                if d <= f:
                    etats.append({**e, "de": d, "a": f})
        for d, suivant in zip(bornes, bornes[1:]):
            f = suivant - 1
            pris = [g for u, v, g in gains if u <= d and v >= f]
            if vide:
                libre = terre.difference(unary_union([g for u, v, g in autres if u <= d and v >= f])).buffer(-0.05).buffer(0.05)
                if surface(libre) < 5000:
                    etats += [{**e, "de": d, "a": f} for e in prets if e["de"] <= d and e["a"] >= f]
                    continue
                pris = [libre]
            if c["perdant"] and not vide and not pris:
                etats += [{**e, "de": d, "a": f} for e in prets if e["de"] <= d and e["a"] >= f]
                continue
            t = unary_union(pris + ([] if c["perdant"] else [terre]))
            la = [e for e in prets if e["de"] <= d and e["a"] >= f]
            if la:
                e = max(la, key=lambda e: e["aire"])
                etats += [{**x, "de": d, "a": f} for x in la if x is not e]
                deja = unary_union([Polygon(derouler(r)).buffer(0) for r in e["anneaux"] if len(r) >= 4 and min(p[0] for p in r) <= x1 and max(p[0] for p in r) >= x0 and min(p[1] for p in r) <= y1 and max(p[1] for p in r) >= y0] or [Polygon()])
                etats.append({**e, "de": d, "a": f, "anneaux": e["anneaux"] + anneaux(t), "aire": round(e["aire"] + max(0, surface(t.difference(deja))))})
            else:
                etats.append({"nom": c["etat"], "de": d, "a": f, "aire": max(1, round(surface(t))), "wiki": c["wiki"], "membre": "", "anneaux": anneaux(t)})
    # Des phases qui se suivent sans changer se rejoignent, pour ne pas faire d'images inutiles
    etats.sort(key=lambda e: (e["nom"], e["de"], -e["aire"]))
    sortie = []
    for e in etats:
        av = next((x for x in reversed(sortie[-6:]) if x["nom"] == e["nom"] and x["a"] == e["de"] - 1 and x["aire"] == e["aire"] and x["anneaux"] == e["anneaux"]), None)
        if av:
            av["a"] = e["a"]
        else:
            sortie.append(dict(e))
    # L'ordre de la source est gardé : les numéros des États ne bougent pas, les nouveaux viennent après
    return sorted(sortie, key=lambda e: (rang.get(e["nom"], len(rang)), e["de"]))


CACHE = f"{SORTIE}/.ensembles.json"
_etats, _ens = charger()
if os.path.exists(CACHE):  # les processus parallèles relisent le choix, ils ne le refont pas
    _ix = json.load(open(CACHE))
    ETATS = _etats + [_ens[i] for i in _ix]
else:
    os.makedirs(SORTIE, exist_ok=True)
    ETATS = completer(_etats, _ens)
    json.dump([next(i for i, g in enumerate(_ens) if g is x) for x in ETATS[len(_etats):]], open(CACHE, "w"))
ETATS = corriger(ETATS)
DATES = sorted({e["de"] for e in ETATS} | {e["a"] + 1 for e in ETATS if e["a"] < 2024})


def une_date(an: int) -> tuple:
    actifs = sorted((i for i, e in enumerate(ETATS) if e["de"] <= an <= e["a"]), key=lambda i: (-ETATS[i]["aire"], i))
    im = Image.new("L", (L, H), 0)
    dr = ImageDraw.Draw(im)
    assert len(actifs) < 256, (an, len(actifs))
    for k, i in enumerate(actifs, 1):
        for a in ETATS[i]["anneaux"]:
            dessiner(dr, a, k)
    im.save(f"{SORTIE}/e_{an}.webp", lossless=True, quality=100, method=6)
    a = np.asarray(im)
    # Qui touche qui, et sur quelle longueur
    contacts = collections.Counter()
    for A, B in ((a, np.roll(a, -1, 1)), (a[1:], a[:-1])):
        q = (A != B) & (A > 0) & (B > 0)
        for x, y in zip(A[q].tolist(), B[q].tolist()):
            contacts[tuple(sorted((actifs[x - 1], actifs[y - 1])))] += 1
    # Place du nom : le point le plus loin des bords, pour les phases qui commencent à cette date
    places, nouveaux = {}, [k for k, i in enumerate(actifs, 1) if ETATS[i]["de"] == an]
    if nouveaux:
        large = np.concatenate([a, a[:, : L // 4]], 1)
        bord = np.zeros(large.shape, bool)
        bord[:, 1:] |= large[:, 1:] != large[:, :-1]
        bord[1:] |= large[1:] != large[:-1]
        lat = np.radians(90 - (np.arange(H) + 0.5) * 180 / H)
        dist = ndimage.distance_transform_edt(~bord) * np.sqrt(np.clip(np.cos(lat), 0.05, 1))[:, None]
        for k in nouveaux:
            m = large == k
            if m.any():
                y, x = np.unravel_index(np.argmax(np.where(m, dist, -1)), large.shape)
                places[actifs[k - 1]] = [round(((x % L) + 0.5) * 360 / L - 180, 1), round(90 - (y + 0.5) * 180 / H, 1), round(float(dist[y, x]) * 360 / L, 1)]
    return an, len(actifs), {f"{x},{y}": n for (x, y), n in contacts.items()}, places


def main() -> None:
    os.makedirs(SORTIE, exist_ok=True)
    noms = {}
    for e in ETATS:
        noms.setdefault(e["nom"], len(noms))
    touche, places = collections.Counter(), {}
    with ProcessPoolExecutor(3) as ex:
        for n, (an, nb, c, p) in enumerate(ex.map(une_date, DATES)):
            duree = (DATES[n + 1] if n + 1 < len(DATES) else 2025) - an
            for cle, v in c.items():
                x, y = map(int, cle.split(","))
                a, b = sorted((noms[ETATS[x]["nom"]], noms[ETATS[y]["nom"]]))
                if a != b:
                    touche[a, b] += v * min(duree, 40)
            places.update(p)
            if n % 60 == 0:
                print(an, nb, "États", flush=True)
    # Une teinte par État, la même pour toujours : la moins gênante parmi ses voisins, en commençant par les plus grands
    voisins, poids = collections.defaultdict(dict), collections.Counter()
    for (a, b), v in touche.items():
        voisins[a][b] = voisins[b][a] = v
    for e in ETATS:
        poids[noms[e["nom"]]] += math.sqrt(e["aire"]) * min(60, e["a"] - e["de"] + 1)
    teinte, usage = {}, collections.Counter()
    for k, _ in poids.most_common():
        gene = collections.Counter({t: 0 for t in range(1, TEINTES + 1)})
        for v, w in voisins[k].items():
            if v in teinte:
                gene[teinte[v]] += w
        teinte[k] = min(range(1, TEINTES + 1), key=lambda t: (gene[t], usage[t], t))
        usage[teinte[k]] += 1
    reste = sum(w for (a, b), w in touche.items() if teinte[a] == teinte[b])
    wiki = {}
    for e in sorted(ETATS, key=lambda e: e["aire"]):
        if e["wiki"]:
            wiki[e["nom"]] = e["wiki"]
    json.dump({"dates": DATES, "noms": [[n, teinte[k], wiki.get(n, "")] for n, k in noms.items()], "phases": [[noms[e["nom"]], e["de"], e["a"], e["aire"], *places.get(i, [0, 0, 0])] for i, e in enumerate(ETATS)], "ensembles": sorted({m.strip() for e in ETATS for m in e["membre"].split(";") if m.strip()})}, open(f"{SORTIE}/etats_brut.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print(len(DATES), "dates,", len(noms), "États,", len(ETATS), "phases,", sum(1 for i in range(len(ETATS)) if i not in places), "sans place ;", f"frontières entre deux teintes pareilles : {reste / max(1, sum(touche.values())):.2%}")


if __name__ == "__main__":
    main()

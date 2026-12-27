"""Dessine les États à chaque époque, à partir de Cliopatria (CC BY 4.0) : une image par changement de la source.

    python outils/etats.py <cliopatria.geojson> <dossier de sortie>

Écrit e_<année>.webp : 2048 × 1024 points, sans perte, un numéro par État à cette date (0 = personne dans la source).
Écrit etats_brut.json : les États, leur teinte, et pour chaque phase ses dates, sa surface et la place de son nom.
Le numéro d'un État à une date est son rang : États actifs triés par surface décroissante, puis par ordre dans le fichier.
"""
import collections
import json
import math
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

L, H, TEINTES = 2048, 1024, 12
FICHIER, SORTIE = sys.argv[1], sys.argv[2]


def charger() -> list:
    d = json.load(open(FICHIER, encoding="utf8"))
    # Un nom entre parenthèses est un ensemble (« (Roman Empire) ») : on garde ses membres, jamais les deux
    garde = [f for f in d["features"] if f["properties"]["Type"] == "POLITY" and not f["properties"]["Name"].startswith("(")]
    return [{"nom": f["properties"]["Name"].strip(), "de": f["properties"]["FromYear"], "a": f["properties"]["ToYear"], "aire": round(f["properties"]["Area"]), "wiki": (f["properties"]["Wikipedia"] or "").strip(), "membre": f["properties"]["MemberOf"] or "",
             "anneaux": [p[0] for p in (f["geometry"]["coordinates"] if f["geometry"]["type"] == "MultiPolygon" else [f["geometry"]["coordinates"]])]} for f in garde]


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


ETATS = charger()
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

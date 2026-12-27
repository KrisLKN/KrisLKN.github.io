"""Prépare une fiche par pays : contour, voyage sur les plaques, États successifs, chiffres, fossiles, traces, personnes, événements, monuments.

    python outils/pays.py <dossier monde-data> <world-atlas>      écrit site/donnees/pays/<CODE>.json, pays.json et pays.webp

Les frontières sont celles d'aujourd'hui (Natural Earth). Tout ce qui est compté « ici » est compté à l'intérieur de ce contour.
"""
import collections
import csv
import json
import math
import os
import sys

import duckdb
import numpy as np
import pycountry
import shapely
from PIL import Image, ImageDraw
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import unary_union

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MONDE, ATLAS = sys.argv[1], sys.argv[2]
SORTIE = f"{ICI}/site/donnees/"
con = duckdb.connect()
L, H = 2048, 1024


def geometries() -> dict:
    """Les pays de world-atlas, déroulés quand ils passent la ligne de changement de date."""
    t = json.load(open(f"{ATLAS}/countries-50m.json"))
    (ex, ey), (tx, ty), arcs = t["transform"]["scale"], t["transform"]["translate"], []
    for arc in t["arcs"]:
        x = y = 0
        p = []
        for dx, dy in arc:
            x, y = x + dx, y + dy
            p.append((x * ex + tx, y * ey + ty))
        arcs.append(p)

    def anneau(l):
        p = []
        for i in l:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            p += a if not p else a[1:]
        return p

    sortie = {}
    for g in t["objects"]["countries"]["geometries"]:
        polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        geo = unary_union([Polygon(anneau(p[0]), [anneau(q) for q in p[1:]]).buffer(0) for p in polys])
        nom = g["properties"]["name"]
        c = pycountry.countries.get(numeric=str(g["id"]).zfill(3)) if g.get("id") else None
        code = c.alpha_2 if c else {"Kosovo": "XK"}.get(nom)
        # Deux formes portent parfois le même code (l'Australie et de petites îles) : on les réunit sous le nom de la plus grande
        if code and code in sortie:
            autre = sortie[code]
            nom, geo = nom if geo.area > autre[2].area else autre[0], unary_union([geo, autre[2]])
        if code:
            sortie[code] = (nom, c.alpha_3 if c else "XKX", geo)
    return sortie


def recoller(geo):
    """Un pays coupé par la ligne de changement de date (Russie, Fidji) est remis d'un seul tenant."""
    p = list(geo.geoms) if isinstance(geo, MultiPolygon) else [geo]
    if min(x.bounds[0] for x in p) < -179.9 and max(x.bounds[2] for x in p) > 179.9:
        est = sum(x.area for x in p if x.centroid.x > 0) >= sum(x.area for x in p if x.centroid.x <= 0)
        p = [shapely.transform(x, lambda a: a + [360, 0]) if est and x.centroid.x < 0 else shapely.transform(x, lambda a: a - [360, 0]) if not est and x.centroid.x > 0 else x for x in p]
        return unary_union([x.buffer(0.02) for x in p]).buffer(-0.02)
    return geo


def aire(geo) -> float:
    p = list(geo.geoms) if isinstance(geo, MultiPolygon) else [geo]
    return sum(shapely.transform(x, lambda a: np.c_[a[:, 0] * np.pi / 180, np.sin(np.radians(a[:, 1]))]).area for x in p) * 6371**2


def principale(geo):
    """La partie principale du pays : le plus grand morceau, et tout ce qui est à moins de 15 degrés de lui. C'est un choix."""
    p = sorted(geo.geoms, key=aire, reverse=True) if isinstance(geo, MultiPolygon) else [geo]
    grand = p[0]
    garde = [x for x in p if x.distance(grand) < 15 and aire(x) > aire(grand) * 0.0006]
    # Un archipel sans grande île : tout compte
    return unary_union(garde)


def vecteurs(lon, lat):
    a, b = np.radians(lat), np.radians(lon)
    return np.stack([np.cos(a) * np.cos(b), np.sin(a), -np.cos(a) * np.sin(b)], -1)


def rotation(P: np.ndarray, Q: np.ndarray) -> np.ndarray:
    """La rotation qui amène au mieux les points P sur les points Q (méthode de Kabsch)."""
    u, _, vt = np.linalg.svd(P.T @ Q)
    d = np.sign(np.linalg.det(vt.T @ u.T))
    return vt.T @ np.diag([1, 1, d]) @ u.T


def quaternion(m: np.ndarray) -> list:
    w = math.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    if w > 1e-3:
        q = [(m[2, 1] - m[1, 2]) / (4 * w), (m[0, 2] - m[2, 0]) / (4 * w), (m[1, 0] - m[0, 1]) / (4 * w), w]
    else:
        v, e = np.linalg.eigh((m + m.T) / 2)
        a = e[:, np.argmax(v)]
        q = [*a, 0]
    n = math.sqrt(sum(x * x for x in q))
    return [round(x / n, 4) for x in q]


def series() -> dict:
    """Les quatre chiffres suivis depuis 1800 (Gapminder, CC BY 4.0), sans les projections, et la population plus ancienne (Maddison, CC BY 4.0)."""
    import openpyxl

    s = collections.defaultdict(dict)
    iso = {r["country"]: r["iso3166_1_alpha3"].upper() for r in csv.DictReader(open(f"{MONDE}/pays_fasttrack__ddf--entities--geo--country.csv", encoding="utf8")) if r["iso3166_1_alpha3"]}
    for nom, fichier, fin in (("pop", "pop", 2024), ("pib", "gdp_pcap", 2024), ("vie", "lex", 2025), ("mortalite", "child_mortality_0_5_year_olds_dying_per_1000_born", 2021)):
        for r in csv.DictReader(open(f"{MONDE}/pays_fasttrack__ddf--datapoints--{fichier}--by--country--time.csv", encoding="utf8")):
            a, v = int(r["time"]), r[fichier]
            if a <= fin and v and r["country"] in iso:
                s[iso[r["country"]]].setdefault(nom, {})[a] = float(v)
    w = openpyxl.load_workbook(f"{MONDE}/richesse_mpd2023_web.xlsx", read_only=True)["Population"]
    for i, l in enumerate(w.iter_rows(values_only=True)):
        if i == 2:
            codes = l
        elif i > 2 and isinstance(l[0], int) and l[0] < 1800:
            for c, v in zip(codes[1:], l[1:]):
                if v and c:
                    s[c].setdefault("ancienne", {})[l[0]] = float(v) * 1000
    return s


def main() -> None:
    os.makedirs(f"{SORTIE}pays", exist_ok=True)
    G = geometries()
    chiffres = series()
    codes = sorted(c for c, (n, a3, g) in G.items() if (a3 in chiffres and "pop" in chiffres[a3]) or aire(g) > 2000)
    codes = [c for c in codes if c not in ("AQ",)]
    print(len(codes), "pays")
    # Une image où chaque point porte le numéro de son pays
    im = Image.new("L", (L * 2, H * 2), 0)
    dr = ImageDraw.Draw(im)
    contours, fiches = {}, {}
    for k, c in sorted(enumerate(codes, 1), key=lambda x: -aire(G[x[1]][2])):
        for p in G[c][2].geoms if isinstance(G[c][2], MultiPolygon) else [G[c][2]]:
            dr.polygon([((x + 180) / 360 * L * 2, (90 - y) / 180 * H * 2) for x, y in p.exterior.coords], fill=k)
    grille = np.asarray(im)
    Image.fromarray(grille[::2, ::2]).save(f"{SORTIE}pays.webp", lossless=True, quality=100, method=6)

    # Le voyage sur les plaques, tous les 5 millions d'années
    A = [np.load(f"{MONDE}/positions_anciennes.npz"), np.load(f"{MONDE}/positions_tres_anciennes.npz")]
    temps = np.concatenate([a["temps"] for a in A])
    lat, lon = np.concatenate([a["latitude"] for a in A]), np.concatenate([a["longitude"] for a in A])
    absent = lat == 32767
    glon, glat = np.meshgrid(np.arange(-179.5, 180, 1.0), np.arange(89.5, -90, -1.0))
    glon, glat = glon.ravel(), glat.ravel()
    V0 = vecteurs(glon, glat)
    relief = np.load(f"{MONDE}/relief_ancien.npz")
    dem = {int(k[2:]): relief[k] for k in relief.files}

    for k, c in enumerate(codes, 1):
        nom, a3, geo = G[c]
        r = principale(recoller(geo))
        ctr = vecteurs(*np.array([x for p in (r.geoms if isinstance(r, MultiPolygon) else [r]) for x in p.exterior.coords]).T)
        centre = ctr.mean(0)
        centre /= np.linalg.norm(centre)
        rayon = float(np.degrees(np.arccos(np.clip(ctr @ centre, -1, 1)).max()))
        # Contour : assez fin pour l'écran, assez léger pour le réseau
        s = r.simplify(max(0.004, rayon * 0.004))
        anneaux = []
        for p in sorted(s.geoms, key=lambda x: -x.area) if isinstance(s, MultiPolygon) else [s]:
            if p.is_empty or len(p.exterior.coords) < 4:
                continue
            anneaux.append([round(v, 2 if rayon > 3 else 3) for x in p.exterior.coords[:-1] for v in x])
            anneaux += [[round(v, 2) for x in q.coords[:-1] for v in x] for q in p.interiors if Polygon(q).area > p.area * 0.002]
        anneaux = anneaux[:60]
        contours[c] = (centre, rayon)
        # Les points de la grille qui sont dans le pays ; pour un petit pays, les plus proches
        dedans = shapely.contains_xy(r, glon, glat) | shapely.contains_xy(r, glon + 360, glat) | shapely.contains_xy(r, glon - 360, glat)
        proches = np.argsort(-(V0 @ centre))[:9]
        pts = np.nonzero(dedans)[0] if dedans.sum() >= 6 else np.unique(np.concatenate([np.nonzero(dedans)[0], proches]))
        voyage, mer, latitudes = [], [], []
        for t, age in enumerate(temps):
            ok = pts[~absent[t, pts]]
            if len(ok) < max(1, 0.34 * len(pts)):
                voyage.append(None)
                mer.append(None)
                latitudes.append(None)
                continue
            Q = vecteurs(lon[t, ok] / 100, lat[t, ok] / 100)
            R = np.eye(3) if age == 0 else rotation(V0[ok], Q)
            voyage.append(quaternion(R))
            m = R @ centre
            latitudes.append(round(float(np.degrees(np.arcsin(np.clip(m[1], -1, 1))))))
            if int(age) in dem:
                d = dem[int(age)]
                h, l = d.shape
                y = np.clip(((90 - lat[t, ok] / 100) / 180 * h).astype(int), 0, h - 1)
                x = np.clip(((lon[t, ok] / 100 + 180) / 360 * l).astype(int), 0, l - 1)
                mer.append(round(float((d[y, x] < 0).mean() * 100)))
            else:
                mer.append(None)
        fiches[c] = {"code": c, "trois": a3, "anneaux": anneaux, "centre": [round(float(np.degrees(np.arcsin(centre[1]))), 2), round(float(np.degrees(np.arctan2(-centre[2], centre[0]))), 2)], "rayon": round(rayon, 2), "aire": round(aire(geo)), "ages": [int(x) for x in temps] if k == 1 else None, "voyage": voyage, "mer": mer, "latitudes": latitudes}

    # Les États successifs, lus sur les cartes
    E = json.load(open(f"{ICI}/donnees/etats_brut.json", encoding="utf8"))
    corrige = json.load(open(f"{SORTIE}etats.json", encoding="utf8"))["phases"]  # mêmes phases, noms corrigés
    # Les parts sont comptées sur la partie principale du pays, celle du bloc : sans la Guyane pour la France
    im2 = Image.new("L", (L * 2, H * 2), 0)
    dr2 = ImageDraw.Draw(im2)
    for k, c in sorted(enumerate(codes, 1), key=lambda x: -aire(G[x[1]][2])):
        r = principale(recoller(G[c][2]))
        for p in r.geoms if isinstance(r, MultiPolygon) else [r]:
            for dx in (-360, 0, 360):
                dr2.polygon([((x + dx + 180) / 360 * L * 2, (90 - y) / 180 * H * 2) for x, y in p.exterior.coords], fill=k)
    qui_partout, fin = np.asarray(im), np.asarray(im2)
    AIRE = np.repeat(np.cos(np.radians(90 - (np.arange(H * 2) + 0.5) * 90 / H))[:, None], L * 2, 1)
    total = np.bincount(fin.ravel(), AIRE.ravel(), len(codes) + 1)
    parts = [collections.defaultdict(list) for _ in range(len(codes) + 1)]
    par_debut = collections.defaultdict(list)
    for q in corrige:
        par_debut[q[3], q[4], q[5]].append(q)
    for n, d in enumerate(E["dates"]):
        fin_d = (E["dates"][n + 1] if n + 1 < len(E["dates"]) else 2025) - 1
        actifs = sorted((i for i, p in enumerate(E["phases"]) if p[1] <= d <= p[2]), key=lambda i: (-E["phases"][i][3], i))
        vrais = [next((q[0] for q in par_debut.get((E["phases"][i][3], E["phases"][i][4], E["phases"][i][5]), []) if q[1] <= d <= q[2]), E["phases"][i][0]) for i in actifs]
        a = np.asarray(Image.open(f"{SORTIE}etats/e_{d}.webp").convert("L")).repeat(2, 0).repeat(2, 1).astype(np.int64)
        b = np.bincount((fin.astype(np.int64) * 256 + a).ravel(), AIRE.ravel(), (len(codes) + 1) * 256).reshape(-1, 256)
        for k in range(1, len(codes) + 1):
            for v in np.nonzero(b[k, 1:] > total[k] * 0.02)[0] + 1:
                e = vrais[v - 1]
                q = float(b[k, v] / total[k])
                l = parts[k][e]
                if l and l[-1][1] >= d - 1:
                    l[-1] = [l[-1][0], fin_d, max(l[-1][2], q)]
                else:
                    l.append([d, fin_d, q])
        if n % 100 == 0:
            print("cartes", n, flush=True)
    for k, c in enumerate(codes, 1):
        l = [[e, x[0], x[1], round(x[2] * 100)] for e, y in parts[k].items() for x in y if x[2] >= 0.08 or total[k] < 60]
        l.sort(key=lambda x: (x[1], -x[3]))
        fiches[c]["etats"] = [v for x in l for v in x]

    # Les chiffres
    for c in codes:
        s = chiffres.get(G[c][1], {})
        court = lambda v: float(f"{v:.4g}")
        for nom in ("pop", "pib", "vie", "mortalite"):
            if nom in s:
                a = sorted(s[nom])
                fiches[c][nom] = [a[0], *[court(s[nom].get(x, float("nan"))) if x in s[nom] else None for x in range(a[0], a[-1] + 1)]]
        if "ancienne" in s:
            fiches[c]["ancienne"] = [v for a in sorted(s["ancienne"]) for v in (a, court(s["ancienne"][a]))]

    # Fossiles : les genres trouvés dans le sol du pays d'aujourd'hui
    for cc, g, n, vieux, jeune in con.execute(f"select cc, genus, count(distinct collection_no), max(max_ma::double), min(min_ma::double) from '{MONDE}/fossiles_decouvertes.parquet' where genus is not null and min_ma::double >= 60 group by 1, 2").fetchall():
        c = {"UK": "GB", "EL": "GR"}.get(cc, cc)
        if c in fiches:
            fiches[c].setdefault("fossiles", []).append([g, n, vieux, jeune])
    for c in codes:
        if "fossiles" in fiches[c]:
            fiches[c]["fossiles"].sort(key=lambda x: (-x[1], x[0]))
            fiches[c]["fossiles_genres"] = len(fiches[c]["fossiles"])
            fiches[c]["fossiles"] = fiches[c]["fossiles"][:60]

    # Traces humaines : combien de siècles datés, et la plus ancienne
    import base64

    a = np.frombuffer(base64.b64decode(json.load(open(f"{SORTIE}traces.json"))["b"]), "int16").reshape(4, -1)
    noms = json.load(open(f"{SORTIE}traces_noms.json", encoding="utf8"))
    tla, tlo = a[0] / 360, a[1] / 180
    qui = qui_partout[np.clip(((90 - tla) / 180 * H * 2).astype(int), 0, H * 2 - 1), np.clip(((tlo + 180) / 360 * L * 2).astype(int), 0, L * 2 - 1)]
    for k, c in enumerate(codes, 1):
        i = np.nonzero(qui == k)[0]
        if not len(i):
            continue
        d, f = a[2, i].astype(int) * 2, a[3, i].astype(int) * 2
        o = i[np.argmin(d + f)]
        bornes = [-55000, -40000, -30000, -20000, -15000, -10000, -8000, -6000, -5000, -4000, -3300, -2000, -1000, 1, 500, 1000, 1500, 1950]
        m = (d + f) / 2
        fiches[c]["traces"] = {"n": len(i), "vieille": [int(a[2, o]) * 2, int(a[3, o]) * 2, noms.get(f"{round(a[0, o] / 360, 2):g},{round(a[1, o] / 180, 2):g}", "")], "par": [int(((m >= bornes[j]) & (m < bornes[j + 1])).sum()) for j in range(len(bornes) - 1)]}
    for nom, garde in (("gens", 60), ("faits", 40), ("monuments", 24)):
        f = f"{ICI}/donnees/sortie/{nom}.json"
        if not os.path.exists(f):
            continue
        for x in json.load(open(f, encoding="utf8")):  # du plus connu au moins connu
            fr, en, de, a, la, lo, desc, n, q = x
            k = 0
            Y, X = int((90 - la) / 180 * H * 2), int((lo + 180) / 360 * L * 2)
            for r in range(3):
                z = qui_partout[max(0, Y - r) : Y + r + 1, max(0, X - r) : X + r + 1]
                if z.max():
                    k = np.bincount(z[z > 0]).argmax()
                    break
            if not k:
                continue
            l = fiches[codes[k - 1]].setdefault(nom, [])
            # Les plus connus du pays, et au moins quelques-uns par époque
            ep = sum(de >= b for b in (-500, 500, 1450, 1760, 1914, 1945, 1991))
            if len(l) < garde or sum(e == ep for *_, e in l) < 5:
                l.append([fr, 0 if en == fr else en, de, a, la, lo, desc[0], desc[1], ep])
        for c in codes:
            if nom in fiches[c]:
                fiches[c][nom] = [e[:-1] for e in fiches[c][nom]]
    json.dump({"codes": codes, "lieux": [[*fiches[c]["centre"], fiches[c]["rayon"], fiches[c]["aire"]] for c in codes], "ages": [int(x) for x in temps]}, open(f"{SORTIE}pays.json", "w"), separators=(",", ":"))
    for c in codes:
        fiches[c].pop("ages", None)
        json.dump(fiches[c], open(f"{SORTIE}pays/{c}.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print("poids moyen", sum(os.path.getsize(f"{SORTIE}pays/{c}.json") for c in codes) // len(codes))


if __name__ == "__main__":
    main()

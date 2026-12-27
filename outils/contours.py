"""Les contours des pays d'aujourd'hui (Natural Earth, par world-atlas) : partagés par pays.py et etats.py."""
import json

import pycountry
from shapely.geometry import Polygon
from shapely.ops import unary_union


def geometries(atlas: str) -> dict:
    """Les pays de world-atlas, déroulés quand ils passent la ligne de changement de date."""
    t = json.load(open(f"{atlas}/countries-50m.json"))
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
        # Un contour qui passe la ligne de changement de date est déroulé : 179, puis 181, pas -179
        q, d = [p[0]], 0
        for (x0, _), (x, y) in zip(p, p[1:]):
            d += -360 if x - x0 > 180 else 360 if x - x0 < -180 else 0
            q.append((x + d, y))
        return q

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

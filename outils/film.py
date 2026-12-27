"""Prépare site/donnees/film.json à partir des plans de cinematique/*.json.

    python outils/film.py

À relancer après chaque changement d'un plan. Le programme dit quelles images manquent, et comment les fabriquer.
"""
import glob
import json
import os

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = f"{ICI}/site/donnees/"
GROS = json.load(open(f"{ICI}/donnees/gros-plans.json", encoding="utf8"))
ETATS = json.load(open(f"{ICI}/donnees/etats_brut.json", encoding="utf8"))
DATES = ETATS["dates"]
AGES = sorted(int(f[4:-5]) for f in os.listdir(IMAGES) if f.startswith("alt_") and f != "alt_0.webp")
# Zones cultivées : [latitude, longitude, rayon au début, rayon à la fin], en degrés. Dessin approximatif autour des foyers connus.
FOYERS = {
    "05-3": [[34.5, 41, 2, 11]],
    "05-4": [[34.5, 41, 11, 16], [33, 113, 1, 11], [18, -98, 1, 7], [-10, -75, 1, 8], [-5.8, 144.3, 1, 5]],
    "05-5": [[34.5, 41, 16, 18], [33, 113, 11, 12], [45, 18, 2, 9]],
    "05-6": [[34.5, 41, 18, 20], [45, 18, 9, 14], [48, 8, 3, 8]],
    "05-7": [[26, 31, 3, 8], [34.5, 41, 20, 21], [12, 5, 2, 7]],
}
# Quantité de glace, de 0 (aujourd'hui) à 1 (maximum). À remplacer par PaleoMIST.
GLACE = {"04-5": [0.55, 0.6], "04-6": [0.7, 0.9], "04-7": [0.9, 1], "04-8": [1, 0.45], "05-1": [0.35, 0.15], "05-2": [0.12, 0.10], "05-3": [0.08, 0.05]}
depuis = lambda an: max((d for d in DATES if d <= an), default=DATES[0])  # la carte valable cette année-là
proche = lambda liste, x: min(liste, key=lambda v: abs(v - x))


def gros_plan(o: dict) -> list | None:
    """L'image de détail qui couvre ce point de vue, s'il est assez bas."""
    if o["altitude"] > 2700:
        return None
    voulu = 22 if o["altitude"] <= 1000 else 30 if o["altitude"] <= 1600 else 44
    c = [g for g in GROS if abs(g["lat"] - o["lat"]) < g["taille"] * 0.24 and abs((g["lon"] - o["lon"] + 180) % 360 - 180) < g["taille"] * 0.24]
    if not c:
        return None
    g = min(c, key=lambda g: abs(g["lat"] - o["lat"]) + abs(g["lon"] - o["lon"]) + abs(g["taille"] - voulu) * 0.12)
    return [g["nom"], g["ouest"], g["sud"], g["largeur"], g["hauteur"]]


def teintes(date: int) -> list:
    """La teinte de chaque État à cette date, dans l'ordre des numéros de l'image."""
    actifs = sorted((i for i, p in enumerate(ETATS["phases"]) if p[1] <= date <= p[2]), key=lambda i: (-ETATS["phases"][i][3], i))
    return [ETATS["noms"][ETATS["phases"][i][0]][1] for i in actifs]


def main() -> None:
    chapitres, utiles = [], set()
    for f in sorted(glob.glob(f"{ICI}/cinematique/[01][0-9]-*.json")):
        c = json.load(open(f, encoding="utf8"))
        for i, p in enumerate(c["plans"]):
            p.pop("reperes", None)
            if c["id"] == "01":
                p["relief"], p["phase"] = [540, 540], i
            elif c["id"] in ("02", "03"):
                p["relief"] = [proche(AGES, -a / 1e6) for a in p["annee"]]
            else:
                p["relief"] = ["glace", "glace"] if GLACE.get(p["id"], [0])[0] > 0.5 else [0, 0]
                g = [gros_plan(p["de"]), gros_plan(p["a"])]
                if any(g):
                    p["gros"] = g
            if "frontieres" in p.get("calques", []):
                a, b = (max(x, -3300) for x in p["annee"])
                p["etats"] = [depuis(a), depuis(b)] if p["mouvement"] in ("arret", "orbite", "recul") else [depuis(b)] * 2
            if p["id"] in GLACE:
                p["glace"] = GLACE[p["id"]]
            if p["id"] in FOYERS:
                p["foyers"] = FOYERS[p["id"]]
            for r in p["relief"]:
                n = 0 if r == "glace" else r
                utiles |= {f"alt_{n}.webp", f"pente_{n}.webp", f"cote_{r}.webp"}
            utiles |= {f"{g[0]}.webp" for g in p.get("gros", []) if g} | {f"etats/e_{e}.webp" for e in p.get("etats", [])}
        chapitres.append(c)
    vues = sorted({e for c in chapitres for p in c["plans"] for e in p.get("etats", [])})
    json.dump({"chapitres": chapitres, "teintes": {d: teintes(d) for d in vues}, "ages": AGES, "gros": [[g["nom"], g["lat"], g["lon"], g["taille"], g["ouest"], g["sud"], g["largeur"], g["hauteur"]] for g in GROS]}, open(IMAGES + "film.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    manque = sorted(f for f in utiles if not os.path.exists(IMAGES + f))
    print(sum(len(c["plans"]) for c in chapitres), "plans,", len(utiles), "images utiles")
    if manque:
        print("Il manque :", ", ".join(manque))
        raise SystemExit(1)


if __name__ == "__main__":
    main()

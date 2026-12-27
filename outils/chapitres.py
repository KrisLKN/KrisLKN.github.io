"""Écrit docs/03-chapitres.md à partir de cinematique/*.json. À relancer après chaque changement d'un plan."""
import glob
import json
import os

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOMS = {"magma": "Magma", "ardoise": "Ardoise", "jungle": "Jungle", "ocre": "Ocre", "argile": "Argile", "tablette": "Tablette", "mosaique": "Mosaïque", "enluminure": "Enluminure", "gravure": "Gravure", "lithographie": "Lithographie", "pellicule": "Pellicule", "quadrichromie": "Quadrichromie", "nuit": "Nuit électrique"}
GESTES = {"orbite": "Orbite", "plongee": "Plongée", "survol": "Survol", "recul": "Recul", "arret": "Arrêt", "grue": "Grue", "traversee": "Traversée", "envol": "Envol", "chute": "Chute"}
VOL, PASSAGE = 1.9, 3.4


def date(a: int) -> str:
    n = abs(a)
    if a <= -1_000_000:
        v = n / 1e6
        return (f"{v / 1000:.2f} milliards" if v >= 1000 else f"{v:.1f} millions" if v < 10 else f"{v:.0f} millions").replace(".", ",") + " d'années"
    if a < -12000:
        return f"il y a {n:,} ans".replace(",", " ")
    return f"{n:,} av. J.-C.".replace(",", " ") if a < 0 else str(a)


def periode(a: int, b: int) -> str:
    return date(a) if a == b else f"{date(a)} → {date(b)}"


def main() -> None:
    chapitres = [json.load(open(f, encoding="utf8")) for f in sorted(glob.glob(f"{ICI}/cinematique/[01][0-9]-*.json"))]
    intentions = json.load(open(f"{ICI}/cinematique/intentions.json", encoding="utf8"))
    plans = [p for c in chapitres for p in c["plans"]]
    vols = sum(p.get("raccord") == "vol" for p in plans)
    total = sum(p["duree"] for p in plans) + vols * VOL + (len(chapitres) - 1) * PASSAGE
    o = ["# 3. Les 13 chapitres, plan par plan", "", "Ce fichier est fabriqué par `python outils/chapitres.py` à partir de `cinematique/*.json`. **On ne le modifie pas à la main.**", "",
         f"{len(plans)} plans, {vols} vols entre deux lieux, {len(chapitres) - 1} passages d'une époque à l'autre : **{int(total // 60)} minutes {int(total % 60):02d}**.", "",
         "Les textes anglais, les coordonnées de la caméra et les trajets sont dans les fichiers JSON.", ""]
    for c in chapitres:
        d = sum(p["duree"] for p in c["plans"]) + VOL * sum(p.get("raccord") == "vol" for p in c["plans"])
        o += [f"## {int(c['id'])}. {c['titre']['fr']}", "", f"**{NOMS[c['matiere']]}** · {periode(*c['periode'])} · {len(c['plans'])} plans · {d:.0f} secondes", "", intentions[c["id"]], "", "| Plan | Secondes | Date | Caméra | Texte | À l'image |", "|---|---|---|---|---|---|"]
        for p in c["plans"]:
            vu = [f"objet : {p['objet'].replace('-', ' ')}"] if p.get("objet") else []
            vu += ["trajet dessiné"] if p.get("route") else []
            vu += ["lieux : " + ", ".join(x["fr"] for x in p["lieux"])] if p.get("lieux") else []
            vu += [f"compteur : {p['compteur']['valeur']:g} {p['compteur']['unite']['fr']}".replace(".", ",")] if p.get("compteur") else []
            geste = ("vol, puis " if p.get("raccord") == "vol" else "") + GESTES[p["mouvement"]].lower() + (", suit le trajet" if p.get("suivre") else "")
            o.append(f"| {p['id']} | {p['duree']} | {periode(*p['annee'])} | {geste} | {p['texte']['fr']} | {' ; '.join(vu)} |")
        o.append("")
    open(f"{ICI}/docs/03-chapitres.md", "w", encoding="utf8").write("\n".join(o))
    print(len(chapitres), "chapitres,", len(plans), "plans,", f"{total / 60:.1f} minutes")


if __name__ == "__main__":
    main()

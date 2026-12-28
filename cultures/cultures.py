"""Comprendre chaque pays : ses peuples, ses langues, ses coutumes, ses divisions. Les articles entiers, comme pour les dossiers.

    python cultures/cultures.py BJ <sortie>          un pays
    python cultures/cultures.py coutumes <dossier>   D-PLACE, Ethnographic Atlas (CC BY 4.0) : famille, mariage, héritage, chefs, croyances
"""
import csv, gzip, json, subprocess, sys, tempfile
from pathlib import Path

ICI = Path(__file__).resolve().parent; sys.path.insert(0, str(ICI.parent / "dossiers"))
import dossiers as D  # noqa: E402

D.CATEGORIES = {"peuples": ["Ethnic groups in X", "Indigenous peoples of X", "Ethnic groups divided by international borders"], "langues": ["Languages of X"], "divisions": ["Ethnic conflicts in X", "Separatism in X", "Religious violence in X", "Social issues in X", "Racism in X", "Civil wars in X", "Ethnic Rwandan", "Politics of X", "Territorial disputes of X", "Human rights in X", "Refugees in X"], "croyances": ["Religion in X", "Traditional African religions in X", "Islam in X", "Christianity in X", "African deities"], "culture": ["Culture of X", "X culture", "Traditions of X", "Festivals in X", "Folklore of X", "Arts in X", "Dances of X", "Music of X", "Literature of X", "X cuisine", "Fashion in X", "Marriage in X"], "royaumes": ["Former monarchies of X", "African traditional governments", "Traditional rulers in X", "Kingdoms of X", "Non-sovereign monarchs in X"], "societe": ["X society", "Society of X", "Women in X", "Demographics of X", "Slavery in X"], "regions": ["Regions of X", "Subdivisions of X", "Provinces of X", "Departments of X", "Geography of X"]}
D.PAR = {"peuples": 90, "langues": 45, "divisions": 40, "croyances": 30, "culture": 60, "royaumes": 25, "societe": 25, "regions": 25}
D.CLES.update({"P172": "peuple", "P103": "langue maternelle", "P140": "religion", "P1412": "langues parlées", "P2341": "peuple qui la parle", "P1098": "nombre de locuteurs", "P1082": "population", "P282": "écriture", "P279": "sorte de", "P361": "fait partie de", "P527": "comprend", "P2936": "langue utilisée", "P2596": "culture", "P17": "pays", "P27": "pays", "P131": "se trouve à", "P37": "langue officielle", "P1889": "à ne pas confondre avec", "P2283": "utilise"})


def coutumes(S):
    d = Path(tempfile.mkdtemp()); subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/D-PLACE/dplace-data", str(d)], check=True); B = d / "datasets" / "EA"; lire = lambda f: csv.DictReader(open(B / f, encoding="utf8"))
    V = {v["id"]: [v["title"], v["category"], v["definition"][:300]] for v in lire("variables.csv")}; C = {(c["var_id"], c["code"]): c["name"] or c["description"] for c in lire("codes.csv")}
    R = {s["id"]: {"nom": s["pref_name_for_society"], "langue": s["glottocode"], "annee": s["main_focal_year"], "ou": [float(s["Lat"]), float(s["Long"])], "autres": s["alt_names_by_society"], "faits": {}} for s in lire("societies.csv") if s["Lat"] and -36 < float(s["Lat"]) < 38 and -26 < float(s["Long"]) < 60 and not (float(s["Lat"]) > 12 and float(s["Long"]) > 43.5) and not (float(s["Lat"]) > 31.5 and float(s["Long"]) > 12)}
    for x in lire("data.csv"):
        if x["soc_id"] in R and x["code"] not in ("NA", ""):
            R[x["soc_id"]]["faits"][x["var_id"]] = C.get((x["var_id"], x["code"]), x["code"])
    with gzip.open(S / "coutumes.json.gz", "wt", encoding="utf8") as f:
        json.dump({"questions": V, "societes": R}, f, ensure_ascii=False, separators=(",", ":"))
    print(len(R), "sociétés,", len(V), "questions ;", list(R.values())[1])


if __name__ == "__main__":
    if sys.argv[1] == "coutumes":
        S = Path(sys.argv[2]); S.mkdir(parents=True, exist_ok=True); coutumes(S)
    else:
        d = Path(sys.argv[2]) / sys.argv[1]; d.mkdir(parents=True, exist_ok=True); D.ICI = d  # pas de liste de dirigeants ici
        json.dump({sys.argv[1]: []}, open(d / "gens.json", "w")); D.pays(sys.argv[1], d); (d / "gens.json").unlink()

"""La vie des gens, pays par pays : enfants, école, villes, internet, CO₂, revenus.

    python outils/vie.py

Les chiffres sont ceux des sources, sans calcul : seulement arrondis pour l'écran.
Écrit site/donnees/vie/XX.json, un fichier par pays, et monde.json pour la comparaison.

  enfants   [an de départ, valeurs…]          Gapminder v15 : estimations avant 1950, ONU ensuite
  ecole     {f, h} [an de départ, valeurs…]   PNUD, rapport 2026 : adultes de 25 ans et plus
  ville     [an de départ, valeurs…]          ONU, par la Banque mondiale
  internet  [an de départ, valeurs…]          UIT, par la Banque mondiale
  co2       [an de départ, valeurs…]          Global Carbon Budget 2026, par Our World in Data
  co2conso  la même mesure, corrigée des échanges, depuis 1990
  revenus   {type, niveau, enquetes: [[an, série comparable, gini, d1…d10]…]}   Banque mondiale, enquêtes auprès des ménages
  villes    [[lat, lon, habitants]…]          GeoNames : les plus grandes, pour poser les immeubles
"""
import csv
import gzip
import json
import os
from collections import defaultdict

import duckdb
import pandas as pd

ICI = os.path.dirname(os.path.abspath(__file__))
MONDE = "/home/claude/monde-data"
VIE = f"{MONDE}/vie"
SITE = f"{ICI}/../site/donnees"
FIN_ENFANTS = 2023  # après, ce sont des projections de l'ONU
# Valeurs de la source écartées à la main, avec la raison
ECARTES = {("VE", "co2conso", 2018): "0,03 tonne entre 2,97 en 2017 et 1,25 en 2019, alors que le pays en émet 3,99 : erreur de la source"}
AUTRES = {"XKX": "XK", "PSE": "PS", "OWID_KOS": "XK", "KSV": "XK"}  # codes à trois lettres propres à une source


def suite(points: dict, chiffres: int, plat: bool = False) -> list | None:
    """{an: valeur} → [premier an, valeurs…], avec un trou (null) quand l'année manque.
    plat : on coupe le début tant que la valeur ne bouge pas. Une valeur recopiée d'année en année n'est pas une mesure. C'est un choix."""
    ans = sorted(points)
    if plat:
        k = next((i for i, a in enumerate(ans) if points[a] != points[ans[0]]), None)
        if k is None:
            return None
        ans = ans[max(0, k - 1):]
    if len(ans) < 2:
        return None
    return [ans[0]] + [None if a not in points else round(points[a], chiffres) for a in range(ans[0], ans[-1] + 1)]


def main() -> None:
    codes = json.load(open(f"{SITE}/pays.json"))["codes"]
    trois = {c: json.load(open(f"{SITE}/pays/{c}.json")).get("trois") for c in codes}
    deux = {t: c for c, t in trois.items() if t} | {k: v for k, v in AUTRES.items()}
    P: dict = defaultdict(dict)
    monde: dict = {}

    # Enfants par femme
    iso = {r["country"]: r["iso3166_1_alpha3"].upper() for r in csv.DictReader(open(f"{MONDE}/pays_fasttrack__ddf--entities--geo--country.csv", encoding="utf8"))}
    iso |= {"kos": "XKX"}
    nom = "children_per_woman_total_fertility"
    pts = defaultdict(dict)
    for r in csv.DictReader(open(f"{MONDE}/pays_fasttrack__ddf--datapoints--{nom}--by--country--time.csv", encoding="utf8")):
        if r[nom] and int(r["time"]) <= FIN_ENFANTS:
            pts[deux.get(iso.get(r["country"], ""))][int(r["time"])] = float(r[nom])
    for c, x in pts.items():
        if c:
            P[c]["enfants"] = suite(x, 2, plat=True)
    monde["enfants"] = suite({int(r["time"]): float(r[nom]) for r in csv.DictReader(open(f"{VIE}/gap_monde_{nom}.csv")) if int(r["time"]) <= FIN_ENFANTS}, 2, plat=True)

    # Années d'école, femmes et hommes
    h = pd.read_csv(gzip.open(f"{VIE}/pnud_series.csv.gz"), encoding="latin-1")
    for _, r in h.iterrows():
        c = "monde" if r["iso3"] == "ZZK.WORLD" else deux.get(r["iso3"])
        if not c:
            continue
        x = {g: suite({a: float(r[f"mys_{g2}_{a}"]) for a in range(1990, 2026) if pd.notna(r.get(f"mys_{g2}_{a}"))}, 2) for g, g2 in (("f", "f"), ("h", "m"))}
        if x["f"] and x["h"]:
            if c == "monde":
                x["t"] = suite({a: float(r[f"mys_{a}"]) for a in range(1990, 2026) if pd.notna(r.get(f"mys_{a}"))}, 2)
            (monde if c == "monde" else P[c])["ecole"] = x

    # Villes et internet
    for cle, code in (("ville", "SP.URB.TOTL.IN.ZS"), ("internet", "IT.NET.USER.ZS")):
        pts = defaultdict(dict)
        for i, _, a, v in json.load(open(f"{VIE}/bm_{code}.json")):
            pts[i][a] = v
        for i, x in pts.items():
            c = "monde" if i == "WLD" else deux.get(i)
            if c:
                (monde if c == "monde" else P[c])[cle] = suite(x, 1 if cle == "ville" else 3)

    # CO₂ par personne
    d = pd.read_csv(f"{VIE}/co2_owid.csv", usecols=["country", "iso_code", "year", "co2_per_capita", "consumption_co2_per_capita"])
    for (pays, i), g in d.fillna({"iso_code": ""}).groupby(["country", "iso_code"]):
        c = "monde" if pays == "World" else "XK" if pays == "Kosovo" else deux.get(i)
        if not c:
            continue
        for cle, col in (("co2", "co2_per_capita"), ("co2conso", "consumption_co2_per_capita")):
            s = suite({int(a): float(v) for a, v in zip(g["year"], g[col]) if pd.notna(v) and v > 0 and (c, cle, int(a)) not in ECARTES}, 3)  # un zéro exact veut dire « pas de chiffre » : le Kosovo ne passe pas de rien à 2,7 tonnes en un an. C'est un choix.
            if s and not (c == "monde" and cle == "co2conso"):
                (monde if c == "monde" else P[c])[cle] = s

    # Partage des revenus : une seule sorte d'enquête par pays, celle de la plus récente. Revenus et dépenses ne se comparent pas.
    e = pd.read_csv(f"{VIE}/bm_enquetes_revenus.csv")
    dec = [f"decile{k}" for k in range(1, 11)]
    e = e.dropna(subset=dec)
    for i, g in e.groupby("country_code"):
        c = deux.get(i)
        if not c:
            continue
        niveau = "national" if (g.reporting_level == "national").any() else "urban"
        g = g[g.reporting_level == niveau]
        t = g.groupby("welfare_type").agg(fin=("reporting_year", "max"), n=("reporting_year", "size")).sort_values(["fin", "n"]).index[-1]
        g = g[g.welfare_type == t].sort_values(["reporting_year", "survey_comparability"]).drop_duplicates("reporting_year", keep="last")
        P[c]["revenus"] = {"type": t, "niveau": niveau, "enquetes": [[int(r.reporting_year), int(r.survey_comparability), round(r.gini * 100, 1), *[round(r[k] * 100, 1) for k in dec]] for _, r in g.iterrows()]}

    # Les plus grandes villes, pour poser les immeubles du dessin
    for c, la, lo, n in duckdb.sql(f"select country, latitude::double, longitude::double, population::bigint p from '{MONDE}/lieux_villes.parquet' where try_cast(population as bigint) > 0 qualify row_number() over (partition by country order by population::bigint desc) <= 8 order by 1, p desc").fetchall():
        if c in trois:
            P[c].setdefault("villes", []).append([round(la, 2), round(lo, 2), n])

    os.makedirs(f"{SITE}/vie", exist_ok=True)
    for f in os.listdir(f"{SITE}/vie"):
        os.remove(f"{SITE}/vie/{f}")
    mesures = ("enfants", "ecole", "ville", "internet", "co2", "revenus")
    compte, vides, poids = dict.fromkeys(mesures, 0), [], 0
    for c in codes:
        x = {k: v for k, v in P[c].items() if v}
        n = [m for m in mesures if m in x]
        for m in n:
            compte[m] += 1
        if not n:
            vides.append(c)
        t = json.dumps(x, separators=(",", ":"), ensure_ascii=False)
        poids += len(t)
        open(f"{SITE}/vie/{c}.json", "w").write(t)
    open(f"{SITE}/vie/monde.json", "w").write(json.dumps(monde, separators=(",", ":")))
    json.dump({m: [c for c in codes if m in P[c] and P[c][m]] for m in mesures}, open(f"{ICI}/../donnees/sortie/vie-couverture.json", "w"))
    print(len(codes), "pays ;", compte, "; sans rien :", vides, ";", round(poids / 1e6, 2), "Mo")


if __name__ == "__main__":
    main()

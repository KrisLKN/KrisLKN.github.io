"""Donne à chaque État son nom français et son nom anglais, corrige les noms périmés de la source, et écrit site/donnees/etats.json.

    python outils/etats_noms.py <dossier monde-data>

noms-des-etats.csv : noms choisis à la main. phases-corrigees.csv : périodes où la source garde un nom qui n'est plus le bon, avec la raison.
"""
import csv
import json
import os
import sys

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
lire = lambda f: list(csv.DictReader(open(f, encoding="utf8")))


def main():
    b = json.load(open(f"{ICI}/donnees/etats_brut.json", encoding="utf8"))
    regions = json.load(open(f"{ICI}/donnees/etats_regions.json"))
    wiki = {x["titre"]: x for x in lire(f"{sys.argv[1]}/etats_noms.csv")}
    main_ = {x["nom_source"]: x for x in lire(f"{ICI}/donnees/noms-des-etats.csv")}
    ix = {n[0]: i for i, n in enumerate(b["noms"])}
    noms, sans = [], []
    for i, (nom, teinte, w) in enumerate(b["noms"]):
        x, m = wiki.get(w.split("|")[0] if w else "", {}), main_.get(nom, {})
        fr = m.get("fr") or x.get("nom_fr")
        if not fr:
            sans.append(nom)
            fr = nom
        noms.append([fr[0].upper() + fr[1:], m.get("en") or nom, teinte, [x["article_fr"], x["article"]] if x.get("article_fr") else (["", x["article"]] if x.get("article") else 0), *regions[i]])
    change = 0
    for c in lire(f"{ICI}/donnees/phases-corrigees.csv"):
        a = ix[c["nom_source"]]
        if c["nom"] not in ix:
            ix[c["nom"]] = len(noms)
            noms.append([c["fr"][0].upper() + c["fr"][1:], c["en"], noms[a][2], 0, *noms[a][4:]])
        n, de, fin = 0, int(c["de"]), int(c["a"])
        for p in list(b["phases"]):
            if p[0] != a or p[2] < de or p[1] > fin or (c["lat_min"] and not float(c["lat_min"]) <= p[5] <= float(c["lat_max"])):
                continue
            # Une phase à cheval sur la date est coupée en deux
            if p[1] < de:
                b["phases"].append([a, p[1], de - 1, *p[3:]])
                p[1] = de
            if p[2] > fin:
                b["phases"].append([a, fin + 1, p[2], *p[3:]])
                p[2] = fin
            p[0] = ix[c["nom"]]
            n += 1
        change += n
        if not n:
            print("sans effet :", c["nom_source"], c["de"], c["a"])
    # Un même pays sous plusieurs noms de régime devient un seul État : le Brésil, l'Irak… sauf quand ce sont deux États différents
    distincts = {"Wei", "État Yan", "République romaine", "Italie", "Vietnam", "Indochine française"}
    aire = [0] * len(noms)
    for p in b["phases"]:
        aire[p[0]] = max(aire[p[0]], p[3])
    chef = {}
    for i in sorted(range(len(noms)), key=lambda i: -aire[i]):
        if noms[i][0] not in distincts:
            chef.setdefault(noms[i][0], i)
    for p in b["phases"]:
        p[0] = chef.get(noms[p[0]][0], p[0])
    # Un État présent sous deux morceaux à la même date garde un seul nom sur la carte : la phase la plus grande passe en premier
    json.dump({"dates": b["dates"], "noms": noms, "phases": b["phases"]}, open(f"{ICI}/site/donnees/etats.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print(len(noms), "États,", change, "phases renommées,", len(sans), "sans nom français :", ", ".join(sans))


if __name__ == "__main__":
    main()

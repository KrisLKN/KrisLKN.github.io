"""Contrôle le plan : cinématique, images, repères, sources, questions, liens entre les documents.

    python outils/verifier_plan.py

Bibliothèque standard seulement. Sort en erreur (code 1) si quelque chose cloche, et dit quoi.
"""
import csv
import glob
import json
import os
import re
import sys

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBRES = re.compile(r"cc0|cc by(?![- ]?(nc|nd))|mit|ofl|domaine public|apache", re.I)
VOL, soucis = 1.9, []
dire = lambda quoi: soucis.append(quoi)
lignes = lambda f: list(csv.DictReader(open(f"{ICI}/{f}", encoding="utf8")))


def region(la: float, lo: float) -> str:
    """Découpage grossier, seulement pour compter."""
    if la > 35.5 and -25 < lo < 32:
        return "Europe"
    if -170 < lo < -30:
        return "Amériques"
    if -36 < la < 37 and -19 < lo < 35 and not (la > 31 and lo > 33):
        return "Afrique"
    if (-48 < la < 0 and lo > 110) or (la < 25 and lo < -140):
        return "Océanie"
    return "Asie"


def cinematique() -> None:
    schema = json.load(open(f"{ICI}/cinematique/schema.json", encoding="utf8"))
    champs = schema["$defs"]["plan"]["properties"]
    reperes = {r["id"] for r in lignes("donnees/reperes.csv")}
    objets = open(f"{ICI}/apercu/objets.js", encoding="utf8").read()
    fichiers, vus, total, regions = sorted(glob.glob(f"{ICI}/cinematique/[01][0-9]-*.json")), set(), 0, {}
    if len(fichiers) != 13:
        dire(f"il faut 13 chapitres, il y en a {len(fichiers)}")
    for f in fichiers:
        c, duree, avant = json.load(open(f, encoding="utf8")), 0, None
        for i, p in enumerate(c["plans"], 1):
            n = p.get("id", "?")
            if n != f"{c['id']}-{i}":
                dire(f"{n} : le numéro attendu est {c['id']}-{i}")
            for k in p:
                if k not in champs:
                    dire(f"{n} : champ inconnu « {k} »")
            for k in schema["$defs"]["plan"]["required"]:
                if k not in p:
                    dire(f"{n} : il manque « {k} »")
            if p["mouvement"] not in champs["mouvement"]["enum"]:
                dire(f"{n} : mouvement inconnu « {p['mouvement']} »")
            for langue in ("fr", "en"):
                t = p["texte"].get(langue, "")
                if not t or len(t) > 90:
                    dire(f"{n} : texte {langue} de {len(t)} caractères, entre 1 et 90 attendus")
            lecture = 1.8 + max(len(t) for t in p["texte"].values()) / 14
            if p["duree"] < lecture and p["mouvement"] != "chute":
                dire(f"{n} : {p['duree']} s, il en faut {lecture:.1f} pour lire")
            if p["annee"][0] > p["annee"][1]:
                dire(f"{n} : la date recule")
            if 0 in p["annee"]:
                dire(f"{n} : il n'y a pas d'année zéro")
            if avant and p.get("raccord") != "vol" and p["de"] != avant["a"]:
                dire(f"{n} : ne part pas d'où {avant['id']} s'arrête, et n'a pas de vol")
            for r in p.get("reperes", []):
                vus.add(r)
                if r not in reperes:
                    dire(f"{n} : repère inconnu « {r} »")
            if not p.get("reperes"):
                dire(f"{n} : aucun repère ne justifie ce texte")
            if p.get("objet") and not re.search(rf"['\s]{re.escape(p['objet'])}'?\s*[:\]]", objets):
                dire(f"{n} : objet « {p['objet']} » absent de apercu/objets.js")
            if c["id"] != "01":
                for r in {region(x["lat"], x["lon"]) for x in p.get("lieux", [p["a"]])}:
                    regions[r] = regions.get(r, 0) + 1
            duree += p["duree"] + (VOL if p.get("raccord") == "vol" else 0)
            avant = p
        if not 45 <= duree <= 110:
            dire(f"chapitre {c['id']} : {duree:.0f} s, entre 45 et 110 attendues")
        total += len(c["plans"])
    for r in reperes - vus:
        dire(f"repère jamais montré : {r}")
    for r in ("Asie", "Europe", "Amériques", "Afrique", "Océanie"):
        if not 4 <= regions.get(r, 0) <= 36:
            dire(f"{r} : {regions.get(r, 0)} plans, entre 4 et 36 attendus")
    print(f"{len(fichiers)} chapitres, {total} plans,", ", ".join(f"{k} {v}" for k, v in sorted(regions.items(), key=lambda x: -x[1])))


def entiere(chemin: str) -> bool:
    """L'image existe et va jusqu'au bout : un arrêt en route laisse parfois un fichier vide ou coupé."""
    if not os.path.exists(chemin):
        return False
    d = open(chemin, "rb").read()
    if chemin.endswith(".webp"):
        return d[:4] == b"RIFF" and d[8:12] == b"WEBP" and len(d) >= int.from_bytes(d[4:8], "little") + 8
    return d[:8] == b"\x89PNG\r\n\x1a\n" and d[-8:-4] == b"IEND"


def images() -> None:
    """Chaque image demandée par le film est là, et entière."""
    film, voulues = json.load(open(f"{ICI}/apercu/donnees/film.json", encoding="utf8")), {"lumieres.webp"}
    for c in film["chapitres"]:
        voulues.add(f"bande_{c['id']}.webp")
        for p in c["plans"]:
            for r in p["relief"]:
                n = 0 if r == "glace" else r
                voulues |= {f"alt_{n}.webp", f"pente_{n}.webp", f"cote_{r}.webp"}
            voulues |= {f"{g[0]}.webp" for g in p.get("gros", []) if g} | {f"etats_{e}.png" for e in p.get("etats", [])}
    for v in sorted(voulues):
        if not entiere(f"{ICI}/apercu/donnees/{v}"):
            dire(f"image absente ou coupée : apercu/donnees/{v}")
    print(len(voulues), "images demandées par le film")


def donnees() -> None:
    sources = lignes("donnees/sources.csv")
    for s in sources:
        if not LIBRES.search(s["licence"]) and not re.search(r"ne pas utiliser|à la main|en direct|comparer|dans la maquette", s["etat"]):
            dire(f"source {s['id']} : licence « {s['licence']} » non libre, et rien ne dit de ne pas l'utiliser")
    r = lignes("donnees/reperes.csv")
    for x in r:
        if x["etat"] in ("", "à relire"):
            dire(f"repère {x['id']} : à relire")
        if int(x["debut"]) > int(x["fin"]):
            dire(f"repère {x['id']} : finit avant de commencer")
    print(f"{len(sources)} sources, {len(r)} repères")


def questions() -> None:
    q, rel = lignes("questions/jeu-de-test.csv"), lignes("questions/relations.csv")
    if len({x["question_fr"] for x in q}) != len(q):
        dire("une question est en double")
    for x in q:
        if x["niveau attendu"] not in ("base", "calcul", "passage", "refus", "positions"):
            dire(f"question {x['numero']} : niveau inconnu")
        if x["niveau attendu"] == "base" and not x["reponse attendue"]:
            dire(f"question {x['numero']} : pas de réponse attendue")
    print(f"{len(q)} questions, dont {sum(x['verifie dans Wikidata'] == 'oui' for x in q)} vérifiées dans Wikidata, {len(rel)} relations")


def liens() -> None:
    """Un fichier cité dans un document doit exister, ou être annoncé comme à écrire."""
    n = 0
    for f in [f"{ICI}/README.md", *glob.glob(f"{ICI}/docs/*.md")]:
        if not os.path.exists(f):
            dire(f"document absent : {os.path.relpath(f, ICI)}")
            continue
        texte = open(f, encoding="utf8").read()
        for c in set(re.findall(r"`((?:docs|outils|donnees|questions|cinematique|apercu)/[\w./-]+\.\w+)`", texte)):
            n += 1
            if not os.path.exists(f"{ICI}/{c}") and "à écrire" not in texte.split(c, 1)[1][:60]:
                dire(f"{os.path.relpath(f, ICI)} cite un fichier absent : {c}")
    print(n, "liens entre documents")


if __name__ == "__main__":
    for controle in (cinematique, images, donnees, questions, liens):
        controle()
    for s in soucis:
        print(" -", s)
    print("OK" if not soucis else f"{len(soucis)} souci(s)")
    sys.exit(bool(soucis))

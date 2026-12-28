"""Les dossiers complets : l'article entier des dirigeants, des putschistes, des affaires et des monuments, avec les données de Wikidata.

    python dossiers/dossiers.py BJ <sortie>        un pays
    python dossiers/dossiers.py liens <dossier>    les liens entre les personnes de tous les pays
"""
import collections, gzip, itertools, json, re, sys, time, urllib.parse
from pathlib import Path

ICI = Path(__file__).resolve().parent; sys.path.insert(0, str(ICI.parent / "savoir"))
import savoir as S  # noqa: E402

W = S.W
CATEGORIES = {"affaires": ["Scandals in X", "Political scandals in X", "Corruption in X", "Conspiracies in X", "Espionage in X", "Fraud in X"], "coups": ["Military coups in X", "Coups d'état in X", "Attempted coups in X", "Rebellions in X"], "assassinats": ["Assassinations in X", "Murder in X", "Assassinated heads of state in Africa"], "massacres": ["Massacres in X", "Human rights abuses in X", "Genocides in X"], "guerres": ["Wars involving X", "Battles involving X", "Civil wars in X"], "politique": ["Political history of X", "Heads of state of X", "Presidents of X", "Prime ministers of X", "Elections in X"], "monuments": ["Monuments and memorials in X", "World Heritage Sites in X", "Palaces in X", "Forts in X", "Tourist attractions in X", "Archaeological sites in X", "Mosques in X", "Cathedrals in X", "Castles in X", "Museums in X", "Buildings and structures in X"], "histoire": ["History of X", "Former countries in Africa", "Colonial history of X", "Slavery in X"], "accidents": ["Disasters in X", "Aviation accidents and incidents in X"]}
PAR = {"politique": 35, "monuments": 45, "guerres": 25, "histoire": 25}
CLES = {"P69": "école", "P7779": "unité militaire", "P241": "armée", "P607": "guerre", "P102": "parti", "P463": "organisation", "P108": "employeur", "P22": "père", "P25": "mère", "P26": "conjoint", "P40": "enfant", "P3373": "frère ou sœur", "P1038": "famille", "P39": "fonction", "P410": "grade", "P1399": "condamné pour", "P157": "tué par", "P509": "cause de la mort", "P1196": "façon de mourir", "P19": "né à", "P20": "mort à", "P119": "enterré à", "P166": "décoration", "P551": "résidence", "P53": "grande famille", "P1344": "a participé à", "P84": "architecte", "P170": "auteur", "P1435": "protégé comme", "P138": "nommé d'après", "P127": "propriétaire", "P186": "matériau", "P793": "événement", "P828": "cause", "P710": "participants", "P1542": "conséquence", "P571": "créé", "P569": "naissance", "P570": "mort", "P576": "fin", "P1619": "ouvert", "P585": "date", "P580": "début", "P582": "fin de période"}


def categorie(nom, n, creux=1):
    """Les pages d'une catégorie, puis celles de ses sous-catégories."""
    try:
        r = W.demander("en", {"action": "query", "list": "categorymembers", "cmtitle": "Category:" + nom, "cmlimit": 300, "cmnamespace": "0|14", "formatversion": 2}).get("query", {}).get("categorymembers", [])
    except W.Coupure:
        return []
    time.sleep(.5); R = [x["title"] for x in r if x["ns"] == 0]
    for x in [x["title"][9:] for x in r if x["ns"] == 14][:8] if creux else []:
        if len(R) >= n:
            break
        R += categorie(x, n, creux - 1)
    return [t for t in dict.fromkeys(R) if not re.match(r"(Lists? of|Index|Outline)", t)][:n]


def valeur(m):
    v = m.get("datavalue", {}).get("value"); return v.get("id") or v.get("time", "")[:11] if isinstance(v, dict) else v


def pays(c, d):
    x, tout, R = S.NOMS[c], {}, {}; nu = x.replace("the ", "")
    for n, fr, en in json.load(open(ICI / "gens.json", encoding="utf8"))[c]:
        if fr or en:
            tout[("en", en) if en else ("fr", fr)] = "dirigeants"
    for k, noms in CATEGORIES.items():
        l = []
        for n in noms:
            if "Africa" not in n and len(l) < PAR.get(k, 20):
                l += categorie(n.replace("X", x), PAR.get(k, 20))
        for t in list(dict.fromkeys(l))[:PAR.get(k, 20)]:
            tout.setdefault(("en", t), k)
    print(c, collections.Counter(tout.values()), flush=True); ids, a = {}, time.time()
    for i, ((lg, t), k) in enumerate(tout.items()):
        if time.time() - a > 5400:
            print(c, "arrêté à 90 minutes :", i, "sur", len(tout)); break
        try:
            q = W.demander(lg, {"action": "query", "titles": t, "redirects": 1, "prop": "extracts|langlinks|pageprops", "explaintext": 1, "lllang": "fr" if lg == "en" else "en", "ppprop": "wikibase_item", "formatversion": 2})["query"]["pages"][0]; time.sleep(.5)
            if not q.get("extract"):
                continue
            o = {"genre": k, lg: [q["title"], q["extract"]], "q": q.get("pageprops", {}).get("wikibase_item")}; autre = (q.get("langlinks") or [{}])[0].get("title")
            if autre:
                e = S.entier("fr" if lg == "en" else "en", autre)
                if e:
                    o["fr" if lg == "en" else "en"] = [e[0], e[1]]
            R[t] = o
            if o["q"]:
                ids[o["q"]] = o
        except W.Coupure:
            print("    sauté :", t, flush=True)
    wd = lambda l, p: json.loads(W.lire("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(l), "props": p, "languages": "fr|en"}))[0]).get("entities", {}); noms, vus = {}, set()
    for lot in W.par_lots(list(ids), 40):
        for q, e in wd(lot, "claims").items():
            f = ids[q]["faits"] = {}; C = e.get("claims", {}); ids[q]["personne"] = "Q5" in [valeur(m["mainsnak"]) for m in C.get("P31", [])]
            for p in CLES:
                for m in C.get(p, [])[:25]:
                    v = valeur(m["mainsnak"])
                    if v:
                        s = m.get("qualifiers", {}); f.setdefault(p, []).append([v, *[valeur(s[z][0]) if z in s else None for z in ("P580", "P582")]])
                        if re.fullmatch(r"Q\d+", str(v)):
                            vus.add(v)
        time.sleep(1)
    for lot in W.par_lots(sorted(vus), 50):
        for q, e in wd(lot, "labels").items():
            noms[q] = [e.get("labels", {}).get(l, {}).get("value") for l in ("fr", "en")]
        time.sleep(.7)
    with gzip.open(d / "dossiers.json.gz", "wt", encoding="utf8") as f:
        json.dump({"pages": R, "noms": noms, "cles": CLES}, f, ensure_ascii=False, separators=(",", ":"))
    print(c, len(R), "dossiers,", sum("fr" in o for o in R.values()), "en français,", sum(o.get("personne", False) for o in R.values()), "personnes", flush=True)


def liens(D):
    """Qui partage quoi : école, unité, guerre, parti, famille. Seulement ce que Wikidata écrit, rien de déduit."""
    P, N, G = {}, {}, collections.defaultdict(set)
    for f in sorted(D.glob("*/dossiers.json.gz")):
        d = json.load(gzip.open(f, "rt", encoding="utf8")); N.update(d["noms"])
        for t, o in d["pages"].items():
            if o.get("personne"):
                P.setdefault(o["q"], {"nom": (o.get("fr") or o["en"])[0], "pays": []})["pays"].append(f.parent.name)
                for k, l in o.get("faits", {}).items():
                    for v in l:
                        if k in ("P69", "P7779", "P607", "P102", "P463", "P108", "P53", "P1344", "P119") or k in ("P22", "P25", "P26", "P40", "P3373", "P1038", "P157"):
                            G[(k, v[0])].add(o["q"])
    R = [{"par": CLES[k], "quoi": N.get(v) or [P[v]["nom"]] * 2 if v in N or v in P else [v, v], "qui": sorted(q)} for (k, v), q in G.items() if 1 < len(q) < 60 or (v in P and CLES[k] in ("père", "mère", "conjoint", "enfant", "frère ou sœur", "famille", "tué par"))]
    json.dump({"personnes": P, "liens": sorted(R, key=lambda r: (r["par"], -len(r["qui"])))}, open(D / "liens-personnes.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    L = [f"{len(P)} personnes, {len(R)} liens", ""] + [f"- {r['par']}, {r['quoi'][0] or r['quoi'][1]} : " + ", ".join(P[q]["nom"] for q in r["qui"][:15]) for r in R if r["par"] in ("école", "unité militaire", "guerre", "tué par", "conjoint", "enfant")]
    (D / "liens-personnes.md").write_text("\n".join(L) + "\n", encoding="utf8"); print("\n".join(L[:60]))


if __name__ == "__main__":
    if sys.argv[1] == "liens":
        liens(Path(sys.argv[2]))
    else:
        d = Path(sys.argv[2]) / sys.argv[1]; d.mkdir(parents=True, exist_ok=True); pays(sys.argv[1], d)

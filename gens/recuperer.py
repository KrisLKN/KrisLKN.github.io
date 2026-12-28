"""Les articles de Wikipédia sur les personnes du site (CC BY-SA 4.0), les personnes les plus connues de chaque pays et les symboles des pays (Wikidata, CC0)."""
import gzip, json, os, sys, time, urllib.error, urllib.parse, urllib.request
ICI, S = os.path.dirname(os.path.abspath(__file__)), sys.argv[1]; os.makedirs(S, exist_ok=True)
UA = {"User-Agent": "AfriqueDepuisToujours/1.0 (https://github.com/KrisLKN; projet etudiant)"}
lots = lambda l, n: [l[i:i + n] for i in range(0, len(l), n)]


def lire(url, corps=None, entete={}):
    for k in range(7):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=corps, headers={**UA, **entete}), timeout=120) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                print("refus", e.code, url[:150]); return {}
            a = e.headers.get("Retry-After") or ""; time.sleep(min(90, int(a) + 1) if a.isdigit() else 5 * 2 ** k)
        except Exception as e:
            print("  encore", e); time.sleep(4 * 2 ** k)
    return {}


def api(hote, **q):
    return lire(f"https://{hote}/w/api.php?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, "maxlag": 5, **q}))


def garder(nom, o):
    with gzip.open(f"{S}/{nom}.json.gz", "wt", encoding="utf8") as f:
        json.dump(o, f, ensure_ascii=False, separators=(",", ":"))
    print(nom, os.path.getsize(f"{S}/{nom}.json.gz") // 1000, "ko", flush=True)


def textes(langues=("fr", "en")):
    """Le texte entier de chaque article, avec ses titres de parties."""
    P = [l.rstrip("\n").split("|") for l in open(f"{ICI}/pages.txt", encoding="utf8") if l.strip() and l[0] != "#"]
    for i, lg in ((1, "fr"), (2, "en")):
        if lg not in langues:
            continue
        R = {}
        for p in P:
            if len(p) <= i or not p[i]:
                continue
            for _ in range(5):
                j = api(f"{lg}.wikipedia.org", action="query", titles=p[i], redirects=1, prop="extracts|revisions", rvprop="ids|timestamp", explaintext=1, exsectionformat="wiki")
                if "error" not in j:
                    break
                time.sleep(6)
            for x in j.get("query", {}).get("pages", []):
                if x.get("extract"):
                    R[p[0]] = [x["title"], x["revisions"][0]["revid"], x["extract"]]
            if len(R) % 50 == 0:
                print("  ", lg, len(R), time.strftime("%H:%M:%S"), flush=True)
            time.sleep(.15)
        print(lg, len(R), "articles"); garder(f"textes_{lg}", R)


def sparql(q):
    j = lire("https://query.wikidata.org/sparql", urllib.parse.urlencode({"query": q, "format": "json"}).encode(), {"Accept": "application/sparql-results+json"})
    return [{k: v["value"].split("/entity/")[-1] for k, v in l.items()} for l in j.get("results", {}).get("bindings", [])]


def entites(ids, props="labels|descriptions|claims|sitelinks"):
    R = {}
    for lot in lots(ids, 50):
        for _ in range(5):
            j = api("www.wikidata.org", action="wbgetentities", ids="|".join(lot), props=props, languages="fr|en|mul", sitefilter="frwiki|enwiki")
            if "error" not in j:
                break
            time.sleep(6)
        R.update(j.get("entities", {})); time.sleep(.3)
    return R


val = lambda e, p: [s["mainsnak"]["datavalue"]["value"] for s in e.get("claims", {}).get(p, []) if s["rank"] != "deprecated" and s["mainsnak"].get("datavalue")]
lab = lambda e, l: (e.get("labels", {}).get(l) or e.get("labels", {}).get("mul") or e.get("labels", {}).get("en") or {}).get("value", "")


def stars():
    PAYS = [l.rstrip("\n").split("|") for l in open(f"{ICI}/pays.txt", encoding="utf8")]; T, R = {}, {}
    for c, q, n in PAYS:
        for k in range(3):
            l = sparql(f"SELECT ?x ?n WHERE {{ ?x wdt:P27 wd:{q} ; wikibase:sitelinks ?n . FILTER(?n > 7) }} ORDER BY DESC(?n) LIMIT 160")
            if l:
                break
            time.sleep(20)
        T[c] = [(x["x"], int(x["n"])) for x in l]; print(c, n, len(l), flush=True); time.sleep(1.5)
    E = entites(sorted({x for l in T.values() for x, _ in l})); metiers = entites(sorted({v["id"] for e in E.values() for v in val(e, "P106")}), "labels")
    annee = lambda e, p: next((int(v["time"][:5]) for v in val(e, p) if v.get("precision", 0) >= 9), None)
    for c, l in T.items():
        R[c] = [{"x": x, "n": n, "fr": lab(E.get(x, {}), "fr"), "en": lab(E.get(x, {}), "en"), "dfr": E.get(x, {}).get("descriptions", {}).get("fr", {}).get("value", ""), "den": E.get(x, {}).get("descriptions", {}).get("en", {}).get("value", ""), "ne": annee(E.get(x, {}), "P569"), "mo": annee(E.get(x, {}), "P570"), "me": [[v["id"], lab(metiers.get(v["id"], {}), "fr")] for v in val(E.get(x, {}), "P106")], "wfr": E.get(x, {}).get("sitelinks", {}).get("frwiki", {}).get("title"), "wen": E.get(x, {}).get("sitelinks", {}).get("enwiki", {}).get("title"), "img": bool(val(E.get(x, {}), "P18"))} for x, n in l]
    garder("stars", R)
    for lg in ("fr", "en"):  # le début de l'article de chacun
        t = sorted({p["w" + lg] for l in R.values() for p in l if p["w" + lg]}); D = {}
        for lot in lots(t, 20):
            j = api(f"{lg}.wikipedia.org", action="query", titles="|".join(lot), prop="extracts", exintro=1, explaintext=1, exlimit=20)
            for x in j.get("query", {}).get("pages", []):
                if x.get("extract"):
                    D[x["title"]] = x["extract"][:2500]
            time.sleep(.3)
        garder(f"stars_debut_{lg}", D)


def symboles():
    """Devise, hymne, monnaie, langues officielles, point le plus haut, voisins, superficie… de chaque pays."""
    PAYS = [l.rstrip("\n").split("|") for l in open(f"{ICI}/pays.txt", encoding="utf8")]; E = entites([p[1] for p in PAYS]); P = {"hymne": "P85", "monnaie": "P38", "langues": "P37", "parlees": "P2936", "sommet": "P610", "voisins": "P47", "capitale": "P36", "drapeau": "P163", "continent": "P30"}
    ids = {v["id"] for e in E.values() for p in P.values() for v in val(e, p) if isinstance(v, dict) and "id" in v}; N = entites(sorted(ids), "labels|claims|sitelinks"); R = {}
    for c, q, n in PAYS:
        e = E.get(q, {}); R[c] = {k: [[v["id"], lab(N.get(v["id"], {}), "fr"), lab(N.get(v["id"], {}), "en")] for v in val(e, p)] for k, p in P.items()}
        R[c]["devise"] = [[v["language"], v["text"]] for v in val(e, "P1451")]; R[c]["superficie"] = [v["amount"] for v in val(e, "P2046")]; R[c]["indicatif"] = val(e, "P474"); R[c]["altitude"] = [[v["amount"] for v in val(N.get(s["id"], {}), "P2044")] for s in val(e, "P610")]
    garder("symboles", R); t = {l: [N.get(v["id"], {}).get("sitelinks", {}).get(l + "wiki", {}).get("title") for e in E.values() for v in val(e, "P163")] for l in ("fr", "en")}
    for lg in ("fr", "en"):
        D = {}
        for x in filter(None, t[lg]):
            j = api(f"{lg}.wikipedia.org", action="query", titles=x, redirects=1, prop="extracts", explaintext=1, exsectionformat="wiki")
            for y in j.get("query", {}).get("pages", []):
                D[x] = y.get("extract", "")
            time.sleep(.25)
        garder(f"drapeaux_{lg}", D)


PARTIES = {"symboles": symboles, "stars": stars, "textes_fr": lambda: textes(("fr",)), "textes_en": lambda: textes(("en",))}
for f in ([PARTIES[sys.argv[2]]] if len(sys.argv) > 2 else (symboles, stars, textes)):
    try:
        f()
    except Exception as e:
        print("RATÉ", repr(e))

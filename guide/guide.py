"""Récolte pour le guide : votes, sénat, discours, argent, pages. python guide/guide.py SORTIE QUOI"""
import collections, csv, gzip, io, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request, zipfile
from pathlib import Path
S, quoi = Path(sys.argv[1]), sys.argv[2]; S.mkdir(parents=True, exist_ok=True); ICI = Path(__file__).resolve().parent
UA = {"User-Agent": "GuidePolitique/1.0 (https://github.com/KrisLKN; projet personnel)"}
def lire(u, essais=4, attente=300):
    for k in range(essais):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=attente).read()
        except urllib.error.HTTPError as e:
            print("  ", u[:160], e, flush=True)
            if e.code in (404, 403, 410): return None
            time.sleep(min(120, int(e.headers.get("Retry-After") or 0) or 8 * 2 ** k))
        except Exception as e:
            print("  ", u[:160], repr(e)[:120], flush=True); time.sleep(8 * (k + 1))
def ranger(nom, x):
    with gzip.open(S / f"{nom}.json.gz", "wt", encoding="utf8") as f: json.dump(x, f, ensure_ascii=False, separators=(",", ":"))
    print("rangé", nom, (S / f"{nom}.json.gz").stat().st_size, flush=True)
L = lambda x: x if isinstance(x, list) else [] if x is None else [x]
liste = lambda f: list(dict.fromkeys(l.strip() for l in (ICI / "listes" / f).read_text(encoding="utf8").split("\n") if l.strip() and l[0] != "#"))
AN = "https://data.assemblee-nationale.fr/static/openData/repository/"

def votes():
    sources = {14: ["14/loi/scrutins/Scrutins_XIV.json.zip"], 15: ["15/loi/scrutins/Scrutins_XV.json.zip"], 16: ["16/loi/scrutins/Scrutins.json.zip", "16/loi/scrutins/Scrutins_XVI.json.zip"], 17: ["17/loi/scrutins/Scrutins.json.zip"]}
    R, NOM, EX = [], {}, {}
    for leg, l in sources.items():
        b = next((x for x in (lire(AN + u) for u in l) if x), None)
        if not b or b[:2] != b"PK": print("RIEN", leg, (b or b"")[:200]); continue
        z = zipfile.ZipFile(io.BytesIO(b)); n = 0
        for f in z.namelist():
            if not f.endswith(".json"): continue
            try: j = json.loads(z.read(f))
            except Exception as e: print(f, e); continue
            for s in L(j.get("scrutin")) or L((j.get("scrutins") or {}).get("scrutin")):
                try:
                    if leg not in EX: EX[leg] = s
                    d = s["syntheseVote"]["decompte"]; g = []; N = {}
                    for o in L(s["ventilationVotes"]["organe"]):
                        for q in L(o["groupes"]["groupe"]):
                            v = q["vote"]; c = v.get("decompteVoix") or {}; k = lambda *a: next((int(c[x]) for x in a if c.get(x) not in (None, "")), 0)
                            g.append([q["organeRef"], int(q.get("nombreMembresGroupe") or 0), k("pour", "pours"), k("contre", "contres"), k("abstentions", "abstention"), k("nonVotants", "nonVotant"), (v.get("positionMajoritaire") or "")[:1]])
                            for cle, code in (("pours", "p"), ("contres", "c"), ("abstentions", "a"), ("nonVotants", "n"), ("pour", "p"), ("contre", "c")):
                                y = (v.get("decompteNominatif") or {}).get(cle)
                                for w in L(y.get("votant") if isinstance(y, dict) else None):
                                    N[w["acteurRef"]] = code
                    i = f"{leg}-{s['numero']}"; R.append([i, s["dateScrutin"][:10], s.get("titre") or (s.get("objet") or {}).get("libelle"), (s.get("sort") or {}).get("code"), (s.get("typeVote") or {}).get("codeTypeVote"), int(d.get("pour") or 0), int(d.get("contre") or 0), int(d.get("abstentions") or d.get("abstention") or 0), g, ((s.get("objet") or {}).get("dossierLegislatif") or {}).get("libelle") if isinstance((s.get("objet") or {}).get("dossierLegislatif"), dict) else None]); n += 1
                    t = (R[-1][2] or "").lower()
                    if R[-1][4] in ("SPS", "MOC", "SAT") or re.search(r"^l'ensemble|ensemble d|motion de censure|déclaration de|confiance|article unique", t): NOM[i] = N
                except Exception as e:
                    print(f, repr(e)[:160], json.dumps(s)[:300]) if n < 3 else None
        print(leg, n, "scrutins", len(NOM), "nominatifs", flush=True)
    ranger("scrutins", R); ranger("exemples", EX)
    par = collections.defaultdict(dict)
    for i, N in NOM.items(): par[i.split("-")[0]][i] = N
    for k, x in par.items(): ranger(f"nominatif-{k}", x)
    A, O, b = {}, {}, None
    for u in ("17/amo/tous_acteurs_mandats_organes_xi_legislature/AMO30_tous_acteurs_tous_mandats_tous_organes_historique.json.zip", "17/amo/acteurs_mandats_organes_divises/AMO50_acteurs_mandats_organes_divises.json.zip"):
        b = lire(AN + u)
        if b: break
    if not b or b[:2] != b"PK": return print("RIEN acteurs", (b or b"")[:200])
    z = zipfile.ZipFile(io.BytesIO(b)); print(len(z.namelist()), z.namelist()[:5]); ex = {}
    for f in z.namelist():
        if not f.endswith(".json"): continue
        j = json.loads(z.read(f))
        for x in L(j.get("organe")) + L(((j.get("export") or {}).get("organes") or {}).get("organe")):
            ex.setdefault("organe", x); v = x.get("viMoDe") or {}; O[x["uid"]] = [x.get("codeType"), x.get("libelle"), x.get("libelleAbrev"), (v.get("dateDebut") or "")[:10], (v.get("dateFin") or "")[:10], x.get("legislature"), x.get("couleurAssociee")]
        for x in L(j.get("acteur")) + L(((j.get("export") or {}).get("acteurs") or {}).get("acteur")):
            ex.setdefault("acteur", x); u = x["uid"]; u = u.get("#text") if isinstance(u, dict) else u; e = x["etatCivil"]; n = e.get("infoNaissance") or {}; M = []
            for m in L((x.get("mandats") or {}).get("mandat")):
                if m.get("typeOrgane") in ("ASSEMBLEE", "GP", "PARPOL", "GOUVERNEMENT", "MINISTERE", "SENAT", "PRESREP", "CNPE", "CONSTITU"):
                    lieu = ((m.get("election") or {}).get("lieu") or {}); q = m.get("infosQualite") or {}
                    M.append([m["typeOrgane"], L((m.get("organes") or {}).get("organeRef")), (m.get("dateDebut") or "")[:10], (m.get("dateFin") or "")[:10], q.get("libQualite") or q.get("codeQualite"), m.get("legislature"), lieu.get("numDepartement"), lieu.get("departement"), lieu.get("numCirco")])
            s = x.get("profession") or {}; A[u] = [e["ident"].get("civ"), e["ident"].get("prenom"), e["ident"].get("nom"), (n.get("dateNais") or "")[:10], n.get("villeNais"), (e.get("dateDeces") or "")[:10] if isinstance(e.get("dateDeces"), str) else "", s.get("libelleCourant") if isinstance(s.get("libelleCourant"), str) else None, x.get("uri_hatvp") if isinstance(x.get("uri_hatvp"), str) else None, M]
    vus = {o for a in A.values() for m in a[8] for o in m[1]}; ranger("acteurs", A); ranger("organes", {k: v for k, v in O.items() if k in vus or v[0] in ("GP", "PARPOL", "GOUVERNEMENT")}); ranger("exemples-acteurs", ex)

def senat():
    b = lire("https://data.senat.fr/data/dosleg/dosleg.zip")
    if not b: return
    z = zipfile.ZipFile(io.BytesIO(b)); print([(i.filename, i.file_size) for i in z.infolist()]); T, tete = {}, {}
    for i in z.infolist():
        cur = None
        for l in io.TextIOWrapper(z.open(i), encoding="utf8", errors="replace"):
            if l.startswith("COPY "):
                m = re.match(r"COPY (\S+) \((.*?)\) FROM", l); cur = m[1].split(".")[-1]; tete[cur] = [c.strip() for c in m[2].split(",")]; T[cur] = []; continue
            if l.startswith("\\."): cur = None; continue
            if cur: T[cur].append(l.rstrip("\n").split("\t"))
    print({k: (len(v), tete[k]) for k, v in T.items()}); ranger("apercu", {k: [tete[k], len(v), v[:3]] for k, v in T.items()})
    for k in T:
        if re.search(r"scr|vot", k) or k in ("auteur", "sen", "qua", "stavot", "corscr", "posvot"):
            v = T[k]; taille = len(v)
            for c in range(0, max(1, taille), 900_000): ranger(f"t-{k}-{c // 900_000}", [tete[k], v[c:c + 900_000]])
    b = lire("https://data.senat.fr/data/senateurs/ODSEN_GENERAL.csv"); b and (S / "ODSEN_GENERAL.csv.gz").write_bytes(gzip.compress(b))
    b = lire("https://data.senat.fr/data/senateurs/ODSEN_HISTOGROUPES.csv"); b and (S / "ODSEN_HISTOGROUPES.csv.gz").write_bytes(gzip.compress(b))

nu = lambda t: re.sub(r"[^a-z]+", " ", unicodedata.normalize("NFD", (t or "").lower()).encode("ascii", "ignore").decode()).strip()
def discours():
    b = lire("https://echanges.dila.gouv.fr/OPENDATA/DISCOURS_PUBLICS/vp_discours.json", attente=900); print(len(b or b""))
    j = json.loads(b); j = j if isinstance(j, list) else next(v for v in j.values() if isinstance(v, list)); print(len(j), json.dumps(j[0], ensure_ascii=False)[:1500]); ranger("exemple", j[:3])
    G = {nu(re.sub(r"\(.*?\)", "", g)): g for g in liste("gens.txt")}; R = collections.defaultdict(list); qui = collections.Counter(); themes = collections.Counter()
    for x in j:
        for i in L(x.get("intervenants")):
            n = nu(i.get("nom")); qui[i.get("nom")] += 1; g = G.get(n) or G.get(" ".join(n.split()[1:] + n.split()[:1]))
            if g:
                R[g].append([x.get("prononciation"), x.get("titre"), x.get("url"), i.get("qualite"), x.get("thematiques"), (x.get("descripteurs") or [])[:8], x.get("type_document"), (x.get("circonstance") or "")[:120]])
        for t in L(x.get("thematiques")): themes[t if isinstance(t, str) else json.dumps(t)] += 1
    print({g: len(l) for g, l in R.items()}); ranger("discours", R); ranger("comptes", {"qui": qui.most_common(400), "themes": themes.most_common(300)})

def argent():
    (S / "bruts").mkdir(exist_ok=True); cat = []
    for q in ("comptes des partis et groupements politiques", "aide publique partis politiques", "comptes de campagne présidentielle", "CNCCFP", "resultats election presidentielle 1965", "élections législatives résultats 1958 agrégées"):
        j = json.loads(lire("https://www.data.gouv.fr/api/1/datasets/?" + urllib.parse.urlencode({"q": q, "page_size": 12})) or b'{"data":[]}')
        for d in j["data"]: cat.append([d["slug"], d["title"], (d.get("organization") or {}).get("name"), d.get("license"), [[r["title"], r["format"], r.get("filesize"), r["url"]] for r in d["resources"]][:60]])
    ranger("catalogue", cat)
    d = json.loads(lire("https://www.data.gouv.fr/api/1/datasets/comptes-des-partis-et-groupements-politiques/") or b"{}"); total = 0
    for k, r in enumerate(d.get("resources", [])):
        print(r["title"], r["format"], r.get("filesize"), r["url"], flush=True)
        if (r.get("filesize") or 0) > 25_000_000 or r["format"] in ("pdf",) or total > 90_000_000: continue
        x = lire(r["url"]); time.sleep(.5)
        if x: total += len(x); (S / "bruts" / (f"{k:02d}-" + re.sub(r"[^\w.-]+", "_", r["title"])[:80] + "." + r["format"] + ".gz")).write_bytes(gzip.compress(x))
    ranger("jeu", d)

def api(site, **q):
    hote = {"wikidata": "www.wikidata.org", "commons": "commons.wikimedia.org"}.get(site, site + ".wikipedia.org"); q = {"format": "json", "formatversion": 2, "maxlag": 5, **q}
    for _ in range(8):
        j = json.loads(lire(f"https://{hote}/w/api.php?" + urllib.parse.urlencode(q)) or b"{}"); time.sleep(.6)
        if j and not j.get("error"): return j
        print("  reprise", (j.get("error") or {}).get("code"), q.get("gsrsearch") or q.get("titles", "")[:60], flush=True); time.sleep(6 + _ * 5)
    return {}
def suites(site, cle, **q):
    R, c = [], {}
    for _ in range(14):
        j = api(site, action="query", **q, **c); p = (j.get("query", {}).get("pages") or [{}])[0]; R += p.get(cle, [])
        if "continue" not in j: break
        c = j["continue"]
    return R
LIBRE = re.compile(r"^(cc0|cc[- ]by([- ]sa)?\b|public domain|pd\b|domaine public|no restrictions|attribution)", re.I)
def pages():
    R, rates = {}, []
    for genre in ("gens", "partis", "affaires", "autres"):
        for t in liste(genre + ".txt"):
            j = api("fr", action="query", titles=t, redirects=1, prop="extracts|pageprops|pageimages|info", explaintext=1, piprop="name", pilicense="free"); p = (j.get("query", {}).get("pages") or [{}])[0]
            if not p.get("extract") or "disambiguation" in p.get("pageprops", {}):
                s = api("fr", action="query", list="search", srsearch=t, srlimit=6).get("query", {}).get("search", []); rates.append([genre, t, [x["title"] for x in s]]); continue
            R[p["title"]] = {"genre": genre, "dem": t, "q": p["pageprops"].get("wikibase_item"), "x": p["extract"], "img": p.get("pageimage"), "le": p.get("touched", "")[:10]}
        print(genre, len(R), flush=True); ranger("pages", R)
    for g in [t for t, x in R.items() if x["genre"] == "gens"]:
        for m in ("Positions politiques de ", "Positions politiques d'"):
            p = (api("fr", action="query", titles=m + g, redirects=1, prop="extracts", explaintext=1).get("query", {}).get("pages") or [{}])[0]
            if p.get("extract") and p["title"] not in R: R[p["title"]] = {"genre": "positions", "dem": g, "x": p["extract"]}; print(p["title"], flush=True)
    ranger("pages", R); ranger("rates", rates); print("introuvables", rates)
    W = {}
    for t, x in R.items():
        if x["genre"] in ("partis", "affaires") or "lection" in t or "Gouvernement" in t or "Liste" in t: W[t] = api("fr", action="parse", page=t, prop="wikitext").get("parse", {}).get("wikitext", "")
    ranger("wikitextes", W)
    V = {}
    for t in R: V[t] = [l["title"] for l in suites("fr", "links", titles=t, prop="links", plnamespace=0, pllimit=500)]
    noms = set(R); ranger("liens", {t: [l for l in v if l in noms] for t, v in V.items()})
    Q = {x["q"]: t for t, x in R.items() if x.get("q")}; F, dits = {}, set(); l = list(Q)
    for k in range(0, len(l), 40):
        for q, e in json.loads(lire("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(l[k:k + 40]), "props": "claims|descriptions", "languages": "fr"}))).get("entities", {}).items():
            f = {}
            for p in "P39 P102 P69 P26 P22 P25 P3373 P106 P569 P570 P19 P20 P31 P571 P576 P155 P156 P1365 P1366 P112 P488 P1142 P1387 P462 P2124 P127 P749 P355 P463 P457 P108 P1399 P1344 P166 P159 P856 P1416 P2388 P6 P3320 P1830 P35 P710 P1552 P361 P527".split():
                for s in e.get("claims", {}).get(p, []):
                    if s.get("rank") == "deprecated": continue
                    v = lambda y: (lambda d: d if isinstance(d, str) else d.get("id") or d.get("time") or d.get("amount") or d.get("text") if isinstance(d, dict) else None)((y.get("datavalue") or {}).get("value")); x = v(s["mainsnak"]); qs = {a: [v(y) for y in b][:4] for a, b in (s.get("qualifiers") or {}).items() if a in ("P580", "P582", "P585", "P1365", "P1366", "P2937", "P768", "P4100", "P642", "P5054", "P39", "P1114", "P2868", "P748", "P2715", "P1534")}
                    f.setdefault(p, []).append([x, qs]); dits |= {y for y in [x, *sum(qs.values(), [])] if isinstance(y, str) and re.fullmatch(r"Q\d+", y)}
            F[q] = {"t": Q.get(q), "d": e.get("descriptions", {}).get("fr", {}).get("value", ""), "f": f}
        time.sleep(1)
    N, l = {}, sorted(dits)
    for k in range(0, len(l), 50):
        for q, e in json.loads(lire("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(l[k:k + 50]), "props": "labels", "languages": "fr|mul|en"}))).get("entities", {}).items():
            b = e.get("labels", {}); N[q] = (b.get("fr") or b.get("mul") or b.get("en") or {}).get("value", "")
        time.sleep(.8)
    ranger("wikidata", {"f": F, "n": N})

def an():
    """Les votes des députés depuis 2012, lus chez Eutyn (Licence Ouverte 2.0). On garde tous les scrutins, et le vote de chaque député pour les textes entiers, les motions et les confiances."""
    m = json.loads(lire("https://data.eutyn.fr/open-data/latest/manifest.json")); F = [f for d in m["datasets"] for f in d["files"]]; ranger("manifeste", m); cles = {x: 1 for x in liste("plus-ids.txt")}
    for f in F:
        n = f["fileName"]
        if re.match(r"(deputes|mandats|groupes|appartenances|scrutins|votes_groupes|dossiers|textes)", n) and n.endswith(".csv") and f["bytes"] < 90_000_000:
            b = lire(f["url"])
            if not b: continue
            print(n, len(b), b[:160]); (S / (n + ".gz")).write_bytes(gzip.compress(b))
            if n.startswith("scrutins_L"):
                for x in csv.DictReader(io.StringIO(b.decode("utf8"))):
                    if x["vote_type"] not in ("ordinary_public_vote", "ordinary_public_ballot") and not x["vote_type"].startswith("ordinary") or re.search(r"^\s*l.ensemble|^la motion de censure|confiance|d.claration|^l.article unique|projet de loi constitutionnelle", x["title"], re.I): cles[x["auid"]] = 1
    print(len(cles), "scrutins nominatifs"); R = collections.defaultdict(dict)
    for f in F:
        if f["fileName"].startswith("votes_deputes") and f["fileName"].endswith(".csv"):
            b = lire(f["url"]); n = 0
            for l in csv.reader(io.StringIO((b or b"").decode("utf8"))):
                if l[0] in cles: R[l[0]][l[1]] = {"for": "p", "against": "c", "abstention": "a"}.get(l[2], "n"); n += 1
            print(f["fileName"], n, flush=True)
    P = collections.defaultdict(dict)
    for k, v in R.items(): P[re.search(r"L(\d+)V", k)[1]][k] = v
    for k, v in P.items(): ranger(f"nominatif-{k}", v)
def progs():
    for n, u in {"lucivote.json": "https://www.lucivote.fr/donnees/donnees.json", "presitracker.json": "https://raw.githubusercontent.com/fcroiseaux/presitracker2027-data/main/presitracker-data.json", "repere-positions.csv": "https://static.data.gouv.fr/resources/presidentielle-2027-sondages-candidatures-et-projection-departementale/5aa253c8-1f8e-4c0b-9edf-82198eeba59c/20261225-184926/positions-candidats-par-theme.csv", "repere-dico.csv": "https://static.data.gouv.fr/resources/presidentielle-2027-sondages-candidatures-et-projection-departementale/2e4d22fc-a77f-43dc-88e2-7b05263ad2bb/20261225-184959/dictionnaire-des-donnees.csv", "gouv-personnes.csv": "https://poligraph.fr/api/export/gouvernements/personnes", "gouv-fonctions.csv": "https://poligraph.fr/api/export/gouvernements/fonctions"}.items():
        b = lire(u); print("==", n, len(b or b""), (b or b"")[:700]); b and (S / (n + ".gz")).write_bytes(gzip.compress(b))
    for q in ("présidentielle 2027", "candidats présidentielle 2027", "personnalités politiques", "maires 2026", "partis politiques", "financement campagne présidentielle 2022", "élection présidentielle 1965 2012 résultats", "résultats législatives depuis 1958"):
        for d in json.loads(lire("https://www.data.gouv.fr/api/1/datasets/?" + urllib.parse.urlencode({"q": q, "page_size": 15})) or b'{"data":[]}')["data"]:
            print("  *", q, "|", d["slug"], "|", (d.get("organization") or {}).get("name"), d.get("license"), [(x["title"][:50], x["format"], x["url"]) for x in d["resources"]][:4])
def eutyn():
    d = json.loads(lire("https://www.data.gouv.fr/api/1/datasets/scrutins-publics-et-votes-des-deputes-a-lassemblee-nationale-depuis-2012/")); ranger("jeu", d); print(d["license"], d["description"][:3000])
    for r in d["resources"]:
        u = r["url"]; print(r["title"], u, flush=True)
        if "scrutins_L" in u or re.search(r"(deputes|groupes|acteurs|organes)[^/]*\.csv$", u) and "votes" not in u:
            b = lire(u); b and ((S / (u.split("/")[-1] + ".gz")).write_bytes(gzip.compress(b)), print(b[:700]))
        elif u.endswith("votes_deputes_L14_2012.csv") or u.endswith(".json") or u.endswith(".md"):
            b = lire(u); b and print(b[:1500])
    for o in ("datan",):
        for d in json.loads(lire(f"https://www.data.gouv.fr/api/1/organizations/{o}/datasets/?page_size=40"))["data"]:
            print(d["slug"], d["license"])
            for r in d["resources"]:
                b = lire(r["url"]); b and ((S / (r["url"].split("/")[-1] + ".gz")).write_bytes(gzip.compress(b)), print(b[:900]))
    for q in ("affaires judiciaires élus", "poligraph", "HATVP déclarations", "prêts partis politiques", "aide publique aux partis", "gouvernements Ve République ministres", "sondages présidentielle 2027", "programmes candidats présidentielle 2027", "programme électoral"):
        for d in json.loads(lire("https://www.data.gouv.fr/api/1/datasets/?" + urllib.parse.urlencode({"q": q, "page_size": 12})) or b'{"data":[]}')["data"]:
            print("  *", q, "|", d["slug"], "|", (d.get("organization") or {}).get("name"), d.get("license"), [(x["title"][:50], x["format"], x["url"]) for x in d["resources"]][:5])
def sonde():
    U = """https://data.assemblee-nationale.fr/static/openData/repository/17/loi/scrutins/Scrutins.json.zip
https://data.assemblee-nationale.fr/static/openData/repository/14/loi/scrutins/Scrutins_XIV.json.zip
https://data.assemblee-nationale.fr/static/openData/repository/15/loi/scrutins/Scrutins_XV.json.zip
http://data.assemblee-nationale.fr/static/openData/repository/16/loi/scrutins/Scrutins.json.zip
https://www.assemblee-nationale.fr/dyn/17/scrutins
https://www.assemblee-nationale.fr/dyn/17/scrutins/1
https://www.assemblee-nationale.fr/dyn/opendata/VTANR5L17V1.json
https://www2.assemblee-nationale.fr/scrutins/detail/(legislature)/16/(num)/1000
https://www.nosdeputes.fr/17/scrutins/csv
https://www.nosdeputes.fr/16/scrutins/json
https://2017-2022.nosdeputes.fr/15/scrutins/json
https://2012-2017.nosdeputes.fr/14/scrutins/json
https://data.regardscitoyens.org/nosdeputes.fr/
https://git.tricoteuses.fr/assemblee
https://git.en-root.org/tricoteuses/data/assemblee-nettoye
https://api.github.com/search/repositories?q=scrutins+assemblee+nationale&per_page=30
https://api.github.com/orgs/regardscitoyens/repos?per_page=60
https://www.data.gouv.fr/api/1/organizations/datan/datasets/?page_size=40
https://www.data.gouv.fr/api/1/datasets/?q=scrutins+assembl%C3%A9e+nationale&page_size=30
https://www.data.gouv.fr/api/1/datasets/?q=votes+d%C3%A9put%C3%A9s&page_size=30
https://www.data.gouv.fr/api/1/datasets/?q=financement+partis+politiques+pr%C3%AAts&page_size=20
https://www.data.gouv.fr/api/1/datasets/?q=r%C3%A9sultats+%C3%A9lection+pr%C3%A9sidentielle+premier+tour&page_size=30""".split()
    for u in U:
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40); b = r.read(3_000_000); print("==", r.status, u, r.geturl() if r.geturl() != u else "", r.headers.get("Content-Type"), r.headers.get("Content-Length"), len(b))
            if b[:1] in (b"{", b"["):
                j = json.loads(b) if len(b) < 3_000_000 else {}
                if "api/1" in u:
                    for d in j.get("data", []): print("  *", d["slug"], "|", (d.get("organization") or {}).get("name"), "|", [(x["title"][:60], x["format"], x.get("filesize"), x["url"]) for x in d["resources"]][:8])
                elif "api.github" in u:
                    for d in j.get("items", j if isinstance(j, list) else []): print("  *", d["full_name"], d["size"], d["pushed_at"], d["description"])
                else: print(b[:900])
            else: print("  ", b[:700] if "html" in (r.headers.get("Content-Type") or "") else b[:60])
        except Exception as e: print("==", u, repr(e)[:160])
def images():
    from concurrent.futures import ThreadPoolExecutor
    def infos(j):
        R = []
        for p in sorted(j.get("query", {}).get("pages") or [], key=lambda p: p.get("index", 0)):
            i = (p.get("imageinfo") or [{}])[0]; m = i.get("extmetadata") or {}; v = lambda k: re.sub(r"<[^>]+>|\s+", " ", str((m.get(k) or {}).get("value", ""))).strip()
            if i.get("mime") not in ("image/jpeg", "image/png", "image/webp") or not LIBRE.match(v("LicenseShortName")) or (i.get("width") or 0) < 900: continue
            R.append({"f": p["title"], "w": i["width"], "h": i["height"], "lic": v("LicenseShortName"), "aut": v("Artist")[:120], "date": v("DateTimeOriginal")[:40], "dit": v("ImageDescription")[:260], "cat": v("Categories")[:300], "page": i.get("descriptionurl"), "t": i.get("thumburl"), "u": i.get("url")})
        return R
    Q = dict(prop="imageinfo", iiprop="url|size|mime|extmetadata", iiurlwidth=400); T = {}
    for l in liste("images.txt"):
        k, pages, cats = [x.strip() for x in l.split("|")]; R = []; C = [c.strip() for c in cats.split(";") if c.strip()]
        for page in [p.strip() for p in pages.split(";") if p.strip()]:
            p = (api("fr", action="query", titles=page, redirects=1, prop="pageimages|pageprops", piprop="name", pilicense="free", ppprop="wikibase_item").get("query", {}).get("pages") or [{}])[0]
            if p.get("missing"): print("  pas de page", page, flush=True); continue
            if p.get("pageimage"): R += infos(api("commons", action="query", titles="File:" + p["pageimage"], **Q))
            R += infos(api("fr", action="query", generator="images", titles=p["title"], gimlimit=50, **Q))[:8]
            q = (p.get("pageprops") or {}).get("wikibase_item")
            if q:
                e = api("wikidata", action="wbgetclaims", entity=q, property="P373").get("claims", {}).get("P373") or []
                C += [x["mainsnak"]["datavalue"]["value"] for x in e if x["mainsnak"].get("datavalue")]
        for c in dict.fromkeys(C): R += infos(api("commons", action="query", generator="categorymembers", gcmtitle="Category:" + c, gcmtype="file", gcmlimit=50, **Q))[:8]
        vu, B = set(), []
        for r in R:
            if r["f"] not in vu: vu.add(r["f"]); B.append(r)
        T[k] = B[:20]; print(k, len(T[k]), flush=True)
    ranger("images", T); (S / "vues").mkdir(exist_ok=True)
    def prendre(a):
        k, n, r = a; b = lire(r["t"]); 
        if b: (S / "vues" / f"{k}_{n}.jpg").write_bytes(b)
        time.sleep(.3)
    with ThreadPoolExecutor(3) as x: list(x.map(prendre, [(k, n, r) for k, l in T.items() for n, r in enumerate(l)]))
def choix():
    (S / "grandes").mkdir(exist_ok=True); D = {}
    for l in liste("choix.txt"):
        k, f = l.split("|", 1); j = api("commons", action="query", titles=f.strip(), prop="imageinfo", iiprop="url|size|extmetadata", iiurlwidth=1100); i = ((j.get("query", {}).get("pages") or [{}])[0].get("imageinfo") or [{}])[0]; b = lire(i.get("thumburl") or i.get("url") or "https://commons.wikimedia.org/404"); m = i.get("extmetadata") or {}
        if b: (S / "grandes" / f"{k.strip()}.jpg").write_bytes(b); D[k.strip()] = {"f": f.strip(), "page": i.get("descriptionurl"), **{a: re.sub(r"<[^>]+>|\s+", " ", str((m.get(c) or {}).get("value", ""))).strip()[:200] for a, c in (("lic", "LicenseShortName"), ("licu", "LicenseUrl"), ("aut", "Artist"))}}
        else: print("manque", k, f, flush=True)
        time.sleep(.5)
    ranger("choix", D)
{"images": images, "choix": choix, "an": an, "progs": progs, "eutyn": eutyn, "sonde": sonde, "votes": votes, "senat": senat, "discours": discours, "argent": argent, "pages": pages}[quoi]()

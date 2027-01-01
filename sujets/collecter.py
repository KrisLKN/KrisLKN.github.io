#!/usr/bin/env python3
"""Collecte tout sur un sujet. python scripts/collecter.py <dossier du sujet> [étape …]

Lit  <dossier>/fiche.json ; écrit <dossier>/brut/*.json.gz et <dossier>/images/*.webp.
Étapes, dans l'ordre : graines voisins textes faits lieux images oeuvres sources bases chiffres. Chacune reprend là où elle s'est arrêtée.
Une demande à la fois, avec l'attente que le serveur demande. Bibliothèques : Pillow seulement.
"""
import collections, gzip, html, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from pathlib import Path

ICI = Path(__file__).resolve().parent; D = Path(sys.argv[1]); F = json.load(open(D / "fiche.json", encoding="utf8")); B, IM = D / "brut", D / "images"; B.mkdir(exist_ok=True); IM.mkdir(exist_ok=True)
LG = F.get("langue", "fr"); TAILLE = {"court": 120, "normal": 400, "grand": 1200}.get(F.get("taille", "normal"), 400)
AGENT = {"User-Agent": f"PrepareUnSujet/1.0 ({F.get('contact') or 'https://github.com/'})"}
lire_json = lambda f, v=None: json.load(gzip.open(B / f, "rt", encoding="utf8")) if (B / f).exists() else ({} if v is None else v)
ecrire = lambda f, x: json.dump(x, gzip.open(B / f, "wt", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
nu = lambda t: re.sub(r"[^a-z0-9]+", " ", t.lower()).strip()
lots = lambda l, n: (l[i:i + n] for i in range(0, len(l), n))
LIBRE = re.compile(r"^(cc0|cc[- ]by([- ]sa)?\b|public domain|pd\b|domaine public|no restrictions|attribution)", re.I); PAS_LIBRE = re.compile(r"\b(nc|nd)\b|fair use|non[- ]?free", re.I)
PAS_UNE_IMAGE = re.compile(r"\.(svg|gif|pdf|tiff?|webm|og[vg]|djvu|mid|wav|mp3)$|logo|icon|flag of|drapeau|blason|coat of arms|signature|autograph|locator|map of|carte de", re.I)


def lire(u, essais=5, attente=60, limite=40_000_000):
    for k in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=attente) as r:
                return r.read(limite)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or k == essais - 1:
                raise
            time.sleep(min(120, int(e.headers.get("Retry-After") or 0) or 6 * 2 ** k))
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if k == essais - 1:
                raise
            time.sleep(4 * 2 ** k)


def api(site, **q):
    """L'API de MediaWiki, page de suite après page de suite."""
    q = {"action": "query", "format": "json", "formatversion": 2, "maxlag": 5, **q}; hote = {"commons": "commons.wikimedia.org", "wikidata": "www.wikidata.org"}.get(site, f"{site}.wikipedia.org"); suite, R = {}, {}
    for _ in range(12):
        j = json.loads(lire(f"https://{hote}/w/api.php?" + urllib.parse.urlencode({**q, **suite}))); time.sleep(.35)
        if j.get("error", {}).get("code") == "maxlag":
            time.sleep(6); continue
        for a, v in j.get("query", {}).items():
            if isinstance(v, list):
                for x in v:
                    c = x.get("title") or x.get("from"); y = R.setdefault(a, {}).setdefault(c, {})
                    for m, n in x.items():
                        y[m] = y[m] + n if isinstance(n, list) and isinstance(y.get(m), list) else n
        if "continue" not in j:
            break
        suite = j["continue"]
    return R


def sparql(q):
    try:
        return [{a: re.sub(r"^http://www.wikidata.org/entity/", "", b["value"]) for a, b in x.items()} for x in json.loads(lire("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"format": "json", "query": q}), 4, 90))["results"]["bindings"]]
    except Exception as e:
        print("  question sans réponse :", repr(e)[:90]); return []


def resoudre(titres, lg):
    """titre demandé -> (vrai titre, identifiant Wikidata), en suivant les renvois."""
    R = {}
    for lot in lots(titres, 50):
        r = api(lg, titles="|".join(lot), redirects=1, prop="pageprops", ppprop="wikibase_item|disambiguation"); vers = {**{a: x["to"] for a, x in r.get("normalized", {}).items()}}; ren = {a: x["to"] for a, x in r.get("redirects", {}).items()}
        for t in lot:
            v = vers.get(t, t); v = ren.get(v, v); p = r.get("pages", {}).get(v, {})
            R[t] = [v, p.get("pageprops", {}).get("wikibase_item")] if p and not p.get("missing") and "disambiguation" not in p.get("pageprops", {}) else None
    return R


def traduire(titres):
    """Des titres anglais vers leur page dans la langue du site, quand elle existe."""
    R = {}
    for lot in lots(titres, 50):
        for t, p in api("en", titles="|".join(lot), prop="langlinks", lllang=LG, lllimit=500).get("pages", {}).items():
            if p.get("langlinks"):
                R[t] = p["langlinks"][0].get("title") or p["langlinks"][0].get("*")
    return R


def groupe(nom):
    """« @guerres », « @partis »… : une question de requetes/ remplit la liste toute seule. {Q} est l'identifiant Wikidata du sujet."""
    f = next(f for f in (ICI.parent / "requetes" / f"{nom}.rq", ICI / "requetes" / f"{nom}.rq", ICI.parent.parent / "requetes" / f"{nom}.rq") if f.exists())
    l = sparql(f.read_text(encoding="utf8").replace("{Q}", F["q"]).replace("{LG}", LG)); print("  ", nom, len(l)); R = []
    for x in l:
        t = x.get("page") or x.get("wen") and "en:" + x["wen"]
        if t and t not in R:
            R.append(t)
    return R


def graines():
    """Les pages choisies dans la fiche, pilier par pilier. « en:Titre » cherche d'abord en anglais, puis passe à la langue du site."""
    R, rates = {}, []
    for i, p in enumerate(F["piliers"]):
        l = [y for t in p["pages"] for y in (groupe(t[1:]) if t[0] == "@" else [t])]; ici, ang = [t for t in l if not t.startswith("en:")], [t[3:] for t in l if t.startswith("en:")]
        trouves = [(LG, t, x) for t, x in resoudre(ici, LG).items()]; perdus = [t for _, t, x in trouves if not x]
        A = {t: x for t, x in resoudre(ang + (perdus if LG != "en" else []), "en").items()}; tr = traduire([x[0] for x in A.values() if x]) if LG != "en" else {}; ok = resoudre(list(tr.values()), LG) if tr else {}
        trouves += [(LG, tr[x[0]], ok[tr[x[0]]]) if x and ok.get(tr.get(x[0])) else ("en", t, x) for t, x in A.items()]
        for lg, t, x in trouves:
            if x and x[0] not in R:
                R[x[0]] = {"q": x[1], "lg": lg, "pilier": i, "graine": 1}
            elif not x and lg == "en":
                rates.append(t)
    ecrire("pages.json.gz", R); print(len(R), "pages de départ ; introuvables :", rates)


VIDE = re.compile(r"^(liste |list of |lists of |portail|modèle|catégorie|\d+(er)?( |$)|(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)$|[ivxlc]+e siècle$|isbn|issn|doi|oclc|international standard|digital object|bibliothèque nationale|wayback|google|jstor|virtual international|gemeinsame|union list|library of congress|integrated authority|système universitaire)", re.I)


def voisins():
    """Les pages les plus citées par les pages de départ : elles complètent l'encyclopédie."""
    P = {t: x for t, x in lire_json("pages.json.gz").items() if x.get("graine")}; n, poids = collections.Counter(), collections.defaultdict(collections.Counter)
    for t, x in P.items():
        if x["lg"] != LG:
            continue
        for p in api(LG, titles=t, prop="links", plnamespace=0, pllimit=500).get("pages", {}).values():
            for l in p.get("links", []):
                if not VIDE.match(l["title"]) and l["title"] not in P:
                    n[l["title"]] += 1; poids[l["title"]][x["pilier"]] += 1
    seuil = 2 if len(P) > 12 else 1; l = [t for t, k in n.most_common(TAILLE * 3) if k >= seuil]; V = resoudre(l, LG); vus = set(P)
    for t in l:
        x = V.get(t)
        if x and x[1] and x[0] not in vus and len(vus) < TAILLE:
            vus.add(x[0]); P[x[0]] = {"q": x[1], "lg": LG, "pilier": poids[t].most_common(1)[0][0], "n": n[t]}
    ecrire("pages.json.gz", P); print(len(P), "pages en tout")


def textes():
    P, T = lire_json("pages.json.gz"), lire_json("textes.json.gz")
    for k, (t, x) in enumerate(P.items()):
        if t in T:
            continue
        p = next(iter(api(x["lg"], titles=t, prop="extracts|extlinks", explaintext=1, ellimit=500).get("pages", {}).values()), {})
        if p.get("extract"):
            T[t] = {"x": p["extract"], **({"liens": [l.get("url") or l.get("*") for l in p.get("extlinks", [])]} if x.get("graine") else {})}
        if k % 60 == 59:
            ecrire("textes.json.gz", T); print("  ", k + 1, "textes", flush=True)
    ecrire("textes.json.gz", T); print(len(T), "textes")


# Ce qu'on garde de Wikidata, et comment le dire
CLES = {"P31": "nature", "P569": "naissance", "P570": "mort", "P571": "création", "P576": "fin", "P577": "sortie", "P580": "début", "P582": "fin", "P585": "date", "P1619": "ouverture", "P19": "né à", "P20": "mort à", "P27": "pays", "P17": "pays", "P106": "métier", "P135": "mouvement", "P136": "genre", "P170": "auteur", "P50": "auteur", "P57": "réalisation", "P86": "musique", "P61": "découverte par", "P112": "fondé par", "P184": "maître de thèse", "P1066": "élève de", "P802": "élèves", "P737": "influencé par", "P22": "père", "P25": "mère", "P26": "conjoint", "P40": "enfant", "P3373": "frère ou sœur", "P451": "compagnon", "P69": "études", "P108": "employeur", "P102": "parti", "P463": "membre de", "P166": "prix", "P800": "œuvres majeures", "P276": "lieu", "P195": "collection", "P186": "matière", "P2048": "hauteur", "P2049": "largeur", "P180": "montre", "P921": "sujet", "P138": "nommé d'après", "P361": "fait partie de", "P527": "comprend", "P1344": "a participé à", "P39": "fonction", "P625": "coordonnées", "P18": "image", "P373": "commons", "P1889": "à ne pas confondre avec", "P279": "sorte de"}


def faits():
    P, R = lire_json("pages.json.gz"), {}
    for lot in lots([x["q"] for x in P.values() if x.get("q")], 50):
        E = json.loads(lire("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(lot), "props": "claims|descriptions", "languages": f"{LG}|en"})))["entities"]; time.sleep(.5)
        for q, e in E.items():
            f = {}
            for p in CLES:
                for s in e.get("claims", {}).get(p, []):
                    v = s.get("mainsnak", {}).get("datavalue", {}).get("value")
                    if s.get("rank") == "deprecated" or v is None:
                        continue
                    v = v if isinstance(v, str) else v.get("id") or v.get("time") and [v["time"], v["precision"]] or ([round(v["latitude"], 4), round(v["longitude"], 4)] if "latitude" in v else v.get("amount"))
                    f.setdefault(p, []).append(v)
            ds = e.get("descriptions", {}); R[q] = {"d": (ds.get(LG) or ds.get("en") or {}).get("value", ""), "f": {p: l[:12] for p, l in f.items()}}
    dits = {v for x in R.values() for l in x["f"].values() for v in l if isinstance(v, str) and re.fullmatch(r"Q\d+", v)}; N = {}
    for lot in lots(sorted(dits), 50):
        for q, e in json.loads(lire("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(lot), "props": "labels", "languages": f"{LG}|en|mul"})))["entities"].items():
            l = e.get("labels", {}); N[q] = (l.get(LG) or l.get("mul") or l.get("en") or {}).get("value", "")
        time.sleep(.4)
    ecrire("faits.json.gz", {"faits": R, "noms": N, "cles": CLES}); print(len(R), "sujets,", len(N), "noms")


propre = lambda t: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", t or ""))).strip()


def fiches_images(noms, large=1100):
    R = {}
    for lot in lots(list(dict.fromkeys(noms)), 40):
        for p in api("commons", titles="|".join("File:" + n for n in lot), prop="imageinfo", iiprop="url|extmetadata|mime|size", iiurlwidth=large, iiextmetadatalanguage=LG).get("pages", {}).values():
            if p.get("imageinfo"):
                i = p["imageinfo"][0]; m = i.get("extmetadata") or {}; v = lambda c: propre(str((m.get(c) or {}).get("value", "")))
                R[p["title"].split(":", 1)[1]] = {"u": i.get("thumburl") or i["url"], "a": v("Artist")[:90] or "auteur inconnu", "l": v("LicenseShortName"), "p": i.get("descriptionurl"), "w": i.get("width", 0), "h": i.get("height", 0), "dit": v("ImageDescription")[:220]}
    return R


def telecharger(u, f, cote):
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = 300_000_000; im = Image.open(io.BytesIO(lire(u))).convert("RGB"); im.thumbnail((cote, cote)); im.save(f, quality=78, method=5); time.sleep(1.2); return im.size


def vivante_ou_photo(f):
    """Une personne connue que l'on ne peut montrer que par une photo : on laisse son portrait à l'étape « portraits », lancée par la personne qui fait le site."""
    if "Q5" not in f.get("P31", []):
        return False
    m = f.get("P570", [[None]])[0][0]; return not m or int(m[0] + m[1:].split("-")[0]) > 1850


def images(portraits=False):
    """Une image libre par page ; pour les pages de départ, jusqu'à huit de plus, prises dans leur catégorie de Commons."""
    P, X = lire_json("pages.json.gz"), lire_json("faits.json.gz")["faits"]; I = lire_json("images.json.gz"); veut, attente = {}, []
    for lot in lots(list(P), 50):
        for t, p in api(LG, titles="|".join(lot), prop="pageimages", piprop="name", pilicense="free", pilimit=50).get("pages", {}).items():
            if p.get("pageimage"):
                veut[t] = p["pageimage"].replace("_", " ")
    for t, x in P.items():
        f = X.get(x.get("q"), {}).get("f", {})
        if t not in veut and f.get("P18"):
            veut[t] = f["P18"][0].replace("_", " ")
        if vivante_ou_photo(f) != portraits:
            if t in veut and not portraits:
                attente.append(t)
            veut.pop(t, None)
    plus = {}
    if not portraits:
        ecrire("portraits-a-lancer.json.gz", attente)
        for t, x in P.items():
            c = X.get(x.get("q"), {}).get("f", {}).get("P373")
            if x.get("graine") and c and not vivante_ou_photo(X[x["q"]]["f"]) and "Q5" not in X[x["q"]]["f"].get("P31", []):
                l = [y["title"].split(":", 1)[1] for y in api("commons", list="categorymembers", cmtitle="Category:" + c[0], cmtype="file", cmlimit=60).get("categorymembers", {}).values()]; plus[t] = [n for n in l if not PAS_UNE_IMAGE.search(n) and n != veut.get(t)][:14]
    FI = fiches_images([n for n in [*veut.values(), *(m for l in plus.values() for m in l)] if not PAS_UNE_IMAGE.search(n)])
    ok = lambda n: n in FI and LIBRE.search(FI[n]["l"]) and not PAS_LIBRE.search(FI[n]["l"]) and min(FI[n]["w"], FI[n]["h"]) > 280
    liste = [(t, [n for n in [veut.get(t)] if n and ok(n)] + [n for n in plus.get(t, []) if ok(n)][:8]) for t in P]; k = 0
    for t, l in liste:
        for n in l:
            if any(y["n"] == n for y in I.get(t, [])):
                continue
            num = sum(len(v) for v in I.values()) + 1; f = f"{num:05d}.webp"
            while (IM / f).exists():
                num += 1; f = f"{num:05d}.webp"
            try:
                w, h = telecharger(FI[n]["u"], IM / f, 1000 if P[t].get("graine") else 640)
            except Exception as e:
                print("  ", n, repr(e)[:80]); continue
            I.setdefault(t, []).append({"f": f, "n": n, "a": FI[n]["a"], "l": FI[n]["l"], "p": FI[n]["p"], "w": w, "h": h, "dit": FI[n]["dit"], **({"portrait": 1} if portraits else {})}); k += 1
            if k % 40 == 0:
                ecrire("images.json.gz", I); print("  ", k, "images", flush=True)
    ecrire("images.json.gz", I); print(sum(map(len, I.values())), "images pour", len(I), "pages ;", len(attente), "portraits à lancer à part")


def oeuvres():
    """Pour l'art : les œuvres libres de droits (CC0) de trois musées, cherchées par nom d'artiste."""
    noms = F.get("artistes") or []; R = lire_json("oeuvres.json.gz", []); vus = {x["id"] for x in R}
    def garder(i, titre, qui, quand, quoi, ou, lien, u):
        if i in vus or not u:
            return False
        f = f"o_{i}.webp"
        try:
            w, h = telecharger(u, IM / f, 1100)
        except Exception as e:
            print("  ", i, repr(e)[:70]); return False
        vus.add(i); R.append({"id": i, "f": f, "titre": titre, "qui": qui, "quand": quand, "quoi": quoi, "ou": ou, "p": lien, "l": "CC0", "w": w, "h": h}); return True
    for a in noms:
        q, n, dernier = urllib.parse.quote(a), 0, a.split()[-1].lower()
        try:
            for x in json.loads(lire(f"https://api.artic.edu/api/v1/artworks/search?q={q}&query[term][is_public_domain]=true&limit=12&fields=id,title,artist_title,date_display,medium_display,image_id"))["data"]:
                if x.get("image_id") and dernier in (x.get("artist_title") or "").lower() and n < 5:
                    n += garder(f"aic{x['id']}", x["title"], x["artist_title"], x["date_display"], x["medium_display"], "Art Institute of Chicago", f"https://www.artic.edu/artworks/{x['id']}", f"https://www.artic.edu/iiif/2/{x['image_id']}/full/843,/0/default.jpg")
            for x in json.loads(lire(f"https://openaccess-api.clevelandart.org/api/artworks/?artists={q}&cc0=1&has_image=1&limit=8"))["data"]:
                if n < 8:
                    n += garder(f"cma{x['id']}", x["title"], a, x.get("creation_date"), x.get("technique"), "Cleveland Museum of Art", x["url"], (x.get("images", {}).get("web") or {}).get("url"))
            for i in (json.loads(lire(f"https://collectionapi.metmuseum.org/public/collection/v1/search?artistOrCulture=true&hasImages=true&q={q}")).get("objectIDs") or [])[:14]:
                x = json.loads(lire(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{i}")); time.sleep(.3)
                if x.get("isPublicDomain") and dernier in (x.get("artistDisplayName") or "").lower() and n < 12:
                    n += garder(f"met{i}", x["title"], x["artistDisplayName"], x["objectDate"], x["medium"], "Metropolitan Museum of Art", x["objectURL"], x.get("primaryImageSmall"))
        except Exception as e:
            print("  ", a, repr(e)[:90])
        print("  ", a, n, flush=True); ecrire("oeuvres.json.gz", R)
    print(len(R), "œuvres")


def sources():
    """Les pages web citées par les articles de départ, les plus citées d'abord. On garde le titre, la présentation, la date et le lien, jamais le texte entier. Le fichier robots.txt de chaque site est respecté."""
    n, T = F.get("pages_web", 150), lire_json("textes.json.gz"); C, R = collections.Counter(), []; robots = {}
    NON = re.compile(r"wikipedia|wikimedia|issn\.org|bnf\.fr/(ark|cb)|id\.loc\.gov|getty\.edu/(page|vow)|musicbrainz|imdb|discogs|britannica\.com/(topic|biography)$|wikidata|archive\.(org|is|ph|today)|google\.|worldcat|viaf\.org|d-nb\.info|isni|idref|facebook|twitter|instagram|youtube|amazon|doi\.org|jstor|geonames|toollabs|toolforge|\.(pdf|jpg|png|zip)$", re.I)
    for x in T.values():
        for u in {re.sub(r"#.*", "", l if l.startswith("http") else "https:" + l) for l in x.get("liens", []) if l}:
            if not NON.search(u) and len(urllib.parse.urlparse(u).path) > 3:
                C[u] += 1
    par = collections.Counter(); ordre = []
    for u, k in C.most_common():
        h = urllib.parse.urlparse(u).netloc.removeprefix("www.")
        if par[h] < 6:
            par[h] += 1; ordre.append((u, h, k))
    f = D / "liens.txt"; ordre = [(u.strip(), urllib.parse.urlparse(u.strip()).netloc.removeprefix("www."), 9) for u in (f.read_text(encoding="utf8").split("\n") if f.exists() else []) if u.strip().startswith("http")] + ordre
    for u, h, k in ordre[:n * 3]:
        if len(R) >= n:
            break
        try:
            if h not in robots:
                rp = urllib.robotparser.RobotFileParser(); rp.parse(lire(f"https://{urllib.parse.urlparse(u).netloc}/robots.txt", 1, 12).decode("utf8", "ignore").splitlines()); robots[h] = rp
        except urllib.error.HTTPError:
            robots[h] = None
        except Exception:
            robots[h] = False
        if robots[h] is False or robots[h] and not robots[h].can_fetch(AGENT["User-Agent"], u):
            continue
        try:
            t = lire(u, 1, 20, 1_500_000).decode("utf8", "ignore")
        except Exception:
            continue
        m = lambda *c: next((propre(z[1] or z[2]) for k in c for z in [re.search(rf"<meta[^>]+(?:name|property)=[\"']{k}[\"'][^>]+content=(?:\"([^\"]*)\"|'([^']*)')", t, re.I) or re.search(rf"<meta[^>]+content=(?:\"([^\"]*)\"|'([^']*)')[^>]+(?:name|property)=[\"']{k}[\"']", t, re.I)] if z), "")
        titre = m("og:title", "citation_title") or propre((re.search(r"<title[^>]*>(.*?)</title>", t, re.I | re.S) or ["", ""])[1])
        if titre and not re.search(r"404|not found|introuvable|just a moment|access denied|attention required|client challenge|error|erreur|captcha|are you (a )?(human|robot)|forbidden|page unavailable|^(home|accueil|index|login|connexion)$", titre, re.I):
            R.append({"u": u, "s": m("og:site_name") or h, "t": titre[:160], "d": m("og:description", "description")[:260], "q": m("author", "citation_author")[:80], "le": m("article:published_time", "citation_publication_date", "date")[:10], "n": k})
        time.sleep(.4)
    ecrire("sources.json.gz", R); print(len(R), "pages web retenues sur", len(ordre), "citées")


def prendre(x, chemin):
    """« a.b.0.c » ou « auteurs.*.nom » dans une réponse JSON."""
    for i, k in enumerate(chemin.split(".")):
        if k == "*":
            reste = ".".join(chemin.split(".")[i + 1:]); return ", ".join(str(y) for y in (prendre(z, reste) for z in (x or [])[:3]) if y)
        x = x[int(k)] if isinstance(x, list) and k.isdigit() and len(x) > int(k) else x.get(k) if isinstance(x, dict) else None
        if x is None:
            return None
    return ", ".join(map(str, x[:3])) if isinstance(x, list) else x


def bases():
    """Toutes les sources de bases/bases.json : une ligne par source, la requête est déjà écrite."""
    f = next(f for f in (ICI.parent / "bases" / "bases.json", ICI / "bases.json") if f.exists()); R, bilan = {}, {}; sujet = " ".join([F["sujet"], *F.get("recherches", [])]).lower()
    for s in json.load(open(f, encoding="utf8")):
        if s.get("dans") or s["pour"] != "*" and F["mode"] not in s["pour"] or s.get("si") and not re.search(s["si"], sujet):
            continue
        n = 0
        for q in (F.get("recherches") or [F["sujet"]])[:3]:
            try:
                l = prendre2(json.loads(lire(s["url"].replace("{q}", urllib.parse.quote(q)).replace("{lg}", LG), 2, 40)), s["liste"])
            except Exception as e:
                bilan[s["nom"]] = repr(e)[:70]; continue
            for x in l or []:
                y = {k: re.sub(r"\{([^}]+)\}", lambda m: LG if m[1] == "lg" else urllib.parse.quote(str(prendre(x, m[1]) or "")), c[1:]) if c[0] == "=" else prendre(x, c) for k, c in s["champs"].items()}
                if y.get("t") and str(y.get("u", "")).startswith("http"):
                    y["t"] = propre(str(y["t"]))[:170]; y["s"] = s["nom"]; R.setdefault(s["genre"], {}).setdefault(nu(y["t"]), y); n += 1
            time.sleep(1.2)
        bilan[s["nom"]] = n or bilan.get(s["nom"], 0); print("  ", s["nom"], bilan[s["nom"]], flush=True)
    ecrire("bases.json.gz", {g: list(l.values())[:60] for g, l in R.items()}); print({g: len(l) for g, l in R.items()})


def prendre2(x, chemin):
    for k in filter(None, chemin.split(".")):
        x = x[k]
    return x


SERIES = {"SP.POP.TOTL": ["Habitants", ""], "SP.DYN.LE00.IN": ["Durée de vie", "ans"], "SH.DYN.MORT": ["Enfants morts avant 5 ans", "sur 1 000"], "SP.DYN.TFRT.IN": ["Enfants par femme", ""], "SP.POP.0014.TO.ZS": ["Moins de 15 ans", "%"], "SP.POP.65UP.TO.ZS": ["Plus de 65 ans", "%"], "SP.URB.TOTL.IN.ZS": ["Vivent en ville", "%"], "SE.SEC.ENRR": ["Au collège ou au lycée", "%"], "SE.TER.ENRR": ["Dans le supérieur", "%"], "EG.ELC.ACCS.ZS": ["Ont l'électricité", "%"], "IT.NET.USER.ZS": ["Utilisent internet", "%"], "NY.GDP.PCAP.KD": ["Richesse par habitant", "dollars de 2015"], "SL.UEM.TOTL.ZS": ["Au chômage", "%"], "SI.POV.GINI": ["Inégalités (Gini)", "sur 100"], "SG.GEN.PARL.ZS": ["Femmes au Parlement", "%"], "MS.MIL.XPND.GD.ZS": ["Dépenses d'armée", "% de la richesse"], "AG.LND.FRST.ZS": ["Forêts", "% du territoire"], "EN.GHG.CO2.PC.CE.AR5": ["CO2 par habitant", "tonnes"]}


def chiffres():
    """Pour un pays : la Banque mondiale, année par année."""
    R = []
    for k, (n, u) in SERIES.items() if F.get("code") else []:
        try:
            l = sorted([int(x["date"]), x["value"]] for x in (json.loads(lire(f"https://api.worldbank.org/v2/country/{F['code']}/indicator/{k}?format=json&per_page=100", 3)) + [[]])[1] or [] if x["value"] is not None)
        except Exception as e:
            print("  ", k, repr(e)[:70]); continue
        if len(l) > 4:
            R.append([n, u, l])
        time.sleep(.6)
    ecrire("chiffres.json.gz", R); print(len(R), "courbes")


def lieux():
    """Où ça s'est passé : les coordonnées des villes de naissance, des musées, des lieux cités."""
    X = lire_json("faits.json.gz")["faits"]; Q = sorted({v for x in X.values() for p in ("P19", "P20", "P276", "P195") for v in x["f"].get(p, []) if isinstance(v, str) and v[0] == "Q"}); R = {}
    for lot in lots(Q, 180):
        for x in sparql("SELECT ?v (SAMPLE(?o) AS ?ou) WHERE { VALUES ?v { " + " ".join("wd:" + q for q in lot) + " } ?v wdt:P625 ?o } GROUP BY ?v"):
            m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", x.get("ou", ""))
            if m:
                R[x["v"]] = [round(float(m[2]), 3), round(float(m[1]), 3)]
        time.sleep(1.5)
    ecrire("lieux.json.gz", R); print(len(R), "lieux")


ETAPES = {"graines": graines, "voisins": voisins, "textes": textes, "faits": faits, "lieux": lieux, "images": images, "oeuvres": oeuvres, "sources": sources, "bases": bases, "chiffres": chiffres, "portraits": lambda: images(True)}
if __name__ == "__main__":
    for e in sys.argv[2:] or [k for k in ETAPES if k != "portraits"]:
        t = time.time(); print("==", e, flush=True)
        try:
            ETAPES[e]()
        except Exception as x:  # une étape ratée n'arrête pas les autres : on la relance seule
            import traceback; traceback.print_exc()
        print("   ", round(time.time() - t), "s", flush=True)

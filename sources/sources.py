"""D'autres sources libres que Wikipédia. python sources/sources.py <nom> <sortie> : contes, chiffres, musees, unesco, conflits, presse, vikidia, citations"""
import collections, csv, gzip, html, io, json, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET, zipfile
from pathlib import Path

ICI = Path(__file__).resolve().parent; PAYS = json.load(open(ICI / "pays.json", encoding="utf8")); sys.path[:0] = [str(ICI.parent / d) for d in ("banque", "savoir", "theme")]
from banque import EN, FR, mots  # noqa: E402
AGENT = {"User-Agent": "ProjetEtudiantAfrique/1.0 (https://github.com/KrisLKN)"}


def lire(u, essais=5):
    for k in range(essais):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or k == essais - 1:
                raise
            time.sleep(min(90, int(e.headers.get("Retry-After") or 0) or 8 * 2 ** k))
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if k == essais - 1:
                raise
            time.sleep(6 * 2 ** k)


J = lambda u: json.loads(lire(u))
nu = lambda t: re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(script|style|figure|table).*?</\1>", " ", re.sub(r"(?i)</(p|h\d|li)>|<br ?/?>", "\n", t or ""))))).strip()


def ecrire(S, nom, x):
    with gzip.open(S / f"{nom}.json.gz", "wt", encoding="utf8") as f:
        json.dump(x, f, ensure_ascii=False, separators=(",", ":"))
    print(nom, len(x), flush=True)


def depot(adresse):
    d = tempfile.mkdtemp(); subprocess.run(["git", "clone", "-q", "--depth", "1", adresse, d], check=True); return Path(d)


def photo(u, f):
    from PIL import Image
    try:
        im = Image.open(io.BytesIO(lire(u, 3))).convert("RGB"); im.thumbnail((640, 640)); im.save(f, quality=76, method=6); return True
    except Exception:
        return False


def contes(S):
    """African Storybook (CC BY ou CC BY-NC selon le conte : la licence est gardée)."""
    d = depot("https://github.com/global-asp/asp-source"); R = {}
    for f in sorted(d.rglob("*.md")):
        if f.name.lower().startswith("readme") or f.parent == d:
            continue
        t = f.read_text(encoding="utf8", errors="replace"); titre = re.search(r"(?m)^#\s+(.+)", t); inf = dict(re.findall(r"(?m)^\*\s*(License|Text|Illustration|Translation|Language):\s*(.+?)\s*$", t))
        R[str(f.relative_to(d))] = {"titre": titre[1] if titre else f.stem, **inf, "texte": re.sub(r"(?m)^\*\s*(License|Text|Illustration|Translation|Language):.*$|^#\s+.*$|^##\s*$", "", t).strip()}
    ecrire(S, "contes", R)


def chiffres(S):
    """World Factbook (domaine public), copie de factbook.json."""
    d = depot("https://github.com/factbook/factbook.json"); R = {}
    for f in (d / "africa").glob("*.json"):
        x = json.load(open(f, encoding="utf8")); n = x.get("Government", {}).get("Country name", {}).get("conventional short form", {}).get("text", f.stem); R[n] = json.loads(re.sub(r"<[^>]+>", " ", json.dumps(x, ensure_ascii=False)))
    ecrire(S, "factbook", R)


def musees(S):
    """Objets d'art : Met Museum, Cleveland, Chicago (CC0)."""
    (S / "photos").mkdir(exist_ok=True); R = []; M = mots(EN, False)
    try:
        for x in J("https://openaccess-api.clevelandart.org/api/artworks/?department=African%20Art&cc0=1&has_image=1&limit=1000")["data"]:
            t = " ".join([*(x.get("culture") or []), x.get("title") or "", x.get("description") or ""]); R.append({"musee": "Cleveland Museum of Art", "id": f"cma{x['id']}", "titre": x["title"], "culture": x.get("culture"), "date": x.get("creation_date"), "matiere": x.get("technique"), "texte": x.get("description"), "plus": x.get("did_you_know"), "page": x.get("url"), "img": (x.get("images") or {}).get("web", {}).get("url"), "pays": [c for c, m in M.items() if m.search(t)]})
    except Exception as e:
        print("cleveland", e)
    try:
        for p in range(1, 11):
            for x in J(f"https://api.artic.edu/api/v1/artworks/search?q=Africa&query[term][is_public_domain]=true&limit=100&page={p}&fields=id,title,date_display,place_of_origin,medium_display,description,department_title,image_id,style_title")["data"]:
                if "Africa" in (x.get("department_title") or ""):
                    t = f"{x.get('place_of_origin')} {x['title']} {x.get('style_title')}"; R.append({"musee": "Art Institute of Chicago", "id": f"aic{x['id']}", "titre": x["title"], "culture": x.get("style_title"), "date": x.get("date_display"), "matiere": x.get("medium_display"), "texte": nu(x.get("description")), "page": f"https://www.artic.edu/artworks/{x['id']}", "img": f"https://www.artic.edu/iiif/2/{x['image_id']}/full/843,/0/default.jpg" if x.get("image_id") else None, "pays": [c for c, m in M.items() if m.search(t)]})
            time.sleep(1)
    except Exception as e:
        print("chicago", e)
    vus = set()
    for c, (_, en) in PAYS.items():
        try:
            for i in (J("https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&departmentId=5&q=" + urllib.parse.quote(en)).get("objectIDs") or [])[:70]:
                if i in vus:
                    continue
                vus.add(i); x = J(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{i}"); time.sleep(.15); t = " ".join(str(x.get(k) or "") for k in ("country", "region", "culture", "title"))
                if x.get("isPublicDomain") and x.get("primaryImageSmall") and M[c].search(t):
                    R.append({"musee": "The Metropolitan Museum of Art", "id": f"met{i}", "titre": x["title"], "culture": x.get("culture"), "date": x.get("objectDate"), "matiere": x.get("medium"), "page": x.get("objectURL"), "img": x["primaryImageSmall"], "pays": [k for k, m in M.items() if m.search(t)]})
        except Exception as e:
            print("met", c, type(e).__name__)
    n = collections.Counter()
    for x in R:
        for c in x["pays"][:1]:
            if x["img"] and n[c] < 14 and photo(x["img"], S / "photos" / f"{x['id']}.webp"):
                n[c] += 1; x["photo"] = 1
    ecrire(S, "objets", R); print(n)


def unesco(S):
    """data.unesco.org : le catalogue, puis le patrimoine mondial et le patrimoine vivant."""
    B = "https://data.unesco.org/api/explore/v2.1/catalog"; C = []
    for o in range(0, 1000, 100):
        l = J(f"{B}/datasets?limit=100&offset={o}")["results"]; C += [[x["dataset_id"], x["metas"]["default"].get("title"), x["metas"]["default"].get("license")] for x in l]
        if len(l) < 100:
            break
    ecrire(S, "catalogue", C)
    for i, t, _ in C:
        if re.search(r"heritage|creative cities|memory of the world|biosphere|geopark|cultural|journalist|languages", t or "", re.I):
            try:
                ecrire(S, re.sub(r"\W+", "-", i), J(f"{B}/datasets/{i}/exports/json"))
            except Exception as e:
                print(i, type(e).__name__)


def conflits(S):
    """Uppsala Conflict Data Program (CC BY 4.0) : morts par pays, année et camps."""
    for v in ("261", "251", "241"):
        try:
            z = zipfile.ZipFile(io.BytesIO(lire(f"https://ucdp.uu.se/downloads/ged/ged{v}-csv.zip"))); break
        except Exception as e:
            print(v, type(e).__name__)
    csv.field_size_limit(10 ** 8); R = {}
    for x in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), encoding="utf8", errors="replace")):
        if x["region"] == "Africa":
            k = f"{x['country']}|{x['year']}|{x['side_a']}|{x['side_b']}"; r = R.setdefault(k, {"faits": 0, "morts": 0, "civils": 0, "lieux": collections.Counter()}); r["faits"] += 1; r["morts"] += int(x["best"]); r["civils"] += int(x["deaths_civilians"]); r["lieux"][f"{x['adm_1']} {float(x['latitude']):.2f} {float(x['longitude']):.2f}"] += int(x["best"])
    for r in R.values():
        r["lieux"] = r["lieux"].most_common(5)
    ecrire(S, f"ucdp{v}", R)


def presse(S):
    """Global Voices (CC BY 3.0) : articles entiers, en français et en anglais."""
    for lg in ("fr", "en"):
        R, M = {}, mots(FR if lg == "fr" else EN, lg == "fr")
        for reg in ("sub-saharan-africa", "middle-east-north-africa"):
            for p in range(1, 400):
                try:
                    X = ET.fromstring(lire(f"https://{'fr.' if lg == 'fr' else ''}globalvoices.org/-/world/{reg}/feed/?paged={p}", 3))
                except Exception as e:
                    print(lg, reg, "fini page", p, type(e).__name__); break
                l = X.findall(".//item"); time.sleep(1.5)
                if not l:
                    break
                for i in l:
                    t = nu(i.findtext("{http://purl.org/rss/1.0/modules/content/}encoded")); ti = i.findtext("title"); q = [c for c, m in M.items() if m.search(ti + " " + t[:500])]
                    if q:
                        R[i.findtext("link")] = {"titre": ti, "date": i.findtext("pubDate"), "auteur": i.findtext("{http://purl.org/dc/elements/1.1/}creator"), "mots": [k.text for k in i.findall("category")], "pays": q, "texte": t}
        ecrire(S, f"globalvoices-{lg}", R)


def wiki(u, **q):
    return J(u + "?" + urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, **q}))


def vikidia(S):
    """Vikidia, l'encyclopédie des 8-13 ans (CC BY-SA) : des phrases simples."""
    A, R = "https://fr.vikidia.org/w/api.php", {}
    for c, (fr, _) in PAYS.items():
        file, vues = [(fr, 3)], set()
        while file and len(vues) < 60:
            n, k = file.pop(0)
            if n in vues:
                continue
            vues.add(n)
            try:
                l = wiki(A, list="categorymembers", cmtitle="Catégorie:" + n, cmlimit=200, cmnamespace="0|14").get("query", {}).get("categorymembers", [])
            except Exception:
                continue
            time.sleep(1); file += [(x["title"].split(":", 1)[1], k - 1) for x in l if x["ns"] == 14 and k]
            for x in l:
                if x["ns"] == 0:
                    R.setdefault(x["title"], {"pays": []})["pays"].append(c) if c not in R.get(x["title"], {}).get("pays", []) else None
    for t, o in R.items():
        try:
            o["texte"] = nu(J(A + "?" + urllib.parse.urlencode({"action": "parse", "format": "json", "formatversion": 2, "page": t, "prop": "text", "disabletoc": 1}))["parse"]["text"]); time.sleep(1)
        except Exception as e:
            print(t, type(e).__name__)
    ecrire(S, "vikidia", R)


def citations(S):
    """Wikiquote (CC BY-SA) : proverbes et paroles des dirigeants."""
    G = json.load(open(ICI.parent / "dossiers" / "gens.json", encoding="utf8")); R = {}
    for lg, col, plus in (("fr", 1, ["Afrique", "Colonialisme", "Esclavage", "Proverbes africains"] + [f"Proverbes {a}" for a in ("algériens", "béninois", "camerounais", "congolais", "égyptiens", "éthiopiens", "ivoiriens", "malgaches", "maliens", "marocains", "sénégalais", "togolais", "tunisiens", "burkinabés", "burundais", "guinéens", "rwandais", "kabyles", "bambaras", "peuls", "haoussas")]), ("en", 2, ["Africa", "African proverbs", "Colonialism in Africa"] + [f"{a} proverbs" for a in ("Akan", "Amharic", "Egyptian", "Ethiopian", "Hausa", "Igbo", "Kikuyu", "Malagasy", "Moroccan", "Nigerian", "Oromo", "Somali", "Swahili", "Yoruba", "Zulu", "Arabic")])):
        noms = plus + [g[col] for l in G.values() for g in l if g[col]] + [n[lg == "en"] for n in PAYS.values()]
        for i in range(0, len(noms)):
            try:
                p = wiki(f"https://{lg}.wikiquote.org/w/api.php", titles=noms[i], redirects=1, prop="extracts", explaintext=1)["query"]["pages"][0]; time.sleep(1)
                if p.get("extract"):
                    R[f"{lg}:{p['title']}"] = p["extract"]
            except Exception as e:
                print(noms[i], type(e).__name__)
    ecrire(S, "wikiquote", R)


if __name__ == "__main__":
    S = Path(sys.argv[2]) / sys.argv[1]; S.mkdir(parents=True, exist_ok=True); globals()[sys.argv[1]](S)

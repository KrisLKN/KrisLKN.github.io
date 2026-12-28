"""Encore des sources libres. python encore/encore.py <nom> <sortie> : compter, societes, smithsonian, recettes, actualites, refugies, vieux-livres, monde1..monde4"""
import collections, csv, gzip, json, re, sys, time, urllib.parse
from pathlib import Path

ICI = Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / d) for d in ("sources", "dossiers")]
import sources as Z  # noqa: E402

J, PAYS, ecrire, depot, lire = Z.J, Z.PAYS, Z.ecrire, Z.depot, Z.lire
csv.field_size_limit(10 ** 8); T = lambda f: list(csv.DictReader(open(f, encoding="utf8")))
afrique = lambda la, lo: -36 < la < 38 and -26 < lo < 60 and not (la > 12 and lo > 43.5) and not (la > 31.5 and lo > 12)


def compter(S):
    """Compter de 1 à 10, 20, 100 dans les langues d'Afrique (Numerals of the World, CC BY 4.0)."""
    d = depot("https://github.com/numeralbank/channumerals") / "cldf"; L = {l["ID"]: l for l in T(d / "languages.csv") if l.get("Latitude") and afrique(float(l["Latitude"]), float(l["Longitude"]))}; R = {}
    for f in T(d / "forms.csv"):
        l = L.get(f["Language_ID"]); n = re.match(r"\d+", f["Parameter_ID"])
        if l and n and int(n[0]) in (*range(1, 13), 20, 30, 50, 100, 1000):
            R.setdefault(l["ID"], {"nom": l["Name"], "glottolog": l.get("Glottocode"), "ou": [float(l["Latitude"]), float(l["Longitude"])], "nombres": {}})["nombres"].setdefault(n[0], f["Form"])
    ecrire(S, "compter", R)


def societes(S):
    """D-PLACE, l'échantillon SCCS : très détaillé (CC BY 4.0)."""
    B = depot("https://github.com/D-PLACE/dplace-data") / "datasets" / "SCCS"; V = {v["id"]: [v["title"], v["category"], v["definition"][:300]] for v in T(B / "variables.csv")}; C = {(c["var_id"], c["code"]): c["name"] or c["description"] for c in T(B / "codes.csv")}
    R = {s["id"]: {"nom": s["pref_name_for_society"], "langue": s["glottocode"], "annee": s["main_focal_year"], "ou": [float(s["Lat"]), float(s["Long"])], "faits": {}} for s in T(B / "societies.csv") if s["Lat"] and afrique(float(s["Lat"]), float(s["Long"]))}
    for x in T(B / "data.csv"):
        if x["soc_id"] in R and x["code"] not in ("NA", ""):
            R[x["soc_id"]]["faits"][x["var_id"]] = C.get((x["var_id"], x["code"]), x["code"])
    ecrire(S, "sccs", {"questions": V, "societes": R}); print(len(R), "sociétés", len(V), "questions")


def smithsonian(S):
    """National Museum of African Art, Smithsonian Open Access : seulement ce qui est en CC0."""
    B, R = "https://smithsonian-open-access.s3-us-west-2.amazonaws.com/metadata/edan/nmafa/", []; M = Z.mots(Z.EN, False); (S / "photos").mkdir(exist_ok=True)
    for u in lire(B + "index.txt").decode().split():
        for l in lire(u).decode("utf8").splitlines():
            x = json.loads(l); c = x.get("content", {}); n = c.get("descriptiveNonRepeating", {}); f = c.get("freetext", {}); m = [i for i in n.get("online_media", {}).get("media", []) if i.get("usage", {}).get("access") == "CC0"]
            if n.get("metadata_usage", {}).get("access") == "CC0":
                t = " ".join(v["content"] for k in ("place", "culture") for v in f.get(k, []) if v.get("content")) + " " + x.get("title", ""); R.append({"id": x["id"], "titre": x.get("title"), "faits": {k: [f"{v.get('label')} : {v.get('content')}" for v in l2] for k, l2 in f.items()}, "page": n.get("record_link"), "img": m[0]["content"] if m else None, "pays": [k for k, r in M.items() if r.search(t)]})
    n = collections.Counter()
    for x in R:
        for c in x["pays"][:1]:
            if x["img"] and n[c] < 14 and Z.photo(x["img"] + ("&" if "?" in x["img"] else "?") + "max=800", S / "photos" / f"{x['id']}.webp"):
                n[c] += 1; x["photo"] = 1
    ecrire(S, "nmafa", R); print(n)


def pages(A, titres):
    R = {}
    for t in titres:
        try:
            R[t] = Z.nu(J(A + "?" + urllib.parse.urlencode({"action": "parse", "format": "json", "formatversion": 2, "page": t, "prop": "text", "disabletoc": 1, "disableeditsection": 1}))["parse"]["text"])
        except Exception as e:
            print(t, type(e).__name__)
        time.sleep(1)
    return R


def membres(A, c, n=500):
    return [x["title"] for x in Z.wiki(A, list="categorymembers", cmtitle=c, cmlimit=n, cmtype="page").get("query", {}).get("categorymembers", [])]


def recettes(S):
    """Le livre de cuisine de Wikibooks (CC BY-SA) : les recettes des pays d'Afrique."""
    A = "https://en.wikibooks.org/w/api.php"; M, C, suite = Z.mots(Z.EN, False), [], {}
    while True:
        r = Z.wiki(A, list="allcategories", aclimit=500, **suite); C += [x["category"] for x in r["query"]["allcategories"]]
        if "continue" not in r:
            break
        suite = r["continue"]; time.sleep(1)
    R = {}
    for c in C:
        p = [k for k, m in M.items() if m.search(c)] or (["*"] if "African" in c and "recipes" in c else [])
        if p and re.search(r"recipe|cuisine|cookbook", c, re.I):
            for t in membres(A, "Category:" + c):
                R.setdefault(t, set()).update(p)
            time.sleep(1)
    X = pages(A, R); ecrire(S, "recettes", {t: {"pays": sorted(R[t]), "texte": x} for t, x in X.items()})


def actualites(S):
    """Wikinews (CC BY) : les nouvelles du continent."""
    for lg, i in (("fr", 0), ("en", 1)):
        A, R = f"https://{lg}.wikinews.org/w/api.php", {}
        for c, n in PAYS.items():
            try:
                for t in membres(A, ("Catégorie:" if lg == "fr" else "Category:") + n[i].replace("the ", ""), 120):
                    R.setdefault(t, []).append(c)
            except Exception as e:
                print(c, type(e).__name__)
            time.sleep(1)
        X = pages(A, R); ecrire(S, f"wikinews-{lg}", {t: {"pays": R[t], "texte": x} for t, x in X.items()})


def refugies(S):
    """HCR (CC BY 4.0) : qui a fui quel pays, et vers où, depuis 1951."""
    c3 = {x["iso2"]: x["iso"] for x in J("https://api.unhcr.org/population/v1/countries/?limit=400")["items"]}; R = {}
    for c in PAYS:
        for sens in ("coo", "coa"):
            try:
                R[f"{c}-{sens}"] = [[x["year"], x["coo_name"], x["coa_name"], x["refugees"], x["asylum_seekers"], x.get("idps")] for x in J(f"https://api.unhcr.org/population/v1/population/?limit=20000&yearFrom=1951&yearTo=2026&{sens}={c3.get(c, c)}&{'coa' if sens == 'coo' else 'coo'}_all=true")["items"]]
            except Exception as e:
                print(c, type(e).__name__)
            time.sleep(.5)
    ecrire(S, "hcr", R)


def vieux_livres(S):
    """Projet Gutenberg : des livres libres de droits sur l'Afrique. Beaucoup datent de l'époque coloniale : à lire comme des témoignages d'alors."""
    L, u = {}, []
    for q in ("topic=africa&languages=en,fr", "search=africa&languages=en,fr", "topic=egypt&languages=en,fr", "search=afrique&languages=fr", "topic=slave&languages=en,fr", "topic=ethiopia", "topic=madagascar", "topic=boer", "topic=folklore%20africa"):
        x = {"next": "https://gutendex.com/books/?" + q}
        for _ in range(8):
            if not x.get("next"):
                break
            try:
                x = J(x["next"])
            except Exception as e:
                print(q, type(e).__name__); break
            L.update({b["id"]: b for b in x["results"] if b["copyright"] is False}); time.sleep(2)
    R = {}
    for i, b in sorted(L.items(), key=lambda z: -z[1]["download_count"])[:350]:
        a = next((v for k, v in b["formats"].items() if k.startswith("text/plain")), None)
        if a and re.search(r"afric|afriq|egypt|ethiop|abyss|madagas|congo|sudan|soudan|sahara|nigeri|slave|esclav|zulu|boer|niger|guinea|guin[ée]e|morocc|maroc|alg[eé]ri|tunis|senegal|sénégal|dahom", " ".join([b["title"], *b["subjects"]]), re.I):
            try:
                R[i] = {"titre": b["title"], "auteurs": [[x["name"], x["birth_year"], x["death_year"]] for x in b["authors"]], "sujets": b["subjects"], "langue": b["languages"], "texte": lire(a, 3).decode("utf8", "replace")[:900000]}
            except Exception as e:
                print(b["title"][:40], type(e).__name__)
            time.sleep(2)
    n = list(R.items())
    for k in range(0, len(n), 40):
        ecrire(S, f"gutenberg{k // 40}", dict(n[k:k + 40]))


GRANDS = "Scramble for Africa|Berlin Conference|French colonial empire|British Empire|Portuguese Empire|Belgian colonial empire|German colonial empire|Italian Empire|Spanish Empire|Françafrique|CFA franc|Decolonisation of Africa|Pan-Africanism|African Union|Organisation of African Unity|ECOWAS|Alliance of Sahel States|East African Community|Southern African Development Community|Economic Community of Central African States|Arab Maghreb Union|African Continental Free Trade Area|Atlantic slave trade|Trans-Saharan slave trade|Indian Ocean slave trade|Red Sea slave trade|Abolitionism|Reparations for slavery|African diaspora|Afro-Brazilians|Afro-Cubans|African Americans|Afro-Caribbean people|Haiti|Haitian Revolution|Haitian Vodou|Candomblé|Santería|Rastafari|Maroons|Back-to-Africa movement|Siddi|Africa–China relations|Africa–Soviet Union relations|Russia–Africa relations|Africa–United States relations|Africa–India relations|Africa–Turkey relations|Belt and Road Initiative|Wagner Group|Africa Corps (Russia)|Operation Barkhane|Operation Serval|United States Africa Command|Foccart|Jacques Foccart|Bob Denard|Elf Aquitaine|Elf affair|Mercenaries in Africa|Cold War in Africa|Non-Aligned Movement|Bandung Conference|Negritude|Tirailleurs sénégalais|African theatre of World War I|North African campaign|Thiaroye massacre|Berber languages|Bantu expansion|Niger–Congo languages|Afroasiatic languages|Nilo-Saharan languages|Khoisan|Swahili language|Hausa people|Fula people|Tuareg people|Mande peoples|Bantu peoples|Nilotic peoples|Pygmy peoples|San people|Berbers|Swahili people|Akan people|Yoruba people|Ewe people|Kongo people|Traditional African religions|West African Vodun|Yoruba religion|Sufism|Islam in Africa|Christianity in Africa|Griot|African art|African sculpture|Traditional African masks|African philosophy|Ubuntu philosophy|African architecture|African literature|Music of Africa|Cinema of Africa|African cuisine|List of ethnic groups of Africa|Languages of Africa|Writing systems of Africa|History of Africa|Early history of Africa|Recent African origin of modern humans|Economy of Africa|Conflict minerals|Blood diamond|Debt of developing countries|Structural adjustment|Neocolonialism|Resource curse|Land grabbing|Sahel|Sahara|Congo Basin|Great Rift Valley|Nile|Niger River|Lake Chad|Lake Victoria|Great Green Wall (Africa)|Ebola|HIV/AIDS in Africa|Malaria|Brain drain|African immigration to Europe|Boko Haram|Al-Shabaab (militant group)|Al-Qaeda in the Islamic Maghreb|Jama'at Nasr al-Islam wal-Muslimin|Islamic State – West Africa Province|Lord's Resistance Army|March 23 Movement|Western Sahara conflict|Anglophone Crisis|Biafra|Katanga|Apartheid|Mau Mau rebellion|Herero and Nama genocide|Atrocities in the Congo Free State|Rwandan genocide|Africa Cup of Nations|CAF Champions League".split("|")


def monde(S, k):
    """Chaque pays et le reste du monde : relations, diasporas, colonisation, frontières ; et les grands sujets du continent."""
    import dossiers as D
    D.CATEGORIES = {"relations": ["Bilateral relations of X", "Foreign relations of X"], "colonisation": ["Colonial X", "French colonisation in Africa", "Colonialism in X"], "diaspora": ["X diaspora", "People of X descent", "Immigration to X"], "frontieres": ["Borders of X", "International borders of X"], "commerce": ["Foreign trade of X", "Companies of X", "Mining in X", "Energy in X", "Oil fields in X", "Banks of X"]}; D.PAR = {"relations": 60, "diaspora": 15, "frontieres": 12, "commerce": 25}; D.ICI = S; L = list(PAYS)[k::4]
    if k == 0:
        (S / "AFRIQUE").mkdir(exist_ok=True); json.dump({"AFRIQUE": [[t, None, t] for t in GRANDS]}, open(S / "gens.json", "w")); D.S.NOMS["AFRIQUE"] = "Africa"; D.pays("AFRIQUE", S / "AFRIQUE")
    json.dump({c: [] for c in L}, open(S / "gens.json", "w")); fin = time.time() + 5 * 3600
    for c in L:
        if time.time() < fin:
            (S / c).mkdir(exist_ok=True)
            try:
                D.pays(c, S / c)
            except Exception as e:
                print(c, type(e).__name__, e, flush=True)


if __name__ == "__main__":
    n, S = sys.argv[1], Path(sys.argv[2]) / sys.argv[1]; S.mkdir(parents=True, exist_ok=True)
    monde(S, int(n[5:]) - 1) if n.startswith("monde") else globals()[n.replace("-", "_")](S)

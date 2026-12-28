"""Tout savoir sur chaque pays d'Afrique : textes de Wikipédia coupés en points, plats, lieux et fêtes de Wikidata, photos libres réduites.

    python savoir/savoir.py BJ,TG <dossier de sortie>

Pour chaque pays : <PAYS>/savoir.json et des photos .webp de 640 pixels.
"""
import json, re, sys, tempfile, time, urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "theme"))
import telecharger_photos as W  # noqa: E402  les demandes à Wikimedia, avec l'attente qu'il demande

NOMS = dict(x.split("=") for x in """DZ=Algeria|AO=Angola|BJ=Benin|BW=Botswana|BF=Burkina Faso|BI=Burundi|CV=Cape Verde|CM=Cameroon|CF=the Central African Republic|TD=Chad|KM=the Comoros|CG=the Republic of the Congo|CD=the Democratic Republic of the Congo|CI=Ivory Coast|DJ=Djibouti|EG=Egypt|GQ=Equatorial Guinea|ER=Eritrea|SZ=Eswatini|ET=Ethiopia|GA=Gabon|GM=the Gambia|GH=Ghana|GN=Guinea|GW=Guinea-Bissau|KE=Kenya|LS=Lesotho|LR=Liberia|LY=Libya|MG=Madagascar|MW=Malawi|ML=Mali|MR=Mauritania|MU=Mauritius|MA=Morocco|MZ=Mozambique|NA=Namibia|NE=Niger|NG=Nigeria|RW=Rwanda|ST=São Tomé and Príncipe|SN=Senegal|SC=Seychelles|SL=Sierra Leone|SO=Somalia|ZA=South Africa|SS=South Sudan|SD=Sudan|TZ=Tanzania|TG=Togo|TN=Tunisia|UG=Uganda|ZM=Zambia|ZW=Zimbabwe""".split("|"))
# thème : titres anglais possibles ; la page française est trouvée par le lien entre les langues
THEMES = {"cuisine": ["Cuisine of X", "Culture of X#Cuisine"], "culture": ["Culture of X"], "musique": ["Music of X"], "livres": ["Literature of X", "X literature"], "cinema": ["Cinema of X"], "fetes": ["Public holidays in X"], "religion": ["Religion in X"], "ecole": ["Education in X"], "sante": ["Health in X"], "geographie": ["Geography of X"], "climat": ["Climate of X"], "nature": ["Wildlife of X"], "economie": ["Economy of X"], "agriculture": ["Agriculture in X"], "mines": ["Mining in X", "Mining industry of X"], "energie": ["Energy in X"], "transports": ["Transport in X"], "tourisme": ["Tourism in X"], "sport": ["Sport in X", "Sports in X"], "femmes": ["Women in X"], "medias": ["Mass media in X", "Media of X"], "politique": ["Politics of X"], "histoire": ["History of X"], "langues": ["Languages of X"], "population": ["Demographics of X"], "habits": ["X clothing", "Clothing in X"],
          "architecture": ["Architecture of X"], "arts": ["Art of X", "X art"], "theatre": ["Theatre of X", "Theatre in X"], "droits": ["Human rights in X"], "environnement": ["Environmental issues in X", "Environment of X"], "climat-change": ["Climate change in X"], "forets": ["Deforestation in X", "Forestry in X"], "eau": ["Water supply and sanitation in X", "Water supply in X"], "telephone": ["Telecommunications in X", "Internet in X"], "sciences": ["Science and technology in X"], "armee": ["X Armed Forces", "Armed Forces of X", "Military of X"], "monde": ["Foreign relations of X"], "constitution": ["Constitution of X"], "elections": ["Elections in X"], "peuples": ["Ethnic groups in X"], "foot": ["Football in X", "Association football in X"], "peche": ["Fishing in X", "Fishing industry in X"], "trains": ["Rail transport in X"], "pauvrete": ["Poverty in X"], "sida": ["HIV/AIDS in X"], "paludisme": ["Malaria in X"], "drapeau": ["Flag of X"], "blason": ["Coat of arms of X", "Emblem of X"], "islam": ["Islam in X"], "christianisme": ["Christianity in X", "Catholic Church in X"], "corruption": ["Corruption in X"], "crimes": ["Crime in X"], "esclavage": ["Slavery in X"], "travail-enfants": ["Child labour in X"], "renouvelable": ["Renewable energy in X", "Solar power in X"], "geologie": ["Geology of X"], "regions": ["Administrative divisions of X", "Subdivisions of X", "Regions of X", "Provinces of X"], "histoire-eco": ["Economic history of X"], "dates": ["Timeline of X history", "Timeline of X"], "petrole": ["Oil and gas industry in X", "Petroleum industry in X"], "danse": ["Dance in X", "Dances of X"], "coups": ["Coups d'état in X"], "diaspora": ["X diaspora"], "contes": ["Folklore of X", "X mythology"]}
# sujet : lien avec le pays, classes de Wikidata, nombre gardé, nombre de photos
SUJETS = {"plats": ("P495", "Q746549 Q2095 Q40050", 24, 12), "patrimoine": ("P17", "patrimoine", 8, 2), "parcs": ("P17", "Q46169", 5, 1), "montagnes": ("P17", "Q8502", 4, 1), "eaux": ("P17", "Q23397 Q4022 Q34038", 6, 1), "iles": ("P17", "Q23442", 4, 0), "musees": ("P17", "Q33506", 4, 1), "lieux-de-foi": ("P17", "Q32815 Q16970", 4, 1), "stades": ("P17", "Q483110", 2, 0), "universites": ("P17", "Q3918", 3, 0), "fetes": ("P17", "Q132241 Q1445650", 6, 1), "musiques": ("P495", "Q188451 Q34379 Q11639", 6, 1), "films": ("P495", "Q11424", 6, 0), "livres": ("P495", "Q7725634 Q8261", 6, 0),
          "animaux": ("P183", "Q16521", 8, 3), "sites-anciens": ("P17", "Q839954", 6, 2), "palais-forts": ("P17", "Q16560 Q1785071 Q57831", 5, 2), "monuments": ("P17", "Q4989906", 5, 1), "barrages": ("P17", "Q12323", 2, 1), "volcans-deserts": ("P17", "Q8072 Q8514", 3, 1), "forets": ("P17", "Q4421", 2, 1), "plages": ("P17", "Q40080", 2, 1), "marches": ("P17", "Q330284", 3, 1), "ponts": ("P17", "Q12280", 2, 0), "aeroports": ("P17", "Q1248784", 2, 0), "trains": ("P17", "Q728937", 3, 0), "entreprises": ("P17", "Q4830453", 6, 0), "journaux": ("P17", "Q11032 Q1616075 Q14350", 5, 0), "partis": ("P17", "Q7278", 5, 0), "clubs": ("P17", "Q476028", 4, 0), "langues": ("P17", "Q34770", 6, 0), "peuples": ("P17", "Q41710", 6, 0), "royaumes": ("P17", "Q3024240", 6, 1), "vetements": ("P495", "Q11460", 3, 2), "jeux": ("P495", "Q11410", 3, 1), "revoltes": ("P17", "Q273120 Q124734 Q10931", 6, 0), "catastrophes": ("P17", "Q3839081 Q8065", 5, 0), "massacres": ("P17", "Q3199915", 4, 0), "traites": ("P17", "Q131569", 3, 0), "ecoles": ("P17", "Q9842 Q159334", 2, 0), "hopitaux": ("P17", "Q16917", 2, 0), "theatres": ("P17", "Q24354", 2, 0), "arbres-plantes": ("P495", "Q756", 3, 1)}
FIN = re.compile(r"^(références|notes|voir aussi|liens? externes?|bibliographie|annexes?|sources|articles? connexes?|see also|references|external links|further reading|bibliography|notes and references|galerie|gallery|footnotes|citations)\b", re.I)


def points(texte, plus=26):
    """Un article -> [[titre de la partie, [points courts]]], sans notes, sans listes de liens, sans phrases bancales."""
    P, titre, garder = [], "", True
    for bloc in re.split(r"\n+", texte):
        m = re.match(r"^(=+)\s*(.*?)\s*=+$", bloc.strip())
        if m:
            if len(m[1]) == 2 or not garder:
                garder = not FIN.match(m[2]) if len(m[1]) == 2 else garder
            titre = m[2]
            continue
        b = re.sub(r"\s*\((?:[^()]*(?:API|écouter|listen|prononc|pronounced)[^()]*|\s*[;,]?\s*)\)", "", re.sub(r"\[[^\]]{1,20}\]", "", re.sub(r"\s+", " ", bloc))).strip()
        if not garder or len(b) < 50 or b.count("(") != b.count(")"):
            continue
        s, court = re.split(r"(?<=[a-zà-ÿ0-9)»”%][.!?])\s+(?=[A-ZÀ-Ý«“])", b), ""
        for x in s:
            if len(court) + len(x) > 330:
                break
            court += (" " if court else "") + x
        court = court or (s[0] if len(s[0]) < 480 else "")
        if court:
            if not P or P[-1][0] != titre:
                P.append([titre, []])
            if len(P[-1][1]) < 4:
                P[-1][1].append(court)
    n, R = 0, []
    for t, l in P:
        if n < plus:
            R.append([t, l]); n += len(l)
    return R


def entier(langue, titre):
    r = W.demander(langue, {"action": "query", "titles": titre, "redirects": 1, "prop": "extracts|langlinks|pageprops", "explaintext": 1, "lllang": "en" if langue == "fr" else "fr", "ppprop": "disambiguation", "formatversion": 2})
    p = (r.get("query", {}).get("pages") or [{}])[0]; time.sleep(.5)
    vers = (r.get("query", {}).get("redirects") or [{}])[-1].get("tofragment")
    return None if p.get("missing") or "extract" not in p or "disambiguation" in p.get("pageprops", {}) else (p["title"], p["extract"], (p.get("langlinks") or [{}])[0].get("title"), vers)


def textes(c):
    T, x, vues = {}, NOMS[c], set()
    for th, titres in THEMES.items():
        for t in titres:
            e = entier("en", t.replace("X", x).split("#")[0])
            if not e or e[0] in vues or "#" in t or e[3]:  # rien, déjà pris, ou simple renvoi vers une partie d'un autre article
                continue
            vues.add(e[0]); T[th] = {"en": [e[0], points(e[1])]}
            f = entier("fr", e[2]) if e[2] else None
            if f:
                T[th]["fr"] = [f[0], points(f[1])]
            break
    return T


def sparql(q):
    try:
        return json.loads(W.lire("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"format": "json", "query": q}), 4)[0])["results"]["bindings"]
    except Exception as e:  # une question trop lourde n'arrête pas les autres
        print("    question sans réponse :", type(e).__name__, flush=True); return []


def sujets(c, dossier):
    R, tous = {}, {}
    for s, (lien, classes, n, nph) in SUJETS.items():
        genre = "?x wdt:P1435 wd:Q9259 ." if classes == "patrimoine" else f"VALUES ?k {{ {' '.join('wd:' + k for k in classes.split())} }} ?x wdt:P31/wdt:P279* ?k ."
        if s == "plats":  # beaucoup de plats sont rangés comme des classes
            genre = genre.replace("?x wdt:P31/wdt:P279* ?k", "?x (wdt:P31|wdt:P279)/wdt:P279* ?k")
        l = sparql(f'SELECT ?x ?n (SAMPLE(?i) AS ?img) (SAMPLE(?g) AS ?ou) WHERE {{ ?p wdt:P297 "{c}" . ?x wdt:{lien} ?p . {genre} ?x wikibase:sitelinks ?n . OPTIONAL {{ ?x wdt:P18 ?i }} OPTIONAL {{ ?x wdt:P625 ?g }} FILTER(?n > 0) }} GROUP BY ?x ?n ORDER BY DESC(?n) LIMIT {n}'); time.sleep(1)
        R[s] = []
        for b in l:
            q = b["x"]["value"].rsplit("/", 1)[1]; g = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", b.get("ou", {}).get("value", ""))
            R[s].append(q); tous.setdefault(q, {"n": int(b["n"]["value"]), "img": urllib.parse.unquote(b["img"]["value"].rsplit("/", 1)[1]).replace("_", " ") if "img" in b else None, "ou": [round(float(g[2]), 3), round(float(g[1]), 3)] if g else None})
    qs, noms = list(tous), {}
    wd = lambda ids, props: json.loads(W.lire("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(ids), "props": props, "languages": "fr|en", "sitefilter": "frwiki|enwiki"}))[0]).get("entities", {})
    val = lambda e, p: [x["mainsnak"]["datavalue"]["value"]["id"] for x in e.get("claims", {}).get(p, []) if x["mainsnak"].get("datavalue", {}).get("type") == "wikibase-entityid"]
    for lot in W.par_lots(qs, 50):
        for q, e in wd(lot, "labels|descriptions|sitelinks|claims").items():
            t = tous[q]; t["nom"] = [e.get("labels", {}).get(k, {}).get("value") for k in ("fr", "en")]; t["dit"] = [e.get("descriptions", {}).get(k, {}).get("value") for k in ("fr", "en")]
            t["page"] = [e.get("sitelinks", {}).get(k, {}).get("title") for k in ("frwiki", "enwiki")]; t["sorte"] = val(e, "P279") + val(e, "P31"); t["pays"] = val(e, "P495"); t["avec"] = val(e, "P527") + val(e, "P186")
        time.sleep(.6)
    autres = {i for t in tous.values() for k in ("sorte", "pays", "avec") for i in t.get(k, [])}
    for lot in W.par_lots(sorted(autres), 50):
        for q, e in wd(lot, "labels").items():
            noms[q] = [e.get("labels", {}).get(k, {}).get("value") for k in ("fr", "en")]
        time.sleep(.6)
    for i, langue in enumerate(("fr", "en")):
        titres = {t["page"][i]: t for t in tous.values() if t.get("page") and t["page"][i]}
        for ti, p in W.pages(langue, list(titres)).items():
            titres[ti].setdefault("texte", [None, None])[i] = [x for _, l in points(p["debut"], 6) for x in l][:6]
    # Les photos : seulement des plats, des lieux et des objets, sous licence libre
    veut = [q for s, l in R.items() for q in [q for q in l if tous[q]["img"] and not W.PAS_UNE_PHOTO.search(tous[q]["img"])][:SUJETS[s][3]]]
    F = {f["image"]: f for f in W.fiches("commons", [tous[q]["img"] for q in veut], 960)}
    from PIL import Image
    for q in dict.fromkeys(veut):
        f = F.get(tous[q]["img"])
        if not f or not W.LIBRE.search(f["licence"]) or W.PAS_LIBRE.search(f["licence"]):
            continue
        with tempfile.TemporaryDirectory() as d:
            p = W.telecharger(f["adresses"], Path(d) / "x"); time.sleep(1.5)
            if p:
                im = Image.open(p).convert("RGB"); im.thumbnail((640, 640)); im.save(dossier / f"{q}.webp", quality=76, method=6); tous[q]["photo"] = [f["auteur"], f["licence"], f["page_photo"]]
    return {"listes": R, "fiches": tous, "noms": noms}


if __name__ == "__main__":
    for c in sys.argv[1].split(","):
        d = Path(sys.argv[2]) / c; d.mkdir(parents=True, exist_ok=True); a = time.time()
        T = textes(c); print(c, "textes :", len(T), "dont en français :", sum("fr" in t for t in T.values()), flush=True)
        json.dump({"textes": T}, open(d / "savoir.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
        try:
            S = sujets(c, d)
        except (W.Coupure, W.Encombre) as e:
            print(c, "sujets arrêtés :", e, flush=True); S = {}
        json.dump({"textes": T, **S}, open(d / "savoir.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
        print(c, {k: len(v) for k, v in S.get("listes", {}).items()}, "photos :", len(list(d.glob("*.webp"))), f"{round((time.time() - a) / 60)} min", flush=True)

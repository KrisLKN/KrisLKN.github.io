"""Prépare les couches de points de l'exploration, à partir des fichiers de la branche monde-data.

    python outils/couches.py <dossier monde-data> <iosacal.whl> traces fossiles …

Chaque fonction écrit un ou plusieurs fichiers dans site/donnees/ et rend le nombre de points.
"""
import base64
import json
import os
import re
import sys
import zipfile

import duckdb
import numpy as np

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MONDE, IOSACAL = sys.argv[1], sys.argv[2]
SORTIE = f"{ICI}/site/donnees/"
con = duckdb.connect()
couches = {}


def couche(f):
    couches[f.__name__] = f
    return f


def ecrire(nom: str, objet) -> int:
    with open(SORTIE + nom, "w", encoding="utf8") as f:
        json.dump(objet, f, ensure_ascii=False, separators=(",", ":"))
    return os.path.getsize(SORTIE + nom)


def lire(nom: str) -> str:
    return f"'{MONDE}/{nom}.parquet'"


# ---------- Carbone 14 ----------
def calibration(nom: str) -> tuple:
    """La courbe IntCal20 ou SHCal20 : pour chaque année, l'âge radiocarbone moyen et son écart type."""
    with zipfile.ZipFile(IOSACAL) as z:
        l = [x.split(",") for x in z.read(f"iosacal/data/{nom}.14c").decode("latin1").splitlines() if x and not x.startswith("#")]
    t = np.array([[float(v) for v in x[:3]] for x in l])
    t = t[np.argsort(t[:, 0])]
    an = np.arange(0, 55000, 10)
    return an, np.interp(an, t[:, 0], t[:, 1]), np.interp(an, t[:, 0], t[:, 2])


def calibrer(age: np.ndarray, erreur: np.ndarray, courbe: tuple) -> np.ndarray:
    """Intervalle de probabilité 68 % : quantiles 16 % et 84 % de la date calibrée, en années (négatif = avant J.-C.)."""
    an, mu, s = courbe
    sortie = np.zeros((len(age), 2))
    for i in range(0, len(age), 3000):
        a, e = age[i : i + 3000, None], erreur[i : i + 3000, None]
        v = e * e + s * s
        p = np.exp(-((a - mu) ** 2) / (2 * v)) / np.sqrt(v)
        c = np.cumsum(p, 1)
        c /= c[:, -1:]
        sortie[i : i + 3000, 1] = 1950 - an[(c < 0.16).sum(1)]
        sortie[i : i + 3000, 0] = 1950 - an[np.minimum((c < 0.84).sum(1), len(an) - 1)]
    return sortie


@couche
def traces():
    """Les traces humaines datées au carbone 14 (p3k14c, MIT). Choix : on écarte ce qui vient de la mer ou du sol nu, et les lieux trop vagues."""
    ecarte = "(^|[^gt])shell|coquill|marine|whale|baleine|seal|phoque|walrus|fish|poisson|soil|sediment|peat|tourbe|sol\\b"
    l = con.execute(f"""select Lat::double, Long::double, Age::double, Error::double, coalesce(SiteName, ''), coalesce(Country, '') from {lire('carbone_dates')}
        where Lat is not null and Long is not null and LocAccuracy <> '0' and Age::double between 100 and 50000 and Error::double between 1 and greatest(120, 0.05 * Age::double) and not regexp_matches(lower(coalesce(Material, '')), '{ecarte}')""").fetchall()
    lat, lon, age, err = (np.array([x[k] for x in l], float) for k in range(4))
    d = np.zeros((len(l), 2))
    nord = lat >= 0
    for m, c in ((nord, "intcal20"), (~nord, "shcal20")):
        d[m] = calibrer(age[m], err[m], calibration(c))
    # Une seule trace par lieu et par siècle
    vus, garde = {}, []
    for i in range(len(l)):
        cle = (round(lat[i], 2), round(lon[i], 2), round((d[i, 0] + d[i, 1]) / 200))
        if cle not in vus:
            vus[cle] = len(garde)
            garde.append([lat[i], lon[i], d[i, 0], d[i, 1], l[i][4], l[i][5]])
    garde.sort(key=lambda x: x[2])
    a = np.array([[round(x[0] * 360), round(x[1] * 180), round(x[2] / 2), round(x[3] / 2)] for x in garde], "int16")
    lieux = {}
    for x in garde:
        lieux.setdefault((round(x[0], 2), round(x[1], 2)), x[4])
    n = ecrire("traces.json", {"b": base64.b64encode(a.T.tobytes()).decode()})
    m = ecrire("traces_noms.json", {f"{k[0]:g},{k[1]:g}": v[:60] for k, v in lieux.items() if v})
    return len(l), len(garde), len(lieux), n, m


@couche
def fossiles():
    """Les fossiles de dinosaures, reptiles marins, ptérosaures et oiseaux (Paleobiology Database, CC BY 4.0), à leur place d'alors (modèle PALEOMAP)."""
    l = con.execute(f"""select genus, min(max_ma::double), max(min_ma::double), any_value(paleolat::double), any_value(paleolng::double), any_value(lat::double), any_value(lng::double), any_value(cc), any_value(formation), any_value(class), any_value("order"), any_value(paleoage)
        from {lire('fossiles_decouvertes')} where genus is not null and paleolat is not null group by genus, collection_no order by 2 desc""").fetchall()
    genres = sorted({x[0] for x in l})
    regime = dict(con.execute(f"select taxon_name, any_value(diet) from {lire('fossiles_genres')} where taxon_rank = 'genus' group by 1").fetchall())
    ix = {g: i for i, g in enumerate(genres)}
    pays = sorted({x[7] or "" for x in l})
    form = sorted({x[8] or "" for x in l})
    return len(l), ecrire("fossiles.json", {"genres": genres, "pays": pays, "formations": form, "regimes": [regime.get(g) or "" for g in genres], "p": [v for x in l for v in (ix[x[0]], round(x[1], 1), round(x[2], 1), round(x[3], 1), round(x[4], 1), round(x[5], 1), round(x[6], 1), pays.index(x[7] or ""), form.index(x[8] or ""))]})


# ---------- Personnes, événements, monuments (Wikidata, CC0) ----------
SPORT = r"^(Coupe du monde de football de? ?\d{4}|Coupe du monde de football \d{4}|Jeux olympiques d'(été|hiver) de \d{4})$"
# Les types d'événements gardés : batailles, sièges, guerres, révolutions, traités, conciles, séismes, éruptions, attentats, expéditions… C'est un choix.
TYPES = "Q103495 Q178561 Q198 Q7944 Q188055 Q124734 Q3839081 Q8065 Q8465 Q750215 Q645883 Q831663 Q744913 Q10931 Q3199915 Q2223653 Q2001676 Q1261499 Q21480300 Q467011 Q104212151 Q350604 Q273120 Q51645 Q6934728 Q8068 Q9557810 Q175331 Q8070 Q41397 Q625994 Q45382 Q135010 Q1361229 Q1006311 Q3002150 Q891854 Q1827102 Q180684 Q217327 Q25906438 Q18493502 Q44512 Q3882219 Q21605492 Q13418847 Q168247 Q1371150 Q21994376 Q459409 Q188686 Q766875 Q4688003 Q154278 Q18711682 Q2380335 Q107706 Q718893 Q173462 Q11122 Q172754 Q864737 Q107637520 Q1139665 Q13427116 Q3307578 Q124757 Q5919191 Q837556 Q861911 Q1323212 Q366301 Q898712 Q169950 Q177716 Q1072326 Q111034471 Q321839 Q1886460 Q131569 Q625298 Q3241045 Q12184 Q34439356 Q1190554 Q8076 Q7692360 Q8016240 Q5389 Q159821 Q19317 Q2656967 Q1656682 Q1967454 Q16510064".split()
# Une guerre se passe en beaucoup d'endroits : on place les plus connues là où elles commencent ou sont le mieux situées, et la fiche dit où. C'est un choix.
A_LA_MAIN = {x["element"]: (float(x["lat"]), float(x["lon"]), x["lieu_fr"], x["lieu_en"]) for x in __import__("csv").DictReader(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "donnees", "lieux-des-evenements.csv"), encoding="utf8"))}
VASTE = r"^(océan|continent|mer |région du monde|partie du monde|sous-continent|pays |État |ancien (pays|État)|république|royaume)"


def ecart(a, b):
    """Distance en km entre deux lieux."""
    x = np.sin(np.radians(a[0])) * np.sin(np.radians(b[0])) + np.cos(np.radians(a[0])) * np.cos(np.radians(b[0])) * np.cos(np.radians(a[1] - b[1]))
    return 6371 * float(np.arccos(np.clip(x, -1, 1)))


PAS_MONUMENT = r"^(ville (?!antique)|cité-État|capitale|commune|municipalité|État |préfecture|chef-lieu|localité|parc (national|naturel)|réserve|montagne|région|district|quartier|îles? |forêts? |aire protégée|volcan|parc de la zone|monument national marin|site (web|internet)|bibliothèque numérique|entreprise|organisation)"
PAS_MONUMENT_EN = r"(?i)^(\w+ )?(city|town|municipality|capital|national park|nature reserve|district|state)\\b"
PAS_MONUMENTS = {"Vénus de Milo", "David", "Victoire de Samothrace", "Internet Archive", "mont Olympe", "delta du Danube", "K’gari", "Surtsey", "Lake District", "forêt de Białowieża"}
ECARTE = r"covid|wikip|journée|jour de|fête|groupe [a-l] |finale|éliminatoires|cérémonie|championnat|tournoi|ligue|grand prix|élection|équipe|aux jeux|euro 20|calendrier|affaire|procès|sommet du g|année sainte|quatorzaine|variant"


def existe(nom):
    return os.path.exists(f"{MONDE}/{nom}.parquet")


def annee(t, pr=9):
    """Une date précise compte une année zéro : -0043 veut dire 44 avant J.-C. Une date au siècle ou à la décennie, non."""
    m = re.match(r"^(-?)0*(\d+)-", t or "")
    if not m:
        return None
    a = -int(m[2]) if m[1] else int(m[2])
    return a - 1 if a <= 0 and pr >= 9 else a or 1


def place(p):
    m = re.match(r"POINT\((-?[\d.]+) (-?[\d.]+)\)", p or "", re.I)
    return (round(float(m[2]), 2), round(float(m[1]), 2)) if m else None


def noms_complets() -> dict:
    """Pour chaque élément : nom français, nom anglais, descriptions, titres des articles."""
    n = {}
    if existe("faits_noms_sujets"):
        for x, fr, en, mul, _, _, dfr, den, wfr, wen in con.execute(f"select * from {lire('faits_noms_sujets')}").fetchall():
            n[x] = [fr or mul or en, en or mul or fr, dfr, den, wfr, wen]
    if existe("faits_noms_valeurs"):
        for x, fr, en, mul in con.execute(f"select x, fr, en, mul from {lire('faits_noms_valeurs')}").fetchall():
            n.setdefault(x, [fr or mul or en, en or mul or fr, "", "", "", ""])
    return n


def dates_precises() -> dict:
    """(élément, propriété) → (année, précision). Précision : 9 = année, 8 = décennie, 7 = siècle."""
    d = {}
    if existe("faits_dates"):
        for x, p, t, pr, _ in con.execute(f"select x, p, date, precision, calendrier from {lire('faits_dates')}").fetchall():
            pr = int(pr)
            a = annee(t, pr)
            if a is not None and ((x, p) not in d or d[x, p][1] < pr):
                d[x, p] = (a, pr)
    return d


def liens(p: str) -> dict:
    d = {}
    if existe("faits_liens"):
        for x, v in con.execute(f"select x, v from {lire('faits_liens')} where p = '{p}'").fetchall():
            d.setdefault(x, []).append(v)
    return d


def ranger(nom: str, lignes: list, tranches: list) -> list:
    """Un fichier par période : noms et nombres d'un côté, textes par langue de l'autre. Trié du plus connu au moins connu."""
    lignes.sort(key=lambda l: (-l["n"], l["q"]))
    sortie = []
    for k, (a, b) in enumerate(tranches, 1):
        t = [l for l in lignes if a <= l["de"] < b or (k == len(tranches) and l["de"] == b)]
        x = {"nom": [l["fr"] for l in t], "en": [0 if l["en"] == l["fr"] else l["en"] for l in t], "n": [l["n"] for l in t], "de": [l["de"] for l in t], "a": [l["a"] for l in t], "lat": [l["lat"] for l in t], "lon": [l["lon"] for l in t], "q": [int(l["q"][1:]) for l in t]}
        for c in ("pd", "pa"):
            if any(l[c] != 9 for l in t):
                x[c] = [l[c] for l in t]
        ecrire(f"{nom}_{k}.json", x)
        for i, la in enumerate(("fr", "en")):
            lieux = sorted({l["lieu"][i] for l in t if l["lieu"]})
            ix = {v: j for j, v in enumerate(lieux)}
            ecrire(f"{nom}_{k}_{la}.json", {"d": [l["d"][i] for l in t], "w": [0 if l["w"][i] == (l["fr"], l["en"])[i] else l["w"][i] for l in t], "lieux": lieux, "lieu": [ix[l["lieu"][i]] if l["lieu"] else -1 for l in t]})
        sortie.append(len(t))
    json.dump([[l[c] for c in ("fr", "en", "de", "a", "lat", "lon", "d", "n", "q")] for l in lignes], open(f"{ICI}/donnees/sortie/{nom}.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    return sortie


def fiche(x, n, fr, en, de, a, ici, N, lieu, pd=9, pa=9):
    k = N.get(x) or [fr or en, en or fr, "", "", "", ""]
    if not k[0] or de is None or ici is None:
        return None
    li = N.get(lieu)
    return {"q": x, "n": int(n), "fr": k[0], "en": k[1], "de": de, "a": a, "lat": ici[0], "lon": ici[1], "d": (k[2], k[3]), "w": (k[4], k[5]), "lieu": (li[0], li[1]) if li else None, "pd": pd, "pa": pa}


@couche
def gens():
    """Les personnes présentes dans au moins 40 langues de Wikipédia, à leur lieu de naissance, de leur naissance à leur mort."""
    N, D = noms_complets(), dates_precises()
    vus, l = set(), []
    for x, n, fr, en, ne, mort, lieu, p in con.execute(f"select x, n, fr, en, naissance, mort, lieu, point from {lire('wd_personnes')} where point is not null order by n::int desc").fetchall():
        if x in vus:
            continue
        a, pa = D.get((x, "P569"), (annee(ne), 9))
        b, pb = D.get((x, "P570"), (annee(mort), 9))
        # Sans date de mort, une personne née il y a plus de 110 ans n'est pas dite vivante : on s'arrête à 80 ans, et la fiche ne donne pas de date de mort
        f = fiche(x, n, fr, en, a, b, place(p), N, lieu, min(pa, 9), min(pb, 9))
        if f and a >= -2700 and pa >= 7 and (b is not None or a > 1915):
            vus.add(x)
            l.append(f)
    return ranger("gens", l, [[-2700, 1500], [1500, 1800], [1800, 1900], [1900, 2026]])


@couche
def faits():
    """Les événements datés et placés : 30 langues ou plus."""
    N, D, L276, L17, L36, L131 = noms_complets(), dates_precises(), liens("P276"), liens("P17"), liens("P36"), liens("P131")
    P, propre = {}, set()
    for x, v in con.execute(f"select x, v from {lire('faits_liens')} where p = 'P625' order by 1, 2").fetchall():
        P.setdefault(x, place(v))
    propre = {x for x, in con.execute(f"select distinct x from {lire('wd_evenements')} where point is not null").fetchall()}
    P |= {x: place(p) for x, p in con.execute(f"select x, min(point) from {lire('wd_evenements')} where point is not null group by 1").fetchall()}
    t = "','".join(TYPES)
    perdus, l = [], []
    for x, n, fr, en, date, de, a, pays in con.execute(f"""select x, max(n::int), any_value(fr), any_value(en), min(date), min(debut), max(fin), any_value(pays) from {lire('wd_evenements')}
        where (type in ('{t}') and not regexp_matches(lower(coalesce(fr, en, '')), '{ECARTE}')) or regexp_matches(coalesce(fr, ''), $s${SPORT}$s$) group by x order by 2 desc""").fetchall():
        d = date if de is None else de
        an, pr = D.get((x, "P585" if de is None else "P580"), (annee(d), 9))
        fin, pf = D.get((x, "P582"), (annee(a), 9)) if de is not None else (None, 9)
        ici, lieu, main = None, None, A_LA_MAIN.get(x)
        proches = L276.get(x, []) + L131.get(x, [])
        if main:
            ici = main[:2]
            N["main" + x] = [main[2], main[3], "", "", "", ""]
            lieu = "main" + x
        elif x in propre and P.get(x):
            ici, lieu = P[x], proches[0] if len(proches) == 1 else None
        else:
            # Les lieux donnés par la source, sauf les océans, les continents et les pays. S'ils sont loin les uns des autres, aucun n'est « le » lieu
            petits = [q for q in proches if P.get(q) and not re.search(VASTE, N.get(q, [""] * 3)[2] or "") and q not in L36]
            if petits and max(ecart(P[petits[0]], P[q]) for q in petits) < 400:
                lieu = petits[0]
                ici = P[lieu]
            # Sinon, la capitale du pays, si l'événement n'a qu'un pays : la fiche dit le pays, pas la ville
            elif len(L17.get(x, [])) == 1:
                lieu = L17[x][0]
                ici = P.get((L36.get(lieu) or [""])[0]) or P.get(lieu)
        if ici is None:
            perdus.append((n, N.get(x, [fr])[0], x))
        f = fiche(x, n, fr, en, an, None if fin == an else fin, ici, N, lieu, min(pr, 9), min(pf, 9))
        if f and -3400 <= an <= 2026:
            l.append(f)
    print("sans lieu :", "; ".join(f"{n} {nom} {x}" for n, nom, x in perdus if n >= 40))
    return ranger("faits", l, [[-3400, 1500], [1500, 1850], [1850, 2026]])


@couche
def monuments():
    """Bâtiments, sites et ouvrages datés et placés, visibles depuis leur construction. Sites du patrimoine mondial compris."""
    N, D, L17 = noms_complets(), dates_precises(), liens("P17")
    l, vus = [], set()
    # On garde les types de bâtiments courants, sans les langues, les universités, les aéroports, les villes et les pays
    sans = "'Q33215','Q838296','Q15936437','Q902104','Q23002054','Q18247357','Q43229','Q358','Q644371','Q94993988','Q1248784','Q2338524','Q3305213','Q515','Q6256','Q3624078','Q1549591','Q5119','Q3918'"
    r = con.execute(f"""with b as (select * from {lire('wd_oeuvres')} where point is not null), t as (select type from b where date is not null and type not in ({sans}) group by 1 having count(*) >= 5)
        select x, max(n::int) n, any_value(fr), any_value(en), min(date), any_value(point) from b where x in (select x from b where type in (select type from t)) and x not in (select x from b where type in ({sans})) group by x order by 2 desc""").fetchall()
    if existe("faits_patrimoine"):
        r += con.execute(f"select x, max(n::int), null, null, min(debut), any_value(point) from {lire('faits_patrimoine')} where point is not null and n::int >= 30 group by x order by 2 desc").fetchall()
    for x, n, fr, en, date, p in r:
        if x in vus:
            continue
        a, pr = D.get((x, "P571"), D.get((x, "P1619"), (annee(date), 9)))
        b, pb = D.get((x, "P576"), (None, 9))
        f = fiche(x, n, fr, en, a, b, place(p), N, None, min(pr, 9), min(pb, 9))
        # Le patrimoine mondial compte aussi des villes et des parcs naturels : ce ne sont pas des monuments. Les cités antiques restent
        if f and (re.search(PAS_MONUMENT, f["d"][0]) or re.search(PAS_MONUMENT_EN, f["d"][1] or "") or f["fr"] in PAS_MONUMENTS or re.match(r"(?i)(parcs? (national|naturel|provincial|des montagnes)|forêts|réserve)", f["fr"])) and f["fr"] != "Fatehpur-Sikrī":
            continue
        if f and -3400 <= a <= 2026 and pr >= 6:
            vus.add(x)
            l.append(f)
    return ranger("monuments", l, [[-3400, 2026]])


@couche
def villes():
    """Les villes d'Europe de plus de 10 000 habitants, de 700 à 2000 (Buringh, « The population of European cities from 700 to 2000 », CC0). Nom français : celui de Wikidata, s'il est au même endroit."""
    import csv
    import unicodedata

    plat = lambda t: "".join(c for c in unicodedata.normalize("NFD", t or "") if not unicodedata.combining(c)).lower().strip()
    nb = lambda t: float((t or "0").replace(",", ".") or 0)
    lieux = {}
    for q, p, fr, en, af, ae in con.execute(f"""select distinct n.x, any_value(p.point), any_value(n.fr), any_value(n.en), any_value(n.autres_fr::varchar), any_value(n.autres_en::varchar) from {lire('wd_personnes')} p join {lire('faits_noms_sujets')} n on n.x = p.lieu where p.point is not null group by 1""").fetchall():
        ici = place(p)
        if ici and (fr or en):
            noms = {plat(x) for x in [fr, en, *re.split(r"[|;,\[\]'\"]+", f"{af or ''}|{ae or ''}")] if x}
            lieux.setdefault((round(ici[0]), round(ici[1])), []).append((ici, fr or en, en or fr, noms))
    import pycountry

    PAYS_VILLES = {int(p.numeric): p.alpha_2 for p in pycountry.countries}
    v = {}
    for x in csv.DictReader(open(f"{MONDE}/villes_europe.tab", encoding="utf8"), delimiter="\t"):
        c = v.setdefault((x["city"], x["latitudeindegrees"], x["longitudeindegrees"]), {"lat": nb(x["latitudeindegrees"]), "lon": nb(x["longitudeindegrees"]), "autres": x["synonymsandhistoricalnames"], "pays": int(float(x["ISO-3166countrycode"] or 0)), "pop": {}, "calc": set()})
        c["pop"][int(float(x["year"]))] = nb(x["inhabitantsin000-s"])
        if x["natureofestimate"] in ("imputed", "proxied"):
            c["calc"].add(int(float(x["year"])))
    main = {x["nom_source"]: (x["fr"], x["en"]) for x in csv.DictReader(open(f"{ICI}/donnees/noms-des-villes.csv", encoding="utf8"))}
    ans, l, traduits = sorted({a for c in v.values() for a in c["pop"]}), [], 0
    # Quelques coordonnées de la source sont fausses (Sheffield en mer de Barents) : on les compare à celles de GeoNames (CC BY 4.0)
    geo, corrigees = {}, []
    reduire = lambda x, m: x if abs(x) <= m else reduire(x / 10, m)
    for n1, n2, la, lo, pays, hab in con.execute(f"select name, asciiname, latitude::double, longitude::double, country, coalesce(nullif(population, ''), '0')::bigint from {lire('lieux_villes')} order by 6").fetchall():
        for cle in {(plat(n1), pays), (plat(n2), pays)}:
            geo.setdefault(cle, []).append((la, lo))
    for (nom, *_), c in v.items():
        if max(c["pop"].values()) < 10:
            continue
        iso = PAYS_VILLES.get(c["pays"])
        meme = [g for x in [nom, *c["autres"].split(",")] for g in geo.get((plat(x), iso), [])]
        abime = abs(c["lat"]) > 90 or abs(c["lon"]) > 180
        if meme and nom not in ("Almagro", "Reichenbach"):
            g = min(meme, key=lambda g: min(abs(g[0] - c["lat"]), abs(g[1] - c["lon"]))) if not abime else min(meme, key=lambda g: abs(g[0] - reduire(c["lat"], 90)))
            # Une des deux coordonnées est juste et l'autre mal tapée, ou un nombre a perdu sa virgule
            if abime or (min(ecart(h, (c["lat"], c["lon"])) for h in meme) > 150 and min(abs(g[0] - c["lat"]), abs(abs(g[1]) - abs(c["lon"]))) < 0.12):
                corrigees.append((nom, c["lat"], c["lon"], g))
                c["lat"], c["lon"] = g
        if nom == "Gibraltar":
            c["lat"], c["lon"] = 36.14, -5.35
        c["lat"], c["lon"] = reduire(c["lat"], 90), reduire(c["lon"], 180)
        miens, fr, en = {plat(x) for x in [nom, *c["autres"].split(",")] if x.strip()}, nom, nom
        proches = [y for i in (-1, 0, 1) for j in (-1, 0, 1) for y in lieux.get((round(c["lat"]) + i, round(c["lon"]) + j), []) if ecart(y[0], (c["lat"], c["lon"])) < 25 and miens & y[3]]
        if nom in main:
            fr, en = main[nom]
        elif proches:
            _, fr, en, _ = min(proches, key=lambda y: ecart(y[0], (c["lat"], c["lon"])))
            traduits += 1
        l.append([fr, 0 if en == fr else en, round(c["lat"], 2), round(c["lon"], 2), [round(c["pop"].get(a, 0), 1) if c["pop"].get(a, 0) % 1 else int(c["pop"].get(a, 0)) for a in ans], sum(1 << i for i, a in enumerate(ans) if a in c["calc"])])
    l.sort(key=lambda x: -max(x[4]))
    print("lieux corrigés :", corrigees)
    return len(l), traduits, ecrire("villes_europe.json", {"ans": ans, "villes": l})


if __name__ == "__main__":
    for nom in sys.argv[3:] or list(couches):
        print(nom, couches[nom](), flush=True)

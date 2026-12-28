"""Télécharge les fichiers publics des projets « monde » et les range en fichiers compacts, sans changer un chiffre.

    python recuperer.py                      tout
    python recuperer.py foot langues         seulement ces sources

Chaque source est indépendante : si l'une échoue, les autres continuent et l'erreur est notée dans journal.json.
"""
import io
import json
import os
import re
import sys
import time
import traceback
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor

import duckdb

SORTIE, BRUT = "sortie", "brut"
os.makedirs(SORTIE, exist_ok=True)
os.makedirs(BRUT, exist_ok=True)
EN_TETE = {"User-Agent": "Mozilla/5.0 (projet etudiant, donnees ouvertes)"}
GH = "https://raw.githubusercontent.com"
journal, sources = {}, {}
if os.path.exists(f"{SORTIE}/journal.json"):
    journal = json.load(open(f"{SORTIE}/journal.json"))
LIBRES = re.compile(r"cc[- ]?by(?![- ]?(nc|nd))|cc0|mit\b|etalab|odc[- ]?by|public domain", re.I)


def verifier_licence(nom: str, licence: str, j: dict) -> None:
    """Aucun fichier n'est gardé si sa licence n'autorise pas à le redistribuer."""
    j.setdefault("licences", {})[nom] = licence
    if not LIBRES.search(licence or "") or re.search(r"\bn[cd]\b", licence or "", re.I):
        raise RuntimeError(f"licence non libre ou inconnue pour {nom} : {licence!r}")


def lire(url: str, essais: int = 3, attente: int = 240, corps: bytes | None = None, en_tete: dict | None = None) -> bytes:
    for i in range(essais):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, data=corps, headers={**EN_TETE, **(en_tete or {})}), timeout=attente).read()
        except Exception as e:
            if i == essais - 1:
                raise RuntimeError(f"{url} : {e}") from e
            time.sleep(4 * (i + 1))


def lire_json(url: str, **o):
    return json.loads(lire(url, **o))


def garder(nom: str, contenu: bytes, j: dict) -> None:
    with open(f"{SORTIE}/{nom}", "wb") as f:
        f.write(contenu)
    j[nom] = len(contenu)


def parquet(nom: str, chemin: str, j: dict, ou: str = "", sep: str = ",", tout_texte: bool = True) -> None:
    """Un CSV devient un parquet : mêmes valeurs, dix fois moins lourd."""
    con = duckdb.connect()
    con.execute(f"create table t as select * from read_csv('{chemin}', all_varchar = {str(tout_texte).lower()}, header = true, sep = '{sep}', ignore_errors = false, max_line_size = 20000000) {ou}")
    con.execute(f"copy t to '{SORTIE}/{nom}.parquet' (format parquet, compression zstd, compression_level 19)")
    j[nom] = {"lignes": con.execute("select count(*) from t").fetchone()[0], "colonnes": [c[0] for c in con.execute("describe t").fetchall()]}


def brut(nom: str, contenu: bytes) -> str:
    with open(f"{BRUT}/{nom}", "wb") as f:
        f.write(contenu)
    return f"{BRUT}/{nom}"


def source(f):
    sources[f.__name__] = f
    return f


@source
def foot(j):
    """Tous les matchs entre sélections depuis 1872, leurs buteurs et leurs tirs au but (Mart Jürisoo, CC0)."""
    for n in ("results", "goalscorers", "shootouts", "former_names"):
        parquet(f"foot_{n}", brut(f"{n}.csv", lire(f"{GH}/martj42/international_results/master/{n}.csv")), j)
    garder("foot_lisezmoi.md", lire(f"{GH}/martj42/international_results/master/README.md"), j)


@source
def coupes(j):
    """Toutes les Coupes du monde : équipes, joueurs, buts, cartons, stades (Joshua Fjelstul, CC-BY-SA 4.0)."""
    arbre = lire_json("https://api.github.com/repos/jfjelstul/worldcup/git/trees/master?recursive=1")["tree"]
    for c in [a["path"] for a in arbre if re.fullmatch(r"data-csv/.*\.csv", a["path"])]:
        nom = c.split("/")[-1][:-4]
        parquet(f"coupes_{nom}", brut(f"coupes_{nom}.csv", lire(f"{GH}/jfjelstul/worldcup/master/{c}")), j)


@source
def clubs(j):
    """Les matchs des championnats de première division (David Schoch) : pour voir ce que contient le dépôt."""
    arbre = lire_json("https://api.github.com/repos/schochastics/football-data/git/trees/master?recursive=1")["tree"]
    j["fichiers"] = [(a["path"], a.get("size")) for a in arbre if a["type"] == "blob"][:80]
    for a in arbre:
        if a["type"] == "blob" and re.search(r"(games|teams|leagues|LICENSE|README).*\.(parquet|csv|md)$|^LICENSE", a["path"]) and (a.get("size") or 0) < 60e6:
            garder("clubs_" + a["path"].replace("/", "_"), lire(f"{GH}/schochastics/football-data/master/{a['path']}"), j)


def ecrire_lignes(nom, lignes, colonnes, j, morceaux=1):
    import pyarrow as pa
    import pyarrow.parquet as pq
    n = len(lignes)
    for k in range(morceaux):
        part = lignes[n * k // morceaux:n * (k + 1) // morceaux]
        if part:
            pq.write_table(pa.table({c: [x[i] for x in part] for i, c in enumerate(colonnes)}), f"{SORTIE}/{nom}{'' if morceaux == 1 else f'_{k}'}.parquet", compression="zstd", compression_level=19)
    j[nom] = n


@source
def lieux(j):
    """Villes du monde, pour placer les matchs sur le globe (GeoNames, CC-BY 4.0)."""
    z = zipfile.ZipFile(io.BytesIO(lire("https://download.geonames.org/export/dump/cities1000.zip")))
    con = duckdb.connect()
    c = brut("cities1000.txt", z.read("cities1000.txt"))
    noms = "geonameid name asciiname alternatenames latitude longitude feature_class feature_code country cc2 admin1 admin2 admin3 admin4 population elevation dem timezone modification".split()
    con.execute(f"create table t as select name, asciiname, alternatenames, latitude, longitude, country, population from read_csv('{c}', sep = '\t', header = false, quote = '', all_varchar = true, names = {noms})")
    con.execute(f"copy t to '{SORTIE}/lieux_villes.parquet' (format parquet, compression zstd, compression_level 19)")
    j["villes"] = con.execute("select count(*) from t").fetchone()[0]
    garder("lieux_pays.txt", lire("https://download.geonames.org/export/dump/countryInfo.txt"), j)


@source
def fossiles(j):
    """Dinosaures et reptiles du Mésozoïque : chaque découverte, son âge, son lieu d'aujourd'hui et d'alors (Paleobiology Database, CC-BY 4.0)."""
    api = "https://paleobiodb.org/data1.2"
    groupes = "Dinosauria^Aves,Pterosauria,Ichthyosauromorpha,Sauropterygia,Mosasauridae"
    u = f"{api}/occs/list.csv?base_name={urllib.parse.quote(groupes, safe=',^')}&show=coords,paleoloc,class,ident,loc,strat,ref&pgm=scotese,gplates"
    try:
        parquet("fossiles_decouvertes", brut("occs.csv", lire(u, attente=900)), j)
    except Exception as e:
        j["erreur_occs"] = str(e)[:400]
        parquet("fossiles_decouvertes", brut("occs.csv", lire(u.replace("&pgm=scotese,gplates", ""), attente=900)), j)
    parquet("fossiles_genres", brut("taxa.csv", lire(f"{api}/taxa/list.csv?base_name={urllib.parse.quote(groupes, safe=',^')}&rank=genus&show=attr,app,size,class,common,ecospace,img", attente=900)), j)


@source
def relief_tres_ancien(j):
    """Le même relief, de 265 à 540 millions d'années."""
    relief_ancien(j, 265, 540, "relief_tres_ancien")


@source
def relief_ancien(j, debut=0, fin=260, sortie_nom="relief_ancien"):
    """Le relief de la Terre tous les 5 millions d'années (PaleoDEM, Scotese et Wright, CC-BY 4.0)."""
    import netCDF4
    import numpy as np
    fiche = lire_json("https://zenodo.org/api/records/5460860")
    j["licence"] = fiche["metadata"].get("license")
    j["fichiers"] = [(f["key"], f["size"]) for f in fiche["files"]]
    zips = [f for f in fiche["files"] if f["key"].endswith(".zip") and "nc" in f["key"].lower()]
    choix = sorted(zips, key=lambda f: -f["size"])
    choix = next((f for f in choix if f["size"] < 4e9), None)
    j["choisi"] = choix["key"]
    chemin = f"{BRUT}/dem.zip"
    with urllib.request.urlopen(urllib.request.Request(choix["links"]["self"], headers=EN_TETE), timeout=1800) as r, open(chemin, "wb") as f:
        while b := r.read(1 << 22):
            f.write(b)
    z = zipfile.ZipFile(chemin)
    noms = [n for n in z.namelist() if n.endswith(".nc") and "__MACOSX" not in n and not n.split("/")[-1].startswith("._")]
    j["cartes"] = noms
    sortie = {}
    for n in noms:
        m = re.search(r"_(\d+)Ma", n)
        if not m or not debut <= int(m[1]) <= fin:
            continue
        d = netCDF4.Dataset("m", memory=z.read(n))
        nom = next(v for v in d.variables if d.variables[v].ndim == 2)
        a = np.asarray(d.variables[nom][:], dtype="float32")
        lat = np.asarray(d.variables[next(v for v in d.variables if v.lower().startswith("lat") or v == "y")][:])
        if lat[0] < lat[-1]:
            a = a[::-1]
        j.setdefault("tailles", {})[m[1]] = list(a.shape)
        # Une valeur tous les quarts de degré : moyenne des points voisins.
        h, l = a.shape
        if h > 721:
            pas = (h - 1) // 720 if h % 2 else h // 720
            hh = (h // pas) * pas
            ll = (l // pas) * pas
            a = a[:hh, :ll].reshape(hh // pas, pas, ll // pas, pas).mean((1, 3))
        sortie[f"ma{int(m[1]):03d}"] = np.round(a).astype("int16")
    np.savez_compressed(f"{SORTIE}/{sortie_nom}.npz", **sortie)
    j["gardees"] = sorted(sortie)


@source
def positions_tres_anciennes(j):
    """Le même calcul, de 260 à 540 millions d'années."""
    positions_anciennes(j, 260, 540, "positions_tres_anciennes")


@source
def positions_anciennes(j, debut=0, fin=255, sortie_nom="positions_anciennes"):
    """Où était chaque point de la Terre d'aujourd'hui, tous les 5 millions d'années (modèle de plaques PALEOMAP)."""
    import numpy as np
    import pygplates
    from plate_model_manager import PlateModelManager
    g = PlateModelManager()
    j["modeles"] = g.get_available_model_names()
    nom = next(n for n in j["modeles"] if "paleomap" in n.lower())
    m = g.get_model(nom, data_dir=f"{BRUT}/plaques")
    rot = pygplates.RotationModel(m.get_rotation_model())
    couches = m.get_avail_layers()
    j["couches"] = couches
    fichiers = m.get_layer(next(c for c in couches if "static" in c.lower()) if any("static" in c.lower() for c in couches) else couches[0])
    grille = [(la, lo) for la in np.arange(89.5, -90, -1.0) for lo in np.arange(-179.5, 180, 1.0)]
    traits = [pygplates.Feature() for _ in grille]
    for f, (la, lo) in zip(traits, grille):
        f.set_geometry(pygplates.PointOnSphere(float(la), float(lo)))
        f.set_name(f"{la},{lo}")
    avec = pygplates.partition_into_plates(fichiers, rot, traits, properties_to_copy=[pygplates.PartitionProperty.reconstruction_plate_id, pygplates.PartitionProperty.valid_time_period])
    index = {f"{la},{lo}": i for i, (la, lo) in enumerate(grille)}
    temps = list(range(debut, fin + 1, 5))
    la = np.full((len(temps), len(grille)), 32767, "int16")
    lo = la.copy()
    for k, t in enumerate(temps):
        r = []
        pygplates.reconstruct(avec, rot, r, float(t))
        for x in r:
            i = index[x.get_feature().get_name()]
            a, b = x.get_reconstructed_geometry().to_lat_lon()
            la[k, i], lo[k, i] = round(a * 100), round(b * 100)
    np.savez_compressed(f"{SORTIE}/{sortie_nom}.npz", latitude=la, longitude=lo, temps=np.array(temps))
    j["points"] = len(grille)
    j["bouges"] = int((la[-1] != 32767).sum())


@source
def silhouettes(j):
    """Silhouettes d'animaux libres de droits (PhyloPic)."""
    genres = """Tyrannosaurus Triceratops Stegosaurus Velociraptor Brachiosaurus Diplodocus Spinosaurus Ankylosaurus Allosaurus Parasaurolophus Iguanodon Pachycephalosaurus Gallimimus Deinonychus Carnotaurus Giganotosaurus
    Archaeopteryx Compsognathus Dilophosaurus Coelophysis Plateosaurus Protoceratops Oviraptor Therizinosaurus Edmontosaurus Styracosaurus Baryonyx Apatosaurus Brontosaurus Camarasaurus Argentinosaurus Amargasaurus Euoplocephalus
    Kentrosaurus Maiasaura Corythosaurus Lambeosaurus Ouranosaurus Suchomimus Carcharodontosaurus Albertosaurus Tarbosaurus Utahraptor Microraptor Sinosauropteryx Yutyrannus Psittacosaurus Centrosaurus Chasmosaurus Pachyrhinosaurus
    Hypsilophodon Dryosaurus Camptosaurus Heterodontosaurus Lesothosaurus Scelidosaurus Massospondylus Eoraptor Herrerasaurus Ceratosaurus Megalosaurus Troodon Struthiomimus Ornithomimus Deinocheirus Mamenchisaurus Shunosaurus Nigersaurus
    Patagotitan Dreadnoughtus Titanosaurus Saltasaurus Majungasaurus Ampelosaurus Variraptor Pteranodon Quetzalcoatlus Pterodactylus Rhamphorhynchus Dimorphodon Ichthyosaurus Plesiosaurus Elasmosaurus Mosasaurus Liopleurodon
    Ophthalmosaurus Shonisaurus Nothosaurus Kronosaurus Tylosaurus""".split()
    api, h = "https://api.phylopic.org", {"Accept": "application/vnd.phylopic.v2+json"}
    build = lire_json(api, en_tete=h)["build"]
    os.makedirs(f"{SORTIE}/silhouettes", exist_ok=True)
    fiches, libres = {}, ("publicdomain/zero", "publicdomain/mark", "licenses/by/")

    def un(g):
        n = lire_json(f"{api}/nodes?build={build}&filter_name={g.lower()}&page=0&embed_items=true", en_tete=h)
        for noeud in n.get("_embedded", {}).get("items", [])[:3]:
            ident = noeud["uuid"]
            im = lire_json(f"{api}/images?build={build}&filter_clade={ident}&page=0&embed_items=true", en_tete=h)
            for i in im.get("_embedded", {}).get("items", []):
                lic = i["_links"]["license"]["href"]
                v = (i["_links"].get("vectorFile") or i["_links"].get("sourceFile") or {}).get("href", "")
                if any(l in lic for l in libres) and v.endswith(".svg"):
                    return g, {"licence": lic, "auteur": i.get("attribution"), "image": i["uuid"], "svg": lire(v).decode("utf8", "replace")}
        return g, None

    for g in genres:
        try:
            g, f = un(g)
            if f:
                with open(f"{SORTIE}/silhouettes/{g}.svg", "w") as s:
                    s.write(f.pop("svg"))
            fiches[g] = f
        except Exception as e:
            fiches[g] = {"erreur": str(e)[:160]}
    garder("silhouettes.json", json.dumps(fiches, ensure_ascii=False).encode(), j)
    j["trouvees"] = sum(1 for f in fiches.values() if f and "erreur" not in f)


@source
def satellites(j):
    """Catalogue général des objets spatiaux (Jonathan McDowell, GCAT, CC BY 4.0). CelesTrak n'écrit aucun droit de rediffusion : on ne le garde pas."""
    for nom, u in {
        "gcat_satcat.tsv": "https://planet4589.org/space/gcat/tsv/cat/satcat.tsv",
        "gcat_psatcat.tsv": "https://planet4589.org/space/gcat/tsv/cat/psatcat.tsv",
        "gcat_currentcat.tsv": "https://planet4589.org/space/gcat/tsv/derived/currentcat.tsv",
        "gcat_orgs.tsv": "https://planet4589.org/space/gcat/tsv/tables/orgs.tsv",
        "gcat_sites.tsv": "https://planet4589.org/space/gcat/tsv/tables/sites.tsv",
        "gcat_launch.tsv": "https://planet4589.org/space/gcat/tsv/launch/launch.tsv",
    }.items():
        try:
            c = lire(u)
            import gzip
            garder(nom + ".gz", gzip.compress(c, 9), j)
            j[nom] = {"octets": len(c), "lignes": c.count(b"\n"), "debut": c[:300].decode("utf8", "replace")}
        except Exception as e:
            j[nom] = str(e)[:200]
        time.sleep(1)


@source
def langues(j):
    """Toutes les langues du monde, leurs familles et leur vitalité (Glottolog, CC-BY 4.0)."""
    b = f"{GH}/glottolog/glottolog-cldf/master"
    parquet("langues_langues", brut("languages.csv", lire(f"{b}/cldf/languages.csv")), j)
    parquet("langues_codes", brut("codes.csv", lire(f"{b}/cldf/codes.csv")), j)
    parquet("langues_parametres", brut("parameters.csv", lire(f"{b}/cldf/parameters.csv")), j)
    v = brut("values.csv", lire(f"{b}/cldf/values.csv", attente=900))
    parquet("langues_valeurs", v, j, "where Parameter_ID in ('level','category','classification','subclassification','aes','med','medtype')")
    parquet("langues_noms", brut("names.csv", lire(f"{b}/cldf/names.csv", attente=900)), j)
    garder("langues_lisezmoi.md", lire(f"{b}/README.md"), j)


@source
def pays(j):
    """Richesse, durée de vie, population et autres mesures par pays depuis 1800 (Gapminder, CC-BY 4.0)."""
    for depot in ("ddf--gapminder--fasttrack", "ddf--gapminder--systema_globalis"):
        arbre = lire_json(f"https://api.github.com/repos/open-numbers/{depot}/git/trees/master?recursive=1")["tree"]
        fichiers = [(a["path"], a.get("size") or 0) for a in arbre if a["type"] == "blob"]
        j[depot] = [f for f in fichiers if "datapoints" not in f[0]][:60]
        j[depot + "_mesures"] = len(fichiers)
        garder(f"pays_{depot[16:]}_liste.json", json.dumps(fichiers).encode(), j)
        motif = r"datapoints--(gdp_pcap|lex|pop|child_mortality_0_5_year_olds_dying_per_1000_born|children_per_woman_total_fertility|co2_pcap_cons|co2_pcap_terr|co2_emissions_tonnes_per_person|mean_years_in_school_women_percent_men_25_to_34_years|mean_years_in_school_men_25_years_and_older|mean_years_in_school_women_25_years_and_older|income_per_person_gdppercapita_ppp_inflation_adjusted|life_expectancy_years|total_population_with_projections|population_total|urban_population_percent_of_total|internet_users|median_age_years|gini)--by--(geo|country)--(time|year)\.csv$|entities--geo--country\.csv$|concepts.*\.csv$"
        for c, _ in fichiers:
            if re.search(motif, c):
                garder(f"pays_{depot[16:]}__{c.split('/')[-1]}", lire(f"{GH}/open-numbers/{depot}/master/{c}"), j)


@source
def ufc(j):
    """Tous les combats de l'UFC, leurs coups et la fiche des combattants (ufcstats.com, relevé Greco1899)."""
    depot = "Greco1899/scrape_ufc_stats"
    arbre = lire_json(f"https://api.github.com/repos/{depot}/git/trees/main?recursive=1")["tree"]
    j["fichiers"] = [(a["path"], a.get("size")) for a in arbre if a["type"] == "blob"]
    for a in arbre:
        if a["path"].endswith(".csv") and "/" not in a["path"]:
            parquet("ufc_" + a["path"][:-4], brut(a["path"], lire(f"{GH}/{depot}/main/{a['path']}")), j)
        if re.match(r"(LICENSE|README)", a["path"], re.I):
            garder("ufc_" + a["path"], lire(f"{GH}/{depot}/main/{a['path']}"), j)


@source
def wyscout(j):
    """Passes, tirs et coups francs de 1 941 matchs : 5 championnats 2017-2018, Euro 2016, Coupe du monde 2018 (Pappalardo et al., CC-BY 4.0)."""
    api = "https://api.figshare.com/v2"
    lignes = []
    for a in lire_json(f"{api}/collections/4415000/articles?page_size=100"):
        fiche = lire_json(f"{api}/articles/{a['id']}")
        for f in fiche["files"]:
            nom = f["name"]
            # La fiche ne porte plus de licence. L'article des auteurs la donne : « The data sets are released under the CC BY 4.0 License » (PMC6817871).
            verifier_licence(nom, (fiche.get("license") or {}).get("name") or "CC BY 4.0, selon l'article PMC6817871", j)
            c = lire(f["download_url"], attente=900)
            if nom == "events.zip":
                z = zipfile.ZipFile(io.BytesIO(c))
                for n in z.namelist():
                    if n.endswith(".json") and "__MACOSX" not in n:
                        for e in json.loads(z.read(n)):
                            p = e["positions"] + [{}, {}]
                            lignes.append((n.split("_")[-1][:-5], e["matchId"], e["matchPeriod"], round(e["eventSec"], 1), e["eventName"], e["subEventName"], e["playerId"], e["teamId"],
                                           p[0].get("x"), p[0].get("y"), p[1].get("x"), p[1].get("y"), [t["id"] for t in e["tags"]]))
            elif len(c) < 30e6:
                garder(f"wyscout_{nom}", c, j)
    ecrire_lignes("wyscout_actions", lignes, ("competition", "match", "periode", "seconde", "type", "sous_type", "joueur", "equipe", "x", "y", "x2", "y2", "marques"), j)


@source
def joueurs(j):
    """Joueurs, matchs, buts, passes décisives, valeurs et transferts (transfermarkt-datasets, David Cereijo, CC0)."""
    b = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data"
    con = duckdb.connect()
    import gzip
    for n in ("competitions", "clubs", "players", "games", "appearances", "transfers", "player_valuations", "game_events", "national_teams", "countries"):
        try:
            c = brut(f"tm_{n}.csv", gzip.decompress(lire(f"{b}/{n}.csv.gz", attente=900)))
            con.execute(f"create or replace table t as select * from read_csv('{c}', header = true, sample_size = -1, ignore_errors = true)")
            cols = [x[0] for x in con.execute("describe t").fetchall()]
            garde = [x for x in cols if not re.search(r"image|agent|contract_exp|^url$|file(name)?$", x)]
            con.execute(f"copy (select {', '.join(garde)} from t) to '{SORTIE}/joueurs_{n}.parquet' (format parquet, compression zstd, compression_level 19)")
            j[n] = {"lignes": con.execute("select count(*) from t").fetchone()[0], "colonnes": garde}
        except Exception as e:
            j[n] = str(e)[:200]


def sparql(q: str):
    r = lire("https://query.wikidata.org/sparql", corps=urllib.parse.urlencode({"query": q, "format": "json"}).encode(), en_tete={"Accept": "application/sparql-results+json", "User-Agent": "projet-etudiant-foot/1.0 (https://krislkn.github.io)"}, attente=120)
    return [{k: v["value"].replace("http://www.wikidata.org/entity/", "") for k, v in x.items()} for x in json.loads(r)["results"]["bindings"]]


@source
def wikidata_foot(j):
    """Prêts de joueurs et meilleurs buteurs de chaque saison (Wikidata, CC0)."""
    prets = sparql("SELECT ?p ?c ?d ?f WHERE { ?p p:P54 ?s . ?s ps:P54 ?c ; pq:P1642 wd:Q2914547 . OPTIONAL { ?s pq:P580 ?d } OPTIONAL { ?s pq:P582 ?f } }")
    buteurs = sparql("SELECT ?s ?l ?d ?j ?b WHERE { ?s p:P3279 ?x . ?x ps:P3279 ?j . ?s wdt:P3450 ?l . ?l wdt:P641 wd:Q2736 . OPTIONAL { ?x pq:P1351 ?b } OPTIONAL { ?s wdt:P580 ?d } }")
    garder("wikidata_prets.json", json.dumps(prets).encode(), j)
    garder("wikidata_buteurs.json", json.dumps(buteurs).encode(), j)
    j["prets"], j["buteurs"] = len(prets), len(buteurs)
    ids = sorted({x["p"] for x in prets} | {x["c"] for x in prets} | {x[k] for x in buteurs for k in ("s", "l", "j")})
    ids = [x for x in ids if re.fullmatch(r"Q\d+", x)]
    noms = {}
    for i in range(0, len(ids), 400):
        for e in sparql("SELECT ?e ?n ?t WHERE { VALUES ?e { " + " ".join("wd:" + x for x in ids[i:i + 400]) + " } ?e rdfs:label ?n . FILTER(LANG(?n) IN ('fr', 'en', 'mul')) OPTIONAL { ?e wdt:P2446 ?t } }"):
            noms.setdefault(e["e"], e["n"])
            if e.get("t"):
                noms[e["e"] + "#tm"] = e["t"]
    garder("wikidata_noms.json", json.dumps(noms, ensure_ascii=False).encode(), j)


@source
def positions_match(j):
    """Sept matchs allemands : les 22 joueurs et le ballon, avec sa hauteur (Bassek et al., CC-BY 4.0)."""
    import gzip
    import xml.etree.ElementTree as ET
    import numpy as np
    fiche = lire_json("https://api.figshare.com/v2/articles/28196177")
    verifier_licence("idsse", fiche["license"]["name"], j)
    j["fichiers"] = [(f["name"], f["size"]) for f in fiche["files"]]
    for f in fiche["files"]:
        nom = f["name"]
        if "position" not in nom.lower():
            garder(f"match_{nom}.gz", gzip.compress(lire(f["download_url"], attente=900), 9), j)
            continue
        chemin = f"{BRUT}/{nom}"
        with urllib.request.urlopen(urllib.request.Request(f["download_url"], headers=EN_TETE), timeout=1800) as r, open(chemin, "wb") as g:
            while b := r.read(1 << 22):
                g.write(b)
        tout, cadre = {}, None
        for ev, e in ET.iterparse(chemin, events=("start", "end")):
            if e.tag == "FrameSet" and ev == "start":
                cadre = (e.get("GameSection"), e.get("TeamId"), e.get("PersonId"))
                l = tout.setdefault("|".join(map(str, cadre)), [])
            elif e.tag == "Frame" and ev == "end":
                n = int(e.get("N"))
                if n % 5 == 0:
                    l.append((n, round(float(e.get("X")) * 100), round(float(e.get("Y")) * 100), round(float(e.get("Z") or 0) * 100), int(float(e.get("BallStatus") or 0)), int(float(e.get("BallPossession") or 0))))
                e.clear()
            elif e.tag == "FrameSet" and ev == "end":
                e.clear()
        np.savez_compressed(f"{SORTIE}/match_{nom.rsplit('.', 1)[0]}.npz", **{k: np.array(v, "int32") for k, v in tout.items() if v})
        os.remove(chemin)
        j[nom] = {k: len(v) for k, v in list(tout.items())[:3]}


@source
def skillcorner(j):
    """Dix matchs australiens suivis en continu, dont deux avec le squelette des joueurs (SkillCorner, MIT)."""
    import gzip
    arbre = lire_json("https://api.github.com/repos/SkillCorner/opendata/git/trees/master?recursive=1")["tree"]
    j["fichiers"] = [(a["path"], a.get("size")) for a in arbre if a["type"] == "blob"][:120]
    lic = lire(f"{GH}/SkillCorner/opendata/master/LICENSE").decode()[:60]
    verifier_licence("skillcorner", lic, j)
    for a in arbre:
        p = a["path"]
        if p.endswith(("README.md", "matches.json", "_match.json", "_dynamic_events.csv", "_phases_of_play.csv")):
            garder("skillcorner_" + p.split("/")[-1] + ("" if p.endswith(".md") else ".gz") if not p.endswith("README.md") else "skillcorner_" + p.replace("/", "_"),
                   lire(f"{GH}/SkillCorner/opendata/master/{p}") if p.endswith(".md") else gzip.compress(lire(f"{GH}/SkillCorner/opendata/master/{p}"), 9), j)
        elif p.endswith("_tracking_extrapolated.jsonl"):
            c = b""
            for racine in ("https://media.githubusercontent.com/media", GH):
                try:
                    c = lire(f"{racine}/SkillCorner/opendata/master/{p}", attente=900)
                    if len(c) > 1e5:
                        break
                except Exception as e:
                    j[p] = str(e)[:120]
            garder("skillcorner_" + p.split("/")[-1] + ".gz", gzip.compress(c, 9), j)
    arbre = lire_json("https://huggingface.co/api/datasets/SkillCorner/opendata-bodypose/tree/main?recursive=true")
    j["squelettes"] = [(a["path"], a.get("size")) for a in arbre]
    for a in arbre:
        if a["type"] == "file":
            u = f"https://huggingface.co/datasets/SkillCorner/opendata-bodypose/resolve/main/{a['path']}"
            r = urllib.request.urlopen(urllib.request.Request(u, headers={**EN_TETE, "Range": "bytes=0-400000"}), timeout=300).read(400001)
            garder("skillcorner_debut_" + a["path"].replace("/", "_"), r, j)


@source
def frontieres(j):
    """Contours des États et des empires, de 3400 av. J.-C. à 2024 (Cliopatria, Seshat, CC-BY 4.0)."""
    fiche = lire_json("https://zenodo.org/api/records/13363121")
    verifier_licence("cliopatria", (fiche["metadata"].get("license") or {}).get("id", ""), j)
    f = fiche["files"][0]
    z = zipfile.ZipFile(io.BytesIO(lire(f["links"]["self"], attente=900)))
    j["contenu"] = [(i.filename, i.file_size) for i in z.infolist()][:40]
    garder("frontieres_cliopatria.zip", lire(f["links"]["self"], attente=900), j)


@source
def carbone(j):
    """Traces humaines datées au carbone 14 (p3k14c), depuis le dépôt des auteurs."""
    depot = f"{GH}/people3k/p3k14c/main"
    licence = lire(f"{depot}/LICENSE.md").decode()
    j["licence_lue"] = licence[:200]
    verifier_licence("p3k14c", "MIT" if "MIT License" in licence else licence[:80], j)
    c = brut("carbone.csv", lire(f"{depot}/inst/p3k14c_scrubbed_fuzzed.csv", attente=900))
    con = duckdb.connect()
    con.execute(f"create table t as select * from read_csv('{c}', all_varchar = true, header = true, strict_mode = false, ignore_errors = true, null_padding = true, parallel = false)")
    con.execute(f"copy t to '{SORTIE}/carbone_dates.parquet' (format parquet, compression zstd, compression_level 19)")
    j["carbone_dates"] = {"lignes": con.execute("select count(*) from t").fetchone()[0], "lignes_du_fichier": sum(1 for _ in open(c, encoding="utf8", errors="replace")) - 1, "colonnes": [x[0] for x in con.execute("describe t").fetchall()]}
    garder("carbone_README.md", lire(f"{depot}/README.md"), j)


@source
def personnes(j):
    """2,29 millions de personnes célèbres, de 3500 av. J.-C. à 2018 (Laouenan et al., Licence Ouverte Etalab 2.0)."""
    b = "https://data.sciencespo.fr/api"
    fiche = lire_json(f"{b}/datasets/:persistentId/?persistentId=doi:10.21410/7E4/RDAG3O")["data"]["latestVersion"]
    lic = fiche.get("license") or fiche.get("termsOfUse") or ""
    lic = lic.get("name", "") if isinstance(lic, dict) else str(lic)
    j["fichiers"] = [(f["dataFile"]["filename"], f["dataFile"]["filesize"]) for f in fiche["files"]]
    j["conditions"] = lic[:600]
    verifier_licence("personnes", lic, j)
    f = max(fiche["files"], key=lambda f: f["dataFile"]["filesize"] if "verified" in f["dataFile"]["filename"] else 0)["dataFile"]
    c = brut(f["filename"], lire(f"{b}/access/datafile/{f['id']}?format=original", attente=1800))
    con = duckdb.connect()
    con.execute(f"create table t as select * from read_csv('{c}', header = true, all_varchar = true, ignore_errors = true, encoding = 'latin-1', strict_mode = false)")
    cols = [x[0] for x in con.execute("describe t").fetchall()]
    j["colonnes"], j["lignes"] = cols, con.execute("select count(*) from t").fetchone()[0]
    garde = [x for x in cols if re.search(r"^(wikidata_code|birth|death|gender|name|level[123]_main_occ|un_region|bplo1|bpla1|dplo1|dpla1|ranking_visib|area1|curid|string_citizenship)", x)]
    con.execute(f"copy (select {', '.join(chr(34) + x + chr(34) for x in garde)} from t) to '{SORTIE}/personnes.parquet' (format parquet, compression zstd, compression_level 19)")


@source
def richesse(j):
    """Revenu par habitant depuis l'an 1 (Maddison Project Database 2023, CC-BY 4.0) et population des villes depuis 3700 av. J.-C. (Reba, Reitsma et Seto)."""
    b = "https://dataverse.nl/api"
    fiche = lire_json(f"{b}/datasets/:persistentId/?persistentId=doi:10.34894/INZBF2")["data"]["latestVersion"]
    lic = fiche.get("license") or fiche.get("termsOfUse") or ""
    verifier_licence("maddison", lic.get("name", "") if isinstance(lic, dict) else str(lic), j)
    for f in fiche["files"]:
        if f["dataFile"]["filename"].endswith((".xlsx", ".tab", ".csv")):
            garder("richesse_" + f["dataFile"]["filename"], lire(f"{b}/access/datafile/{f['dataFile']['id']}?format=original", attente=600), j)
    for a in (2059494, 2059497, 2059500):
        try:
            fiche = lire_json(f"https://api.figshare.com/v2/articles/{a}")
            verifier_licence(f"villes_{a}", fiche["license"]["name"], j)
            for f in fiche["files"]:
                garder("villes_" + f["name"], lire(f["download_url"]), j)
        except Exception as e:
            j[f"villes_{a}"] = str(e)[:200]


@source
def wikidata_monde(j):
    """Personnes, événements, œuvres et États les plus connus, avec dates et lieux (Wikidata, CC0), par le moteur QLever de l'université de Fribourg."""
    tete = """PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
"""
    noms = """ OPTIONAL { ?x rdfs:label ?fr . FILTER(LANG(?fr) = "fr") } OPTIONAL { ?x rdfs:label ?en . FILTER(LANG(?en) = "en") }"""
    demandes = {
        "personnes": "SELECT ?x ?n ?fr ?en ?naissance ?mort ?lieu ?point WHERE { ?x wdt:P31 wd:Q5 ; wikibase:sitelinks ?n . FILTER(?n >= 40) OPTIONAL { ?x wdt:P569 ?naissance } OPTIONAL { ?x wdt:P570 ?mort } OPTIONAL { ?x wdt:P19 ?lieu . OPTIONAL { ?lieu wdt:P625 ?point } }" + noms + " }",
        "metiers": """SELECT ?x ?metier ?nom WHERE { ?x wdt:P31 wd:Q5 ; wikibase:sitelinks ?n ; wdt:P106 ?metier . FILTER(?n >= 40) ?metier rdfs:label ?nom . FILTER(LANG(?nom) = "fr") }""",
        "evenements": "SELECT ?x ?n ?fr ?en ?type ?date ?debut ?fin ?point ?pays WHERE { ?x wikibase:sitelinks ?n ; wdt:P31 ?type . ?type wdt:P279* wd:Q1190554 . FILTER(?n >= 30) OPTIONAL { ?x wdt:P585 ?date } OPTIONAL { ?x wdt:P580 ?debut } OPTIONAL { ?x wdt:P582 ?fin } OPTIONAL { ?x wdt:P625 ?point } OPTIONAL { ?x wdt:P17 ?pays }" + noms + " }",
        "oeuvres": "SELECT ?x ?n ?fr ?en ?type ?auteur ?date ?point WHERE { ?x wikibase:sitelinks ?n ; wdt:P31 ?type . { ?x wdt:P170 ?auteur } UNION { ?x wdt:P50 ?auteur } UNION { ?x wdt:P86 ?auteur } UNION { ?x wdt:P84 ?auteur } UNION { ?x wdt:P61 ?auteur } FILTER(?n >= 30) OPTIONAL { ?x wdt:P571 ?date } OPTIONAL { ?x wdt:P625 ?point }" + noms + " }",
        "etats": "SELECT ?x ?n ?fr ?en ?debut ?fin ?point ?capitale WHERE { ?x wikibase:sitelinks ?n ; wdt:P31 ?type . ?type wdt:P279* wd:Q3024240 . FILTER(?n >= 15) OPTIONAL { ?x wdt:P571 ?debut } OPTIONAL { ?x wdt:P576 ?fin } OPTIONAL { ?x wdt:P625 ?point } OPTIONAL { ?x wdt:P36 ?capitale }" + noms + " }",
        "patrimoine": """SELECT ?x ?n ?fr ?en ?debut ?point ?pays WHERE { ?x wdt:P1435 wd:Q9259 ; wikibase:sitelinks ?n . OPTIONAL { ?x wdt:P571 ?debut } OPTIONAL { ?x wdt:P625 ?point } OPTIONAL { ?x wdt:P17 ?pays }""" + noms + " }",
        "pays": "SELECT ?x ?n ?fr ?en ?iso ?capitale ?point ?debut ?superficie ?population WHERE { ?x wdt:P31 wd:Q3624078 ; wikibase:sitelinks ?n ; wdt:P297 ?iso . OPTIONAL { ?x wdt:P36 ?capitale } OPTIONAL { ?x wdt:P625 ?point } OPTIONAL { ?x wdt:P571 ?debut } OPTIONAL { ?x wdt:P2046 ?superficie } OPTIONAL { ?x wdt:P1082 ?population }" + noms + " }",
    }
    for nom, q in demandes.items():
        if os.path.exists(f"{SORTIE}/wd_{nom}.parquet"):
            continue
        time.sleep(75)
        for adresse in ("https://qlever.dev/api/wikidata",):
            try:
                c = lire(adresse, essais=1, attente=600, corps=urllib.parse.urlencode({"query": tete + q}).encode(), en_tete={"Accept": "text/csv", "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "projet-etudiant-fresque/1.0 (https://krislkn.github.io)"})
                if not c.startswith(b"x,"):
                    raise RuntimeError(c[:300].decode("utf8", "replace"))
                parquet(f"wd_{nom}", brut(f"wd_{nom}.csv", c.replace(b"http://www.wikidata.org/entity/", b"")), j)
                break
            except Exception as e:
                j[f"{nom} sur {adresse.split('/')[2]}"] = str(e)[:300]
        time.sleep(3)


@source
def questions(j):
    """Vérifie dans Wikidata les réponses attendues du jeu de questions."""
    import csv
    api = "https://www.wikidata.org/w/api.php?"
    en_tete = {"User-Agent": "projet-etudiant-fresque/1.0 (https://krislkn.github.io)"}
    lignes = list(csv.DictReader(open("questions.csv", encoding="utf8")))
    titres = sorted({l["article"] for l in lignes if l["article"] and not re.fullmatch(r"Q\d+", l["article"])})
    fiches, redir = {}, {l["article"]: (l["article"], l["article"]) for l in lignes if re.fullmatch(r"Q\d+", l["article"])}
    for i in range(0, len(titres), 40):
        r = lire_json("https://fr.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "pageprops", "ppprop": "wikibase_item", "titles": "|".join(titres[i:i + 40])}), en_tete=en_tete)["query"]
        vers = {t: t for t in titres[i:i + 40]}
        for cle in ("normalized", "redirects"):
            m = {x["from"]: x["to"] for x in r.get(cle, [])}
            vers = {a: m.get(b, b) for a, b in vers.items()}
        qids = {p["title"]: p.get("pageprops", {}).get("wikibase_item") for p in r["pages"].values()}
        for a, b in vers.items():
            redir[a] = (b, qids.get(b))
        time.sleep(1)
    ids = sorted({q for _, q in redir.values() if q})
    for i in range(0, len(ids), 40):
        fiches |= lire_json(api + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(ids[i:i + 40]), "props": "claims|labels", "languages": "fr|en|mul"}), en_tete=en_tete)["entities"]
        time.sleep(1)
    besoin, res = set(), []
    for l in lignes:
        titre, q = redir.get(l["article"], ("", None))
        l["article_trouve"], l["wikidata"] = titre, q or ""
        vals = []
        if q and l["propriete"]:
            cl = fiches[q].get("claims", {}).get(l["propriete"], [])
            pref = [c for c in cl if c["rank"] == "preferred"] or [c for c in cl if c["rank"] == "normal"]
            for c in pref:
                v = c["mainsnak"].get("datavalue", {}).get("value")
                if isinstance(v, dict) and "id" in v:
                    besoin.add(v["id"]); vals.append(v["id"])
                elif isinstance(v, dict) and "time" in v:
                    vals.append(v["time"][:11] + "/" + str(v["precision"]))
                elif isinstance(v, dict) and "amount" in v:
                    vals.append(v["amount"].lstrip("+") + " " + v["unit"].split("/")[-1])
                elif v is not None:
                    vals.append(str(v))
        point = [c["mainsnak"]["datavalue"]["value"] for c in fiches.get(q, {}).get("claims", {}).get("P625", []) if "datavalue" in c["mainsnak"]] if q else []
        l["lat"], l["lon"] = (round(point[0]["latitude"], 3), round(point[0]["longitude"], 3)) if point else ("", "")
        res.append((l, vals))
    noms = {}
    besoin = sorted(besoin)
    for i in range(0, len(besoin), 40):
        for k, e in lire_json(api + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(besoin[i:i + 40]), "props": "labels", "languages": "fr|en|mul"}), en_tete=en_tete)["entities"].items():
            lab = e.get("labels", {})
            noms[k] = next((lab[x]["value"] for x in ("fr", "mul", "en") if x in lab), k)
        time.sleep(1)
    with open(f"{SORTIE}/questions_verifiees.csv", "w", newline="", encoding="utf8") as f:
        w = csv.writer(f)
        w.writerow([*lignes[0].keys(), "valeurs"])
        for l, vals in res:
            w.writerow([*l.values(), " ; ".join(noms.get(v, v) for v in vals)])
    j["questions"], j["articles_absents"] = len(lignes), [a for a, (_, q) in redir.items() if not q]


@source
def reperes(j):
    """Cherche chaque repère historique dans l'article de Wikipédia cité, et garde la phrase où il se trouve."""
    import csv
    en_tete = {"User-Agent": "projet-etudiant-fresque/1.0 (https://krislkn.github.io)"}
    res = []
    for l in csv.DictReader(open("reperes.csv", encoding="utf8")):
        phrase, titre, etat = "", "", "sans article"
        if l["article"]:
            r = lire_json("https://fr.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "extracts", "explaintext": 1, "titles": l["article"]}), en_tete=en_tete)["query"]["pages"]
            page = next(iter(r.values()))
            texte, titre = page.get("extract", "").replace("\u202f", " ").replace("\xa0", " "), page.get("title", "")
            etat = "article absent" if not texte else "non trouvé"
            trouves = []
            for p in re.split(r"(?<=[.!?])\s+|\n+", texte):
                if re.search(l["motif"], p):
                    trouves.append(p.strip()[:260])
                if len(trouves) == 3:
                    break
            if trouves:
                etat, phrase = "trouvé", " || ".join(trouves)
            time.sleep(0.6)
        res.append([l["id"], l["article"], titre, etat, phrase])
    with open(f"{SORTIE}/reperes_lus.csv", "w", newline="", encoding="utf8") as f:
        w = csv.writer(f)
        w.writerow(["id", "article", "titre", "etat", "phrases"])
        w.writerows(res)
    j["etats"] = {e: sum(r[3] == e for r in res) for e in {r[3] for r in res}}


def coder_relief(h):
    """Altitude en mètres vers 0-255 : 128 au niveau de la mer, racine carrée pour garder du détail près des côtes."""
    import numpy as np
    return np.clip(np.where(h >= 0, 128 + 127 * np.sqrt(np.clip(h, 0, 8000) / 8000), 128 - 128 * np.sqrt(np.clip(-h, 0, 8000) / 8000)), 0, 255).astype("uint8")


def pentes(h, lat, pas_km_lat, pas_deg_lon):
    """Pente vers l'est et vers le nord, codée 0-255 autour de 128 (128 = plat, racine carrée)."""
    import numpy as np
    est = np.gradient(h, axis=1) / (pas_deg_lon * 111320 * np.maximum(np.cos(np.radians(lat)), 0.05))[:, None]
    nord = -np.gradient(h, axis=0) / (pas_km_lat * 1000)
    f = lambda p: np.clip(128 + 127 * np.sign(p) * np.sqrt(np.clip(np.abs(p), 0, 0.5) / 0.5), 0, 255).astype("uint8")
    return f(est), f(nord)


@source
def relief_fin(j):
    """Relief d'aujourd'hui très fin pour les gros plans du film (ETOPO 2022, NOAA, CC0), et relief ancien en pleine définition."""
    import netCDF4
    import numpy as np
    import rasterio
    from PIL import Image
    verifier_licence("etopo2022", "CC0-1.0, fiche gov.noaa.ngdc.mgg.dem:etopo_2022", j)
    chemin = f"{BRUT}/etopo.tif"
    for u in ("https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif", "https://www.ngdc.noaa.gov/thredds/fileServer/global/ETOPO2022/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif"):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=EN_TETE), timeout=1800) as r, open(chemin, "wb") as f:
                while b := r.read(1 << 22):
                    f.write(b)
            break
        except Exception as e:
            j["adresse refusée"] = f"{u} : {e}"[:200]
    with rasterio.open(chemin) as d:
        a = d.read(1).astype("float32")
        j["taille"], j["bornes"] = list(a.shape), list(d.bounds)
    os.makedirs(f"{SORTIE}/fresque", exist_ok=True)
    H, L = a.shape
    # Toute la Terre
    g = np.asarray(Image.fromarray(a).resize((4096, 2048), Image.BOX))
    lat = 90 - (np.arange(2048) + 0.5) * 180 / 2048
    e, n = pentes(g, lat, 180 / 2048 * 111.32, 360 / 4096)
    Image.fromarray(coder_relief(g)).save(f"{SORTIE}/fresque/terre-altitude.webp", quality=88, method=6)
    Image.fromarray(e).save(f"{SORTIE}/fresque/terre-pente-est.webp", quality=78, method=6)
    Image.fromarray(n).save(f"{SORTIE}/fresque/terre-pente-nord.webp", quality=78, method=6)
    # Une image de détail par gros plan : altitude, pente est et pente nord, l'une sous l'autre
    par = H / 180
    for la, lo, t in json.load(open("gros_plans.json")):
        dlat, dlon = t, min(360, t / max(0.35, np.cos(np.radians(la))))
        h0 = max(-90, min(90 - dlat, la - dlat / 2)); y0 = round((90 - h0 - dlat) * par); y1 = round((90 - h0) * par)
        xs = (np.arange(round((lo - dlon / 2 + 180) * par), round((lo + dlon / 2 + 180) * par))) % L
        p = np.asarray(Image.fromarray(a[y0:y1][:, xs]).resize((1024, 1024), Image.BOX))
        la2 = h0 + dlat - (np.arange(1024) + 0.5) * dlat / 1024
        e, n = pentes(p, la2, dlat / 1024 * 111.32, dlon / 1024)
        Image.fromarray(np.vstack([coder_relief(p), e, n])).save(f"{SORTIE}/fresque/gros_{la}_{lo}_{t}.webp", quality=76, method=6)
        j.setdefault("gros_plans", []).append([la, lo, t, round(float(h0), 3), round(float(lo - dlon / 2), 3), round(float(dlat), 3), round(float(dlon), 3)])
    # Le relief ancien, sans réduction
    z = zipfile.ZipFile(io.BytesIO(lire(next(f["links"]["self"] for f in lire_json("https://zenodo.org/api/records/5460860")["files"] if "6minX6min" in f["key"] and f["key"].endswith(".zip")), attente=1800)))
    voulus = [540, 500, 470, 440, 400, 375, 340, 320, 300, 270, 250, 230, 200, 170, 150, 130, 95, 65]
    dispo = {int(re.search(r"_(\d+)Ma", n)[1]): n for n in z.namelist() if n.endswith(".nc") and "__MACOSX" not in n and "/._" not in n and re.search(r"_(\d+)Ma", n)}
    j["ages_disponibles"] = sorted(dispo)
    for v in voulus:
        k = min(dispo, key=lambda x: abs(x - v))
        d = netCDF4.Dataset("m", memory=z.read(dispo[k]))
        nom = next(x for x in d.variables if d.variables[x].ndim == 2)
        h = np.asarray(d.variables[nom][:], dtype="float32")
        la1 = np.asarray(d.variables[next(x for x in d.variables if x.lower().startswith("lat") or x == "y")][:])
        h = (h[::-1] if la1[0] < la1[-1] else h)[:1800, :3600]
        lat = 90 - (np.arange(1800) + 0.5) * 0.1
        e, n = pentes(h, lat, 11.132, 0.1)
        T = (2880, 1440)
        Image.fromarray(np.vstack([np.asarray(Image.fromarray(x).resize(T, Image.BICUBIC)) for x in (coder_relief(h), e, n)])).save(f"{SORTIE}/fresque/ancien_{k}.webp", quality=78, method=6)
    j["poids"] = {f: os.path.getsize(f"{SORTIE}/fresque/{f}") for f in sorted(os.listdir(f"{SORTIE}/fresque"))}


def interroger(q: str, j: dict, nom: str, essais: int = 3) -> list:
    """Une question à Wikidata : le service officiel d'abord, QLever ensuite. Rend des lignes, sans l'adresse des éléments."""
    import csv
    tete = """PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX psv: <http://www.wikidata.org/prop/statement/value/>
PREFIX psn: <http://www.wikidata.org/prop/statement/value-normalized/>
PREFIX pq: <http://www.wikidata.org/prop/qualifier/>
PREFIX wikibase: <http://wikiba.se/ontology#>
"""
    erreurs = []
    for i in range(essais):
        for service, texte in (("https://query.wikidata.org/sparql", q), ("https://qlever.dev/api/wikidata", tete + re.sub(r"hint:\S+ hint:\S+ \S+ \.", "", q))):
            time.sleep(12 + 30 * i)
            try:
                r = urllib.request.Request(service, data=urllib.parse.urlencode({"query": texte}).encode(), headers={"Accept": "text/csv", "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "projet-etudiant-fresque/1.1 (https://krislkn.github.io)"})
                c = urllib.request.urlopen(r, timeout=300).read().decode("utf8", "replace")
                if "Exception" in c[-4000:]:
                    raise RuntimeError("réponse coupée")
                l = list(csv.reader(io.StringIO(c.replace("http://www.wikidata.org/entity/", "").replace("http://www.wikidata.org/prop/direct/", ""))))
                j.setdefault("demandes", {})[nom] = {"service": service.split("/")[2], "lignes": len(l) - 1, "essai": i + 1}
                return l[1:]
            except Exception as e:
                erreurs.append(f"{service.split('/')[2]} : {str(e)[:140]}")
                if "429" in str(e):
                    time.sleep(60)
    j.setdefault("demandes", {})[nom] = {"erreurs": erreurs}
    return []


@source
def faits(j):
    """Les faits de culture générale : 45 propriétés de tous les éléments de Wikidata présents dans 40 langues ou plus (CC0)."""
    import gzip
    S = "hint:Query hint:optimizer \"None\" . ?x wikibase:sitelinks ?n . hint:Prior hint:rangeSafe true . FILTER(?n >= 40) "
    con = duckdb.connect()

    def ranger(nom, colonnes, lignes):
        lignes = [tuple(l) for l in lignes if len(l) == len(colonnes)]
        if not lignes:
            return
        import pyarrow as pa
        con.register("t", pa.table({c: [l[i] for l in lignes] for i, c in enumerate(colonnes)}))
        con.execute(f"copy (select distinct * from t) to '{SORTIE}/faits_{nom}.parquet' (format parquet, compression zstd, compression_level 19)")
        con.unregister("t")
        j[f"faits_{nom}"] = len(lignes)

    liste = interroger("SELECT ?x ?n WHERE { " + S + "}", j, "liste")
    ranger("liste", ["x", "n"], liste)
    sujets = {l[0] for l in liste}

    groupes = ["P31", "P279", "P17 P30 P36", "P131 P276 P195", "P361 P47 P1376 P38 P37", "P625", "P19 P20 P27", "P21 P106", "P22 P25 P26 P40", "P800 P112 P61 P189", "P170 P50 P86 P57 P84", "P136 P175 P641 P710", "P403 P610 P206 P138 P397 P398", "P246 P1086 P474 P1346 P828", "P1001 P1308 P1435 P85"]
    lignes = []
    for g in groupes:
        r = interroger("SELECT ?x ?p ?v WHERE { " + S + "VALUES ?p { " + " ".join("wdt:" + x for x in g.split()) + " } ?x ?p ?v }", j, g)
        if not r and len(g.split()) > 1:
            for x in g.split():
                r += interroger("SELECT ?x ?p ?v WHERE { " + S + f"VALUES ?p {{ wdt:{x} }} ?x ?p ?v }}", j, x, 2)
        lignes += r
        ranger("liens", ["x", "p", "v"], lignes)

    dates = []
    for g in ("P569 P570", "P571 P576", "P577 P575 P1619", "P580 P582 P585"):
        for x in g.split():
            dates += [[a, x, *b] for a, *b in interroger("SELECT ?x ?v ?pr ?c WHERE { " + S + f"?x p:{x} ?s . ?s a wikibase:BestRank ; psv:{x} ?w . ?w wikibase:timeValue ?v ; wikibase:timePrecision ?pr ; wikibase:timeCalendarModel ?c }}", j, x)]
        ranger("dates", ["x", "p", "date", "precision", "calendrier"], dates)

    nombres = []
    for x in ("P2048", "P2044", "P2043", "P2046", "P2386", "P2120", "P2067", "P2250", "P2052", "P2054", "P2101", "P2102", "P2146", "P2583", "P4214", "P3063", "P1128", "P1110"):
        nombres += [[a, x, *b] for a, *b in interroger("SELECT ?x ?v ?u WHERE { " + S + f"?x p:{x} ?s . ?s a wikibase:BestRank ; psn:{x} ?w . ?w wikibase:quantityAmount ?v ; wikibase:quantityUnit ?u }}", j, x, 2)]
        ranger("nombres", ["x", "p", "valeur", "unite"], nombres)

    ranger("population", ["x", "valeur", "date"], interroger("SELECT ?x ?v ?d WHERE { " + S + "?x p:P1082 ?s . ?s a wikibase:BestRank ; ps:P1082 ?v . OPTIONAL { ?s pq:P585 ?d } }", j, "population"))
    ranger("postes", ["x", "poste", "debut", "fin"], interroger("SELECT ?x ?v ?d ?f WHERE { " + S + "?x p:P39 ?s . ?s ps:P39 ?v . OPTIONAL { ?s pq:P580 ?d } OPTIONAL { ?s pq:P582 ?f } }", j, "postes"))
    ranger("juridictions", ["poste", "v"], interroger("SELECT DISTINCT ?p ?v WHERE { " + S + "?x p:P39/ps:P39 ?p . ?p wdt:P1001 ?v }", j, "juridictions"))
    dirigeants = []
    for x in ("P35", "P6"):
        dirigeants += [[a, x, *b] for a, *b in interroger("SELECT ?x ?v ?d ?f WHERE { " + S + f"?x p:{x} ?s . ?s ps:{x} ?v . OPTIONAL {{ ?s pq:P580 ?d }} OPTIONAL {{ ?s pq:P582 ?f }} }}", j, x)]
    ranger("dirigeants", ["x", "p", "personne", "debut", "fin"], dirigeants)
    prix = "Q38104 Q44585 Q80061 Q37922 Q35637 Q47170 Q28835 Q166177 Q179808 Q102427 Q103360 Q103916 Q103618"
    ranger("prix", ["x", "prix", "date"], interroger("SELECT ?x ?v ?d WHERE { VALUES ?v { " + " ".join("wd:" + x for x in prix.split()) + " } ?x p:P166 ?s . ?s ps:P166 ?v . OPTIONAL { ?s pq:P585 ?d } }", j, "prix"))
    ranger("vainqueurs", ["x", "vainqueur"], interroger("SELECT ?x ?v WHERE { ?x wikibase:sitelinks ?n ; wdt:P1346 ?v . FILTER(?n >= 25) }", j, "vainqueurs"))
    ranger("patrimoine", ["x", "n", "point", "pays", "debut"], interroger("SELECT ?x ?n ?point ?pays ?debut WHERE { ?x wdt:P1435 wd:Q9259 ; wikibase:sitelinks ?n . OPTIONAL { ?x wdt:P625 ?point } OPTIONAL { ?x wdt:P17 ?pays } OPTIONAL { ?x wdt:P571 ?debut } }", j, "patrimoine"))
    ranger("iso", ["x", "code", "trois"], interroger("SELECT ?x ?c ?t WHERE { ?x wdt:P297 ?c . OPTIONAL { ?x wdt:P298 ?t } }", j, "iso"))

    # Les noms : français, anglais, surnoms, description, titre des articles
    ecarter = {"Q4167836", "Q11266439", "Q4167410", "Q13406463", "Q577", "Q3186692", "Q14795564", "Q15184295", "Q47150325", "Q36330215", "Q17442446", "Q21286738", "Q19842659", "Q20010800", "Q11753321", "Q24046192", "Q56876519", "Q59541917"}
    nature = {}
    for x, p, v in lignes:
        if p == "P31":
            nature.setdefault(x, set()).add(v)
    sujets = {x for x in sujets if not nature.get(x, set()) & ecarter}
    valeurs = set()
    for f in ("liens", "postes", "juridictions", "dirigeants", "prix", "vainqueurs", "patrimoine"):
        try:
            for l in con.execute(f"select * from '{SORTIE}/faits_{f}.parquet'").fetchall():
                valeurs |= {v for v in l if v and re.fullmatch(r"Q\d+", v)}
        except Exception as e:
            j[f"relire {f}"] = str(e)[:120]
    valeurs -= {v for v in valeurs if nature.get(v, set()) & ecarter}
    j["sujets"], j["valeurs"] = len(sujets), len(valeurs - sujets)

    def noms(ids, complet):
        sortie, ids = [], sorted(ids, key=lambda q: int(q[1:]))
        for i in range(0, len(ids), 50):
            u = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "maxlag": 5, "ids": "|".join(ids[i : i + 50]), "props": "labels|aliases|descriptions|sitelinks" if complet else "labels", "languages": "fr|en|mul", **({"sitefilter": "frwiki|enwiki"} if complet else {})})
            for essai in range(6):
                try:
                    r = urllib.request.urlopen(urllib.request.Request(u, headers={"Accept-Encoding": "gzip", "User-Agent": "projet-etudiant-fresque/1.1 (https://krislkn.github.io)"}), timeout=120)
                    c = r.read()
                    d = json.loads(gzip.decompress(c) if r.headers.get("Content-Encoding") == "gzip" else c)
                    if "entities" not in d:
                        raise RuntimeError(str(d)[:200])
                    for q, e in d["entities"].items():
                        l, al, de, si = e.get("labels", {}), e.get("aliases", {}), e.get("descriptions", {}), e.get("sitelinks", {})
                        t = lambda x, k: x.get(k, {}).get("value", "")
                        a = lambda k: "|".join(y["value"].replace("|", "/") for y in al.get(k, [])[:14])
                        sortie.append((q, t(l, "fr"), t(l, "en"), t(l, "mul"), a("fr"), a("en"), t(de, "fr"), t(de, "en"), si.get("frwiki", {}).get("title", ""), si.get("enwiki", {}).get("title", "")))
                    break
                except Exception as e:
                    j["dernière erreur de noms"] = str(e)[:200]
                    time.sleep(8 * (essai + 1))
            time.sleep(0.25)
            if i % 5000 == 0:
                print("noms", i, "sur", len(ids), flush=True)
                ranger("noms_sujets" if complet else "noms_valeurs", ["x", "fr", "en", "mul", "autres_fr", "autres_en", "description_fr", "description_en", "wp_fr", "wp_en"], sortie)
        ranger("noms_sujets" if complet else "noms_valeurs", ["x", "fr", "en", "mul", "autres_fr", "autres_en", "description_fr", "description_en", "wp_fr", "wp_en"], sortie)

    noms(sujets, True)
    noms(valeurs - sujets, False)


@source
def noms_etats(j):
    """Le nom français des États de Cliopatria, par leur article de Wikipédia (Wikidata, CC0)."""
    import csv
    z = zipfile.ZipFile(f"{SORTIE}/frontieres_cliopatria.zip")
    i = zipfile.ZipFile(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith("cliopatria.geojson.zip")))))
    d = json.loads(i.read(next(n for n in i.namelist() if n.endswith(".geojson") and "__MACOSX" not in n)))
    titres = sorted({f["properties"]["Wikipedia"].strip() for f in d["features"] if (f["properties"]["Wikipedia"] or "").strip()})
    titres = sorted({t for x in titres for t in ([x] if "|" not in x else x.split("|")) if t})
    j["titres"] = len(titres)
    en_tete = {"User-Agent": "projet-etudiant-fresque/1.1 (https://krislkn.github.io)"}
    lignes, qids = [], {}
    for k in range(0, len(titres), 40):
        lot = [t.split("#")[0] for t in titres[k : k + 40]]
        r = lire_json("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "pageprops", "ppprop": "wikibase_item", "titles": "|".join(dict.fromkeys(lot))}), en_tete=en_tete).get("query", {})
        vers = {t: t for t in lot}
        for cle in ("normalized", "redirects"):
            m = {x["from"]: x["to"] for x in r.get(cle, [])}
            vers = {a: m.get(b, b) for a, b in vers.items()}
        ids = {p.get("title"): p.get("pageprops", {}).get("wikibase_item") for p in r.get("pages", {}).values()}
        for t, court in zip(titres[k : k + 40], lot):
            qids[t] = (vers.get(court), ids.get(vers.get(court)))
        time.sleep(0.6)
    tous, fiches = sorted({q for _, q in qids.values() if q}), {}
    for k in range(0, len(tous), 50):
        fiches |= lire_json("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(tous[k : k + 50]), "props": "labels|sitelinks|descriptions", "languages": "fr|en|mul", "sitefilter": "frwiki|enwiki"}), en_tete=en_tete).get("entities", {})
        time.sleep(0.6)
    for t, (article, q) in qids.items():
        e = fiches.get(q or "", {})
        v = lambda x, k: e.get(x, {}).get(k, {}).get("value", "")
        lignes.append([t, article or "", q or "", v("labels", "fr") or v("labels", "mul"), v("labels", "en"), e.get("sitelinks", {}).get("frwiki", {}).get("title", ""), v("descriptions", "fr")])
    t = io.StringIO()
    csv.writer(t).writerows([["titre", "article", "element", "nom_fr", "nom_en", "article_fr", "description_fr"], *lignes])
    garder("etats_noms.csv", t.getvalue().encode(), j)
    j["trouvés en français"] = sum(1 for l in lignes if l[3])


@source
def villes_anciennes(j):
    """La population des villes depuis 3700 av. J.-C. (Reba, Reitsma et Seto). Les fichiers des auteurs sont sur Figshare, la fiche de la NASA donne les conditions."""
    fiche = lire_json("https://cmr.earthdata.nasa.gov/search/concepts/C1527281913-SEDAC.umm_json")
    j["conditions"] = {k: fiche.get(k) for k in ("UseConstraints", "AccessConstraints", "ShortName", "Version", "DOI")}
    j["adresses"] = [u.get("URL") for u in fiche.get("RelatedUrls", [])][:30]
    texte = json.dumps(fiche.get("UseConstraints") or "")
    verifier_licence("villes_anciennes", "CC BY 4.0" if re.search(r"licenses/by/4\.0|Attribution 4\.0", texte) else texte[:200], j)
    for a in (2059494, 2059497, 2059500):
        for x in lire_json(f"https://api.figshare.com/v2/articles/{a}")["files"]:
            garder("villes_" + x["name"], lire(x["download_url"]), j)


@source
def population_ancienne(j):
    """Combien de personnes par endroit depuis 10 000 av. J.-C. (HYDE 3.2.1, Klein Goldewijk) : on lit la licence, puis la liste des fichiers."""
    for nom, base, doi in (("hyde", "https://phys-techsciences.datastations.nl", "doi:10.17026/DANS-25G-GEZ3"), ("anthromes", "https://dataverse.harvard.edu", "doi:10.7910/DVN/G0QDNQ"), ("villes_europe", "https://ssh.datastations.nl", "doi:10.17026/DANS-XZY-U62Q")):
        try:
            v = lire_json(f"{base}/api/datasets/:persistentId/?persistentId={doi}")["data"]["latestVersion"]
            lic = v.get("license") or v.get("termsOfUse") or ""
            j[nom] = {"licence": lic, "conditions": str(v.get("termsOfUse"))[:300], "demande": v.get("fileAccessRequest"), "fichiers": [(f.get("directoryLabel", ""), f["dataFile"]["filename"], f["dataFile"].get("filesize"), f["dataFile"]["id"], f.get("restricted")) for f in v["files"]][:400]}
        except Exception as e:
            j[nom] = str(e)[:300]


@source
def essai_questions(j):
    """Pose les 218 questions du jeu d'essai au moteur du site, en français puis en anglais, avec Wikidata et Wikipédia en direct."""
    import subprocess
    r = subprocess.run(["node", "essai/outils/essai-questions.mjs", SORTIE], capture_output=True, text=True, timeout=3000)
    j["resultat"] = (r.stdout + r.stderr)[-900:]


def nommer(ids, j, sortie):
    """Nom, description et article, en français et en anglais, d'une liste d'éléments de Wikidata."""
    import gzip
    con = duckdb.connect()
    ids = sorted((x for x in ids if re.fullmatch(r"Q\d+", x or "")), key=lambda q: int(q[1:]))
    j["a_nommer"] = len(ids)
    lignes, rates = [], 0

    def un(lot):
        u = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(lot), "props": "labels|descriptions|sitelinks", "languages": "fr|en|mul", "sitefilter": "frwiki|enwiki"})
        for essai in range(7):
            try:
                r = urllib.request.urlopen(urllib.request.Request(u, headers={"Accept-Encoding": "gzip", "User-Agent": "projet-etudiant-fresque/1.1 (https://krislkn.github.io)"}), timeout=60)
                c = r.read()
                d = json.loads(gzip.decompress(c) if r.headers.get("Content-Encoding") == "gzip" else c)
                if "entities" in d:
                    v = lambda e, k, l: e.get(k, {}).get(l, {}).get("value", "")
                    return [(q, v(e, "labels", "fr"), v(e, "labels", "en"), v(e, "labels", "mul"), "", "", v(e, "descriptions", "fr"), v(e, "descriptions", "en"), e.get("sitelinks", {}).get("frwiki", {}).get("title", ""), e.get("sitelinks", {}).get("enwiki", {}).get("title", "")) for q, e in d["entities"].items()]
                j["reponse"] = str(d)[:200]
            except Exception as e:
                j["dernière erreur"] = str(e)[:200]
            time.sleep(3 * (essai + 1))
        return []

    with ThreadPoolExecutor(2) as ex:
        for k, l in enumerate(ex.map(un, [ids[i : i + 50] for i in range(0, len(ids), 50)])):
            lignes += l
            rates += not l
            if k % 50 == 0:
                print("noms", k * 50, "sur", len(ids), "ratés", rates, flush=True)
    import pyarrow as pa
    c = ["x", "fr", "en", "mul", "autres_fr", "autres_en", "description_fr", "description_en", "wp_fr", "wp_en"]
    con.register("n", pa.table({k: [l[i] for l in lignes] for i, k in enumerate(c)}))
    con.execute(f"copy n to '{SORTIE}/{sortie}.parquet' (format parquet, compression zstd, compression_level 19)")
    j["nommes"], j["lots_rates"] = len(lignes), rates



@source
def noms_utiles(j):
    """Nom, description et article, en français et en anglais, des seuls éléments montrés par le site : personnes, événements, monuments et leurs lieux (Wikidata, CC0)."""
    con = duckdb.connect()
    t = lambda n: f"'{SORTIE}/{n}.parquet'"
    ids = {r[0] for r in con.execute(f"""select x from {t('wd_personnes')} union select lieu from {t('wd_personnes')} where lieu is not null
        union select x from {t('wd_evenements')} where coalesce(date, debut, fin) is not null union select x from {t('wd_oeuvres')} where point is not null and date is not null union select x from {t('faits_patrimoine')} where n::int >= 30""").fetchall()}
    con.execute("create table i (x varchar)")
    con.executemany("insert into i values (?)", [(x,) for x in ids])
    ids |= {r[0] for r in con.execute(f"select v from {t('faits_liens')} where p in ('P276', 'P17', 'P131') and x in (select x from {t('wd_evenements')})").fetchall()}
    nommer(ids, j, "faits_noms_sujets")

@source
def villes_europe(j):
    """Population des villes d'Europe de 700 à 2000 (Buringh, DANS, CC0)."""
    base = "https://ssh.datastations.nl"
    v = lire_json(f"{base}/api/datasets/:persistentId/?persistentId=doi:10.17026/DANS-XZY-U62Q")["data"]["latestVersion"]
    verifier_licence("villes_europe", v["license"]["name"], j)
    f = next(f for f in v["files"] if f["dataFile"]["filename"].endswith(".tab"))
    garder("villes_europe.tab", lire(f"{base}/api/access/datafile/{f['dataFile']['id']}", attente=600), j)


def interroger(j):
    """Une fonction qui pose une question à Wikidata : QLever d'abord, puis le service officiel, sans se presser."""
    import csv
    tete = """PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX psv: <http://www.wikidata.org/prop/statement/value/>
PREFIX pq: <http://www.wikidata.org/prop/qualifier/>
PREFIX wikibase: <http://wikiba.se/ontology#>
"""

    def demander(q, nom, essais=3):
        erreurs = []
        for i in range(essais):
            for service in ("https://qlever.dev/api/wikidata", "https://query.wikidata.org/sparql"):
                time.sleep(4 + 20 * i if "qlever" in service else 10 + 20 * i)
                try:
                    r = urllib.request.Request(service, data=urllib.parse.urlencode({"query": tete + q}).encode(), headers={"Accept": "text/csv", "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "projet-etudiant-fresque/1.1 (https://krislkn.github.io)"})
                    c = urllib.request.urlopen(r, timeout=300).read().decode("utf8", "replace")
                    if "Exception" in c[-4000:]:
                        raise RuntimeError("réponse coupée")
                    l = list(csv.reader(io.StringIO(c.replace("http://www.wikidata.org/entity/", "").replace("http://www.wikidata.org/prop/direct/", ""))))
                    j.setdefault("demandes", {})[nom] = {"service": service.split("/")[2], "lignes": len(l) - 1}
                    print(nom, service.split("/")[2], len(l) - 1, flush=True)
                    return l[1:]
                except Exception as e:
                    corps = e.read().decode("utf8", "replace")[:300] if hasattr(e, "read") else ""
                    erreurs.append(f"{service.split('/')[2]} : {str(e)[:120]} {corps}")
        j.setdefault("demandes", {})[nom] = {"erreurs": erreurs[:4]}
        print(nom, erreurs[:2], flush=True)
        return []

    return demander


@source
def histoire_pays(j):
    """L'histoire propre à chaque pays : guerres, révolutions, traités, catastrophes, périodes et États disparus présents dans 6 langues ou plus, et tous ceux qui ont dirigé (Wikidata, CC0)."""
    con = duckdb.connect()
    import csv
    demander = interroger(j)

    def ranger(nom, colonnes, lignes):
        import pyarrow as pa
        lignes = [tuple(l) for l in lignes if len(l) == len(colonnes)]
        if lignes:
            con.register("t", pa.table({c: [l[i] for l in lignes] for i, c in enumerate(colonnes)}))
            con.execute(f"copy (select distinct * from t) to '{SORTIE}/histoire_{nom}.parquet' (format parquet, compression zstd, compression_level 19)")
            con.unregister("t")
            j[f"histoire_{nom}"] = len(lignes)

    # 1. Les éléments, par grande famille
    familles = {"guerre": "Q198", "bataille": "Q178561", "siege": "Q188055", "conflit": "Q180684", "revolution": "Q10931", "rebellion": "Q124734", "coup": "Q45382", "traite": "Q131569", "massacre": "Q3199915", "genocide": "Q41397", "assassinat": "Q3882219", "attentat": "Q2223653", "seisme": "Q7944", "eruption": "Q7692360", "inondation": "Q8068", "famine": "Q168247", "epidemie": "Q44512", "catastrophe": "Q3839081", "naturelle": "Q8065", "independance": "Q1464916", "referendum": "Q43109", "constitution": "Q7755", "manifestation": "Q273120", "expedition": "Q2401485", "periode": "Q11514315", "historique": "Q13418847", "annexion": "Q194465", "exposition": "Q172754", "jeux": "Q5389", "etat": "Q3024240", "royaume": "Q417175", "empire": "Q48349", "dynastie": "Q164950", "colonie": "Q133156", "operation": "Q645883", "crise": "Q1140229", "ere": "Q6428674", "unification": "Q1229765", "incident": "Q18669875"}
    elements = {}
    for f, q in familles.items():
        for x, n in demander(f"SELECT DISTINCT ?x ?n WHERE {{ ?x wdt:P31/wdt:P279* wd:{q} . ?x wikibase:sitelinks ?n . FILTER(?n >= 6) }}", f):
            elements.setdefault(x, [n, set()])[1].add(f)
    ranger("elements", ["x", "n", "familles"], [(x, n, " ".join(sorted(f))) for x, (n, f) in elements.items()])

    # 2. Qui dirige : les postes de chef d'État ou de gouvernement, puis tous ceux qui les ont tenus
    postes = demander("SELECT DISTINCT ?o ?v WHERE { VALUES ?r { wd:Q48352 wd:Q2285706 wd:Q116 } ?o wdt:P279* ?r . { ?o wdt:P1001 ?v } UNION { ?o wdt:P17 ?v } }", "postes")
    postes += demander("SELECT DISTINCT ?o ?v WHERE { { ?v wdt:P1906 ?o } UNION { ?v wdt:P1313 ?o } ?v wdt:P31/wdt:P279* wd:Q7275 }", "postes_des_etats")
    ranger("postes", ["poste", "etat"], postes)
    ids = sorted({p[0] for p in postes if re.fullmatch(r"Q\d+", p[0])})
    mandats = []
    for i in range(0, len(ids), 400):
        mandats += demander("SELECT ?x ?o ?d ?f ?n WHERE { VALUES ?o { " + " ".join("wd:" + x for x in ids[i : i + 400]) + " } ?s ps:P39 ?o . ?x p:P39 ?s . ?x wikibase:sitelinks ?n . FILTER(?n >= 3) OPTIONAL { ?s pq:P580 ?d } OPTIONAL { ?s pq:P582 ?f } }", f"mandats_{i}")
    ranger("mandats", ["x", "poste", "debut", "fin", "n"], mandats)
    chefs = []
    for q in ("P35", "P6"):
        chefs += [[a, q, *b] for a, *b in demander(f"SELECT ?v ?x ?d ?f ?n WHERE {{ ?v wdt:P31/wdt:P279* wd:Q7275 . ?v p:{q} ?s . ?s ps:{q} ?x . ?x wikibase:sitelinks ?n . OPTIONAL {{ ?s pq:P580 ?d }} OPTIONAL {{ ?s pq:P582 ?f }} }}", q)]
    ranger("chefs", ["etat", "p", "x", "debut", "fin", "n"], chefs)
    etats = {p[1] for p in postes} | {c[0] for c in chefs}

    # 3. Dates, lieux et liens de tout cela
    tous = sorted(x for x in set(elements) | etats if re.fullmatch(r"Q\d+", x))
    dates, liens, points = [], [], []
    for i in range(0, len(tous), 2500):
        V = " ".join("wd:" + x for x in tous[i : i + 2500])
        for q in ("P585", "P580", "P582", "P571", "P576"):
            dates += [[a, q, *b] for a, *b in demander(f"SELECT ?x ?v ?pr WHERE {{ VALUES ?x {{ {V} }} ?x p:{q} ?s . ?s wikibase:rank ?r . FILTER(?r != wikibase:DeprecatedRank) ?s psv:{q} ?w . ?w wikibase:timeValue ?v ; wikibase:timePrecision ?pr }}", f"{q}_{i}")]
        liens += demander(f"SELECT ?x ?p ?v WHERE {{ VALUES ?x {{ {V} }} VALUES ?p {{ wdt:P17 wdt:P276 wdt:P131 wdt:P36 wdt:P31 wdt:P710 wdt:P1366 wdt:P1365 wdt:P361 }} ?x ?p ?v }}", f"liens_{i}")
        ranger("dates", ["x", "p", "date", "precision"], dates)
        ranger("liens", ["x", "p", "v"], liens)
    lieux = sorted({x for x in set(tous) | {l[2] for l in liens if l[1] in ("P276", "P131", "P36", "P17")} if re.fullmatch(r"Q\d+", x)})
    for i in range(0, len(lieux), 4000):
        points += demander("SELECT ?x ?v WHERE { VALUES ?x { " + " ".join("wd:" + x for x in lieux[i : i + 4000]) + " } ?x wdt:P625 ?v }", f"points_{i}")
    ranger("points", ["x", "point"], points)

    # 4. Les noms
    nommer(set(tous) | {m[0] for m in mandats} | {m[1] for m in mandats} | {c[2] for c in chefs} | {l[2] for l in liens if l[1] in ("P276", "P36")}, j, "histoire_noms")


@source
def dirigeants(j):
    """Ce qui manquait à histoire_pays : tous les postes de chef d'État, de monarque et de chef de gouvernement, et ceux qui les ont tenus (Wikidata, CC0)."""
    import pyarrow as pa
    con = duckdb.connect()
    demander = interroger(j)
    t = lambda n: f"'{SORTIE}/histoire_{n}.parquet'"
    lu = lambda q: [r[0] for r in con.execute(q).fetchall()]

    def ranger(nom, colonnes, lignes):
        lignes = [tuple(l) for l in lignes if len(l) == len(colonnes)]
        if lignes:
            con.register("t", pa.table({c: [l[i] for l in lignes] for i, c in enumerate(colonnes)}))
            con.execute(f"copy (select distinct * from t) to '{SORTIE}/histoire_{nom}.parquet' (format parquet, compression zstd, compression_level 19)")
            con.unregister("t")
            j[nom] = len(lignes)

    genres = {}
    for n, q in {"etat": "Q48352", "gouvernement": "Q2285706", "monarque": "Q116"}.items():
        for l in demander(f"SELECT DISTINCT ?o WHERE {{ ?o wdt:P279+ wd:{q} }}", n) or demander(f"SELECT DISTINCT ?o WHERE {{ {{ ?o wdt:P279 wd:{q} }} UNION {{ ?o wdt:P279/wdt:P279 wd:{q} }} UNION {{ ?o wdt:P279/wdt:P279/wdt:P279 wd:{q} }} }}", n + "_proche"):
            genres.setdefault(l[0], set()).add(n)
    ranger("genres", ["poste", "genres"], [(o, " ".join(sorted(g))) for o, g in genres.items()])
    ids = sorted((o for o in genres if re.fullmatch(r"Q\d+", o)), key=lambda q: int(q[1:]))
    j["postes"] = len(ids)
    postes, mandats = [], []
    deja = set(lu(f"select distinct poste from {t('postes')}"))
    for i in range(0, len(ids), 700):
        V = " ".join("wd:" + x for x in ids[i : i + 700])
        postes += demander(f"SELECT ?o ?p ?v WHERE {{ VALUES ?o {{ {V} }} VALUES ?p {{ wdt:P1001 wdt:P17 wdt:P2389 }} ?o ?p ?v }}", f"etats_{i}")
        postes += [[o, "de", v] for o, v in demander(f"SELECT ?o ?v WHERE {{ VALUES ?o {{ {V} }} {{ ?v wdt:P1906 ?o }} UNION {{ ?v wdt:P1313 ?o }} }}", f"inverse_{i}")]
        ranger("postes2", ["poste", "p", "etat"], postes)
        N = [x for x in ids[i : i + 700] if x not in deja]
        if N:
            mandats += demander("SELECT ?x ?o ?d ?f ?n WHERE { VALUES ?o { " + " ".join("wd:" + x for x in N) + " } ?s ps:P39 ?o . ?x p:P39 ?s . ?x wikibase:sitelinks ?n . FILTER(?n >= 3) OPTIONAL { ?s pq:P580 ?d } OPTIONAL { ?s pq:P582 ?f } }", f"mandats_{i}")
            ranger("mandats2", ["x", "poste", "debut", "fin", "n"], mandats)
    # Ceux notés seulement « roi » ou « président », avec le pays à côté
    precis = []
    for o in ("Q12097", "Q116", "Q39018", "Q30461", "Q43292", "Q166382", "Q181888", "Q37110", "Q14212", "Q48352", "Q2285706", "Q1097498", "Q2304859", "Q16511993", "Q2472587"):
        precis += demander(f"SELECT ?x ?o ?v ?d ?f ?n WHERE {{ VALUES ?o {{ wd:{o} }} ?s ps:P39 ?o . ?x p:P39 ?s . VALUES ?q {{ pq:P642 pq:P1001 pq:P17 pq:P2389 }} ?s ?q ?v . ?x wikibase:sitelinks ?n . FILTER(?n >= 3) OPTIONAL {{ ?s pq:P580 ?d }} OPTIONAL {{ ?s pq:P582 ?f }} }}", f"precis_{o}")
        ranger("precis", ["x", "poste", "etat", "debut", "fin", "n"], precis)

    etats = {p[2] for p in postes} | {p[2] for p in precis}
    connus = set(lu(f"select distinct x from {t('dates')} union select distinct x from {t('liens')}"))
    tous = sorted(x for x in etats - connus if re.fullmatch(r"Q\d+", x))
    j["etats_nouveaux"] = len(tous)
    dates, liens, points = [], [], []
    for i in range(0, len(tous), 2500):
        V = " ".join("wd:" + x for x in tous[i : i + 2500])
        for q in ("P571", "P576"):
            dates += [[a, q, *b] for a, *b in demander(f"SELECT ?x ?v ?pr WHERE {{ VALUES ?x {{ {V} }} ?x p:{q} ?s . ?s wikibase:rank ?r . FILTER(?r != wikibase:DeprecatedRank) ?s psv:{q} ?w . ?w wikibase:timeValue ?v ; wikibase:timePrecision ?pr }}", f"{q}_{i}")]
        liens += demander(f"SELECT ?x ?p ?v WHERE {{ VALUES ?x {{ {V} }} VALUES ?p {{ wdt:P17 wdt:P276 wdt:P131 wdt:P36 wdt:P31 }} ?x ?p ?v }}", f"liens_{i}")
        ranger("dates2", ["x", "p", "date", "precision"], dates)
        ranger("liens2", ["x", "p", "v"], liens)
    lieux = sorted({x for x in set(tous) | {l[2] for l in liens if l[1] in ("P276", "P131", "P36", "P17")} if re.fullmatch(r"Q\d+", x)} - set(lu(f"select distinct x from {t('points')}")))
    for i in range(0, len(lieux), 4000):
        points += demander("SELECT ?x ?v WHERE { VALUES ?x { " + " ".join("wd:" + x for x in lieux[i : i + 4000]) + " } ?x wdt:P625 ?v }", f"points_{i}")
    ranger("points2", ["x", "point"], points)
    noms = set(lu(f"select x from {t('noms')}"))
    nommer((set(tous) | {m[0] for m in mandats} | {m[1] for m in mandats} | {m[0] for m in precis} | {m[1] for m in precis} | {p[0] for p in postes}) - noms, j, "histoire_noms2")


@source
def petits_pays(j):
    """Les pays dont l'histoire est peu écrite : les mêmes familles d'événements, dès 2 langues au lieu de 6 (Wikidata, CC0)."""
    import pyarrow as pa
    con = duckdb.connect()
    demander = interroger(j)
    t = lambda n: f"'{SORTIE}/histoire_{n}.parquet'"
    codes = "AD AE AG BB BH BI BJ BN BS BT BW BZ CF CI CR CV DJ DM EH FJ FK FM GA GD GL GM GN GQ GS GW GY HK HN JM KI KM KN LC LI LR LS LU MC MG MH MU MV MW MZ NC NI NR OM PA PF PG PR PW SB SC SG SL SM SR SS ST SV SZ TF TG TJ TL TM TO TT VA VC VU WS ZM".split()
    iso = {c: x for x, c in con.execute(f"select x, code from '{SORTIE}/faits_iso.parquet'").fetchall()}
    familles = {"guerre": "Q198", "bataille": "Q178561", "siege": "Q188055", "conflit": "Q180684", "revolution": "Q10931", "rebellion": "Q124734", "coup": "Q45382", "traite": "Q131569", "massacre": "Q3199915", "genocide": "Q41397", "assassinat": "Q3882219", "attentat": "Q2223653", "seisme": "Q7944", "eruption": "Q7692360", "inondation": "Q8068", "famine": "Q168247", "epidemie": "Q44512", "catastrophe": "Q3839081", "naturelle": "Q8065", "independance": "Q1464916", "referendum": "Q43109", "constitution": "Q7755", "manifestation": "Q273120", "expedition": "Q2401485", "periode": "Q11514315", "historique": "Q13418847", "annexion": "Q194465", "exposition": "Q172754", "jeux": "Q5389", "etat": "Q3024240", "royaume": "Q417175", "empire": "Q48349", "dynastie": "Q164950", "colonie": "Q133156", "operation": "Q645883", "crise": "Q1140229", "ere": "Q6428674", "unification": "Q1229765", "incident": "Q18669875"}
    familles.pop("unification", None)
    noms = {q: f for f, q in familles.items()}
    connus = {r[0] for r in con.execute(f"select x from {t('elements')}").fetchall()}
    E = {}
    V = " ".join("wd:" + q for q in noms)
    L = [iso[c] for c in codes if c in iso]
    for i in range(0, len(L), 8):
        P = " ".join("wd:" + q for q in L[i : i + 8])
        for x, f, n in demander(f"SELECT DISTINCT ?x ?f ?n WHERE {{ VALUES ?p {{ {P} }} ?x wdt:P17 ?p . ?x wikibase:sitelinks ?n . FILTER(?n >= 2 && ?n < 6) ?x wdt:P31 ?c . {{ ?x wdt:P585 ?d }} UNION {{ ?x wdt:P580 ?d }} UNION {{ ?x wdt:P571 ?d }} ?c wdt:P279* ?f . VALUES ?f {{ {V} }} }}", f"petits_{i}"):
            if x not in connus:
                E.setdefault(x, [n, set()])[1].add(noms.get(f, f))

    def ranger(nom, colonnes, lignes):
        """Ajoute au complément déjà écrit par « dirigeants »."""
        f = f"{SORTIE}/histoire_{nom}2.parquet"
        lignes = [tuple(l) for l in lignes if len(l) == len(colonnes)]
        if not lignes:
            return
        con.register("t", pa.table({c: [l[i] for l in lignes] for i, c in enumerate(colonnes)}))
        con.execute("create or replace table u as select distinct * from t" + (f" union select * from '{f}'" if os.path.exists(f) else ""))
        con.execute(f"copy u to '{f}' (format parquet, compression zstd, compression_level 19)")
        con.unregister("t")
        j[nom] = len(lignes)

    f = f"{SORTIE}/histoire_elements2.parquet"
    if os.path.exists(f):
        os.remove(f)
    ranger("elements", ["x", "n", "familles"], [(x, n, " ".join(sorted(f))) for x, (n, f) in E.items()])
    tous = sorted(x for x in E if re.fullmatch(r"Q\d+", x))
    dates, liens = [], []
    for i in range(0, len(tous), 2500):
        V = " ".join("wd:" + x for x in tous[i : i + 2500])
        for q in ("P585", "P580", "P582", "P571", "P576"):
            dates += [[a, q, *b] for a, *b in demander(f"SELECT ?x ?v ?pr WHERE {{ VALUES ?x {{ {V} }} ?x p:{q} ?s . ?s wikibase:rank ?r . FILTER(?r != wikibase:DeprecatedRank) ?s psv:{q} ?w . ?w wikibase:timeValue ?v ; wikibase:timePrecision ?pr }}", f"petits_{q}_{i}")]
        liens += demander(f"SELECT ?x ?p ?v WHERE {{ VALUES ?x {{ {V} }} VALUES ?p {{ wdt:P17 wdt:P276 wdt:P131 wdt:P36 wdt:P31 wdt:P710 }} ?x ?p ?v }}", f"petits_liens_{i}")
    ranger("dates", ["x", "p", "date", "precision"], dates)
    ranger("liens", ["x", "p", "v"], liens)
    lieux = sorted({x for x in set(tous) | {l[2] for l in liens if l[1] in ("P276", "P131", "P36")} if re.fullmatch(r"Q\d+", x)} - {r[0] for r in con.execute(f"select distinct x from {t('points')}").fetchall()})
    points = []
    for i in range(0, len(lieux), 4000):
        points += demander("SELECT ?x ?v WHERE { VALUES ?x { " + " ".join("wd:" + x for x in lieux[i : i + 4000]) + " } ?x wdt:P625 ?v }", f"petits_points_{i}")
    ranger("points", ["x", "point"], points)
    nommer(set(tous), j, "histoire_noms3")


@source
def noms_dirigeants(j):
    """Les noms des dirigeants et de leurs postes (liste a-nommer.txt), puis les liens des États mal connus (Wikidata, CC0)."""
    import pyarrow as pa
    con = duckdb.connect()
    ids = [x for x in open("a-nommer.txt").read().split() if re.fullmatch(r"Q\d+", x)]
    nommer(set(ids), j, "histoire_noms2")
    demander = interroger(j)
    choix = f"(select poste from '{SORTIE}/histoire_genres.parquet' where genres like '%etat%' or genres like '%monarque%')"
    deja = {r[0] for r in con.execute(f"select distinct x from '{SORTIE}/histoire_liens.parquet'").fetchall()}
    etats = sorted({r[0] for r in con.execute(f"select distinct etat from '{SORTIE}/histoire_postes2.parquet' where poste in {choix}").fetchall()} - deja)
    j["etats"] = len(etats)
    V = " ".join("wd:" + x for x in etats[:4000] if re.fullmatch(r"Q\d+", x))
    demandes = {
        "liens3": (["x", "p", "v"], f"SELECT ?x ?p ?v WHERE {{ VALUES ?x {{ {V} }} VALUES ?p {{ wdt:P17 wdt:P276 wdt:P131 wdt:P36 wdt:P31 }} ?x ?p ?v }}"),
        "points3": (["x", "point"], f"SELECT ?x ?v WHERE {{ VALUES ?x {{ {V} }} ?x wdt:P625 ?v }}"),
    }
    for nom, (c, q) in demandes.items():
        l = [tuple(x) for x in demander(q, nom) if len(x) == len(c)]
        if l:
            con.register("t", pa.table({k: [x[i] for x in l] for i, k in enumerate(c)}))
            con.execute(f"copy (select distinct * from t) to '{SORTIE}/histoire_{nom}.parquet' (format parquet, compression zstd)")
            con.unregister("t")


@source
def verifier_naissances(j):
    """Cherche chaque date de naissance dans l'article de Wikipédia du pays : l'année doit s'y trouver, avec les mots autour."""
    import csv
    P = {c: x for x, c in duckdb.connect().execute(f"select x, code from '{SORTIE}/faits_iso.parquet'").fetchall()}
    e = {"User-Agent": "projet-etudiant-fresque/1.1 (https://krislkn.github.io)"}
    lignes = []
    for r in csv.DictReader(open("naissance-des-pays.csv", encoding="utf8")):
        if not r["an"] or r["code"] not in P:
            continue
        trouve = []
        try:
            d = lire_json(f"https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&ids={P[r['code']]}&props=sitelinks&sitefilter=frwiki|enwiki", en_tete=e)
            t = {k: v["title"] for k, v in d["entities"][P[r["code"]]]["sitelinks"].items()}
            for l in ("fr", "en"):
                if l + "wiki" not in t:
                    continue
                u = f"https://{l}.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "prop": "extracts", "explaintext": 1, "titles": t[l + "wiki"]})
                x = re.sub(r"\s+", " ", lire_json(u, en_tete=e)["query"]["pages"][0].get("extract", ""))
                for m in list(re.finditer(rf"\b{r['an']}\b", x)):
                    p = x[max(0, m.start() - 110) : m.end() + 110]
                    if re.search(r"ind[ée]pend|fond|found|unif|uni[ot]n|r[ée]publi|kingdom|royaume|roi|king|empire|trait[ée]|treaty|tsar|proclam|cr[ée]", p, re.I):
                        trouve.append(l + " : " + p)
                        break
                time.sleep(0.4)
        except Exception as x:
            trouve.append("erreur " + str(x)[:120])
        lignes.append((r["code"], r["an"], r["fr"], *(trouve + ["", ""])[:2]))
    import pyarrow as pa
    c = duckdb.connect()
    c.register("n", pa.table({k: [str(l[i]) for l in lignes] for i, k in enumerate(["code", "an", "fr", "trouve", "trouve2"])}))
    c.execute(f"copy n to '{SORTIE}/naissances_verifiees.csv' (header)")
    j["lignes"], j["sans"] = len(lignes), [l[0] for l in lignes if not l[3]]


@source
def vie(j):
    """La vie des gens : enfants par femme, durée de vie, école, ville, internet, partage des revenus. Banque mondiale (CC BY 4.0) et PNUD (CC BY 3.0 IGO)."""
    import gzip
    os.makedirs(f"{SORTIE}/vie", exist_ok=True)
    verifier_licence("Banque mondiale, World Development Indicators", "CC BY-4.0", j)
    for code in ("SP.DYN.TFRT.IN", "SP.DYN.LE00.IN", "SP.URB.TOTL.IN.ZS", "IT.NET.USER.ZS", "SI.POV.GINI"):
        lignes, page = [], 1
        while True:
            entete, corps = lire_json(f"https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&per_page=20000&page={page}")
            lignes += [[x["countryiso3code"], x["country"]["value"], int(x["date"]), x["value"]] for x in corps if x["value"] is not None]
            j[f"vie_{code}_maj"] = entete.get("lastupdated")
            if page >= entete["pages"]:
                break
            page += 1
        garder(f"vie/bm_{code}.json", json.dumps(lignes).encode(), j)
        fiche = lire_json(f"https://api.worldbank.org/v2/indicator/{code}?format=json")
        garder(f"vie/bm_{code}_fiche.json", json.dumps(fiche, ensure_ascii=False).encode(), j)
    verifier_licence("Banque mondiale, Poverty and Inequality Platform", "CC BY 4.0", j)
    garder("vie/bm_enquetes_revenus.csv", lire("https://api.worldbank.org/pip/v1/pip?country=all&year=all&fill_gaps=false&reporting_level=all&format=csv"), j)
    verifier_licence("PNUD, Rapport sur le développement humain 2026", "CC BY 3.0 IGO", j)
    garder("vie/pnud_series.csv.gz", gzip.compress(lire("https://hdr.undp.org/sites/default/files/2026_HDR/HDR26_Composite_indices_complete_time_series.csv")), j)
    garder("vie/pnud_definitions.xlsx", lire("https://hdr.undp.org/sites/default/files/2026_HDR/HDR26_Composite_indices_metadata.xlsx"), j)


@source
def relief_afrique(j):
    """Relief de l'Afrique au pas de deux minutes d'arc, soit 3,7 km (ETOPO 2022, NOAA, CC0)."""
    import numpy as np
    import rasterio
    from rasterio.windows import from_bounds
    verifier_licence("etopo2022", "CC0-1.0, fiche gov.noaa.ngdc.mgg.dem:etopo_2022", j)
    chemin = f"{BRUT}/etopo.tif"
    for u in ("https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif", "https://www.ngdc.noaa.gov/thredds/fileServer/global/ETOPO2022/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif"):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=EN_TETE), timeout=1800) as r, open(chemin, "wb") as f:
                while b := r.read(1 << 22):
                    f.write(b)
            break
        except Exception as e:
            j["adresse refusée"] = f"{u} : {e}"[:200]
    o, s, e, n = -30, -42, 64, 42
    with rasterio.open(chemin) as d:
        a = d.read(1, window=from_bounds(o, s, e, n, d.transform)).astype("float32")
        h, l = a.shape
        a = a[: h // 2 * 2, : l // 2 * 2].reshape(h // 2, 2, l // 2, 2).mean((1, 3))
        np.savez_compressed(f"{SORTIE}/relief_afrique.npz", altitude=np.round(a).astype("int16"), bornes=np.array([o, s, e, n]))
        j["taille"] = list(a.shape)


@source
def sol_afrique(j):
    """Couleurs du sol vues de l'espace, quatre saisons (NASA Blue Marble Next Generation, domaine public), recadrées sur l'Afrique, et toute la Terre en petit."""
    import io
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    verifier_licence("NASA Blue Marble Next Generation", "public domain (NASA)", j)
    os.makedirs(f"{SORTIE}/sol", exist_ok=True)
    for mois, dossier in (("01", 73580), ("04", 73655), ("07", 73751), ("10", 73826)):
        im = Image.open(io.BytesIO(lire(f"https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/{dossier}/world.2004{mois}.3x5400x2700.jpg"))).convert("RGB")
        l, h = im.size
        k = l / 360
        j[f"taille_{mois}"] = [l, h]
        im.crop((round((-30 + 180) * k), round((90 - 42) * k), round((64 + 180) * k), round((90 + 42) * k))).save(f"{SORTIE}/sol/afrique_{mois}.jpg", quality=93)
        im.resize((2048, 1024), Image.LANCZOS).save(f"{SORTIE}/sol/terre_{mois}.jpg", quality=88)


@source
def photos_afrique(j):
    """Photos libres de Wikimedia Commons, avec leur auteur et leur licence : quatre à six essais par sujet, à choisir ensuite à la main."""
    import html
    os.makedirs(f"{SORTIE}/photos", exist_ok=True)
    ua = {"User-Agent": "AfriqueDepuisToujours/1.0 (https://github.com/KrisLKN; projet etudiant)"}
    propre = lambda t: html.unescape(re.sub(r"<[^>]+>", "", t or "")).strip()[:200]
    libre = re.compile(r"^(cc0|public domain|pdm|cc by(-sa)? \d(\.\d)?( [a-z]{2})?|cc-by(-sa)?-\d.*)", re.I)
    fiches, vides = {}, []
    for cle, q in json.load(open("afrique.json"))["photos"]:
        u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrsearch": q + " filetype:bitmap", "gsrlimit": 14, "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 960})
        try:
            for attente in (0, 20, 45, 90):
                time.sleep(attente)
                rep = json.loads(lire(u, en_tete=ua)); pages = rep.get("query", {}).get("pages", {})
                if pages:
                    break
                j[f"vide {cle}"] = str(rep)[:160]
        except Exception as e:
            vides.append([cle, str(e)[:80]]); continue
        n = 0
        for p in sorted(pages.values(), key=lambda p: p.get("index", 99)):
            i = p["imageinfo"][0]; m = i.get("extmetadata", {}); lic = m.get("LicenseShortName", {}).get("value", "")
            if i["mime"] != "image/jpeg" and i["mime"] != "image/png" or i["width"] < 1000 or not libre.match(lic) or re.search(r"\bn[cd]\b", lic, re.I) or i["width"] < i["height"] * .62:
                continue
            img = None
            for attente in (0, 20, 60, 120):  # Commons limite le rythme : on ralentit au lieu d'insister
                time.sleep(attente)
                try:
                    with urllib.request.urlopen(urllib.request.Request(i["thumburl"], headers=ua), timeout=60) as r:
                        img = r.read()
                    break
                except Exception as e:
                    j["dernier refus"] = str(e)[:100]
            if not img:
                continue
            n += 1
            open(f"{SORTIE}/photos/{cle}_{n}.jpg", "wb").write(img)
            fiches[f"{cle}_{n}"] = {"titre": p["title"][5:], "auteur": propre(m.get("Artist", {}).get("value")), "licence": lic, "lien_licence": m.get("LicenseUrl", {}).get("value", ""), "page": i["descriptionurl"], "taille": [i["width"], i["height"]], "description": propre(m.get("ImageDescription", {}).get("value")), "url": i["url"]}
            time.sleep(4)
            if n >= 3:
                break
        if not n:
            vides.append([cle, "rien de libre"])
        time.sleep(3)
    json.dump(fiches, open(f"{SORTIE}/photos/fiches.json", "w"), ensure_ascii=False, indent=0)
    j["photos"], j["sans photo"] = len(fiches), vides


@source
def personnes_afrique(j):
    """La page Wikipédia de chaque personne nommée : son titre exact en français et en anglais, et sa description pour vérifier que c'est bien elle."""
    ua = {"User-Agent": "AfriqueDepuisToujours/1.0 (https://github.com/KrisLKN; projet etudiant)"}
    api = lambda q: json.loads(lire("https://fr.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, **q}), en_tete=ua))["query"]
    os.makedirs(f"{SORTIE}/textes", exist_ok=True)
    gens, R = json.load(open("afrique.json"))["personnes"], {}

    def pages(titres):
        r = api({"titles": "|".join(titres), "redirects": 1, "prop": "pageprops|description|langlinks", "lllang": "en", "lllimit": 500, "ppprop": "wikibase_item|disambiguation"})
        suite = {x["from"]: x["to"] for k in ("normalized", "redirects") for x in r.get(k, [])}
        P = {p["title"]: p for p in r["pages"]}
        for t in titres:
            v = t
            for _ in range(4):
                v = suite.get(v, v)
            p = P.get(v, {"missing": True})
            yield t, None if p.get("missing") else [p["title"], p.get("description", ""), (p.get("langlinks") or [{}])[0].get("title", ""), p.get("pageprops", {}).get("wikibase_item", ""), "disambiguation" in p.get("pageprops", {})]

    for i in range(0, len(gens), 40):
        lot = gens[i:i + 40]
        trouve = dict(pages([t for _, t, _ in lot]))
        for n, t, _ in lot:
            R[n] = {"direct": trouve.get(t)}
        time.sleep(1)
    for n, t, pays in gens:
        if R[n]["direct"] and not R[n]["direct"][4]:
            continue
        try:
            R[n]["cherche"] = [[s["title"], re.sub(r"<[^>]+>", "", s["snippet"])[:140]] for s in api({"list": "search", "srsearch": f"{n} {pays}", "srlimit": 4})["search"]]
        except Exception as e:
            R[n]["cherche"] = str(e)[:80]
        time.sleep(1)
    json.dump(R, open(f"{SORTIE}/textes/personnes.json", "w"), ensure_ascii=False, indent=0)
    j["personnes"], j["sans page directe"] = len(R), sum(1 for x in R.values() if not x["direct"])


@source
def essai_scripts(j):
    """Fait tourner pour de vrai les scripts de téléchargement, sur des lieux, et garde ce qu'ils écrivent."""
    import subprocess, shutil
    for nom, args in (("telecharger_photos.py", ["Tour Eiffel, Mont Fuji, Lac Tchad, Grand Canyon, Taj Mahal, Machu Picchu"]), ("telecharger_photos_afrique.py", ["pays", "royaumes", "essai"]), ("telecharger_photos_afrique.py", ["etapes", "essai"]), ("telecharger_photos_afrique.py", ["pays", "royaumes", "etapes", "essai"])):
        p = subprocess.run([sys.executable, nom, *args], capture_output=True, text=True, timeout=900)
        j[nom + " " + " ".join(args)] = [p.stdout[-2500:], p.stderr[-2500:]]
    for d in ("photos", "photos afrique"):
        j["fichiers " + d] = sorted(f"{os.path.relpath(os.path.join(a, f), d)} {os.path.getsize(os.path.join(a, f)) // 1000} ko" for a, _, l in os.walk(d) for f in l)
        c = os.path.join(d, "credits.csv"); j["credits " + d] = open(c, encoding="utf-8-sig").read()[:6000] if os.path.exists(c) else "rien"
        shutil.rmtree(d, ignore_errors=True)


@source
def photos_du_site(j):
    """Les photos des pays, des étapes, des royaumes et des moments. Pas celles des personnes : les recherches et les fichiers à leur nom sont écartés."""
    import importlib.util, glob, shutil
    from PIL import Image, ImageOps
    sp = importlib.util.spec_from_file_location("s", "telecharger_photos_afrique.py"); S = importlib.util.module_from_spec(sp); sp.loader.exec_module(S)
    noms = [S.simple(l.split("|")[0]) for l in S.PERSONNES.strip().splitlines()]
    pas_un_nom = {"afrique", "michel", "banda", "conte", "camara", "smith", "scott", "barclay", "santos", "costa", "nations", "victoria", "congo", "johnson", "roberts", "howard", "taylor", "warner", "russell", "coleman", "gibson", "gardiner", "benson", "payne", "momoh", "jaffar", "ghazouani", "mansour"}
    morceaux = {m for n in noms for m in n.replace("'", " ").replace("-", " ").split()[-1:] if len(m) >= 5 and m not in pas_un_nom}
    nomme = lambda t: (lambda q: any(n in q for n in noms) or any(m in morceaux for m in __import__("re").split(r"[^a-z]+", q)))(S.simple(t))
    S.ETAPES = "\n".join(f"{a}|{';'.join(q for q in b.split(';') if not nomme(q))}" for a, b in (l.split("|") for l in S.ETAPES.strip().splitlines()))
    S.MOMENTS = "\n".join(f"{a}|{b}|{c}" for a, b, c in (l.split("|") for l in S.MOMENTS.strip().splitlines()))
    vieille = S.bonne; S.bonne = lambda f, petit=False: vieille(f, petit) and not nomme(f["image"])
    sys.argv = ["x", "pays", "etapes", "royaumes", "moments"]; d = str(S.DOSSIER)
    for essai in range(3):  # si la recherche est encombrée, on repasse sur ce qui manque
        S.main(); faits = len(json.loads((S.DOSSIER / "avancement.json").read_text("utf-8"))); j[f"passage {essai + 1}"] = faits
        if faits >= sum(1 for s in S.sujets() if s["genre"] != "personnes"):
            break
        time.sleep(240)
    shutil.rmtree(f"{d}/envoi", ignore_errors=True); shutil.rmtree(f"{SORTIE}/photos-afrique", ignore_errors=True)
    C = S.lire_table(S.DOSSIER / "credits.csv"); j["photos"] = len(C); j["par genre"] = {g: sum(1 for c in C if c["genre"] == g) for g in S.COMBIEN}
    for c in C:  # une version légère pour le site ; les photos entières restent dans le zip
        im = ImageOps.exif_transpose(Image.open(f"{d}/{c['fichier']}")).convert("RGB"); im.thumbnail((900, 700)); f = f"{SORTIE}/photos-afrique/{os.path.splitext(c['fichier'])[0]}.webp"; os.makedirs(os.path.dirname(f), exist_ok=True); im.save(f, quality=78)
    shutil.copy(f"{d}/credits.csv", f"{SORTIE}/photos-afrique/credits.csv"); shutil.copy(f"{d}/sans_photo.csv", f"{SORTIE}/photos-afrique/sans_photo.csv")


@source
def alleger_photos_du_site(j):
    """Reprend le zip du gros téléchargement et range une version légère de chaque photo sur monde-data."""
    import csv, shutil, subprocess
    from PIL import Image, ImageOps, PngImagePlugin
    PngImagePlugin.MAX_TEXT_CHUNK = 64 * 1024 * 1024; PngImagePlugin.MAX_TEXT_MEMORY = 256 * 1024 * 1024
    d = "gros-lot"; shutil.rmtree(d, ignore_errors=True)
    subprocess.run(["gh", "run", "download", "52271704200", "-n", "photos-afrique", "-D", d], check=True)
    V = f"{SORTIE}/photos-afrique"; shutil.rmtree(V, ignore_errors=True); C = list(csv.DictReader(open(f"{d}/credits.csv", encoding="utf-8-sig"), delimiter=";")); rate = []
    for c in C:
        f = f"{V}/{os.path.splitext(c['fichier'])[0]}.webp"; os.makedirs(os.path.dirname(f), exist_ok=True)
        try:
            im = ImageOps.exif_transpose(Image.open(f"{d}/{c['fichier']}")).convert("RGB"); im.thumbnail((900, 700)); im.save(f, quality=78)
        except Exception as e:
            rate.append([c["fichier"], str(e)[:80]])
    for t in ("credits.csv", "sans_photo.csv"):
        shutil.copy(f"{d}/{t}", f"{V}/{t}")
    j["photos"], j["ratées"] = len(C) - len(rate), rate


@source
def textes_afrique(j):
    """Débuts d'articles de Wikipédia, pour vérifier nos dates (ils ne sont pas publiés), et la liste des coups d'État."""
    ua = {"User-Agent": "AfriqueDepuisToujours/1.0 (https://github.com/KrisLKN; projet etudiant)"}
    verifier_licence("Wikipédia", "CC BY-SA 4.0", j)
    os.makedirs(f"{SORTIE}/textes", exist_ok=True)
    a = json.load(open("afrique.json")); textes, manque = {}, []
    for t in a["articles"] + list(a["histoires"].values()):
        entier = t in a["histoires"].values()
        q = {"action": "query", "format": "json", "prop": "extracts|pageprops", "ppprop": "wikibase_item", "explaintext": 1, "redirects": 1, "titles": t}
        if not entier:
            q["exintro"] = 1
        try:
            p = next(iter(json.loads(lire("https://fr.wikipedia.org/w/api.php?" + urllib.parse.urlencode(q), en_tete=ua))["query"]["pages"].values()))
        except Exception as e:
            manque.append([t, str(e)[:60]]); continue
        if p.get("extract"):
            textes[t] = [p["title"], p.get("pageprops", {}).get("wikibase_item"), p["extract"][: 60000 if entier else 3500]]
        else:
            manque.append(t)
        time.sleep(.15)
    json.dump(textes, open(f"{SORTIE}/textes/articles.json", "w"), ensure_ascii=False)
    j["articles"], j["manquants"] = len(textes), manque
    for t in ("List of coups and coup attempts by country", "List of coups and coup attempts", "List of coups and coup attempts since 2010", "Coup Belt"):
        try:
            p = next(iter(json.loads(lire("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "prop": "revisions", "rvprop": "content", "rvslots": "main", "redirects": 1, "titles": t}), en_tete=ua))["query"]["pages"].values()))
            open(f"{SORTIE}/textes/{t.replace(' ', '_')}.txt", "w").write(p["revisions"][0]["slots"]["main"]["*"])
        except Exception as e:
            j[t] = str(e)[:100]


@source
def chefs_afrique(j):
    """Chefs d'État et de gouvernement, coups d'État et élections des 54 pays (Wikidata, CC0)."""
    verifier_licence("Wikidata", "CC0", j)
    pays = json.load(open("afrique.json"))["pays"]; val = " ".join("wd:" + q for q in pays.values())
    demandes = {
        "chefs": "SELECT ?pays ?prop ?p ?fr ?en ?de ?a ?ordre ?fin WHERE { VALUES ?pays { %s } { ?pays p:P35 ?s . ?s ps:P35 ?p . BIND('etat' AS ?prop) } UNION { ?pays p:P6 ?s . ?s ps:P6 ?p . BIND('gouvernement' AS ?prop) } OPTIONAL { ?s pq:P580 ?de } OPTIONAL { ?s pq:P582 ?a } OPTIONAL { ?s pq:P1545 ?ordre } OPTIONAL { ?s pq:P1534 ?fin } OPTIONAL { ?p rdfs:label ?fr FILTER(LANG(?fr) = 'fr') } OPTIONAL { ?p rdfs:label ?en FILTER(LANG(?en) = 'en') } }" % val,
        "mandats": "SELECT ?pays ?poste ?pfr ?pen ?p ?fr ?en ?de ?a WHERE { VALUES ?pays { %s } { ?pays wdt:P1906 ?poste } UNION { ?pays wdt:P1313 ?poste } ?p p:P39 ?s . ?s ps:P39 ?poste . OPTIONAL { ?s pq:P580 ?de } OPTIONAL { ?s pq:P582 ?a } OPTIONAL { ?poste rdfs:label ?pfr FILTER(LANG(?pfr) = 'fr') } OPTIONAL { ?poste rdfs:label ?pen FILTER(LANG(?pen) = 'en') } OPTIONAL { ?p rdfs:label ?fr FILTER(LANG(?fr) = 'fr') } OPTIONAL { ?p rdfs:label ?en FILTER(LANG(?en) = 'en') } }" % val,
        "coups": "SELECT ?pays ?x ?fr ?en ?d ?deb ?type ?tfr WHERE { VALUES ?pays { %s } VALUES ?type { wd:Q45382 wd:Q25906438 wd:Q1329158 wd:Q63442071 wd:Q5176750 } ?x wdt:P31 ?type ; wdt:P17 ?pays . OPTIONAL { ?x wdt:P585 ?d } OPTIONAL { ?x wdt:P580 ?deb } OPTIONAL { ?x rdfs:label ?fr FILTER(LANG(?fr) = 'fr') } OPTIONAL { ?x rdfs:label ?en FILTER(LANG(?en) = 'en') } OPTIONAL { ?type rdfs:label ?tfr FILTER(LANG(?tfr) = 'fr') } }" % val}
    os.makedirs(f"{SORTIE}/textes", exist_ok=True)
    for nom, q in demandes.items():
        for u in ("https://query.wikidata.org/sparql?format=json&query=",):
            try:
                r = json.loads(lire(u + urllib.parse.quote(q), en_tete={"User-Agent": "AfriqueDepuisToujours/1.0 (https://github.com/KrisLKN; projet etudiant)", "Accept": "application/sparql-results+json"}))
                l = [{k: v["value"].replace("http://www.wikidata.org/entity/", "") for k, v in b.items()} for b in r["results"]["bindings"]]
                json.dump(l, open(f"{SORTIE}/textes/wd_{nom}.json", "w"), ensure_ascii=False); j[nom] = len(l)
            except Exception as e:
                j[nom] = str(e)[:200]
        time.sleep(3)


if __name__ == "__main__":
    for nom in sys.argv[1:] or list(sources):
        t, j = time.time(), {}
        try:
            sources[nom](j)
        except Exception as e:
            j["erreur"] = f"{type(e).__name__}: {e}"[:900]
            j["trace"] = traceback.format_exc()[-900:]
        j["secondes"] = round(time.time() - t)
        journal[nom] = j
        print(nom, j.get("erreur", "ok"), j["secondes"], "s", flush=True)
        with open(f"{SORTIE}/journal.json", "w") as f:
            json.dump(journal, f, ensure_ascii=False, indent=1, default=str)

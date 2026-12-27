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


@source
def actions(j):
    """Actions des tournois internationaux, geste par geste (StatsBomb Open Data)."""
    base = f"{GH}/statsbomb/open-data/master"
    for n in ("LICENSE.pdf", "README.md"):
        garder(f"actions_{n}", lire(f"{base}/{n}"), j)
    comps = lire_json(f"{base}/data/competitions.json")
    garder("actions_competitions.json", json.dumps(comps, ensure_ascii=False).encode(), j)
    garder_ces = [c for c in comps if c.get("competition_international") and not c.get("competition_youth")]
    matchs = []
    for c in garder_ces:
        for m in lire_json(f"{base}/data/matches/{c['competition_id']}/{c['season_id']}.json"):
            matchs.append({"id": m["match_id"], "competition": c["competition_name"], "saison": c["season_name"], "genre": c["competition_gender"], "date": m["match_date"], "heure": m.get("kick_off"),
                           "a": m["home_team"]["home_team_name"], "b": m["away_team"]["away_team_name"], "score_a": m["home_score"], "score_b": m["away_score"],
                           "phase": m["competition_stage"]["name"], "stade": (m.get("stadium") or {}).get("name"), "vues360": m.get("match_status_360")})
    garder("actions_matchs.json", json.dumps(matchs, ensure_ascii=False).encode(), j)
    evts, joueurs, onze, cadres = [], {}, {}, []

    def un(m):
        e = lire_json(f"{base}/data/events/{m['id']}.json")
        c = None
        if m["vues360"] == "available":
            try:
                c = lire_json(f"{base}/data/three-sixty/{m['id']}.json")
            except Exception as x:
                j[f"360_{m['id']}"] = str(x)[:80]
        return m, e, c

    def p(l, i):
        return None if not l or len(l) <= i else round(float(l[i]), 1)

    with ThreadPoolExecutor(12) as pool:
        for m, e, c in pool.map(un, matchs):
            rang = {}
            for x in e:
                rang[x["id"]] = x["index"]
                t = x["type"]["name"]
                jo = x.get("player") or {}
                if jo:
                    joueurs[jo["id"]] = jo["name"]
                if t in ("Starting XI", "Tactical Shift"):
                    onze.setdefault(m["id"], []).append({"i": x["index"], "type": t, "equipe": x["team"]["name"], "min": x["minute"], "dispositif": x["tactics"]["formation"],
                                                         "joueurs": [[q["player"]["id"], q["jersey_number"], q["position"]["id"]] for q in x["tactics"]["lineup"]]})
                d = x.get(t.lower().replace(" ", "_").replace("*", "")) or x.get({"Goal Keeper": "goalkeeper", "Ball Receipt*": "ball_receipt", "Foul Committed": "foul_committed"}.get(t, "_")) or {}
                fin = d.get("end_location") or []
                sh = x.get("shot") or {}
                evts.append((m["id"], x["index"], x["period"], x["minute"], x["second"], int(float(x["timestamp"][6:]) * 1000), t, x["team"]["name"], x["possession"], x["possession_team"]["name"], x["play_pattern"]["name"],
                             jo.get("id"), (x.get("position") or {}).get("id"), p(x.get("location"), 0), p(x.get("location"), 1), p(fin, 0), p(fin, 1), p(fin, 2), round(float(x.get("duration") or 0), 2),
                             (d.get("outcome") or {}).get("name"), (d.get("type") or {}).get("name"), (d.get("height") or {}).get("name"), (d.get("body_part") or {}).get("name"), (d.get("technique") or {}).get("name"),
                             ((x.get("pass") or {}).get("recipient") or {}).get("id"), ((x.get("substitution") or {}).get("replacement") or {}).get("id"), (d.get("card") or {}).get("name"),
                             None if "statsbomb_xg" not in sh else round(sh["statsbomb_xg"], 4), bool(x.get("under_pressure")),
                             json.dumps([[q["player"]["id"], int(q["teammate"]), q["position"]["id"], p(q["location"], 0), p(q["location"], 1)] for q in sh["freeze_frame"]]) if sh.get("freeze_frame") else None))
            for q in c or []:
                if q["event_uuid"] in rang:
                    cadres.append((m["id"], rang[q["event_uuid"]], [round(v[0] * 10) for v in (f["location"] for f in q["freeze_frame"])], [round(v[1] * 10) for v in (f["location"] for f in q["freeze_frame"])],
                                   [int(f["teammate"]) + 2 * int(f["actor"]) + 4 * int(f["keeper"]) for f in q["freeze_frame"]]))
            joueurs.update({r: n for r, n in ((((x.get("substitution") or {}).get("replacement") or {}).get("id"), ((x.get("substitution") or {}).get("replacement") or {}).get("name")) for x in e) if r})
            for x in e:
                if x["type"]["name"] == "Starting XI":
                    joueurs.update({q["player"]["id"]: q["player"]["name"] for q in x["tactics"]["lineup"]})
    garder("actions_joueurs.json", json.dumps(joueurs, ensure_ascii=False).encode(), j)
    garder("actions_onze.json", json.dumps(onze, ensure_ascii=False).encode(), j)
    ecrire_lignes("actions_evenements", evts, ("match", "i", "periode", "minute", "seconde", "ms", "type", "equipe", "possession", "a_le_ballon", "origine", "joueur", "poste", "x", "y", "x2", "y2", "z2", "duree",
                                               "issue", "genre", "hauteur", "partie", "technique", "vers", "remplacant", "carton", "xg", "sous_pression", "autour"), j)
    ecrire_lignes("actions_360", cadres, ("match", "i", "x", "y", "qui"), j, morceaux=4)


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
def relief_ancien(j):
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
    noms = [n for n in z.namelist() if n.endswith(".nc")]
    j["cartes"] = noms
    sortie = {}
    for n in noms:
        m = re.search(r"_(\d+)Ma", n)
        if not m or int(m[1]) > 260:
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
    np.savez_compressed(f"{SORTIE}/relief_ancien.npz", **sortie)
    j["gardees"] = sorted(sortie)


@source
def positions_anciennes(j):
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
    temps = list(range(0, 256, 5))
    la = np.full((len(temps), len(grille)), 32767, "int16")
    lo = la.copy()
    for k, t in enumerate(temps):
        r = []
        pygplates.reconstruct(avec, rot, r, float(t))
        for x in r:
            i = index[x.get_feature().get_name()]
            a, b = x.get_reconstructed_geometry().to_lat_lon()
            la[k, i], lo[k, i] = round(a * 100), round(b * 100)
    np.savez_compressed(f"{SORTIE}/positions_anciennes.npz", latitude=la, longitude=lo, temps=np.array(temps))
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
    """Orbites du jour (CelesTrak) et catalogue général des objets spatiaux (Jonathan McDowell, GCAT, CC-BY 4.0)."""
    for nom, u in {
        "satellites_actifs.csv": "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv",
        "satellites_catalogue.csv": "https://celestrak.org/pub/satcat.csv",
        "satellites_debris_fengyun.csv": "https://celestrak.org/NORAD/elements/gp.php?GROUP=fengyun-1c-debris&FORMAT=csv",
        "satellites_debris_cosmos1408.csv": "https://celestrak.org/NORAD/elements/gp.php?GROUP=cosmos-1408-debris&FORMAT=csv",
        "satellites_debris_cosmos2251.csv": "https://celestrak.org/NORAD/elements/gp.php?GROUP=cosmos-2251-debris&FORMAT=csv",
        "satellites_debris_iridium33.csv": "https://celestrak.org/NORAD/elements/gp.php?GROUP=iridium-33-debris&FORMAT=csv",
        "satellites_stations.csv": "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=csv",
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

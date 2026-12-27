"""Télécharge les fichiers publics des cinq projets et les range en fichiers compacts, sans changer un chiffre.

    python recuperer.py                      tout
    python recuperer.py prenoms voitures     seulement ces sources

Chaque source est indépendante : si l'une échoue, les autres continuent et l'erreur est notée dans journal.json.
"""
import gzip
import html
import io
import json
import os
import re
import shutil
import sys
import time
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor

import duckdb

SORTIE, BRUT = "sortie", "brut"
os.makedirs(SORTIE, exist_ok=True)
os.makedirs(BRUT, exist_ok=True)
EN_TETE = {"User-Agent": "Mozilla/5.0 (projet etudiant, donnees ouvertes)", "Accept-Language": "fr"}
INSEE, DATAGOUV = "https://www.insee.fr/fr/statistiques", "https://www.data.gouv.fr/api/1/datasets"
journal, sources = {}, {}


def lire(url: str, essais: int = 3) -> bytes:
    for i in range(essais):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=EN_TETE), timeout=240).read()
        except Exception as e:
            if i == essais - 1:
                raise RuntimeError(f"{url} : {e}") from e
            time.sleep(4 * (i + 1))


def liens(page: str, motif: str) -> list[str]:
    texte = html.unescape(lire(page).decode("utf8", "replace"))
    return sorted({urllib.parse.urljoin(page, h) for h in re.findall(r'href="([^"]+)"', texte) if re.search(motif, h)})


def garder(nom: str, contenu: bytes, j: dict) -> None:
    with open(f"{SORTIE}/{nom}", "wb") as f:
        f.write(contenu)
    j[nom] = len(contenu)


def source(f):
    sources[f.__name__] = f
    return f


@source
def prenoms(j):
    """Insee, fichier des prénoms, naissances de 1900 à 2025, France et départements."""
    con = duckdb.connect()
    for archive, nom in (("prenoms-2025-nat_csv.zip", "nat"), ("prenoms-2025-dpt_csv.zip", "dpt")):
        z = zipfile.ZipFile(io.BytesIO(lire(f"{INSEE}/fichier/8595130/{archive}")))
        chemin = f"{BRUT}/{nom}.csv"
        with open(chemin, "wb") as f:
            f.write(z.read(next(n for n in z.namelist() if n.lower().endswith(".csv"))))
        con.execute(f"create table {nom} as select * from read_csv('{chemin}', all_varchar = true, header = true)")
        con.execute(f"copy (select * from {nom} order by all) to '{SORTIE}/prenoms_{nom}.parquet' (format parquet, compression zstd, compression_level 19)")
        j[archive] = con.execute(f"select count(*) from {nom}").fetchone()[0]


@source
def population(j):
    """Insee, estimations de population par département, sexe et âge, de 1975 à 2026, et pyramides nationales."""
    for url in liens(f"{INSEE}/8721456", r"fichier/.*-dep-.*\.xlsx"):
        garder("population_" + url.split("/")[-1], lire(url), j)
    for nom in ("3_Pop1janv_age.xlsx", "irsocsd2025_pop.zip"):
        garder("pyramide_" + nom, lire(f"{INSEE}/fichier/8999013/{nom}"), j)


@source
def chomage(j):
    """Insee, taux de chômage localisés, tous les trimestres depuis 1982."""
    garder("chomage_TAUX-CHOMAGE.xml.gz", gzip.compress(lire("https://bdm.insee.fr/series/sdmx/data/TAUX-CHOMAGE")), j)


@source
def meteo(j):
    """Météo-France, données climatologiques de base mensuelles, depuis 1950, toutes les stations."""
    d = json.loads(lire(f"{DATAGOUV}/6569b3d7d193b4daf2b43edc/"))
    os.makedirs(f"{BRUT}/meteo", exist_ok=True)
    voulus = [r for r in d["resources"] if re.search(r"departement", r["title"]) and "avant" not in r["title"]]

    def un(r):
        o = lire(r["url"])
        with open(f"{BRUT}/meteo/" + re.sub(r"\W+", "_", r["title"]) + ".csv.gz", "wb") as f:
            f.write(o if o[:2] == b"\x1f\x8b" else gzip.compress(o))

    with ThreadPoolExecutor(8) as ex:
        list(ex.map(un, voulus))
    con = duckdb.connect()
    con.execute(f"""
        copy (
            select NUM_POSTE, NOM_USUEL, LAT, LON, ALTI, AAAAMM, TX, NBTX, TN, NBTN, TM, NBJTX30, NBJTNS20, NBJGELEE
            from read_csv('{BRUT}/meteo/*.csv.gz', delim = ';', header = true, all_varchar = true, union_by_name = true)
            where TX is not null or TN is not null or TM is not null
            order by NUM_POSTE, AAAAMM
        ) to '{SORTIE}/meteo.parquet' (format parquet, compression zstd, compression_level 19)""")
    j["fichiers"], j["edition"] = len(voulus), d.get("last_update")
    j["lignes"] = con.execute(f"select count(*), count(distinct NUM_POSTE), min(AAAAMM), max(AAAAMM) from '{SORTIE}/meteo.parquet'").fetchone()


@source
def meteo_homogene(j):
    """Météo-France, longues séries homogénéisées (LSH) : températures mensuelles corrigées des déplacements de stations."""
    d = json.loads(lire(f"{DATAGOUV}/6569b2c4f1937611d4c8b1a3/"))
    j["edition"], j["ressources"] = d.get("last_update"), [(r["title"], r["format"], r.get("filesize"), r["url"]) for r in d["resources"]]
    for r in d["resources"]:
        if re.search(r"_T[NX]_|list|desc|doc", r["title"], re.I) and r["format"] in ("zip", "csv", "txt", "pdf", "csv.gz"):
            garder("lsh_" + r["url"].split("/")[-1], lire(r["url"]), j)


@source
def voitures(j):
    """Ministère de la Transition écologique (SDES), parc de voitures particulières par commune, par énergie et par type d'utilisateur, de 2011 à 2026."""
    d = json.loads(lire(f"{DATAGOUV}/689c430e4bdb87869ae1fce7/"))
    r = next(r for r in d["resources"] if r["format"] == "csv")
    j["edition"], chemin = r["last_modified"], f"{BRUT}/voitures.csv"
    with urllib.request.urlopen(urllib.request.Request(r["url"], headers=EN_TETE), timeout=900) as q, open(chemin, "wb") as f:
        shutil.copyfileobj(q, f, 1 << 20)
    con = duckdb.connect()
    con.execute(f"create view v as select * from read_csv('{chemin}', header = true, all_varchar = true)")
    annees = [c for (c, *_) in con.execute("describe v").fetchall() if c.startswith("PARC_")]
    con.execute(f"""
        copy (
            select COMMUNE_CODE, any_value(COMMUNE_NOM) as COMMUNE_NOM, STATUT_UTILISATEUR, CARBURANT, {', '.join(f'sum(cast({a} as int))::int as {a}' for a in annees)}
            from v where CATEGORIE = 'VP' group by COMMUNE_CODE, STATUT_UTILISATEUR, CARBURANT order by COMMUNE_CODE, STATUT_UTILISATEUR, CARBURANT
        ) to '{SORTIE}/voitures_communes.parquet' (format parquet, compression zstd, compression_level 19)""")
    j["lignes"] = con.execute("select count(*) from v").fetchone()[0]
    j["voitures"] = con.execute(f"select sum(PARC_2026), sum(PARC_2026) filter (where CARBURANT = 'Electrique') from '{SORTIE}/voitures_communes.parquet'").fetchone()


@source
def contours(j):
    """Contours des départements et des régions (IGN Admin Express, simplifiés par Etalab)."""
    base = "https://etalab-datasets.geo.data.gouv.fr/contours-administratifs"
    for version in ("latest", "2025", "2024", "2023"):
        for nom in ("departements-1000m", "departements-100m", "regions-1000m"):
            if nom + ".geojson" in j:
                continue
            try:
                garder(nom + ".geojson", lire(f"{base}/{version}/geojson/{nom}.geojson", 1), j)
            except RuntimeError as e:
                j[f"{version}/{nom}"] = str(e)[:160]


for nom in sys.argv[1:] or list(sources):
    depart = time.time()
    j = journal[nom] = {"titre": (sources[nom].__doc__ or "").strip()}
    try:
        sources[nom](j)
        j["etat"] = "ok"
    except Exception as e:
        j.update(etat="erreur", erreur=str(e)[:600])
    j["secondes"] = round(time.time() - depart)
    print(nom, json.dumps(j, ensure_ascii=False, default=str)[:1800], flush=True)

with open(f"{SORTIE}/journal.json", "w", encoding="utf8") as f:
    json.dump(journal, f, ensure_ascii=False, indent=1, default=str)
print([(f, os.path.getsize(f"{SORTIE}/{f}")) for f in sorted(os.listdir(SORTIE))])

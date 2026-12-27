"""Télécharge les fichiers publics des cinq projets « France » et les range en fichiers compacts.
Chaque source est indépendante : si l'une échoue, les autres continuent et l'erreur est notée dans journal.json."""
import gzip, html, io, json, os, re, shutil, time, traceback, urllib.parse, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
import duckdb

os.makedirs("sortie", exist_ok=True); os.makedirs("brut", exist_ok=True)
journal = {}
TETE = {"User-Agent": "Mozilla/5.0 (projet etudiant, donnees ouvertes)", "Accept-Language": "fr"}

def lire(url, essais=3, delai=240):
    for i in range(essais):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=TETE), timeout=delai).read()
        except Exception as e:
            if i == essais - 1: raise RuntimeError(f"{url} : {e}")
            time.sleep(4 * (i + 1))

def liens(page, motif):
    t = html.unescape(lire(page).decode("utf8", "replace"))
    return sorted({urllib.parse.urljoin(page, h) for h in re.findall(r'href="([^"]+)"', t) if re.search(motif, h)}), t

def source(nom):
    def deco(f):
        t = time.time(); journal[nom] = {}
        try: f(journal[nom]); journal[nom]["etat"] = "ok"
        except Exception as e: journal[nom].update(etat="erreur", erreur=str(e)[:600], trace=traceback.format_exc()[-900:])
        journal[nom]["secondes"] = round(time.time() - t); print(nom, json.dumps(journal[nom], ensure_ascii=False)[:1500], flush=True)
    return deco

@source("prenoms")
def _(j):
    base = "https://www.insee.fr/fr/statistiques/fichier/8595130/"; con = duckdb.connect()
    for f, nom in (("prenoms-2025-nat_csv.zip", "nat"), ("prenoms-2025-dpt_csv.zip", "dpt")):
        z = zipfile.ZipFile(io.BytesIO(lire(base + f))); c = next(n for n in z.namelist() if n.lower().endswith(".csv")); p = f"brut/{nom}.csv"; open(p, "wb").write(z.read(c))
        j[f] = {"contenu": [(i.filename, i.file_size) for i in z.infolist()], "debut": open(p, encoding="utf8", errors="replace").read(400)}
        con.execute(f"create table {nom} as select * from read_csv('{p}', all_varchar=true, header=true)"); j[f]["lignes"] = con.execute(f"select count(*) from {nom}").fetchone()[0]
        con.execute(f"copy (select * from {nom} order by all) to 'sortie/prenoms_{nom}.parquet' (format parquet, compression zstd, compression_level 19)")

@source("population")
def _(j):
    l, _t = liens("https://www.insee.fr/fr/statistiques/8721456", r"fichier/.*\.(xlsx?|zip|csv)"); j["liens"] = l
    for u in l:
        n = u.split("/")[-1]
        if "dep" in n.lower() or "nat" in n.lower(): d = lire(u); open(f"sortie/population_{n}", "wb").write(d); j[n] = len(d)

@source("pyramide_nationale")
def _(j):
    for page in ("https://www.insee.fr/fr/statistiques/8999013", "https://www.insee.fr/fr/statistiques/2381472"):
        try: l, t = liens(page, r"\.(xlsx?|zip|csv)"); j[page] = {"titre": re.sub(r"\s+", " ", re.sub("<[^>]+>", " ", (re.search(r"<title>(.*?)</title>", t, re.S) or [0, ""])[1])).strip(), "liens": l[:60]}
        except Exception as e: j[page] = str(e)[:200]

@source("chomage")
def _(j):
    try: l, t = liens("https://www.insee.fr/fr/statistiques/2012804", r"\.(xlsx?|zip|csv)"); j["page"] = l
    except Exception as e: l = []; j["page"] = str(e)[:200]
    for u in l: n = u.split("/")[-1]; d = lire(u); open(f"sortie/chomage_{n}", "wb").write(d); j[n] = len(d)
    try:
        f = lire("https://bdm.insee.fr/series/sdmx/dataflow/FR1/all/latest").decode("utf8", "replace"); j["flux"] = [(m[0], re.sub("<[^>]+>", "", m[1])[:90]) for m in re.findall(r'<str:Dataflow id="([^"]+)".*?<com:Name xml:lang="fr">(.*?)</com:Name>', f, re.S) if re.search("ch[oô]mage", m[1], re.I)]
    except Exception as e: j["flux"] = str(e)[:300]
    for flux in ("TAUX-CHOMAGE",):
        try: d = lire(f"https://bdm.insee.fr/series/sdmx/data/{flux}"); open(f"sortie/chomage_{flux}.xml.gz", "wb").write(gzip.compress(d)); j[flux] = [len(d), d[:300].decode("utf8", "replace")]
        except Exception as e: j[flux] = str(e)[:300]

@source("meteo")
def _(j):
    d = json.loads(lire("https://www.data.gouv.fr/api/1/datasets/6569b3d7d193b4daf2b43edc/")); r = [(x["title"], x.get("latest") or x["url"], x["url"]) for x in d["resources"]]; j["titres"] = len(r); j["exemples"] = [x[0] for x in r[:6]]; j["maj"] = d.get("last_update")
    voulus = [x for x in r if re.search(r"(19(4[5-9]|5\d))-20\d\d|20\d\d-20\d\d", x[0]) and "avant" not in x[0].lower() and re.search(r"departement|MENSQ", x[0], re.I)]; j["voulus"] = len(voulus); os.makedirs("brut/meteo", exist_ok=True)
    def un(x):
        try: o = lire(x[2]); p = "brut/meteo/" + re.sub(r"\W+", "_", x[0]) + ".csv.gz"; open(p, "wb").write(o if o[:2] == b"\x1f\x8b" else gzip.compress(o)); return (x[0], len(o))
        except Exception as e: return (x[0], "erreur " + str(e)[:120])
    with ThreadPoolExecutor(8) as ex: res = list(ex.map(un, voulus))
    j["recus"] = sum(isinstance(x[1], int) for x in res); j["erreurs"] = [x for x in res if not isinstance(x[1], int)][:8]; j["octets"] = sum(x[1] for x in res if isinstance(x[1], int))
    con = duckdb.connect(); un_f = next(iter(sorted(os.listdir("brut/meteo")))); j["colonnes"] = [c[0] for c in con.execute(f"describe select * from read_csv('brut/meteo/{un_f}', delim=';', header=true, all_varchar=true)").fetchall()]
    garder = [c for c in ("NUM_POSTE", "NOM_USUEL", "LAT", "LON", "ALTI", "AAAAMM", "RR", "TX", "TN", "TM", "QTM", "NBTM", "TMM", "NBTX", "NBTN", "NBJTX25", "NBJTX30", "NBJTX35", "NBJTNS20", "NBJTN0", "NBJGELEE", "QTX", "QTN") if c in j["colonnes"]]
    con.execute(f"copy (select {', '.join(garder)} from read_csv('brut/meteo/*.csv.gz', delim=';', header=true, all_varchar=true, union_by_name=true) where TX is not null or TN is not null or TM is not null order by NUM_POSTE, AAAAMM) to 'sortie/meteo.parquet' (format parquet, compression zstd, compression_level 19)")
    j["lignes"] = con.execute("select count(*), count(distinct NUM_POSTE), min(AAAAMM), max(AAAAMM) from 'sortie/meteo.parquet'").fetchone()

@source("voitures")
def _(j):
    d = json.loads(lire("https://www.data.gouv.fr/api/1/datasets/689c430e4bdb87869ae1fce7/")); j["maj"] = d.get("last_update"); j["ressources"] = [{k: x.get(k) for k in ("title", "url", "latest", "format", "filesize", "last_modified", "description")} for x in d["resources"]]
    con = duckdb.connect()
    for x in d["resources"]:
        if x.get("format") != "csv": continue
        q = urllib.request.urlopen(urllib.request.Request(x["url"], headers=TETE), timeout=900); p = "brut/voitures.csv"
        with open(p, "wb") as f: shutil.copyfileobj(q, f, 1 << 20)
        j["taille"] = os.path.getsize(p); j["debut"] = open(p, encoding="utf8", errors="replace").read(1500)
        con.execute(f"create or replace view v as select * from read_csv('{p}', header=true, all_varchar=true, ignore_errors=true, sample_size=20000)"); c = [y[0] for y in con.execute("describe v").fetchall()]; j["colonnes"] = c; j["lignes"] = con.execute("select count(*) from v").fetchone()[0]
        j["valeurs"] = {}
        for k in c:
            n = con.execute(f'select approx_count_distinct("{k}") from v').fetchone()[0]; j["valeurs"][k] = [n] + [y[0] for y in con.execute(f'select distinct "{k}" from v limit {60 if n < 80 else 4}').fetchall()]
        petits = [k for k in c if 1 < j["valeurs"][k][0] < 130 and not re.search("lib|nom", k, re.I)]; nombres = [k for k in c if re.search(r"parc|nb|nombre|effectif|valeur|20\d\d", k, re.I) and k not in petits]; commune = next((k for k in c if re.search("com.*code|code.*com|insee|geo.*code", k, re.I)), None); j["choix"] = [petits, nombres, commune]
        if commune and nombres:
            dep = f"case when \"{commune}\" like '97%' then left(\"{commune}\", 3) else left(\"{commune}\", 2) end"; cle = ", ".join(f'"{k}"' for k in petits)
            con.execute(f"copy (select {dep} as departement, {cle + ', ' if cle else ''}{', '.join(f'sum(try_cast(replace(\"{k}\", chr(44), chr(46)) as double)) as \"{k}\"' for k in nombres)} from v group by all order by all) to 'sortie/voitures.parquet' (format parquet, compression zstd)"); j["agrege"] = con.execute("select count(*) from 'sortie/voitures.parquet'").fetchone()[0]
        break

json.dump(journal, open("sortie/journal.json", "w"), ensure_ascii=False, indent=1, default=str)
print([(f, os.path.getsize("sortie/" + f)) for f in sorted(os.listdir("sortie"))])

"""La France en 3D : des fichiers publics aux données des cinq projets.

    python recuperer.py               télécharge les fichiers dans sortie/
    python construire.py sortie       charge, transforme, contrôle, puis écrit les données des sites

Tout passe par une seule base DuckDB. Les calculs sont dans sql/, les contrôles dans sql/90_controles.sql.
Si un seul contrôle échoue, rien n'est écrit.
"""
import csv
import gzip
import json
import math
import pathlib
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
import zipfile

import duckdb
import openpyxl

ICI = pathlib.Path(__file__).parent
SITES = ICI.parent
CHIFFRES = "0123456789abcdefghijklmnopqrstuvwxyz"
SEUIL_CARTE = 1500       # choix : un prénom a sa carte à partir de 1 500 naissances depuis 1900
SEUIL_VILLE = 4000       # choix : la recherche propose les villes de 4 000 voitures ou plus
ENERGIES = ["electrique", "rechargeable", "hybride", "essence", "diesel", "autre"]


# ---------------------------------------------------------------- petits outils

def base36(n: int) -> str:
    s = ""
    while True:
        n, r = divmod(int(n), 36)
        s = CHIFFRES[r] + s
        if n == 0:
            return s


def suite(valeurs) -> str:
    """Une suite d'effectifs en base 36. « .3 » veut dire trois zéros de suite."""
    morceaux, zeros = [], 0
    for v in valeurs:
        if not v:
            zeros += 1
            continue
        if zeros:
            morceaux.append("." + base36(zeros))
            zeros = 0
        morceaux.append(base36(v))
    if zeros and not morceaux:
        morceaux.append("." + base36(zeros))
    return ",".join(morceaux)


def joli(nom: str) -> str:
    """JEAN-PIERRE devient Jean-Pierre, N'GOLO devient N'Golo."""
    return re.sub(r"[^\W\d_]+", lambda m: m[0][0].upper() + m[0][1:].lower(), nom.strip())


def ecrire(chemin: str, contenu) -> None:
    f = SITES / chemin
    f.parent.mkdir(parents=True, exist_ok=True)
    texte = contenu if isinstance(contenu, str) else json.dumps(contenu, ensure_ascii=False, separators=(",", ":"), default=int)
    f.write_text(texte, encoding="utf8")
    print(f"  {chemin}  {f.stat().st_size / 1024:.0f} Ko")


def remplir(con, table: str, colonnes: str, lignes: list) -> None:
    """Crée une table et y verse des lignes Python, en passant par un fichier (bien plus rapide)."""
    con.execute(f"create or replace table {table} ({colonnes})")
    tampon = ICI / f"_{table}.csv"
    with open(tampon, "w", encoding="utf8", newline="") as f:
        csv.writer(f, delimiter=";").writerows(lignes)
    con.execute(f"copy {table} from '{tampon}' (delimiter ';', header false, nullstr '')")
    tampon.unlink()


# ---------------------------------------------------------------- 1. charger

def charger_departements(con, _):
    con.execute(f"create or replace table departements as select * from read_csv('{ICI / 'departements.csv'}', delim = ';', header = true, types = {{'code': 'VARCHAR'}})")


def charger_prenoms(con, d):
    con.execute(f"create or replace view brut_prenoms_nat as select * from '{d}/prenoms_nat.parquet'")
    con.execute(f"create or replace view brut_prenoms_dpt as select * from '{d}/prenoms_dpt.parquet'")


def charger_meteo(con, d):
    con.execute(f"create or replace view brut_meteo as select * from '{d}/meteo.parquet'")
    lignes = []
    for parametre in ("TN", "TX"):
        with zipfile.ZipFile(d / f"lsh_SH_{parametre}_metropole.zip") as z:
            for fichier in z.namelist():
                if not fichier.endswith(".csv"):
                    continue
                texte = z.read(fichier).decode("utf8", "replace")
                poste = re.search(r"NUM_POSTE= *(\d+)", texte)[1].zfill(8)
                for m in re.finditer(r"^(\d{4})(\d\d);(-?[\d.]+);(\d)", texte, re.M):
                    lignes.append((poste, parametre, m[1], m[2], m[3], m[4] == "1"))
    remplir(con, "brut_lsh", "poste varchar, parametre varchar, annee smallint, mois tinyint, valeur double, homogene boolean", lignes)


def charger_population(con, d):
    """Une feuille par année ; à gauche les départements, puis trois blocs de 21 colonnes : ensemble, hommes, femmes."""
    ages, totaux = [], []
    classeur = openpyxl.load_workbook(d / "population_estim-pop-dep-sexe-aq-1975-2026.xlsx", read_only=True)
    for feuille in classeur.sheetnames:
        if not feuille.isdigit():
            continue
        entete = None
        for ligne in classeur[feuille].iter_rows(values_only=True):
            if entete is None:
                if ligne[2] and str(ligne[2]).startswith("0 à 4"):
                    entete = [int(re.match(r"\d+", str(x))[0]) if x and str(x)[0].isdigit() else None for x in ligne]
                continue
            code = str(ligne[0] or "").strip()
            if not isinstance(ligne[2], (int, float)):
                continue
            for sexe, debut in (("h", 23), ("f", 44)):
                if not isinstance(ligne[debut], (int, float)):
                    continue
                totaux.append((code, feuille, sexe, round(ligne[debut + 20])))
                ages += [(code, feuille, sexe, entete[debut + i], round(ligne[debut + i])) for i in range(20) if ligne[debut + i] is not None]
    remplir(con, "brut_population", "departement varchar, annee smallint, sexe varchar, age tinyint, habitants integer", ages)
    remplir(con, "brut_population_totaux", "departement varchar, annee smallint, sexe varchar, habitants integer", totaux)
    pyramide = []
    classeur = openpyxl.load_workbook(d / "pyramide_3_Pop1janv_age.xlsx", read_only=True)
    for feuille in classeur.sheetnames:
        for ligne in classeur[feuille].iter_rows(min_row=6, values_only=True):
            age = re.match(r"\s*(\d+)", str(ligne[1] or ""))
            if age and isinstance(ligne[3], (int, float)):
                pyramide += [(feuille, "h", age[1], ligne[3]), (feuille, "f", age[1], ligne[4])]
    remplir(con, "brut_pyramide", "annee smallint, sexe varchar, age smallint, habitants integer", pyramide)


def charger_voitures(con, d):
    con.execute(f"create or replace view brut_voitures as select * from '{d}/voitures_communes.parquet'")


def charger_chomage(con, d):
    lignes = []
    for serie in ET.fromstring(gzip.open(d / "chomage_TAUX-CHOMAGE.xml.gz").read()).iter("Series"):
        lignes += [(serie.get("REF_AREA"), o.get("TIME_PERIOD").replace("-Q", "T"), o.get("OBS_VALUE")) for o in serie.iter("Obs")]
    remplir(con, "brut_chomage", "zone varchar, trimestre varchar, taux double", lignes)


# ---------------------------------------------------------------- 2. contrôler

def controler(con) -> int:
    texte, faits = (ICI / "sql" / "90_controles.sql").read_text(encoding="utf8"), 0
    for titre, requete in re.findall(r"-- contrôle : (.+?)\n(.+?);\s*(?=\n--|\Z|\n\n)", texte, flags=re.S):
        lignes = con.execute(requete).fetchall()
        if lignes:
            raise SystemExit(f"Contrôle raté : {titre}\n{lignes[:5]}")
        faits += 1
        print("  ok ", titre)
    return faits


# ---------------------------------------------------------------- 3. écrire

def lambert93(lon: float, lat: float) -> tuple[float, float]:
    """La projection officielle de la France métropolitaine, en mètres."""
    n, c, xs, ys, e = 0.7256077650532670, 11754255.4261, 700000.0, 12655612.0499, 0.08181919104281579
    phi = math.radians(lat)
    iso = math.log(math.tan(math.pi / 4 + phi / 2) * ((1 - e * math.sin(phi)) / (1 + e * math.sin(phi))) ** (e / 2))
    r, g = c * math.exp(-n * iso), n * math.radians(lon - 3)
    return xs + r * math.sin(g), ys - r * math.cos(g)


def aire(p: list) -> float:
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2)


def ecrire_france(con, d):
    """Le fond de carte : 101 départements entre -1000 et 1000, l'outre-mer rangé dans l'Atlantique, la petite couronne en loupe."""
    formes = {f["properties"]["code"]: f["geometry"] for f in json.loads((d / "departements-1000m.geojson").read_text(encoding="utf8"))["features"]}
    ranges = {"971": (-880, 330), "972": (-880, 500), "973": (-880, 670), "974": (-710, 500), "976": (-710, 670)}   # choix de présentation
    loupe, centre_loupe, zoom = ("75", "92", "93", "94"), (-700, -800), 5.0

    def polygones(code, projeter, mini):
        geo = formes[code]
        sorties = []
        for poly in geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]:
            p = []
            for lon, lat in poly[0][:-1]:
                q = tuple(round(v) for v in projeter(lon, lat))
                if not p or q != p[-1]:
                    p.append(q)
            if len(p) > 2 and aire(p) >= mini:
                sorties.append(p)
        return sorted(sorties, key=aire, reverse=True)

    metropole = lambda lon, lat: ((lambert93(lon, lat)[0] - 670000) / 570, -(lambert93(lon, lat)[1] - 6580000) / 570)
    x0, y0 = metropole(2.35, 48.86)
    agrandi = lambda lon, lat: tuple((v - o) * zoom + c for v, o, c in zip(metropole(lon, lat), (x0, y0), centre_loupe))
    lignes = []
    for code, nom, dans, prefecture in con.execute("select code, nom, dans, prefecture from departements order by code").fetchall():
        fiche = {"code": code, "nom": nom, "dans": dans, "prefecture": prefecture}
        if code in ranges:
            brut = [p[0] for p in (formes[code]["coordinates"] if formes[code]["type"] == "MultiPolygon" else [formes[code]["coordinates"]])]
            lon0, lat0 = [(min(q[i] for p in brut for q in p) + max(q[i] for p in brut for q in p)) / 2 for i in (0, 1)]
            k = math.cos(math.radians(lat0))
            taille = max(max(abs(q[0] - lon0) * k, abs(q[1] - lat0)) for p in brut for q in p)
            fiche["contours"] = polygones(code, lambda lon, lat: (ranges[code][0] + (lon - lon0) * k / taille * 68, ranges[code][1] - (lat - lat0) / taille * 68), 6)
        else:
            fiche["contours"] = polygones(code, metropole, 8)
        if code in loupe:
            fiche["loupe"] = polygones(code, agrandi, 8)
        for cle in ("contours", "loupe"):
            if cle in fiche:
                fiche[cle] = [[v for q in p for v in q] for p in fiche[cle]]
        lignes.append(fiche)
    villes = con.execute(f"""
        select any_value(c2.nom), v.departement, sum(v.voitures) as n
        from voitures v join communes c on c.commune = v.commune join communes c2 on c2.commune = c.ville
        where v.annee = 2026 group by c.ville, v.departement having n >= {SEUIL_VILLE} order by n desc""").fetchall()
    ecrire("commun/france.json", {"departements": lignes, "villes": [[n.replace("'", "’"), dep] for n, dep, _ in villes]})


def ecrire_prenoms(con, _):
    debut, fin = con.execute("select min(annee), max(annee) from prenoms_france").fetchone()
    lignes = con.execute("""
        select p.prenom, p.sexe, p.meilleur_rang, p.annee_meilleur_rang, list([n.annee, n.naissances] order by n.annee)
        from prenoms p join prenoms_france n using (prenom, sexe)
        group by all order by any_value(p.total) desc, p.prenom, p.sexe""").fetchall()
    sortie = []
    for prenom, sexe, rang, annee_rang, points in lignes:
        valeurs = [0] * (fin - debut + 1)
        for annee, v in points:
            valeurs[annee - debut] = v // 5
        sortie.append(f"{prenom};{sexe};{base36(rang or 0)};{base36((annee_rang or debut) - debut)};{suite(valeurs)}")
    ecrire("prenoms/donnees/prenoms.txt", "\n".join(sortie) + "\n")
    codes = [c for (c,) in con.execute("select distinct departement from prenoms_departement order by 1").fetchall()]
    rang_code, noms, numeros = {c: i for i, c in enumerate(codes)}, [], {}
    premiers = {s: [[] for _ in range(fin - debut + 1)] for s in "fm"}
    for sexe, annee, dep, prenom, n, total in con.execute("select * from prenoms_premiers order by annee, departement").fetchall():
        if prenom not in numeros:
            numeros[prenom] = len(noms)
            noms.append(prenom)
        premiers[sexe][annee - debut].append(f"{base36(rang_code[dep])}.{base36(numeros[prenom])}.{base36(round(1000 * n / total))}")
    totaux = {s: [[0] * len(codes) for _ in range((fin - debut) // 10 + 1)] for s in "fm"}
    for sexe, annee, dep, n in con.execute("select sexe, annee, departement, naissances from prenoms_departement_annee").fetchall():
        totaux[sexe][(annee - debut) // 10][rang_code[dep]] += n
    ecrire("prenoms/donnees/carte.json", {"departements": codes, "prenoms": noms, "totaux": totaux, **{s: [" ".join(a) for a in l] for s, l in premiers.items()}})
    lettres: dict[str, list[str]] = {}
    for prenom, sexe, points in con.execute("select prenom, sexe, list([decennie::varchar, departement, naissances::varchar] order by decennie, departement) from prenoms_decennie group by all order by prenom, sexe").fetchall():
        blocs: dict[str, list[str]] = {}
        for d, dep, n in points:
            blocs.setdefault(d, []).append(f"{base36(rang_code[dep])}.{base36(int(n) // 5)}")
        lettres.setdefault(unicodedata.normalize("NFD", prenom)[0].lower(), []).append(f"{prenom};{sexe};" + ";".join(f"{base36((int(d) - debut) // 10)}:{' '.join(p)}" for d, p in blocs.items()))
    for lettre, l in lettres.items():
        ecrire(f"prenoms/donnees/departements/{lettre}.txt", "\n".join(l) + "\n")
    colonne = lambda q: {s: [n for (n,) in con.execute(q, [s]).fetchall()] for s in "fm"}
    ecrire("prenoms/donnees/infos.json", {
        "debut": debut, "fin": fin, "seuil_carte": SEUIL_CARTE, "controles": con.controles,
        "lignes": con.execute("select (select count(*) from brut_prenoms_nat) + (select count(*) from brut_prenoms_dpt)").fetchone()[0],
        "prenoms": len(lignes), "naissances": con.execute("select sum(naissances) from prenoms_france").fetchone()[0],
        "totaux": colonne("select naissances from prenoms_annee where sexe = ? order by annee"),
        "moitie": colonne("select pour_la_moitie from prenoms_variete where sexe = ? order by annee"),
    })


def nom_station(nom: str) -> str:
    """ST ETIENNE-BOUTHEON devient Saint-Étienne-Bouthéon (voir stations.csv). Les sigles des réseaux de mesure disparaissent."""
    nom = re.sub(r"(_SAPC| SA|-INRAE| *- AERO)$", "", nom).strip()
    propres = dict(l.split(";") for l in (ICI / "stations.csv").read_text(encoding="utf8").splitlines() if ";" in l)
    if nom not in propres:
        raise SystemExit(f"Station sans nom lisible, à ajouter dans stations.csv : {nom}")
    return propres[nom]


def ecrire_climat(con, _):
    debut, fin = con.execute("select min(annee), max(annee) from climat").fetchone()
    annees = range(debut, fin + 1)
    fiches = {}
    for mesure, dep, nom, altitude, chez_lui in con.execute("select mesure, departement, nom, altitude, chez_lui from stations order by departement, mesure desc").fetchall():
        fiches.setdefault(dep, {})[mesure] = {"nom": nom_station(nom), "altitude": altitude, "voisin": not chez_lui}
    for dep, f in fiches.items():
        ecarts = dict(con.execute("select annee, ecart from climat where departement = ?", [dep]).fetchall())
        jours = {a: (c, g) for a, c, g in con.execute("select annee, jours_chauds, jours_gel from climat_jours where departement = ?", [dep]).fetchall()}
        f["normale"] = round(con.execute("select avg(temperature) from climat where departement = ? and annee between 1961 and 1990", [dep]).fetchone()[0] * 100)
        f["ecart"] = [round(ecarts[a] * 100) if a in ecarts else None for a in annees]
        f["chaud"], f["gel"] = ([jours[a][i] if a in jours else None for a in annees] for i in (0, 1))
    france = {a: (e, n) for a, e, n in con.execute("select * from climat_france").fetchall()}
    ecrire("climat/donnees/climat.json", {
        "debut": debut, "fin": fin, "jour": con.execute("select max(cast(NBTX as int)) from brut_meteo where AAAAMM = (select max(AAAAMM) from brut_meteo)").fetchone()[0], "controles": con.controles,
        "lignes": con.execute("select (select count(*) from brut_meteo) + (select count(*) from brut_lsh)").fetchone()[0],
        "stations": con.execute("select count(distinct NUM_POSTE) from brut_meteo").fetchone()[0],
        "france": [round(france[a][0] * 100) for a in annees], "suivis": [france[a][1] for a in annees], "departements": fiches,
    })
    tous_les_mois = {}
    for dep, poste in con.execute("select departement, poste from stations where mesure = 'temperature' order by departement").fetchall():
        mois = {(a, m): t for a, m, t in con.execute("select annee, mois, (tn + tx) / 2 from temperatures_mois where poste = ?", [poste]).fetchall()}
        normale = [round(sum(mois[a, m] for a in range(1961, 1991)) / 30 * 10) for m in range(1, 13)]
        tous_les_mois[dep] = {"normale": normale, "mois": {a: [round(mois[a, m] * 10) for m in range(1, 13)] for a in annees if all((a, m) in mois for m in range(1, 13))}}
    ecrire("climat/donnees/mois.json", tous_les_mois)


def ecrire_ages(con, _):
    lignes = []
    for annee, sexe, l in con.execute("select annee, sexe, list(habitants order by age) from (select a.annee, a.sexe, a.age, a.habitants from ages_france a) group by all order by annee, sexe desc").fetchall():
        lignes.append(f"{annee};{sexe};{suite(l)}")
    ecrire("ages/donnees/france.txt", "\n".join(lignes) + "\n")
    lignes, fin = [], con.execute("select max(annee) from ages_departement").fetchone()[0]
    for dep, sexe, debut, points in con.execute("select departement, sexe, min(annee), list([annee, age, habitants]) from ages_departement group by departement, sexe order by departement, sexe desc").fetchall():
        v = {(a, age): n for a, age, n in points}   # outre-mer, de 1990 à 1998 : la dernière tranche est « 90 ans et plus »
        lignes.append(f"{dep};{sexe};{debut};{suite([v.get((a, age), 0) for a in range(debut, fin + 1) for age in range(0, 100, 5)])}")
    ecrire("ages/donnees/departements.txt", "\n".join(lignes) + "\n")
    ecrire("ages/donnees/infos.json", {
        "controles": con.controles, "lignes": con.execute("select (select count(*) from brut_population) + (select count(*) from brut_pyramide)").fetchone()[0],
        "habitants": con.execute("select sum(habitants) from ages_france where annee = 2026").fetchone()[0],
    })


def ecrire_voitures(con, _):
    debut, fin = con.execute("select min(annee), max(annee) from voitures").fetchone()
    cube = lambda ou, cle: con.execute(f"""
        select {cle} as lieu, annee, energie, sum(voitures) filter (where particulier) as p, sum(voitures) as t
        from voitures {ou} group by all""").fetchall()

    def blocs(lignes):
        """Pour chaque lieu, deux blocs (toutes les voitures, celles des particuliers) de cinq énergies puis « autre », seize années chacune."""
        lieux = {}
        for lieu, annee, energie, p, t in lignes:
            tous, part = lieux.setdefault(lieu, ([0] * 96, [0] * 96))
            i = ENERGIES.index(energie) * (fin - debut + 1) + annee - debut
            tous[i], part[i] = t, p or 0
        return {k: (suite(a), suite(b)) for k, (a, b) in lieux.items()}

    departements = blocs(cube("where departement <> '00'", "departement"))
    departements["france"] = blocs(cube("", "'france'"))["france"]
    ecrire("voitures/donnees/departements.json", {
        "debut": debut, "fin": fin, "energies": ENERGIES, "controles": con.controles,
        "lignes": con.lignes_voitures, "communes": con.execute("select count(distinct ville) from communes").fetchone()[0], "lieux": departements,
    })
    noms = dict(con.execute("select commune, nom from communes").fetchall())
    communes = blocs(cube("join communes using (commune)", "ville"))
    voitures_2026 = dict(con.execute("select ville, sum(voitures) from voitures join communes using (commune) where annee = 2026 group by ville").fetchall())
    par_departement, index = {}, []
    for ville, (tous, part) in sorted(communes.items()):
        dep = ville[:3] if ville.startswith("97") else ville[:2]
        nom = noms[ville].replace("'", "’")
        par_departement.setdefault(dep, []).append(f"{ville};{nom};{tous};{part}")
        index.append((-voitures_2026.get(ville, 0), f"{ville};{nom}"))
    for dep, l in par_departement.items():
        ecrire(f"voitures/donnees/communes/{dep}.txt", "\n".join(l) + "\n")
    # La liste pour la recherche, des plus grandes communes aux plus petites.
    ecrire("voitures/donnees/communes.txt", "\n".join(l for _, l in sorted(index)) + "\n")


def ecrire_chomage(con, _):
    zones = {}
    for zone, debut, l in con.execute("select zone, min(annee), list(round(taux * 10)::int order by annee, trimestre) from chomage group by zone order by zone").fetchall():
        zones[zone] = {"debut": debut, "taux": l}
    fin = con.execute("select max(annee * 10 + trimestre) from chomage").fetchone()[0]
    ecrire("chomage/donnees/chomage.json", {"debut": 1982, "fin": [fin // 10, fin % 10], "controles": con.controles, "lignes": con.execute("select count(*) from brut_chomage").fetchone()[0], "zones": zones})


class Base:
    """La base DuckDB, plus deux nombres que tous les sites affichent."""

    def __init__(self, chemin=":memory:"):
        self._con, self.controles, self.lignes_voitures = duckdb.connect(chemin), 0, 0

    def __getattr__(self, nom):
        return getattr(self._con, nom)


def main() -> None:
    dossier = pathlib.Path(sys.argv[1]).resolve()
    con = Base()
    con.create_function("joli", joli, ["VARCHAR"], "VARCHAR")
    con.execute(f"set variable seuil_carte = {SEUIL_CARTE}")
    con.lignes_voitures = json.loads((dossier / "journal.json").read_text(encoding="utf8"))["voitures"]["lignes"]
    print("Charger")
    for etape in (charger_departements, charger_prenoms, charger_meteo, charger_population, charger_voitures, charger_chomage):
        etape(con, dossier)
    print("Transformer")
    for fichier in ("10_prenoms", "20_climat", "30_ages", "40_voitures", "50_chomage"):
        con.execute((ICI / "sql" / f"{fichier}.sql").read_text(encoding="utf8"))
    print("Contrôler")
    con.controles = controler(con)
    print("Écrire")
    for etape in (ecrire_france, ecrire_prenoms, ecrire_climat, ecrire_ages, ecrire_voitures, ecrire_chomage):
        etape(con, dossier)


if __name__ == "__main__":
    main()

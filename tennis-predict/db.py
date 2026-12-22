"""Base SQLite : schéma, ingestion, nettoyage, contrôles qualité.  Usage : python3 db.py [--reconstruire]"""
import collections, csv, difflib, json, re, sqlite3, sys, time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from model import DATA, OTHER, SLAM, anagram, espn_surface, fl, key
DB = DATA / "tennis.db"
SCHEMA = """
CREATE TABLE IF NOT EXISTS joueurs(tour TEXT, cle TEXT, nom TEXT, id_source TEXT, pays TEXT, main TEXT, taille REAL, ne REAL, PRIMARY KEY(tour,cle)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS matchs(id TEXT PRIMARY KEY, tour TEXT, jour TEXT, tournoi TEXT, niveau TEXT, principal INT, surface TEXT, tour_match TEXT, sets_max INT,
  vainqueur TEXT, perdant TEXT, score TEXT, jeux_v INT, jeux_p INT, abandon INT, rang_v REAL, rang_p REAL, pts_v REAL, pts_p REAL,
  sv_v REAL, sv_p REAL, minutes REAL, source TEXT, stats TEXT) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS i_jour ON matchs(tour,jour);
CREATE TABLE IF NOT EXISTS classement(tour TEXT, cle TEXT, date TEXT, rang INT, points REAL, PRIMARY KEY(tour,cle)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS a_venir(id TEXT PRIMARY KEY, tour TEXT, debut TEXT, tournoi TEXT, surface TEXT, tour_match TEXT, sets_max INT, grand_chelem INT, a TEXT, b TEXT, nom_a TEXT, nom_b TEXT, vu TEXT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS calendrier(tour TEXT, id TEXT, nom TEXT, debut TEXT, fin TEXT, ville TEXT, surface TEXT, PRIMARY KEY(tour,id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS modeles(version TEXT, tour TEXT, cree TEXT, rapport TEXT, actif INT, PRIMARY KEY(version,tour)) WITHOUT ROWID;
-- Un pronostic est écrit AVANT le match et jamais modifié ; seul le résultat est ajouté ensuite.
CREATE TABLE IF NOT EXISTS pronostics(match_id TEXT, version TEXT, tour TEXT, fait_le TEXT, debut TEXT, a TEXT, b TEXT, p_a REAL, gagnant TEXT, avis TEXT, PRIMARY KEY(match_id,version)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS executions(quand TEXT, etape TEXT, duree REAL, detail TEXT);
"""
MATCH = "INSERT OR IGNORE INTO matchs VALUES(" + ",".join("?" * 24) + ")"

def connect():
    c = sqlite3.connect(DB); c.executescript(SCHEMA); return c

def games(sc):
    v = p = 0
    for x, y in re.findall(r"(\d+)-(\d+)", re.sub(r"\(\d+\)|\[[^\]]*\]", "", sc)):
        x, y = int(x), int(y)
        if max(x, y) <= 80: v += x; p += y      # > 80 : saisie aberrante
    return v, p

STATS = ("ace", "df", "svpt", "1stIn", "1stWon", "2ndWon", "SvGms", "bpSaved", "bpFaced")
def raw_stats(r):
    v = [fl(r.get(f"{s}_{k}")) for s in "wl" for k in STATS]
    return None if None in v else ",".join(str(int(x)) for x in v)

def history(c, tour, rep):
    second = {"atp": "qual_chall", "wta": "qual_itf"}[tour]; raw = []; info = {}; cnt = collections.Counter(); names = {}
    for y in range(2000, 2027):
        for part, main in ((f"{tour}_matches_{y}", 1), (f"{tour}_matches_{second}_{y}", 0)):
            f = DATA / tour / f"{part}.csv"
            if not f.exists(): rep["fichiers absents"] += 1; continue
            for r in csv.DictReader(open(f, encoding="utf8")):
                rep["lignes lues"] += 1; sc = r["score"] or ""; t = r["tourney_date"]
                if not (t and r["winner_name"] and r["loser_name"]): rep["rejet : ligne incomplète"] += 1; continue
                if "W/O" in sc or "DEF" in sc.upper(): rep["rejet : match non joué"] += 1; continue
                if r["winner_id"] == r["loser_id"]: rep["rejet : même joueur"] += 1; continue
                d = date(int(t[:4]), int(t[4:6]), int(t[6:8])) + timedelta((SLAM if r["tourney_level"] == "G" else OTHER).get(r["round"], 0))
                for s in ("winner", "loser"):
                    i = r[s + "_id"]; cnt[i] += 1; names[i] = r[s + "_name"]; a = fl(r[s + "_age"]); o = info.get(i, (None,) * 4)
                    info[i] = (r[s + "_ioc"] or o[0], r[s + "_hand"] or o[1], fl(r[s + "_ht"]) or o[2], (d.toordinal() - a * 365.25) if a else o[3])
                raw.append((r, d, main, sc))
    # Homonymes : le joueur le plus actif garde le nom simple, les autres reçoivent un suffixe
    by = collections.defaultdict(list)
    for i, n in names.items(): by[key(n)].append(i)
    ident = {}
    for k, ids in by.items():
        ids.sort(key=lambda i: -cnt[i]); b0 = info[ids[0]][3]
        for j, i in enumerate(ids):      # même nom et même naissance (ou naissance inconnue) = même personne
            b = info[i][3]; same = j == 0 or b is None or b0 is None or abs(b - b0) < 200
            ident[i] = k if same else f"{k} #{i}"; rep["fiches fusionnées"] += same and j > 0; rep["homonymes séparés"] += not same
    rep["joueurs"] = len(set(ident.values()))
    c.executemany("INSERT OR REPLACE INTO joueurs VALUES(?,?,?,?,?,?,?,?)", [(tour, ident[i], names[i], i, *info[i]) for i in sorted(names, key=lambda i: cnt[i])])
    rows, seen = [], set()
    for r, d, main, sc in raw:
        w, l = ident[r["winner_id"]], ident[r["loser_id"]]; u = (r["tourney_id"], w, l, r["round"])
        if u in seen: rep["rejet : doublon"] += 1; continue
        seen.add(u); st = [fl(r.get(k)) for k in ("w_svpt", "w_1stWon", "w_2ndWon", "l_svpt", "l_1stWon", "l_2ndWon")]; sv = (None, None)
        if None not in st and st[0] >= 20 and st[3] >= 20:
            sv = ((st[1] + st[2]) / st[0], (st[4] + st[5]) / st[3])
            if not all(.2 < v < .98 for v in sv): sv = (None, None); rep["stats de service aberrantes ignorées"] += 1
        rep["avec stats de service"] += sv[0] is not None
        rows.append((":".join(map(str, (tour, *u))), tour, str(d), r["tourney_name"], r["tourney_level"], int(main and r["tourney_level"] != "D"),
                     {"Carpet": "Hard", "": "Hard"}.get(r["surface"].capitalize(), r["surface"].capitalize()), r["round"], 5 if r["best_of"] == "5" else 3, w, l, sc, *games(sc),
                     int("RET" in sc), fl(r["winner_rank"]), fl(r["loser_rank"]), fl(r["winner_rank_points"]), fl(r["loser_rank_points"]), *sv, fl(r["minutes"]), "archive", raw_stats(r) if sv[0] else None))
    c.executemany(MATCH, rows)

ALIAS = {"catherine mcnally": "caty mcnally", "abdullah shelbayh": "abedallah shelbayh"}
LOG = {}
def resolver(c, tour):
    """Nom ESPN -> clé joueur ; crée le joueur s'il est vraiment nouveau."""
    known = {k for k, in c.execute("SELECT cle FROM joueurs WHERE tour=?", (tour,))}; ana = {anagram(k): k for k in known if "#" not in k}
    active = {k for q in ("vainqueur", "perdant") for k, in c.execute(f"SELECT DISTINCT {q} FROM matchs WHERE tour=? AND source='archive' AND jour>'2025-01-01'", (tour,))}
    def near(k):
        """Variantes d'écriture d'un joueur actif : un nom contenu dans l'autre, ou même nom de famille et prénom très proche."""
        t = k.split(); S = set(t)
        sub = [q for q in active if len(S & set(q.split())) >= 2 and (S <= set(q.split()) or set(q.split()) <= S)]
        if len(sub) == 1: return sub[0]
        sim = [q for q in active if len(t) == len(q.split()) == 2 and q.split()[-1] == t[-1] and difflib.SequenceMatcher(None, q.split()[0], t[0]).ratio() >= .7]
        return sim[0] if len(sim) == 1 and not sub else None
    def f(name):
        k = key(name); k = ALIAS.get(k, k)
        if k in known: return k
        a = ana.get(anagram(k)) or near(k)
        if a:
            if a not in LOG: LOG[k] = a
            ana[anagram(k)] = a; return a
        c.execute("INSERT INTO joueurs(tour,cle,nom) VALUES(?,?,?)", (tour, k, name)); known.add(k); ana[anagram(k)] = k; return k
    return f

ROUND = {"Round 1": "R1", "Round 2": "R2", "Round 3": "R3", "Round 4": "R16", "Quarterfinal": "QF", "Semifinal": "SF", "Final": "F", "Round Robin": "RR"}
def recent(c, tour, rep):
    f = DATA / "espn" / f"{tour}_results.csv"
    if not f.exists(): return
    res = resolver(c, tour); rows = []
    have = set(c.execute("SELECT vainqueur,perdant FROM matchs WHERE tour=? AND source='archive' AND jour>='2026-05-01'", (tour,)))
    for r in csv.DictReader(open(f, encoding="utf8")):
        if r["event"].startswith("Next Gen"): continue
        w, l = res(r["winner"]), res(r["loser"])
        if r["date"] < "2026-06-09" and (w, l) in have: rep["récent déjà dans l'archive"] += 1; continue
        q = "Qualifying" in r["round"]; g = r["major"] == "1"
        rows.append((f"espn:{r['id']}", tour, r["date"], r["event"], "G" if g else "T", int(not q), espn_surface(r), "Q" if q else ROUND.get(r["round"], r["round"]),
                     5 if tour == "atp" and g and not q else 3, w, l, r["score"], *games(r["score"]), int("RETIRED" in r["status"]), *(None,) * 7, "espn", None))
    n = c.execute("SELECT count(*) FROM matchs").fetchone()[0]; c.executemany(MATCH, rows)
    rep["matchs récents ajoutés"] = c.execute("SELECT count(*) FROM matchs").fetchone()[0] - n
    j = json.load(open(DATA / "espn" / f"{tour}_rankings.json")); c.execute("DELETE FROM classement WHERE tour=?", (tour,))
    c.executemany("INSERT OR REPLACE INTO classement VALUES(?,?,?,?,?)", [(tour, res(n), j["date"], r, p) for n, r, p in j["ranks"]])

def fixtures(c, tour, days=35):
    """Calendrier et futurs matchs dont les deux joueurs sont connus."""
    from concurrent.futures import ThreadPoolExecutor
    from fetch_espn import get, matches
    res = resolver(c, tour); now = datetime.now(timezone.utc); t0 = now.date(); ds = [t0 + timedelta(i) for i in range(0, days, 5)]
    with ThreadPoolExecutor(4) as x: J = list(x.map(lambda d: get(f"{tour}/scoreboard?dates={d:%Y%m%d}"), ds))
    c.execute("DELETE FROM a_venir WHERE tour=?", (tour,)); c.execute("DELETE FROM calendrier WHERE tour=?", (tour,))
    for js in J:
        for ev, m, p in matches(js, tour):
            city = (m.get("venue") or {}).get("fullName", ""); g = bool(ev.get("major"))
            sf = espn_surface(dict(city=city, date=m["date"][:10], event=ev["name"]))
            if m["status"]["type"]["state"] != "post":
                c.execute("INSERT OR REPLACE INTO calendrier VALUES(?,?,?,?,?,?,?)", (tour, ev["id"], ev["name"], ev["date"][:10], ev.get("endDate", "")[:10], city, sf))
            nm = [q["athlete"].get("displayName", "TBD") for q in p]
            if m["status"]["type"]["state"] != "pre" or any(v in ("TBD", "", "Bye") for v in nm): continue
            r = m["round"]["displayName"]; q = "Qualifying" in r
            c.execute("INSERT OR REPLACE INTO a_venir VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", (f"espn:{m['id']}", tour, m["date"], ev["name"], sf, r,
                      5 if tour == "atp" and g and not q else 3, int(g), res(nm[0]), res(nm[1]), *nm, now.isoformat(timespec="seconds")))
    return c.execute("SELECT count(*) FROM a_venir WHERE tour=?", (tour,)).fetchone()[0]

def quality(c):
    one = lambda s: c.execute(s).fetchone()[0]
    T = {"vainqueur inconnu de la table joueurs": one("SELECT count(*) FROM matchs m LEFT JOIN joueurs j ON j.tour=m.tour AND j.cle=m.vainqueur WHERE j.cle IS NULL"),
         "perdant inconnu de la table joueurs": one("SELECT count(*) FROM matchs m LEFT JOIN joueurs j ON j.tour=m.tour AND j.cle=m.perdant WHERE j.cle IS NULL"),
         "joueur contre lui-même": one("SELECT count(*) FROM matchs WHERE vainqueur=perdant"),
         "surface inconnue": one("SELECT count(*) FROM matchs WHERE surface NOT IN('Hard','Clay','Grass')"),
         "date dans le futur": one("SELECT count(*) FROM matchs WHERE jour>date('now','+1 day')"),
         "match récent en double": one("SELECT count(*) FROM (SELECT 1 FROM matchs WHERE source='espn' GROUP BY tour,jour,vainqueur,perdant HAVING count(*)>1)")}
    return T

def main():
    t = time.time()
    if "--reconstruire" in sys.argv and DB.exists():      # la base se régénère, mais jamais le journal des pronostics
        c = connect(); c.execute("DELETE FROM matchs"); c.execute("DELETE FROM joueurs"); c.commit()
    c = connect()
    for tour in ("atp", "wta"):
        rep = collections.Counter()
        if not c.execute("SELECT 1 FROM matchs WHERE tour=? AND source='archive' LIMIT 1", (tour,)).fetchone(): history(c, tour, rep)
        recent(c, tour, rep); c.commit(); print(tour.upper(), dict(rep))
        print("   futurs matchs connus :", fixtures(c, tour)); c.commit()
    print("RAPPROCHEMENTS", LOG)
    q = quality(c); print("CONTRÔLES", q); print("total", c.execute("SELECT tour,count(*),min(jour),max(jour) FROM matchs GROUP BY tour").fetchall())
    c.execute("INSERT INTO executions VALUES(?,?,?,?)", (datetime.now(timezone.utc).isoformat(timespec="seconds"), "ingestion", time.time() - t, json.dumps(q, ensure_ascii=False))); c.commit()
    if any(v for k, v in q.items() if k != "match récent en double"): sys.exit("Contrôle qualité en échec : arrêt avant entraînement.")
if __name__ == "__main__": main()

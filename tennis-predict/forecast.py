"""Pronostics automatiques des futurs matchs, vérification des anciens, export pour la page."""
import base64, csv, json, pickle, sys
from datetime import date, datetime, timezone
import numpy as np
from db import connect
from features import replay, vector
from markov import live, set_scores, solve
from model import DATA, ROOT
JOURNAL = DATA / "journal.csv"; SURF = ("Hard", "Clay", "Grass")

def state(c, tour):
    """Modèle actif + forces des joueurs à jour + classement du moment."""
    M = pickle.load(open(ROOT / "models" / f"{tour}.pkl", "rb")); M["modele"].knn.n_jobs = -1; R, _, _ = replay(tour, since=2100)
    rk = {k: (r, p) for k, r, p in c.execute("SELECT cle,rang,points FROM classement WHERE tour=?", (tour,))}
    for k, p in R.p.items():
        if k in rk: p.rank, p.pts = rk[k]; p.best = min(p.best, p.rank)
        elif p.rank and p.rank <= len(rk): p.rank = len(rk) + 50
    return R, M

def proba(R, M, rows, day=None):
    """rows : (a, b, surface, sets, niveau, jour)"""
    return M["modele"].predict(np.array([vector(R, a, b, s, bo, lv, d) for a, b, s, bo, lv, d in rows]))

def mean_serve(R, a, b, surf): return min(.75, max(.48, R.mu[surf][0] + (a.s - b.r + b.s - a.r) / 2))

def forecast(c, tour, R, M):
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    F = c.execute("SELECT id,debut,surface,sets_max,grand_chelem,a,b FROM a_venir WHERE tour=? AND debut>?", (tour, now)).fetchall()
    if F:
        P = proba(R, M, [(R.get(a, None, 1), R.get(b, None, 1), s, bo, "G" if g else "T", date.fromisoformat(d[:10])) for _, d, s, bo, g, a, b in F])
        for (i, d, *_, a, b), p in zip(F, P):
            if not c.execute("SELECT 1 FROM pronostics WHERE match_id=?", (i,)).fetchone():
                c.execute("INSERT INTO pronostics VALUES(?,?,?,?,?,?,?,?,NULL)", (i, M["version"], tour, now, d, a, b, float(p)))
    return len(F)

def settle(c):
    c.execute("UPDATE pronostics SET gagnant=(SELECT vainqueur FROM matchs WHERE id=match_id) WHERE gagnant IS NULL")

COLS = "match_id,version,tour,fait_le,debut,a,b,p_a,gagnant".split(",")
def journal_in(c):
    if JOURNAL.exists():
        for r in csv.DictReader(open(JOURNAL, encoding="utf8")): c.execute("INSERT OR IGNORE INTO pronostics VALUES(?,?,?,?,?,?,?,?,?)", [r[k] or None for k in COLS])
def journal_out(c):
    with open(JOURNAL, "w", newline="", encoding="utf8") as f:
        w = csv.writer(f); w.writerow(COLS); w.writerows(c.execute(f"SELECT {','.join(COLS)} FROM pronostics ORDER BY debut,match_id"))

def export(c, tour, R, M, top=250):
    names = dict(c.execute("SELECT cle,nom FROM joueurs WHERE tour=?", (tour,))); today = date.today(); o = today.toordinal()
    P = sorted((p for p in R.p.values() if p.last and p.last > o - 365 and p.n >= 20), key=lambda p: (p.rank or 9999, -p.elo))[:top]; ix = {p.name: i for i, p in enumerate(P)}
    pct = lambda f: [int(round(100 * r / (len(P) - 1))) for r in np.argsort(np.argsort([f(p) for p in P]))]
    cols = [pct(lambda p: p.elo)] + [pct(lambda p, s=s: p.es.get(s, p.elo)) for s in SURF] + [pct(lambda p: p.s), pct(lambda p: p.r), pct(lambda p: p.lf)]
    I, J = np.triu_indices(len(P), 1); out = {}
    for bo in ((3, 5) if tour == "atp" else (3,)):
        for k, s in enumerate(SURF):
            q = proba(R, M, [(P[i], P[j], s, bo, "G" if bo == 5 else "T", today) for i, j in zip(I, J)])
            out[f"{bo}{k}"] = base64.b64encode(np.round(q * 65535).astype("<u2").tobytes()).decode()
    h = {}
    for a, b in c.execute("SELECT vainqueur,perdant FROM matchs WHERE tour=? AND principal=1", (tour,)):
        if a in ix and b in ix: i, j = ix[a], ix[b]; e = h.setdefault((min(i, j), max(i, j)), [0, 0]); e[i > j] += 1
    rep = json.load(open(ROOT / "models" / f"rapport_{tour}.json")); nm = lambda k: names.get(k, k.title())
    fx = [dict(d=d, t=t, s=SURF.index(s), r=r, bo=bo, g=g, a=na, b=nb, p=p, i=ix.get(a, -1), j=ix.get(b, -1)) for d, t, s, r, bo, g, a, b, na, nb, p in
          c.execute("SELECT v.debut,v.tournoi,v.surface,v.tour_match,v.sets_max,v.grand_chelem,v.a,v.b,v.nom_a,v.nom_b,p.p_a FROM a_venir v JOIN pronostics p ON p.match_id=v.id WHERE v.tour=? ORDER BY v.debut", (tour,)) if d[:10] >= str(today)]
    done = [[d[:10], nm(a), nm(b), p, int(g == a)] for d, a, b, p, g in c.execute("SELECT debut,a,b,p_a,gagnant FROM pronostics WHERE tour=? AND gagnant IS NOT NULL ORDER BY debut DESC", (tour,))]
    back = [[str(date.fromordinal(d)), nm(a), nm(b), p, 1] for d, a, b, p in json.load(open(ROOT / "models" / f"derniers_{tour}.json"))][::-1][:12]
    return dict(maj=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), dernier=c.execute("SELECT max(jour) FROM matchs WHERE tour=?", (tour,)).fetchone()[0],
                joueurs=[[nm(p.name), p.rank and int(p.rank), *(k[i] for k in cols), round(p.s, 4), round(p.r, 4)] for i, p in enumerate(P)],
                mu=[round(R.mu[s][0], 4) for s in SURF], proba=out, face=[[*k, *v] for k, v in h.items()], avenir=fx, reel=dict(n=len(done), bon=sum((x[3] > .5) == bool(x[4]) for x in done), l=done[:12]),
                retro=back, calendrier=c.execute("SELECT nom,debut,ville,surface FROM calendrier WHERE tour=? AND fin>=? ORDER BY debut", (tour, str(today))).fetchall(),
                rapport={k: rep[k] for k in ("tests", "calibration", "confiance", "version", "matchs")})

def main():
    c = connect(); journal_in(c); settle(c); D = {}
    for tour in ("atp", "wta"):
        R, M = state(c, tour); print(tour, forecast(c, tour, R, M), "futurs matchs pronostiqués, modèle", M["version"]); D[tour] = export(c, tour, R, M)
    journal_out(c); c.commit()
    s = json.dumps(D, ensure_ascii=False, separators=(",", ":"))
    (ROOT / "data.json").write_text(s, encoding="utf8"); (ROOT / "data.js").write_text(f"globalThis.DATA={s};", encoding="utf8")
if __name__ == "__main__": main()

"""Pronostics automatiques des futurs matchs, vérification des anciens, export pour la page."""
import base64, csv, json, math, os, pickle, sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from datetime import date, datetime, timedelta, timezone
import numpy as np
from db import ROUND, connect
from features import CTX, FAM, FAMILLES, NA, replay, vector
from learn import linear
from lieux import place
from markov import live, set_scores, solve
from model import DATA, ROOT
JOURNAL = DATA / "journal.csv"; SURF = ("Hard", "Clay", "Grass")

def state(c, tour):
    """Modèle actif + forces des joueurs à jour + classement du moment."""
    M = pickle.load(open(ROOT / "models" / f"{tour}.pkl", "rb")); M["modele"].knn.n_jobs = -1; R, X, meta = replay(tour, since=date.today().year - 1); M["recents"] = (X, meta)
    rk = {k: (r, p) for k, r, p in c.execute("SELECT cle,rang,points FROM classement WHERE tour=?", (tour,))}
    for k, p in R.p.items():
        if k in rk: p.rank, p.pts = rk[k]; p.best = min(p.best, p.rank)
        elif p.rank and p.rank <= len(rk): p.rank = len(rk) + 50
    return R, M

def proba(R, M, rows, day=None):
    """rows : (a, b, surface, sets, niveau, jour)"""
    return M["modele"].predict(np.array([vector(R, a, b, s, bo, lv, d) for a, b, s, bo, lv, d in rows]))

def opinions(M, X):
    """[général, formule, knn, neurones, arbres] : probabilité que A gagne, selon chaque modèle."""
    G = M["modele"].logits(X); return np.c_[1 / (1 + np.exp(-G @ M["modele"].w)), 1 / (1 + np.exp(-G))]

def reasons(M, X):
    """Poids de chaque famille de paramètres dans la formule, en faveur de A (+) ou de B (-), en centièmes."""
    return np.rint(100 * (linear(X) * M["modele"].c) @ FAM.T).astype(int)

def mean_serve(R, a, b, surf): return min(.75, max(.48, R.mu[surf][0] + (a.s - b.r + b.s - a.r) / 2))

def forecast(c, tour, R, M):
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    F = c.execute("SELECT id,debut,surface,sets_max,grand_chelem,a,b,tournoi,(SELECT ville FROM calendrier k WHERE k.tour=a_venir.tour AND k.nom=tournoi LIMIT 1) FROM a_venir WHERE tour=? AND debut>?", (tour, now)).fetchall()
    if F:
        X = []
        for _, d, s, bo, g, a, b, t, v in F: R.place = place(t, v or ""); X.append(vector(R, R.get(a, None, 1), R.get(b, None, 1), s, bo, "G" if g else "T", date.fromisoformat(d[:10])))
        R.place = None; P = opinions(M, np.array(X))
        for (i, d, _, _, _, a, b, *_), p in zip(F, P):
            if not c.execute("SELECT 1 FROM pronostics WHERE match_id=?", (i,)).fetchone():
                c.execute("INSERT INTO pronostics VALUES(?,?,?,?,?,?,?,?,NULL,?)", (i, M["version"], tour, now, d, a, b, float(p[0]), json.dumps([round(float(v), 3) for v in p])))
    return len(F)

def settle(c):
    c.execute("UPDATE pronostics SET gagnant=(SELECT vainqueur FROM matchs WHERE id=match_id) WHERE gagnant IS NULL")

COLS = "match_id,version,tour,fait_le,debut,a,b,p_a,gagnant,avis".split(",")
def journal_in(c):
    if JOURNAL.exists():
        for r in csv.DictReader(open(JOURNAL, encoding="utf8")): c.execute("INSERT OR IGNORE INTO pronostics VALUES(?,?,?,?,?,?,?,?,?,?)", [r.get(k) or None for k in COLS])
def journal_out(c):
    with open(JOURNAL, "w", newline="", encoding="utf8") as f:
        w = csv.writer(f); w.writerow(COLS); w.writerows(c.execute(f"SELECT {','.join(COLS)} FROM pronostics ORDER BY debut,match_id"))

def top(v):
    """Les 4 familles qui pèsent le plus : [numéro, poids, ...]"""
    return [z for k in sorted(range(len(v)), key=lambda k: -abs(v[k]))[:4] if v[k] for z in (k, v[k])]

def group(rows):
    """Regroupe les matchs joués par tournoi. rows : (jour, tournoi, surface, tour, vainqueur, perdant, score, avis, raisons)."""
    G = defaultdict(list); E = []
    for d, t, *m in rows: G[t].append((d, *m))
    for t, L in G.items():
        cur = None
        for d, s, r, w, l, sc, p, y in L:
            if cur is None or (date.fromisoformat(d) - date.fromisoformat(cur["f"])).days > 45: cur = dict(n=t, d=d, f=d, s=SURF.index(s), v="", m=[]); E.append(cur)
            cur["f"] = d; cur["m"].append([r, d, w, l, [round(1000 * v) for v in p], 1, sc, y])
    return E

def compact(E, names):
    ks = sorted({k for e in E for m in e["m"] for k in m[2:4]}); ix = {k: i for i, k in enumerate(ks)}
    for e in E:
        for m in e["m"]: m[2], m[3] = ix[m[2]], ix[m[3]]
    return dict(noms=[names.get(k, k.title()) for k in ks], liste=E)

PLAYED = "SELECT id,jour,tournoi,surface,tour_match,vainqueur,perdant,score FROM matchs WHERE tour=? AND principal=1 AND jour>=? ORDER BY jour,id"
def archives(tour, model, X, meta, avis):
    """Un fichier par année : chaque match avec l'avis de modèles entraînés uniquement sur les années d'avant."""
    c = connect(); names = dict(c.execute("SELECT cle,nom FROM joueurs WHERE tour=?", (tour,))); why = dict(zip((m[7] for m in meta), reasons(dict(modele=model), X).tolist())); Y = defaultdict(list)
    for i, d, *m in c.execute(PLAYED, (tour, f"{min(m[1] for m in meta)}-01-01")):
        if i in avis: Y[d[:4]].append((d, *m, avis[i], top(why[i])))
    (ROOT / "annees").mkdir(exist_ok=True)
    for y, L in Y.items(): (ROOT / "annees" / f"{tour}_{y}.json").write_text(json.dumps(compact(group(L), names), ensure_ascii=False, separators=(",", ":")), encoding="utf8")

def events(c, tour, R, M, names):
    """Tous les tournois des 12 derniers mois et à venir, avec l'avis de chaque modèle sur chaque match."""
    today = date.today(); lim = str(today - timedelta(365)); X, meta = M["recents"]
    A = json.load(open(ROOT / "models" / f"avis_{tour}.json"))
    new = [i for i, m in enumerate(meta) if m[7] not in A and str(date.fromordinal(m[0])) >= lim]   # joués depuis l'entraînement : le modèle ne les a jamais vus
    if new: A.update((meta[i][7], p) for i, p in zip(new, opinions(M, X[new]).tolist()))
    why = dict(zip((m[7] for m in meta), reasons(M, X).tolist())) if len(X) else {}
    J = {i: (a, json.loads(v)) for i, a, v in c.execute("SELECT match_id,a,avis FROM pronostics WHERE tour=? AND avis IS NOT NULL", (tour,))}; rows = []
    for i, d, t, s, r, w, l, sc in c.execute(PLAYED, (tour, lim)):
        p = A.get(i)
        if i in J: a, p = J[i]; p = p if a == w else [1 - v for v in p]      # le pronostic publié avant le match fait foi
        if p: rows.append((d, t, s, r, w, l, sc, p, top(why[i]) if i in why else []))
    E = group(rows)
    for t, d, f, v, s in c.execute("SELECT nom,debut,fin,ville,surface FROM calendrier WHERE tour=? AND fin>=?", (tour, str(today))):
        e = next((e for e in E if e["n"] == t and (date.fromisoformat(d) - date.fromisoformat(e["f"])).days < 30), None)
        if not e: e = dict(n=t, d=d, m=[]); E.append(e)
        e.update(f=f, v=v, s=SURF.index(s), a=1)
        for i, dd, r, na, nb, sf, bo, gc in c.execute("SELECT id,debut,tour_match,a,b,surface,sets_max,grand_chelem FROM a_venir WHERE tour=? AND tournoi=? ORDER BY debut,id", (tour, t)).fetchall():
            R.place = place(t, v)
            if i in J: a, p = J[i]; e["m"].append([ROUND.get(r, "Q" if "Qual" in r else r), dd, na, nb, [round(1000 * v) for v in (p if a == na else [1 - v for v in p])], 0, "",
                top(reasons(M, np.array([vector(R, R.get(na, None, 1), R.get(nb, None, 1), sf, bo, "G" if gc else "T", date.fromisoformat(dd[:10]))]))[0].tolist())])
    R.place = None
    return compact(E, names)

def form(c, tour, R, P, names):
    """État de forme de chaque joueur jusqu'à son dernier match connu."""
    o = date.today().toordinal(); ks = {p.name for p in P}; H = defaultdict(list); F = []
    for d, t, s, r, w, l, sc, g, h, ab in c.execute("SELECT jour,tournoi,surface,tour_match,vainqueur,perdant,score,jeux_v,jeux_p,abandon FROM matchs WHERE tour=? AND jour>=? ORDER BY jour DESC,id DESC", (tour, str(date.today() - timedelta(730)))):
        for k, q, y in ((w, l, 1), (l, w, 0)):
            if k in ks: H[k].append([d, t, SURF.index(s), r, names.get(q, q.title()), y, sc, (g or 0) + (h or 0), int(bool(ab))])
    for p in P:
        L = H[p.name]; W = lambda n: [m for m in L if o - date.fromisoformat(m[0]).toordinal() <= n]; w = lambda n: [sum(m[5] for m in W(n)), len(W(n))]; st = 0
        for m in L:
            if m[5] != L[0][5]: break
            st += 1 if m[5] else -1
        t = p.t; sf = [[sum(m[5] for m in L if m[2] == k), sum(m[2] == k for m in L)] for k in range(3)]
        F.append(dict(age=round((o - p.born) / 365.25, 1) if p.born else None, ht=p.ht and int(p.ht), pays=R.nat.get(p.name), serie=st, j30=w(30), j90=w(90), j365=w(365), jeux14=sum(m[7] for m in W(14)), surf=sf,
                      tend=round(t.tr * math.exp(-min(400, o - t.o) / 120)) if t else 0, inc=round(math.sqrt(t.v)) if t else 0, courbe=[[a, round(v)] for a, v in R.track.get(p.name, [])], m=[m[:7] + m[8:] for m in L[:10]]))
    return F

GRID = {}
def grid(a):
    """Toutes les affiches possibles entre les joueurs, pour un format et une surface."""
    bo, k = a; P = GRID["P"]; I, J = np.triu_indices(len(P), 1)
    q = proba(GRID["R"], GRID["M"], [(P[i], P[j], SURF[k], bo, "G" if bo == 5 else "T", GRID["today"]) for i, j in zip(I, J)])
    return base64.b64encode(np.round(q * 65535).astype("<u2").tobytes()).decode()

def export(c, tour, R, M, top=250):
    names = dict(c.execute("SELECT cle,nom FROM joueurs WHERE tour=?", (tour,))); today = date.today(); o = today.toordinal()
    P = sorted((p for p in R.p.values() if p.last and p.last > o - 365 and p.n >= 20), key=lambda p: (p.rank or 9999, -p.elo))[:top]; ix = {p.name: i for i, p in enumerate(P)}
    pct = lambda f: [int(round(100 * r / (len(P) - 1))) for r in np.argsort(np.argsort([f(p) for p in P]))]
    cols = [pct(lambda p: p.elo)] + [pct(lambda p, s=s: p.es.get(s, p.elo)) for s in SURF] + [pct(lambda p: p.s), pct(lambda p: p.r), pct(lambda p: p.lf)]
    ref = P[len(P) // 2]; fam = {f"{bo}{k}": reasons(M, np.array([vector(R, p, ref, s, bo, "G" if bo == 5 else "T", today) for p in P])).tolist() for bo in ((3, 5) if tour == "atp" else (3,)) for k, s in enumerate(SURF)}
    todo = [(bo, k) for bo in ((3, 5) if tour == "atp" else (3,)) for k in range(3)]; GRID.update(R=R, M=M, P=P, today=today)
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1), mp_context=get_context("fork")) as ex: out = {f"{bo}{k}": v for (bo, k), v in zip(todo, ex.map(grid, todo))}
    h = {}
    for a, b in c.execute("SELECT vainqueur,perdant FROM matchs WHERE tour=? AND principal=1", (tour,)):
        if a in ix and b in ix: i, j = ix[a], ix[b]; e = h.setdefault((min(i, j), max(i, j)), [0, 0]); e[i > j] += 1
    rep = json.load(open(ROOT / "models" / f"rapport_{tour}.json")); nm = lambda k: names.get(k, k.title())
    return dict(maj=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), dernier=c.execute("SELECT max(jour) FROM matchs WHERE tour=?", (tour,)).fetchone()[0],
                joueurs=[[nm(p.name), p.rank and int(p.rank), *(k[i] for k in cols), round(p.s, 4), round(p.r, 4)] for i, p in enumerate(P)],
                mu=[round(R.mu[s][0], 4) for s in SURF], proba=out, face=[[*k, *v] for k, v in h.items()], familles=list(FAMILLES), forme=form(c, tour, R, P, names), annees=sorted({int(x.stem[4:]) for x in (ROOT / "annees").glob(f"{tour}_*.json")}, reverse=True), poids=fam, parametres=NA + len(CTX), evenements=events(c, tour, R, M, names),
                rapport={k: rep[k] for k in ("tests", "calibration", "confiance", "version", "matchs", "sur")})

def main():
    c = connect(); journal_in(c); settle(c); D = {}
    for tour in ("atp", "wta"):
        R, M = state(c, tour); print(tour, forecast(c, tour, R, M), "futurs matchs pronostiqués, modèle", M["version"]); D[tour] = export(c, tour, R, M)
    journal_out(c); c.commit()
    s = json.dumps(D, ensure_ascii=False, separators=(",", ":"))
    (ROOT / "data.json").write_text(s, encoding="utf8"); (ROOT / "data.js").write_text(f"globalThis.DATA={s};", encoding="utf8")
if __name__ == "__main__": main()

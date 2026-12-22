"""Forces des joueurs mises à jour match après match, puis combinaison en probabilité de victoire."""
import csv, json, math, re, sys, unicodedata
from datetime import date, timedelta
from pathlib import Path
import numpy as np
ROOT = Path(__file__).parent; DATA = ROOT / "data"
FEATS = ["elo", "elo_surface", "elo_fiabilite", "service_retour", "service_retour_surface", "classement",
         "points", "forme", "face_a_face", "age", "inactivite", "fatigue"]
BO5 = 1.26   # un match en 5 sets amplifie l'avantage (déduit de P3=s²(3-2s) et P5=s³(10-15s+6s²))
LN = math.log(10) / 400

def key(n):
    n = unicodedata.normalize("NFKD", n).encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z ]", "", n.replace("-", " ")).split())

def anagram(k):
    """Rapproche « Wu Yibing » / « Yibing Wu » et « SoonWoo » / « Soon Woo » d'une source à l'autre."""
    return "".join(sorted(k.replace(" ", "")))

GRASS = {"stuttgart", "s hertogenbosch", "london", "halle", "eastbourne", "mallorca", "birmingham", "ilkley", "berlin",
         "nottingham", "bad homburg", "newport"}
CLAY = {"foggia", "makarska", "modena", "brescia", "gstaad", "umag", "bastad", "estoril", "kitzbuhel", "contrexeville", "iasi",
        "rome", "palermo", "hamburg", "targu mures", "warsaw", "montreux", "valencia", "ljubljana", "tolentino", "curitiba",
        "cali", "sopo", "colina", "buenos aires", "quito"}
def espn_surface(r):
    c, d = key(r["city"].split(",")[0]), r["date"][5:]
    if "Roland" in r["event"]: return "Clay"
    if c in GRASS and "06-01" <= d < "07-14": return "Grass"
    return "Clay" if c in CLAY else "Hard"

SLAM = dict(Q1=-6, Q2=-4, Q3=-3, R128=1, R64=3, R32=5, R16=7, QF=9, SF=11, F=13)
OTHER = dict(Q1=-2, Q2=-1, Q3=0, Q4=0, R128=0, R64=1, R32=2, R16=3, QF=4, RR=3, SF=5, BR=6, F=6)

def fl(x):
    try: return float(x)
    except (TypeError, ValueError): return None

def load(tour):
    """Matchs dans l'ordre chronologique, depuis la base SQL (voir db.py)."""
    import sqlite3
    c = sqlite3.connect(DATA / "tennis.db"); born = dict(c.execute("SELECT cle,ne FROM joueurs WHERE tour=? AND ne IS NOT NULL", (tour,)))
    for r in c.execute("SELECT jour,principal,surface,sets_max,vainqueur,perdant,rang_v,rang_p,pts_v,pts_p,sv_v,sv_p,niveau,tour_match,jeux_v,jeux_p,abandon,source,id,score,stats,tournoi FROM matchs WHERE tour=? ORDER BY jour,id", (tour,)):
        d = date.fromisoformat(r[0]); lv = r[12]
        yield dict(d=d, main=r[1], surf=r[2], bo=r[3], w=r[4], l=r[5], wr=r[6], lr=r[7], wp=r[8], lp=r[9], sv=(r[10], r[11]) if r[10] else None, level=lv, round=r[13],
                   gw=r[14], gl=r[15], ret=r[16], hist=r[17] == "archive", id=r[18], score=r[19] or "", stats=r[20], tournoi=r[21], bw=born.get(r[4]), bl=born.get(r[5]),
                   tier=0 if r[1] else (1 if lv in ("C", "Q", "G", "M", "A", "P", "PM", "I", "T") else 2))

class Player:
    __slots__ = ("name", "elo", "n", "es", "ns", "s", "r", "k", "ss", "rank", "pts", "born", "last", "form", "days", "j", "js", "lf", "best", "act", "ht", "left", "x", "t")
    def __init__(p, name, tier=0):
        p.name = name; p.elo = (1500., 1400., 1300.)[tier]; p.n = 0; p.es = {}; p.ns = {}; p.s = p.r = 0.; p.k = 0; p.ss = {}
        p.rank = p.pts = p.born = p.last = None; p.form = 0.; p.days = []; p.j = 0.; p.js = {}; p.lf = 0.; p.best = 1500; p.act = 0.; p.ht = None; p.left = 0; p.x = p.t = None
    def dump(p): return {k: getattr(p, k) for k in p.__slots__}
    @classmethod
    def restore(c, d):
        p = c(d["name"])
        for k, v in d.items(): setattr(p, k, v)
        return p

class Ratings:
    def __init__(s): s.p = {}; s.h2h = {}; s.mu = {}; s.place = None; s.nat = {}; s.track = {}
    def features(s, a, b, surf, day):
        """Vecteur antisymétrique (échanger A et B change seulement le signe) : aucun avantage caché à un côté."""
        o = day.toordinal()
        de = (a.elo - b.elo) * LN
        ds = (a.es.get(surf, a.elo) - b.es.get(surf, b.elo)) * LN
        m = min(a.n, b.n); rel = m / (m + 30)
        sr = 20 * ((a.s + a.r) * a.k / (a.k + 10) - (b.s + b.r) * b.k / (b.k + 10))
        srs = 20 * (a.ss.get(surf, 0) - b.ss.get(surf, 0))
        rk = math.log((b.rank or 1500) / (a.rank or 1500))
        pt = math.log(((a.pts or 0) + 20) / ((b.pts or 0) + 20))
        w, l = s.h2h.get((a.name, b.name), (0., 0)); h = w / (l + 4)
        def age(p): return max(0., (o - p.born) / 365.25 - 29) / 5 if p.born else 0.
        def idle(p): return math.log1p(max(0, o - p.last - 45) / 30) if p.last else 0.
        def tired(p): return sum(1 for d in p.days if 0 <= o - d <= 10) / 5
        return [de, ds, de * rel, sr, srs, rk, pt, a.form - b.form, h, age(a) - age(b), idle(a) - idle(b), tired(a) - tired(b)]
    def get(s, k, name, tier):
        if k not in s.p: s.p[k] = Player(k, tier); s.p[k].name = k
        return s.p[k]
    def update(s, a, b, surf, day, sv):
        o = day.toordinal()
        e = 1 / (1 + math.exp(-(a.elo - b.elo) * LN)); ea, eb = a.es.get(surf, a.elo), b.es.get(surf, b.elo)
        es = 1 / (1 + math.exp(-(ea - eb) * LN)); g = 1 - e
        for p, sgn, x in ((a, 1, ea), (b, -1, eb)):
            p.elo += sgn * 250 / (p.n + 5) ** .4 * g
            ns = p.ns.get(surf, 0); p.es[surf] = x + sgn * 250 / (ns + 5) ** .4 * (1 - es); p.ns[surf] = ns + 1
            p.n += 1; p.form = .88 * p.form + sgn * g; p.last = o
            p.days = [d for d in p.days if o - d <= 14] + [o]
        x, n = s.h2h.get((a.name, b.name), (0., 0)); s.h2h[(a.name, b.name)] = (x + g, n + 1); s.h2h[(b.name, a.name)] = (-x - g, n + 1)
        if sv:
            mu, c = s.mu.get(surf, (.6, 0)); s.mu[surf] = (mu + ((sv[0] + sv[1]) / 2 - mu) / min(c + 1, 3000), c + 1)
            d1 = sv[0] - (mu + a.s - b.r); d2 = sv[1] - (mu + b.s - a.r)
            for p, ds, dr in ((a, d1, -d2), (b, d2, -d1)):
                lr = max(.03, .5 / (p.k + 5)); p.s += lr * ds; p.r += lr * dr; p.k += 1
                p.ss[surf] = .96 * p.ss.get(surf, 0) + .04 * (ds + dr)

def fit(X, ridge=2., w=None):
    """Régression logistique sans constante (le vainqueur est toujours en position A). Newton avec pas contrôlé : la perte ne peut que baisser."""
    sd = X.std(0) + 1e-12; Z = X / sd; b = np.zeros(X.shape[1])
    w = np.ones(len(X)) if w is None else w
    loss = lambda v: (w * np.logaddexp(0, -Z @ v)).sum() + ridge / 2 * v @ v
    cur = loss(b)
    for _ in range(60):
        p = 1 / (1 + np.exp(-np.clip(Z @ b, -500, 500))); g = Z.T @ (w * (1 - p)) - ridge * b
        st = np.linalg.solve((Z * (w * p * (1 - p))[:, None]).T @ Z + ridge * np.eye(len(b)), g); t = 1.
        while (new := loss(b + t * st)) > cur + 1e-9 and t > 1e-6: t /= 2
        b = b + t * st
        if cur - new < 1e-7 * abs(cur) / len(X) ** .5: break
        cur = new
    return b / sd

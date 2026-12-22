"""Paramètres avancés : statistiques de jeu, mental, forme, fatigue, expérience, duels. Tout vient des matchs antérieurs."""
import math, re
from collections import deque
NEW = ["aces", "doubles_fautes", "premieres_balles", "pts_1re_balle", "pts_2e_balle", "break_sauvees", "break_converties", "retour_1re", "retour_2e",
       "jeux_decisifs", "set_decisif", "premier_set", "remontee", "victoires_nettes",
       "victoires_5", "victoires_10", "victoires_25", "serie", "surface_10", "elan_90j", "elan_1an", "ecart_au_sommet",
       "niveau_adversaires", "contre_les_forts", "contre_les_faibles", "contre_gauchers",
       "jeux_3j", "jeux_7j", "jeux_14j", "jeux_30j", "repos", "abandon_recent", "matchs_surface_60j",
       "exp_grand_chelem", "exp_masters", "exp_5_sets", "bilan_5_sets", "bilan_grands_tournois", "titres", "finales",
       "duel_surface", "duel_dernier", "duel_jeux", "adversaires_communs", "progression_classement", "age_carre", "bilan_1an", "regularite"]
NEWCTX = ["duels_joues", "ecart_type_forme"]
class X:
    __slots__ = ("st", "k", "tb", "dec", "s1", "cb", "net", "res", "sres", "streak", "elos", "peak", "opp", "hi", "lo", "lefty", "load", "ret", "sd", "gs", "ms", "b5", "big", "ti", "fi", "vs", "ranks")
    def __init__(s):
        s.st = None; s.k = 0; s.tb = s.dec = s.s1 = s.cb = s.net = s.hi = s.lo = s.lefty = s.big = 0.; s.res = deque(maxlen=25); s.sres = {}; s.streak = 0; s.elos = deque(); s.peak = 0.
        s.opp = 1500.; s.load = deque(); s.ret = -9999; s.sd = {}; s.gs = s.ms = s.ti = s.fi = 0; s.b5 = [0, 0.]; s.vs = {}; s.ranks = deque()
def of(p):
    if p.x is None: p.x = X(); p.x.elos.append((0, p.elo)); p.x.peak = p.elo
    return p.x

def sets(sc): return [(int(a), int(b)) for a, b in re.findall(r"(\d+)-(\d+)", re.sub(r"\(\d+\)|\[[^\]]*\]", "", sc))]
def rates(v, w):
    ace, df, pt, fin, w1, w2, _, bs, bf = v; opt, ofin, ow1, ow2, obs, obf = w[2], w[3], w[4], w[5], w[7], w[8]; d = lambda a, b, m: (a + 8 * m) / (b + 8)
    return [d(ace, pt, .06), d(df, pt, .04), d(fin, pt, .61), d(w1, fin, .68), d(w2, pt - fin, .49), d(bs, bf, .58), d(obf - obs, obf, .42), d(ofin - ow1, ofin, .32), d(opt - ofin - ow2, opt - ofin, .51)]

def learn_match(R, a, b, m, e):
    """e : probabilité Elo de A (le vainqueur) avant le match. Les bilans mesurent l'écart à ce qui était attendu."""
    o = m["d"].toordinal(); s = m["surf"]; S = sets(m["score"]); bo = m["bo"]; full = not m["ret"] and len(S) >= 2; g = m["gw"] + m["gl"]; ea, eb = a.elo, b.elo
    if m["stats"]:
        v = [int(x) for x in m["stats"].split(",")]; ra, rb = rates(v[:9], v[9:]), rates(v[9:], v[:9])
    big = m["level"] in ("G", "M", "PM", "F")
    for p, q, y, pe, qe, exp in ((a, b, 1, ea, eb, e), (b, a, 0, eb, ea, 1 - e)):
        x = of(p); r = y - exp
        if m["stats"]:
            z = ra if y else rb; x.k += 1; f = max(.06, 1 / x.k); x.st = z if x.st is None else [u + f * (w - u) for u, w in zip(x.st, z)]
        T = S if y else [(j, i) for i, j in S]
        for i, j in T:
            if {i, j} == {6, 7}: x.tb = .95 * x.tb + (.5 if i > j else -.5)
        if full:
            x.s1 = .95 * x.s1 + ((T[0][0] > T[0][1]) - .5)
            if len(S) == bo: x.dec = .95 * x.dec + (y - .5)
            if T[0][0] < T[0][1]: x.cb = .95 * x.cb + (y - .25)
            x.net = .95 * x.net + (len(S) == bo // 2 + 1) * (1 if y else -1)
        x.res.append(r); x.sres.setdefault(s, deque(maxlen=10)).append(r); x.streak = max(1, x.streak + 1) if y else min(-1, x.streak - 1)
        x.elos.append((o, pe))
        while len(x.elos) > 2 and x.elos[1][0] < o - 366: x.elos.popleft()
        x.peak = max(x.peak, pe); x.opp += .1 * (qe - x.opp)
        if qe > pe + 80: x.hi = .95 * x.hi + r
        elif qe < pe - 80: x.lo = .95 * x.lo + r
        if q.left: x.lefty = .95 * x.lefty + r
        x.load.append((o, g))
        while x.load and x.load[0][0] < o - 31: x.load.popleft()
        if m["ret"] and not y: x.ret = o
        x.sd.setdefault(s, deque(maxlen=30)).append(o)
        x.gs += m["level"] == "G"; x.ms += m["level"] in ("M", "PM"); x.big = .97 * x.big + r if big else x.big
        if bo == 5: x.b5[0] += 1; x.b5[1] += r
        if m["round"] == "F" and m["main"]: x.fi += 1; x.ti += y
        c = x.vs.get(q.name)
        if c is None: c = x.vs[q.name] = [0, 0., 0., {}, 0.]
        c[0] += 1; c[1] += r; c[2] = 1 if y else -1; c[3][s] = c[3].get(s, 0.) + r
        if g: c[4] += ((m["gw"] if y else m["gl"]) / g - .5)
        if p.rank and (not x.ranks or o - x.ranks[-1][0] > 25):
            x.ranks.append((o, p.rank))
            while len(x.ranks) > 2 and x.ranks[1][0] < o - 366: x.ranks.popleft()

def old(L, o, days, now):
    v = L[0][1] if L else now
    for t, x in L:
        if t > o - days: break
        v = x
    return v
def profile(p, q, s, bo, o):
    x = of(p); st = x.st or None; res = list(x.res); w = lambda n: sum(res[-n:]) / (min(n, len(res)) + 3); L = lambda d: sum(g for t, g in x.load if 0 <= o - t <= d) / 20
    c = x.vs.get(q.name); age = (o - p.born) / 365.25 if p.born else 25.; n1 = 1 + p.n; lg = math.log1p
    rk = p.rank or 1500
    return [x.tb, x.dec, x.s1, x.cb, x.net, w(5), w(10), w(25), max(-8, min(8, x.streak)) / 4, sum(x.sres.get(s, ())) / (len(x.sres.get(s, ())) + 4),
            (p.elo - old(x.elos, o, 90, p.elo)) / 100, (p.elo - old(x.elos, o, 365, p.elo)) / 100, (x.peak - p.elo) / 100, (x.opp - 1500) / 200, x.hi, x.lo, x.lefty if q.left else 0.,
            L(3), L(7), L(14), L(30), lg(min(200, max(0, o - p.last))) if p.last else 3., float(o - x.ret < 60), lg(sum(1 for t in x.sd.get(s, ()) if o - t <= 60)),
            lg(x.gs), lg(x.ms), lg(x.b5[0]), x.b5[1] / (x.b5[0] + 8) if bo == 5 else 0., x.big, lg(x.ti), lg(x.fi),
            c[3].get(s, 0.) / 2 if c else 0., (c[2] if c else 0) / 2, c[4] / (c[0] + 2) * 5 if c else 0.], [math.log(old(x.ranks, o, 365, rk) / rk), (age - 26) ** 2 / 50,
            sum(res) / (len(res) + 5), -math.sqrt(sum(r * r for r in res) / len(res)) if res else -.45]
def difference(R, a, b, s, bo, o):
    xa, xb = of(a), of(b); (pa, ta), (pb, tb) = profile(a, b, s, bo, o), profile(b, a, s, bo, o)
    st = [(u - v) * 10 for u, v in zip(xa.st, xb.st)] if xa.st and xb.st else [0.] * 9
    small, large = (xa.vs, xb.vs) if len(xa.vs) < len(xb.vs) else (xb.vs, xa.vs); t = 0.; n = 0
    for k, c in small.items():
        d = large.get(k)
        if d: ca, cb = (c, d) if small is xa.vs else (d, c); t += ca[1] / ca[0] - cb[1] / cb[0]; n += 1
    # deux joueurs n'ont chacun qu'un duel direct : ces trois valeurs sont déjà opposées, on évite de les compter deux fois
    D = [u - v for u, v in zip(pa, pb)]
    return st + D + [t / (n + 4)] + [u - v for u, v in zip(ta, tb)]
def context(R, a, b):
    c = of(a).vs.get(b.name); r = list(a.x.res) + list(b.x.res); m = sum(r) / len(r) if r else 0
    return [math.log1p(c[0]) if c else 0., math.sqrt(sum((v - m) ** 2 for v in r) / len(r)) if r else .5]

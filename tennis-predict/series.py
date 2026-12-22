"""Séries temporelles : le niveau de chaque joueur suivi jour après jour, et ce qui dépend du calendrier, du lieu et de l'âge."""
import math
KAL = ["kalman", "kalman_surface", "kalman_tendance", "kalman_certitude", "elo_rapide", "elo_lent"]
NEW2 = KAL + ["domicile", "voyage", "bilan_tournoi", "saison", "serie_surface", "victoires_30j", "victoires_365j", "meilleure_victoire", "chute_de_forme",
     "age_fatigue", "age_5_sets", "jeune_en_progres", "forme_physique", "match_precedent", "jours_depuis_titre"]
Q = math.log(10) / 400; D2, S2 = 3.2 ** 2, 1.6 ** 2         # dérive quotidienne du niveau (général, surface), en points Elo
class T:
    __slots__ = ("m", "v", "sm", "sv", "o", "f", "sl", "tr", "pays", "lon", "lieu", "sea", "ss", "win", "title", "prev")
    def __init__(s, e): s.m = e; s.v = 250. ** 2; s.sm = {}; s.sv = {}; s.o = None; s.f = s.sl = e; s.tr = 0.; s.pays = None; s.lon = None; s.lieu = {}; s.sea = {}; s.ss = {}; s.win = []; s.title = None; s.prev = None
def ts(p):
    if p.t is None: p.t = T(p.elo)
    return p.t
def var(t, s, o):
    g = min(400, max(0, o - t.o)) if t.o else 0
    return min(350. ** 2, t.v + D2 * g), min(150. ** 2, t.sv.get(s, 90. ** 2) + S2 * g)

def learn_series(R, a, b, m):
    """Filtre de Kalman étendu : l'incertitude grandit avec le temps sans jouer et se réduit à chaque match."""
    o = m["d"].toordinal(); s = m["surf"]; x, y = ts(a), ts(b); (va, sa), (vb, sb) = var(x, s, o), var(y, s, o)
    k = 1.26 if m["bo"] == 5 else 1.; d = x.m + x.sm.get(s, 0.) - y.m - y.sm.get(s, 0.); p = 1 / (1 + math.exp(-Q * k * d)); h = Q * k; S = 1 / max(1e-6, p * (1 - p)) / h ** 2 + va + sa + vb + sb
    r = (1 - p) / max(1e-6, p * (1 - p)) / h                 # surprise du résultat, en points Elo
    r = min(r, 900.); pl = m.get("place"); q = (o % 365) // 91
    for t, pp, v, vs, g in ((x, a, va, sa, 1), (y, b, vb, sb, -1)):
        dm = g * v / S * r; t.m += dm; t.v = max(35. ** 2, v - v * v / S); t.sm[s] = t.sm.get(s, 0.) + g * vs / S * r; t.sv[s] = max(20. ** 2, vs - vs * vs / S)
        gap = min(400, o - t.o) if t.o else 30; t.tr = t.tr * math.exp(-gap / 120) + dm
        z = y if g > 0 else x; ef = 1 / (1 + 10 ** ((z.f - t.f) / 400)); el = 1 / (1 + 10 ** ((z.sl - t.sl) / 400)); w = g > 0; t.win.append((o, w, pp.elo, (b if w else a).elo))
    ef = 1 / (1 + 10 ** ((y.f - x.f) / 400)); el = 1 / (1 + 10 ** ((y.sl - x.sl) / 400)); x.f += 60 * (1 - ef); y.f -= 60 * (1 - ef); x.sl += 12 * (1 - el); y.sl -= 12 * (1 - el)
    e = 1 / (1 + 10 ** ((b.elo - a.elo) / 400)); n = m["gw"] + m["gl"]
    for t, w, res in ((x, 1, 1 - e), (y, 0, e - 1)):
        while t.win and t.win[0][0] < o - 366: t.win.pop(0)
        t.sea[q] = .9 * t.sea.get(q, 0.) + res; u = t.ss.get(s, 0); t.ss[s] = max(1, u + 1) if w else min(-1, u - 1)
        if pl: t.lieu[pl[0]] = .9 * t.lieu.get(pl[0], 0.) + res; t.pays, t.lon = pl[1], pl[2]
        else: t.lon = None
        k = R.track.setdefault((a if w else b).name, [])          # courbe de niveau : un point par trimestre, le dernier toujours à jour
        if k and k[-1][0] // 91 == o // 91: k[-1] = (o, t.m)
        else: k.append((o, t.m))
        t.o = o; t.prev = (o, n)
        if w and m["round"] == "F" and m["main"]: t.title = o

def one(R, p, s, bo, o):
    t = ts(p); v, vs = var(t, s, o); age = (o - p.born) / 365.25 if p.born else 26.; pl = R.place; L = sum(g for d, g in p.x.load if 0 <= o - d <= 14) / 20 if p.x else 0.
    W = lambda d: [w for w in t.win if o - w[0] <= d]; a, b = W(30), W(365); rate = lambda z, k: (sum(w[1] for w in z) + k / 2) / (len(z) + k)
    trav = min(abs(pl[2] - t.lon), 360 - abs(pl[2] - t.lon)) / 90 if pl and t.lon is not None and t.o and 0 <= o - t.o <= 9 else 0.
    best = max((w[3] for w in b if w[1]), default=p.elo - 150); old = max(0., age - 28) / 5; rest = o - t.o if t.o else 60
    fit = math.log1p(len(W(60))) - .5 * L - .4 * old - (.5 if rest > 45 else 0) - (.5 if p.x and o - p.x.ret < 45 else 0)      # indice de forme physique : rythme, charge, âge, arrêt, abandon
    return [t.m * Q, t.sm.get(s, 0.) * Q, t.tr * math.exp(-min(400, rest) / 120) / 100, -math.sqrt(v + vs) / 100, t.f * Q, t.sl * Q,
        float(bool(pl) and R.nat.get(p.name) == pl[1]), trav, t.lieu.get(pl[0], 0.) if pl else 0., t.sea.get((o % 365) // 91, 0.), max(-8, min(8, t.ss.get(s, 0))) / 4, rate(a, 4), rate(b, 10), (best - p.elo) / 200, (p.elo - max((w[2] for w in b), default=p.elo)) / 100,
        old * L, old if bo == 5 else 0., max(0., 23 - age) / 3 * max(0., t.tr) / 100, fit, t.prev[1] / 30 if t.prev and o - t.prev[0] <= 3 else 0., math.log1p(min(1500, o - t.title)) / 5 if t.title else 1.5]
def series(R, a, b, s, bo, o): return [u - v for u, v in zip(one(R, a, s, bo, o), one(R, b, s, bo, o))]

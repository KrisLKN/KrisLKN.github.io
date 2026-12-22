"""Mécanique exacte du tennis : probabilité de gagner un point au service -> jeu -> set -> match.
pa / pb = probabilité que A / B gagne un point sur SON service. Tout est exprimé du point de vue de A."""
from functools import lru_cache

@lru_cache(200_000)
def game(p, a=0, b=0):
    """Le serveur (point gagné avec proba p) gagne le jeu depuis a-b points."""
    if a >= 4 and a - b >= 2: return 1.0
    if b >= 4 and b - a >= 2: return 0.0
    if a >= 3 and b >= 3:
        d = p * p / (p * p + (1 - p) ** 2)
        return d if a == b else (p + (1 - p) * d if a > b else p * d)
    return p * game(p, a + 1, b) + (1 - p) * game(p, a, b + 1)

@lru_cache(200_000)
def tiebreak(pa, pb, a, b, first, to):
    """first=1 si A a servi le premier point du jeu décisif."""
    if a >= to and a - b >= 2: return 1.0
    if b >= to and b - a >= 2: return 0.0
    if a == b and a >= to - 1:
        x, y = pa * (1 - pb), (1 - pa) * pb
        return x / (x + y)
    n = a + b
    a_serves = (((n + 1) // 2) % 2 == 0) == bool(first)
    w = pa if a_serves else 1 - pb
    return w * tiebreak(pa, pb, a + 1, b, first, to) + (1 - w) * tiebreak(pa, pb, a, b + 1, first, to)

@lru_cache(200_000)
def set_dist(pa, pb, ga, gb, srv, to=7):
    """((P(A gagne le set et A sert le premier jeu suivant), idem B sert), (P(A perd ...), ...))."""
    if (ga >= 6 and ga - gb >= 2) or ga == 7: return ((1.0, 0.0) if srv else (0.0, 1.0), (0.0, 0.0))
    if (gb >= 6 and gb - ga >= 2) or gb == 7: return ((0.0, 0.0), (1.0, 0.0) if srv else (0.0, 1.0))
    if ga == 6 and gb == 6:
        t = tiebreak(pa, pb, 0, 0, srv, to)
        nxt = (0.0, 1.0) if srv else (1.0, 0.0)
        return (tuple(t * x for x in nxt), tuple((1 - t) * x for x in nxt))
    h = game(pa) if srv else 1 - game(pb)
    u, v = set_dist(pa, pb, ga + 1, gb, 1 - srv, to), set_dist(pa, pb, ga, gb + 1, 1 - srv, to)
    return tuple(tuple(h * u[i][j] + (1 - h) * v[i][j] for j in (0, 1)) for i in (0, 1))

@lru_cache(200_000)
def match(pa, pb, need, sa=0, sb=0, ga=0, gb=0, srv=1, last_tb=7):
    if sa == need: return 1.0
    if sb == need: return 0.0
    to = last_tb if sa == sb == need - 1 else 7
    w, l = set_dist(pa, pb, ga, gb, srv, to)
    return (sum(w[j] * match(pa, pb, need, sa + 1, sb, 0, 0, 1 - j, last_tb) for j in (0, 1) if w[j]) +
            sum(l[j] * match(pa, pb, need, sa, sb + 1, 0, 0, 1 - j, last_tb) for j in (0, 1) if l[j]))

def live(pa, pb, need, sa, sb, ga, gb, a, b, srv, last_tb=7):
    """Probabilité que A gagne depuis un score quelconque. srv : 1 = A sert, 0 = B, None = inconnu."""
    if srv is None:
        return (live(pa, pb, need, sa, sb, ga, gb, a, b, 1, last_tb) + live(pa, pb, need, sa, sb, ga, gb, a, b, 0, last_tb)) / 2
    if sa == need or sb == need: return float(sa == need)
    if ga == gb == 6:
        n = a + b                      # retrouver qui a servi le premier point du jeu décisif
        first = srv if ((n + 1) // 2) % 2 == 0 else 1 - srv
        t = tiebreak(pa, pb, a, b, first, last_tb if sa == sb == need - 1 else 7)
        return (t * match(pa, pb, need, sa + 1, sb, 0, 0, 1 - first, last_tb) +
                (1 - t) * match(pa, pb, need, sa, sb + 1, 0, 0, 1 - first, last_tb))
    h = game(pa, a, b) if srv else 1 - game(pb, b, a)
    return h * match(pa, pb, need, sa, sb, ga + 1, gb, 1 - srv, last_tb) + (1 - h) * match(pa, pb, need, sa, sb, ga, gb + 1, 1 - srv, last_tb)

def prematch(pa, pb, need, last_tb=7):
    return (match(pa, pb, need, srv=1, last_tb=last_tb) + match(pa, pb, need, srv=0, last_tb=last_tb)) / 2

def solve(target, mean, need, last_tb=7):
    """Trouve (pa, pb) de moyenne `mean` donnant exactement la probabilité de match `target`."""
    lo, hi = -0.45, 0.45
    lo, hi = max(lo, 2 * max(mean - .97, .03 - mean)), min(hi, 2 * min(.97 - mean, mean - .03))
    for _ in range(40):
        d = (lo + hi) / 2
        if prematch(mean + d / 2, mean - d / 2, need, last_tb) < target: lo = d
        else: hi = d
    return mean + d / 2, mean - d / 2

def set_scores(pa, pb, need, last_tb=7):
    out = {}
    def rec(sa, sb, srv, w):
        if sa == need or sb == need:
            out[(sa, sb)] = out.get((sa, sb), 0) + w; return
        x, y = set_dist(pa, pb, 0, 0, srv, last_tb if sa == sb == need - 1 else 7)
        for j in (0, 1):
            if x[j]: rec(sa + 1, sb, 1 - j, w * x[j])
            if y[j]: rec(sa, sb + 1, 1 - j, w * y[j])
    rec(0, 0, 1, .5); rec(0, 0, 0, .5)
    return out

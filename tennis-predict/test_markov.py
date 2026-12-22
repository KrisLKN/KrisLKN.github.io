import random
from markov import *
assert abs(game(.6) - .7357) < 1e-3 and abs(prematch(.62, .62, 2) - .5) < 1e-9
for need in (2, 3): assert abs(prematch(.66, .6, need) + prematch(.6, .66, need) - 1) < 1e-9
pa, pb = solve(.7, .63, 2); assert abs(prematch(pa, pb, 2) - .7) < 1e-6
assert abs(sum(v for (a, b), v in set_scores(pa, pb, 2).items() if a == 2) - .7) < 1e-6
# simulation indépendante, point par point, depuis un score en cours et depuis un jeu décisif
def sim(pa, pb, need, sa, sb, ga, gb, a, b, srv, rnd):
    while True:
        tb = ga == gb == 6; n0 = a + b; s = srv; first = srv if ((n0 + 1) // 2) % 2 == 0 else 1 - srv
        while True:
            if tb: s = first if (((a + b + 1) // 2) % 2 == 0) else 1 - first
            if rnd.random() < (pa if s else 1 - pb): a += 1
            else: b += 1
            if max(a, b) >= (7 if tb else 4) and abs(a - b) >= 2: break
        if a > b: ga += 1
        else: gb += 1
        srv = 1 - (first if tb else srv); a = b = 0
        if (max(ga, gb) >= 6 and abs(ga - gb) >= 2) or max(ga, gb) == 7:
            sa += ga > gb; sb += gb > ga; ga = gb = 0
            if need in (sa, sb): return sa == need
rnd = random.Random(1); N = 40000
for st in [(2, 0, 0, 0, 0, 0, 0, 1), (2, 1, 1, 3, 4, 1, 2, 0), (3, 1, 2, 6, 6, 3, 4, 1), (2, 0, 1, 5, 4, 3, 3, 0)]:
    m = sum(sim(.65, .61, *st, rnd) for _ in range(N)) / N; e = live(.65, .61, *st)
    print(st, round(e, 4), round(m, 4)); assert abs(m - e) < .01
print("OK")

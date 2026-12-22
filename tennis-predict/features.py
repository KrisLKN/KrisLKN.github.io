"""Variables du modèle. Règle absolue : une ligne n'utilise que des matchs ANTÉRIEURS."""
import math, sqlite3
import numpy as np
from model import DATA, FEATS, Ratings, load
EXTRA = ["ecart_jeux", "ecart_jeux_surface", "service", "retour", "forme_longue", "taille", "experience", "experience_surface", "age_brut", "activite", "meilleur_rang", "gaucher"]
CTX = ["terre", "gazon", "cinq_sets", "grand_chelem", "masters", "fiabilite", "niveau_moyen", "absence_max", "force_service"]
ANTI = FEATS + EXTRA; NA = len(ANTI)

def vector(R, a, b, surf, bo, level, day):
    o = day.toordinal(); base = R.features(a, b, surf, day)
    act = lambda p: math.log1p(p.act * math.exp(-(o - p.last) / 180)) if p.last else 0.
    age = lambda p: (o - p.born) / 365.25 if p.born else 25.
    lg = lambda x: math.log(x + 5)
    ex = [a.j - b.j, a.js.get(surf, 0.) - b.js.get(surf, 0.), 20 * (a.s - b.s), 20 * (a.r - b.r), a.lf - b.lf, ((a.ht or 0) - (b.ht or 0)) / 10 if a.ht and b.ht else 0.,
          lg(a.n) - lg(b.n), lg(a.ns.get(surf, 0)) - lg(b.ns.get(surf, 0)), (age(a) - age(b)) / 5, act(a) - act(b), math.log(b.best / a.best), a.left - b.left]
    idle = max((o - p.last if p.last else 400) for p in (a, b)); m = min(a.n, b.n)
    ctx = [surf == "Clay", surf == "Grass", bo == 5, level == "G", level in ("M", "PM"), m / (m + 30), math.log((a.rank or 1500) * (b.rank or 1500)) / 10,
           math.log1p(max(0, idle - 45) / 30), 10 * (a.s + b.s - a.r - b.r)]
    return base + ex + [float(x) for x in ctx]

def absorb(R, m):
    """Met à jour les forces après un match."""
    a, b = R.get(m["w"], None, m["tier"]), R.get(m["l"], None, m["tier"]); o = m["d"].toordinal(); surf = m["surf"]
    for p in (a, b): p.act = (p.act * math.exp(-(o - p.last) / 180) if p.last else 0.) + 1
    n = m["gw"] + m["gl"]
    if n >= 8:                        # marge : part des jeux gagnés, plus fine que victoire / défaite
        y = m["gw"] / n
        for D, k in ((None, "n"), (surf, "ns")):
            ja, jb = (a.j, b.j) if D is None else (a.js.get(surf, 0.), b.js.get(surf, 0.))
            g = y - 1 / (1 + math.exp(-(ja - jb)))
            for p, s, v in ((a, 1, ja), (b, -1, jb)):
                c = p.n if D is None else p.ns.get(surf, 0); v += s * g * max(.12, 1.2 / (c + 4) ** .6)
                if D is None: p.j = v
                else: p.js[surf] = v
    f0 = a.elo - b.elo; e = 1 / (1 + 10 ** (-f0 / 400))
    a.lf = .97 * a.lf + (1 - e); b.lf = .97 * b.lf - (1 - e)
    R.update(a, b, surf, m["d"], m["sv"])

def replay(tour, since=2006):
    R, X, meta = Ratings(), [], []
    info = {k: (h, 1. if l == "L" else 0.) for k, h, l in sqlite3.connect(DATA / "tennis.db").execute("SELECT cle,taille,main FROM joueurs WHERE tour=?", (tour,))}
    for m in load(tour):
        a, b = R.get(m["w"], None, m["tier"]), R.get(m["l"], None, m["tier"])
        for p, r, q, born in ((a, m["wr"], m["wp"], m["bw"]), (b, m["lr"], m["lp"], m["bl"])):
            if m["hist"]: p.rank, p.pts = r, q
            if p.rank: p.best = min(p.best, p.rank)
            p.born = born; p.ht, p.left = info.get(p.name, (None, 0.))
        if m["main"] and m["d"].year >= since:
            X.append(vector(R, a, b, m["surf"], m["bo"], m["level"], m["d"]))
            meta.append((m["d"].toordinal(), m["d"].year, m["surf"], m["bo"], m["hist"], a.name, b.name))
        absorb(R, m)
    return R, np.array(X), meta

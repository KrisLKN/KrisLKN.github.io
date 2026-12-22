"""Variables du modèle. Règle absolue : une ligne n'utilise que des matchs ANTÉRIEURS."""
import math, sqlite3
from functools import lru_cache
import numpy as np
from extra import NEW, NEWCTX, context, difference, learn_match
from lieux import place
from markov import prematch
from model import BO5, DATA, FEATS, Ratings, load
from series import NEW2, learn_series, series
EXTRA = ["ecart_jeux", "ecart_jeux_surface", "service", "retour", "forme_longue", "taille", "experience", "experience_surface", "age_brut", "activite", "meilleur_rang", "gaucher"]
CTX = ["terre", "gazon", "cinq_sets", "grand_chelem", "masters", "fiabilite", "niveau_moyen", "absence_max", "force_service"] + NEWCTX
ANTI = FEATS + EXTRA + NEW + NEW2 + ["markov"]; NA = len(ANTI)

# Paramètres regroupés par famille, pour expliquer un pronostic
FAMILLES = {"Niveau général": "elo elo_fiabilite ecart_jeux niveau_adversaires contre_les_forts contre_les_faibles ecart_au_sommet bilan_1an",
    "Série temporelle": "kalman kalman_tendance kalman_certitude elo_rapide elo_lent saison chute_de_forme jeune_en_progres",
    "Lieu et voyage": "domicile voyage bilan_tournoi",
    "Surface": "kalman_surface serie_surface elo_surface ecart_jeux_surface service_retour_surface experience_surface matchs_surface_60j surface_10",
    "Service": "service aces doubles_fautes premieres_balles pts_1re_balle pts_2e_balle break_sauvees",
    "Retour": "retour service_retour retour_1re retour_2e break_converties",
    "Chaîne de Markov": "markov",
    "Forme": "victoires_30j victoires_365j meilleure_victoire forme forme_longue victoires_5 victoires_10 victoires_25 serie elan_90j elan_1an regularite",
    "Fatigue et repos": "forme_physique age_fatigue match_precedent inactivite fatigue activite jeux_3j jeux_7j jeux_14j jeux_30j repos abandon_recent",
    "Moments décisifs": "jeux_decisifs set_decisif premier_set remontee victoires_nettes",
    "Expérience": "experience exp_grand_chelem exp_masters exp_5_sets bilan_5_sets bilan_grands_tournois titres finales jours_depuis_titre",
    "Duels": "face_a_face duel_surface duel_dernier duel_jeux adversaires_communs contre_gauchers gaucher",
    "Classement": "classement points meilleur_rang progression_classement",
    "Âge et physique": "age age_brut age_carre age_5_sets taille"}
FAM = np.zeros((len(FAMILLES), NA))
for i, v in enumerate(FAMILLES.values()):
    for k in v.split(): FAM[i, ANTI.index(k)] = 1
assert (FAM.sum(0) == 1).all(), "chaque paramètre doit être dans une seule famille"

GRID = np.arange(.36, .901, .02)
@lru_cache(2)
def table(need):
    """Probabilité de match (chaîne de Markov exacte) sur une grille de points gagnés au service, lue ensuite par interpolation."""
    f = DATA / f"markov_{need}.npy"
    if f.exists(): return np.load(f).tolist()
    T = np.array([[min(1 - 1e-6, max(1e-6, prematch(float(x), float(y), need))) for y in GRID] for x in GRID]); T = np.log(T / (1 - T)); np.save(f, T); return T.tolist()
def markov_logit(R, a, b, surf, bo):
    """Service de A contre retour de B, et inversement -> points -> jeux -> sets -> match."""
    mu = R.mu.get(surf, (.6, 0))[0]; k = lambda p: p.k / (p.k + 10); s = lambda p: p.s * k(p) + p.ss.get(surf, 0) / 2; r = lambda p: p.r * k(p) + p.ss.get(surf, 0) / 2
    z = [min(26.99, max(0., (mu + s(p) - r(q) - .36) / .02)) for p, q in ((a, b), (b, a))]; (i, j) = map(int, z); u, v = z[0] - i, z[1] - j; T = table(bo // 2 + 1)
    return ((1 - u) * ((1 - v) * T[i][j] + v * T[i][j + 1]) + u * ((1 - v) * T[i + 1][j] + v * T[i + 1][j + 1])) / (BO5 if bo == 5 else 1)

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
    return base + ex + difference(R, a, b, surf, bo, o) + series(R, a, b, surf, bo, o) + [markov_logit(R, a, b, surf, bo)] + [float(x) for x in ctx] + context(R, a, b)

def absorb(R, m):
    """Met à jour les forces après un match."""
    a, b = R.get(m["w"], None, m["tier"]), R.get(m["l"], None, m["tier"]); o = m["d"].toordinal(); surf = m["surf"]
    for p in (a, b): p.act = (p.act * math.exp(-(o - p.last) / 180) if p.last else 0.) + 1
    learn_match(R, a, b, m, 1 / (1 + 10 ** ((b.elo - a.elo) / 400)))
    learn_series(R, a, b, m)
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
    R.nat = {k: p for k, p in sqlite3.connect(DATA / "tennis.db").execute("SELECT cle,pays FROM joueurs WHERE tour=?", (tour,))}
    for m in load(tour):
        R.place = m["place"] = place(m["tournoi"])
        a, b = R.get(m["w"], None, m["tier"]), R.get(m["l"], None, m["tier"])
        for p, r, q, born in ((a, m["wr"], m["wp"], m["bw"]), (b, m["lr"], m["lp"], m["bl"])):
            if m["hist"]: p.rank, p.pts = r, q
            if p.rank: p.best = min(p.best, p.rank)
            p.born = born; p.ht, p.left = info.get(p.name, (None, 0.))
        if m["main"] and m["d"].year >= since:
            X.append(vector(R, a, b, m["surf"], m["bo"], m["level"], m["d"]))
            meta.append((m["d"].toordinal(), m["d"].year, m["surf"], m["bo"], m["hist"], a.name, b.name, m["id"]))
        absorb(R, m)
    R.place = None
    return R, np.array(X), meta

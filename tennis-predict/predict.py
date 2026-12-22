"""Pronostic d'un match :  python3 predict.py atp "Sinner" "Alcaraz" --surface dur --sets 5 [--score "6-4 2-3" --points 30-15 --sert A]"""
import argparse, sys
from datetime import date
from db import connect
from forecast import mean_serve, proba, state
from markov import live, set_scores, solve
from model import key
SURF = {"dur": "Hard", "terre": "Clay", "gazon": "Grass"}; PT = {"0": 0, "15": 1, "30": 2, "40": 3, "AV": 4}
def find(R, q):
    k = key(q); c = [R.p[k]] if k in R.p else sorted((p for n, p in R.p.items() if set(k.split()) <= set(n.split())), key=lambda p: (p.rank or 9999, -(p.last or 0)))
    return c[0] if c else sys.exit(f"Joueur inconnu : {q}")
def parse(score):
    sa = sb = ga = gb = 0
    for x in score.split():
        ga, gb = map(int, x.split("-"))
        if (max(ga, gb) >= 6 and abs(ga - gb) >= 2) or max(ga, gb) == 7: sa += ga > gb; sb += gb > ga; ga = gb = 0
    return sa, sb, ga, gb
q = argparse.ArgumentParser(description=__doc__); q.add_argument("circuit", choices=["atp", "wta"]); q.add_argument("A"); q.add_argument("B")
q.add_argument("--surface", choices=SURF, default="dur"); q.add_argument("--sets", type=int, choices=[3, 5], default=3); q.add_argument("--score"); q.add_argument("--points", default="0-0"); q.add_argument("--sert", choices=["A", "B"])
o = q.parse_args(); R, M = state(connect(), o.circuit); a, b = find(R, o.A), find(R, o.B); s = SURF[o.surface]; need = o.sets // 2 + 1; tb = 10 if o.sets == 5 else 7
if a is b: sys.exit("Il faut deux joueurs différents.")
p = float(proba(R, M, [(a, b, s, o.sets, "G" if o.sets == 5 else "T", date.today())])[0]); x = solve(p, mean_serve(R, a, b, s), need, tb); A, B = a.name.title(), b.name.title()
print(f"{A} {p:.1%} – {1 - p:.1%} {B}  ({o.surface}, {o.sets} sets, modèle {M['version']})"); print("Sets : " + ", ".join(f"{i}-{j} {v:.0%}" for (i, j), v in sorted(set_scores(*x, need, tb).items(), key=lambda t: -t[1])))
if o.score:
    z = parse(o.score); u = o.points.upper().split("-"); u = [int(v) if z[2] == z[3] == 6 else PT[v] for v in u]
    l = live(*x, need, *z, *u, {"A": 1, "B": 0, None: None}[o.sert], tb); print(f"À {o.score} ({o.points}) : {A} {l:.1%} – {1 - l:.1%} {B}")

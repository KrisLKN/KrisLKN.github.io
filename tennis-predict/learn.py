"""Entraînement continu : plusieurs modèles en concurrence, puis un arbitre qui apprend à qui faire confiance.
Validation « marche avant » : pour juger l'année N, tout est appris sur les années < N, comme en vrai."""
import json, pickle, sys, time, warnings
from datetime import date, datetime, timezone
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.neighbors import KNeighborsRegressor
from sklearn.neural_network import MLPClassifier
from features import ANTI, NA, replay
from model import BO5, FEATS, ROOT, fit
warnings.filterwarnings("ignore")
NAMES = ["formule", "knn", "neurones", "arbres", "markov"]; NM = len(NAMES); SUR = .87; DEBUT = 2012
lg = lambda p: np.log(p / (1 - p)); sg = lambda z: 1 / (1 + np.exp(-z)); clip = lambda p: np.clip(p, .01, .99)
def flip(X): Y = X.copy(); Y[:, :NA] *= -1; return Y
def linear(X): return X[:, :NA] * np.where(X[:, NA + 2:NA + 3] > 0, BO5, 1.)

class Ensemble:
    """Chaque modèle voit le match dans les deux sens (A-B et B-A) : l'ordre des joueurs ne peut pas l'influencer."""
    def train(s, X, o, seeds=2):
        w = .5 ** ((o.max() - o) / (365.25 * 10))                       # un match d'il y a 10 ans compte moitié moins
        s.live = (X != 0).mean(0) >= .02; X = X * s.live       # colonne presque vide à cette date (statistique pas encore publiée) : ignorée
        L = linear(X); s.c = fit(L, 60., .5 ** ((o.max() - o) / (365.25 * 8))); s.mk = fit(L[:, NA - 1:])[0]; s.sd = X.std(0) + 1e-9; s.mean = np.r_[np.zeros(NA), X[:, NA:].mean(0)]
        XX = np.r_[X, flip(X)]; y = np.r_[np.ones(len(X)), np.zeros(len(X))].astype(int); W = np.r_[w, w]; Z = (XX - s.mean) / s.sd
        s.scale = np.r_[np.abs(s.c * s.sd[:NA]), np.full(X.shape[1] - NA, .03)]   # distance KNN : les variables utiles pèsent plus
        s.knn = KNeighborsRegressor(400, algorithm="brute", n_jobs=1).fit((Z * s.scale).astype("f4"), y.astype("f4"))
        s.hgb = HistGradientBoostingClassifier(learning_rate=.03, max_iter=350, max_leaf_nodes=6, max_features=.3, min_samples_leaf=150, l2_regularization=20, random_state=0).fit(XX, y, sample_weight=W)
        s.mlp = [MLPClassifier((48, 24), alpha=.02, batch_size=512, learning_rate_init=8e-4, max_iter=14, random_state=k).fit(Z, y, sample_weight=W) for k in range(seeds)]
        return s
    # KNN : la mémoire contient chaque match dans les deux sens, donc avis(B-A) = 1 - avis(A-B) sans second calcul
    def _sym(s, f, X): return (lg(clip(f(X))) - lg(clip(f(flip(X))))) / 2
    def logits(s, X, w=None):
        """w : si l'arbitre ignore un modèle (poids 0), inutile de le calculer."""
        on = lambda i: w is None or w[i] > 0; O = np.zeros(len(X)); z = lambda V: (V - s.mean) / s.sd
        X = X * s.live
        return np.c_[linear(X) @ s.c, O if not on(1) else lg(clip(s.knn.predict((z(X) * s.scale).astype("f4")))),
                     O if not on(2) else s._sym(lambda V: np.mean([m.predict_proba(z(V))[:, 1] for m in s.mlp], 0), X), O if not on(3) else s._sym(lambda V: s.hgb.predict_proba(V)[:, 1], X), linear(X)[:, NA - 1] * s.mk]
    def predict(s, X): return sg(s.logits(X, s.w) @ s.w)

def referee(G):
    """Poids de confiance, jamais négatifs : un modèle qui n'apporte rien (moins de 3 %) est mis à 0."""
    on = np.ones(G.shape[1], bool); w = np.zeros(G.shape[1])
    while True:
        w[:] = 0; w[on] = fit(G[:, on], 5.)
        if (w[on] >= .03 * w.sum()).all(): return w
        on &= w > max(0, .03 * w.sum())

def score(p):
    p = np.clip(p, 1e-6, 1 - 1e-6); return dict(n=len(p), bon=float(np.mean((p > .5) + .5 * (p == .5))), logloss=float(-np.log(p).mean()), brier=float(((1 - p) ** 2).mean()))
def plancher(ok):
    """Taux de réussite garanti à 95 % (borne basse de Wilson) : évite de choisir un seuil flatteur par hasard."""
    n = len(ok); p = ok.mean() if n else 0; z = 1.645
    return (p + z * z / 2 / n - z * (p * (1 - p) / n + z * z / 4 / n / n) ** .5) / (1 + z * z / n) if n else 0
def fold(a):
    X, o, yr, y = a; return y, Ensemble().train(X[yr < y], o[yr < y]).logits(X[yr == y])
def final(a): return Ensemble().train(a[0], a[1], 3)

def main(tours):
    t = time.time(); D = {}
    with ProcessPoolExecutor(2) as ex: D = dict(zip(tours, ex.map(replay, tours)))
    print(f"variables calculées en {time.time() - t:.0f}s", flush=True)
    with ProcessPoolExecutor(4) as ex:
        jobs = {}
        for tour in tours:
            _, X, meta = D[tour]; o = np.array([m[0] for m in meta]); yr = np.array([m[1] for m in meta])
            jobs[tour] = (X, o, yr, [ex.submit(fold, (X, o, yr, y)) for y in range(DEBUT - 2, yr.max() + 1)], ex.submit(final, (X, o)))
        for tour in tours:
            X, o, yr, folds, fin = jobs[tour]; R, _, meta = D[tour]; G = np.full((len(X), NM), np.nan); P = np.full(len(X), np.nan)
            for f in folds: y, g = f.result(); G[yr == y] = g
            for y in range(DEBUT, yr.max() + 1):
                past = (yr >= (2020 if y >= 2022 else DEBUT - 2)) & (yr < y); P[yr == y] = sg(G[yr == y] @ referee(G[past]))
            hist = np.array([m[4] for m in meta]); test = yr >= 2024; rep = {"tour": tour, "matchs": len(X), "tests": {}, "variables": X.shape[1]}
            rk = sg(X[:, FEATS.index("classement")] * fit(X[yr < 2024][:, [FEATS.index("classement")]])[0])
            old = np.full(len(X), np.nan); L = linear(X)[:, :12]
            for y in range(2024, yr.max() + 1): old[yr == y] = sg(L[yr == y] @ fit(L[yr < y]))
            print(f"##### {tour.upper()} {len(X)} matchs d'apprentissage")
            for nm, m in {"2024 - mai 2026": test & hist, "juin - déc. 2026": test & ~hist, "total": test}.items():
                S = {"modèle": score(P[m]), "ancien modèle": score(old[m]), "classement seul": score(rk[m]), **{k: score(sg(G[m, i])) for i, k in enumerate(NAMES)}}
                rng = np.random.default_rng(0); ix = rng.integers(0, m.sum(), (1000, m.sum())); g = np.log(P[m]) - np.log(old[m])
                S["gain_ic"] = np.quantile(g[ix].mean(1), [.025, .975]).tolist(); rep["tests"][nm] = S
                print(nm); [print("   ", f"{k:16}", v["n"], f"{v['bon']:.4f} logloss {v['logloss']:.4f}") for k, v in S.items() if k != "gain_ic"]; print("    gain logloss vs ancien, IC95", np.round(S["gain_ic"], 4))
            f = np.maximum(P, 1 - P); rep["calibration"] = [[float(f[i].mean()), float((P[i] > .5).mean()), int(i.sum())] for lo in np.arange(.5, 1, .1) if (i := test & (f >= lo) & (f < lo + .1)).sum() > 20]
            print("calibration", np.round(rep["calibration"], 3).tolist())
            # Pronostics « sûrs » : seuil choisi sur 2022-2023 pour garantir 87 % même avec de la malchance, puis jugé sur les matchs depuis 2024
            cal = (yr >= 2022) & (yr < 2024); seuil = next((t for t in np.arange(.6, .97, .01) if plancher(P[cal & (f >= t)] > .5) >= SUR), .97); i = test & (f >= seuil)
            rep["sur"] = dict(seuil=round(float(seuil), 2), n=int(i.sum()), bon=float((P[i] > .5).mean()), part=float(i.sum() / test.sum())); print("SÛRS", rep["sur"])
            print("réussite par seuil", [(round(float(t), 2), round(float((P[test & (f >= t)] > .5).mean()), 3), round(float((test & (f >= t)).sum() / test.sum()), 3)) for t in np.arange(.5, .96, .05)])
            E = fin.result(); E.w = referee(G[yr >= 2020]); rep["confiance"] = dict(zip(NAMES, E.w.round(3).tolist())); print("arbitre", rep["confiance"], flush=True)
            # avis de chaque modèle sur les matchs récents, tous donnés par des versions qui ne les avaient pas appris
            last = {meta[i][7]: [round(float(v), 3) for v in (P[i], *sg(G[i]))] for i in range(len(X)) if o[i] > o.max() - 400}
            publish(tour, E, R, rep, last)
            old_years = [i for i in range(len(X)) if yr[i] >= DEBUT]
            from forecast import archives
            archives(tour, E, X[old_years], [meta[i] for i in old_years], {meta[i][7]: (P[i], *sg(G[i])) for i in old_years})
    print(f"total {time.time() - t:.0f}s")

def publish(tour, E, R, rep, last):
    """Le nouveau modèle ne remplace l'actif que s'il n'est pas moins bon sur les 2 dernières années."""
    from db import connect
    c = connect(); v = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M"); new = rep["tests"]["total"]["modèle"]["logloss"]
    old = c.execute("SELECT rapport FROM modeles WHERE tour=? AND actif=1", (tour,)).fetchone(); f = ROOT / "models" / f"rapport_{tour}.json"
    ref = json.loads(old[0])["tests"]["total"]["modèle"]["logloss"] if old else (json.load(open(f))["tests"].get("total", {}).get("modèle", {}).get("logloss") if f.exists() else None)
    ok = ref is None or new <= ref + .003; rep["version"] = v; pk = ROOT / "models" / f"{tour}.pkl"; ok = ok or not pk.exists()
    (ROOT / "models").mkdir(exist_ok=True)
    json.dump(last, open(ROOT / "models" / f"avis_{tour}.json", "w"), separators=(",", ":"))
    if ok:
        c.execute("UPDATE modeles SET actif=0 WHERE tour=?", (tour,)); json.dump(rep, open(f, "w"), ensure_ascii=False, indent=1)
        pickle.dump(dict(version=v, modele=E), open(ROOT / "models" / f"{tour}.pkl", "wb"))
    c.execute("INSERT OR REPLACE INTO modeles VALUES(?,?,?,?,?)", (v, tour, v, json.dumps(rep, ensure_ascii=False), int(ok))); c.commit()
    print("version", v, "ACTIVÉE" if ok else f"REFUSÉE (logloss {new:.4f} contre {ref:.4f})", flush=True)
if __name__ == "__main__":
    import learn; learn.main(sys.argv[1:] or ["atp", "wta"])

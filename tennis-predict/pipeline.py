"""Chaîne complète, à lancer chaque jour :  python3 pipeline.py [--entrainer]
collecte -> base + contrôles -> (entraînement) -> pronostics + vérification -> page
L'entraînement a lieu si demandé, si aucun modèle n'existe, ou si le modèle actif a plus de 7 jours."""
import os, subprocess, sys, time
from pathlib import Path
R = Path(__file__).parent
def step(name, *a):
    t = time.time(); print(f"== {name}", flush=True)
    subprocess.run([sys.executable, *a], cwd=R, check=True, env={**os.environ, "OMP_NUM_THREADS": "1", "OPENBLAS_NUM_THREADS": "1"}); print(f"   {time.time() - t:.0f}s", flush=True)
if not (R / "data/atp/atp_matches_2026.csv").exists(): subprocess.run(["sh", "get_data.sh"], cwd=R, check=True)
step("collecte", "fetch_espn.py"); step("base et contrôles", "db.py")
pk = [R / "models" / f"{t}.pkl" for t in ("atp", "wta")]
if "--entrainer" in sys.argv or not list((R / "annees").glob("*.json")) or any(not p.exists() or not (R / "models" / f"avis_{p.stem}.json").exists() or time.time() - p.stat().st_mtime > 7 * 86400 for p in pk): step("entraînement", "learn.py")
step("pronostics et page", "forecast.py")

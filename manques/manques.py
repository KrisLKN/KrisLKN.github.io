"""Les articles qui manquent, en français et en anglais, entiers."""
import gzip, json, sys
from pathlib import Path
I = Path(__file__).resolve().parent; sys.path.insert(0, str(I.parent / "savoir")); import savoir as S
R = {}
for t in json.load(open(I / "titres.json", encoding="utf8")):
    try:
        f, noms, t = None, t.split("|"), t.split("|")[0]
        for x in noms:
            f = f or S.entier("fr", x)
        e = S.entier("en", f[2]) if f and f[2] else None
    except S.W.Coupure:
        continue
    if f:
        R[t] = {"fr": [f[0], f[1]], "demande": t, **({"en": [e[0], e[1]]} if e else {})}
d = Path(sys.argv[2]) / sys.argv[1]; d.mkdir(parents=True, exist_ok=True); json.dump({"pages": R}, gzip.open(d / "manques2.json.gz", "wt", encoding="utf8"), ensure_ascii=False); print(len(R), "sur", len(json.load(open(I / "titres.json"))), sum("en" in x for x in R.values()), "en anglais")

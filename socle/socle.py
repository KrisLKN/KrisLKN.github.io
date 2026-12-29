"""La base du monde entier, une fois pour toutes. python socle/socle.py <relief | chiffres | 0-6 … 5-6> <sortie>

0-6 : les pays 0, 6, 12… : les réponses de Wikidata aux questions de requetes/, et l'histoire du pays en entier (Wikipédia, français et anglais)
chiffres : Banque mondiale, tous les pays ; relief : ETOPO 2022 en carreaux de 30 degrés, un point toutes les 2 minutes
"""
import gzip, json, os, re, sys, time, urllib.request
from pathlib import Path
I = Path(__file__).resolve().parent; quoi, D = sys.argv[1], Path(sys.argv[2]); D.mkdir(parents=True, exist_ok=True)
ecrire = lambda f, x: json.dump(x, gzip.open(D / f, "wt", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
AGENT = {"User-Agent": "ProjetEtudiant-DepuisToujours/1.0 (https://github.com/KrisLKN)"}

def relief():
    import numpy as np, rasterio
    for u in ("https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif", "https://www.ngdc.noaa.gov/thredds/fileServer/global/ETOPO2022/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif"):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=1800) as r, open("/tmp/etopo.tif", "wb") as f:
                while b := r.read(1 << 22):
                    f.write(b)
            break
        except Exception as e:
            print(u, e)
    with rasterio.open("/tmp/etopo.tif") as d:
        a = d.read(1).astype("float32"); print(a.shape)
    a = a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).mean((1, 3)).round().astype("int16")
    for i in range(6):
        for j in range(12):
            np.savez_compressed(D / f"relief_{90 - 30 * i}_{-180 + 30 * j}.npz", a=a[i * 900:(i + 1) * 900, j * 900:(j + 1) * 900])

def chiffres():
    L = "SP.POP.TOTL SP.DYN.LE00.IN SH.DYN.MORT SP.DYN.TFRT.IN SP.POP.0014.TO.ZS SE.PRM.CMPT.ZS SE.SEC.ENRR SP.URB.TOTL.IN.ZS EG.ELC.ACCS.ZS SH.H2O.BASW.ZS IT.CEL.SETS.P2 IT.NET.USER.ZS NY.GDP.PCAP.KD AG.YLD.CREL.KG SG.GEN.PARL.ZS AG.LND.FRST.ZS EN.GHG.CO2.PC.CE.AR5".split(); R = {}
    for k in L:
        n, v = 1, {}
        while True:
            for essai in range(5):
                try:
                    e, l = json.loads(urllib.request.urlopen(urllib.request.Request(f"https://api.worldbank.org/v2/country/all/indicator/{k}?format=json&per_page=20000&page={n}", headers=AGENT), timeout=120).read()); break
                except Exception as x:
                    print(k, x); time.sleep(10)
            for x in l:
                if x["value"] is not None:
                    v.setdefault(x["country"]["id"], []).append([int(x["date"]), x["value"]])
            if n >= e["pages"]:
                break
            n += 1
        R[k] = {c: sorted(x) for c, x in v.items()}; print(k, len(v), flush=True)
    ecrire("chiffres.json.gz", R)

def pays(k, n):
    sys.path[:0] = [str(I.parent / "savoir"), str(I.parent)]; import savoir as S
    P = json.load(open(I / "pays.json")); Q = {f.stem: f.read_text(encoding="utf8") for f in sorted((I / "requetes").glob("*.rq"))}
    for c in sorted(P)[k::n]:
        R = {"q": P[c][0]}
        for nom, q in Q.items():
            R[nom] = [{a: re.sub(r"^http://www.wikidata.org/(entity/|prop/direct/)", "", b["value"]) for a, b in x.items()} for x in S.sparql(q.replace("{Q}", P[c][0]))]; time.sleep(1.5)
        h = next((x for x in R["identite"] if x["p"] == "P2184"), {})
        for lg in ("fr", "en"):
            try:
                e = S.entier(lg, h["w" + lg]) if h.get("w" + lg) else None
            except Exception as x:
                print(c, lg, x); e = None
            if e:
                R["histoire_" + lg] = [e[0], e[1]]
        ecrire(f"{c}.json.gz", R); print(c, {a: len(b) for a, b in R.items() if a != "q"}, flush=True)

relief() if quoi == "relief" else chiffres() if quoi == "chiffres" else pays(*map(int, quoi.split("-")))

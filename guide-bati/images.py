"""Les images du site. « python3 images.py liste » écrit la liste à télécharger ; « python3 images.py » fabrique images/ et donnees/images.json."""
import gzip, json, re, sys, unicodedata
from pathlib import Path
from PIL import Image
ICI = Path(__file__).parent; ATELIER = ICI.parent; SITE = ATELIER / "site2"
nu = lambda s: re.sub(r"[^a-z0-9]+", " ", "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c)).lower()).strip()
def fiches():
    F = {}
    for t in (1, 2, 3, 4):
        p = ATELIER / f"img{t}" / "images.json.gz"
        if p.exists(): F[t] = json.load(gzip.open(p, "rt"))
    return F
def table():
    for l in (ICI / "tables/images.txt").read_text(encoding="utf8").splitlines():
        if l.strip() and l[0] != "#":
            k, v, dit, ou = [x.strip() for x in l.split("|")]; t, v = v.split(":"); c, n = v.rsplit("_", 1); yield k, int(t), c, int(n), dit, [o.strip() for o in re.split(r",\s*(?=(?:mairie|gens|sujet|affaire|parti|fait|vote|lecon):)", ou) if o.strip()]
F = fiches(); T = list(table()); assert len({x[0] for x in T}) == len(T), "clé en double"
if sys.argv[1:] == ["liste"]: print("\n".join(f"{k} | {F[t][c][n]['f']}" for k, t, c, n, _, _ in T)); sys.exit()
G = ATELIER / "choix"; D = json.load(gzip.open(G / "choix.json.gz", "rt")) if (G / "choix.json.gz").exists() else {}
(SITE / "images/p").mkdir(parents=True, exist_ok=True); I, OU, manque = {}, {}, []
LIC = lambda s: {"Public domain": "Domaine public", "CC0": "CC0, libre de droits"}.get(s, re.sub(r"^CC-BY(-SA)?-([\d.]+)$", lambda m: f"CC BY{m[1] or ''} {m[2]}", s))
QUI = {"m-evry": "Pino Musi", "l-branly": "Karibo", "a-millau": "Simon Cole", "p-eelv": "Florival fr", "p-lo": "Archives nationales des États-Unis", "t-clemenceau": "Collection de la bibliothèque du Congrès", "m-aubervilliers": "Carte postale ELD", "h-populaire": "Le Populaire", "p-renaissance": "Benh Lieu Song", "a-sang": "Würfel", "m-tulle": "Babsy", "t-hugo": "Daniel Saubès, d’après Léon Bonnat", "a-panama": "Compagnie universelle du canal de Panama", "constitutionnel": "Mu", "elysee": "Département d’État des États-Unis", "a-liquide": "Banque de France", "t-barres": "Jacques-Émile Blanche", "t-napoleon1": "Jacques-Louis David", "m-perpignan": "Pascale Marchesan, mairie de Perpignan"}
def auteur(s):
    s = re.sub(r"\s+", " ", s).strip(); s = re.sub(r"\(?\s*talk.*|\s+from .*|User:|Benutzer:|\d\d:\d\d.*|\. Agence photo.*|, photographe| \. Photo.*", "", s).strip(" .,·(")
    return "Auteur inconnu" if not s or re.search(r"unknown|inconnu|anonym", s, re.I) else s[:70]
for k, t, c, n, dit, ou in T:
    f = F[t][c][n]; g = G / "grandes" / f"{k}.jpg"; p = g if g.exists() else ATELIER / f"img{t}/vues/{c}_{n}.jpg"
    if not g.exists(): manque.append(k)
    im = Image.open(p).convert("RGB"); im.thumbnail((900, 900)); im.save(SITE / "images" / f"{k}.webp", quality=72, method=6); im.thumbnail((260, 260)); im.save(SITE / "images/p" / f"{k}.webp", quality=72, method=6) if any(o.startswith(("sujet:", "gens:")) for o in ou) else None; im = Image.open(SITE / "images" / f"{k}.webp")
    I[k] = [dit, QUI.get(k) or auteur(f["aut"]), LIC(f["lic"]), f["page"], *im.size]
    for o in ou:
        o, _, propre = o.partition(">"); a, b = o.split(":", 1); OU.setdefault(f"{a}:{nu(b) if a == 'mairie' else b}", []).append([k, propre.strip()] if propre else k)
(SITE / "donnees/images.json").write_text(json.dumps({"i": I, "ou": OU}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
print(len(I), "images,", sum(p.stat().st_size for p in (SITE / "images").rglob("*.webp")) // 1024, "Ko ; en petite taille :", len(manque)); print({v[1] for v in I.values()})

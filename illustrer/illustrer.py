"""Une photo libre pour les pages de l'encyclopédie : celle que Wikipédia a choisie pour l'article (lieux, nature, monuments, plats)."""
import csv, json, sys, time
from pathlib import Path
I = Path(__file__).resolve().parent; sys.path.insert(0, str(I.parent / "savoir")); sys.path.insert(0, str(I.parent)); import telecharger_photos as W
from PIL import Image
k, n = map(int, sys.argv[2].split("-")); L = json.load(open(I / "pages.json", encoding="utf8"))[k::n]; d = Path(sys.argv[1]); d.mkdir(parents=True, exist_ok=True); IMG = {}
for lg, z in (("fr", 1), ("en", 2)):
    T = {x[z]: x[0] for x in L if x[z] and x[0] not in IMG}
    for lot in W.par_lots(list(T), 50):
        try:
            q = W.demander(lg, {"action": "query", "titles": "|".join(lot), "redirects": 1, "prop": "pageimages", "piprop": "name", "pilicense": "free", "pilimit": 50, "formatversion": 2})["query"]
        except (W.Coupure, W.Encombre):
            continue
        vers = {x["from"]: x["to"] for x in q.get("normalized", []) + q.get("redirects", [])}; im = {p["title"]: p.get("pageimage") for p in q["pages"]}
        for t in lot:
            f = im.get(vers.get(vers.get(t, t), vers.get(t, t)))
            if f and not W.PAS_UNE_PHOTO.search(f) and not f.lower().endswith((".svg", ".gif", ".pdf", ".tif", ".tiff", ".webm", ".ogv")):
                IMG[T[t]] = f.replace("_", " ")
        time.sleep(.5)
print(len(IMG), "images pour", len(L), "pages", flush=True); FI = {}
for lot in W.par_lots(sorted(set(IMG.values())), 50):
    try:
        FI.update({f["image"].replace("_", " "): f for f in W.fiches("commons", lot, 500)})
    except (W.Coupure, W.Encombre):
        pass
    time.sleep(.5)
R = []
for i, nom in IMG.items():
    f = FI.get(nom)
    if not f or not W.LIBRE.search(f["licence"]) or W.PAS_LIBRE.search(f["licence"]):
        continue
    try:
        p = W.telecharger(f["adresses"], d / "x"); im = Image.open(p).convert("RGB"); im.thumbnail((500, 500)); im.save(d / f"{i}.webp", quality=68, method=5); R.append([i, f["auteur"], f["licence"], f["page_photo"] if "page_photo" in f else f.get("page")]); Path(p).unlink(missing_ok=True)
    except Exception as e:
        print(i, nom, repr(e)[:90], flush=True)
    time.sleep(1.5)
json.dump(R, open(d / f"credits{k}.json", "w", encoding="utf8"), ensure_ascii=False); print(len(R), "photos")

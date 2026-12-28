"""Range tout : index.json (une ligne par page), partages.json (ce que plusieurs pays ont en commun), bilan.md (ce qui est là, ce qui manque)."""
import collections, json, sys
from pathlib import Path

D = Path(sys.argv[1]); I, B = {}, ["| Pays | Thèmes | En français | Pages | Photos | 2e vague |", "|---|---|---|---|---|---|"]
for p in sorted(x for x in D.iterdir() if (x / "savoir.json").exists()):
    n = [0, 0, 0, 0]
    for f in (p / "savoir.json", p / "plus" / "savoir.json"):
        if not f.exists():
            continue
        d = json.load(open(f, encoding="utf8")); n[0] += len(d["textes"]); n[1] += sum("fr" in t for t in d["textes"].values()); ou = {q: k for k, l in reversed(list(d.get("listes", {}).items())) for q in l}
        for q, x in d.get("fiches", {}).items():
            n[2] += 1; n[3] += "photo" in x; i = I.setdefault(q, {"nom": x.get("nom"), "sorte": ou.get(q), "pays": [], "photo": None, "texte": [bool(t) for t in x.get("texte", [0, 0])], "personne": x.get("personne", False)})
            if p.name not in i["pays"]:
                i["pays"].append(p.name)
            if "photo" in x and not i["photo"]:
                i["photo"] = str((f.parent / f"{q}.webp").relative_to(D))
    B.append(f"| {p.name} | {n[0]} | {n[1]} | {n[2]} | {n[3]} | {'oui' if (p / 'plus' / 'savoir.json').exists() else 'non'} |")
C = collections.defaultdict(list)
for q, i in I.items():
    if len(i["pays"]) > 1:
        C[i["sorte"]].append([q, i["nom"], i["pays"]])
ecrire = lambda n, x: json.dump(x, open(D / n, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
ecrire("index.json", I); ecrire("partages.json", {k: sorted(v, key=lambda x: -len(x[2])) for k, v in C.items()})
B += ["", f"{len(I)} pages, {sum(bool(i['photo']) for i in I.values())} photos, {sum(map(len, C.values()))} pages communes à plusieurs pays."]
(D / "bilan.md").write_text("\n".join(B) + "\n", encoding="utf8"); print("\n".join(B))

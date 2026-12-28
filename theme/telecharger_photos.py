"""Télécharge des photos libres sur n'importe quel sujet, déjà nommées et rangées, avec une barre de chargement.

Le plus simple :    double-clic sur le fichier, puis écris tes sujets séparés par des virgules.
Ou bien :           python telecharger_photos.py "Tour Eiffel, Mont Fuji, Zinédine Zidane"
Une longue liste :  écris-la dans un fichier « liste.txt » à côté du script, un sujet par ligne, puis lance le script.

Dans liste.txt :
    # Monuments              une ligne qui commence par # : les sujets d'après vont dans ce dossier
    Tour Eiffel
    Mont Fuji | 10           10 photos au lieu du nombre habituel
    Jaguar = jaguar animal   à gauche le nom des photos, à droite ce qu'il faut chercher

Rien à installer : le script n'utilise que Python (3.8 ou plus).
Tout va dans le dossier « photos », à côté du script, avec credits.csv (auteur, licence, page) et sans_photo.csv.
Seules les photos sous licence libre sont gardées. Elles viennent de Wikipédia et de Wikimedia Commons.
Le script peut être arrêté (Ctrl+C) et relancé : il reprend où il en était.
"""
import csv, html, json, os, re, shutil, sys, time, unicodedata
import urllib.error, urllib.parse, urllib.request
from pathlib import Path

ICI = Path(__file__).resolve().parent
DOSSIER = ICI / "photos"      # pour ailleurs : Path(r"C:\Users\TonNom\Documents\photos")
LISTE = ICI / "liste.txt"
COMBIEN = 5       # photos par sujet, au plus
LARGEUR = 960     # en pixels (Wikimedia accepte 250, 330, 500, 960, 1280, 1920)
PAUSE = 1.0       # secondes entre deux téléchargements, pour rester poli avec Wikimedia
AGENT = "TelechargerPhotosLibres/1.0 (https://github.com/KrisLKN; projet etudiant)"

LIBRE = re.compile(r"^(cc0|cc[ -]by|public domain|pdm|pd\b|gfdl|fal\b|attribution|no restrictions|ogl|open government|licence ouverte|etalab)", re.I)
PAS_LIBRE = re.compile(r"\b(nc|nd)\b|fair use|non-free", re.I)
PAS_UNE_PHOTO = re.compile(r"flag|drapeau|coat.of.arms|armoiries|blason|\bmaps?\b|\bcarte|locat(ion|or)|logo|icon|signature|stub|wikt|wikidata|commons-|orthographic|\.(svg|pdf|webm|ogv|ogg|gif|tiff?|djvu|stl)$", re.I)
simple = lambda t: unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()
propre = lambda t: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t or ""))).strip()[:200]


class Barre:
    """Une barre de chargement sur une seule ligne, avec le temps restant."""

    def __init__(self, titre, total):
        self.titre, self.total, self.fait, self.debut, self.dernier = titre, max(1, total), 0, time.time(), -1
        self.vivante = sys.stdout.isatty(); self.montrer("")

    def montrer(self, mot):
        part = self.fait / self.total; reste = ""
        if self.fait > 4 and self.fait < self.total:
            s = (time.time() - self.debut) / self.fait * (self.total - self.fait); reste = f" · reste {round(s / 60)} min" if s >= 90 else f" · reste {round(s)} s"
        if self.vivante:
            plein = round(24 * part); ligne = f"{self.titre} [{'█' * plein}{'░' * (24 - plein)}] {round(100 * part):3d} %  {self.fait}/{self.total}{reste}  {mot}"; large = shutil.get_terminal_size((100, 20)).columns - 1
            print("\r" + ligne[:large].ljust(large), end="", flush=True)
        elif int(part * 10) != self.dernier:  # pas un vrai terminal (IDLE, notebook) : une ligne tous les 10 %
            self.dernier = int(part * 10); print(f"{self.titre} {round(100 * part)} %{reste}", flush=True)

    def avancer(self, mot="", n=1):
        self.fait = min(self.total, self.fait + n); self.montrer(mot)

    def finir(self):
        self.fait = self.total; self.montrer("")
        if self.vivante:
            print()


BARRE = None


class Coupure(Exception):
    """Wikimedia ou la connexion ne répond plus, même après plusieurs essais."""


class Encombre(Exception):
    """La recherche est trop demandée en ce moment : on passe par un autre chemin."""


def patienter(s, mot):
    if BARRE and BARRE.vivante:
        BARRE.montrer(f"{mot}, j'attends {s} s…")
    elif s >= 20:
        print(f"      {mot}, j'attends {s} s", flush=True)
    time.sleep(s)


def lire(url, essais=6):
    """Lit une adresse ; si Wikimedia demande de ralentir, attend puis recommence."""
    for k in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENT}), timeout=60) as r:
                return r.read(), r.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
            demande = e.headers.get("Retry-After") or ""
            attente, mot = (min(60, int(demande) + 1) if demande.isdigit() else 10 * 2 ** k), "Wikimedia demande de ralentir"
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            attente, mot = 5 * 2 ** k, "Pas de réponse"
        if k < essais - 1:
            patienter(attente, mot)
    raise Coupure("Wikimedia ne répond plus")


def demander(site, q):
    """Une question à l'API de Wikipédia (fr, en) ou de Commons."""
    hote = "commons.wikimedia.org" if site == "commons" else f"{site}.wikipedia.org"
    for k in range(6):
        r = json.loads(lire(f"https://{hote}/w/api.php?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, "maxlag": 5, **q}))[0])
        c = r.get("error", {}).get("code", "")
        if "too-busy" in c and k >= 2:  # rien ne sert d'insister : il y a d'autres chemins que la recherche
            raise Encombre()
        if c == "maxlag" or "too-busy" in c or c == "ratelimited":
            patienter(min(60, 4 * 2 ** k), "Wikimedia est encombré"); continue
        return r
    raise Coupure("Wikimedia est trop encombré")


def api(site, **q):
    """Réunit les réponses données en plusieurs morceaux."""
    tout, suite = {}, {}
    while True:
        r = demander(site, {"action": "query", **q, **suite})
        if "error" in r:
            return tout
        for cle, v in r.get("query", {}).items():
            if cle == "pages":
                for p in v:
                    tout.setdefault("pages", {}).setdefault(p["title"], {}).update(p)
            elif isinstance(v, list):
                tout.setdefault(cle, []).extend(v)
        # « iistart » ne mène qu'aux anciennes versions d'une image : seule la dernière nous intéresse
        if "continue" not in r or q.get("generator") or "iistart" in r["continue"] or r["continue"] == suite:
            return tout
        suite = r["continue"]


def par_lots(l, n):
    return [l[i:i + n] for i in range(0, len(l), n)]


def pages(langue, titres, barre=None):
    """titre demandé -> page (titre exact, image principale libre, début du texte, page dans l'autre langue)."""
    R = {}
    for lot in par_lots(list(dict.fromkeys(titres)), 20):
        r = api(langue, titles="|".join(lot), redirects=1, prop="pageimages|pageprops|extracts|langlinks", piprop="name", pilicense="free", pilimit=50, ppprop="disambiguation",
                exintro=1, explaintext=1, exlimit=20, lllang="en" if langue == "fr" else "fr", lllimit=500)
        suite = {x["from"]: x["to"] for c in ("normalized", "redirects") for x in r.get(c, [])}
        for t in lot:
            v = t
            for _ in range(4):
                v = suite.get(v, v)
            p = r.get("pages", {}).get(v)
            if p and not p.get("missing") and "disambiguation" not in p.get("pageprops", {}):
                R[t] = {"titre": p["title"], "image": p.get("pageimage"), "debut": p.get("extract", ""), "autre": (p.get("langlinks") or [{}])[0].get("title")}
        if barre:
            barre.avancer(n=len(lot))
        time.sleep(.2)
    return R


def images_de(langue, titre):
    """Les fichiers montrés dans une page, dans l'ordre."""
    r = demander(langue, {"action": "parse", "page": titre, "prop": "images", "redirects": 1})
    return [n.replace("_", " ") for n in r.get("parse", {}).get("images", []) if not PAS_UNE_PHOTO.search(n)]


def fiche(p):
    i = p["imageinfo"][0]; m = i.get("extmetadata") or {}; v = lambda c: str((m.get(c) or {}).get("value", ""))
    return {"image": p["title"].split(":", 1)[1].replace("_", " "), "rang": p.get("index", 0), "taille": (i.get("width", 0), i.get("height", 0)), "genre": i.get("mime", ""), "adresses": [a for a in (i.get("thumburl"), i.get("url")) if a],
            "auteur": propre(v("Artist")) or "auteur inconnu", "licence": propre(v("LicenseShortName")), "lien_licence": v("LicenseUrl"), "page_photo": i.get("descriptionurl", "")}


INFOS = dict(prop="imageinfo", iiprop="url|extmetadata|mime|size", iiextmetadatalanguage="en")


def fiches(langue, noms, largeur):
    """Les fiches de ces fichiers, dans le même ordre."""
    R = {}
    for lot in par_lots(list(dict.fromkeys(noms)), 40):
        for p in api(langue, titles="|".join("File:" + n for n in lot), iiurlwidth=largeur, **INFOS).get("pages", {}).values():
            if p.get("imageinfo"):
                f = fiche(p); R[f["image"]] = f
    return [R[n] for n in dict.fromkeys(x.replace("_", " ") for x in noms) if n in R]


def chercher_photos(mots, largeur):
    """Une recherche sur Wikimedia Commons, les plus pertinentes d'abord."""
    r = api("commons", generator="search", gsrnamespace=6, gsrsearch=mots + " filetype:bitmap", gsrlimit=20, iiurlwidth=largeur, **INFOS)
    return sorted((fiche(p) for p in r.get("pages", {}).values() if p.get("imageinfo")), key=lambda f: f["rang"])


def photos_de_categorie(nom, largeur):
    """Les photos rangées dans la catégorie de ce nom sur Commons (sans passer par la recherche)."""
    r = api("commons", generator="categorymembers", gcmtitle="Category:" + nom, gcmtype="file", gcmlimit=40, iiurlwidth=largeur, **INFOS)
    return [fiche(p) for p in r.get("pages", {}).values() if p.get("imageinfo")]


def essayer(s, chemin):
    """Suit un chemin ; s'il est encombré, le note et laisse la place au suivant."""
    try:
        return chemin()
    except Encombre:
        s["incomplet"] = True; return []


def bonne(f, petit=False):
    w, h = f["taille"]
    return bool(LIBRE.match(f["licence"])) and not PAS_LIBRE.search(f["licence"]) and not PAS_UNE_PHOTO.search(f["image"]) and f["genre"] in ("image/jpeg", "image/png", "image/webp") and (petit or w >= 800 and .6 < w / max(1, h) < 3.2)


ECHECS = [0]  # photos refusées d'affilée


def telecharger(adresses, chemin):
    """Essaie la version réduite, puis l'original ; rend le fichier écrit. Une photo refusée n'arrête pas les autres."""
    for a in adresses:
        try:
            octets, genre = lire(a, 3); ECHECS[0] = 0
        except urllib.error.HTTPError:
            continue
        except Coupure:
            ECHECS[0] += 1
            if ECHECS[0] >= 8:
                raise
            return None
        ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}.get(genre.split(";")[0].strip())
        if ext and len(octets) > 1000:
            f = chemin.with_name(chemin.name + ext); f.write_bytes(octets); return f


def lire_table(f):
    return list(csv.DictReader(open(f, encoding="utf-8-sig", newline=""), delimiter=";")) if f.exists() else []


def ecrire_table(f, lignes, colonnes):
    with open(f, "w", encoding="utf-8-sig", newline="") as s:
        w = csv.DictWriter(s, colonnes, delimiter=";", extrasaction="ignore"); w.writeheader(); w.writerows(sorted(lignes, key=lambda x: (simple(x["dossier"]), simple(x["sujet"]), x.get("fichier", ""))))


nom_de_fichier = lambda t: re.sub(r"\s+", " ", re.sub(r'[\\/:*?"<>|«»]', "", t.replace("’", "'"))).strip(" .")[:110]


def lire_liste(texte):
    """Une ligne, un sujet ; « # » change de dossier, « | » donne le nombre de photos, « = » ce qu'il faut chercher."""
    dossier, vus = "", set()
    for l in texte.splitlines():
        l = l.strip().lstrip("\ufeff")
        if l.startswith("#"):
            dossier = nom_de_fichier(l.strip("# ")); continue
        l, _, n = l.partition("|"); nom, _, mots = l.partition("="); nom, mots = nom.strip(), mots.strip()
        if nom_de_fichier(nom) and (dossier, simple(nom)) not in vus:
            vus.add((dossier, simple(nom))); yield {"dossier": dossier, "sujet": nom, "mots": mots or nom, "combien": int(n) if n.strip().isdigit() else COMBIEN}


def demander_sujets():
    if len(sys.argv) > 1:
        return ",".join(sys.argv[1:]).replace(",", "\n")
    if LISTE.exists():
        print(f"Je lis {LISTE.name}.\n"); return LISTE.read_text("utf-8-sig", errors="replace")
    print("Écris tes sujets, séparés par des virgules (ex. : Tour Eiffel, Mont Fuji), puis Entrée.")
    return input("> ").replace(",", "\n")


def candidates(s):
    """L'image principale de la page Wikipédia, puis Wikimedia Commons, puis les autres images de la page."""
    x = pages("fr", [s["mots"]]).get(s["mots"])
    if not x:
        r = essayer(s, lambda: api("fr", list="search", srsearch=s["mots"], srlimit=1).get("search", []))
        x = pages("fr", [r[0]["title"]]).get(r[0]["title"]) if r and any(m in simple(r[0]["title"]) for m in re.split(r"[^a-z0-9]+", simple(s["mots"])) if len(m) > 3) else None
    if x:
        s["lien"] = "https://fr.wikipedia.org/wiki/" + urllib.parse.quote(x["titre"].replace(" ", "_"))
        if x["image"] and not PAS_UNE_PHOTO.search(x["image"]):
            yield from (f for f in fiches("fr", [x["image"]], LARGEUR) if bonne(f, True))
    yield from (f for f in essayer(s, lambda: chercher_photos(s["mots"], LARGEUR)) if bonne(f))
    if x and x["autre"]:  # le nom anglais : une catégorie de Commons, puis une recherche
        yield from (f for f in essayer(s, lambda: photos_de_categorie(x["autre"], LARGEUR)) if bonne(f))
        yield from (f for f in essayer(s, lambda: chercher_photos(x["autre"], LARGEUR)) if bonne(f))
    if x:
        yield from (f for f in essayer(s, lambda: fiches("fr", images_de("fr", x["titre"])[:40], LARGEUR)) if bonne(f))
    if x and x["autre"]:
        yield from (f for f in essayer(s, lambda: fiches("en", images_de("en", x["autre"])[:40], LARGEUR)) if bonne(f))


def main():
    global BARRE
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except AttributeError:
        pass
    S = list(lire_liste(demander_sujets()))
    if not S:
        print("Aucun sujet."); return
    DOSSIER.mkdir(parents=True, exist_ok=True)
    COL, COL2 = ["dossier", "sujet", "fichier", "auteur", "licence", "lien_licence", "page_photo", "page_wikipedia"], ["dossier", "sujet", "page_wikipedia"]
    credits = [x for x in lire_table(DOSSIER / "credits.csv") if (DOSSIER / x["fichier"]).exists()]
    absents = {(x["dossier"], x["sujet"]): x for x in lire_table(DOSSIER / "sans_photo.csv")}
    journal = DOSSIER / "avancement.json"; faits = json.loads(journal.read_text("utf-8")) if journal.exists() else {}
    cle = lambda s: f"{s['dossier']}|{simple(s['sujet'])}|{simple(s['mots'])}"; reste = [s for s in S if faits.get(cle(s), 0) < s["combien"]]
    print(f"{len(S)} sujets, {len(S) - len(reste)} déjà faits, {len(reste)} à faire.\n")

    def noter():
        ecrire_table(DOSSIER / "credits.csv", credits, COL); ecrire_table(DOSSIER / "sans_photo.csv", absents.values(), COL2); journal.write_text(json.dumps(faits, ensure_ascii=False), "utf-8")
    try:
        BARRE = Barre("Photos", sum(s["combien"] for s in reste))
        for s in reste:
            BARRE.montrer(s["sujet"]); d = DOSSIER / s["dossier"]; d.mkdir(exist_ok=True); avant = BARRE.fait
            deja = [c for c in credits if (c["dossier"], c["sujet"]) == (s["dossier"], s["sujet"])]; vues, n = {c["page_photo"] for c in deja}, len(deja)
            if n < s["combien"]:
                for f in candidates(s):
                    if f["page_photo"] in vues:
                        continue
                    vues.add(f["page_photo"]); e = telecharger(f["adresses"], d / f"{nom_de_fichier(s['sujet'])} {n + 1}"); time.sleep(PAUSE)
                    if e:
                        n += 1; credits.append({**f, "dossier": s["dossier"], "sujet": s["sujet"], "fichier": e.relative_to(DOSSIER).as_posix(), "page_wikipedia": s.get("lien", "")}); BARRE.avancer(s["sujet"])
                    if n >= s["combien"]:
                        break
            absents.pop((s["dossier"], s["sujet"]), None)
            if not n:
                absents[(s["dossier"], s["sujet"])] = {"dossier": s["dossier"], "sujet": s["sujet"], "page_wikipedia": s.get("lien", "")}
            if n >= s["combien"] or not s.get("incomplet"):
                faits[cle(s)] = s["combien"]
            BARRE.avancer(s["sujet"], s["combien"] - (BARRE.fait - avant)); noter()
        BARRE.finir()
    except KeyboardInterrupt:
        print("\n\nArrêté. Relance le script pour continuer.")
    except Coupure as e:
        print(f"\n\n{e}. Attends quelques minutes puis relance : le script reprend où il en était.")
    finally:
        noter()
    print(f"\n{len(credits)} photos dans {DOSSIER}")
    k = sum(1 for s in reste if s.get("incomplet") and cle(s) not in faits)
    if k:
        print(f"   {k} sujets n'ont pas toutes leurs photos, car Wikimedia était encombré. Relance dans un moment pour compléter.")
    for x in absents.values():
        print(f"   rien trouvé pour : {x['sujet']}")


if __name__ == "__main__":
    main()
    if os.name == "nt" and sys.stdin and sys.stdin.isatty():
        input("\nAppuie sur Entrée pour fermer.")

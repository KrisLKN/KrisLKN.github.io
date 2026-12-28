"""Deuxième vague : d'autres thèmes, des gens (texte seulement), d'autres lieux, plus de mots liés, et le guide de voyage du pays.

    python savoir/plus.py BJ <sortie> <savoir.json déjà fait>
"""
import json, re, sys, time, urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import savoir as S  # noqa: E402

W = S.W
S.THEMES = {re.sub(r"[^a-z]+", "-", t.split("/")[0].replace("X", "").lower()).strip("-"): t.split("/") for t in """Healthcare in X|Law of X|Judiciary of X|Parliament of X/National Assembly (X)|President of X|LGBT rights in X|Abortion in X|Prostitution in X|Human trafficking in X|Trade unions in X|Child marriage in X|Female genital mutilation in X|Refugees in X|Immigration to X|Higher education in X|Coffee production in X|Cocoa production in X|Cotton production in X|Gold mining in X|Diamond mining in X|Banking in X|Beer in X|Wine in X|X hip hop|COVID-19 pandemic in X|X at the Olympics|X national football team|X women's national football team|Basketball in X|Rugby union in X|Cricket in X|Television in X|Radio in X|Newspapers in X/List of newspapers in X|Postage stamps and postal history of X|List of World Heritage Sites in X/World Heritage Sites in X|National symbols of X|Protected areas of X|List of national parks of X/National parks of X|Rivers of X/List of rivers of X|List of cities in X/List of cities and towns in X|Hinduism in X|Buddhism in X|Judaism in X/History of the Jews in X|Traditional African religions in X|Irreligion in X|Freedom of religion in X|Freedom of the press in X|Capital punishment in X|Terrorism in X|Police of X/Law enforcement in X|Electricity sector in X|Hydroelectricity in X|Foreign trade of X|Tuberculosis in X|Hunger in X|Homelessness in X|Orphans in X|Education for girls in X|Languages of X|Colonial history of X|Prehistory of X|Slave trade in X|Independence of X|Currency of X|Cannabis in X|Alcohol in X|Video games in X|Cycling in X|Athletics in X|Boxing in X|Wrestling in X|Music festivals in X|Museums in X|Libraries in X|Transport in X|Ports in X|Geography of X|Biodiversity of X|Endemic birds of X/List of birds of X|List of mammals of X""".split("|")}
met = lambda *q: "metier " + " ".join(q)
S.SUJETS = {"musiciens": ("P27", met("Q639669"), 14, 0), "footballeurs": ("P27", met("Q937857"), 12, 0), "ecrivains": ("P27", met("Q36180"), 12, 0), "cinema": ("P27", met("Q33999", "Q2526255"), 12, 0), "savants": ("P27", met("Q901"), 8, 0), "politiques": ("P27", met("Q82955"), 16, 0), "sportifs": ("P27", met("Q11513337", "Q11338576", "Q3665646"), 10, 0), "artistes": ("P27", met("Q483501"), 8, 0), "militants": ("P27", met("Q15253558"), 8, 0),
            "villes": ("P17", "Q515 Q1549591", 14, 2), "reserves": ("P17", "Q179049", 4, 1), "grottes": ("P17", "Q35509", 2, 1), "ports": ("P17", "Q44782", 3, 0), "mines": ("P17", "Q820477", 3, 0), "batailles": ("P17", "Q178561", 5, 0), "elections": ("P17", "Q40231", 4, 0), "coups": ("P17", "Q45382", 5, 0), "banques": ("P17", "Q22687", 3, 0), "associations": ("P17", "Q79913", 4, 0), "prix": ("P17", "Q618779", 3, 0), "series": ("P495", "Q5398426", 4, 0), "groupes": ("P495", "Q215380", 6, 0), "races-animales": ("P495", "Q38829 Q39367", 4, 1), "arts": ("P495", "Q838948", 5, 1), "ecritures": ("P17", "Q8192", 2, 0), "prisons": ("P17", "Q40357", 2, 0), "camps": ("P17", "Q622499", 3, 0), "centrales": ("P17", "Q159719", 3, 0), "routes": ("P17", "Q34442", 3, 0), "bibliotheques": ("P17", "Q7075", 2, 0), "memoriaux": ("P17", "Q5003624 Q12973014", 3, 1), "danses-masques": ("P495", "Q107357104 Q11639", 4, 1), "sports-locaux": ("P495", "Q349", 3, 0), "boissons": ("P495", "Q40050", 5, 2), "sites-naturels": ("P17", "Q23790 Q150784 Q39816", 4, 1), "bateaux-accidents": ("P17", "Q744913 Q906512", 3, 0)}


def voyage(c):
    """Le guide Wikivoyage : manger, coutumes, saisons, achats."""
    R = {}
    for l, t in (("en", S.NOMS[c]), ("fr", None)):
        if l == "fr":
            t = R.pop("versfr", None)
        if not t:
            continue
        p = json.loads(W.lire(f"https://{l}.wikivoyage.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "titles": t[:1].upper() + t[1:], "redirects": 1, "prop": "extracts|langlinks", "explaintext": 1, "lllang": "fr"}))[0])["query"]["pages"][0]; time.sleep(1)
        if p.get("extract"):
            R[l] = [p["title"], S.points(p["extract"], 40)]
            if p.get("langlinks"):
                R["versfr"] = p["langlinks"][0]["title"]
    R.pop("versfr", None); return R


if __name__ == "__main__":
    c, d = sys.argv[1], Path(sys.argv[2]) / sys.argv[1] / "plus"; d.mkdir(parents=True, exist_ok=True); avant = json.load(open(sys.argv[3], encoding="utf8")); S.DEJA.update(avant.get("fiches", {})); S.PLUS = 400
    pris = {t["en"][0] for t in avant["textes"].values()}; T = {k: v for k, v in S.textes(c).items() if v["en"][0] not in pris}; print(c, "autres textes :", len(T), flush=True); R = {"textes": T}
    ecrire = lambda: json.dump(R, open(d / "savoir.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":")); ecrire()
    for nom, f in (("voyage", lambda: voyage(c)), ("", lambda: S.sujets(c, d, T))):
        try:
            x = f(); R.update({nom: x} if nom else x)
        except Exception as e:
            print(c, nom or "sujets", "arrêtés :", type(e).__name__, e, flush=True)
        ecrire()
    print(c, {k: len(v) for k, v in R.get("listes", {}).items()}, "photos :", len(list(d.glob("*.webp"))), flush=True)

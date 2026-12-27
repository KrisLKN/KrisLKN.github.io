"""L'histoire propre à chaque pays : ses grands moments, ses anciens royaumes et ceux qui l'ont dirigé (Wikidata, CC0).

    python outils/histoire.py <dossier monde-data>      écrit donnees/sortie/histoire.json, lu par pays.py

Les plus connus du monde cachaient l'histoire de la plupart des pays : ici, chaque pays garde les siens.
"""
import collections
import csv
import json
import os
import re
import sys
import unicodedata

import duckdb
import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MONDE = sys.argv[1]
con = duckdb.connect()
plat = lambda t: "".join(c for c in unicodedata.normalize("NFD", t or "") if not unicodedata.combining(c)).lower().strip()
PAYS = json.load(open(f"{ICI}/site/donnees/pays.json"))
CODES = PAYS["codes"]
QUI = np.asarray(Image.open(f"{ICI}/site/donnees/pays.webp").convert("RGB"))[..., 0]


def lignes(nom, colonnes="*"):
    """Un fichier récupéré, et son complément s'il existe (histoire_noms et histoire_noms2)."""
    r = []
    for f in (f"{MONDE}/{nom}.parquet", f"{MONDE}/{nom}2.parquet", f"{MONDE}/{nom}3.parquet"):
        if os.path.exists(f):
            r += con.execute(f"select distinct {colonnes} from '{f}' order by all").fetchall()
    return r


# Ce qui compte plus ou moins dans l'histoire d'un pays. Ces poids sont un choix.
POIDS = {"independance": 3, "revolution": 2.2, "coup": 2, "royaume": 1.5, "empire": 1.4, "etat": 1.3, "dynastie": 1.1, "colonie": 1.5, "periode": 1.2, "ere": 1, "guerre": 1.5, "traite": .8, "constitution": 1.4, "annexion": 1.8, "rebellion": 1.5, "genocide": 1.6, "famine": 1.3, "bataille": 1, "siege": .9, "referendum": .7, "manifestation": 1.1, "seisme": 1, "eruption": 1, "epidemie": .9, "expedition": .9, "exposition": .8, "crise": 1, "massacre": 1, "assassinat": .8, "attentat": .6, "inondation": .8, "naturelle": .7, "catastrophe": .35, "operation": .7, "historique": 1, "conflit": 1}
REGNE = {"royaume", "empire", "etat", "dynastie", "colonie"}
ECARTE = re.compile(r"covid|wikip|journée|jour de|finale|éliminatoires|championnat|tournoi|ligue des champions|grand prix|élections? |élection présid|équipe|aux jeux olympiques|calendrier|affaire |procès|sommet du g|saison |prix nobel|festival|vol \d|vol [a-z]+ ?[a-z]* \d|airlines|concours|convention (sur|des|de|internationale|relative|pour|cadre|européenne)|protocole|accord (de libre|général|universel|de paris)|traité (sur|instituant|établissant|modifiant|d.interdiction)|charte (europ|des nations|afric|arabe|int)|pacte international|acte unique|déclaration (des nations|univ|de rio)|accords? de (bretton|schengen)|jeux (paralympiques|olympiques de la jeunesse)|préhistoire|histoire d|\bâge d|paléolithique|néolithique|république socialiste soviétique autonome|conférence des nations|voyage du pape|visite d|sommet d|au moyen âge", re.I)
# Des chefs du pays entier, que la source ne relie au pays que par « pays »
NATIONAUX = {"haut roi d'Irlande", "roi de Bulgarie", "monarque du Portugal", "sultan d'Égypte", "roi des Hellènes", "président de la république du Dahomey", "souverain chinois", "King of Georgia", "roi de Roumanie", "roi des Français", "roi de Norvège", "empereur du Mexique", "président du gouvernement provisoire de la République française", "président du Pouvoir exécutif de la République espagnole", "chef d'État de l'Afghanistan"}
PAS_UN_FAIT = re.compile(r"\b(ville|cité|commune|site archéologique|colonie romaine|navire|bateau|musée|sous-marin|frégate|cuirassé|paquebot|voilier)\b", re.I)


def annee(t, pr=9):
    m = re.match(r"^(-?)0*(\d+)-", t or "")
    if not m:
        return None
    a = -int(m[2]) if m[1] else int(m[2])
    return a - 1 if a <= 0 and pr >= 9 else a or 1


def place(p):
    m = re.match(r"POINT\((-?[\d.]+(?:E-?\d+)?) (-?[\d.]+(?:E-?\d+)?)\)", p or "", re.I)
    return (round(float(m[2]), 2), round(float(m[1]), 2)) if m else None


def pays_en(ici):
    """Le pays d'aujourd'hui à cet endroit, ou juste à côté."""
    Y, X = min(1023, max(0, int((90 - ici[0]) / 180 * 1024))), int((ici[1] + 180) / 360 * 2048) % 2048
    for r in range(3):
        z = QUI[max(0, Y - r) : Y + r + 1, max(0, X - r) : X + r + 1]
        if z.max():
            return CODES[np.bincount(z[z > 0]).argmax() - 1]
    return None


def ecart(ici, code):
    """Distance en degrés entre un point et le bord du pays, à peu près : celle de son centre, moins son rayon."""
    la, lo, r, _ = PAYS["lieux"][CODES.index(code)]
    a, b, d = np.radians(la), np.radians(ici[0]), np.radians(lo - ici[1])
    return float(np.degrees(np.arccos(np.clip(np.sin(a) * np.sin(b) + np.cos(a) * np.cos(b) * np.cos(d), -1, 1)))) - r


def main():
    iso = {x: c for x, c in con.execute(f"select x, code from '{MONDE}/faits_iso.parquet'").fetchall() if c in CODES}
    N = {}
    for x, fr, en, mul, _, _, df, de, wf, we in lignes("histoire_noms"):
        N.setdefault(x, (fr or mul or en, en or mul or fr, df, de, wf, we, bool(fr)))
    P = {}
    for x, p in lignes("histoire_points"):
        if place(p):
            P.setdefault(x, place(p))
    L = collections.defaultdict(lambda: collections.defaultdict(list))
    for x, p, v in lignes("histoire_liens"):
        L[x][p].append(v)
    D = collections.defaultdict(dict)
    for x, p, t, pr in lignes("histoire_dates", "x, p, date, precision"):
        a, pr = annee(t, int(pr)), int(pr)
        if a is not None and (p not in D[x] or D[x][p][1] < pr):
            D[x][p] = (a, pr)
    F = {x: (int(n), set(f.split()) - {"unification"}) for x, n, f in lignes("histoire_elements", "x, n, familles")}
    # Les événements déjà placés un à un pour les cartes : leur date et leur lieu passent avant
    places = {f[8]: f for f in json.load(open(f"{ICI}/donnees/sortie/faits.json", encoding="utf8"))}

    def pays_de(x, vu=0):
        """Les pays d'aujourd'hui d'un élément (le premier est le principal), ceux qui y ont pris part, et sa place."""
        l = L.get(x, {})
        ici = P.get(x) if x not in iso else None
        for p in ("P276", "P36", "P131"):
            if ici:
                break
            ici = next((P[v] for v in l.get(p, []) if P.get(v) and v not in iso), None)
        if x in places:
            ici = (places[x][4], places[x][5])
        c, part = [], []
        k = pays_en(ici) if ici else None
        if k:
            c.append(k)
        for p in ("P17", "P276", "P710"):
            for v in l.get(p, []):
                q = iso.get(v) or (None if vu or v == x or v not in L or p == "P276" else (pays_de(v, 1)[0] or [None])[0])
                if q:
                    (part if p == "P710" else c).append(q)
        # Un pays cité loin du lieu, et qui n'a pas pris part, est une erreur de la source (le Luxembourg dans une guerre du Pérou)
        c = [q for q in dict.fromkeys(c) if not ici or q == k or ecart(ici, q) < 12 or q in part]
        return c, [q for q in dict.fromkeys(part) if q not in c], ici

    # ---------- Les moments ----------
    M = collections.defaultdict(list)
    dits = []
    for x in dict.fromkeys([*F, *places]):
        n, f = F.get(x, (places[x][7] if x in places else 0, {"historique"}))
        if x in iso or not f:
            continue
        if x in N:
            fr, en, df, de, wf, _, vrai = N[x]
        elif x in places:
            fr, en, (df, de), wf, vrai = places[x][0], places[x][1], places[x][6], 1, True
        else:
            continue
        regne = bool(f & REGNE)
        if not fr or ECARTE.search(fr) or re.search(r"^(liste|histoire|chronologie)\b", fr, re.I) or (x not in places and PAS_UN_FAIT.search(df or "") and not f & {"guerre", "bataille", "siege", "conflit", "rebellion", "massacre", "revolution"} and not re.search(r"état|royaume|empire|principauté|sultanat", df, re.I)):
            continue
        # Une famille n'est pas un État : la maison de Windsor, celle de Glücksbourg
        if f & REGNE == {"dynastie"} and re.search(r"famille|maison|lignée|branche|dynastie royale (europ|brit|angl|franç|dan)", (df or "") + " " + fr, re.I) and not re.search(r"état|royaume|empire|sultanat|califat|émirat", df or "", re.I):
            continue
        d = D.get(x, {})
        debut = d.get("P571") if regne else d.get("P580") or d.get("P585") or d.get("P571")
        fin = d.get("P576") or d.get("P582")
        if x in places:
            debut, fin = (places[x][2], 9), (places[x][3], 9) if places[x][3] else None
        # Une fin avant le début : une des deux dates est fausse dans la source. La date du jour, sinon la fin, qui est vérifiable
        if debut and fin and fin[0] < debut[0]:
            debut, fin = (d["P585"], None) if d.get("P585") and d["P585"][0] <= fin[0] else (fin, None)
        if not debut or debut[1] < 7 or not -4000 <= debut[0] <= 2026:
            continue
        # La date et la description se contredisent (la guerre du Caucase : 1763 d'un côté, 1817-1864 de l'autre) : le lecteur voit la description, elle décide
        ans = re.search(r"(?:\bde |entre |\()(1\d{3}|20[0-2]\d) ?(?:-|–|à|et) ?(1\d{3}|20[0-2]\d)\b", df or "")
        if ans and debut[0] > 0 and x not in places and not f & {"bataille", "siege", "traite", "massacre", "constitution", "coup"} and f & (REGNE | {"guerre", "rebellion", "revolution", "periode", "ere", "genocide"}):
            u, v = int(ans[1]), int(ans[2])
            # Une seule période dite, et qui recoupe celle de la source : sinon, ce n'est pas la même chose qui est datée
            if u < v and abs(u - debut[0]) > 1 and len(re.findall(r"\b\d{3,4}\b", df)) == 2 and u <= (fin[0] if fin else debut[0]) and v >= debut[0]:
                dits.append((fr, debut[0], fin and fin[0], u, v, df))
                debut, fin = (u, 9), (v, 9)
        c, part, ici = pays_de(x)
        # Un événement qui touche plus de douze pays est l'histoire du monde, pas celle d'un pays, sauf là où il est placé
        if len(c) > 12:
            c = c[:1] if x in places else []
        s = np.sqrt(n + 1) * (.5 if re.search(r"^(jeux olympiques|coupe du monde)", fr, re.I) else max(POIDS.get(k, 1) for k in f)) * (1 if wf else .8) * (1 if vrai else .5)
        for i, k in enumerate(c + (part if len(part) <= 8 and not regne else [])):
            chez = ici and pays_en(ici) == k
            M[k].append({"x": x, "s": float(s) * (1 if chez or (i == 0 and not ici) else .35 if regne or k in part else .6), "g": "regne" if regne else "periode" if f & {"periode", "ere"} and not f & {"guerre", "conflit", "revolution", "rebellion"} else "fait", "f": f, "de": debut[0], "pr": debut[1], "a": fin[0] if fin and fin[0] != debut[0] else None, "ici": ici if chez else None, "fr": fr, "en": en, "df": df, "den": de, "vrai": vrai})

    # ---------- Ceux qui ont dirigé ----------
    postes = collections.defaultdict(set)
    force = collections.Counter()  # « poste du chef de cet État » vaut plus que « compétence », qui vaut plus que « pays »
    for o, e in con.execute(f"select poste, etat from '{MONDE}/histoire_postes.parquet'").fetchall():
        postes[o].add(e)
        force[o, e] = 1
    genres = {}
    if os.path.exists(f"{MONDE}/histoire_genres.parquet"):
        genres = {o: set(g.split()) for o, g in con.execute(f"select poste, genres from '{MONDE}/histoire_genres.parquet'").fetchall()}
        for o, p, e in con.execute(f"select poste, p, etat from '{MONDE}/histoire_postes2.parquet' order by all").fetchall():
            # Le seul « pays » d'un poste ne dit pas qu'il dirige ce pays : ce serait garder les maires, les régions et les évêques
            if p != "P17" or (e not in iso and genres.get(o, set()) & {"etat", "monarque"}) or (N.get(o) or [""])[0] in NATIONAUX:
                postes[o].add(e)
                force[o, e] = max(force[o, e], {"de": 3, "P17": 0}.get(p, 1))
    # Le numéro, sur nos cartes, de chaque État de Wikidata
    E = json.load(open(f"{ICI}/site/donnees/etats.json", encoding="utf8"))
    titres = {r["article"]: r["element"] for r in csv.DictReader(open(f"{MONDE}/etats_noms.csv", encoding="utf8"))}
    sur_carte = collections.defaultdict(list)
    for i, e in enumerate(E["noms"]):
        q = titres.get(e[3][1]) if e[3] else None
        if q:
            sur_carte[q].append(i)
    connus = set(iso) | set(sur_carte) | {x for x, (_, f) in F.items() if f & REGNE}
    ou = {}

    def code(e):
        if e not in ou:
            c, _, ici = pays_de(e)
            ou[e] = iso.get(e) or (c or [None])[0]
        return ou[e]

    CHEF_GOUV = re.compile(r"premi(er|ère).?ministre|ministre.président|chancelier|président du (conseil|gouvernement)|prime minister|chief minister|head of government|vizir|taoiseach|chef du gouvernement|président des ministres|secrétaire d.état", re.I)
    SANS = re.compile(r"maire|gouverneur|vice|adjoint|consort|épouse|reine mère|ambassad|régional|province|wali|préfet|landrat|prétendant|évêque|mayor|governor|deputy|député|sénat|assemblée|parlement|présidium|pr[æa]sidium|soviet supr|cour |tribunal|parti (?!communiste de l.union)|épouse|première dame|commissaire|candidat|en exil|ban de croatie|patriarche|archevêque|grand.prêtre|impératrice byzantine|impératrice de nicée|régent de |ban de slavonie|université|\bcomité|impératrice du japon|empereur abdiqué|justice|foreign affairs|substitute|bourgmestre|athénée|duties of|acting|intérim|ordre de|ordres|order|orders|lavelua|vice|consul général|anguilla|gibraltar|emeritus|émérite|council for|permaisuri|conseil municipal|honoraire|junte|généralité|polynésie|calédonie|antilles", re.I)
    mandats = collections.defaultdict(dict)

    def noter(e, x, titre, debut, fin, n, gouv, lien=1):
        """Une personne à la tête d'un État, de telle date à telle date."""
        a, b = annee(debut), annee(fin)
        if a is None and b is not None:
            return
        if a is None or not -3500 <= a <= 2026 or x not in N or not N[x][0] or (b is not None and b < a) or (b is not None and b - a > 100):
            return
        l = mandats[e, gouv]
        for cle, m in l.items():
            # Les mandats qui se suivent, ou notés deux fois, ne font qu'un
            memes, suite = a < (m["a"] if m["a"] is not None else 9999) and m["de"] < (b if b is not None else 9999), a <= (m["a"] if m["a"] is not None else 9999) + 1 and m["de"] <= (b if b is not None else 9999) + 1
            if cle[0] == x and ((suite and titre == m["titre"]) or ((memes or a == m["de"]) and (not titre or not m["titre"]))):
                m["de"], m["a"] = min(m["de"], a), None if b is None or m["a"] is None else max(m["a"], b)
                m["titre"] = m["titre"] or titre
                return
        l[x, a, titre] = {"lien": lien, "x": x, "titre": titre, "de": a, "a": b, "n": int(n), "g": gouv}

    # « Roi » ou « empereur » tout court ne dit pas de quel pays : ces postes-là ne comptent que si le pays est noté à côté
    VAGUE = re.compile(r"^(roi|reine|monarque|souverain|souveraine|sultan|émir|empereur|impératrice|khan|khagan|président|présidente|président ou présidente|président de la république|prince|princesse|duc|comte|chef d'état|chef de l'état|chef du gouvernement|premier ministre|première ministre|dirigeant|roi ou reine|chah|padishah|calife|régent|chef traditionnel.*|consul|dictateur|gouverneur général|tsar|tsarine|maharaja|bey|dey|secrétaire d'état|landaman|négus|raja|commandant|prince-électeur|grand roi|margrave|voïvode)$", re.I)
    vague = lambda o: o in N and bool(N[o][0]) and bool(VAGUE.match(N[o][0]))
    par_poste = collections.defaultdict(list)
    titres_fr = {r["nom"]: r["fr"] for r in csv.DictReader(open(f"{ICI}/donnees/noms-des-postes.csv", encoding="utf8"))}
    en_francais = lambda t: re.sub(r"^chef ou cheffe", "chef", re.sub(r"^roi ou reine", "monarque", titres_fr.get(t, t)))
    for x, o, d, f, n in lignes("histoire_mandats"):
        if o in N and N[o][0]:
            par_poste[N[o][0]].append((x, (en_francais(N[o][0]), N[o][1]), d, f, n))
    # Dans ces empires, bien des titres sont ceux d'une partie du pays : un prince-électeur, le bey d'Adana. Seul compte le souverain
    seuls_noms = {"Saint-Empire romain germanique": "empereur|roi des romains", "Empire ottoman": "sultan de l.empire ottoman", "Empire allemand": "empereur", "Raj britannique": "empereur des indes|monarque", "grand-duché de Lituanie": "lituanie", "sultanat mamelouk d'Égypte": "sultan", "Chine impériale": "empereur", "Empire russe": "empereur", "union ibérique": "^$", "Monarchie de Habsbourg": "^$"}
    SEULS = {x: seuls_noms[n[0]] for x, n in N.items() if n[0] in seuls_noms}
    tous = [(x, o, e, d, f, n) for x, o, d, f, n in lignes("histoire_mandats") if not vague(o) for e in postes[o] if e in connus]
    if os.path.exists(f"{MONDE}/histoire_precis.parquet"):
        tous += [(x, o, e, d, f, n) for x, o, e, d, f, n in con.execute(f"select * from '{MONDE}/histoire_precis.parquet' order by all").fetchall() if e in connus]
    for x, o, e, d, f, n in sorted(tous, key=lambda t: (t[3] or "", t[0], t[1], t[2])):
        t = N.get(o)
        if not t or not t[0] or SANS.search(f"{t[0]} {t[1]}") or titres_fr.get(t[0]) == "-":
            continue
        if e in SEULS and not re.search(SEULS[e], t[0], re.I):
            continue
        noter(e, x, (en_francais(t[0]), t[1]), d, f, n, bool(CHEF_GOUV.search(f"{t[0]} {t[1]}")) or genres.get(o) == {"gouvernement"}, force[o, e])
    for e, p, x, d, f, n in sorted(lignes("histoire_chefs"), key=lambda t: (t[3] or "", t[2])):
        if e in connus and e not in SEULS:
            noter(e, x, None, d, f, n, p == "P6")
    par_etat = {}
    for (e, g), l in mandats.items():
        l = sorted(l.values(), key=lambda m: (m["de"], m["a"] or 9999))
        # Le même règne sous deux titres (« chef d'État de l'Espagne », « roi d'Espagne ») : le plus précis reste
        terne = lambda m: (not m["titre"] or bool(re.match(r"chef|souverain|head", m["titre"][0], re.I)), -m["lien"], len(m["titre"][0]) if m["titre"] else 0)
        l = [m for m in l if not any(o is not m and o["x"] == m["x"] and abs(o["de"] - m["de"]) <= 1 and (o["a"] or 9999) >= (m["a"] or 9999) and (terne(o), id(o)) < (terne(m), id(m)) for o in l)]
        dernier = max(m["de"] for m in l)
        for m in l:
            # Un président compté pendant le long mandat d'un autre assurait l'intérim, ou est une erreur de la source
            if e in iso and not m["g"] and m["titre"] and "résident" in m["titre"][0] and m["a"] is not None and any(o is not m and o["titre"] and "résident" in o["titre"][0] and o["de"] < m["de"] and (o["a"] or 9999) > m["a"] and o["n"] > m["n"] for o in l):
                continue
            # Une région d'aujourd'hui n'est pas un ancien État : le Molise, la Polynésie française
            if e not in iso and e not in sur_carte and m["de"] >= 1945:
                continue
            # Un mandat sans date de fin n'est gardé que s'il est le dernier de la liste, dans un pays d'aujourd'hui
            if m["a"] is None and (m["de"] < dernier or e not in iso):
                continue
            t = m["titre"]
            if not t or t[0] in ("roi", "monarque", "sultan", "émir", "président ou présidente", "empereur", "khan", "chef de l'État", "souverain", "Premier ministre"):
                nom, r = (N[e][0], N[e][1]) if e in N else (None, None), ("chef du gouvernement", "head of government") if g else ("chef de l'État", "head of state")
                t = t or r
                if nom[0] and e not in iso:
                    t = (f"{t[0]}, {nom[0]}", f"{t[1]}, {nom[1]}")
            par_etat.setdefault(e, []).append({**m, "titre": t})

    # Les corrections écrites à la main : écarter une erreur, dire le vrai titre, ajouter un règne que la source n'a pas
    corrections = list(csv.DictReader(open(f"{ICI}/donnees/mandats-corriges.csv", encoding="utf8")))
    ecartes = {(c["nom"], c["etat"]) for c in corrections if c["action"] == "ecarter"}
    renommes = {c["nom"]: (c["titre_fr"], c["titre_en"]) for c in corrections if c["action"] == "titre"}
    a_la_main = collections.defaultdict(list)
    for i, c in enumerate(corrections):
        if c["action"] == "ajouter":
            x = next((x for x, n in N.items() if n[0] == c["nom"] and x in {y for l in mandats.values() for (y, *_) in l}), f"Q{900000000 + i}")
            N.setdefault(x, (c["nom"], c["en"], "", "", "", "", True))
            a_la_main[c["etat"]].append({"x": x, "titre": (c["titre_fr"], c["titre_en"]), "de": int(c["de"]), "a": int(c["a"]), "n": 90, "g": False, "lien": 3})
    for l in par_etat.values():
        for m in l:
            m["titre"] = renommes.get(N[m["x"]][0], m["titre"])

    # ---------- Choisir ----------
    naissances = {x["code"]: x for x in csv.DictReader(open(f"{ICI}/donnees/naissance-des-pays.csv", encoding="utf8"))}
    deux = lambda a, b: [a, 0 if a == b else b]
    maj = lambda t: t[:1].upper() + t[1:] if t else ""
    sans_note = lambda t: re.sub(r" \([^)]*\)$|, dit .*$", "", t or "")  # « Rodolphe II (empereur du Saint Empire) »
    chef = lambda c: [*deux(maj(sans_note(N[c["x"]][0])), maj(sans_note(N[c["x"]][1]))), *c["titre"], c["de"], c["a"], int(c["x"][1:]), int(c["g"]), c["n"]]
    sortie = {"pays": {}, "etats": {}}
    # Un titre lié à un État qui n'existait pas encore : Étienne Ier, roi de Hongrie en 1000, n'a pas dirigé l'Autriche-Hongrie
    vivant = lambda e, c: (D[e].get("P571", (-9999,))[0] - 30 <= (c["a"] or 2026)) and (D[e].get("P576", (9999,))[0] + 5 >= c["de"]) if e in D else True
    # Le même règne noté deux fois : deux périodes qui se recouvrent vraiment, pas deux règnes qui se suivent
    meme_regne = lambda c, d: c["x"] == d["x"] and (c["de"] == d["de"] or (d["de"] < (c["a"] or 2027) and (d["a"] or 2027) > c["de"]))
    for k in CODES:
        vus, garde, familles, epoques = set(), [], collections.Counter(), collections.Counter()
        l = sorted(M[k], key=lambda m: -m["s"])
        for m in l:
            nom = re.sub(r"^(la|le|les|l') ?", "", plat(m["fr"]))
            famille = max(m["f"], key=lambda f: (POIDS.get(f, 1), f))
            ep = sum(m["de"] >= b for b in (-500, 500, 1450, 1760, 1914, 1945, 1991))
            # Choix : 54 moments au plus, pas plus de 14 du même genre ni de 13 de la même époque, deux événements par an ; un nom sans traduction seulement s'il y en a peu
            if nom in vus or len(garde) >= 54 or familles[famille] >= 14 or epoques[ep] >= 13 or (not m["vrai"] and len(garde) >= 12) or (m["g"] == "fait" and sum(g["de"] == m["de"] and g["g"] == "fait" for g in garde) >= 2) or (m["g"] != "fait" and any(g["g"] != "fait" and (g["de"], g["a"]) == (m["de"], m["a"]) for g in garde)):
                continue
            vus.add(nom)
            familles[famille] += 1
            epoques[ep] += 1
            garde.append(m)
        n = naissances.get(k)
        chefs = sorted((c for e, q in iso.items() if q == k for c in par_etat.get(e, []) if (N[c["x"]][0], k) not in ecartes), key=lambda c: (c["de"], c["a"] or 9999))
        # Un président qui est aussi chef du gouvernement n'est écrit qu'une fois
        chefs = [c for c in chefs if not c["g"] or not any(not d["g"] and d["x"] == c["x"] and d["de"] <= c["de"] and (d["a"] or 9999) >= (c["a"] or 9999) for d in chefs)]
        # Les anciens États dont la capitale est ici : seulement les chefs d'État
        anciens = sorted(({**c, "e": e} for e in par_etat if e not in iso and code(e) == k for c in par_etat[e] if not c["g"] and (N[c["x"]][0], k) not in ecartes and vivant(e, c) and not (k == "LT" and "Kiev" in c["titre"][0])), key=lambda c: (c["de"], c["a"] or 9999))
        # Un même règne noté pour deux États (la France et la Basse-Navarre) n'est écrit qu'une fois, sous celui qui est sur nos cartes
        seuls = []
        for c in sorted(anciens, key=lambda c: (c["e"] not in sur_carte, not c["titre"][0], c["de"])):
            if not any(meme_regne(c, d) for d in seuls + chefs):
                seuls.append(c)
        anciens = sorted(seuls, key=lambda c: (c["de"], c["a"] or 9999))
        sortie["pays"][k] = {"naissance": [int(n["an"]) if n["an"] else None, n["fr"], n["en"]] if n else None,
                             "faits": [[*deux(maj(m["fr"]), maj(m["en"])), m["de"], m["a"], *(m["ici"] or (None, None)), m["df"] or "", m["den"] or "", int(m["x"][1:]), {"regne": 1, "periode": 2}.get(m["g"], 0), m["pr"]] for m in garde],
                             "chefs": [chef(c) for c in chefs], "anciens": [[*chef(c), (sur_carte.get(c["e"]) or [-2])[0]] for c in anciens]}
    # Ceux qui dirigeaient chaque État des cartes : les siens, puis ceux de qui-dirige.csv (la métropole d'une colonie, un titre rangé ailleurs)
    par_nom = collections.defaultdict(list)
    for e in par_etat:
        if e in N:
            par_nom[plat(N[e][0])].append(e)
    ailleurs = collections.defaultdict(list)
    for x in csv.DictReader(open(f"{ICI}/donnees/qui-dirige.csv", encoding="utf8")):
        if x["source"].startswith("poste:"):
            l = [{"x": y, "titre": t, "de": annee(d), "a": annee(f), "n": int(n), "g": False, "lien": 1} for y, t, d, f, n in par_poste.get(x["source"][6:], []) if annee(d) is not None and annee(f) is not None and annee(f) >= annee(d) and y in N]
        else:
            l = [c for e in ([e for e, k in iso.items() if k == x["source"]] if len(x["source"]) == 2 else par_nom.get(plat(x["source"]), [])) for c in par_etat.get(e, []) if not c["g"]]
        if not l or not any(n[0] == x["etat"] for n in E["noms"]):
            print("sans effet :", x["etat"], x["source"], len(l))
        ailleurs[x["etat"]] += [c for c in l if c["de"] <= int(x["a"]) and (c["a"] or 2026) >= int(x["de"])]
    qid_de = {i: q for q, ii in sur_carte.items() for i in ii}
    for i, n in enumerate(E["noms"]):
        # Le même nom chez Wikidata suffit quand le lien par l'article manque
        l = a_la_main.get(n[0], []) + [c for e in dict.fromkeys([qid_de.get(i), *par_nom.get(plat(n[0]), [])]) for c in par_etat.get(e, []) if not c["g"]] + ailleurs.get(n[0], [])
        vus = []
        for c in l:
            if not any(meme_regne(c, d) for d in vus) and ((N[c["x"]][0], n[0]) not in ecartes or c in a_la_main.get(n[0], [])):
                vus.append(c)
        if vus:
            sortie["etats"][i] = [chef(c) for c in sorted(vus, key=lambda c: (c["de"], c["a"] or 9999))]
    # L'État dont la capitale est dans un pays est « le sien »
    sortie["maison"] = {i: code(q) for q, ii in sur_carte.items() for i in ii if code(q)}
    json.dump(sortie, open(f"{ICI}/donnees/sortie/histoire.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    S = sortie["pays"]
    nf, nc = [len(S[k]["faits"]) for k in CODES], [len(S[k]["chefs"]) + len(S[k]["anciens"]) for k in CODES]
    print(len(CODES), "pays ; moments :", sum(nf), "médiane", int(np.median(nf)), "moins de 5 :", [k for k, n in zip(CODES, nf) if n < 5])
    if "--dates" in sys.argv:
        print("\n".join(map(str, dits)))
    print("dirigeants :", sum(nc), "médiane", int(np.median(nc)), "aucun :", [k for k, n in zip(CODES, nc) if not n])
    print("États des cartes :", len(E["noms"]), "dont reliés", sum(map(len, sur_carte.values())), "avec leurs chefs", len(sortie["etats"]))


if __name__ == "__main__":
    main()

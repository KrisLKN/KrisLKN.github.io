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
    for o, e in con.execute(f"select poste, etat from '{MONDE}/histoire_postes.parquet'").fetchall():
        postes[o].add(e)
    genres = {}
    if os.path.exists(f"{MONDE}/histoire_genres.parquet"):
        for o, p, e in con.execute(f"select poste, p, etat from '{MONDE}/histoire_postes2.parquet'").fetchall():
            postes[o].add(e)
        genres = {o: set(g.split()) for o, g in con.execute(f"select poste, genres from '{MONDE}/histoire_genres.parquet'").fetchall()}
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
    SANS = re.compile(r"maire|gouverneur|vice|adjoint|consort|épouse|reine mère|ambassad|régional|province|wali|préfet|landrat|prétendant|évêque|mayor|governor|deputy|député|sénat|assemblée|parlement|présidium|cour |tribunal|parti |épouse|première dame|commissaire|candidat|en exil|université|\bcomité olymp", re.I)
    mandats = collections.defaultdict(dict)

    def noter(e, x, titre, debut, fin, n, gouv):
        """Une personne à la tête d'un État, de telle date à telle date."""
        a, b = annee(debut), annee(fin)
        if a is None and b is not None:
            return
        if a is None or not -3500 <= a <= 2026 or x not in N or not N[x][0] or (b is not None and b < a) or (b is not None and b - a > 100):
            return
        l = mandats[e, gouv]
        for cle, m in l.items():
            # Les mandats qui se suivent, ou notés deux fois, ne font qu'un
            if cle[0] == x and a <= (m["a"] if m["a"] is not None else 9999) + 1 and m["de"] <= (b if b is not None else 9999) + 1 and (not titre or not m["titre"] or titre == m["titre"]):
                m["de"], m["a"] = min(m["de"], a), None if b is None or m["a"] is None else max(m["a"], b)
                m["titre"] = m["titre"] or titre
                return
        l[x, a, titre] = {"x": x, "titre": titre, "de": a, "a": b, "n": int(n), "g": gouv}

    tous = [(x, o, e, d, f, n) for x, o, d, f, n in lignes("histoire_mandats") for e in postes[o] if e in connus]
    if os.path.exists(f"{MONDE}/histoire_precis.parquet"):
        tous += [(x, o, e, d, f, n) for x, o, e, d, f, n in con.execute(f"select * from '{MONDE}/histoire_precis.parquet' order by all").fetchall() if e in connus]
    for x, o, e, d, f, n in sorted(tous, key=lambda t: (t[3] or "", t[0], t[1], t[2])):
        t = N.get(o)
        if not t or not t[0] or SANS.search(f"{t[0]} {t[1]}"):
            continue
        noter(e, x, (t[0], t[1]), d, f, n, bool(CHEF_GOUV.search(f"{t[0]} {t[1]}")) or genres.get(o) == {"gouvernement"})
    for e, p, x, d, f, n in sorted(lignes("histoire_chefs"), key=lambda t: (t[3] or "", t[2])):
        if e in connus:
            noter(e, x, None, d, f, n, p == "P6")
    par_etat = {}
    for (e, g), l in mandats.items():
        l = sorted(l.values(), key=lambda m: (m["de"], m["a"] or 9999))
        dernier = max(m["de"] for m in l)
        for m in l:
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

    # ---------- Choisir ----------
    naissances = {x["code"]: x for x in csv.DictReader(open(f"{ICI}/donnees/naissance-des-pays.csv", encoding="utf8"))}
    deux = lambda a, b: [a, 0 if a == b else b]
    maj = lambda t: t[:1].upper() + t[1:] if t else ""
    chef = lambda c: [*deux(maj(N[c["x"]][0]), maj(N[c["x"]][1])), *c["titre"], c["de"], c["a"], int(c["x"][1:]), int(c["g"]), c["n"]]
    sortie = {"pays": {}, "etats": {}}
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
        chefs = sorted((c for e, q in iso.items() if q == k for c in par_etat.get(e, [])), key=lambda c: (c["de"], c["a"] or 9999))
        # Un président qui est aussi chef du gouvernement n'est écrit qu'une fois
        chefs = [c for c in chefs if not c["g"] or not any(not d["g"] and d["x"] == c["x"] and d["de"] <= c["de"] and (d["a"] or 9999) >= (c["a"] or 9999) for d in chefs)]
        # Les anciens États dont la capitale est ici : seulement les chefs d'État
        anciens = sorted(({**c, "e": e} for e in par_etat if e not in iso and code(e) == k for c in par_etat[e] if not c["g"]), key=lambda c: (c["de"], c["a"] or 9999))
        sortie["pays"][k] = {"naissance": [int(n["an"]) if n["an"] else None, n["fr"], n["en"]] if n else None,
                             "faits": [[*deux(maj(m["fr"]), maj(m["en"])), m["de"], m["a"], *(m["ici"] or (None, None)), m["df"] or "", m["den"] or "", int(m["x"][1:]), {"regne": 1, "periode": 2}.get(m["g"], 0), m["pr"]] for m in garde],
                             "chefs": [chef(c) for c in chefs], "anciens": [[*chef(c), (sur_carte.get(c["e"]) or [-1])[0]] for c in anciens]}
    # Ceux qui dirigeaient chaque État des cartes. Un régime sans liste à lui (la Troisième République) prend celle du pays où est sa capitale
    for q, ii in sur_carte.items():
        l = [chef(c) for c in par_etat.get(q, []) if not c["g"]]
        for i in ii:
            if l:
                sortie["etats"][i] = {"chefs": l}
            elif code(q):
                sortie["etats"][i] = {"pays": code(q)}
    # L'État dont la capitale est dans un pays est « le sien »
    sortie["maison"] = {i: code(q) for q, ii in sur_carte.items() for i in ii if code(q)}
    json.dump(sortie, open(f"{ICI}/donnees/sortie/histoire.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    S = sortie["pays"]
    nf, nc = [len(S[k]["faits"]) for k in CODES], [len(S[k]["chefs"]) + len(S[k]["anciens"]) for k in CODES]
    print(len(CODES), "pays ; moments :", sum(nf), "médiane", int(np.median(nf)), "moins de 5 :", [k for k, n in zip(CODES, nf) if n < 5])
    if "--dates" in sys.argv:
        print("\n".join(map(str, dits)))
    print("dirigeants :", sum(nc), "médiane", int(np.median(nc)), "aucun :", [k for k, n in zip(CODES, nc) if not n])
    print("États des cartes :", len(E["noms"]), "dont reliés", sum(map(len, sur_carte.values())), "avec leurs chefs", sum("chefs" in v for v in sortie["etats"].values()))


if __name__ == "__main__":
    main()

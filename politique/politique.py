"""Récolte politique : comment on vote, avec qui chaque pays s'entend, qui vote. Trois sujets : textes, onu, sondage."""
import collections, csv, gzip, io, json, os, re, sys, time, urllib.parse, urllib.request, zipfile
S, quoi = sys.argv[1], sys.argv[2]; os.makedirs(S, exist_ok=True); P = json.load(open("politique/pays.json")); UA = {"User-Agent": "AfriqueDepuisToujours/1.0 (https://krislkn.github.io/afrique/; projet personnel)"}
def lire(u, essais=5, entetes={}, data=None):
    for k in range(essais):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, data=data, headers={**UA, **entetes}), timeout=300).read()
        except Exception as e:
            print(u[:150], e, flush=True); time.sleep(8 * (k + 1))
def ranger(nom, x):
    with gzip.open(f"{S}/{nom}.json.gz", "wt", encoding="utf8") as f: json.dump(x, f, ensure_ascii=False, separators=(",", ":"))
def sparql(q):
    b = lire("https://query.wikidata.org/sparql", entetes={"Accept": "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded"}, data=urllib.parse.urlencode({"query": q}).encode()); time.sleep(2)
    return [{k: v["value"].replace("http://www.wikidata.org/entity/", "") for k, v in l.items()} for l in json.loads(b)["results"]["bindings"]] if b else []
def wiki(lg, **k):
    b = lire(f"https://{lg}.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, "redirects": 1, "maxlag": 5, **k})); time.sleep(.4); return json.loads(b) if b else {}
def texte(lg, t):
    p = (wiki(lg, action="query", prop="extracts|revisions", explaintext=1, rvprop="timestamp", titles=t).get("query", {}).get("pages") or [{}])[0]
    return {"t": p.get("title"), "le": p["revisions"][0]["timestamp"][:10] if p.get("revisions") else "", "x": p.get("extract", "")} if p.get("extract") else None
def brut(lg, t):
    return wiki(lg, action="parse", page=t, prop="wikitext").get("parse", {}).get("wikitext", "")
def sections(x):
    m = re.split(r"\n=+ *(.+?) *=+\n", "\n" + x); return [("", m[0])] + list(zip(m[1::2], m[2::2]))
VOTE = re.compile(r"electoral system|mode de scrutin|système électoral|election process|voting system", re.I)
RUPT = re.compile(r"\b(sever|broke|cut|suspend|expel|recall|withdr|restor|resum|re-?establish|clos|sanction|accus|tension|war\b|ally|allies|allied|alliance|defen[cs]e (pact|agreement|treaty)|military (base|cooperation)|recogni[sz]|border (dispute|clos))", re.I)
def textes():
    for c, (nom, (q, fr, en, *_)) in P.items():
        E = sparql(f"""SELECT DISTINCT ?e ?d ?a ?f WHERE {{ ?e wdt:P17 wd:{q}; wdt:P31/wdt:P279* wd:Q40231; wdt:P585 ?d. FILTER(YEAR(?d)>=2014) OPTIONAL{{?x schema:about ?e; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?a}} OPTIONAL{{?y schema:about ?e; schema:isPartOf <https://fr.wikipedia.org/>; schema:name ?f}} }} ORDER BY DESC(?d)"""); R = {"elections": []}; vus = set()
        for e in E:
            if e["e"] in vus or len(R["elections"]) >= 9: continue
            vus.add(e["e"]); y = {"d": e["d"][:10]}
            for lg, k in (("en", "a"), ("fr", "f")):
                if k in e and (x := texte(lg, e[k])): s = sections(x["x"]); y[lg] = {"t": x["t"], "le": x["le"], "intro": s[0][1].strip()[:1500], "vote": "\n".join(b.strip() for a, b in s if VOTE.search(a))[:3500]}
            R["elections"].append(y)
        for cle, titres in {"politique": [f"Politics of {en}", f"Politics of the {en}"], "elections_en": [f"Elections in {en}", f"Elections in the {en}"], "relations": [f"Foreign relations of {en}", f"Foreign relations of the {en}"], "constitution": [f"Constitution of {en}", f"Constitution of the {en}"]}.items():
            for t in titres:
                if x := texte("en", t):
                    R[cle] = x if cle != "relations" else {**x, "x": x["x"][:60000], "brut": [re.sub(r"<ref.*?(/>|</ref>)|\{\{[^{}]*\}\}|\[\[(?:[^|\]]*\|)?|\]\]|'''?|<[^>]+>", " ", l)[:900] for l in brut("en", x["t"]).split("\n") if RUPT.search(l) or re.search(r"\b(1[89]|20)\d\d\b", l)][:600]}; break
        for cle, t in (("politique_fr", f"Politique au {fr}"), ("politique_fr", f"Politique en {fr}"), ("relations_fr", f"Politique étrangère du {fr}"), ("relations_fr", f"Politique étrangère de la {fr}"), ("relations_fr", f"Politique étrangère de l'{fr}")):
            if cle not in R and (x := texte("fr", t)): R[cle] = x
        R["liens"] = sparql(f"""SELECT ?v ?i ?en ?fr ?de ?a WHERE {{ wd:{q} p:P530 ?s. ?s ps:P530 ?v. OPTIONAL{{?v wdt:P297 ?i}} OPTIONAL{{?s pq:P580 ?de}} OPTIONAL{{?s pq:P582 ?a}} ?v rdfs:label ?en, ?fr. FILTER(LANG(?en)="en"&&LANG(?fr)="fr") }}""")
        R["clubs"] = sparql(f"""SELECT ?v ?en ?fr ?de ?a WHERE {{ wd:{q} p:P463 ?s. ?s ps:P463 ?v. OPTIONAL{{?s pq:P580 ?de}} OPTIONAL{{?s pq:P582 ?a}} ?v rdfs:label ?en, ?fr. FILTER(LANG(?en)="en"&&LANG(?fr)="fr") }}""")
        R["etat"] = sparql(f"""SELECT ?p ?v ?en ?fr ?n WHERE {{ VALUES ?p {{wdt:P122 wdt:P194 wdt:P6 wdt:P35 wdt:P1313 wdt:P1906 wdt:P2997 wdt:P3000}} wd:{q} ?p ?v. OPTIONAL{{?v wdt:P1342 ?n}} OPTIONAL{{?v rdfs:label ?en. FILTER(LANG(?en)="en")}} OPTIONAL{{?v rdfs:label ?fr. FILTER(LANG(?fr)="fr")}} }}""")
        ranger(c, R); print(c, len(R["elections"]), sum(bool(y.get("en", {}).get("vote") or y.get("fr", {}).get("vote")) for y in R["elections"]), [k for k in R if isinstance(R[k], dict)], len(R["liens"]), len(R["clubs"]), flush=True)
def onu():
    """Chaque vote à l'Assemblée générale : part des votes identiques, année par année, d'après le fichier officiel de la bibliothèque numérique de l'ONU."""
    import pandas as pd
    for u in ("https://digitallibrary.un.org/record/4060887/files/2025_7_23_ga_voting.csv?ln=en", "https://digitallibrary.un.org/record/4060887/files/2025_7_23_ga_voting.csv"):
        x = lire(u, 2)
        if x and len(x) > 1e7: break
        print(len(x or b""), (x or b"")[:200], flush=True)
    else: sys.exit("pas de fichier")
    d = pd.read_csv(io.BytesIO(x), low_memory=False); print(list(d.columns), len(d), d.head(2).to_dict("records"), flush=True)
    d["an"] = d.date.astype(str).str[:4].astype(int); d["v"] = d.ms_vote.map({"Y": 1, "N": 2, "A": 3}); d = d[d.v.notna()]; W = d.pivot_table(index="undl_id", columns="ms_code", values="v", aggfunc="first"); A = d.groupby("undl_id").an.first().reindex(W.index); R = {}
    for a in W.columns:
        R[a] = {}
        for c in W.columns:
            if a < c:
                k = W[a].notna() & W[c].notna(); m = pd.DataFrame({"an": A[k], "ok": W[a][k] == W[c][k]}).groupby("an").ok.agg(["sum", "count"]); R[a][c] = {int(y): [int(s), int(n)] for y, (s, n) in m.iterrows() if n >= 5}
    ranger("onu", R); print("onu", len(R), int(A.max()), flush=True)
def sondage():
    """Qui vote ? Part de chaque groupe, pondérée, par pays. Les réponses une par une ne sont pas copiées."""
    import pandas as pd, pyreadstat
    U = ["https://www.afrobarometer.org/wp-content/uploads/2026/10/AB_R10.Merge-Dataset_25Feb26.38ctry.release.sav.zip", "https://www.afrobarometer.org/wp-content/uploads/2025/06/R9.Merge_39ctry.20Nov23.final_.release_Updated.4Jun25-3.sav"]
    for n, u in zip(("r10", "r9"), U):
        x = lire(u)
        if not x: continue
        if x[:2] == b"PK": z = zipfile.ZipFile(io.BytesIO(x)); x = z.read(max((y for y in z.infolist() if y.filename.lower().endswith(".sav")), key=lambda y: y.file_size))
        open("/tmp/a.sav", "wb").write(x); d, m = pyreadstat.read_sav("/tmp/a.sav"); ranger(n + "-questions", {k: [v, {str(a): b for a, b in list(m.variable_value_labels.get(k, {}).items())[:45]}] for k, v in zip(m.column_names, m.column_labels)}); print(n, d.shape, flush=True)
        pays = next(k for k in d.columns if k.upper() == "COUNTRY"); poids = next((k for k in ("withinwt", "Withinwt", "WITHINWT", "withinwt_hh", "Combinwt") if k in d.columns), None); d["w"] = d[poids].fillna(1) if poids else 1; lab = lambda k: m.variable_value_labels.get(k, {})
        titre = dict(zip(m.column_names, m.column_labels)); trouver = lambda *e: next((k for k in d.columns if any(re.search(y, str(titre.get(k) or ""), re.I) for y in e)), None)
        ST = {"age": next((k for k in ("Q1", "AGE") if k in d.columns), None), "milieu": trouver(r"urban or rural"), "sexe": trouver(r"respondent.s? gender|gender of respondent"), "etudes": trouver(r"education of respondent|highest level of education"), "manque": trouver(r"lived poverty")}; print(ST, poids, flush=True)
        strates = pd.DataFrame({"tous": "tous"}, index=d.index)
        if ST["age"]: strates["age"] = pd.cut(d[ST["age"]].where(d[ST["age"]].between(18, 110)), [17, 25, 35, 50, 110], labels=["18-25", "26-35", "36-50", "51+"])
        for k in ("milieu", "sexe", "etudes"):
            if ST[k]: strates[k] = d[ST[k]].map(lab(ST[k]))
        NIV = [(r"no formal|informal", "aucune"), (r"post-?secondary|universit|post-?graduate", "superieur"), (r"^(some )?primary", "primaire"), (r"secondary|high school|intermediate", "secondaire")]; niveau = lambda v: next((n2 for e, n2 in NIV if re.search(e, str(v), re.I)), None)
        if ST["etudes"]: strates["etudes"] = strates["etudes"].map(niveau)
        if ST["manque"]: print(lab(ST["manque"]), flush=True); strates["manque"] = d[ST["manque"]].map(lab(ST["manque"]))
        # toutes les questions à étiquettes sur la politique : on garde les parts de chaque réponse
        MOTS = re.compile(r"\bvot|elect|democra|trust|president|parliament|\bmp\b|party|military rule|army rule|one-party|one-man|influence|china|chinese|russia|united states|france|free|protest|demonstrat|attend|contact|closer|women|corrupt|ethnic|national identity|direction", re.I); R = {}
        Q = [k for k in d.columns if titre.get(k) and MOTS.search(titre[k]) and 2 <= len(lab(k)) <= 40 and d[k].notna().sum() > 2000]
        for c, g in d.groupby(d[pays].map(lab(pays))):
            R[c] = {}
            for k in Q:
                R[c][k] = {}
                for st in strates.columns:
                    for v, h in g.groupby(strates.loc[g.index, st].astype(object)):
                        if len(h) < 60: continue
                        t = h[h[k].notna() & (h[k] != -1)]; s = t.groupby(k).w.sum()
                        if s.sum(): R[c][k][f"{st}:{v}" if st != "tous" else "tous"] = [len(t), {str(int(a) if float(a).is_integer() else a): round(100 * b / s.sum(), 1) for a, b in s.items()}]
        ranger(n, R); print(n, len(R), len(Q), flush=True); ranger(n + "-dates", {c: [str(y) for y in g[next(k for k in d.columns if k.upper() == "DATEINTR")].agg(["min", "max"])] for c, g in d.groupby(d[pays].map(lab(pays))) if any(k.upper() == "DATEINTR" for k in d.columns)})
def verifier():
    """Chaque événement écrit à la main : la phrase de la page source qui le dit."""
    R, vu = {}, {}
    for c, l in json.load(open("politique/averifier.json")).items():
        R[c] = []
        for an, pages, mot in l:
            x = None
            for t in pages.split("|"):
                if t not in vu: vu[t] = texte("en", t)
                if vu[t]: x = vu[t]; break
            if not x:
                h = wiki("en", action="query", list="search", srsearch=pages.split("|")[0], srlimit=1).get("query", {}).get("search") or []
                if h: x = texte("en", h[0]["title"])
            if not x: R[c].append(None); continue
            P = [q.strip() for q in re.split(r"(?<=[.;])\s+|\n", x["x"]) if 30 < len(q) < 700]; N = [q for q in P if re.search(mot, q, re.I)]; B = [q for q in N if str(an) in q] or [q for q in P if str(an) in q]; R[c].append([x["t"], x["le"], B[:2], N[:2]])
        print(c, [bool(y and y[2] and y[3]) for y in R[c]], flush=True)
    ranger("phrases", R)
globals()[quoi]()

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
    """Chaque vote à l'Assemblée générale de l'ONU : part des votes identiques, année par année."""
    import pandas as pd
    b = json.loads(lire("https://dataverse.harvard.edu/api/datasets/:persistentId/?persistentId=doi:10.7910/DVN/LEJUQZ"))["data"]["latestVersion"]; L = [(f["dataFile"]["id"], f["dataFile"]["filename"], f["dataFile"]["filesize"], f.get("description", "")) for f in b["files"]]; infos = {"licence": b.get("license"), "conditions": b.get("termsOfUse"), "version": [b.get("versionNumber"), b.get("releaseTime")], "fichiers": L}; ranger("infos", infos); print(json.dumps(infos)[:3000], flush=True)
    G = [x for x in L if re.search(r"\.(csv|tab|zip)$", x[1], re.I)]
    for i, n, t, _ in sorted(G, key=lambda x: -x[2]):
        if re.search(r"ideal|agree|issue|descr|code", n, re.I) and not re.search(r"vote", n, re.I): continue
        x = lire(f"https://dataverse.harvard.edu/api/access/datafile/{i}?format=original")
        if x[:2] == b"PK": z = zipfile.ZipFile(io.BytesIO(x)); m = max(z.infolist(), key=lambda y: y.file_size); x = z.read(m); n = m.filename
        print(n, len(x), x[:400], flush=True)
        try: d = pd.read_csv(io.BytesIO(x), sep="\t" if x[:400].count(b"\t") > 5 else ",", low_memory=False, encoding="latin-1")
        except Exception as e: print(e); continue
        d.columns = [str(y).lower() for y in d.columns]; print(list(d.columns), len(d), flush=True)
        col = lambda *k: next((y for y in k if y in d.columns), None); cc, v, r, an = col("ccode"), col("vote", "ms_vote"), col("rcid", "undl_id", "resid"), col("year", "session")
        if not (cc and v and r): continue
        if not an: continue
        if an == "session": d["an"] = pd.to_numeric(d.session, errors="coerce") + 1945
        else: d["an"] = pd.to_numeric(d.year, errors="coerce")
        COW = dict(DZ=615,AO=540,BJ=434,BW=571,BF=439,BI=516,CM=471,CV=402,CF=482,TD=483,KM=581,CG=484,CD=490,CI=437,DJ=522,EG=651,GQ=411,ER=531,SZ=572,ET=530,GA=481,GM=420,GH=452,GN=438,GW=404,KE=501,LS=570,LR=450,LY=620,MG=580,MW=553,ML=432,MR=435,MU=590,MA=600,MZ=541,NA=565,NE=436,NG=475,RW=517,ST=403,SN=433,SC=591,SL=451,SO=520,ZA=560,SS=626,SD=625,TZ=510,TG=461,TN=616,UG=500,ZM=551,ZW=552,US=2,RU=365,CN=710,FR=220,GB=200,IN=750,TR=640,SA=670,AE=696,BR=140,IR=630,IL=666,PT=235,DE=255,JP=740,CU=40)
        d["v"] = pd.to_numeric(d[v], errors="coerce"); d = d[d.v.isin([1, 2, 3])]; d = d[pd.to_numeric(d[cc], errors="coerce").isin(COW.values())]; W = d.pivot_table(index=[r], columns=cc, values="v", aggfunc="first"); W.columns = [int(float(y)) for y in W.columns]; A = d.groupby(r).an.first().reindex(W.index); inv = {b: a for a, b in COW.items()}; W.columns = [inv[y] for y in W.columns]; R = {}
        for a in [y for y in COW if y in P and y in W]:
            R[a] = {}
            for b2 in [y for y in COW if y != a and y in W]:
                k = W[a].notna() & W[b2].notna(); m = pd.DataFrame({"an": A[k], "ok": W[a][k] == W[b2][k]}).groupby("an").ok.agg(["sum", "count"]); R[a][b2] = {int(y): [int(s), int(t2)] for y, (s, t2) in m.iterrows() if t2 >= 5}
        ranger("onu", R); print("onu", len(R), max(int(y) for y in A.dropna()), flush=True); return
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
        ranger(n, R); print(n, len(R), len(Q), flush=True)
globals()[quoi]()

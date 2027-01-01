"""Fabrique les données du guide : gens, partis, votes, sujets, affaires. python batir.py"""
import collections,json,re,shutil,sys
from commun import *
import votes as V
import propre
S=SITE/"donnees"; shutil.rmtree(S,ignore_errors=True); [(S/d).mkdir(parents=True) for d in ("gens","partis","sujets","noms")]
ecrire=lambda f,x:json.dump(x,open(S/f,"w",encoding="utf8"),ensure_ascii=False,separators=(",",":")); soucis=[]
def blocs(f):
    R=[]
    for l in open(T/f,encoding="utf8"):
        l=l.rstrip("\n")
        if l.startswith("## "): R.append([l[3:],[]])
        elif l.strip() and R and l[0]!="#": R[-1][1].append(l)
    return R
# ---------- les gens choisis
GE=[dict(nom=a,p=b,ph=c) for a,b,c in table("gens.txt")]; vus=set(); GE=[g for g in GE if not(g["nom"] in vus or vus.add(g["nom"]))]
for g in GE: g["s"]=slug(re.sub(r"\(.*?\)","",g["nom"]))
PAR={g["nom"]:g for g in GE}; PN={nu(g["nom"]):g for g in GE}
# ---------- les partis
CL="id nom sigle de a c place vient wiki compte ph".split(); PA={}
for x in table("partis.txt"):
    p=dict(zip(CL,x)); p["de"]=int(p["de"]); p["a"]=int(p["a"]) if p["a"] else 0; p["place"]=float(p["place"]); p["vient"]=[v for v in p["vient"].split(",") if v]; PA[p["id"]]=p
for p in PA.values():
    for v in p["vient"]: assert v in PA,v
for g in GE: assert g["p"] in PA or g["p"] in("-","argent","dvd"),g
AUTRES={"ni":["Sans groupe","#8793a5",5],"liot":["LIOT (divers)","#8a7a3c",5.3],"eds":["EDS (divers gauche)","#5b9a6a",4.4],"rdse":["RDSE (radicaux du Sénat)","#c98a12",4.7],"lirt":["Les Indépendants du Sénat","#4fa3d8",6.5]}
# ---------- Wikipédia et Wikidata
pages=js("pages/pages.json.gz") if (R/"pages/pages.json.gz").exists() else {}; WD=js("pages/wikidata.json.gz") if (R/"pages/wikidata.json.gz").exists() else {"f":{},"n":{}}; N=WD["n"]; DEM={}
for t,x in pages.items(): DEM.setdefault(x["dem"],t); DEM.setdefault(t,t)
WF={x["t"]:x for x in WD["f"].values()}
F=lambda g:(WF.get(DEM.get(g["nom"],""),{}) or {}).get("f",{})
an=lambda t:int(re.match(r"[+-]?(\d+)",t)[1]) if isinstance(t,str) and re.match(r"[+-]?\d+",t) else None
def phrases(x,n=3,cap=560):
    x=re.sub(r"\s*\((?:[^()]|\([^()]*\))*\)","",x.split("\n==")[0]); x=re.sub(r"\[\d+\]","",x).replace("\u200b",""); l=[p for p in re.split(r"(?<=[a-zà-ÿ0-9»\)][.!?])\s+(?=[A-ZÀ-Ý«])",re.sub(r"\s+"," ",x).strip()) if len(p)>25]; r=""
    for p in l[:n]:
        if len(r)+len(p)>cap and r: break
        r+=(" " if r else "")+p
    return re.sub(r"\s+([,.])",r"\1",r)
GOUV=collections.defaultdict(list)
for x in rd("progs/gouv-fonctions.csv.gz"):
    if nu(x["nom"]) in PN: GOUV[nu(x["nom"])].append([x["debut"][:10],x["fin"][:10],x["intitule"] or x["type"],x["gouvernement"]])
JETER=re.compile(r"^(membre d(e l|u)|personnalité|candidat|électeur|docteur|chevalier|citoyen|grand-|coprince|chanoine|proviseur|conseiller (municipal|communautaire|d'arrond)|juge de|president of the european council|président du conseil européen|secrétaire de l|ministre d'état$|parlementaire$|membre$)",re.I)
ENCOURS={"Emmanuel Macron":"Président de la République","Gérard Larcher":"Président du Sénat","Yaël Braun-Pivet":"Présidente de l'Assemblée","Richard Ferrand":"Président du Conseil const","Emmanuel Grégoire":"Maire","Éric Ciotti":"Maire","Xavier Bertrand":"Président du conseil rég","Hervé Morin":"Président de la région","Valérie Pécresse":"Présidente du conseil rég","Jordan Bardella":"Chef de parti","Olivier Faure":"Premier secrétaire","Fabien Roussel":"Maire","Jean Castex":"Président de la SNCF"}
def femme(g):
    d=(WF.get(DEM.get(g["nom"],""),{}) or {}).get("d","") or ""; x=pages.get(DEM.get(g["nom"]),{}).get("x","")[:900]
    return bool(re.search(r"\b(femme|politicienne|avocate|militante|présidente)\b",d,re.I) or re.search(r"\bnée\b",x) and not re.search(r"\bné\b",x))
def parcours(g):
    f=F(g); L=[]; minis=GOUV.get(nu(g["nom"]),[])
    for d,a,t,gv in minis: L.append([d,a or "9999",re.sub(r"\s+"," ",t)])
    for q,qs in f.get("P39",[]):
        t=N.get(q,""); d=(qs.get("P580") or [None])[0]; a=(qs.get("P582") or [None])[0]
        if not t or not d or JETER.match(t): continue
        if minis and re.search(r"^ministre|secrétaire d.état|premier ministre|garde des sceaux",t,re.I) and an(d)>=1958: continue
        lieu=N.get((qs.get("P768") or qs.get("P642") or [""])[0] or "","")
        L.append([d.lstrip("+")[:10],(a or "").lstrip("+")[:10],t[:1].upper()+t[1:]+(f", {lieu}" if lieu and len(lieu)<50 and not re.search("législature",lieu) else "")])
    R=propre.periodes([x for x in L if x[0]],femme(g)); ec=ENCOURS.get(g["nom"]); siege={e[2]:1 for e in EL if nu(e[1])==nu(g["nom"]) and e[9]}
    for x in R:
        if x[1]=="" and not g.get("mo") and (ec and x[2].startswith(ec) or siege and re.match("Député(e)? |Député(e)?$",x[2]) and "A" in str(siege) or siege and x[2].startswith(("Sénateur","Sénatrice"))): x[1]="9999"
        if x[3] and x[1]=="9999": x[3][-1][1]=9999
    return R
OTE={(nu(a),nu(b)) for a,b in table("corrige-partis.txt")}
NOMS={"rassemblement national":"Front national, devenu Rassemblement national","front national":"Front national, devenu Rassemblement national","renaissance":"En marche, devenu Renaissance","les ecologistes europe ecologie les verts":"Europe Écologie Les Verts, devenu Les Écologistes","parti republicain radical et radical socialiste":"Parti radical","debout la france":"Debout la France"}
DP=table("dates-partis.txt")
def sespartis(g):
    R={}
    for q,qs in F(g).get("P102",[]):
        t=re.sub(r"[\u200e\u200f]","",N.get(q,"")); d=(qs.get("P580") or [None])[0]; a=(qs.get("P582") or [None])[0]
        if not t or t=="sans étiquette" or (nu(g["nom"]),nu(t)) in OTE: continue
        d,a=an(d) or 0,an(a) or 0; t=NOMS.get(nu(t),t) if not(nu(t)=="rassemblement national" and d>=2018) else t; t=t[:1].upper()+t[1:]; k=R.setdefault(nu(t),[d,a,t,d,a])
        if k[3]!=d or k[4]!=a:
            if d and (not k[0] or d<k[0]): k[0]=d
            k[1]=0 if (d and not a) or (k[3] and not k[4]) else max(a,k[1])
    for n,t,d,f in DP:
        if nu(n)==nu(g["nom"]): R[nu(t)]=[int(d),int(f),t,0,0]
    return sorted([k[:3] for k in R.values()],key=lambda k:(k[0] or (k[1]-.5 if k[1] else 9999),k[2]))
# ---------- les votes
GV={}
for x in table("grands.txt"): GV[x[0]]=x[1:]
for x in table("grands-senat.txt"): GV[f"S{x[0]}-{x[1]}"]=x[2:]
Li=sorted(V.L,key=lambda x:x[1],reverse=True); IDS={x[0]:k for k,x in enumerate(Li)}
for k in GV:
    if k not in IDS: soucis.append(f"grand vote introuvable : {k}")
CODE={"for":"p","against":"c","abstention":"a"}
def positions(x):
    R={}
    for p,v in x[11].items():
        if sum(v[:3]): R[p]=("p" if v[0]>=max(v[1],v[2]) else "c" if v[1]>=v[2] else "a")+f"{v[0]}.{v[1]}.{v[2]}"
        elif x[12]=="censure": R[p]="x0.0.0"
    return R
def chambre(x): return {"Assemblée":"A","Sénat":"S","Congrès":"C"}[x[2]]
EVO=[]  # les votes européens choisis
for k,(th,t,ex) in V.GE.items():
    e=V.EV[k]; P=collections.defaultdict(lambda:[0,0,0])
    for m,(c,pt) in V.ENOM[k].items():
        if c in "pca": P[V.EP.get(pt,"ni")]["pca".index(c)]+=1
    EVO.append([f"E{k}",e["timestamp"][:10],"E",t,"","",th,1 if int(e["count_for"])>int(e["count_against"]) else 0,int(e["count_for"]),int(e["count_against"]),int(e["count_abstention"]),{p:("p" if v[0]>=max(v[1:]) else "c" if v[1]>=v[2] else "a")+".".join(map(str,v)) for p,v in P.items()},"",t,ex,0])
VX=[[x[0],x[1],chambre(x),x[3],x[4],x[5],GV[x[0]][0] if x[0] in GV else x[6],x[7],x[8],x[9],x[10],positions(x),x[12],*(GV[x[0]][1:3] if x[0] in GV else ["",""]),x[13]] for x in Li]
ecrire("votes.json",sorted(VX+EVO,key=lambda x:x[1],reverse=True))
# nominatif : une ligne par personne, une lettre par vote, chambre par chambre et législature par législature
LOTS=collections.defaultdict(list)
for x in Li: LOTS["S" if x[0][0]=="S" else "C" if x[0]=="CONGRES" else x[0][:3]].append(x[0])
ELUS={}; NV={}
for k,ids in LOTS.items():
    U=sorted({u for i in ids for u in V.NOM[i]}); M={u:"".join(V.NOM[i].get(u,"-") for i in ids) for u in U}; ecrire(f"noms/{k}.json",{"ids":ids,"v":M})
    for u in U: NV.setdefault(u,{})[k]=M[u]
ENV=collections.defaultdict(dict)
for k in V.ENOM:
    for m,(c,pt) in V.ENOM[k].items(): ENV[nu(V.EM.get(m,""))][f"E{k}"]=c
# ---------- les élus
D0={x["auid"]:x for x in rd("an/deputes.csv.gz")}; MD=collections.defaultdict(list)
for x in rd("an/mandats.csv.gz"): MD[x["deputy_auid"]].append(x)
GN={x["auid"]:x["name"] for x in rd("an/groupes.csv.gz")}
import csv as _c,gzip as _g,io as _i
SE={}
b=_g.open(R/"senat/ODSEN_GENERAL.csv.gz").read().decode("latin-1").split("\n"); b=[l for l in b if l.strip() and not l.startswith("%")]
for x in _c.DictReader(_i.StringIO("\n".join(b))): SE[x["Matricule"].strip()]=x
EL=[]; AUID={}
for u in NV:
    if u in D0:
        x=D0[u]; nom=f"{x['firstname']} {x['lastname']}"; m=sorted(MD[u],key=lambda m:m["start_date"]); z=m[-1] if m else {}; gr=[]
        for a in sorted(V.AGU.get(u,[]),key=lambda a:a[2]):
            if a[1]=="ni" and a[3]!="9999": continue
            if gr and gr[-1][0]==a[1]: gr[-1][2]=max(gr[-1][2],a[3])
            elif a[2]>="2012": gr.append([a[1],a[2][:4],a[3]])
        gr=[[p,d,"" if f=="9999" else f[:4]] for p,d,f in gr]; actif=any(y["active"]=="true" for y in m); EL.append([u,nom,"A",z.get("department",""),z.get("department_number",""),z.get("district_number",""),gr,x["birth"][:4],x["profession"],1 if actif else 0,[[y["start_date"][:4],y["end_date"][:4]] for y in m],1 if x["civility"].startswith("Mme") else 0])
    elif u in SE:
        x=SE[u]; k=lambda *c:next((x[i].strip() for i in x for q in c if nu(i)==nu(q) and x[i]),""); nom=f"{k('Prénom usuel','Prenom usuel')} {k('Nom usuel').title()}"; h=sorted([y for y in V.H.get(u,[]) if y[5] not in("NI","AUCUN")],key=lambda y:y[7]); gr=[]
        for y in h:
            p=V.SEN.get(y[5],"ni")
            if gr and gr[-1][0]==p: gr[-1][2]=y[8][:4]
            else: gr.append([p,y[7][:4],y[8][:4]])
        EL.append([u,nom,"S",k("Circonscription"),"","",gr,k("Date naissance")[:4],k("PCS INSEE","Description de la profession"),1 if k("État","Etat").upper()=="ACTIF" else 0,[],1 if k("Qualité","Qualite").startswith("Mme") else 0])
    else: soucis.append("élu inconnu "+u); continue
    g=PN.get(nu(nom))
    if g: AUID.setdefault(g["nom"],[]).append(u)
ecrire("elus.json",sorted(EL,key=lambda x:nu(x[1].split(" ",1)[-1])))
# ---------- sujets, mots, leçons
DEB={x[0]:x[1:] for x in table("debats.txt")}; AV=[dict(zip("nom th a1 t1 a2 t2 src".split(),x)) for x in table("avis.txt")]
lien=lambda s:"https://fr.wikipedia.org/wiki/"+DEM.get(s[2:],s[2:]).replace(" ","_") if s.startswith("w:") else s
for a in AV: assert a["nom"] in PAR,a; a["src"]=lien(a["src"]); a["s"]=PAR[a["nom"]]["s"]
CT={"retraites":"retraites","fiscalite":"argent","immigration":"immigration","sante":"sante","securite":"securite","ecologie":"climat","europe":"europe","ecole":"ecole"}; POS=collections.defaultdict(list); POSG=collections.defaultdict(list)
for x in rd("progs/repere-positions.csv.gz",";"):
    th=next((v for k,v in CT.items() if x["theme_id"].startswith(k)),None) or next(v for k,v in (("fisc","argent"),("educ","ecole")) if x["theme_id"].startswith(k)); g=PN.get(nu(x["candidat"]))
    y=[x["candidat"],g["s"] if g else "",x["parti"],x["resume"],x["detail"],x["date_position"],[u.strip() for u in x["sources"].split("|") if u.strip()][:3],x["position_etablie"]]; POS[th].append(y)
    if g: POSG[g["nom"]].append([th,*y[3:]])
# ---------- les affaires
AF=[]; AFG=collections.defaultdict(list); AFP=collections.defaultdict(list)
for tete,l in blocs("affaires.txt"):
    i,a,t=[y.strip() for y in tete.split("|")]; f=dict(id=i,an=a,t=t,x="",qui=[],src="")
    for y in l:
        if y.startswith("> "):
            n,c,d=[z.strip() for z in y[2:].split("|")]; assert n in PAR,n; f["qui"].append([n,PAR[n]["s"],c,d])
        elif y.startswith("parti:"): n,c,d=[z.strip() for z in y[6:].split("|")]; assert n in PA; f["qui"].append([PA[n]["nom"],"@"+n,c,d])
        elif y.startswith("source:"): f["src"]=lien(y[7:].strip())
        else: f["x"]+=(" " if f["x"] else "")+y
    AF.append(f)
    for n,s,c,d in f["qui"]: (AFP[s[1:]] if s[0]=="@" else AFG[s]).append([i,c])
# ---------- les liens
LN=collections.defaultdict(list)
for a,b,k,t in table("liens.txt"):
    for z in (a,b): assert z in PAR,z
    assert k in("famille","equipe","allie","rival","maitre","argent"),k; LN[a].append([PAR[b]["s"],k,t]); LN[b].append([PAR[a]["s"],k,t])
GM=collections.defaultdict(set)
for n,l in GOUV.items():
    for d,a,t,gv in l: GM[gv].add((PN[n]["nom"],d,a,t))
# liens tirés des données : ministres et Premiers ministres, présidents et Premiers ministres, chefs de parti qui se suivent
DEJA={frozenset((a,b)) for a,b,_,_ in table("liens.txt")}; AUTO=collections.defaultdict(list)
def lier(a,b,k,t):
    if a==b or frozenset((a,b)) in DEJA: return
    DEJA.add(frozenset((a,b))); AUTO[a].append([PAR[b]["s"],k,t]); AUTO[b].append([PAR[a]["s"],k,t])
CHEFGOUV={}
for gv,l in GM.items():
    for n,d,a,t in l:
        if t.startswith(("Premier ministre","Première ministre")): CHEFGOUV[gv]=n
PREG=[("Charles de Gaulle","1959-01","1969-05"),("Georges Pompidou","1969-06","1974-04"),("Valéry Giscard d'Estaing","1974-05","1981-05"),("François Mitterrand","1981-05-21","1995-05-16"),("Jacques Chirac","1995-05-17","2007-05-15"),("Nicolas Sarkozy","2007-05-16","2012-05-14"),("François Hollande","2012-05-15","2017-05-13"),("Emmanuel Macron","2017-05-14","9")]
PMD=collections.defaultdict(list); MI=collections.defaultdict(list)
for gv,l in GM.items():
    c=CHEFGOUV.get(gv)
    for n,d,a,t in l:
        if n==c: PMD[n].append((d,a))
        elif c: MI[(n,c)].append((d[:4],(a or "9999")[:4]))
for n,l in sorted(PMD.items()):
    for p,x,y in PREG:
        m=[(d,a) for d,a in l if x<=d<=y]
        if m:
            e=max(a or "9999" for _,a in m)[:4]; d=min(d for d,_ in m)[:4]; lier(n,p,"equipe",f"{n} est {'Première ministre' if femme(PAR[n]) else 'Premier ministre'} du président {p}, "+(f"depuis {d}." if e=="9999" else f"en {d}." if d==e else f"de {d} à {e}."))
for (n,c),l in sorted(MI.items(),key=lambda x:(min(x[1]),x[0])):
    d,e=min(x[0] for x in l),max(x[1] for x in l); lier(n,c,"equipe",f"{n} fait partie du gouvernement {'d’' if nu(c)[0] in 'aeiouy' else 'de '}{c}, "+(f"depuis {d}." if e=="9999" else f"en {d}." if d==e else f"de {d} à {e}."))
CF=collections.defaultdict(list)
for p,a,b,n,t in table("chefs.txt"):
    if not t or t=="porte-parole": CF[p].append((int(a),int(b) if b else 9999,n))
for p,l in CF.items():
    l.sort()
    for x,y in zip(l,l[1:]):
        if x[2] in PAR and y[2] in PAR and abs(y[0]-x[1])<=1: lier(y[2],x[2],"maitre",f"En {y[0]}, {y[2]} prend la suite de {x[2]} à la tête {'de La France insoumise' if p=='lfi' else 'du parti'} ({PA[p]['nom'].split(',')[0]}).")
for n,l in AUTO.items(): LN[n]+=l
# ---------- l'argent des partis
ARG=json.load(open(B/"argent.json")); CLE="produits charges aide adherents elus dons banque personnes salaires com campagnes".split()
# ---------- les discours
DI=js("discours/discours.json.gz"); MT={k:r for k,_,_,r in THEMES}
def paroles(g):
    L=collections.defaultdict(list); tous=collections.Counter()
    for d,t,u,q,th,de,ty,ci in DI.get(g["nom"],[]):
        s=" ".join([*(x if isinstance(x,str) else "" for x in (th or [])),*(de or [])]); k=theme(s+" "+(t or "")) if s else theme(t or "")
        if k!="autres" and d: L[k].append([d,t,u.split("?")[0],q or ""]); tous[k]+=1
    R=[]
    for k,n in tous.most_common():
        l=sorted(L[k]); R.append([k,n,l[0][0][:4],l[-1][0][:4],[[x[0],x[1][:230],x[2]] for x in (l if len(l)<=14 else l[:4]+l[-10:])]])
    return R
CAT=lambda g:None
PRES="Napoléon III|Adolphe Thiers|Patrice de Mac Mahon|Raymond Poincaré|Charles de Gaulle|Georges Pompidou|Valéry Giscard d'Estaing|François Mitterrand|Jacques Chirac|Nicolas Sarkozy|François Hollande|Emmanuel Macron".split("|")
CAND="Nathalie Arthaud|Jean-Luc Mélenchon|Fabien Roussel|Raphaël Glucksmann|Delphine Batho|Gabriel Attal|Édouard Philippe|Dominique de Villepin|Bruno Retailleau|David Lisnard|Nicolas Dupont-Aignan|François Asselineau|Florian Philippot|Marine Le Pen|Éric Zemmour".split("|")
PM="Michel Debré|Georges Pompidou|Jacques Chaban-Delmas|Pierre Messmer|Jacques Chirac|Raymond Barre|Pierre Mauroy|Laurent Fabius|Michel Rocard|Édith Cresson|Pierre Bérégovoy|Édouard Balladur|Alain Juppé|Lionel Jospin|Jean-Pierre Raffarin|Dominique de Villepin|François Fillon|Jean-Marc Ayrault|Manuel Valls|Bernard Cazeneuve|Édouard Philippe|Jean Castex|Élisabeth Borne|Gabriel Attal|Michel Barnier|François Bayrou|Sébastien Lecornu".split("|")
for l in (PRES,CAND,PM):
    for n in l: assert n in PAR,n
IDX=[]
for g in GE:
    f=F(g); ne=an((f.get("P569") or [[None]])[0][0]); mo=an((f.get("P570") or [[None]])[0][0]); g["ne"],g["mo"]=ne or 0,mo or 0; c=[]
    if g["nom"] in CAND: c.append("candidat")
    if g["nom"] in PRES: c.append("president")
    if g["nom"] in PM: c.append("pm")
    if g["p"]=="argent": c.append("argent")
    if ne and ne<1895: c.append("ancien")
    g["cat"]=c
    nv=[[u,{k:v for k,v in NV[u].items()}] for u in AUID.get(g["nom"],[])]; eu={k:c for k,c in ENV.get(nu(g["nom"]),{}).items()}; t=DEM.get(g["nom"]); txt=pages.get(t,{}).get("x","")
    av=[a for a in AV if a["nom"]==g["nom"]]; par=parcours(g); pa=sespartis(g); pr=paroles(g); lns=LN[g["nom"]]
    o=dict(s=g["s"],nom=g["nom"],p=g["p"],ph=g["ph"],ne=g["ne"],mo=g["mo"],lieu=N.get((f.get("P19") or [[""]])[0][0] or "",""),f=1 if femme(g) else 0,metier=propre.metiers([N.get(x[0],"") for x in f.get("P106",[])],femme(g),txt),intro=phrases(txt),parcours=par,partis=pa,avis=av,prog=POSG.get(g["nom"],[]),paroles=pr,votes=nv,eu=eu,liens=lns,affaires=AFG.get(g["s"],[]),wiki="https://fr.wikipedia.org/wiki/"+(t or g["nom"]).replace(" ","_"))
    ecrire(f"gens/{g['s']}.json",o); IDX.append([g["s"],g["nom"],g["p"],g["ph"],g["ne"],g["mo"],c,[len(av)+len(POSG.get(g["nom"],[])),1 if nv or eu else 0,len(lns),len(AFG.get(g["s"],[]))]])
H=collections.defaultdict(list)
for p,a,t in table("histoires.txt"): assert p in PA,p; H[p].append([int(a),t])
AL=collections.defaultdict(list)
for p,a,q,c,t,s in table("argent-liens.txt"): AL[p].append([a,q,c,t,lien(s)])
CH=collections.defaultdict(list)
for p,a,b,n,t in table("chefs.txt"): assert p in PA,p; CH[p].append([int(a),int(b) if b else 0,n,t])
for l in CH.values(): l.sort(key=lambda x:(x[0],x[1] or 9999))
for p in PA.values():
    f=(WF.get(DEM.get(p["wiki"],""),{}) or {}).get("f",{}); ch=CH[p["id"]]; c=ARG.get(p["compte"],{}) if p["compte"] else {}
    fam={p["id"]}; dedans=[g for g in GE if g["p"] in fam or any(nu(x[2])==nu(p["nom"]) or p["wiki"] and nu(x[2])==nu(re.sub(r"\(.*?\)","",p["wiki"])) for x in sespartis(g))]
    arg=[[int(a),*[c[a][k] for k in CLE]] for a in sorted(c) if (not p["a"] or int(a)<=p["a"]) and int(a)>=p["de"]]
    p["membres"]=[g["s"] for g in dedans]; p["n"]=len(dedans)
    ecrire(f"partis/{p['id']}.json",{**p,"histoire":sorted(H[p["id"]]),"devient":[q["id"] for q in PA.values() if p["id"] in q["vient"]],"chefs":[[a,b,n,PN[nu(n)]["s"] if nu(n) in PN else "",t] for a,b,n,t in ch],"argent":arg if len(arg)>1 else [],"argentliens":AL[p["id"]],"affaires":AFP[p["id"]],"intro":phrases(pages.get(DEM.get(p["wiki"],""),{}).get("x","")),"lien":"https://fr.wikipedia.org/wiki/"+p["wiki"].replace(" ","_") if p["wiki"] else ""})
ANC=[dict(zip("d th t k r p c src".split(),[*x[:7],lien(x[7])])) for x in table("anciens.txt")]
for k,n,d,_ in THEMES: ecrire(f"sujets/{k}.json",{"id":k,"nom":n,"dit":d,"debat":DEB.get(k),"avis":[a for a in AV if a["th"]==k],"pos":POS.get(k,[]),"anciens":[a for a in ANC if a["th"]==k]})
tail={}
for x in Li:
    if x[2]=="Assemblée": pass
TJ=sorted({x[1] for x in Li if x[2]=="Assemblée"}); tt={d:V.tailles(d) for d in TJ if True}; ecrire("tailles.json",tt); auj=V.tailles("2026-12-18")
ecrire("base.json",{"gens":IDX,"partis":[{k:p[k] for k in("id","nom","sigle","de","a","c","place","vient","ph","n","membres")}|{"gares":sorted({a for a,_ in H[p["id"]]})} for p in PA.values()],"autres":AUTRES,"themes":[[k,n,d] for k,n,d,_ in THEMES]+[["autres","Autres sujets","Ce que notre règle de mots n'a pas classé"]],"mots":sorted(table("mots.txt"),key=lambda x:nu(x[0])),"lecons":table("lecons.txt"),"affaires":AF,"avis":AV,"hemi":auj,"anciens":ANC,"grands":len(GV)+len(V.GE),"lots":{k:len(v) for k,v in LOTS.items()}})
po=sum(f.stat().st_size for f in S.rglob("*") if f.is_file()); print(len(GE),"gens",len(PA),"partis",len(VX),"votes",len(EL),"élus",len(AF),"affaires",round(po/1e6,1),"Mo"); print("à voir :",soucis[:20]); print("sans carrière:",[g["nom"] for g in GE if not parcours(g)][:60]); print("sans page:",[g["nom"] for g in GE if g["nom"] not in DEM][:40]); print(auj)

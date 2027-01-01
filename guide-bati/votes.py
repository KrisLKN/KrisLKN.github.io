"""Les votes : Assemblée depuis 2012, Sénat depuis 2006, Parlement européen depuis 2019."""
import collections,gzip,csv,json,re
from commun import *
GR={a:b for a,b in table("groupes.txt")}
def titre(t):
    t=t.replace('\x92',"'").replace('\x9c','œ'); t=re.sub(r'\bl(article|ensemble|Assemblée)\b',r"l'\1",t)
    t=re.sub(r"^sur l'article \w+ constituant l'ensemble (du|de la) ",'',t,flags=re.I)
    t=re.sub(r"^(sur )?(l.)?ensemble (de la première partie )?(du |de la |de l.|des |d.un |le |la )?","",t.strip(),flags=re.I); t=re.sub(r"^l.article unique (constituant l.ensemble )?(du |de la )","",t,flags=re.I); genre=""
    m=re.match(r"(projet|proposition) de (loi|résolution)( constitutionnelle| organique| européenne)?,?\s*",t,re.I)
    if m: genre=m[1].lower()+" de "+m[2].lower()+(m[3] or "").lower(); t=t[m.end():]
    lec=(re.search(r"\((première lecture|nouvelle lecture|lecture définitive|texte de la commission mixte paritaire|deuxième lecture|1ère lecture|2e lecture|1re lecture)[^)]*\)",t,re.I) or ["",""])[1].lower().replace("1ère","première").replace("1re","première").replace("2e","deuxième")
    t=re.sub(r"\s*\((première|nouvelle|lecture|texte de|deuxième|1|2e|procédure|urgence|article 34)[^)]*\)","",t,flags=re.I); t=re.sub(r",? ?(adoptée?|modifiée?|présentée?)( avec modifications?)? (par|en application)[^,]*,( après (engagement de la procédure accélérée|déclaration d.urgence),)?","",t); t=re.sub(r",? (dans la rédaction|modifié par les amendements).*$","",t)
    t=re.sub(r"^(relati(f|ve)s? (à la |à l'|aux? |à )|portant |visant à |tendant à |pour |autorisant )",lambda m:m[0],t.strip(" ,.;")); return genre,lec,t[:1].upper()+t[1:]
L=[]  # [id, date, chambre, titre, genre, lecture, thème, sort, pour, contre, abst, {parti:[p,c,a]}, type]
NOM={}
plus=dict()
for l in (14,15,16,17):
    n=js(f"an/nominatif-{l}.json.gz"); G=collections.defaultdict(dict)
    for g in rd(f"an/votes_groupes_L{l}.csv.gz"):
        if g["vote_auid"] in n or g["vote_auid"][:2]=="VT" and "R5" not in g["vote_auid"] or g["vote_auid"].startswith("VTC"):
            p=GR.get(g["organ_auid"],"ni"); v=[int(g["votes_for"]),int(g["against"]),int(g["abstained"]),g["majority_position"]]; o=G[g["vote_auid"]].get(p); G[g["vote_auid"]][p]=[o[0]+v[0],o[1]+v[1],o[2]+v[2],o[3]] if o else v
    for x in rd(f"an/scrutins_L{l}.csv.gz"):
        if x["auid"] not in n and x["vote_type"]!="solemn_congress_vote": continue
        m=re.search(r"([A-Z]+)R?5?L(\d+)V(\d+)",x["auid"]); i="CONGRES" if x["vote_type"]=="solemn_congress_vote" else f"L{m[2]}V{m[3]}"
        g,lec,t=titre(x["title"]); typ="censure" if x["vote_type"]=="censure_motion" else "confiance" if re.search("politique générale",x["title"]) else ""
        L.append([i,x["ballot_date"],"Congrès" if i=="CONGRES" else "Assemblée",t,g,lec,theme(t or x["title"]) if typ!='censure' else 'institutions',1 if x["fate"]=="adopted" else 0,int(x["votes_for"]),int(x["against"]),int(x["abstained"]),G[x["auid"]],typ,int(x["required"] or 0)]); NOM[i]=n.get(x["auid"],{})
# Sénat
S=js("senat/t-scr-0.json.gz")[1]; vs=collections.defaultdict(dict)
garde={}
for r in S:
    t=r[3]=r[3].replace('\x92',"'")
    if re.search(r"ensemble|article unique",t[:45],re.I) and not re.search(r"amendement",t[:60]): garde[(r[0],r[1])]=r
for k in (0,1):
    for v in js(f"senat/t-votsen-{k}.json.gz")[1]:
        if (v[0],v[1]) in garde and v[3] in "123": vs[(v[0],v[1])][v[2].strip()]="pca"[int(v[3])-1]
H=collections.defaultdict(list)
b=gzip.open(R/"senat/ODSEN_HISTOGROUPES.csv.gz").read().decode("latin-1"); lg=[x for x in b.split("\n") if x.strip() and not x.startswith("%")]; 
for x in csv.reader(lg): H[x[0].strip()].append(x)
SEN={"CRC":"pcf","UC":"udi","SOC":"ps","UMP":"lr","ECO":"eelv","GEST":"eelv","UNT":"rn","LREM":"renaissance","RDSE":"rdse","RTLI":"lirt"}
def groupe_senat(mat,d):
    r="ni"
    for x in H.get(mat,[]):
        if x[5] in("NI","AUCUN"): continue
        if (not x[7].strip() or x[7][:10]<=d) and (not x[8].strip() or d<=x[8][:10]): r=SEN.get(x[5],"ni")
    return r
# La taille des groupes de l'Assemblée, un jour donné
AG=[(x["deputy_auid"],GR.get(x["organ_auid"],"ni"),x["start_date"],x["end_date"] or "9999") for x in rd("an/appartenances_groupes.csv.gz")]
MA=[(x["deputy_auid"],x["start_date"],x["end_date"] or "9999") for x in rd("an/mandats.csv.gz")]
def groupe_depute(u,d): return next((p for v,p,a,b in AGU.get(u,[]) if a<=d<=b and p!="ni"),"ni")
AGU=collections.defaultdict(list)
for x in AG: AGU[x[0]].append(x)
def tailles(d):
    D={u for u,a,b in MA if a<=d<=b}; return dict(collections.Counter(groupe_depute(u,d) for u in sorted(D)))
for r in sorted(garde.values(),key=lambda r:r[4]):
    v=vs.get((r[0],r[1]));
    if not v or len(v)<200: continue
    d=r[4][:10]; i=f"S{r[0]}-{r[1]}"; G={}
    for m,c in v.items():
        g=G.setdefault(groupe_senat(m,d),[0,0,0,""]); g["pca".index(c)]+=1
    for g in G.values(): g[3]="for" if g[0]>max(g[1],g[2]) else "against" if g[1]>max(g[0],g[2]) else "abstention"
    g,lec,t=titre(r[3]); P,C=[int(z) if z.isdigit() else 0 for z in (r[5],r[6])]
    L.append([i,d,"Sénat",t,g,lec,theme(t),1 if P>C else 0,P,C,sum(x[2] for x in G.values()),G,"",0]); NOM[i]=v
# Parlement européen : une liste choisie à la main, les députés français seulement, rangés par parti
SP=str(B/"europe")+"/"; GE={x[0]:x[1:] for x in table("grands-europe.txt")}; EV={x["id"]:x for x in csv.DictReader(gzip.open(SP+"votes.csv.gz","rt",encoding="utf8")) if x["id"] in GE}
EP={"Europe Écologie":"eelv","Les Républicains":"lr","Ren":"renaissance","EM":"renaissance","LaREM/MoDEM":"renaissance","Hor":"horizons","R":"reconquete","IDL":"identite","UDR":"udr","UDI":"udi","Les centristes":"nc","RN":"rn","LR":"lr","PS":"ps","LFI":"lfi","EELV":"eelv","Les Écologistes":"eelv","MoDem":"modem","LREM":"renaissance","Renaissance":"renaissance","REN":"renaissance","HOR":"horizons","Horizons":"horizons","PP":"pp","Place publique":"pp"}; npc=collections.Counter(); ENOM=collections.defaultdict(dict)
cache=B/"europe.json"
if not cache.exists():
    for x in csv.DictReader(gzip.open(SP+"mv.csv.gz","rt",encoding="utf8")):
        if x["country_code"]=="FRA" and x["vote_id"] in GE: ENOM[x["vote_id"]][x["member_id"]]=[{"FOR":"p","AGAINST":"c","ABSTENTION":"a"}.get(x["position"],"n"),x["national_party_short_label"]]
    json.dump(ENOM,open(cache,"w"))
ENOM=json.load(open(cache)); EM={x["id"]:x["first_name"]+" "+x["last_name"] for x in csv.DictReader(gzip.open(SP+"members.csv.gz","rt",encoding="utf8"))}
if __name__=="__main__":
    print(len(L),collections.Counter(x[2] for x in L),collections.Counter(x[6] for x in L)); print(collections.Counter(v[1] for n in ENOM.values() for v in n.values()))
    import random; random.seed(3)
    for x in random.sample(L,26): print(x[0],x[1],x[6],"|",x[3][:130],"|",x[4],"|",x[5],x[8:11],list(x[11].items())[:3])
    print("autres:",[x[3][:90] for x in L if x[6]=="autres"][:40]); print(tailles("2024-10-15"))

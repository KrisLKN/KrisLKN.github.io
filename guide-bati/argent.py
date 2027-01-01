"""Les comptes des partis, 2008-2024 (CNCCFP) : une série par parti, mêmes lignes chaque année."""
import gzip,io,glob,json,re,os
import pandas as pd
import pathlib; ICI=pathlib.Path(__file__).resolve().parent; R=str(ICI.parent/"recolte/guide/argent/bruts")+"/"
def nb(x):
    if x is None or (isinstance(x,float) and x!=x): return 0
    if isinstance(x,(int,float)): return float(x)
    s=re.sub(r"[^\d,.\-]","",str(x).replace("\u202f","").replace("\xa0","")).replace(",",".")
    try: return float(s)
    except ValueError: return 0
VIEUX={"adherents":r"cotisations des adh","elus":r"contributions des élus","aide":r"- ?dont (premi|deuxi)","dons":r"dons de personnes physiques","produits":r"total des produits","charges":r"total des charges","banque":r"emprunts et dettes auprès des établissements de crédit","personnes":r"emprunts et dettes financières divers","salaires":r"- salaires|- charges sociales","com":r"presse, publication|congrès, manifestations","campagnes":r"versées aux mandataires|versées aux candidats|prise en charge directe","partis_recu":r"contributions reçues d"}
NEUF={"adherents":r"cotisations.des.adh","elus":r"cotisations.des.[ée]lus","aide":r"aide.publique.(1|2)","dons":r"dons.de.personne.physique","produits":r"total.des.produits","charges":r"total.des.charges","banque":r"emprunts.et.dettes.aupr[èe]s.d.[ée]tablissement","personnes":r"emprunts.et.dettes.aupr[èe]s.de.personnes.physiques|autres.emprunts.et.dettes.aupr","salaires":r"salaires.et.traitements|^charges.sociales","com":r"^communication|^congr[èe]s","campagnes":r"contributions.vers[ée]es.aux.candidats|prises.en.charge.de.d[ée]penses","partis_recu":r"contributions.financi[èe]res.de.partis"}
T={}
for f in sorted(glob.glob(R+"*.gz")):
    an=int(re.search(r"exercice[_ -](\d{4})",f)[1]); b=gzip.open(f).read()
    if ".csv" in f:
        d=pd.read_csv(io.BytesIO(b),sep=";",encoding="utf-8-sig",dtype=str); cols=list(d.columns); L=d.values.tolist(); motifs=NEUF; c0,c1=0,1
    else:
        d=pd.read_excel(io.BytesIO(b),header=None,dtype=object); 
        if an>=2018: h=next(i for i in range(6) if "Nom du parti" in map(str,d.iloc[i])); cols=[str(x) for x in d.iloc[h]]; L=d.iloc[h+1:].values.tolist(); motifs=NEUF
        else: cols=[str(b) if str(b)!="nan" else str(a) for a,b in zip(d.iloc[0],d.iloc[1])]; L=d.iloc[2:].values.tolist(); motifs=VIEUX
    idx={k:[i for i,c in enumerate(cols) if re.search(m,c,re.I)] for k,m in motifs.items()}
    assert all(idx[k] for k in idx),(an,{k:v for k,v in idx.items() if not v})
    assert len(idx["produits"])==1 and len(idx["charges"])==1 and len(idx["aide"])==2,(an,idx)
    for l in L:
        try: code=int(float(l[0]))
        except Exception: continue
        T.setdefault(code,{})[an]={"nom":str(l[1]).strip(),"monnaie":str(l[2]),**{k:round(sum(nb(l[i]) for i in v)) for k,v in idx.items()}}
json.dump(T,open(ICI/"argent.json","w"),ensure_ascii=False)
if __name__=="__main__":
    print(len(T))
    for m in ("RASSEMBLEMENT NAT|FRONT NAT","INSOUMISE|PARTI DE GAUCHE","RÉPUBLICAINS$|MOUVEMENT POPULAIRE","SOCIALISTE$","COMMUNISTE FR","ÉCOLOGISTES?$|VERTS","MOUVEMENT D[ÉE]MOCRATE","RENAISSANCE|EN MARCHE","HORIZONS","RECONQ","LUTTE OUV","ANTICAP","DEBOUT LA","PATRIOTES","PLACE PUB","D[ÉE]MOCRATES ET IND|UDI","RADICAL","UPR|UNION POPULAIRE R","COTELEC|JEANNE","G[ÉE]N[ÉE]RATION","UNION DES DROITES|DROITE"):
        for c,x in T.items():
            n={y["nom"] for y in x.values()}
            if any(re.search(m,z,re.I) for z in n) and max(y["produits"] for y in x.values())>300000: print(m[:12],"|",c,list(n)[:3],min(x),max(x),"produits max",max(y["produits"] for y in x.values()))

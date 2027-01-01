"""Rend les fonctions et les métiers de Wikidata lisibles : genre, répétitions, libellés vagues."""
import re
from commun import nu
ORD="vingt et unième|premi[eè]re?|deuxi[eè]me|[a-zé-]+(?: et uni| et on)?[a-zé-]*i[eè]me"
VAGUE={nu(x) for x in "2016-2019 UCLG Co-President|Chef|Chef adjoint|Commandant|Conseiller|Conseiller ou conseillère|Coordinateur|Directeur de cabinet|Directeur général|Directeur général ou directrice générale|Directeur ou directrice|Délégué général|Gérant ou gérante|Maire|Président ou présidente|Président ou présidente du conseil d'administration|Président-directeur général ou présidente-directrice générale|Président du conseil de surveillance|Professeur|Professeur émérite|Secrétaire général ou secrétaire générale|Vice-président|Porte-parole|Co-prince français d'Andorre|Majoral du Félibrige|Monarque d'Italie|Duc d'Orléans|Adjoint au maire|Conseiller, Solesmes|Vice-président, Sarthe|Bâtonnier|Sénateur de la Communauté|Président de l'Académie des sciences|Conseiller ou conseillère municipale en France".split("|")}
DIRE={"Minister for Energy Transition":"Ministre de la transition énergétique","President of Normandy":"Président de la région Normandie","Haut-commissariat au plan":"Haut-commissaire au plan","Dirigeant de parti politique":"Chef de parti politique","Premier ministre français":"Premier ministre","Porte-parole de gouvernement":"Porte-parole du gouvernement","Président ou présidente de conseil général":"Président de conseil général","Président ou présidente de conseil départemental":"Président de conseil départemental"}
def net(t):
    t=re.sub(r"[\u200e\u200f\u200b]","",t); t=re.sub(r"\s+([,.])",r"\1",re.sub(r"\s+"," ",t)).strip()
    if nu(t) in VAGUE or re.search(r"Assemblée parlementaire du Conseil",t): return ""
    t=DIRE.get(t,t); t=re.sub(r"^Ministère d",r"Ministre d",t)
    t=re.sub(r"^Maire d'arrondissement, (.+)",r"Maire du \1",t)
    a=re.sub(r",? auprès (?:du|de la|de l'|d')\s?.*?(?=, (?:chargée? |porte-parole)|$)","",t)
    if len(a)>len("Ministre déléguée")+2 and a!="Secrétaire d'État": t=a
    t=re.sub(r"^Député (?:français|à l'Assemblée nationale)","Député",t)
    m=re.match(r"^(Député européen ou députée européenne|Député|Sénateur ou sénatrice)\b(.*?), (.+)$",t)
    if m:
        q,mi,l=m.groups(); q=q.split(" ou ")[0]; mi=mi.replace(" de la Cinquième République","")
        l=re.sub(r"^(?:"+ORD+r") circonscription (?=d)","",l); l=re.sub(r"^circonscription (?=de|du|d'|des)","",l); l=re.sub(r" de (19|20)\d\d à (19|20)\d\d$","",l); l=re.sub(r"^département (?=d)","",l)
        if q=="Député européen": t=q+(f" ({l})" if l not in("France",) and not l.startswith("circonscription") else "")
        else:
            reg=re.sub(r"^ de la ((?:Deuxième|Troisième) République) française",r" sous la \1",mi); reg=re.sub(r"^ de la monarchie de Juillet"," sous la monarchie de Juillet",reg).replace(" du Corps législatif"," au Corps législatif")
            if re.match(r"^(de |du |d'|des )",l): t=q+(reg if reg!=mi else "")+" "+l if reg==mi and not mi or nu(l) not in nu(mi) else q+mi
            elif mi and nu(l) in nu(mi): t=q+mi
            else: t=q+reg+f" ({l})"
    else:
        t=re.sub(r"^Député européen ou députée européenne","Député européen",t); t=re.sub(r"^Sénateur ou sénatrice de la Cinquième République","Sénateur",t); t=re.sub(r"^Député de la ((?:Deuxième|Troisième) République) française",r"Député sous la \1",t); t=re.sub(r"^Sénateur de la Troisième République",r"Sénateur sous la Troisième République",t)
    t=re.sub(r"^(Conseiller (?:départemental|général|régional)[^,]*), .+",r"\1",t); t=re.sub(r"^Sénateur sous la Troisième République, (.+)",r"Sénateur sous la Troisième République (\1)",t)
    t=re.sub(r"^Président ou présidente","Président",t)
    return t[:1].upper()+t[1:]
F=[(r"^Député européen","Députée européenne"),(r"^Député\b(?!e)","Députée"),(r"^Sénateur","Sénatrice"),(r"^Conseiller (général|départemental|régional|municipal)\b",r"Conseillère \1e"),(r"^Conseiller\b","Conseillère"),(r"\bdélégué\b(?!e)","déléguée"),(r"\bchargé\b(?!e)","chargée"),(r"^Président-directeur général","Présidente-directrice générale"),(r"^(Vice-p|P)résident\b(?!e)",r"\1résidente"),(r"^Premier ministre","Première ministre"),(r"^Premier secrétaire","Première secrétaire"),(r"^Chef\b","Cheffe"),(r"^Ambassadeur","Ambassadrice"),(r"^Commissaire européen\b","Commissaire européenne"),(r"^Directeur","Directrice"),(r"^Adjoint\b(?!e)","Adjointe")]
def genre(t,f):
    if f:
        for a,b in F: t=re.sub(a,b,t)
        t=t.replace("Conseillère générale","Conseillère générale")
    else: t=re.sub(r"\b(délégué|chargé)e\b",r"\1",t) if t.startswith(("Ministre","Secrétaire")) else t
    return t
def periodes(L,f):
    """L = [[début, fin, libellé]] en années. Une ligne par fonction, avec toutes ses périodes."""
    R={}
    for d,a,t in L:
        t=net(t)
        if not t: continue
        R.setdefault(nu(t),[genre(t,f),[]])[1].append([int(d[:4]),int(a[:4]) if a[:4] else 0])
    S=[]
    for t,P in R.values():
        P.sort(); M=[]
        for d,a in P:
            if M and (not M[-1][1] or d<=M[-1][1]+1): M[-1][1]=0 if not a or not M[-1][1] else max(a,M[-1][1])
            else: M.append([d,a])
        S.append([t,M])
    a=[t for t,_ in S]; S=[x for x in S if not(x[0]in("Chef ou cheffe du gouvernement français",) and any(nu(y).startswith(("premier ministre","premiere ministre","president du conseil")) for y in a))]
    S=[x for x in S if not(x[0] in("Député","Députée") and any(y.startswith(("Député ","Députée ")) and not y.startswith(("Député europ","Députée europ")) for y in a))]
    S.sort(key=lambda x:(x[1][0][0],x[0])); return [[str(M[0][0]),str(M[-1][1] or ""),t.replace("Chef ou cheffe du gouvernement français","Chef du gouvernement"),[] if len(M)==1 else M] for t,M in S]
PASMETIER=re.compile(r"politi|résistant|député|cadres |professions|personnes diverses|assimilés|^anciens|ouvriers qual|^professeurs,|personnels|communiste|^roi$|souverain|empereur|ministre|^maire$|gouvernement|d'État|écologiste|abolition|militant|business angel|témoin|enfant acteur|pensionné|complot|marchand d'armes|collectionn|aristocrate|autobio|syndiqué|travailleur|management|chefs d'entreprise|gymnasium|dirigeant|révolutionnaire|étudiant|propriétaire|réalisateur|scénariste|acteur|chanteur|librettiste|responsable synd|^juge$|cadre|^chef$|^directeur$|agent général|^auteur|socialiste|^maréchal$|communard|anarchiste|^mineur$|administrateur des services|ouvrier$",re.I)
def metiers(L,f,texte):
    tx=nu(texte[:6000]); R=[]
    for m in L:
        if not m or PASMETIER.search(m): continue
        m={"personnalité du monde des affaires":"femme d'affaires" if f else "homme d'affaires","résistant français ou résistante française":"résistante" if f else "résistant","fonctionnaire":"haut fonctionnaire" if not f else "haute fonctionnaire"}.get(m,m)
        p=[x.strip() for x in m.split(" ou ")]; c=p[-1] if f and len(p)==2 else p[0]
        if nu(c).split(" de ")[0] in tx and c not in R: R.append(c)
    return R[:3]

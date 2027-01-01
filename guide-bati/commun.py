import csv,gzip,io,json,re,unicodedata
from pathlib import Path
B=Path(__file__).resolve().parent; R=B.parent/"recolte/guide"; T=B/"tables"; SITE=B.parent/"site"
rd=lambda f,d=",":list(csv.DictReader(io.StringIO(gzip.open(R/f,"rt",encoding="utf-8-sig").read()),delimiter=d))
js=lambda f:json.load(gzip.open(R/f,"rt",encoding="utf8"))
nu=lambda t:re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFD",(t or "").lower().replace("œ","oe").replace("ř","r")).encode("ascii","ignore").decode()).strip()
slug=lambda t:nu(t).replace(" ","-")
def table(f):
    return [[c.strip() for c in l.rstrip("\n").split("|")] for l in open(T/f,encoding="utf8") if l.strip() and l[0]!="#"]
THEMES=[(k,n,d,re.compile(r,re.I)) for k,n,d,r in ((x[0],x[1],x[2],"|".join(x[3:])) for x in table("themes.txt"))]
ORDRE="laicite immigration retraites honnetete europe monde climat agri securite logement ecole medias famille sante territoires institutions argent travail".split()
ORDRE_FORT=["argent"]
def theme(t):
    """Une règle de mots, la même pour tous : le premier thème de la liste dont un mot est dans le titre."""
    t=t.lower()
    if re.search(r"motion de censure|politique générale|article 49",t): return "institutions"
    if re.search(r"(loi|projet) de finances|financement de la sécurité sociale|finances publiques|règlement du budget|approbation des comptes",t): return "argent"
    D={k:r for k,_,_,r in THEMES}
    for k in ORDRE:
        if D[k].search(t): return k
    return "autres"

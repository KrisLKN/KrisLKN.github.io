import sys,re; sys.argv=[sys.argv[0]]+sys.argv[1:]
from commun import *
P=js("pages/pages.json.gz"); D={}
for t,x in P.items(): D.setdefault(x["dem"],t); D.setdefault(t,t)
def ch(t,m,n=5,l=330):
    x=P.get(D.get(t,""),{}).get("x")
    if not x: print("  !! pas de page",t); return
    k=0
    for p in re.split(r"(?<=[.!?»\]])\s+(?=[A-ZÀ-Ý«])|\n",x):
        if re.search(m,p,re.I) and len(p)>30: print("   -",p[:l]); k+=1
        if k>=n: break
    if not k: print("   ∅",t,m)
if __name__=="__main__":
    for a in sys.argv[1:]:
        t,m,*n=a.split("|||"); print("##",t,"/",m); ch(t,m,int(n[0]) if n else 5)

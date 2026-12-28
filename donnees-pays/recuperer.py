"""Récupère les indicateurs de la Banque mondiale (CC BY 4.0) pour les 54 pays d'Afrique, année par année."""
import json, os, sys, time, urllib.request
PAYS = "DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW".split()
INDICATEURS = "SP.POP.TOTL SP.DYN.LE00.IN SP.DYN.TFRT.IN SH.DYN.MORT SP.URB.TOTL.IN.ZS IT.NET.USER.ZS NY.GDP.PCAP.PP.KD NY.GDP.PCAP.KD SE.PRM.ENRR SE.SEC.ENRR SE.PRM.CMPT.ZS SE.ADT.LITR.ZS EG.ELC.ACCS.ZS IT.CEL.SETS.P2 EN.GHG.CO2.PC.CE.AR5 SH.H2O.BASW.ZS AG.LND.FRST.ZS SG.GEN.PARL.ZS SP.POP.0014.TO.ZS SM.POP.NETM SH.MED.PHYS.ZS SI.POV.DDAY EG.USE.ELEC.KH.PC AG.YLD.CREL.KG".split()


def lire(url):
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (projet etudiant Afrique; https://github.com/KrisLKN)"}), timeout=60) as r:
                return r.read()
        except Exception as e:
            print("   nouvel essai :", repr(e)[:150], flush=True); time.sleep(4 * 2 ** k)
    return None


import csv, io, zipfile
ISO3 = dict(p.split() for p in "DZA DZ,AGO AO,BEN BJ,BWA BW,BFA BF,BDI BI,CPV CV,CMR CM,CAF CF,TCD TD,COM KM,COG CG,COD CD,CIV CI,DJI DJ,EGY EG,GNQ GQ,ERI ER,SWZ SZ,ETH ET,GAB GA,GMB GM,GHA GH,GIN GN,GNB GW,KEN KE,LSO LS,LBR LR,LBY LY,MDG MG,MWI MW,MLI ML,MRT MR,MUS MU,MAR MA,MOZ MZ,NAM NA,NER NE,NGA NG,RWA RW,STP ST,SEN SN,SYC SC,SLE SL,SOM SO,ZAF ZA,SSD SS,SDN SD,TZA TZ,TGO TG,TUN TN,UGA UG,ZMB ZM,ZWE ZW".split(","))
R = {}; os.makedirs(sys.argv[1], exist_ok=True)
for i in INDICATEURS:
    b = lire(f"https://api.worldbank.org/v2/en/indicator/{i}?downloadformat=csv")
    if not b or b[:2] != b"PK":
        print("rien pour", i, (b or b"")[:120], flush=True); continue
    z = zipfile.ZipFile(io.BytesIO(b)); f = next(n for n in z.namelist() if n.startswith("API_")); l = list(csv.reader(io.TextIOWrapper(z.open(f), encoding="utf-8-sig"))); k = next(n for n, x in enumerate(l) if x and x[0] == "Country Name"); t = l[k]; v = {}
    for x in l[k + 1:]:
        if len(x) > 4 and x[1] in ISO3:
            v[ISO3[x[1]]] = [[int(a), float(y)] for a, y in zip(t[4:], x[4:]) if a.isdigit() and y]
    R[i] = {"nom": l[k + 1][2], "mis_a_jour": next((x[1] for x in l[:k] if x and "Updated" in x[0]), ""), "v": {c: w for c, w in v.items() if w}}
    print(i, R[i]["nom"], len(R[i]["v"]), "pays", sum(map(len, v.values())), "valeurs", flush=True); json.dump(R, open(sys.argv[1] + "/indicateurs.json", "w"), separators=(",", ":")); time.sleep(.5)

"""Récupère les indicateurs de la Banque mondiale (CC BY 4.0) pour les 54 pays d'Afrique, année par année."""
import json, os, sys, time, urllib.request
PAYS = "DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW".split()
INDICATEURS = "SP.POP.TOTL SP.DYN.LE00.IN SP.DYN.TFRT.IN SH.DYN.MORT SP.URB.TOTL.IN.ZS IT.NET.USER.ZS NY.GDP.PCAP.PP.KD NY.GDP.PCAP.KD SE.PRM.ENRR SE.SEC.ENRR SE.PRM.CMPT.ZS SE.ADT.LITR.ZS EG.ELC.ACCS.ZS IT.CEL.SETS.P2 EN.GHG.CO2.PC.CE.AR5 SH.H2O.BASW.ZS AG.LND.FRST.ZS SG.GEN.PARL.ZS SP.POP.0014.TO.ZS SM.POP.NETM SH.MED.PHYS.ZS SI.POV.DDAY EG.USE.ELEC.KH.PC AG.YLD.CREL.KG".split()


def lire(url):
    for k in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "projet-etudiant-afrique/1.0"}), timeout=120) as r:
                return json.loads(r.read())
        except Exception as e:
            print("   nouvel essai :", e, flush=True); time.sleep(5 * 2 ** k)
    return None


R = {}
for i in INDICATEURS:
    j = lire(f"https://api.worldbank.org/v2/country/{';'.join(PAYS)}/indicator/{i}?format=json&per_page=20000&date=1950:2026")
    if not j or len(j) < 2 or not j[1]:
        print("rien pour", i, str(j)[:200]); continue
    v = {}
    for x in j[1]:
        if x["value"] is not None:
            v.setdefault(x["country"]["id"], []).append([int(x["date"]), x["value"]])
    R[i] = {"nom": j[1][0]["indicator"]["value"], "mis_a_jour": j[0].get("lastupdated"), "v": {c: sorted(l) for c, l in v.items()}}
    print(i, R[i]["nom"], len(v), "pays", sum(map(len, v.values())), "valeurs", flush=True); time.sleep(1)
os.makedirs(sys.argv[1], exist_ok=True); json.dump(R, open(sys.argv[1] + "/indicateurs.json", "w"), separators=(",", ":"))

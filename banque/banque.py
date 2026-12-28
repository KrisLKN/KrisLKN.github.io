"""La grande banque de textes : tous les articles de Wikipédia dont le début parle d'un pays d'Afrique.

    python banque/banque.py fr <sortie>

Source : wikimedia/wikipedia, copie complète du 1er novembre 2023 (CC BY-SA). Les faits plus récents viennent de « savoir ».
Sortie : <lg>/<PAYS>.jsonl.gz, une page par ligne {t titre, e ce que c'est, n longueur, p pays, x [[partie, [points]]]} ;
<lg>/index.jsonl.gz, la même chose sans le texte ; <lg>/bilan.md
"""
import collections, gzip, json, re, sys, urllib.request
from pathlib import Path

import pyarrow.parquet as pq

sys.path[:0] = [str(Path(__file__).resolve().parent.parent / d) for d in ("savoir",)]
from savoir import points  # noqa: E402

FR = """DZ=Algérie|algérien~AO=Angola|angolais~BJ=Bénin|béninois|Dahomey~BW=Botswana|botswanais~BF=Burkina|burkinabè|burkinabé|Haute-Volta|voltaïque~BI=Burundi|burundais~CV=Cap-Vert|cap-verdien|capverdien~CM=Cameroun|camerounais~CF=Centrafrique|République centrafricaine|centrafricain~TD=Tchad|tchadien~KM=Comores|comorien~CG=République du Congo|Congo-Brazzaville|Brazzaville|congolais (?!de RD)~CD=République démocratique du Congo|Congo-Kinshasa|Kinshasa|Zaïre|zaïrois|Congo belge~CI=Côte d'Ivoire|ivoirien~DJ=Djibouti|djiboutien~EG=Égypte|Egypte|égyptien~GQ=Guinée équatoriale|équatoguinéen~ER=Érythrée|érythréen~SZ=Eswatini|Swaziland|swazi~ET=Éthiopie|éthiopien~GA=Gabon|gabonais~GM=Gambie|gambien~GH=Ghana|ghanéen~GN=Guinée(?![ -](?:équat|Bissau|bissau))|guinéen~GW=Guinée-Bissau|bissau-guinéen|bissaoguinéen~KE=Kenya|kényan|kenyan~LS=Lesotho|lésothien|Basutoland~LR=Liberia|Libéria|libérien~LY=Libye|libyen~MG=Madagascar|malgache~MW=Malawi|malawien|malawite~ML=Mali|malien~MR=Mauritanie|mauritanien~MU=île Maurice|République de Maurice|mauricien~MA=Maroc|marocain~MZ=Mozambique|mozambicain~NA=Namibie|namibien~NE=(?<!fleuve )(?<!Delta du )Niger|nigérien~NG=Nigeria|Nigéria|nigérian~RW=Rwanda|rwandais~ST=Sao Tomé|São Tomé|santoméen~SN=Sénégal|sénégalais~SC=Seychelles|seychellois~SL=Sierra Leone|sierra-léonais~SO=Somalie|somalien|Somaliland~ZA=Afrique du Sud|sud-africain~SS=Soudan du Sud|sud-soudanais~SD=Soudan(?! du Sud)(?! français)|(?<!sud-)soudanais~TZ=Tanzanie|tanzanien|Zanzibar|Tanganyika~TG=Togo|togolais~TN=Tunisie|tunisien~UG=Ouganda|ougandais~ZM=Zambie|zambien~ZW=Zimbabwe|zimbabwéen|Rhodésie"""
EN = """DZ=Algeria|Algerian~AO=Angola|Angolan~BJ=(?<!of )Benin(?! City)(?! Empire)|Republic of Benin|Beninese|Dahomey~BW=Botswana|Motswana|Batswana~BF=Burkina|Burkinab[eéè]|Upper Volta~BI=Burundi|Burundian~CV=Cape Verde|Cabo Verde|Cape Verdean~CM=Cameroon|Cameroonian~CF=Central African Republic~TD=Chad|Chadian~KM=Comoros|Comorian~CG=Republic of the Congo(?<!Democratic Republic of the Congo)|Congo-Brazzaville|Brazzaville~CD=Democratic Republic of the Congo|DR Congo|Kinshasa|Zaire|Belgian Congo~CI=Ivory Coast|Ivorian|Côte d'Ivoire~DJ=Djibouti|Djiboutian~EG=Egypt|Egyptian~GQ=Equatorial Guinea|Equatoguinean~ER=Eritrea|Eritrean~SZ=Eswatini|Swaziland|Swazi|Liswati~ET=Ethiopia|Ethiopian~GA=Gabon|Gabonese~GM=Gambia|Gambian~GH=Ghana|Ghanaian|Gold Coast \\(~GN=(?<!Equatorial )(?<!New )(?<!Papua New )Guinea(?!-Bissau)(?!n)|(?<!Equatorial )(?<!New )(?<!Bissau-)Guinean~GW=Guinea-Bissau|Bissau-Guinean~KE=Kenya|Kenyan~LS=Lesotho|Basotho|Mosotho|Basutoland~LR=Liberia|Liberian~LY=Libya|Libyan~MG=Madagascar|Malagasy~MW=Malawi|Malawian|Nyasaland~ML=Mali|Malian~MR=Mauritania|Mauritanian~MU=Mauritius|Mauritian~MA=Morocco|Moroccan~MZ=Mozambique|Mozambican~NA=Namibia|Namibian~NE=Niger(?! River| Delta| State)|Nigerien~NG=Nigeria|Nigerian~RW=Rwanda|Rwandan~ST=S[aã]o Tom[eé]~SN=Senegal|Senegalese~SC=Seychelles|Seychellois~SL=Sierra Leone|Sierra Leonean~SO=Somalia|Somali|Somaliland~ZA=South Africa|South African~SS=South Sudan|South Sudanese~SD=(?<!South )Sudan|(?<!South )Sudanese~TZ=Tanzania|Tanzanian|Zanzibar|Tanganyika~TG=Togo|Togolese~TN=Tunisia|Tunisian~UG=Uganda|Ugandan~ZM=Zambia|Zambian~ZW=Zimbabwe|Zimbabwean|Rhodesia"""


def mots(s, fr):
    R = {}
    for l in s.split("~"):
        c, m = l.split("=", 1); R[c] = re.compile(r"(?<![\w-])(?:" + m + ")" + (r"(?:s|ne|nes|e|es)?" if fr else "s?") + r"(?!\w)")
    return R


if __name__ == "__main__":
    lg, S = sys.argv[1], Path(sys.argv[2]) / sys.argv[1]; S.mkdir(parents=True, exist_ok=True); M = mots(FR if lg.endswith("fr") else EN, lg.endswith("fr")); vite = re.compile("|".join(m.pattern for m in M.values()))
    est = re.compile(r"\b(?:est|était|sont|désigne|fut) ((?:un|une|le|la|l'|les|des)\b.{3,90}?)(?=[,.;(]|$)" if lg.endswith("fr") else r"\b(?:is|was|are|were) ((?:an?|the|one of)\b.{3,90}?)(?=[,.;(]|$)")
    F = {c: gzip.open(S / f"{c}.jsonl.gz", "wt", encoding="utf8") for c in M}; I = gzip.open(S / "index.jsonl.gz", "wt", encoding="utf8"); n = collections.Counter(); vus = 0; B = "https://huggingface.co"
    # fr, en, simple : Wikipédia ; livres-fr, livres-en : Wikisource, les livres libres de droits
    jeu, dossier = ("wikisource", f"20231201.{lg[7:]}") if lg.startswith("livres-") else ("wikipedia", f"20231101.{lg}")
    L = [x["path"] for x in json.load(urllib.request.urlopen(f"{B}/api/datasets/wikimedia/{jeu}/tree/main/{dossier}")) if x["path"].endswith(".parquet")]; print(len(L), "fichiers", flush=True)
    for k, f in enumerate(L):
        for essai in range(5):
            try:
                urllib.request.urlretrieve(f"{B}/datasets/wikimedia/{jeu}/resolve/main/{f}", "/tmp/x.parquet"); break
            except Exception as e:
                print("encore", type(e).__name__, flush=True)
        for b in pq.ParquetFile("/tmp/x.parquet").iter_batches(2000, columns=["title", "text"]):
            for t, x in zip(b.column(0).to_pylist(), b.column(1).to_pylist()):
                vus += 1; d = t + ". " + x[:420]
                if len(x) < 500 or not vite.search(d):
                    continue
                p = [c for c, m in M.items() if m.search(d)][:6]
                # Le texte vient sans signe de titre : une ligne courte sans point est le nom d'une partie
                y = re.sub(r"(?m)^\s*([^\n.!?:;]{3,70}?)\s*$", r"== \1 ==", x[:30000]); P = points(y, 18)
                if not p or not P:
                    continue
                e = est.search(x[:500]); o = {"t": t, "e": e[1] if e else "", "n": len(x), "p": p}; I.write(json.dumps(o, ensure_ascii=False, separators=(",", ":")) + "\n"); F[p[0]].write(json.dumps({**o, "x": P}, ensure_ascii=False, separators=(",", ":")) + "\n"); n.update(p)
        print(f"{k + 1}/{len(L)} : {vus} articles lus, {sum(n.values())} liens avec un pays", flush=True)
    for f in [*F.values(), I]:
        f.close()
    (S / "bilan.md").write_text(f"{vus} articles lus\n\n| Pays | Articles |\n|---|---|\n" + "\n".join(f"| {c} | {k} |" for c, k in n.most_common()) + "\n", encoding="utf8"); print((S / "bilan.md").read_text())

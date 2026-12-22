"""Où se joue un tournoi : pays (code CIO) et longitude, pour l'avantage à domicile et le voyage."""
import csv, functools, re
from model import DATA, key
V = """melbourne,australian open,great ocean road,murray river,gippsland,yarra=AUS:145;sydney,atp cup=AUS:151;brisbane,gold coast=AUS:153;adelaide=AUS:138;hobart=AUS:147;canberra=AUS:149;perth,united cup=AUS:116;auckland=NZL:175
paris,roland garros,limoges,angers,montreuil=FRA:2;lyon,contrexeville,grand est open=FRA:5;marseille=FRA:5;nice,cannes=FRA:7;montpellier=FRA:4;metz=FRA:6;strasbourg=FRA:8;rouen=FRA:1;london,wimbledon,queens club,hsbc championships,nottingham,birmingham,eastbourne,ilkley=GBR:0
new york,us open=USA:-74;miami,delray beach,amelia island,ponte vedra=USA:-80;indian wells,los angeles,san diego,carson=USA:-117;stanford,san jose,las vegas=USA:-121;cincinnati,cleveland,indianapolis=USA:-84;washington,winston salem,charleston,philadelphia=USA:-78;houston,dallas,austin,memphis=USA:-95;atlanta=USA:-84;newport,new haven,hall of fame=USA:-72;chicago=USA:-88
montreal,toronto,quebec,granby,canada masters,omnium banque nationale=CAN:-75;vancouver=CAN:-123;rome,milan,palermo,sardinia,parma,naples,brescia,tolentino,rovereto,foggia,modena,turin,florence,courmayeur=ITA:12
madrid,barcelona,valencia,mallorca,marbella,malaga,gijon=ESP:-2;monte carlo=MON:7;munich,stuttgart,halle,hamburg,berlin,dusseldorf,bad homburg,nurnberg,nuremberg,cologne,terra wortmann,karlsruhe=GER:10;vienna,kitzbuhel,linz,bad gastein,poertschach,erste bank=AUT:14
basel,gstaad,geneva,zurich,lausanne,lugano,montreux=SUI:7;stockholm,bastad=SWE:15;copenhagen=DEN:12;s hertogenbosch,rotterdam,amersfoort=NED:5;antwerp,brussels,hasselt=BEL:4;luxembourg=LUX:6;estoril,oeiras,lisbon,lisboa,porto=POR:-9;prague,ostrava=CZE:16;umag,zagreb,bol,makarska=CRO:15;belgrade=SRB:20
bucharest,cluj,iasi,targu mures=ROU:25;budapest=HUN:19;warsaw,katowice,sopot,gdynia=POL:20;sofia=BUL:23;moscow=RUS:37;st petersburg=RUS:30;istanbul,ankara,antalya,adana,samsun,izmir=TUR:31;tashkent=UZB:69;almaty,astana,nur sultan=KAZ:74;baku=AZE:50;portoroz,ljubljana=SLO:14;tallinn=EST:25
dubai,abu dhabi=UAE:55;doha=QAT:51;riyadh,jeddah=KSA:45;casablanca,marrakech,fes,rabat=MAR:-7;monastir=TUN:11;johannesburg=RSA:28;tel aviv=ISR:35;chennai,pune,mumbai,bangalore,kolkata,hyderabad=IND:77
beijing,shanghai,shenzhen,guangzhou,wuhan,tianjin,nanchang,zhuhai,chengdu,hangzhou,zhengzhou,ningbo,jiujiang,hong kong,suzhou,jingshan,china open=CHN:115;tokyo,osaka,hiroshima,japan open=JPN:138;seoul,korea open=KOR:127;taipei=TPE:121;bangkok,pattaya,hua hin=THA:100;kuala lumpur=MAS:102;singapore=SGP:104;bali=INA:115;manila=PHI:121
acapulco,monterrey,guadalajara,merida,los cabos,cancun,queretaro,mexico city,san luis potosi=MEX:-101;bogota,cali,medellin=COL:-74;buenos aires,cordoba=ARG:-61;santiago,vina del mar,colina=CHI:-71;rio de janeiro,sao paulo,costa do sauipe,florianopolis,curitiba,sp open=BRA:-45;quito=ECU:-79;lima=PER:-77;montevideo=URU:-56"""
L = [(k, *(p := v.split(":"))[:1], float(p[1])) for g in re.split(r"[;\n]", V) for ks, v in [g.split("=")] for k in ks.split(",")]
@functools.lru_cache(1)
def cities():
    D = {}
    for f in (DATA / "espn").glob("*_results.csv"): D.update((r["event"], r["city"]) for r in csv.DictReader(open(f, encoding="utf8")))
    return D
@functools.lru_cache(None)
def place(name, city=""):
    """(clé du lieu, pays, longitude) ou None si le lieu n'est pas connu."""
    if re.search(r"olymp|finals|championships$|masters cup|laver", name or "", re.I) and "HSBC" not in name and not city and name not in cities(): return None
    for t in (city or cities().get(name, ""), name):
        k = f" {key((t or '').replace(chr(39) + 's', 's').replace('.', ''))} "
        for w, p, lo in L:
            if f" {w} " in k or (len(w) > 5 and k.startswith(f" {w}")): return w, p, lo

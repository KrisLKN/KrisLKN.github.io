"""Télécharge les résultats et classements récents (ESPN) et les compacte en CSV."""
import csv, datetime as dt, json, sys, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
BASE = "https://site.api.espn.com/apis/site/v2/sports/tennis"
OUT = Path(__file__).parent / "data" / "espn"
SLUG = {"atp": "mens-singles", "wta": "womens-singles"}

def get(path):
    for i in range(3):
        try:
            with urllib.request.urlopen(f"{BASE}/{path}", timeout=40) as r:
                return json.load(r)
        except Exception as e:
            err = e
    raise RuntimeError(f"ESPN {path}: {err}")

def matches(js, tour):
    for ev in js.get("events", []):
        for g in ev.get("groupings", []):
            if g["grouping"].get("slug") != SLUG[tour]:
                continue
            for c in g["competitions"]:
                p = c["competitors"]
                if len(p) != 2 or any("athlete" not in x for x in p):
                    continue
                yield ev, c, p

def rows(js, tour):
    for ev, c, p in matches(js, tour):
        st = c["status"]["type"]
        w = [x for x in p if x.get("winner")]
        if st["state"] != "post" or len(w) != 1 or "WALKOVER" in st["name"]:
            continue
        w = w[0]; l = p[0] if p[1] is w else p[1]
        sc = " ".join(f"{int(a['value'])}-{int(b['value'])}" for a, b in
                      zip(w.get("linescores", []), l.get("linescores", [])))
        yield dict(id=c["id"], date=c["date"][:10], event=ev["name"], major=int(bool(ev.get("major"))),
                   city=(c.get("venue") or {}).get("fullName", ""), round=c["round"]["displayName"],
                   winner=w["athlete"]["displayName"], loser=l["athlete"]["displayName"], score=sc,
                   best_of=c.get("format", {}).get("regulation", {}).get("periods", 3), status=st["name"])

def main(start=None):
    OUT.mkdir(parents=True, exist_ok=True)
    if not start:                       # reprise : 3 semaines de recouvrement, rien n'est perdu si le robot saute des jours
        f = OUT / "wta_results.csv"; last = max(r["date"] for r in csv.DictReader(open(f, encoding="utf8"))) if f.exists() else "2026-06-22"
        start = str(dt.date.fromisoformat(last) - dt.timedelta(21))
    d, days = dt.date.fromisoformat(start), []
    while d <= dt.date.today():
        days.append(d); d += dt.timedelta(days=6)
    for tour in SLUG:
        f = OUT / f"{tour}_results.csv"
        old = {r["id"]: r for r in csv.DictReader(open(f, encoding="utf8"))} if f.exists() else {}
        with ThreadPoolExecutor(4) as ex:
            for js in ex.map(lambda x: get(f"{tour}/scoreboard?dates={x:%Y%m%d}"), days):
                for r in rows(js, tour):
                    old[r["id"]] = r
        rs = sorted(old.values(), key=lambda r: (r["date"], int(r["id"])))
        with open(f, "w", newline="", encoding="utf8") as h:
            w = csv.DictWriter(h, rs[0].keys()); w.writeheader(); w.writerows(rs)
        rk = get(f"{tour}/rankings")["rankings"][0]
        json.dump({"date": rk["update"][:10], "ranks": [[x["athlete"]["displayName"], x["current"], x["points"]] for x in rk["ranks"]]},
                  open(OUT / f"{tour}_rankings.json", "w"), ensure_ascii=False)
        print(tour, len(rs), "matchs,", rs[0]["date"], "->", rs[-1]["date"])

if __name__ == "__main__":
    main(*sys.argv[1:])

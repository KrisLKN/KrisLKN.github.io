"""Simule des matchs à venir (vrais quarts de Wimbledon 2026 redatés à demain), puis leur résultat. Rien n'est enregistré."""
import copy
from datetime import datetime, timedelta, timezone
import db, fetch_espn, forecast
real = {t: fetch_espn.get(f"{t}/scoreboard?dates=20260705") for t in ("atp", "wta")}; soon = (datetime.now(timezone.utc) + timedelta(days=1)).strftime("%Y-%m-%dT%H:%MZ")
fake = copy.deepcopy(real)
for j in fake.values():
    j["events"] = [e for e in j["events"] if e.get("major")]
    for g in (g for e in j["events"] for g in e["groupings"]):
        g["competitions"] = [m for m in g["competitions"] if g["grouping"]["slug"].endswith("s-singles") and m["round"]["displayName"] in ("Quarterfinal", "Semifinal")]
        for m in g["competitions"]:
            m["status"]["type"]["state"] = "pre"; m["date"] = soon; m["id"] = "test" + m["id"]
            if m["round"]["displayName"] == "Semifinal": m["competitors"][0]["athlete"]["displayName"] = "TBD"
fetch_espn.get = lambda path: fake[path[:3]]
c = db.connect()
for t in ("atp", "wta"):
    n = db.fixtures(c, t); R, M = forecast.state(c, t); k = forecast.forecast(c, t, R, M); assert n == k == 4, (n, k)
    forecast.forecast(c, t, R, M); assert c.execute("SELECT count(*) FROM pronostics WHERE tour=? AND match_id LIKE '%test%'", (t,)).fetchone()[0] == 4   # pas de doublon
    E = forecast.export(c, t, R, M, 30); assert len(E["avenir"]) == 4; print(t, [(x["a"], x["b"], round(x["p"], 2), x["bo"], x["s"]) for x in E["avenir"]])
i, a = c.execute("SELECT match_id,a FROM pronostics WHERE match_id LIKE '%test%' LIMIT 1").fetchone()
c.execute("INSERT INTO matchs(id,tour,vainqueur) VALUES(?,'atp',?)", (i, a)); forecast.settle(c); assert c.execute("SELECT gagnant FROM pronostics WHERE match_id=?", (i,)).fetchone()[0] == a
c.rollback(); assert c.execute("SELECT count(*) FROM pronostics WHERE match_id LIKE '%test%'").fetchone()[0] == 0; print("OK")

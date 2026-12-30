# -*- coding: utf-8 -*-
"""
studi/strategie/compila.py - v9.700: mette i numeri delle strategie in web/agente/indicatori.json, chiave "str" (la legge 3n_metodo.js).
  Il file e' pubblico: dentro ci sono solo risultati di studio, nessun livello di oggi e nessun dato Premium.
USO (dalla radice del progetto):
  python studi/strategie/rimbalzo_settori.py <cartella yahoo del ramo "storico"> a.json
  python studi/strategie/costi_orizzonte.py  <cartella dei .csv.gz del ramo "orari"> b.json
  node   studi/strategie/griglia_azioni.js   <cartella lunghi del ramo "azioni"> <elenco titoli.json> <SPY_lungo.json> c.json
  python studi/strategie/compila.py a.json b.json c.json
"""
import json
import os
import statistics as st
import sys

F = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web", "agente", "indicatori.json")
a, b, c = (json.load(open(p, encoding="utf-8")) for p in sys.argv[1:4])
J = json.load(open(F, encoding="utf-8"))
top = max(c, key=lambda x: x["p"]["sh"])
r0 = lambda v: round(v, 1)                                                     # noqa: E731
J["str"] = dict(a, oz=b, az={"n": len(c), "titoli": 300, "per": ["2011–17", "2018–25"], "prima": [r0(top["p"]["anno"]), r0(top["p"]["dd"])],
                             "poi": [r0(top["q"]["anno"]), r0(top["q"]["dd"])],
                             "med": [r0(st.median(x[k]["anno"] for x in c)) for k in "pq"],
                             # studio con le aziende uscite dalla borsa (cot_radar/satellite.py, studi/studio_numero_variabile.py)
                             "scelte": [10.8, -23.4, 10.1, -20.7]})
json.dump(J, open(F, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("scritto", F, os.path.getsize(F), "byte", J["str"]["az"])

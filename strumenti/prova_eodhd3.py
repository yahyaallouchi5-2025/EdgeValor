# -*- coding: utf-8 -*-
"""
prova_eodhd3.py - v9.170 QUALI SIMBOLI HA EODHD PER I MERCATI DEL COT SENZA GRAFICO? (Ya, 03/12/2026: "su 54 mercati
del COT ne mancano 14 nel grafico EdgeValor: non voglio piu' dipendere da TradingView").
Lanciato a mano dal workflow prova-eodhd3.yml (Actions -> Prova EODHD 3). L'inventario del 29/11 e' in
prova_eodhd3_inv.py (stesso workflow, versione precedente).
Per ogni mercato si provano i simboli candidati (future continui ".COMM", indici, spot ".FOREX", ETF fedeli) con UNA
richiesta di fine giornata dal 2024. COSA SCRIVE (ramo "prova-eodhd3", file simboli.json): SOLO metadati - codice
http, numero di righe, prima e ultima data. Nessun prezzo. Chiave solo dall'ambiente (EODHD_API_KEY), mai stampata.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

KEY = os.environ.get("EODHD_API_KEY", "")
if not KEY:
    raise SystemExit("manca il secret EODHD_API_KEY")

# v9.348 (Ya, 11/12/2026: "tutti i mercati con il nostro grafico") i future ".COMM" non esistono (prova del 03/12):
# per i 13 mercati agricoli/energia rimasti si provano gli ETC di Londra e gli ETN USA che seguono il future.
CANDIDATI = {
    "COFFEE": ["COFF.LSE", "JO.US", "JJOFF.US"], "COCOA": ["COCO.LSE", "NIB.US"],
    "COTTON": ["COTN.LSE", "BAL.US"], "SOYOIL": ["SOYO.LSE"], "SOYMEAL": ["SOYM.LSE"],
    "HEATOIL": ["HEAT.LSE", "UHN.US"], "CATTLE": ["CATL.LSE", "COW.US"], "HOGS": ["HOGS.LSE"],
    "FEEDER": ["AIGL.LSE"], "KCWHEAT": ["WEAT.LSE"], "OJ": ["OJ.US"], "RICE": ["RICE.LSE"], "MILK": ["MILK.LSE"],
    "_controllo": ["SUGA.LSE", "CORN.LSE", "GLD.US"],
}


def get(path, par):
    """(codice http, json o None). Nessun URL nei log: contiene la chiave."""
    q = dict(par, api_token=KEY, fmt="json")
    url = "https://eodhd.com/api/" + path + "?" + urllib.parse.urlencode(q)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "edgevalor/prova-simboli"})
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            try:
                return r.status, json.loads(raw)
            except ValueError:
                return r.status, None
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:
        return type(e).__name__, None


out = {"quando": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()), "simboli": {}}
for mercato, lista in CANDIDATI.items():
    for s in lista:
        c, js = get("eod/" + s, {"from": "2014-01-01"})
        righe = js if isinstance(js, list) else []
        out["simboli"][s] = {"mercato": mercato, "http": c, "righe": len(righe),
                             "dal": righe[0].get("date") if righe else None, "al": righe[-1].get("date") if righe else None}
        print("%-10s %-16s %s %d" % (mercato, s, c, len(righe)))
        time.sleep(0.3)
json.dump(out, open("simboli.json", "w"), indent=1)

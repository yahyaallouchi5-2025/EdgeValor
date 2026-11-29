# -*- coding: utf-8 -*-
"""
prova_eodhd3.py - v9.84 IL NOSTRO PIANO EODHD INCLUDE IL CALENDARIO ECONOMICO? (linee delle notizie sui grafici, Ya 28/11/2026)
Lanciato a mano dal workflow prova-eodhd3.yml (Actions -> Prova EODHD 3). La versione precedente (opzioni, studio GEX)
e' conservata in strumenti/prova_eodhd3_opz.py; quelle piu' vecchie in prova_eodhd3_btc.py e prova_eodhd3_v725.py.

PERCHE': Ya vuole sui grafici una linea verticale per ogni notizia, con tipo, previsto e uscito, e anche le notizie
future. Oggi le notizie arrivano da perche.monitoraggio() con solo nome e ora: manca il previsto (consenso) e l'uscito.
Qui si controlla se l'endpoint economic-events (abbonamento gia' pagato) li fornisce, per quali paesi, e quanto futuro.

COSA SCRIVE (ramo pubblico "prova-eodhd3", file calendario_prova.json): SOLO metadati - codice http, righe, NOMI dei
campi, date min/max, quante righe hanno previsto / uscito / precedente, conteggio per paese e i tipi piu' frequenti.
Nessun valore numerico di terzi. La chiave arriva solo dall'ambiente (EODHD_API_KEY): mai stampata, mai salvata.
"""
import collections
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

KEY = os.environ.get("EODHD_API_KEY", "")
if not KEY:
    raise SystemExit("manca il secret EODHD_API_KEY")


def get(path, par):
    """(codice http, json o None). Nessun URL nei log: contiene la chiave."""
    q = dict(par)
    q["api_token"] = KEY
    q["fmt"] = "json"
    url = "https://eodhd.com/api/" + path + "?" + urllib.parse.urlencode(q)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "edgevalor/prova-calendario"})
        with urllib.request.urlopen(req, timeout=120) as r:
            raw = r.read()
            try:
                return r.status, json.loads(raw)
            except ValueError:
                return r.status, None
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:
        return type(e).__name__, None


def forma(js):
    """Solo la forma: righe, campi, date, quante righe hanno i valori, paesi e tipi piu' frequenti."""
    if not isinstance(js, list):
        return {"tipo": type(js).__name__, "chiavi": sorted(js)[:20] if isinstance(js, dict) else None}
    out = {"righe": len(js)}
    if not js or not isinstance(js[0], dict):
        return out
    out["campi"] = sorted(js[0])[:40]
    d = [str(r.get("date", ""))[:16] for r in js if r.get("date")]
    if d:
        out["date"] = [min(d), max(d)]
    for k in ("estimate", "actual", "previous", "change", "change_percentage", "importance", "impact"):
        if k in js[0]:
            out["con_" + k] = sum(1 for r in js if r.get(k) not in (None, ""))
    out["paesi"] = dict(collections.Counter(str(r.get("country")) for r in js).most_common(15))
    out["tipi"] = [t for t, _ in collections.Counter(str(r.get("type")) for r in js).most_common(25)]
    out["periodi"] = [t for t, _ in collections.Counter(str(r.get("period")) for r in js).most_common(8)]
    return out


def main():
    oggi = date.today()
    f = lambda g: (oggi + timedelta(days=g)).isoformat()
    PROVE = [
        ("passato_7g", {"from": f(-7), "to": f(0), "limit": "1000"}),
        ("futuro_14g", {"from": f(1), "to": f(14), "limit": "1000"}),
        ("futuro_45g", {"from": f(15), "to": f(45), "limit": "1000"}),
        ("usa_30g", {"from": f(-30), "to": f(0), "country": "US", "limit": "1000"}),
        ("euro_30g", {"from": f(-30), "to": f(0), "country": "EU", "limit": "1000"}),
        ("uk_30g", {"from": f(-30), "to": f(0), "country": "GB", "limit": "1000"}),
        ("giappone_30g", {"from": f(-30), "to": f(0), "country": "JP", "limit": "1000"}),
        ("storico_2015", {"from": "2015-06-01", "to": "2015-06-30", "limit": "1000"}),
        ("storico_2020", {"from": "2020-06-01", "to": "2020-06-30", "limit": "1000"}),
    ]
    out = {"quando": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()), "prove": {}}
    for nome, par in PROVE:
        c, js = get("economic-events", par)
        out["prove"][nome] = {"http": c, "forma": forma(js)}
        print(f"{nome:14s} {c}")
        time.sleep(1)
    json.dump(out, open("calendario_prova.json", "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()

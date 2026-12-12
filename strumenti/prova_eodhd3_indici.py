# -*- coding: utf-8 -*-
"""
prova_eodhd3.py - v9.370 PROVA: ELENCHI COMPLETI DEGLI INDICI CON I SETTORI (Ya, 12/12/2026: "bisogna allargare i
listini di Eurozona, Regno Unito, Canada e Australia: tutti i dati dei loro panieri, come per gli Stati Uniti").
Lanciato a mano dal workflow prova-eodhd3.yml (Actions -> Prova EODHD 3). La versione precedente (drawdown delle
crypto) e' in prova_eodhd3_crypto.py.

COSA FA: per ogni indice candidato chiede alla fonte dei prezzi l'elenco dei componenti e scrive, nel ramo
"prova-eodhd3", il file indici_componenti.json con: risposta (codice HTTP o errore), numero di titoli, titoli per
settore, borse dei titoli, quanti senza settore e i primi 5 titoli come esempio. Nessun prezzo.
Serve a decidere DA DOVE prendere i listini allargati senza indovinare. Chiave solo dall'ambiente, mai stampata.
"""
import collections
import json
import os
import time
import urllib.error
import urllib.request

CANDIDATI = {
    "Regno Unito": ["FTSE.INDX", "FTMC.INDX", "FTLC.INDX", "NMX.INDX", "FTAS.INDX"],
    "Canada": ["GSPTSE.INDX", "TX60.INDX", "SPTSX.INDX"],
    "Australia": ["AXJO.INDX", "AXKO.INDX", "AORD.INDX", "AXAT.INDX"],
    "Eurozona": ["SXXE.INDX", "STOXX.INDX", "SXXP.INDX", "STOXX50E.INDX", "FCHI.INDX", "SBF120.INDX", "IBEX.INDX",
                 "AEX.INDX", "GDAXI.INDX", "MDAXI.INDX", "SDAXI.INDX", "FTSEMIB.INDX", "ITLMS.INDX", "BFX.INDX",
                 "N100.INDX", "OMXH25.INDX", "PSI20.INDX", "ATX.INDX", "ISEQ.INDX"],
    "USA (controllo)": ["GSPC.INDX"],
}
URL = "https://eodhd.com/api/fundamentals/{c}?api_token={k}&fmt=json&filter=Components"


def chiedi(codice, chiave):
    try:
        with urllib.request.urlopen(URL.format(c=codice, k=chiave), timeout=60) as r:
            dati = json.loads(r.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as e:
        return {"risposta": "HTTP %d" % e.code}
    except Exception as e:                               # noqa: BLE001
        return {"risposta": type(e).__name__}
    righe = list(dati.values()) if isinstance(dati, dict) else (dati if isinstance(dati, list) else [])
    righe = [x for x in righe if isinstance(x, dict) and x.get("Code")]
    if not righe:
        return {"risposta": "vuoto", "tipo": type(dati).__name__, "testo": str(dati)[:120]}
    sett = collections.Counter((x.get("Sector") or "").strip() or "(senza settore)" for x in righe)
    borse = collections.Counter(x.get("Exchange") or "?" for x in righe)
    return {"risposta": "ok", "titoli": len(righe), "settori": dict(sett.most_common()), "borse": dict(borse.most_common()),
            "senza_settore": sett.get("(senza settore)", 0), "campi": sorted(righe[0].keys()),
            "esempi": [{k: x.get(k) for k in ("Code", "Exchange", "Name", "Sector", "Industry")} for x in righe[:5]]}


def main():
    chiave = os.environ.get("EODHD_API_KEY")
    if not chiave:
        print("manca EODHD_API_KEY")
        return
    out = {}
    for area, codici in CANDIDATI.items():
        for c in codici:
            out.setdefault(area, {})[c] = chiedi(c, chiave)
            r = out[area][c]
            print(area, c, r.get("risposta"), r.get("titoli", ""), "senza settore:", r.get("senza_settore", ""))
            time.sleep(0.4)
    with open("indici_componenti.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()

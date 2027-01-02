# -*- coding: utf-8 -*-
"""
rettificate.py - v9.801 PREZZI CON CEDOLE E DIVIDENDI COMPRESI per gli ETF del terminale (ispezione del 01/01/2027).

PERCHE'  le candele del grafico sono prezzi puri: il Treasury lungo (TLT) sembrava perdere l'11,1% l'anno, con le cedole -8,1%; gli emergenti +1,4%
         contro +3,8%. Un rendimento senza cedole non e' il rendimento di chi li ha tenuti. I portafogli usano gia' le serie rettificate.
DA DOVE  <storico>/yahoo/<TICKER>.csv: chiusure rettificate (data,valore), le stesse dei portafogli. Nessun download qui.
FILE     <sito>/rett/<TICKER>.json  {"d0": prima data, "g": [giorni dal precedente], "p": [chiusure rettificate]}  ~60-100 KB, chiesto solo quando serve.
CHI LI USA  web/js/01_base.js ebRett(ticker) -> scheda Volatilita' e rischio (13d), Agente (60/40, misture di portafoglio).
DEBUG    python -m cot_radar.rettificate <cartella storico> <cartella uscita>
"""
import csv
import json
import os
import sys
from datetime import date

from .log import log
from .paesi import ETF as ETF_PAESI

TITOLI = ("SPY", "QQQ", "DIA", "IWM", "EFA", "EEM", "IEF", "TLT", "SHY", "XLK", "XLC", "XLY", "XLF", "XLI", "XLE", "XLB", "XLV", "XLP", "XLU", "XLRE")
# v9.806 le borse nazionali (ETF MSCI in dollari, gli stessi della scheda Paesi) e i metalli con storia piu' lunga delle candele: l'Agente diceva
#   "per l'India e per l'immobiliare non abbiamo una serie", mentre le serie erano gia' in archivio (giro dal vivo 51)
TITOLI += tuple(sorted(t for t in set(ETF_PAESI.values()) if t not in TITOLI and not t.startswith("^"))) + ("PPLT", "GLD", "SLV")
DAL = "2000-01-01"


def leggi(percorso):
    """[(data, valore)] in ordine, senza righe vuote o valori non positivi."""
    with open(percorso, encoding="utf-8") as f:
        r = [(x[0], float(x[1])) for x in csv.reader(f) if len(x) > 1 and x[0][:2] in ("19", "20") and x[1]]
    return sorted((d, v) for d, v in r if v > 0 and d >= DAL)


def compatta(pts):
    """{"d0", "g", "p"} da [(data, valore)]."""
    g, prec = [], None
    for d, _ in pts:
        q = date.fromisoformat(d)
        g.append((q - prec).days if prec else 0)
        prec = q
    return {"d0": pts[0][0], "g": g, "p": [float(f"{v:.6g}") for _, v in pts]}


def scrivi(storico, uscita):
    """-> numero di file scritti. Un titolo che manca si salta: chi lo chiede resta sul prezzo puro e lo dice."""
    fatti = 0
    os.makedirs(uscita, exist_ok=True)
    for t in TITOLI:
        f = os.path.join(storico, "yahoo", t + ".csv")
        try:
            pts = leggi(f)
            if len(pts) < 250:
                raise ValueError("serie corta")
            with open(os.path.join(uscita, t + ".json"), "w", encoding="utf-8") as fh:
                json.dump(compatta(pts), fh, separators=(",", ":"))
            fatti += 1
        except (OSError, ValueError) as e:
            log.warning("serie rettificata di %s non scritta (%s)", t, type(e).__name__)
    log.info("serie con cedole e dividendi: %d su %d", fatti, len(TITOLI))
    return fatti


if __name__ == "__main__":
    print(scrivi(sys.argv[1], sys.argv[2]))

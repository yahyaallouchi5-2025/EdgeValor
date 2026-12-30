# -*- coding: utf-8 -*-
"""
studi/strategie/costi_orizzonte.py - v9.700 QUANTO PESANO I COSTI SU UN'ORA, UN GIORNO, UNA SETTIMANA.

A chi ha poco tempo l'agente dice perche' conviene lo swing e non l'intraday: con un numero, non con un'opinione.
MISURA: escursione media (massimo - minimo, in % del prezzo) delle candele di 1 ora, 1 giorno e 1 settimana negli ultimi 2 anni; il costo di
  un'operazione (andata e ritorno, lo stesso usato nelle prove del laboratorio, COSTO in web/agente/3g_laboratorio.js) diviso l'escursione.
DATI: candele orarie vere del ramo "orari" (<simbolo>.csv.gz).   USO: python costi_orizzonte.py <cartella> <uscita .json>
"""
import csv
import datetime as dt
import gzip
import json
import os
import sys

M = (("EURUSD.FOREX", "EUR/USD", "EUR/USD", .02), ("SPY.US", "S&P 500", "S&P 500", .04), ("GLD.US", "Oro", "Gold", .04),
     ("BTC-USD.CC", "Bitcoin", "Bitcoin", .15))
out = []
for sym, it, en, costo in M:
    X = []
    with gzip.open(os.path.join(sys.argv[1], sym + ".csv.gz"), "rt") as f:
        for r in csv.reader(f):
            try:
                X.append((int(float(r[0])), float(r[2]), float(r[3]), float(r[4])))
            except ValueError:
                pass
    X = [x for x in X if x[0] >= X[-1][0] - 2 * 365 * 86400]
    S = {"o": [(x[1], x[2], x[3]) for x in X], "g": {}, "s": {}}
    for t, h, l, c in X:
        d = dt.datetime.fromtimestamp(t, dt.timezone.utc).date()
        for k, z in (("g", d), ("s", d.isocalendar()[:2])):
            a = S[k].get(z)
            S[k][z] = (max(a[0], h), min(a[1], l), c) if a else (h, l, c)
    esc = [sum((h - l) / c for h, l, c in v) / len(v) * 100 for v in (S["o"], list(S["g"].values()), list(S["s"].values()))]
    out.append([it, en, costo] + [round(100 * costo / e, 1) for e in esc])
    print(it, [round(e, 2) for e in esc], out[-1])
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False)

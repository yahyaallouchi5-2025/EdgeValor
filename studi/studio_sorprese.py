# -*- coding: utf-8 -*-
"""
studio_sorprese.py - DOPO UNA SORPRESA NELLE NOTIZIE, IL PREZZO CONTINUA NELLA SUA DIREZIONE? (Ya, 02/12/2026)
Ya: "prendi le stime registrate da EODHD e la differenza attesa per ogni notizia nel passato; serve quantita' di trade
per strumento". Domanda pratica per lo swing: chi entra DOPO l'uscita (anche dopo il lavoro) ha un vantaggio?

REGOLE FISSATE PRIMA DI GUARDARE I RISULTATI
  Notizie: archivio storico/calendario_eco.json (EODHD economic-events, dal 2020): previsto e uscito.
  Sorpresa = uscito - previsto, in unita' tipiche: diviso la mediana delle sorprese assolute di quel tipo e paese.
        Disoccupazione e richieste di sussidi: segno invertito (piu' alta = notizia cattiva per la valuta).
        Si tengono solo le sorprese chiare: |z| >= 1. Tassi esclusi (le decisioni si leggono dal comunicato, non dal numero).
  Direzione attesa: sorpresa positiva = valuta del paese piu' forte. Coppia XXXYYY: +1 se il paese e' XXX, -1 se YYY.
        Oro (XAUUSD) per le notizie USA: dollaro piu' forte = oro piu' debole.
  Ingresso: chiusura della candela oraria che inizia 1 ora dopo l'uscita (+1h) oppure 6 ore dopo (+6h, "dopo il lavoro").
  Risultato: variazione % dal prezzo d'ingresso a +1 giorno e a +5 giorni (24 e 120 ore di candele), nel verso atteso.
  Si misura: media, % positive, t statistico. Periodi separati 2020-2023 e 2024-2026.
  Costi: spread non sottratti (si dicono a parte: un movimento medio sotto 0,05% non e' sfruttabile).
USO: python3 studio_sorprese.py calendario_eco.json <cartella csv.gz orari>
"""
import csv
import gzip
import json
import math
import os
import sys
from bisect import bisect_left
from collections import defaultdict
from datetime import datetime, timezone

CAL, CART = sys.argv[1], sys.argv[2]
VALUTA = {"US": "USD", "EU": "EUR", "GB": "GBP", "JP": "JPY", "CA": "CAD", "AU": "AUD", "CH": "CHF", "NZ": "NZD"}
STRUMENTI = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "EURJPY", "GBPJPY", "EURGBP",
             "AUDJPY", "XAUUSD"]
INVERTITI = ("Disoc.", "Sussidi")
INGRESSI = (1, 6)
ORIZZONTI = (24, 120)


def leggi_orari(sym):
    f = os.path.join(CART, sym + ".FOREX.csv.gz")
    ts, c = [], []
    with gzip.open(f, "rt") as fh:
        for r in csv.DictReader(fh):
            ts.append(int(r["ts"]))
            c.append(float(r["c"]))
    return ts, c


def main():
    d = json.load(open(CAL))
    righe = [r for r in d["ev"].values() if r[5] is not None and r[6] is not None and r[2] != "tassi"]
    # sorpresa tipica per (paese, tipo)
    per = defaultdict(list)
    for r in righe:
        per[(r[1], r[3])].append(abs(r[6] - r[5]))
    tip = {k: sorted(v)[len(v) // 2] for k, v in per.items() if len(v) >= 20 and sorted(v)[len(v) // 2] > 0}
    ev = []
    for r in righe:
        k = (r[1], r[3])
        if k not in tip or r[1] not in VALUTA:
            continue
        z = (r[6] - r[5]) / tip[k]
        if any(r[3].startswith(x) for x in INVERTITI):
            z = -z
        if abs(z) < 1:
            continue
        t = int(datetime.strptime(r[0], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc).timestamp())
        ev.append((t, VALUTA[r[1]], 1 if z > 0 else -1, r[1] + " " + r[3]))
    print(f"Sorprese chiare (|z|>=1, tassi esclusi): {len(ev)} su {len(righe)} notizie con previsto e uscito\n")
    ris = defaultdict(list)          # (strumento, ingresso, orizzonte, periodo) -> rendimenti % nel verso atteso
    for sym in STRUMENTI:
        try:
            ts, c = leggi_orari(sym)
        except OSError:
            continue
        base, quota = sym[:3], sym[3:]
        for t, val, s, nome in ev:
            if val == base:
                verso = s
            elif val == quota:
                verso = -s
            else:
                continue
            ora = t - t % 3600
            i0 = bisect_left(ts, ora)
            if i0 >= len(ts) or ts[i0] - ora > 3 * 3600:
                continue
            anno = datetime.fromtimestamp(t, timezone.utc).year
            periodo = "2020-23" if anno <= 2023 else "2024-26"
            for e in INGRESSI:
                ie = i0 + e
                for h in ORIZZONTI:
                    iu = ie + h
                    if iu >= len(c):
                        continue
                    r = (c[iu] / c[ie] - 1) * 100 * verso
                    ris[(sym, e, h, periodo)].append(r)
                    ris[("TUTTI", e, h, periodo)].append(r)

    def riga(v):
        n = len(v)
        m = sum(v) / n
        sd = math.sqrt(sum((x - m) ** 2 for x in v) / (n - 1)) if n > 1 else 0
        return n, m, sum(1 for x in v if x > 0) / n * 100, (m / (sd / math.sqrt(n)) if sd else 0)

    print("strumento  ingresso  orizzonte   periodo   n     media%   positive%   t")
    for (sym, e, h, p), v in sorted(ris.items(), key=lambda x: (x[0][0] != "TUTTI", x[0])):
        if len(v) < 30:
            continue
        n, m, pos, t = riga(v)
        print(f"{sym:9s}  +{e}h       +{h // 24}g        {p}   {n:5d}  {m:+7.3f}   {pos:5.1f}     {t:+5.2f}")


if __name__ == "__main__":
    main()

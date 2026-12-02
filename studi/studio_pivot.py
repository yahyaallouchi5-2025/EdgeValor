# -*- coding: utf-8 -*-
"""
studio_pivot.py - I LIVELLI CHIAVE (PIVOT) VENGONO RISPETTATI PIU' DEL CASO? (Ya, 02/12/2026)
Ya: "dove stanno i livelli chiave? anche solo un buon 50-70% rispettati, qualcosa di pivot che tiriamo noi".

REGOLE FISSATE PRIMA DI GUARDARE I RISULTATI
  Dati: candele orarie EODHD (archivio "orari"), UTC. Giorno di borsa: forex e oro chiudono alle 22:00 UTC
        (chiusura di New York), indici e crypto alle 00:00 UTC.
  Livelli del giorno (pivot classici, dal giorno prima H, L, C):
        P = (H+L+C)/3, R1 = 2P-L, S1 = 2P-H, R2 = P+(H-L), S2 = P-(H-L).
  Tocco: la prima candela oraria del giorno il cui intervallo comprende il livello (la prima ora del giorno e' esclusa
        se il livello e' gia' dentro all'apertura: non e' un "arrivo" sul livello).
  Rispettato: dopo il tocco, il prezzo si allontana dal livello di 0,3 x ATR giornaliero (14 gg) TORNANDO da dove era
        venuto prima di superarlo dello stesso 0,3 x ATR; entro la fine del giorno. Se nessuna delle due: non contato.
        Si usano le chiusure orarie (niente sguardi dentro la candela).
  CONFRONTO CON IL CASO (la percentuale da sola non dice nulla: anche un livello qualsiasi "tiene" spesso):
        per ogni livello vero, 3 livelli di controllo alla stessa distanza dall'apertura moltiplicata per 0,7 / 0,85 / 1,15
        (stesso lato), con le stesse regole. Vantaggio = % rispettati veri - % controllo.
  Periodi: costruzione fino al 2018, verifica dal 2019. Si tiene solo cio' che ha un vantaggio >= 3 punti in ENTRAMBI
        e su almeno 2/3 degli strumenti.
USO: python3 studio_pivot.py <cartella con i .csv.gz orari>
"""
import csv
import gzip
import os
import random
import sys
from collections import defaultdict
from datetime import datetime, timezone

CART = sys.argv[1] if len(sys.argv) > 1 else "dati_orari"
SIMBOLI = {
    "EURUSD.FOREX": 22, "GBPUSD.FOREX": 22, "USDJPY.FOREX": 22, "AUDUSD.FOREX": 22, "USDCAD.FOREX": 22,
    "USDCHF.FOREX": 22, "NZDUSD.FOREX": 22, "EURJPY.FOREX": 22, "XAUUSD.FOREX": 22,
    "GSPC.INDX": 0, "NDX.INDX": 0, "GDAXI.INDX": 0, "BTC-USD.CC": 0, "ETH-USD.CC": 0,
}
K = 0.3                     # soglia in ATR giornalieri
CONTROLLI = (0.7, 0.85, 1.15)
NOMI = ["P", "R1", "S1", "R2", "S2"]


def leggi(f):
    out = []
    with gzip.open(f, "rt") as fh:
        for r in csv.DictReader(fh):
            out.append((int(r["ts"]), float(r["o"]), float(r["h"]), float(r["l"]), float(r["c"])))
    return out


def giorni(barre, ora_chiusura):
    """Raggruppa le ore per giorno di borsa (il giorno inizia all'ora di chiusura UTC)."""
    g = defaultdict(list)
    for b in barre:
        k = (b[0] - ora_chiusura * 3600) // 86400
        g[k].append(b)
    return [g[k] for k in sorted(g) if len(g[k]) >= 6]


def esito(ore, livello, apertura, soglia):
    """+1 rispettato, -1 superato, 0 nulla/non toccato. Livello sopra o sotto l'apertura."""
    sopra = livello > apertura
    toccato = None
    for i, (_, o, h, l, c) in enumerate(ore):
        if toccato is None:
            if l <= livello <= h:
                if i == 0 and (o >= livello if sopra else o <= livello):
                    return 0                         # gia' oltre all'apertura: non e' un arrivo
                toccato = i
            else:
                continue
        # dal tocco in poi, chiusure orarie
        if sopra:
            if c <= livello - soglia:
                return 1
            if c >= livello + soglia:
                return -1
        else:
            if c >= livello + soglia:
                return 1
            if c <= livello - soglia:
                return -1
    return 0


def main():
    tot = defaultdict(lambda: [0, 0, 0, 0])          # (sym, periodo, livello) -> [rispettati, superati, ctrl risp, ctrl sup]
    for sym, ch in SIMBOLI.items():
        f = os.path.join(CART, sym + ".csv.gz")
        if not os.path.exists(f):
            continue
        G = giorni(leggi(f), ch)
        atr = None
        for j in range(1, len(G)):
            p = G[j - 1]
            H, L, C = max(b[2] for b in p), min(b[3] for b in p), p[-1][4]
            tr = H - L if j == 1 else max(H - L, abs(H - G[j - 2][-1][4]), abs(L - G[j - 2][-1][4]))
            atr = tr if atr is None else (atr * 13 + tr) / 14
            if j < 20:
                continue
            P = (H + L + C) / 3
            liv = {"P": P, "R1": 2 * P - L, "S1": 2 * P - H, "R2": P + (H - L), "S2": P - (H - L)}
            ore = G[j]
            ap = ore[0][1]
            anno = datetime.fromtimestamp(ore[0][0], timezone.utc).year
            per = "fino 2018" if anno <= 2018 else "dal 2019"
            s = K * atr
            for n, x in liv.items():
                if abs(x - ap) < 1e-12:
                    continue
                e = esito(ore, x, ap, s)
                t = tot[(sym, per, n)]
                if e == 1:
                    t[0] += 1
                elif e == -1:
                    t[1] += 1
                for m in CONTROLLI:
                    ec = esito(ore, ap + (x - ap) * m, ap, s)
                    if ec == 1:
                        t[2] += 1
                    elif ec == -1:
                        t[3] += 1
    # riepilogo
    print("Strumento        periodo     liv  tocchi  rispettati  controllo  vantaggio")
    agg = defaultdict(list)
    for (sym, per, n), (r, sp, cr, cs) in sorted(tot.items()):
        if r + sp < 50 or cr + cs < 50:
            continue
        pr, pc_ = r / (r + sp), cr / (cr + cs)
        agg[(per, n)].append((sym, pr - pc_))
        print(f"{sym:16s} {per:10s} {n:3s} {r+sp:6d}   {pr*100:5.1f}%     {pc_*100:5.1f}%   {(pr-pc_)*100:+5.1f}")
    print("\nSINTESI per livello: vantaggio medio sugli strumenti e quota di strumenti con vantaggio >= 3 punti")
    for n in NOMI:
        riga = []
        for per in ("fino 2018", "dal 2019"):
            v = agg.get((per, n), [])
            if v:
                riga.append(f"{per}: medio {sum(x for _, x in v)/len(v)*100:+5.1f}  ok {sum(1 for _, x in v if x >= .03)}/{len(v)}")
        print(f"  {n:3s} " + " | ".join(riga))


if __name__ == "__main__":
    random.seed(1)
    main()

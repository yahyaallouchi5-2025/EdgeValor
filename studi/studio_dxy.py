# -*- coding: utf-8 -*-
"""
studio_dxy.py - IL DOLLARO (DXY) DA' UN VANTAGGIO SU ORO, BITCOIN E ALTRI MERCATI? (Ya, 03/12/2026)
Ya: "voglio studiare l'indicatore DXY per trarne un edge su oro, Bitcoin e altri asset: estensione in % e correlazioni".

REGOLE FISSATE PRIMA DI GUARDARE I RISULTATI
  DXY SINTETICO: formula ufficiale ICE con 5 dei 6 cambi (manca la corona svedese, peso 4,2%; pesi rinormalizzati):
        DXY ~ EURUSD^-0,576 x USDJPY^0,136 x GBPUSD^-0,119 x USDCAD^0,091 x USDCHF^0,036  (dal 2009, candele orarie EODHD)
  Chiusure giornaliere: ultima candela oraria di ogni giorno UTC. Mercati: GLD (oro), SLV (argento), BTC, ETH, SPY,
        TLT (Treasury 20+ anni), USO (petrolio), EURUSD (controllo: e' quasi l'opposto del DXY, deve uscire ovvio).
  1) ESTENSIONE = distanza % del DXY dalla sua media a 50 giorni. ESTREMO = sopra il 90esimo o sotto il 10mo percentile
     delle 500 sedute PRECEDENTI (niente sguardi nel futuro). Evento = primo giorno di estremo; poi 20 sedute di pausa
     (eventi non sovrapposti). Risultato: rendimento del mercato a 5 e 20 sedute dopo la chiusura dell'evento, contro il
     rendimento medio di 5/20 sedute di TUTTI i giorni (il "caso"). Vantaggio = differenza.
  2) CORRELAZIONE a 60 sedute dei rendimenti giornalieri DXY / mercato: media per anno e valore di oggi.
  Periodi: 2010-2017 e 2018-2026. Un vantaggio conta solo se ha lo STESSO segno nei due periodi, almeno 15 eventi per
  periodo e differenza a 20 sedute di almeno 1 punto (costi e spread esclusi).
USO: python3 studio_dxy.py <cartella con i .csv.gz orari>
"""
import csv
import gzip
import math
import os
import sys
from datetime import datetime, timezone

CART = sys.argv[1] if len(sys.argv) > 1 else "dati_orari"
PESI = {"EURUSD": -0.576, "USDJPY": 0.136, "GBPUSD": -0.119, "USDCAD": 0.091, "USDCHF": 0.036}
MERCATI = {"Oro (GLD)": "GLD.US", "Argento (SLV)": "SLV.US", "Bitcoin": "BTC-USD.CC", "Ether": "ETH-USD.CC",
           "S&P 500 (SPY)": "SPY.US", "Treasury 20+ (TLT)": "TLT.US", "Petrolio (USO)": "USO.US", "EUR/USD": "EURUSD.FOREX"}


def giornaliere(sym):
    """{data UTC: chiusura} dall'ultima candela oraria di ogni giorno."""
    out = {}
    with gzip.open(os.path.join(CART, sym + ".csv.gz"), "rt") as fh:
        for r in csv.DictReader(fh):
            out[datetime.fromtimestamp(int(r["ts"]), timezone.utc).strftime("%Y-%m-%d")] = float(r["c"])
    return out


def media(v):
    return sum(v) / len(v) if v else float("nan")


def tstat(v, m0):
    if len(v) < 3:
        return float("nan")
    m = media(v)
    sd = math.sqrt(sum((x - m) ** 2 for x in v) / (len(v) - 1))
    return (m - m0) / (sd / math.sqrt(len(v))) if sd else float("nan")


def main():
    fx = {k: giornaliere(k + ".FOREX") for k in PESI}
    giorni = sorted(set.intersection(*(set(v) for v in fx.values())))
    tot = sum(abs(w) for w in PESI.values())
    dxy = {g: math.exp(sum(w / tot * 0.995 * math.log(fx[k][g]) for k, w in PESI.items())) for g in giorni}
    # (il fattore di scala non conta: si guardano solo variazioni e distanze %)
    G = [g for g in giorni if g >= "2010-01-01" and datetime.strptime(g, "%Y-%m-%d").weekday() < 5]
    D = [dxy[g] for g in G]
    est = [None] * len(G)
    for i in range(50, len(G)):
        est[i] = (D[i] / (sum(D[i - 50:i]) / 50) - 1) * 100
    print("DXY sintetico: %d sedute dal %s al %s; estensione oggi %+.2f%%" % (len(G), G[0], G[-1], est[-1]))
    # eventi: estremi rispetto alle 500 sedute precedenti, con 20 sedute di pausa
    ev, pausa = [], -999
    for i in range(550, len(G)):
        storia = sorted(x for x in est[i - 500:i] if x is not None)
        alto, basso = storia[int(len(storia) * .9)], storia[int(len(storia) * .1)]
        if i - pausa < 20:
            continue
        if est[i] >= alto:
            ev.append((i, "alto")); pausa = i
        elif est[i] <= basso:
            ev.append((i, "basso")); pausa = i
    print("Eventi: %d dollaro esteso in ALTO, %d in BASSO\n" % (sum(1 for e in ev if e[1] == "alto"),
                                                             sum(1 for e in ev if e[1] == "basso")))
    print("%-20s %-6s %-9s %5s %9s %9s %7s %9s" % ("mercato", "DXY", "periodo", "n", "media20%", "caso20%", "t", "media5%"))
    for nome, sym in MERCATI.items():
        try:
            px = giornaliere(sym)
        except OSError:
            continue
        P = [px.get(g) for g in G]
        def rend(i, h):
            if i + h >= len(G) or P[i] is None or P[i + h] is None:
                return None
            return (P[i + h] / P[i] - 1) * 100
        for lato in ("alto", "basso"):
            for per, (a, b) in (("2010-17", ("2010", "2017-12-31")), ("2018-26", ("2018", "2026-12-31"))):
                idx = [i for i, l in ev if l == lato and a <= G[i] <= b]
                r20 = [x for x in (rend(i, 20) for i in idx) if x is not None]
                r5 = [x for x in (rend(i, 5) for i in idx) if x is not None]
                tutti = [x for x in (rend(i, 20) for i in range(len(G)) if a <= G[i] <= b) if x is not None]
                if len(r20) < 5:
                    continue
                print("%-20s %-6s %-9s %5d %+9.2f %+9.2f %+7.2f %+9.2f" % (nome, lato, per, len(r20), media(r20), media(tutti),
                                                                       tstat(r20, media(tutti)), media(r5)))
    # correlazioni a 60 sedute
    print("\nCORRELAZIONE a 60 sedute con il DXY (rendimenti giornalieri): media per anno e oggi")
    rd = [None] + [D[i] / D[i - 1] - 1 for i in range(1, len(G))]
    for nome, sym in MERCATI.items():
        try:
            px = giornaliere(sym)
        except OSError:
            continue
        P = [px.get(g) for g in G]
        rm = [None] + [(P[i] / P[i - 1] - 1) if P[i] and P[i - 1] else None for i in range(1, len(G))]
        per_anno, ultimo = {}, None
        for i in range(60, len(G)):
            cp = [(rd[j], rm[j]) for j in range(i - 59, i + 1) if rd[j] is not None and rm[j] is not None]
            if len(cp) < 40:
                continue
            mx, my = media([x for x, _ in cp]), media([y for _, y in cp])
            sx = math.sqrt(sum((x - mx) ** 2 for x, _ in cp)); sy = math.sqrt(sum((y - my) ** 2 for _, y in cp))
            c = sum((x - mx) * (y - my) for x, y in cp) / (sx * sy) if sx and sy else 0
            per_anno.setdefault(G[i][:4], []).append(c); ultimo = c
        print("%-20s oggi %+.2f | " % (nome, ultimo if ultimo is not None else float("nan"))
              + " ".join("%s %+.2f" % (a, media(v)) for a, v in sorted(per_anno.items())))


if __name__ == "__main__":
    main()

# -*- coding: utf-8 -*-
"""XTRACKERS (fondo monetario che segue la BCE) O CONTO NON VINCOLATO? Chiesto da Ya il 02/01/2027. Regole fissate prima dei risultati.

DATI (BCE, data-api.ecb.europa.eu, CSV nella cartella indicata):
  EONIA (EON.D.EONIA_TO.RATE) fino a settembre 2019, poi ESTR (EST.B.EU000A2X2A25.WT) + 8,5 punti base = indice dell'ETF
  conto: tasso medio dei conti non vincolati delle famiglie italiane (MIR.M.IT.B.L21.A.R.A.2250.EUR.N); tasso BCE sui depositi; IPCA Italia
MISURA (uguale per tutti gli anni, con le tasse di OGGI): guadagno tassato al 26%; fondo: costo 0,10% l'anno, bollo 0,2% l'anno, 1 euro di commissione
  e 0,01% di spread a ogni acquisto e vendita, tassa pagata alla vendita, nessuna tassa sulle perdite; conto: bollo 34,20 euro l'anno sopra 5.000 euro.
REGOLA DA PROVARE: ogni inizio mese si sta nel fondo se, al tasso di quel momento, rende al netto almeno 0,25 punti l'anno piu' del conto; altrimenti conto.
Uso: python3 studi/studio_liquidita_xeon_conto.py /tmp/liq"""
import csv
import sys
from datetime import date

C = sys.argv[1] if len(sys.argv) > 1 else "/tmp/liq"
TASSA, BOLLO_F, BOLLO_C, COSTO, COMM, SPREAD, SOGLIA = .26, .002, 34.20, .10, 1.0, .0001, .25


def serie(nome):
    with open(f"{C}/{nome}.csv", encoding="utf-8") as f:
        return {r["TIME_PERIOD"]: float(r["OBS_VALUE"]) for r in csv.DictReader(f) if r["OBS_VALUE"]}


eon, est, conto, dfr = serie("eoniab"), serie("estr"), serie("conto_it"), serie("dfr")
indice = {d: v for d, v in eon.items() if d < "2019-10-01"} | {d: v + .085 for d, v in est.items()}
p0, p1 = serie("ipca_it"), serie("ipca_it2")
k = p1["2025-12"] / p0["2025-12"]
prezzi = {m: v * k for m, v in p0.items()} | {m: v for m, v in p1.items() if m > "2025-12"}
MESI = [m for m in sorted(conto) if "2007-06" <= m]
GG = sorted(indice)


def mese_fondo(m):
    """(rendimento lordo del mese, tasso all'inizio del mese) del fondo, dopo il costo annuo"""
    dopo = f"{int(m[:4]) + (m[5:] == '12')}-{int(m[5:]) % 12 + 1:02d}"
    q = [d for d in GG if m <= d < dopo]
    f, fine = 1.0, date.fromisoformat(dopo + "-01")
    for i, d in enumerate(q):
        a = date.fromisoformat(m + "-01") if not i else date.fromisoformat(d)
        b = date.fromisoformat(q[i + 1]) if i + 1 < len(q) else fine
        f *= 1 + (indice[d] - COSTO) / 100 * (b - a).days / 365
    prima = [d for d in GG if d < m + "-01"][-1]
    return f - 1, indice[prima] - COSTO


F = {m: mese_fondo(m) for m in MESI}


def netto_atteso(m, cap):
    r = F[m][1]
    prima = MESI[max(0, MESI.index(m) - 2)]                    # il dato dei conti esce con circa due mesi di ritardo
    return r * (1 - TASSA if r > 0 else 1) - BOLLO_F * 100, conto[prima] * (1 - TASSA) - (BOLLO_C / cap * 100 if cap > 5000 else 0)


def prova(mesi, cap, scelta):
    """scelta(m) -> True = fondo. Ritorna il capitale finale, tutto sul conto e al netto delle tasse."""
    cassa, quote, carico, cambi, dove = cap, 0.0, 0.0, 0, False
    for m in mesi:
        v = scelta(m)
        if v and not dove:
            quote = (cassa - COMM) * (1 - SPREAD)
            carico, cassa, dove, cambi = cassa, 0.0, True, cambi + 1
        elif not v and dove:
            inc = quote * (1 - SPREAD) - COMM
            cassa, quote, dove, cambi = inc - max(0, inc - carico) * TASSA, 0.0, False, cambi + 1
        if dove:
            b = quote * BOLLO_F / 12
            quote = quote * (1 + F[m][0]) - b
        else:
            cassa += cassa * conto[m] / 1200 * (1 - TASSA) - (BOLLO_C / 12 if cassa > 5000 else 0)
    if dove:
        inc = quote * (1 - SPREAD) - COMM
        cassa = inc - max(0, inc - carico) * TASSA
    return cassa, cambi


def regola(cap):
    def s(m):
        a, b = netto_atteso(m, cap)
        return a - b >= SOGLIA
    return s


if __name__ == "__main__":
    print("mesi", MESI[0], MESI[-1], len(MESI))
    for cap in (5000, 10000, 50000):
        a, b, r = prova(MESI, cap, lambda m: True), prova(MESI, cap, lambda m: False), prova(MESI, cap, regola(cap))
        inf = prezzi[MESI[-1]] / prezzi["2007-05"]
        print(f"\nCAPITALE {cap}: fondo {a[0]:.0f}  conto {b[0]:.0f}  regola {r[0]:.0f} (cambi {r[1]})  per pareggiare i prezzi {cap * inf:.0f}")
        for n in (3, 12, 36, 60):
            W = [MESI[i:i + n] for i in range(len(MESI) - n + 1)]
            d = [(prova(w, cap, lambda m: True)[0] - prova(w, cap, lambda m: False)[0], w[0]) for w in W]
            vin = sum(x > 0 for x, _ in d)
            rg = [prova(w, cap, regola(cap))[0] - max(prova(w, cap, lambda m: True)[0], prova(w, cap, lambda m: False)[0]) for w in W]
            print(f"  {n:2d} mesi: fondo meglio {vin}/{len(W)} = {vin / len(W) * 100:.0f}%  media {sum(x for x, _ in d) / len(d):+.0f}  min {min(d)[0]:+.0f} ({min(d)[1]})  max {max(d)[0]:+.0f} ({max(d)[1]})  regola contro il migliore col senno di poi: media {sum(rg) / len(rg):+.0f} peggio {min(rg):+.0f}")
    print("\nPER ANNO (10.000): tasso BCE medio, conto medio, netto fondo, netto conto, inflazione Italia")
    for y in range(2008, 2027):
        M = [m for m in MESI if m[:4] == str(y)]
        x = [dfr[d] for d in dfr if d[:4] == str(y)]
        ult, pri = M[-1], f"{y - 1}-12"
        print(y, f"{sum(x) / len(x):5.2f} {sum(conto[m] for m in M) / len(M):5.2f} {prova(M, 1e4, lambda m: True)[0] - 1e4:+7.0f} {prova(M, 1e4, lambda m: False)[0] - 1e4:+7.0f} {(prezzi[ult] / prezzi[pri] - 1) * 100:5.1f}  {'(fino a ' + ult + ')' if len(M) < 12 else ''}")
    print("\nFASCE DI TASSO BCE a inizio finestra di 12 mesi (10.000): quante volte vince il fondo")
    for lo, hi in ((-9, 0), (0, .0001), (.0001, 1), (1, 2), (2, 9)):
        d = [prova(MESI[i:i + 12], 1e4, lambda m: True)[0] - prova(MESI[i:i + 12], 1e4, lambda m: False)[0] for i in range(len(MESI) - 11) if lo <= dfr[MESI[i] + "-01"] < hi]
        if d:
            print(f"  {lo}..{hi}: {sum(x > 0 for x in d)}/{len(d)}  media {sum(d) / len(d):+.0f}")
    print("\nCONTROLLO ETF VERO: 2021 stimato", round(100 * __import__("math").prod(1 + F[m][0] for m in MESI if m[:4] == "2021") - 100, 2), "(scheda: -0,59)  2022", round(100 * __import__("math").prod(1 + F[m][0] for m in MESI if m[:4] == "2022") - 100, 2), "(scheda: -0,03)")

# -*- coding: utf-8 -*-
"""
studio_leva_pac.py - ETF / certificati a leva 1,3-1,5x: PAC mensile contro somma unica (Ya, 02/12/2026)
Domanda di Ya: "quanto avrebbe sofferto un capitale investendo mensilmente (PAC) rispetto a comprare con 1000 euro
o piu' e lasciarli fermi", con ETF o certificati a leva 1,3-1,5.

REGOLE FISSATE PRIMA DI GUARDARE I RISULTATI
  Dati: mercato azionario USA, rendimento totale giornaliero (dividendi compresi), Ken French / CRSP 1926-2026;
        RF = buono del tesoro a 1 mese (costo del denaro).
  Prodotto a leva L (ribilanciato ogni giorno, come gli ETF e i certificati a leva fissa):
        r_L = L*r - (L-1)*(RF + 0,5%/anno di spread di finanziamento) - TER/252
        TER: 0,07% per 1x (ETF normale), 0,60% per i prodotti a leva.
        Se in un giorno r_L <= -100% il prodotto azzera (non succede con 1,3-1,5x nella storia, si verifica).
  Strategie con lo STESSO capitale totale C:
        Somma unica: C investito il primo giorno e lasciato fermo;
        PAC: C diviso in rate mensili uguali per tutto l'orizzonte (primo giorno di borsa del mese).
  Finestre: partenza ogni mese, orizzonti 10 e 20 anni. Misure: multiplo finale (valore/versato), rendimento annuo
        dei soldi (IRR), drawdown massimo del conto, peggior perdita sul versato, quota di finestre in perdita.
  Robustezza: tutto ripetuto su 1927-1975 e 1976-2026 separatamente.
  In dollari: per un investitore in euro si aggiunge il cambio (non modellato qui).
"""
import csv
import math
import sys
from datetime import date

F = sys.argv[1] if len(sys.argv) > 1 else "dati/F-F_Research_Data_Factors_daily.csv"
SPREAD, TER1, TERL = 0.005, 0.0007, 0.006
LEVE = [1.0, 1.3, 1.5, 2.0]


def leggi():
    g, r, rf = [], [], []
    with open(F) as fh:
        for row in csv.reader(fh):
            if len(row) < 5 or not row[0].strip().isdigit() or len(row[0].strip()) != 8:
                continue
            d = row[0].strip()
            g.append(date(int(d[:4]), int(d[4:6]), int(d[6:])))
            m, f = float(row[1]) / 100, float(row[4]) / 100
            r.append(m + f)
            rf.append(f)
    return g, r, rf


def serie(r, rf, L):
    ter = TER1 if L == 1 else TERL
    out, azz = [], False
    for x, f in zip(r, rf):
        y = L * x - (L - 1) * (f + SPREAD / 252) - ter / 252
        if y <= -1:
            azz = True
            y = -1
        out.append(y)
    return out, azz


def inizi_mese(g):
    idx, m = [], None
    for i, d in enumerate(g):
        if (d.year, d.month) != m:
            idx.append(i)
            m = (d.year, d.month)
    return idx


def irr(flussi):
    """flussi = [(anni dall'inizio, importo)] versamenti negativi, valore finale positivo. Bisezione."""
    def npv(t):
        return sum(c / (1 + t) ** a for a, c in flussi)
    lo, hi = -0.99, 1.0
    for _ in range(80):
        mid = (lo + hi) / 2
        if npv(mid) > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def simula(ry, g, mesi, i0, n_mesi, pac, C=1.0):
    """Ritorna (multiplo, irr, dd max del conto, peggior perdita sul versato)."""
    fine = mesi[i0 + n_mesi] if i0 + n_mesi < len(mesi) else None
    if fine is None:
        return None
    start = mesi[i0]
    rate = {mesi[i0 + k]: C / n_mesi for k in range(n_mesi)} if pac else {start: C}
    v, vers, picco, dd, peggio, flussi = 0.0, 0.0, 0.0, 0.0, 0.0, []
    for i in range(start, fine):
        if i in rate:
            v += rate[i]
            vers += rate[i]
            flussi.append(((g[i] - g[start]).days / 365.25, -rate[i]))
            picco = max(picco, v)
        v *= 1 + ry[i]
        picco = max(picco, v)
        if picco > 0:
            dd = min(dd, v / picco - 1)
        peggio = min(peggio, v / vers - 1)
    flussi.append(((g[fine] - g[start]).days / 365.25, v))
    return v / vers, irr(flussi), dd, peggio


def pct(xs, p):
    s = sorted(xs)
    return s[min(len(s) - 1, max(0, int(round(p * (len(s) - 1)))))]


def riassunto(ris):
    m = [x[0] for x in ris]
    return {"n": len(ris), "mult_med": pct(m, .5), "mult_p10": pct(m, .1), "irr_med": pct([x[1] for x in ris], .5),
            "irr_p10": pct([x[1] for x in ris], .1), "dd_med": pct([x[2] for x in ris], .5),
            "dd_peggio": min(x[2] for x in ris), "perdita_peggio": min(x[3] for x in ris),
            "in_perdita": sum(1 for x in m if x < 1) / len(m)}


def main():
    g, r, rf = leggi()
    mesi = inizi_mese(g)
    print(f"Dati: {g[0]} - {g[-1]}, {len(g)} giorni, {len(mesi)} mesi")
    S = {}
    for L in LEVE:
        S[L], azz = serie(r, rf, L)
        cagr = math.exp(sum(math.log1p(x) for x in S[L]) / (len(g) / 252)) - 1
        print(f"  leva {L:.1f}x: rendimento annuo composto 1926-2026 {cagr*100:5.2f}%  azzeramento: {azz}")
    periodi = {"1927-2026": (1927, 2026), "1927-1975": (1927, 1975), "1976-2026": (1976, 2026)}
    for anni in (10, 20):
        n = anni * 12
        print(f"\n=== Orizzonte {anni} anni ===")
        for nome, (a, b) in periodi.items():
            print(f"-- partenze {nome} (finestre che finiscono entro {b})")
            for L in LEVE:
                for pac in (False, True):
                    ris = []
                    for k in range(len(mesi) - n - 1):
                        d0 = g[mesi[k]]
                        dfine = g[mesi[k + n]]
                        if d0.year < a or dfine.year > b:
                            continue
                        x = simula(S[L], g, mesi, k, n, pac)
                        if x:
                            ris.append(x)
                    if not ris:
                        continue
                    R = riassunto(ris)
                    print(f"  {L:.1f}x {'PAC  ' if pac else 'UNICA'} n={R['n']:4d}  multiplo med {R['mult_med']:5.2f} (10% peggiori {R['mult_p10']:4.2f})"
                          f"  IRR med {R['irr_med']*100:5.1f}% (p10 {R['irr_p10']*100:5.1f}%)  DD conto med {R['dd_med']*100:5.0f}% peggio {R['dd_peggio']*100:4.0f}%"
                          f"  peggior perdita sul versato {R['perdita_peggio']*100:4.0f}%  finestre in perdita {R['in_perdita']*100:4.1f}%")
    # scenari storici: partenze precise, 10 anni, 1000 di capitale
    print("\n=== Scenari: 1.000 investiti (somma unica) contro 1.000 in 120 rate da 8,33 (PAC), 10 anni ===")
    for anno, mese in [(1929, 9), (1973, 1), (1987, 8), (2000, 3), (2007, 10), (2010, 1), (2016, 11)]:
        k = next(i for i, ix in enumerate(mesi) if g[ix].year == anno and g[ix].month == mese)
        riga = []
        for L in LEVE:
            u, p = simula(S[L], g, mesi, k, 120, False, 1000), simula(S[L], g, mesi, k, 120, True, 1000)
            if u and p:
                riga.append(f"{L:.1f}x unica {u[0]*1000:6.0f} (dd {u[2]*100:3.0f}%) PAC {p[0]*1000:6.0f} (dd {p[2]*100:3.0f}%)")
        print(f" {anno}-{mese:02d}: " + " | ".join(riga))


if __name__ == "__main__":
    main()

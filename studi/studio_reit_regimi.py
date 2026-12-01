# -*- coding: utf-8 -*-
"""Caso studio REIT (01/12/2026, Ya): QUANDO conveniva avere l'immobiliare quotato in portafoglio e quando no.
Mese per mese (fine mese), con le sole informazioni note in quel momento, si classifica il regime e si misura il
rendimento del MESE DOPO di REIT USA (VNQ), S&P 500 (SPY) e Treasury 10 anni (IEF). Rendimenti in dollari, dividendi inclusi.
Regimi: tassi a 10 anni in salita/discesa (variazione 6 mesi), inflazione USA alta/bassa (CPI annuo > 3%, dato del
mese prima), trend del REIT (prezzo sopra/sotto la media a 10 mesi), curva dei tassi (10 anni - 2 anni)."""
import csv, os, statistics as st
ST = os.environ.get("STORICO", "storico")
def leggi(f, yahoo=False):
    p = os.path.join(ST, "yahoo", f + ".csv") if yahoo else os.path.join(ST, f + ".csv")
    out = {}
    with open(p) as fh:
        r = csv.reader(fh); next(r)
        for x in r:
            if len(x) >= 2 and x[1] not in ("", "."):
                out[x[0]] = float(x[1])
    return out
def fine_mese(d):
    m = {}
    for k in sorted(d): m[k[:7]] = d[k]
    return m
P = {t: fine_mese(leggi(t, True)) for t in ("VNQ", "SPY", "IEF")}
T10, T2, CPI = fine_mese(leggi("DGS10")), fine_mese(leggi("DGS2")), fine_mese(leggi("CPIAUCSL"))
mesi = sorted(k for k in P["VNQ"] if k in P["SPY"] and k in P["IEF"] and k >= "2005-09")
def prec(m, n):
    y, mm = int(m[:4]), int(m[5:]) - n
    while mm < 1: y, mm = y - 1, mm + 12
    return f"{y}-{mm:02d}"
righe = []
for i in range(10, len(mesi) - 1):
    m, nx = mesi[i], mesi[i + 1]
    r = {t: P[t][nx] / P[t][m] - 1 for t in P}
    c1, c13 = CPI.get(prec(m, 1)), CPI.get(prec(m, 13))
    reg = {
        "tassi": None if prec(m, 6) not in T10 else ("in salita" if T10[m] - T10[prec(m, 6)] > 0.25 else "in discesa" if T10[m] - T10[prec(m, 6)] < -0.25 else "fermi"),
        "inflazione": None if not (c1 and c13) else ("alta (oltre 3%)" if c1 / c13 - 1 > 0.03 else "bassa (fino a 3%)"),
        "trend REIT": "sopra la media 10 mesi" if P["VNQ"][m] > sum(P["VNQ"][mesi[j]] for j in range(i - 9, i + 1)) / 10 else "sotto la media 10 mesi",
        "curva": None if m not in T2 else ("invertita" if T10[m] - T2[m] < 0 else "normale"),
    }
    righe.append((m, r, reg))
def tab(nome, filtro=lambda m: True):
    print(f"\n### {nome}")
    print(f"{'regime':32s} {'mesi':>5s} {'REIT %/anno':>11s} {'S&P %/anno':>11s} {'REIT-S&P':>9s} {'REIT batte S&P':>15s} {'peggior mese REIT':>18s}")
    for k in ("tassi", "inflazione", "trend REIT", "curva"):
        valori = sorted({g[k] for _, _, g in righe if g[k]})
        for v in valori:
            x = [(r) for m, r, g in righe if g[k] == v and filtro(m)]
            if len(x) < 12: continue
            a = lambda t: ((1 + st.mean(y[t] for y in x)) ** 12 - 1) * 100
            batte = 100 * sum(y["VNQ"] > y["SPY"] for y in x) / len(x)
            print(f"{k+': '+v:32s} {len(x):5d} {a('VNQ'):11.1f} {a('SPY'):11.1f} {a('VNQ')-a('SPY'):9.1f} {batte:14.0f}% {min(y['VNQ'] for y in x)*100:17.1f}%")
tab("TUTTO 2006-oggi")
tab("STORICO 2006-2015", lambda m: m < "2016")
tab("FUORI CAMPIONE 2016-oggi", lambda m: m >= "2016")
# combinazione: REIT solo con trend sopra la media E tassi non in salita
def comb(filtro):
    x = [(r, g) for m, r, g in righe if filtro(m)]
    ok = [r for r, g in x if g["trend REIT"].startswith("sopra") and g["tassi"] != "in salita"]
    no = [r for r, g in x if not (g["trend REIT"].startswith("sopra") and g["tassi"] != "in salita")]
    a = lambda L, t: ((1 + st.mean(y[t] for y in L)) ** 12 - 1) * 100
    return len(ok), a(ok, "VNQ"), a(ok, "SPY"), len(no), a(no, "VNQ"), a(no, "SPY")
print("\n### REGOLA SEMPLICE: REIT solo con trend sopra la media 10 mesi E tassi non in salita")
for nome, f in (("storico 2006-2015", lambda m: m < "2016"), ("fuori campione 2016-oggi", lambda m: m >= "2016")):
    n1, v1, s1, n0, v0, s0 = comb(f)
    print(f"{nome:26s} regola SI: {n1:3d} mesi REIT {v1:5.1f}%/anno (S&P {s1:5.1f})  | regola NO: {n0:3d} mesi REIT {v0:5.1f}%/anno (S&P {s0:5.1f})")

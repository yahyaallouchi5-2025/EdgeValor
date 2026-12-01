# -*- coding: utf-8 -*-
"""Studio REIT (01/12/2026): aggiungere l'immobiliare quotato ai 3 portafogli migliora il rapporto rendimento/rischio?
Stesso motore della scheda Portafogli (scegli + ribilancio lento + simula_prudente in EURO con tasso BCE e costi).
Varianti: REIT al 5% e al 10% (ETF VNQ, REIT USA), presi (a) dalle azioni in proporzione, (b) dalla liquidita'.
Il REIT ha il filtro di trend come le azioni (sotto la media a 200 giorni -> liquidita').
Periodi: storico 2006-2015 (in campione), fuori campione 2016-oggi, tutto."""
import sys, glob, os, copy  # noqa: E401
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from cot_radar import portafogli as P
ST = os.environ.get("STORICO", "storico")   # cartella del ramo "storico": yahoo/*.csv (con VNQ, RWX), DEXUSEU, ECBDFR
px = {os.path.basename(f)[:-4]: P._leggi(ST, os.path.basename(f)[:-4]) for f in glob.glob(ST + "/yahoo/*.csv")}
px = {k: v for k, v in px.items() if v}
P.TUTTI["REIT"] = ("REIT", "VNQ", "Immobiliare USA", "ETF REIT USA", "immobiliare")
P.TUTTI["REITX"] = ("REITX", "RWX", "Immobiliare mondo ex USA", "ETF REIT internazionale", "immobiliare")
g = P.Griglia(px)
giorni = P.date_ribilancio(g)
fx, te = P.cambio_eur(ST), P.tassi_eur(ST)
AZIONI = ("SP500", "NASDAQ", "EAFE", "EM")

def curva(prof):
    piani, prec = {}, None
    for i in giorni:
        pesi = P.scegli(prof, g, i, {}, giorno=g.date[i])[0]
        ins = frozenset(k for k in pesi if k != "CASH")
        if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI:
            piani[i] = pesi
        prec = ins
    return P.simula_prudente(g, piani, giorni[0], sostituisci={"AZ": "SPY"}, fx=fx, tassi=te)

def variante(prof, q, da, k="REIT"):
    p = copy.deepcopy(prof); b = p["base"]
    if da == "azioni":
        tot = sum(b[x] for x in AZIONI if x in b)
        for x in AZIONI:
            if x in b: b[x] -= q * b[x] / tot
    else:
        src = "CASH" if "CASH" in b else "US10Y"
        b[src] -= q
    b[k] = q
    return p

def riga(nome, c):
    out = [nome]
    for dal, al in (("2006-01-01", "2015-12-31"), ("2016-01-01", "2099"), ("2006-01-01", "2099")):
        s = P.statistiche(P._tagli(c, dal=dal, al=al))
        out.append(f"{s['cagr']:5.1f} {s['maxdd']:6.1f} {s['vol']:5.1f} {s['calmar']:5.2f}")
    return " | ".join([out[0].ljust(30)] + out[1:])

print("REND% annuo, DRAWDOWN max %, VOLATILITA' %, CALMAR (rend/drawdown) - in euro, costi inclusi")
print(" " * 30 + " | storico 2006-2015       | fuori campione 2016-oggi | tutto")
for prof in P.PROFILI:
    print(f"\n=== {prof['nome'].upper()} ===")
    print(riga("attuale", curva(prof)))
    for q in (0.05, 0.10):
        for da in ("azioni", "liquidita"):
            print(riga(f"REIT USA {int(q*100)}% da {da}", curva(variante(prof, q, da))))
    print(riga("REIT mondo exUSA 5% da azioni", curva(variante(prof, 0.05, "azioni", "REITX"))))

# REIT da soli, in euro, stessa misura
print("\n=== STRUMENTI DA SOLI (in euro, comprati e tenuti) ===")
for nome, pesi in (("REIT USA (VNQ)", {"REIT": 1.0}), ("S&P 500 (SPY)", {"SP500": 1.0}), ("REIT mondo exUSA (RWX)", {"REITX": 1.0})):
    i0 = g.pos.get(next(d for d in g.date if d >= "2007-01-02"))
    c = P.simula_prudente(g, {i0: pesi}, i0, fx=fx, tassi=te)
    print(riga(nome, c))
# correlazione mensile REIT / S&P 500 / Treasury
import math
def mens(t):
    m = {}
    for d, v in zip(g.date, g.p[t]):
        if v: m[d[:7]] = v
    k = sorted(m); return {k[i]: m[k[i]] / m[k[i-1]] - 1 for i in range(1, len(k))}
def cor(a, b, dal="2007"):
    A, B = mens(a), mens(b); ks = [k for k in A if k in B and k >= dal]
    x = [A[k] for k in ks]; y = [B[k] for k in ks]; mx, my = sum(x)/len(x), sum(y)/len(y)
    return sum((u-mx)*(v-my) for u, v in zip(x, y)) / math.sqrt(sum((u-mx)**2 for u in x) * sum((v-my)**2 for v in y))
print("\nCorrelazione mensile dal 2007: VNQ-SPY %.2f  VNQ-IEF %.2f  VNQ-GLD %.2f  SPY-IEF %.2f" % (cor("VNQ","SPY"), cor("VNQ","IEF"), cor("VNQ","GLD"), cor("SPY","IEF")))

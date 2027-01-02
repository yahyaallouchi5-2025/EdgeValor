# -*- coding: utf-8 -*-
"""
studio_ritardo_ordini.py - QUANTO CONTA IL GIORNO IN CUI SI ESEGUE LA ROTAZIONE (Ya, 02/01/2027: "quando vendo su Scalable
devo aspettare l'apertura dei mercati: quel gap influenza?").
PROVE  ritardo k     tutta la rotazione k sedute dopo (k = 1, 2, 3, 5)
       compra dopo   vendite nel giorno giusto, acquisti k sedute dopo (soldi della vendita che arrivano tardi)
       vende dopo    chi deve uscire resta k sedute in piu', acquisti compresi
       anticipo k    decisione ed esecuzione k sedute prima, con i soli dati di quel momento
MISURA stessa della scheda: euro, costi, acquisto alla chiusura, azioni scelte = S&P 500. Regole e pesi NON cambiano.
USO: python3 studi/studio_ritardo_ordini.py <cartella del ramo storico>
"""
import csv
import glob
import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from cot_radar import portafogli as P  # noqa: E402

CART = sys.argv[1]
px = {}
for f in glob.glob(os.path.join(CART, "yahoo", "*.csv")):
    t = os.path.basename(f)[:-4].replace("_", "^", 1) if os.path.basename(f).startswith("_") else os.path.basename(f)[:-4]
    px[t] = [(r[0], float(r[1])) for r in list(csv.reader(open(f)))[1:] if r[1]]
prese, vera = [], P.simula_prudente


def spia(g, piani, dal_i, **k):
    if k.get("scambi") is not None and (k.get("sostituisci") or {}).get("AZ") == "SPY":
        prese.append((g, dict(piani), dal_i, k))
    return vera(g, piani, dal_i, **k)


segn, scegli = [], P.scegli
P.simula_prudente = spia
# COT vero dall'archivio. Le azioni scelte valgono come l'S&P 500 (sostituisci): qui serve solo che la loro quota esista, senza titoli
cot = list(csv.DictReader(open(os.path.join(CART, "COT.csv"))))
mesi = sorted({d[:7] for d, _ in px["SPY"] if "2005-12" <= d[:7]})
sat = {"storico": [[m, 0.0, {}] for m in mesi], "live": [], "registro": {}, "nomi": {}}
SC = P.segnali_cot(cot)
out = P.calcola(cot, px, sat=sat, cartella=CART, scrivi=False, oggi=date(2027, 1, 2))
P.simula_prudente = vera
print("profili", [p["id"] for p in out["profili"]], "curve prese", len(prese))


def st(c, dal=None, al=None):
    c = [x for x in c if (not dal or x[0] >= dal) and (not al or x[0] < al)]
    pk, dd = 0, 0
    for _, v in c:
        pk = max(pk, v)
        dd = min(dd, v / pk - 1)
    n = (date.fromisoformat(c[-1][0]) - date.fromisoformat(c[0][0])).days / 365.25
    return ((c[-1][1] / c[0][1]) ** (1 / n) - 1) * 100, dd * 100


def misto(piani, k, prima):
    """prima='vendi': il giorno i si vende, k sedute dopo si compra. prima='niente': le uscite restano k sedute, poi tutto."""
    o, prec = {}, None
    for i in sorted(piani):
        n = piani[i]
        if prec is None:
            o[i] = n
        else:
            m = {x: min(prec.get(x, 0), n.get(x, 0)) for x in set(prec) | set(n) if x != "CASH"}
            m = {x: w for x, w in m.items() if w > 0}
            m["CASH"] = 1 - sum(m.values())
            o[i], o[i + k] = m, n
        prec = n
    return o


for (g, piani, d0, k), p, pr in zip(prese, out["profili"], P.PROFILI):
    N, kk = len(g.date), {x: y for x, y in k.items() if x != "scambi"}
    sim = lambda q: vera(g, {i: w for i, w in q.items() if i < N}, d0, **kk)   # noqa: E731
    R = [("oggi (chiusura del giorno)", sim(piani))]
    for z in (1, 2, 3, 5):
        R.append((f"ritardo {z}", sim({(i if i == d0 else i + z): w for i, w in piani.items()})))
    for z in (1, 2, 3):
        R.append((f"compra dopo {z}", sim(misto(piani, z, "vendi"))))
    for z in (1, 2, 3):
        q, ins0 = {}, None
        for i in P.date_ribilancio(g):
            w = scegli(pr, g, i if i == d0 else i - z, SC, giorno=g.date[i])[0]
            ins = frozenset(x for x in w if x != "CASH")
            if ins0 is None or ins != ins0 or g.date[i][5:7] in P.TRIMESTRI:
                q[i if i == d0 else i - z] = w
            ins0 = ins
        R.append((f"anticipo {z}", sim(q)))
    print("\n" + p["id"])
    for n, c in R:
        a, b, e = st(c), st(c, al="2016-01-01"), st(c, dal="2016-01-01")
        print(f"  {n:28s} dal 2006 {a[0]:5.2f}% dd {a[1]:6.1f} | 2006-15 {b[0]:5.2f}% {b[1]:6.1f} | dal 2016 {e[0]:5.2f}% {e[1]:6.1f}")

# -*- coding: utf-8 -*-
"""temi_eventi.py - che cosa hanno fatto settori, materie prime e gruppi di aziende DOPO gli eventi dello stesso tipo.

PERCHE' (Ya, 30/12/2026: "quando e dove in base al ciclo economico e molti fattori"): l'agente non deve dire "la guerra fa salire la difesa" per sentito dire.
Qui ogni famiglia di eventi ha le sue date (prima seduta in cui la notizia e' scambiabile), e ogni mercato la sua misura: quante volte e' andato meglio
dell'S&P 500 e di quanto, dopo 1, 5, 20 e 60 sedute. Le date sono divise in due meta' (prima e dopo): si dice "regge" solo se il verso e' lo stesso nelle due.
DATI: storie giornaliere del ramo "orari" (dal 2000), azioni USA dal 2010 (pannello dello studio). Senza dividendi.
USO: python temi_eventi.py CARTELLA_PUBBLICO PANNELLO.npz USCITA.json
LIMITE: pochi casi per famiglia (6-14): orientano, non provano. Le aziende sono quelle quotate OGGI: chi e' fallito o e' stato comprato non c'e'.
"""
import bisect
import json
import os
import sys

import numpy as np

# prima seduta utile dell'evento. Fonti: comunicati ufficiali (OMS, OPEC, Fed, Casa Bianca, NOAA, S&P, Fitch, Moody's) e cronologia nota
FAM = {
    "guerra": ["2001-10-08", "2003-03-20", "2006-07-13", "2008-08-08", "2011-03-21", "2014-03-03", "2014-09-23", "2017-04-07", "2020-01-03", "2022-02-24", "2023-10-09", "2024-04-15", "2025-06-13"],
    "epidemia": ["2003-03-12", "2009-04-27", "2014-08-08", "2016-02-01", "2020-01-21", "2021-11-26", "2022-07-25", "2024-08-14"],
    "dazi": ["2002-03-06", "2018-03-01", "2018-03-22", "2018-06-15", "2018-07-11", "2018-09-18", "2019-05-06", "2019-08-01", "2025-02-03", "2025-04-03", "2025-10-10"],
    "opec_taglia": ["2016-11-30", "2018-12-07", "2020-04-13", "2022-10-05", "2023-04-03", "2023-06-05", "2008-12-17", "2001-01-17"],
    "opec_aumenta": ["2014-11-28", "2020-03-09", "2025-04-03", "2018-06-22", "2025-05-05", "2025-07-07"],
    "banche_crisi": ["2007-08-09", "2008-03-17", "2008-09-15", "2011-08-08", "2016-02-08", "2023-03-10"],
    "fed_primo_rialzo": ["2004-06-30", "2015-12-16", "2022-03-16"],
    "fed_primo_taglio": ["2001-01-03", "2007-09-18", "2019-07-31", "2024-09-18"],
    "uragano": ["2004-08-13", "2005-08-29", "2005-09-23", "2008-09-12", "2012-10-31", "2017-08-28", "2017-09-11", "2018-10-10", "2021-08-30", "2022-09-28", "2024-09-27", "2024-10-10"],
    "debito_usa": ["2011-08-08", "2023-08-02", "2025-05-19"],
    "shutdown": ["2013-10-01", "2018-01-22", "2018-12-24", "2025-10-01"],
    "elezioni_usa": ["2000-11-08", "2004-11-03", "2008-11-05", "2012-11-07", "2016-11-09", "2020-11-04", "2024-11-06"],
}
MERC = {"SP500": "GSPC.INDX", "NASDAQ": "NDX.INDX", "RUSSELL": "IWM.US", "GOLD": "XAUUSD.FOREX", "WTI": "USO.US", "US30Y": "TLT.US", "EEM": "EEM.US", "VIX": "VIX.INDX", "EURUSD": "EURUSD.FOREX", "USDJPY": "USDJPY.FOREX",
        "DAX": "GDAXI.INDX", "tech": "XLK.US", "com": "XLC.US", "cdis": "XLY.US", "cstap": "XLP.US", "salute": "XLV.US", "fin": "XLF.US", "ind": "XLI.US", "mat": "XLB.US", "ener": "XLE.US", "util": "XLU.US", "imm": "XLRE.US"}
SETT = {"tech", "com", "cdis", "cstap", "salute", "fin", "ind", "mat", "ener", "util", "imm", "NASDAQ", "RUSSELL", "EEM"}
GRUPPI = {"difesa": ["LMT", "RTX", "NOC", "GD", "LHX", "HII"], "petrolio": ["XOM", "CVX", "COP", "EOG", "OXY"], "servizi_petrolio": ["SLB", "HAL", "BKR"], "aeree": ["DAL", "UAL", "LUV", "AAL", "ALK"], "crociere": ["CCL", "RCL", "NCLH"],
          "miniere_oro": ["NEM"], "vaccini": ["PFE", "MRK", "MRNA", "JNJ"], "test_lab": ["DGX", "LH", "TMO", "ABT", "DHR"], "chip": ["NVDA", "AMD", "AVGO", "QCOM", "TXN", "INTC", "MU"], "banche_grandi": ["JPM", "BAC", "C", "WFC"],
          "banche_medie": ["RF", "KEY", "FITB", "HBAN", "CFG", "MTB"], "assicurazioni": ["ALL", "TRV", "PGR", "CB", "HIG"], "acciaio": ["NUE", "STLD"], "auto": ["F", "GM", "TSLA"], "case": ["DHI", "LEN", "PHM", "NVR"], "agricoltura": ["DE", "ADM", "CF", "MOS", "CTVA"],
          "bricolage": ["HD", "LOW"], "cemento": ["VMC", "MLM"], "supermercati": ["KR", "WMT", "COST"], "raffinerie": ["VLO", "MPC", "PSX"], "energia_elettrica": ["NEE", "DUK", "SO"], "oro_digitale": []}
H = (1, 5, 20, 60)


def serie(cart, s):
    def leggi(d):
        p = os.path.join(cart, d, s + ".json")
        if not os.path.exists(p):
            return []
        with open(p, encoding="utf-8") as fh:
            return json.load(fh).get("d") or []
    a, b = leggi("d1"), leggi("d1x")
    r = sorted([x for x in b if not a or x[0] < a[0][0]] + a)
    return [x[0] for x in r], np.array([float(x[4]) for x in r])


def misura(v, n=None):
    """[casi, volte sopra zero, tipico, media, prima meta' (volte, casi), seconda meta']"""
    v = [(d, x) for d, x in v if np.isfinite(x)]
    if len(v) < 3:
        return None
    v.sort()
    x = np.array([q[1] for q in v])
    h = len(x) // 2
    a, b = x[:h], x[h:]
    return [len(x), int((x > 0).sum()), round(float(np.median(x)), 1), round(float(x.mean()), 1), round(float(np.median(a)), 1), round(float(np.median(b)), 1)]


def main():
    cart, pan, usc = sys.argv[1:4]
    S = {k: serie(cart, s) for k, s in MERC.items()}
    spg, spp = S["SP500"]
    z = np.load(pan, allow_pickle=True)
    G = [str(x)[:10] for x in z["G"]]
    T = {str(t): i for i, t in enumerate(z["T"])}
    C = z["C"].astype(float)

    def mossa(g, p, d, h):
        i = bisect.bisect_left(g, d)
        if i < 1 or i + h - 1 >= len(g) or (np.datetime64(g[i]) - np.datetime64(d)).astype(int) > 5:
            return float("nan")
        return (p[i + h - 1] / p[i - 1] - 1) * 100
    out = {}
    for f, date in FAM.items():
        R = {}
        for k, (g, p) in S.items():
            r = {}
            for h in H:
                v = [(d, mossa(g, p, d, h) - (mossa(spg, spp, d, h) if k in SETT else 0)) for d in date]
                m = misura(v)
                if m:
                    r[h] = m
            if r:
                R[k] = r
        for k, L in GRUPPI.items():
            r = {}
            for h in H:
                v = []
                for d in date:
                    a = [mossa(G, C[:, T[t]], d, h) for t in L if t in T]
                    a = [x for x in a if np.isfinite(x)]
                    if a:
                        v.append((d, float(np.mean(a)) - mossa(spg, spp, d, h)))
                m = misura(v)
                if m:
                    r[h] = m
            if r:
                R["g_" + k] = r
        out[f] = {"date": sorted(date), "r": R}
    # il caso normale: quante volte in una finestra qualsiasi il settore fa meglio dell'S&P 500
    base = {}
    for k in SETT:
        g, p = S[k]
        m = dict(zip(spg, spp))
        q = [(p[i], m.get(g[i])) for i in range(len(g))]
        q = [x for x in q if x[1]]
        base[k] = {h: round(100 * float(np.mean([(q[i + h][0] / q[i][0]) > (q[i + h][1] / q[i][1]) for i in range(0, len(q) - h, 5)]))) for h in (5, 20, 60)}
    json.dump({"fam": out, "base": base}, open(usc, "w"), separators=(",", ":"))
    for f, o in out.items():
        print("\n==", f, len(o["date"]))
        L = [(k, r[20]) for k, r in o["r"].items() if 20 in r and k != "VIX"]
        L.sort(key=lambda x: -x[1][2])
        for k, m in L[:5] + L[-5:]:
            r = o["r"][k]
            print(f"  {k:18s}", " | ".join(f"{h}: {r[h][1]}/{r[h][0]} {r[h][2]:+.1f} ({r[h][4]:+.1f},{r[h][5]:+.1f})" for h in H if h in r))


if __name__ == "__main__":
    main()

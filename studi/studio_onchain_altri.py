# -*- coding: utf-8 -*-
"""STUDIO "ALTRI INDICATORI ON-CHAIN" (23/12/2026): quali aggiungere al selettore del grafico di Bitcoin.
Regole fissate prima: 1) zone dai quintili della sola storia passata (niente senno di poi, almeno 2 anni);
2) rendimento a 6 e 12 mesi contro un giorno qualsiasi, 2013-2018 e dal 2019: zona bassa migliore E zona alta peggiore in tutti e due;
3) correlazione di rango con l'MVRV sotto 0,8, altrimenti e' un doppione. Uso: python studio_onchain_altri.py"""
import json, os, urllib.request, numpy as np, pandas as pd
M = "PriceUSD,CapMVRVCur,CapMrktCurUSD,SplyCur,IssTotUSD,IssTotNtv,HashRate,AdrActCnt,AdrBalCnt,FeeTotNtv,FlowInExNtv,FlowOutExNtv"
F = os.environ.get("CACHE", "/tmp/onchain_altri.json")
if not os.path.exists(F):
    u = "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&frequency=1d&page_size=10000&metrics=" + M
    json.dump(json.load(urllib.request.urlopen(u, timeout=90))["data"], open(F, "w"))
d = pd.DataFrame(json.load(open(F))); d["t"] = pd.to_datetime(d.time.str[:10]); d = d.set_index("t")
for c in M.split(","): d[c] = pd.to_numeric(d[c], errors="coerce")
d = d[d.PriceUSD > 0]; p = d.PriceUSD; sm = lambda s, n: s.rolling(n, min_periods=int(n * .8)).mean()
I = {"MVRV": d.CapMVRVCur, "Mayer": p / sm(p, 200), "Puell": d.IssTotUSD / sm(d.IssTotUSD, 365),
     "Thermocap": d.CapMrktCurUSD / d.IssTotUSD.cumsum(), "Media 200 settimane": p / sm(p, 1400),
     "Hash rate 30/60": sm(d.HashRate, 30) / sm(d.HashRate, 60), "Difficolta' 1 anno": d.HashRate.rolling(30).mean() / d.HashRate.rolling(30).mean().shift(365),
     "Prezzo/indirizzi (Metcalfe)": d.CapMrktCurUSD / sm(d.AdrActCnt, 30) ** 2, "Indirizzi attivi 30/365": sm(d.AdrActCnt, 30) / sm(d.AdrActCnt, 365),
     "Commissioni su ricavi": sm(d.FeeTotNtv, 30) / (sm(d.FeeTotNtv, 30) + sm(d.IssTotNtv, 30)),
     "Flusso netto borse 30g": (d.FlowInExNtv - d.FlowOutExNtv).rolling(30).sum() / d.SplyCur * 100, "Indirizzi con saldo 1 anno": d.AdrBalCnt / d.AdrBalCnt.shift(365) - 1}
A = ("2013-01-01", "2018-12-31"); B = ("2019-01-01", "2030-01-01"); f = {h: p.shift(-h) / p - 1 for h in (182, 365)}
for n, x in I.items():
    r = x.expanding(730).rank(pct=True); ok = x.notna() & d.CapMVRVCur.notna() & (d.index >= "2013")
    print(f"\n{n}: ultimo {x.dropna().iloc[-1]:.3g} ({x.dropna().index[-1].date()}) dal {x.dropna().index[0].date()} | rango con MVRV {x[ok].rank().corr(d.CapMVRVCur[ok].rank()):+.2f}")
    for h in (182, 365):
        riga = []
        for a, b in (A, B):
            m = (d.index >= a) & (d.index <= b) & f[h].notna() & r.notna()
            q = lambda k: f"{np.median(f[h][m & k]) * 100:+5.0f}% ({(f[h][m & k] > 0).mean() * 100:3.0f}%)" if (m & k).sum() > 30 else "   n/d    "
            riga.append(f"bassa {q(r <= .2)} alta {q(r >= .8)} tutti {q(r > -1)}")
        print(f"  {h}g  A: {riga[0]}  |  B: {riga[1]}")
# ESITO (23/12/2026): passa solo la media a 200 settimane. Mayer: zona bassa mai migliore. NUPL = 1-1/MVRV (stessa informazione).
# Thermocap: zona bassa mai toccata dal 2019. Flussi borse, indirizzi, commissioni, hash rate: non reggono nei due periodi.
# Hash ribbon (incrocio 30/60 dopo 10 giorni sotto): medie a 12 mesi buone, ma dal luglio 2025 4 casi su 6 a 90 giorni in perdita: non aggiunto.

# -*- coding: utf-8 -*-
# Tabelle dello studio: promesso contro ottenuto. Uso: python leggi.py esiti.json
import json,sys,numpy as np
from collections import defaultdict
E=json.load(open(sys.argv[1] if len(sys.argv)>1 else "esiti.json"))
MAG={"EURUSD","GBPUSD","USDJPY","USDCHF","USDCAD","AUDUSD","NZDUSD"}
def cl(s):
    k=s.split(".")[0]
    if k in("XAUUSD","XAGUSD") or s in("GLD.US","SLV.US","CPER.US"): return "metalli"
    if s in("USO.US","BNO.US","UNG.US","UGA.US"): return "energia"
    if s in("CORN.US","WEAT.US","SOYB.US","CANE.US","DBA.US"): return "agricole"
    if s in("IEF.US","TLT.US","SHY.US","LQD.US","HYG.US"): return "obbligazioni"
    if s.endswith(".FOREX"): return "cambi principali" if k in MAG else ("emergenti" if k in("USDMXN","USDZAR","USDBRL") else "cambi incrociati")
    if s.startswith("XL"): return "settori USA"
    if s in("UUP.US",): return "cambi principali"
    return "borse"
def riga(L,nome):
    L=[r for r in L if r["fut"] is not None and r["caso"]]
    if len(L)<20: return
    hit=np.array([(r["fut"]>0)==(r["v"]>0) for r in L],float); base=np.array([r["caso"][1] if r["v"]>0 else 1-r["caso"][1] for r in L]); ex=np.array([r["v"]*(r["fut"]-r["caso"][0]) for r in L]); raw=np.array([r["v"]*r["fut"] for r in L]); q=np.array([r["q"] for r in L])
    ext=np.array([r["v"]*(r["fut"]-r["tip"]) for r in L]); at=np.array([r["v"]*(r["m"]-r["tip"]) for r in L])
    Y=defaultdict(list)
    for r,e in zip(L,ext): Y[r["T"][:4]].append(e)
    y=np.array([np.mean(v) for v in Y.values()]); t=y.mean()/(y.std(ddof=1)/np.sqrt(len(y))) if len(y)>2 else float("nan")
    print(f"{nome:28s} n {len(L):5d} | detto {100*q.mean():4.0f}% riuscite {100*hit.mean():4.0f}% data a caso {100*base.mean():4.0f}% | rendimento nel verso {raw.mean():+5.2f}% atteso in piu' {at.mean():+5.2f}% ottenuto in piu' del tipico {ext.mean():+5.2f}% (t per anni {t:4.1f}) | contro data a caso {ex.mean():+5.2f}%")
for N in (20,15,10,"agente"):
    if N=="agente":
        S=defaultdict(dict)
        for r in E: S[(r["s"],r["T"])][r["N"]]=r
        L=[next((d[n] for n in (20,15,10) if n in d and d[n]["ok"]),None) for d in S.values()]; tot=len(L); L=[x for x in L if x]
        print("\n== scelta dell'agente (20, poi 15, poi 10 anni): affidabile in",round(100*len(L)/tot),"% dei casi")
        riga(L,"tutte")
        for c in sorted({cl(r["s"]) for r in L}): riga([r for r in L if cl(r["s"])==c],"  "+c)
        riga([r for r in L if r["v"]>0],"  al rialzo"); riga([r for r in L if r["v"]<0],"  al ribasso")
        for a,b in ((2,2.5),(2.5,3),(3,3.5),(3.5,99)): riga([r for r in L if a<=abs(r["t"])<b],f"  t {a}-{b}")
        for a,b in ((.7,.75),(.75,.8),(.8,.9),(.9,1.01)): riga([r for r in L if a<=r["q"]<b],f"  quota {a}-{b}")
        for a,b in ((1,3),(3,10),(10,30),(30,999)): riga([r for r in L if a<=r["quante"]<b],f"  finestre valide vicine {a}-{b}")
        for a,b in ((10,25),(25,45),(45,70),(70,91)): riga([r for r in L if a<=r["g"]<b],f"  durata {a}-{b}")
    else:
        print("\n== periodo",N,"anni"); L=[r for r in E if r["N"]==N]; print("  affidabili",round(100*np.mean([r["ok"] for r in L])),"%"); riga([r for r in L if r["ok"]],"affidabili"); riga([r for r in L if not r["ok"]],"non affidabili")

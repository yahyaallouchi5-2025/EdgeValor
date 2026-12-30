# -*- coding: utf-8 -*-
"""settori_ciclo.py - quali settori fanno meglio dell'indice in ogni fase del ciclo economico USA, dal 1961, in due periodi separati.

PERCHE' (Ya, 30/12/2026: "settori quando e dove in base al ciclo economico"): la fase la calcola gia' il terminale (economie.py: crescita e inflazione, stessa
regola della scheda). Qui si guarda che cosa hanno fatto i 12 settori USA nel mese DOPO che la fase era nota (dato del mese prima), 1961-1993 e 1994-2026.
Un settore "regge" in una fase solo se batte la media di tutti in tutti e due i periodi.
FONTI: rendimenti mensili dei settori: Kenneth R. French Data Library (Dartmouth). Fasi: anticipatore OCSE, produzione, vendite, CPI (cache del terminale).
USO: python settori_ciclo.py economie.json 12_Industry_Portfolios.csv uscita.json CPIAUCSL.csv
"""
import json
import os
import re
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from cot_radar import economie as E, quadro as Q   # noqa: E402

NOMI = {"NoDur": "cstap", "Durbl": "auto", "Manuf": "ind", "Enrgy": "ener", "Chems": "mat", "BusEq": "tech", "Telcm": "tlc", "Utils": "util", "Shops": "cdis", "Hlth": "salute", "Money": "fin", "Other": "altro"}


def settori(percorso):
    """{nome: {AAAA-MM: rendimento %}} dalla prima tabella (mensile, pesata per capitalizzazione)."""
    righe = open(percorso, encoding="utf-8").read().split("\n")
    i = next(k for k, r in enumerate(righe) if "Value Weighted Returns -- Monthly" in r)
    testa = [x.strip() for x in righe[i + 1].split(",")][1:]
    out = {n: {} for n in testa}
    for r in righe[i + 2:]:
        v = [x.strip() for x in r.split(",")]
        if not re.fullmatch(r"\d{6}", v[0]):
            break
        for n, x in zip(testa, v[1:]):
            if float(x) > -99:
                out[n][v[0][:4] + "-" + v[0][4:]] = float(x)
    return out


def fasi(eco):
    """{mese: fase nota alla FINE di quel mese} con la regola della scheda: dati del mese prima."""
    cli = E.solo_mesi(eco["cli"]["USA"])
    cpi = E.solo_mesi(eco["cpi"]["US"])
    if len(sys.argv) > 4:   # la serie lunga dei prezzi (dal 1947): variazione sui 12 mesi, stessa serie che usa storico_usa
        L = {}
        for r in open(sys.argv[4], encoding="utf-8").read().split("\n")[1:]:
            v = r.split(",")
            if len(v) > 1 and v[1] not in ("", "."):
                L[v[0][:7]] = float(v[1])
        cpi = {m: 100 * (x / L[Q.mm(m, -12)] - 1) for m, x in L.items() if Q.mm(m, -12) in L}
    dc, di = E.direzione(cli), E.direzione_infl(cpi)
    att = [E.solo_mesi(v) for v in ((eco.get("att") or {}).get("usa") or {}).values()]
    altre = [d for d in (E.direzione_attivita(v) for v in att) if d]
    if altre:
        dc = E.direzione_voto(dc, altre)
    o = {}
    for m in sorted(cli):
        u = Q.mm(m, -1)
        if u in dc and u in di and u in cpi and Q.mm(u, -6) in cpi:
            o[m] = E.regime(dc[u], di[u], cpi[u], cpi[Q.mm(u, -6)])
    return o


def main():
    eco = json.load(open(sys.argv[1]))
    S, F = settori(sys.argv[2]), fasi(eco)
    print("fasi dal", min(F), "al", max(F), {f: sum(1 for v in F.values() if v == f) for f in set(F.values())})
    out = {}
    nomi = [n for n in S if n in NOMI]
    for f in ("Ripresa", "Espansione", "Rallentamento", "Stagflazione"):
        R = {}
        for n in nomi:
            r = []
            for per in (("1961-01", "1993-12"), ("1994-01", "2026-12")):
                x = []
                for m, g in F.items():
                    d = Q.mm(m, 1)
                    if g == f and per[0] <= d <= per[1] and d in S[n]:
                        media = np.mean([S[k][d] for k in nomi if d in S[k]])
                        x.append(S[n][d] - media)
                x = np.array(x)
                r.append([len(x), round(float(x.mean()) * 12, 1), round(100 * float((x > 0).mean())), round(float(x.mean() / x.std(ddof=1) * len(x) ** .5), 1)])
            R[NOMI[n]] = r
        out[f] = R
        L = sorted(R.items(), key=lambda z: -min(z[1][0][1], z[1][1][1]))
        print("\n==", f, "mesi", R["tech"][0][0], R["tech"][1][0])
        for k, r in L:
            print(f"  {k:8s} 1961-93 {r[0][1]:+6.1f}/anno {r[0][2]}% t{r[0][3]:+.1f} | 1994-26 {r[1][1]:+6.1f}/anno {r[1][2]}% t{r[1][3]:+.1f} {'REGGE +' if min(r[0][1], r[1][1]) > 1 else 'REGGE -' if max(r[0][1], r[1][1]) < -1 else ''}")
    json.dump(out, open(sys.argv[3], "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()

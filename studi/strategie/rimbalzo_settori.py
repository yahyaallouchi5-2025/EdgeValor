# -*- coding: utf-8 -*-
"""
studi/strategie/rimbalzo_settori.py - v9.700 LE DUE STRATEGIE SULL'AZIONARIO CHE L'AGENTE PUO' PROPORRE, con i numeri veri.

DOMANDA (Ya, 30/12/2026): "creami una strategia profittevole, swing, sull'azionario", "sono un lavoratore full time", "un mercato a basse
  commissioni con un indicatore che rispetta statisticamente". L'agente risponde solo con regole che hanno retto in DUE periodi separati.

1) RIMBALZO SUGLI INDICI USA = la regola della card "Indici ETF" della Dashboard (cot_radar/ritracciamenti.py, nessuna copia: si usa quel modulo).
   Compra alla chiusura sopra la media a 200 giorni con RSI a 2 giorni sotto 5; vende alla prima chiusura sopra la media a 5. Costi 0,10%.
   Portafoglio: 3 posti, ogni segnale prende un terzo del capitale; il resto sta fermo a rendimento zero.
2) SETTORI PIU' FORTI: a fine mese i 3 settori USA (ETF) con il rendimento a 12 mesi piu' alto, solo se sopra la media a 200 giorni;
   si vende quando un settore esce dai primi 6 o scende sotto la media. Costi 0,05% per ordine. Si provano 36 varianti: servono a sapere se
   il risultato dipende da un numero fortunato (durata 3/6/12 mesi, 3 o 5 settori, controllo mensile o settimanale, con o senza filtro S&P 500).
CONFRONTO: S&P 500 con dividendi (SPY), comprato e tenuto.
DATI: ramo "storico", cartella yahoo (chiusure rettificate). Nessuna azienda sparita: sono indici ed ETF.
USO: python studi/strategie/rimbalzo_settori.py <cartella con i CSV yahoo> <file di uscita .json>
"""
import datetime as dt
import json
import os
import statistics as st
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
from cot_radar import ritracciamenti as R                                     # noqa: E402

B, USCITA = sys.argv[1], sys.argv[2]
CO, INDICI = R.COSTO, ("SPY", "QQQ", "IWM", "DIA", "XLB")
SETT = ("XLK", "XLF", "XLE", "XLV", "XLI", "XLP", "XLY", "XLU", "XLB", "XLC", "XLRE")
PER = (("2004-01-01", "2015-12-31"), ("2016-01-01", "2026-12-31"))


def leggi(t):
    o = {}
    with open(os.path.join(B, t + ".csv"), encoding="utf-8") as f:
        for r in f:
            p = r.strip().split(",")
            try:
                v = float(p[1])
            except (ValueError, IndexError):
                continue
            if v > 0:
                o[p[0][:10]] = v
    return sorted(o.items())


P = {t: leggi(t) for t in set(INDICI) | set(SETT)}
PX = {t: dict(v) for t, v in P.items()}
anni = lambda a, b: (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days / 365.25   # noqa: E731


def esito(E, G):
    """rendimento annuo e drawdown di una curva di capitale"""
    pk = dd = 0
    for v in E:
        pk = max(pk, v)
        dd = min(dd, v / pk - 1)
    return [round(100 * ((E[-1] / E[0]) ** (1 / anni(G[0], G[-1])) - 1), 1), round(100 * dd, 1)]


# ------------------------------------------------------------------ 1. RIMBALZO
OPS = []
for t in INDICI:
    D, C = [x[0] for x in P[t]], [x[1] for x in P[t]]
    for i, j, _ in R.operazioni(C):
        if j is not None:
            OPS.append((t, D[i], D[j], C[j] / C[i] - 1 - CO, j - i, i, j))
OPS.sort(key=lambda x: x[1])


def riassunto(L):
    g, p = [x[3] for x in L if x[3] > 0], [x[3] for x in L if x[3] <= 0]
    c = m = 0
    for x in L:
        c = c + 1 if x[3] <= 0 else 0
        m = max(m, c)
    return {"n": len(L), "vinte": round(100 * len(g) / len(L)), "media": round(100 * sum(x[3] for x in L) / len(L), 2),
            "mv": round(100 * sum(g) / len(g), 2), "mp": round(100 * sum(p) / len(p), 2), "pf": round(sum(g) / -sum(p), 2),
            "giorni": round(sum(x[4] for x in L) / len(L), 1), "peg": round(100 * min(x[3] for x in L), 1), "fila": m}


def caso(da, a):
    """vantaggio su un ingresso a caso: stessi ETF, stesso periodo, sopra la media a 200, tenuti 3-4 giorni"""
    V = [x[3] for x in OPS if da <= x[1] < a]
    L = []
    for t in INDICI:
        D, C = [x[0] for x in P[t]], [x[1] for x in P[t]]
        M = R.Medie(C)
        for i in range(200, len(C) - 5):
            if da <= D[i] < a and C[i] > M(200, i):
                L += [C[i + 3] / C[i] - 1 - CO, C[i + 4] / C[i] - 1 - CO]
    m, c = st.mean(V), st.mean(L)
    return round(100 * (m - c), 2), round((m - c) / (st.pstdev(V) / len(V) ** .5), 1)


def con_stop(s, da, a):
    L = []
    for t, d, _, _, _, i, j in OPS:
        if not da <= d < a:
            continue
        C = [x[1] for x in P[t]]
        e = next((k for k in range(i + 1, j + 1) if C[k] / C[i] - 1 <= -s), j)
        L.append(C[e] / C[i] - 1 - CO)
    g, p = sum(x for x in L if x > 0), -sum(x for x in L if x <= 0)
    return [round(100 * sum(L) / len(L), 2), round(g / p, 2)]


def portafoglio(da, a, posti=3):
    G = [d for d, _ in P["SPY"] if da <= d <= a]
    apre = {}
    for o in OPS:
        apre.setdefault(o[1], []).append(o)
    cassa, pos, E, inv = 1.0, {}, [], 0
    for d in G:
        for t in [t for t in pos if pos[t][1] == d]:
            cassa += pos[t][0] * PX[t][d] * (1 - CO / 2)
            del pos[t]
        v = cassa + sum(q * PX[t].get(d, u) for t, (q, _, u) in pos.items())
        for o in apre.get(d, []):
            if len(pos) < posti and o[0] not in pos and cassa >= v / posti * .5:
                im = min(v / posti, cassa)
                pos[o[0]] = [im * (1 - CO / 2) / PX[o[0]][d], o[2], PX[o[0]][d]]
                cassa -= im
        for t in pos:
            pos[t][2] = PX[t].get(d, pos[t][2])
        v = cassa + sum(q * u for q, _, u in pos.values())
        E.append(v)
        inv += 1 - cassa / v
    return G, E, round(100 * inv / len(E))


# ------------------------------------------------------------------ 2. SETTORI
G0 = [d for d, _ in P["SPY"]]
SR = {}
for t in SETT + ("SPY",):
    u, v = None, []
    for g in G0:
        u = PX[t].get(g, u)
        v.append(u)
    SR[t] = v


def sma(v, i, n):
    x = v[i - n + 1:i + 1]
    return None if i < n - 1 or x[0] is None else sum(x) / n


def settori(da, a, N=3, K=6, L=252, freq="m", filtro=False, costo=.0005):
    i0 = next(i for i, g in enumerate(G0) if g >= da)
    i1 = max(i for i, g in enumerate(G0) if g <= a)
    cassa, pos, E, ops, inv = 1.0, {}, [], [], 0
    for i in range(i0, i1 + 1):
        v = cassa + sum(q * SR[t][i] for t, (q, _) in pos.items())
        E.append(v)
        inv += 1 - cassa / v
        if i == i1:
            break
        fine = G0[i][:7] != G0[i + 1][:7] if freq == "m" else dt.date.fromisoformat(G0[i]).isocalendar()[1] != dt.date.fromisoformat(G0[i + 1]).isocalendar()[1]
        if not fine:
            continue
        C = []
        for t in SETT:
            s = SR[t]
            if s[i - L] is None:
                continue
            m = sma(s, i, 200)
            if m and s[i] > m:
                C.append((s[i] / s[i - L] - 1, t))
        C.sort(reverse=True)
        posto = {t: j for j, (_, t) in enumerate(C)}
        ok = not filtro or SR["SPY"][i] > sma(SR["SPY"], i, 200)
        for t in list(pos):
            if posto.get(t, 99) >= K or not ok:
                q, c = pos.pop(t)
                w = q * SR[t][i] * (1 - costo)
                cassa += w
                ops.append(w / c - 1)
        if ok:
            for _, t in C[:N]:
                if len(pos) >= N or t in pos or cassa < v / N * .5:
                    continue
                im = min(v / N, cassa)
                pos[t] = (im * (1 - costo) / SR[t][i], im)
                cassa -= im
    G = G0[i0:i1 + 1]
    return G, E, round(len(ops) / anni(G[0], G[-1])), round(100 * sum(o > 0 for o in ops) / max(1, len(ops))), round(100 * inv / len(E))


VAR = [(n, k, l, f, w) for n, k in ((3, 3), (3, 6), (5, 8)) for l in (63, 126, 252) for f in ("m", "s") for w in (False, True)]
TUTTE = [[esito(*settori(*p, *x)[1::-1]) for p in PER] for x in VAR]
spy = []
for da, a in PER:
    G = [d for d, _ in P["SPY"] if da <= d <= a]
    spy.append(esito([PX["SPY"][d] for d in G], G))
rim, sett = [portafoglio(*p) for p in PER], [settori(*p) for p in PER]
D16 = [o for o in OPS if o[1] >= "2016"]
va, t = caso("2016", "2099")

# serie mensile per il grafico: base 100 a gennaio 2016
G, Er, Es = rim[1][0], rim[1][1], sett[1][1]
serie = [[d, round(100 * Er[i], 1), round(100 * Es[i], 1), round(100 * PX["SPY"][d] / PX["SPY"][G[0]], 1)]
         for i, d in enumerate(G) if i == 0 or i == len(G) - 1 or G[i + 1][:7] != d[:7]]
out = {"al": G[-1], "rim": dict(riassunto(D16), anno=round(len(D16) / anni(G[0], G[-1])), caso=va, t=t, prima=riassunto([o for o in OPS if "2001" <= o[1] < "2016"]),
                                port=[esito(r[1], r[0]) + [r[2]] for r in rim], stop3=con_stop(.03, "2016", "2099"),
                                etf={k: [r["n"], r["vinte"], r["media"], r["pf"]] for k in INDICI for r in [riassunto([o for o in D16 if o[0] == k])]}),
       "set": {"port": [esito(s[1], s[0]) + [s[4]] for s in sett], "op": sett[1][2], "vinte": sett[1][3], "var": len(VAR),
               "ok": sum(1 for x in TUTTE if x[0][0] > 0 and x[1][0] > 0), "medie": [round(st.mean(x[k][j] for x in TUTTE), 1) for k in (0, 1) for j in (0, 1)],
               "ddmin": round(min(x[1][1] for x in TUTTE), 1)},
       "spy": spy, "serie": serie}
json.dump(out, open(USCITA, "w"), ensure_ascii=False, separators=(",", ":"))
print(json.dumps({k: v for k, v in out.items() if k != "serie"}, indent=1), len(serie), "mesi")

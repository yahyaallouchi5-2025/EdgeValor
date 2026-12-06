# -*- coding: utf-8 -*-
"""
studio_estremi_recupero.py - MOVIMENTO ESTREMO, POI RECUPERO? (idea di "Dark Markets", Duffie 2012, cap. 1.5 e 4.5)
Ya, 06/12/2026. Solo studio: non tocca il sito.

IDEA: dopo uno shock di offerta o domanda (vendite o acquisti forzati) il prezzo va oltre il dovuto e poi recupera in
  parte nelle settimane dopo, perche' servono tempo e nuove controparti per assorbire lo shock.

DATI (chiusure giornaliere gia' nel ramo "storico" del sito):
  forex FRED (fixing di mezzogiorno di New York): EURUSD, GBPUSD, USDJPY, USDCAD, USDCHF, AUDUSD, NZDUSD;
  oro (GLD), argento (SLV), petrolio WTI (FRED, prezzi <= 0 esclusi), S&P 500 (SPY, con i dividendi).
  Settimana = ultima chiusura di ogni settimana (lunedi'-venerdi').

REGOLE FISSATE PRIMA DI VEDERE I RISULTATI
  - settimana ESTREMA: |rendimento della settimana| > 2 deviazioni standard delle 52 settimane precedenti;
  - posizione di RECUPERO: dalla chiusura della settimana estrema, nella direzione opposta al movimento;
  - orizzonti: 1, 2 e 4 settimane; per ogni strumento e orizzonte i casi non si sovrappongono (un caso nuovo solo
    dopo la fine del precedente);
  - misure: rendimento medio del recupero, al netto della DERIVA (rendimento medio di tutte le settimane dello
    strumento nella stessa direzione e sullo stesso orizzonte: chi compra l'S&P 500 dopo un ribasso guadagna anche
    solo perche' l'S&P sale in media), drawdown peggiore durante l'orizzonte, rapporto guadagni / perdite
    (somma dei guadagni / somma delle perdite: la percentuale di casi vinti da sola non decide), numero di casi;
  - costi: 0,05% a operazione sul forex, 0,10% su oro, argento, petrolio e S&P 500;
  - sviluppo 2006-2015, verifica 2016 in poi.
  - PASSA un orizzonte (su tutti gli strumenti insieme o su un gruppo) solo se: media al netto della deriva e dei costi
    > 0 in ENTRAMBI i periodi, rapporto guadagni/perdite > 1 in entrambi, t >= 2 su tutto il periodo e almeno 30 casi.
USO: python studi/studio_estremi_recupero.py <cartella storico>
"""
import csv
import math
import os
import sys
from datetime import date

STRUM = {  # nome: (file, inverti, gruppo)  inverti=True se FRED da' "valuta per 1 dollaro"
    "EURUSD": ("DEXUSEU.csv", False, "forex"), "GBPUSD": ("DEXUSUK.csv", False, "forex"),
    "USDJPY": ("DEXJPUS.csv", False, "forex"), "USDCAD": ("DEXCAUS.csv", False, "forex"),
    "USDCHF": ("DEXSZUS.csv", False, "forex"), "AUDUSD": ("DEXUSAL.csv", False, "forex"),
    "NZDUSD": ("DEXUSNZ.csv", False, "forex"),
    "ORO": ("yahoo/GLD.csv", False, "metalli"), "ARGENTO": ("yahoo/SLV.csv", False, "metalli"),
    "WTI": ("DCOILWTICO.csv", False, "petrolio"), "SP500": ("yahoo/SPY.csv", False, "sp500"),
}
COSTO = {"forex": 0.0005, "metalli": 0.001, "petrolio": 0.001, "sp500": 0.001}
DAL, CAMBIO, FINE = "2006-01-01", "2016-01-01", "2026-12-31"
ORIZZ = (1, 2, 4)


def settimanali(path):
    """[(data ultima chiusura della settimana, prezzo)]"""
    giorni = []
    with open(path, encoding="utf-8") as f:
        for r in csv.reader(f):
            try:
                d, v = r[0][:10], float(r[1])
            except (ValueError, IndexError):
                continue
            if v > 0:
                giorni.append((d, v))
    giorni.sort()
    out, sett = [], None
    for d, v in giorni:
        k = date.fromisoformat(d).isocalendar()[:2]
        if k != sett:
            out.append([d, v])
            sett = k
        else:
            out[-1] = [d, v]
    return out


def tstat(xs):
    n = len(xs)
    if n < 3:
        return 0.0
    m = sum(xs) / n
    sd = math.sqrt(sum((x - m) ** 2 for x in xs) / (n - 1))
    return m / sd * math.sqrt(n) if sd else 0.0


def casi(nome, cart):
    fil, _, gr = STRUM[nome]
    w = settimanali(os.path.join(cart, fil))
    r = [w[i][1] / w[i - 1][1] - 1 for i in range(1, len(w))]
    d = [w[i][0] for i in range(1, len(w))]
    out = {h: [] for h in ORIZZ}
    for h in ORIZZ:
        # deriva: rendimento medio su h settimane di tutto lo storico usato (stessa direzione del caso)
        tutte = [math.prod(1 + x for x in r[i + 1:i + 1 + h]) - 1 for i in range(len(r) - h) if DAL <= d[i] <= FINE]
        deriva = sum(tutte) / len(tutte)
        libero = 0
        for i in range(52, len(r) - h):
            if not (DAL <= d[i] <= FINE) or i < libero:
                continue
            st = r[i - 52:i]
            m = sum(st) / 52
            sd = math.sqrt(sum((x - m) ** 2 for x in st) / 51)
            if sd <= 0 or abs(r[i]) <= 2 * sd:
                continue
            seg = -1 if r[i] > 0 else 1                 # recupero = direzione opposta al movimento
            v, peggio = 1.0, 0.0
            for x in r[i + 1:i + 1 + h]:
                v *= 1 + x
                peggio = min(peggio, seg * (v - 1))
            lordo = seg * (v - 1)
            out[h].append({"d": d[i], "s": nome, "g": gr, "lordo": lordo,
                           "netto": lordo - seg * deriva - COSTO[gr], "dd": peggio})
            libero = i + h + 1
    return out


def sintesi(L):
    if not L:
        return None
    n = [x["netto"] for x in L]
    g = sum(x for x in n if x > 0)
    p = -sum(x for x in n if x < 0)
    return {"casi": len(L), "media_%": round(sum(n) / len(n) * 100, 2), "lordo_%": round(sum(x["lordo"] for x in L) / len(L) * 100, 2),
            "vinti_%": round(100 * sum(1 for x in n if x > 0) / len(n)), "g/p": round(g / p, 2) if p else None,
            "dd_medio_%": round(sum(x["dd"] for x in L) / len(L) * 100, 2), "dd_peggio_%": round(min(x["dd"] for x in L) * 100, 1),
            "t": round(tstat(n), 2)}


def main():
    cart = sys.argv[1]
    tutti = {h: [] for h in ORIZZ}
    for s in STRUM:
        c = casi(s, cart)
        for h in ORIZZ:
            tutti[h] += c[h]
    for h in ORIZZ:
        print(f"\n===== ORIZZONTE {h} SETTIMAN{'A' if h == 1 else 'E'} (recupero dopo una settimana oltre 2 deviazioni standard)")
        gruppi = [("TUTTI", lambda x: True)] + [(g, lambda x, g=g: x["g"] == g) for g in ("forex", "metalli", "petrolio", "sp500")] \
            + [(s, lambda x, s=s: x["s"] == s) for s in STRUM]
        for nome, f in gruppi:
            L = [x for x in tutti[h] if f(x)]
            a = sintesi([x for x in L if x["d"] < CAMBIO])
            b = sintesi([x for x in L if x["d"] >= CAMBIO])
            t = sintesi(L)
            ok = bool(a and b and t and a["media_%"] > 0 and b["media_%"] > 0 and (a["g/p"] or 0) > 1 and (b["g/p"] or 0) > 1
                      and t["t"] >= 2 and t["casi"] >= 30)
            fm = lambda s: (f"{s['casi']:4d} {s['media_%']:6.2f} {s['g/p'] or 0:5.2f} {s['vinti_%']:3d}% {s['dd_medio_%']:6.2f}"  # noqa: E731
                            if s else f"{'-':>27}")
            print(f"{nome:9} SVIL {fm(a)} | VERIF {fm(b)} | TUTTO t {t['t'] if t else 0:5.2f} dd peggiore "
                  f"{t['dd_peggio_%'] if t else 0:6.1f}%{'  PASSA' if ok else ''}")
    print("\nColonne: casi, media netta % (oltre la deriva e i costi), guadagni/perdite, casi vinti, drawdown medio %.")


if __name__ == "__main__":
    main()

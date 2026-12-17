# -*- coding: utf-8 -*-
"""
studio_pattern_mercati.py - STUDIO DEI PATTERN DI CANDELE SU FOREX, METALLI, INDICI E CRYPTO (Ya, 17/12/2026).

Seguito di studio_pattern_btc.py (Bitcoin: nessun vantaggio dimostrato). STESSE REGOLE, nessuna ritaratura:
pattern, contesto del timeframe superiore, ingresso alla chiusura, stop all'estremo del pattern, obiettivo 2R,
uscita dopo 10 candele, STUDIO fino al 31/12/2024 e VERIFICA dal 01/01/2025 (2 anni tenuti da parte).

COSA CAMBIA RISPETTO A BITCOIN (fissato prima di guardare i risultati)
  DATI      : archivi orari del ramo "orari" (<SIMBOLO>.csv.gz); oro e argento = ETF GLD e SLV (lo spot si ferma al 2020). Candele UTC. Una candela 4h / giornaliera /
              settimanale vale solo se ha almeno il 60% delle ore TIPICHE del mercato (mediana delle ore per candela):
              cosi' funziona anche per forex (24/5) e indici (sessione di 7-9 ore). Solo mercati con almeno 4 anni
              di storia prima del 2025.
  COSTI     : andata e ritorno come il sito (motore.COSTI): cambi principali 0,02%, incroci 0,04%, emergenti 0,15%,
              oro 0,05%, argento 0,06%, indici 0,05%, crypto 0,20%.
  GIUDIZIO  : le prove ora sono tante (mercati x 45 varianti). Il verdetto si da' per FAMIGLIA, mettendo insieme i
              segnali dei mercati simili (cambi, metalli, indici, crypto): 4 famiglie x 45 = 180 prove ->
              nello STUDIO t >= 3,6 (Bonferroni) con almeno 100 operazioni; nella VERIFICA risultato medio > 0 con
              almeno 30 operazioni. Per i singoli mercati si stampa solo "in osservazione" (t >= 2,85 nello studio e
              verifica > 0): con tante prove qualcuno passa per caso, quindi NON e' un vantaggio dimostrato.
USO: python3 studi/studio_pattern_mercati.py <cartella con gli archivi .csv.gz> [json di uscita]
"""
import json
import os
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio_pattern_btc as B0                                       # noqa: E402  stesse funzioni e stesse regole

MAJOR = {"EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"}
EM = {"MXN", "BRL", "ZAR"}
T_FAMIGLIA = 3.6
T_MERCATO = 2.85


def famiglia_costo(sym):
    """(famiglia, costo % andata e ritorno) dal simbolo dell'archivio."""
    b, _, u = sym.partition(".")
    if u == "FOREX":
        if b == "XAUUSD":
            return "Metalli", 0.05
        if b == "XAGUSD":
            return "Metalli", 0.06
        a, q = b[:3], b[3:]
        if a in EM or q in EM:
            return "Cambi", 0.15
        return "Cambi", 0.02 if "USD" in (a, q) else 0.04
    if u == "US" and b in ("GLD", "SLV"):
        # ETF sull'oro e sull'argento: l'archivio orario dello spot (XAUUSD/XAGUSD) si ferma al 2020, quello degli ETF
        # copre 2004/2006-oggi (solo orario di Wall Street: la regola del 60% delle ore tipiche lo gestisce)
        return "Metalli", 0.05
    if u == "INDX":
        return "Indici", 0.05
    if u == "CC":
        return "Crypto", 0.20
    return None, None


def aggrega(orarie, tf):
    """Come studio_pattern_btc.aggrega, ma la candela e' piena se ha >= 60% delle ore TIPICHE (mediana) del mercato."""
    def chiave(ts):
        d = datetime.fromtimestamp(ts, timezone.utc)
        if tf == "4h":
            return d.replace(hour=d.hour // 4 * 4, minute=0, second=0, microsecond=0)
        g = d.replace(hour=0, minute=0, second=0, microsecond=0)
        return g if tf == "d" else g - timedelta(days=g.weekday())
    out, cur = [], None
    for ts, o, h, l, c in orarie:
        k = chiave(ts)
        if cur and cur["t"] == k:
            cur["h"] = max(cur["h"], h)
            cur["l"] = min(cur["l"], l)
            cur["c"] = c
            cur["n"] += 1
        else:
            if cur:
                out.append(cur)
            cur = {"t": k, "o": o, "h": h, "l": l, "c": c, "n": 1}
    if not out:
        return []
    med = sorted(x["n"] for x in out)[len(out) // 2]
    out = [x for x in out if x["n"] >= 0.6 * med]
    for x in out:
        x["g"] = x["t"].strftime("%Y-%m-%d")
    return out[:-1]


def segnali_mercato(sym, f, costo):
    """Tutti i segnali del mercato con l'esito dell'operazione (stesse regole di Bitcoin, costi del mercato)."""
    orarie = B0.leggi_orarie(f)
    B0.COSTO = costo
    C = {tf: aggrega(orarie, tf) for tf in B0.TF}
    if not C["d"] or C["d"][0]["g"] > "2021-01-01":
        print(f"[salto] {sym}: storia troppo corta (dal {C['d'][0]['g'] if C['d'] else '-'})")
        return []
    TR = {}
    for tf in B0.TF:
        sup = B0.SUPERIORE[tf]
        tr = B0.trend_superiore(C[sup], 40 if tf == "w" else 10)
        dur = {"d": timedelta(days=1), "w": timedelta(days=7)}[sup]
        TR[tf] = [(x["t"] + dur, v) for x, v in tr]
    righe = []
    for tf in B0.TF:
        Bc = C[tf]
        IND = indicatori(Bc)                                   # Bollinger 20/2, RSI 14, minimo/massimo 55 candele
        dur = {"4h": timedelta(hours=4), "d": timedelta(days=1), "w": timedelta(days=7)}[tf]
        k = 0
        for i in range(len(Bc)):
            if Bc[i]["g"] < B0.INIZIO:
                continue
            fine = Bc[i]["t"] + dur
            while k + 1 < len(TR[tf]) and TR[tf][k + 1][0] <= fine:
                k += 1
            trend = TR[tf][k][1] if TR[tf] and TR[tf][k][0] <= fine else 0
            for nome in B0.PATTERN:
                v = B0.trova(Bc, i, nome)
                if not v:
                    continue
                op = B0.opera(Bc, i, v, B0.n_candele(nome))
                if not op:
                    continue
                righe.append({"sym": sym, "tf": tf, "pat": nome, "g": Bc[i]["g"], "v": v, "trend": trend,
                              "fil": filtri(Bc, IND, i, v, B0.n_candele(nome)),
                              "studio": Bc[i]["g"] <= B0.FINE_STUDIO, "R": round(op[0], 3), "esito": op[3],
                              "d5": (Bc[i + 5]["c"] - Bc[i]["c"]) * v > 0 if i + 5 < len(Bc) else None})
    print(f"[{sym}] {len(righe)} segnali, giornaliero dal {C['d'][0]['g']}")
    return righe


def indicatori(Bc):
    """Bollinger (20, 2 deviazioni), RSI 14 di Wilder, minimo e massimo delle 55 candele PRIMA di quella corrente.
    Solo dati fino alla candela stessa (niente futuro)."""
    n = len(Bc)
    cl = [x["c"] for x in Bc]
    bs, bi, rsi, mx, mn = [None] * n, [None] * n, [None] * n, [None] * n, [None] * n
    for i in range(19, n):
        w = cl[i - 19:i + 1]
        m = sum(w) / 20
        sd = (sum((x - m) ** 2 for x in w) / 20) ** 0.5
        bs[i], bi[i] = m + 2 * sd, m - 2 * sd
    ag = al = 0.0
    for i in range(1, n):
        d = cl[i] - cl[i - 1]
        u, g = max(d, 0), max(-d, 0)
        if i <= 14:
            ag += u / 14
            al += g / 14
            if i < 14:
                continue
        else:
            ag = (ag * 13 + u) / 14
            al = (al * 13 + g) / 14
        rsi[i] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    for i in range(55, n):
        mx[i] = max(x["h"] for x in Bc[i - 55:i])
        mn[i] = min(x["l"] for x in Bc[i - 55:i])
    return {"bs": bs, "bi": bi, "rsi": rsi, "mx": mx, "mn": mn}


def filtri(Bc, I, i, v, n):
    """Condizioni di contesto (regole fissate prima di guardare): il pattern nasce in un ESTREMO.
       boll: una candela del pattern esce dalla banda di Bollinger dal lato opposto al segnale (sotto la bassa per
             un rialzo, sopra l'alta per un ribasso); rsi: RSI 14 <= 30 (rialzo) / >= 70 (ribasso) in una candela del
             pattern; l55: il pattern tocca il minimo (rialzo) / massimo (ribasso) delle 55 candele precedenti."""
    idx = range(i - n + 1, i + 1)
    f = []
    if any(I["bi"][j] is not None and (Bc[j]["l"] < I["bi"][j] if v > 0 else Bc[j]["h"] > I["bs"][j]) for j in idx):
        f.append("boll")
    if any(I["rsi"][j] is not None and (I["rsi"][j] <= 30 if v > 0 else I["rsi"][j] >= 70) for j in idx):
        f.append("rsi")
    j0 = i - n + 1
    if I["mn"][j0] is not None and (min(Bc[j]["l"] for j in idx) <= I["mn"][j0] if v > 0 else max(Bc[j]["h"] for j in idx) >= I["mx"][j0]):
        f.append("l55")
    return f


FIL = (("Bollinger", lambda e: "boll" in e["fil"]), ("RSI estremo", lambda e: "rsi" in e["fil"]),
       ("livello 55", lambda e: "l55" in e["fil"]))


CTX = (("tutti", lambda e: True), ("col trend", lambda e: e["trend"] == e["v"]), ("contro trend", lambda e: e["trend"] == -e["v"]))


def tabella(R, chi, soglia, nmin_s, nmin_v, ctxs=None):
    """Stampa le 45 varianti di un gruppo di segnali; restituisce quelle che reggono."""
    regge = []
    for tf in B0.TF:
        for nome in B0.PATTERN:
            for ctx, f in (ctxs or CTX):
                E = [e for e in R if e["tf"] == tf and e["pat"] == nome and f(e)]
                s = B0.stat([e["R"] for e in E if e["studio"]])
                w = B0.stat([e["R"] for e in E if not e["studio"]])
                ok = s.get("n", 0) >= nmin_s and s.get("t", 0) >= soglia and w.get("n", 0) >= nmin_v and w.get("media", -1) > 0
                if ok:
                    regge.append((chi, tf, nome, ctx, s, w))
                if s.get("n", 0) >= 20:
                    d5s = [e["d5"] for e in E if e["studio"] and e["d5"] is not None]
                    print(f"  {chi:14} {tf:2} {nome:10} {ctx:12} STUDIO n {s['n']:5} R {s.get('media','-'):>7} t {s.get('t','-'):>6}"
                          f" a favore {s.get('pos','-'):>5}% dir5 {100*sum(d5s)/max(1,len(d5s)):4.0f}%"
                          f" | VERIFICA n {w.get('n',0):4} R {w.get('media','-'):>7} a favore {w.get('pos','-'):>5}%{'  <== REGGE' if ok else ''}")
    return regge


def main():
    cart = sys.argv[1]
    tutti = []
    for fn in sorted(os.listdir(cart)):
        if not fn.endswith(".csv.gz"):
            continue
        sym = fn[:-7]
        fam, costo = famiglia_costo(sym)
        if not fam:
            continue
        for e in segnali_mercato(sym, os.path.join(cart, fn), costo):
            e["fam"] = fam
            tutti.append(e)
    print("\n=================== PER FAMIGLIA (verdetto) ===================")
    vinc = []
    for fam in ("Cambi", "Metalli", "Indici", "Crypto"):
        R = [e for e in tutti if e["fam"] == fam]
        if not R:
            continue
        print(f"\n--- {fam}: {len({e['sym'] for e in R})} mercati, {len(R)} segnali")
        vinc += tabella(R, fam, T_FAMIGLIA, 100, 30)
    # v2 (17/12/2026, dopo il primo giro senza vantaggi): FUSIONE CON GLI INDICATORI, regole scritte prima del giro.
    #   Altre 45 prove per famiglia (3 filtri x 5 pattern x 3 timeframe): stessa soglia t >= 3,6 (Bonferroni su 180).
    print("\n=================== PATTERN NEGLI ESTREMI (Bollinger, RSI, livello 55) ===================")
    for fam in ("Cambi", "Metalli", "Indici", "Crypto"):
        R = [e for e in tutti if e["fam"] == fam]
        if R:
            print(f"\n--- {fam}")
            vinc += tabella(R, fam, T_FAMIGLIA, 100, 30, FIL)
    print("\n=================== PER MERCATO (solo 'in osservazione', non e' un verdetto) ===================")
    oss = []
    for sym in sorted({e["sym"] for e in tutti}):
        R = [e for e in tutti if e["sym"] == sym]
        import io, contextlib
        with contextlib.redirect_stdout(io.StringIO()):
            r = tabella(R, sym, T_MERCATO, 30, 10)
        oss += r
    for x in oss:
        print(f"  in osservazione: {x[0]} {x[1]} {x[2]} {x[3]} studio {x[4]} | verifica {x[5]}")
    print(f"\n=================== VERDETTO: {len(vinc)} varianti reggono per famiglia ===================")
    for x in vinc:
        print(f"REGGE: {x[0]} {x[1]} {x[2]} {x[3]} studio {x[4]} | verifica {x[5]}")
    if len(sys.argv) > 2:
        json.dump(tutti, open(sys.argv[2], "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()

# -*- coding: utf-8 -*-
"""
agente_quadro.py - v9.700 IL QUADRO DEI PREZZI per le idee dell'Agente EdgeValor.

PERCHE' (Ya, 30/12/2026: "deve avere subito idee", "dello stesso genere di ragionamento, senza confusione"): per dire
"i grandi investitori comprano oro ma il prezzo e' sotto la media, e succede anche sull'argento" l'agente deve conoscere la
tendenza di TUTTI i mercati insieme. Scaricare 40 storie giornaliere dal telefono (100 KB l'una) sarebbe lento: qui il giro
del sito, che ha gia' in mano il ramo "orari", prepara UN file piccolo con una riga per mercato.

COSA SCRIVE: <sito>/orari/agente_quadro.json
  {"al": "2026-12-29", "v": 1,
   "m": {"XAUUSD.FOREX": {g: ultimo giorno, p: chiusura, a1/a5/a20/a60/a252/y: variazioni % di 1 seduta, 7, 30, 91 e 365 GIORNI e da
                          inizio anno. I nomi sono quelli di prima; dal 30/12/2026 si conta per DATA: le crypto hanno 7 candele a settimana e
                          "20 candele" erano 20 giorni, non un mese (Litecoin +19,2% invece di -4,8%),
                          r: RSI a 14 sedute (le classifiche "quali mercati sono in ipercomprato", web/agente/3h_classifiche.js),
                          m: media a 200 giorni, d: distanza % dalla media, hi/lo: massimo e minimo di 52 settimane,
                          v: volatilita' annua a 20 sedute, vp: su 100 giorni dell'archivio, quanti erano piu' calmi,
                          s: movimento normale di una settimana in %, g60: movimento medio di un giorno (60 sedute, %),
                          l: 30 punti per il mini grafico (partenza 100),
                          f: prossima finestra stagionale, SOLO se affidabile {dal, al, su, n, med, verso}}},
   "c": [[simbolo A, simbolo B, correlazione a 63 sedute, a 252 sedute, segno abituale]]}

PREMIUM: la tendenza e la stagionalita' dei mercati sono dati Premium. Il file completo e' protetto (premium.file_premium);
  il Basic riceve in chiaro solo le righe degli strumenti gia' aperti a lui (APERTI) e senza finestre stagionali,
  tranne EUR/USD che ha anche quella (assaggio aperto a tutti dalla v9.650).
MAI BLOCCANTE: senza questo file l'agente funziona lo stesso, con le idee che nascono dalle sole posizioni COT.
DEBUG: python -m cot_radar.agente_quadro <cartella con i file d1/*.json> [file d'uscita]
"""
import json
import math
import os
import sys

from .log import log

NOME = "agente_quadro.json"
MIN_GIORNI = 260                    # servono 200 giorni per la media e un anno per massimi, minimi e correlazioni
MAX_ETA = 10                        # un mercato fermo da piu' di 10 giorni rispetto agli altri non entra nel quadro
APERTI = ("EURUSD.FOREX", "GSPC.INDX", "NDX.INDX", "DJI.INDX", "N225.INDX", "GDAXI.INDX", "STOXX50E.INDX", "FTSEMIB.INDX", "FTSE.INDX",
          "HSI.INDX", "BTC-USD.CC", "ETH-USD.CC", "SOL-USD.CC", "XRP-USD.CC", "BNB-USD.CC", "ADA-USD.CC", "DOGE-USD.CC", "LTC-USD.CC",
          "BCH-USD.CC")             # indici e crypto: prezzi gia' visibili nel piano Basic
# mercati del quadro: quelli che l'agente sa nominare e spiegare (gli altri del ramo non servono e pesano)
MERCATI = set(APERTI) | {"RUA.INDX", "IWM.US", "EFA.US", "EEM.US", "XAUUSD.FOREX", "XAGUSD.FOREX", "XPTUSD.FOREX", "XPDUSD.FOREX",
          "CPER.US", "USO.US", "BNO.US", "UNG.US", "UGA.US", "CORN.US", "WEAT.US", "SOYB.US", "CANE.US", "IEF.US", "TLT.US", "HYG.US",
          "VIX.INDX", "DXY.INDX", "USDCAD.FOREX", "USDCHF.FOREX", "USDJPY.FOREX", "USDMXN.FOREX", "USDBRL.FOREX", "USDZAR.FOREX",
          "GBPUSD.FOREX", "AUDUSD.FOREX", "NZDUSD.FOREX", "EURCHF.FOREX", "EURNZD.FOREX", "CHFJPY.FOREX", "AUDCHF.FOREX",
          "EURGBP.FOREX", "EURCAD.FOREX", "CADCHF.FOREX", "GBPCHF.FOREX", "EURAUD.FOREX", "NZDJPY.FOREX", "EURJPY.FOREX",
          "AUDNZD.FOREX", "NZDCAD.FOREX", "GBPNZD.FOREX", "NZDCHF.FOREX", "GBPJPY.FOREX", "CADJPY.FOREX", "GBPAUD.FOREX",
          "AUDJPY.FOREX", "AUDCAD.FOREX", "GBPCAD.FOREX", "XLK.US", "XLC.US", "XLY.US", "XLP.US", "XLV.US", "XLF.US", "XLI.US",
          "XLB.US", "XLE.US", "XLU.US", "XLRE.US"}
# coppie con un legame noto: (A, B, segno abituale). L'agente segnala quando negli ultimi 3 mesi il legame si allenta o si rovescia.
LEGAMI = (("XAUUSD.FOREX", "DXY.INDX", -1), ("XAUUSD.FOREX", "IEF.US", 1), ("XAUUSD.FOREX", "XAGUSD.FOREX", 1),
          ("GSPC.INDX", "VIX.INDX", -1), ("GSPC.INDX", "IEF.US", 0), ("USO.US", "USDCAD.FOREX", -1), ("CPER.US", "AUDUSD.FOREX", 1),
          ("N225.INDX", "USDJPY.FOREX", 1), ("BTC-USD.CC", "NDX.INDX", 1), ("EURUSD.FOREX", "GBPUSD.FOREX", 1),
          ("GDAXI.INDX", "GSPC.INDX", 1), ("EEM.US", "DXY.INDX", -1))


def _pulisci(d):
    """[[giorno, o, h, l, c], ...] -> [(giorno, chiusura)] in ordine, senza valori mancanti o a zero."""
    return sorted((r[0], float(r[4])) for r in d or [] if r and len(r) > 4 and r[4] and r[4] > 0)


def _vol(p, n, fine, anno=252):
    """Volatilita' annua % sugli n rendimenti che finiscono alla posizione `fine`; `anno` = chiusure in un anno (365 per le crypto)."""
    r = [math.log(p[i] / p[i - 1]) for i in range(fine - n + 1, fine + 1)]
    m = sum(r) / n
    return math.sqrt(sum((x - m) ** 2 for x in r) / (n - 1)) * math.sqrt(anno) * 100


def _indietro(g, giorni):
    """Posizione dell'ultima chiusura di `giorni` giorni di calendario fa, o di quella subito prima (g = date in ordine)."""
    from bisect import bisect_right
    from datetime import date, timedelta
    x = (date.fromisoformat(g[-1]) - timedelta(days=giorni)).isoformat()
    return max(0, bisect_right(g, x) - 1)


def rsi(p, n=14):
    """RSI di Wilder sulle chiusure `p` (lo stesso dell'indicatore del grafico), None se la storia e' corta o il prezzo e' fermo."""
    if len(p) < n * 5:
        return None
    su = sum(max(0, p[i] - p[i - 1]) for i in range(1, n + 1)) / n
    giu = sum(max(0, p[i - 1] - p[i]) for i in range(1, n + 1)) / n
    for i in range(n + 1, len(p)):
        x = p[i] - p[i - 1]
        su, giu = (su * (n - 1) + max(0, x)) / n, (giu * (n - 1) + max(0, -x)) / n
    return round(100 * su / (su + giu), 1) if su + giu else None


def riga(d):
    """Una riga del quadro dalle chiusure giornaliere, None se la storia e' troppo corta."""
    s = _pulisci(d)
    if len(s) < MIN_GIORNI:
        return None
    p, j, date_ = [x[1] for x in s], len(s) - 1, [x[0] for x in s]
    un_anno = _indietro(date_, 365)
    sempre = j - _indietro(date_, 364) >= 320                                # mercato aperto 7 giorni su 7 (crypto)
    q, mese = (365, 30) if sempre else (252, 20)
    var = lambda giorni: round((p[j] / p[_indietro(date_, giorni)] - 1) * 100, 2)
    anno = s[j][0][:4] + "-01-01"
    i = j
    while i > 0 and s[i - 1][0] >= anno:
        i -= 1
    m = sum(p[-200:]) / 200
    v = _vol(p, mese, j, q)
    storia = [_vol(p, mese, k, q) for k in range(j, max(mese + 1, j - 5 * q), -5)]
    sei = _indietro(date_, 182)
    passo = [round(sei + (j - sei) * k / 29) for k in range(30)]            # ultimi 6 mesi in 30 punti
    return {"g": s[j][0], "p": round(p[j], 6 if p[j] < 10 else 2), "a1": round((p[j] / p[j - 1] - 1) * 100, 2), "a5": var(7), "a20": var(30),
            "a60": var(91), "a252": var(365), "r": rsi(p),
            "y": round((p[j] / p[max(0, i - 1)] - 1) * 100, 2), "m": round(m, 6 if m < 10 else 2), "d": round((p[j] / m - 1) * 100, 1),
            "hi": round(max(p[un_anno:]), 6 if p[j] < 10 else 2), "lo": round(min(p[un_anno:]), 6 if p[j] < 10 else 2),
            "g60": round(_vol(p, 60, j) / math.sqrt(252), 3), "v": round(v, 1), "vp": round(100 * sum(1 for x in storia if x < v) / len(storia)), "s": round(v / math.sqrt(52), 2),
            "l": [round(100 * p[k] / p[passo[0]], 1) for k in passo]}


def correlazione(a, b, n):
    """Correlazione dei rendimenti giornalieri sugli ultimi n giorni in comune, None se non bastano."""
    A, B = dict(_pulisci(a)), dict(_pulisci(b))
    g = sorted(set(A) & set(B))[-(n + 1):]
    if len(g) < n + 1:
        return None
    x = [math.log(A[g[i]] / A[g[i - 1]]) for i in range(1, len(g))]
    y = [math.log(B[g[i]] / B[g[i - 1]]) for i in range(1, len(g))]
    mx, my = sum(x) / n, sum(y) / n
    sx, sy = sum((v - mx) ** 2 for v in x), sum((v - my) ** 2 for v in y)
    return round(sum((u - mx) * (w - my) for u, w in zip(x, y)) / math.sqrt(sx * sy), 2) if sx and sy else None


def finestra(smart):
    """Prossima finestra stagionale AFFIDABILE (regole di stagionale_curva) sul periodo piu' lungo, None se non c'e'."""
    for a in ("20", "15", "10"):
        f = (((smart or {}).get("anni") or {}).get(a) or {}).get("finestra") or {}
        if f.get("affidabile") and f.get("entrata") and f.get("uscita"):
            return {"dal": f["entrata"], "al": f["uscita"], "su": f.get("a_favore"), "n": f.get("n"), "med": f.get("mediana"),
                    "verso": f.get("verso")}
    return None


def calcola(d1, smart=None, forn=None):
    """d1 = {simbolo: [[giorno, o, h, l, c], ...]}, smart = {simbolo: blocco "smart" della Stagionalita'} -> il quadro.
    forn = schede dei nuovi fornitori (forniture.py): i loro mercati entrano nel quadro senza toccare l'elenco MERCATI."""
    from . import forniture
    m, nuovi = {}, forniture.simboli(forn) if forn else set()
    for sym, d in sorted(d1.items()):
        if sym not in MERCATI and sym not in nuovi:
            continue
        try:
            r = riga(d)
        except (ArithmeticError, ValueError, TypeError) as e:
            log.warning("quadro dell'agente: %s saltato (%s: %s)", sym, type(e).__name__, e)
            continue
        if r:
            f = finestra((smart or {}).get(sym))
            m[sym] = dict(r, f=f) if f else r
    if not m:
        return None
    al = max(r["g"] for r in m.values())
    vecchi = [s for s, r in m.items() if _giorni(r["g"], al) > MAX_ETA]     # dato fermo: si scarta, non si mostra
    for s in vecchi:
        log.warning("quadro dell'agente: %s fermo al %s, tolto", s, m[s]["g"])
        del m[s]
    c = []
    d1 = {s: d for s, d in d1.items() if s in m}
    for a, b, segno in LEGAMI:
        if a in m and b in m:
            v = correlazione(d1[a], d1[b], 63), correlazione(d1[a], d1[b], 252)
            if None not in v:
                c.append([a, b, v[0], v[1], segno])
    q = {"al": al, "v": 1, "m": m, "c": c}
    if forn and (forn["mercati"] or forn["dati"]):
        # un mercato nuovo senza candele nel ramo non si promette: resta fuori finche' non arrivano
        q["forn"] = {"mercati": [x for x in forn["mercati"] if x["s"] in m], "dati": forn["dati"]}
        for x in forn["mercati"]:
            if x["s"] not in m:
                log.warning("forniture: %s senza candele (%s), non mostrato", x["k"], x["s"])
    return q


def _giorni(a, b):
    from datetime import date
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


def parte_basic(q):
    """Le sole righe aperte al Basic, senza stagionalita' (tranne EUR/USD) e senza legami con mercati chiusi."""
    from . import forniture
    f = q.get("forn")
    ap = set(APERTI) | ({x["s"] for x in f["mercati"] if not x["p"]} if f else set())
    m = {s: ({k: v for k, v in r.items() if k != "f"} if s != "EURUSD.FOREX" else r) for s, r in q["m"].items() if s in ap}
    b = {"al": q["al"], "v": q["v"], "m": m, "c": [x for x in q["c"] if x[0] in APERTI and x[1] in APERTI]}
    if f:
        b["forn"] = forniture.parte_basic(f)
    return b


def nel_sito(d1, smart, dest):
    """Scrive <dest>/agente_quadro.json: completo e protetto per Premium, con in chiaro la sola parte Basic. -> n. mercati."""
    from . import forniture, premium
    try:
        forn = forniture.leggi()
    except Exception as e:                                               # noqa: BLE001  una scheda sbagliata non ferma il quadro
        log.warning("forniture non lette (%s: %s)", type(e).__name__, e)
        forn = None
    q = calcola(d1, smart, forn)
    if not q:
        log.warning("quadro dell'agente: nessuna storia giornaliera, file non scritto")
        return 0
    os.makedirs(dest, exist_ok=True)
    with open(os.path.join(dest, NOME), "w", encoding="utf-8") as fh:
        json.dump(premium.file_premium(q, parte_basic(q)), fh, separators=(",", ":"))
    log.info("quadro dell'agente: %d mercati al %s, %d legami, %d finestre stagionali", len(q["m"]), q["al"], len(q["c"]),
             sum(1 for r in q["m"].values() if r.get("f")))
    return len(q["m"])


if __name__ == "__main__":
    D1 = {}
    for n in sorted(os.listdir(sys.argv[1])):
        if n.endswith(".json"):
            with open(os.path.join(sys.argv[1], n), encoding="utf-8") as fh:
                D1[n[:-5]] = json.load(fh).get("d")
    Q = calcola(D1)
    if len(sys.argv) > 2:
        with open(sys.argv[2], "w", encoding="utf-8") as fh:
            json.dump(Q, fh, separators=(",", ":"))
    for s, r in Q["m"].items():
        print(s, {k: v for k, v in r.items() if k != "l"})
    print(Q["c"])

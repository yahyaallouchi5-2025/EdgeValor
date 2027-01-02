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
                          dd: drawdown massimo degli ultimi 5 anni in %,
                          st: 12 mesi [anni, anni in rialzo, risultato tipico %] sugli ultimi 25 anni, come la risposta "come va di solito a gennaio?",
                          k: {guida: [correlazione 63 sedute, 252 sedute, quanto si muove per ogni +1% della guida, anni con lo stesso segno, anni]}
                             verso dollaro, S&P 500, petrolio, oro e Treasury a 10 anni ("se il dollaro perde il 3%", "slegato dal dollaro"),
                          f: prossima finestra stagionale, SOLO se affidabile {dal, al, su, n, med, verso}}},
   "c": [[simbolo A, simbolo B, correlazione a 63 sedute, a 252 sedute, segno abituale]]}

PREMIUM: la tendenza, la stagionalita' (f, st) e i legami (k) dei mercati sono dati Premium. Il file completo e' protetto (premium.file_premium);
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


# le guide: chi muove gli altri. Il legame si misura anno per anno: vale solo se il segno si ripete
GUIDE = {"DXY": "DXY.INDX", "SP500": "GSPC.INDX", "WTI": "USO.US", "GOLD": "XAUUSD.FOREX", "US10Y": "IEF.US"}
ANNI_MESI = 25                      # la stessa finestra della risposta sulla stagionalita' (web/agente/3_ragiona.js, stagPeriodo)


# v9.798 (quarta ispezione, punto 8) IL PETROLIO E' IL BARILE, NON L'ETF: nel 2026 USO ha fatto +97% e il barile +41%, perche' l'ETF tiene future che
#   si rinnovano ogni mese. Nel quadro le candele di USO e BNO si riportano sul prezzo ufficiale (FRED/EIA, ramo storico), come nell'agente (3_ragiona.js)
BARILE = {"USO.US": "DCOILWTICO.csv", "BNO.US": "DCOILBRENTEU.csv"}


def _spot(nome):
    """{giorno: prezzo del barile} dall'archivio storico, {} se il file manca."""
    import csv
    from . import storico
    f = os.path.join(storico.CARTELLA, nome)
    if not os.path.exists(f):
        return {}
    out = {}
    with open(f, encoding="utf-8") as fh:
        for x in csv.reader(fh):
            try:
                v = float(x[1])
            except (ValueError, IndexError):
                continue
            if v > 0:
                out[x[0]] = v
    return out


def barile(sim, d, spot=None):
    """Le righe [giorno, o, h, l, c] dell'ETF riportate sul prezzo del barile; dopo l'ultimo dato ufficiale valgono le variazioni dell'ETF."""
    if sim not in BARILE:
        return d
    s = _spot(BARILE[sim]) if spot is None else spot
    if len(s) < 300:
        return d
    f, out = None, []
    for r in sorted((r for r in d or [] if r and len(r) > 4 and r[4] and r[4] > 0), key=lambda r: r[0]):
        if r[0] in s:
            f = s[r[0]] / r[4]
        if f:
            out.append([r[0]] + [x * f if x else x for x in r[1:5]] + list(r[5:]))
    return out or d


# v9.810 materie prime del report COT che le candele orarie non coprono: la tavola dell'agente le mostrava senza prezzo ("il dato del cotone di un mese manca", giro 56),
# mentre le chiusure giornaliere sono gia' nel nostro archivio (storico/yahoo, aggiornate ogni giorno da portafogli.prezzi). Nel quadro il nome e' "cot:" + codice del mercato
MATERIE = ("COFFEE", "COCOA", "COTTON", "HEATOIL", "RICE", "OJ", "CATTLE", "FEEDER", "HOGS", "KCWHEAT", "SOYOIL", "SOYMEAL")


def materie(cartella=None):
    """{"cot:COFFEE": [[giorno, c, c, c, c], ...]} dalle chiusure in archivio; i mercati senza file si saltano."""
    from . import portafogli
    from .config import PREZZI_YAHOO
    out = {}
    for k in MATERIE:
        pts = portafogli._leggi(cartella or portafogli.CARTELLA, PREZZI_YAHOO[k][0])
        if len(pts) >= MIN_GIORNI:
            out["cot:" + k] = [[g, c, c, c, c] for g, c in pts]
    if len(out) < len(MATERIE):
        log.info("quadro dell'agente: %d materie prime su %d dall'archivio", len(out), len(MATERIE))
    return out


# v9.816 IL PREZZO VERO DI RAME, CEREALI, ZUCCHERO, BENZINA E GAS. Il terminale li segue con un ETF, che da' le variazioni ma non il prezzo: a "quanto costa il rame?" l'agente rispondeva
# "non ho la quotazione", mentre la chiusura del contratto e' gia' nel nostro archivio (storico/yahoo; per il gas il prezzo ufficiale di Henry Hub, dell'EIA). Solo Premium, come quei mercati
QUOTE = {"COPPER": ("HG=F", "$/lb"), "WHEAT": ("ZW=F", "\u00a2/bu"), "CORN": ("ZC=F", "\u00a2/bu"), "SOY": ("ZS=F", "\u00a2/bu"), "SUGAR": ("SB=F", "\u00a2/lb"),
         "GASOLINE": ("RB=F", "$/gal"), "NATGAS": ("DHHNGSP", "$/MMBtu")}
QUOTE_ETA = 14                      # piu' vecchia di due settimane non si dice


def quotazioni(cartella=None, oggi=None):
    """{"COPPER": {"p": 5.98, "u": "$/lb", "g": "2026-12-31", "a1", "a20", "y", "hi", "lo"}, ...} dalle chiusure in archivio; chi manca o e' vecchio si salta."""
    from datetime import date
    from . import portafogli
    base, out = cartella or portafogli.CARTELLA, {}
    for k, (t, u) in QUOTE.items():
        pts = portafogli._leggi(base, t) if "=" in t else _serie(os.path.join(base, t + ".csv"))
        try:
            r = riga([[g, c, c, c, c] for g, c in pts]) if len(pts) >= MIN_GIORNI else None
        except (ArithmeticError, ValueError, TypeError) as e:
            log.warning("quotazione %s non calcolata (%s: %s)", k, type(e).__name__, e)
            r = None
        if r and _giorni(r["g"], oggi or date.today().isoformat()) <= QUOTE_ETA:
            out[k] = {"p": pts[-1][1], "u": u, "g": r["g"], **{x: r[x] for x in ("a1", "a20", "y", "hi", "lo") if r.get(x) is not None}}
    log.info("quotazioni dei contratti: %d su %d", len(out), len(QUOTE))
    return out


def _serie(percorso):
    """Una serie ufficiale dell'archivio (data,valore) -> [(giorno, numero)]; le righe vuote si saltano."""
    import csv
    try:
        with open(percorso, encoding="utf-8") as f:
            rd = csv.reader(f)
            next(rd, None)
            return [(r[0], float(r[1])) for r in rd if len(r) == 2 and r[1] not in ("", ".")]
    except (OSError, ValueError):
        return []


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
    # v9.756 (1/1/2027): finche' le borse non hanno una seduta dell'anno nuovo "da inizio anno" e' l'anno appena chiuso (3z9e_anno.js lo scrive). Le crypto
    # scambiano anche il 1° gennaio: nei primi 4 giorni si misurano sull'anno chiuso, come tutto il resto, altrimenti valgono lo 0% accanto a dodici mesi degli altri
    a0, fine = int(s[j][0][:4]), j
    if sempre and s[j][0][5:] <= "01-04":
        a0 -= 1
        while fine > 0 and s[fine][0][:4] > str(a0):
            fine -= 1
    anno = "%d-01-01" % a0
    i = fine
    while i > 0 and s[i - 1][0] >= anno:
        i -= 1
    m = sum(p[-200:]) / 200
    v = _vol(p, mese, j, q)
    storia = [_vol(p, mese, k, q) for k in range(j, max(mese + 1, j - 5 * q), -5)]
    sei = _indietro(date_, 182)
    passo = [round(sei + (j - sei) * k / 29) for k in range(30)]            # ultimi 6 mesi in 30 punti
    return {"g": s[j][0], "p": round(p[j], 6 if p[j] < 10 else 2), "a1": round((p[j] / p[j - 1] - 1) * 100, 2), "a5": var(7), "a20": var(30),
            "a60": var(91), "a252": var(365), "r": rsi(p),
            "y": round((p[fine] / p[max(0, i - 1)] - 1) * 100, 2), "m": round(m, 6 if m < 10 else 2), "d": round((p[j] / m - 1) * 100, 1),
            "hi": round(max(p[un_anno:]), 6 if p[j] < 10 else 2), "lo": round(min(p[un_anno:]), 6 if p[j] < 10 else 2),
            "g60": round(_vol(p, 60, j) / math.sqrt(252), 3), "v": round(v, 1), "vp": round(100 * sum(1 for x in storia if x < v) / len(storia)), "s": round(v / math.sqrt(52), 2),
            "l": [round(100 * p[k] / p[passo[0]], 1) for k in passo], "dd": drawdown5(p, q), "st": mesi_soliti(s)}


def mesi_soliti(s):
    """12 righe [anni, anni in rialzo, risultato tipico %]: ultima chiusura del mese contro l'ultima del mese prima, sui 25 anni CHIUSI prima di
    quello in corso, come la scheda Stagionalita' (10c_stag_smart.js, finestraScelta); None sotto 8 anni."""
    from statistics import median
    fine = {}
    for g, c in s:
        fine[g[:7]] = c
    k, anno = sorted(fine), int(s[-1][0][:4])
    mesi = [[] for _ in range(12)]
    for a, b in zip(k, k[1:]):
        if anno - ANNI_MESI <= int(b[:4]) < anno:
            mesi[int(b[5:7]) - 1].append((fine[b] / fine[a] - 1) * 100)
    out = []
    for m in mesi:
        out.append([len(m), sum(1 for x in m if x > 0), round(median(m), 2)] if len(m) >= 8 else None)
    return out if any(out) else None


def drawdown5(p, q):
    """Drawdown massimo % sugli ultimi 5 anni di chiusure (q = chiusure in un anno)."""
    alto, dd = 0, 0
    for x in p[-5 * q:]:
        alto = max(alto, x)
        dd = max(dd, 1 - x / alto)
    return round(100 * dd, 1)


def guida(a, b):
    """Legame tra un mercato e la sua guida: [corr 63, corr 252, mossa per ogni +1% della guida, anni con lo stesso segno, anni misurati], None se corto."""
    A, B = dict(a), dict(b)
    g = sorted(set(A) & set(B))
    if len(g) < 260:
        return None
    x = [math.log(A[g[i]] / A[g[i - 1]]) for i in range(1, len(g))]
    y = [math.log(B[g[i]] / B[g[i - 1]]) for i in range(1, len(g))]

    def misura(u, w):
        n = len(u)
        mu, mw = sum(u) / n, sum(w) / n
        su, sw = sum((v - mu) ** 2 for v in u), sum((v - mw) ** 2 for v in w)
        c = sum((v - mu) * (z - mw) for v, z in zip(u, w))
        return (c / math.sqrt(su * sw), c / sw) if su and sw else (0, 0)
    anno, beta = misura(x[-252:], y[-252:])
    per = {}
    for i in range(1, len(g)):
        per.setdefault(g[i][:4], []).append(i - 1)
    segni = [misura([x[i] for i in v], [y[i] for i in v])[0] for a_, v in sorted(per.items())[-10:] if len(v) >= 120]
    return [round(misura(x[-63:], y[-63:])[0], 2), round(anno, 2), round(beta, 2), sum(1 for c in segni if c * anno > 0), len(segni)]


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


def _unisci(d, x):
    """La storia lunga (d1x) davanti al giornaliero (d1), come fa il grafico: solo i giorni piu' vecchi del primo di d1."""
    return [r for r in x if r and r[0] < d[0][0]] + d if x and d else d


def calcola(d1, smart=None, forn=None, lunghe=None):
    """d1 = {simbolo: [[giorno, o, h, l, c], ...]}, smart = {simbolo: blocco "smart" della Stagionalita'}, lunghe = {simbolo: storia dal 2000} -> il quadro.
    forn = schede dei nuovi fornitori (forniture.py): i loro mercati entrano nel quadro senza toccare l'elenco MERCATI."""
    from . import forniture
    m, nuovi = {}, forniture.simboli(forn) if forn else set()
    if lunghe:
        d1 = {s: _unisci(sorted(d or [], key=lambda r: r[0]), lunghe.get(s)) for s, d in d1.items()}
    d1 = {s: barile(s, d) for s, d in d1.items()}
    for sym, d in sorted(d1.items()):
        if sym not in MERCATI and sym not in nuovi and not sym.startswith("cot:"):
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
    puliti = {s: _pulisci(d) for s, d in d1.items()}
    for s, r in m.items():                                                  # i legami con le guide, misurati anno per anno
        k = {n: guida(puliti[s], puliti[g]) for n, g in GUIDE.items() if g in puliti and g != s}
        k = {n: v for n, v in k.items() if v}
        if k:
            r["k"] = k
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
    chiusi = ("f", "st", "k")
    m = {s: {k: v for k, v in r.items() if k not in chiusi or k != "k" and s == "EURUSD.FOREX"} for s, r in q["m"].items() if s in ap}
    b = {"al": q["al"], "v": q["v"], "m": m, "c": [x for x in q["c"] if x[0] in APERTI and x[1] in APERTI]}
    if f:
        b["forn"] = forniture.parte_basic(f)
    return b


def nel_sito(d1, smart, dest, lunghe=None):
    """Scrive <dest>/agente_quadro.json: completo e protetto per Premium, con in chiaro la sola parte Basic. -> n. mercati."""
    from . import forniture, premium
    try:
        forn = forniture.leggi()
    except Exception as e:                                               # noqa: BLE001  una scheda sbagliata non ferma il quadro
        log.warning("forniture non lette (%s: %s)", type(e).__name__, e)
        forn = None
    q = calcola(d1, smart, forn, lunghe)
    if not q:
        log.warning("quadro dell'agente: nessuna storia giornaliera, file non scritto")
        return 0
    try:
        q["quo"] = quotazioni()                                          # la parte Basic non la porta: parte_basic copia solo cio' che elenca
    except Exception as e:                                               # noqa: BLE001  senza quotazioni restano le variazioni degli ETF
        log.warning("quotazioni dei contratti non lette (%s: %s)", type(e).__name__, e)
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
    X, DX = {}, os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), "d1x")
    for n in sorted(os.listdir(DX)) if os.path.isdir(DX) else []:
        if n.endswith(".json"):
            with open(os.path.join(DX, n), encoding="utf-8") as fh:
                X[n[:-5]] = json.load(fh).get("d")
    Q = calcola(D1, lunghe=X)
    if len(sys.argv) > 2:
        with open(sys.argv[2], "w", encoding="utf-8") as fh:
            json.dump(Q, fh, separators=(",", ":"))
    for s, r in Q["m"].items():
        print(s, {k: v for k, v in r.items() if k != "l"})
    print(Q["c"])

# -*- coding: utf-8 -*-
"""
ambiente.py - v9.586 AMBIENTE DI MERCATO USA (Quadro economico, dettaglio USA). Prende il posto di modalita.py.

IDEA (Ned Davis, "Being Right or Making Money", 3a ed. 2014, cap. 3): tante misure semplici, ognuna +1 (favorevole),
  0 (neutra) o -1 (sfavorevole), sommate. Non prevede il prezzo: misura QUANTO E' PROBABILE UN DRAWDOWN AMPIO.
LE SETTE MISURE (soglie del libro; il trend vale doppio, come nel libro)
  trend        media a 50 giorni dell'S&P 500 sopra (+1) o sotto (-1) quella a 200
  prezzo_tassi S&P 500 sopra la media a 12 mesi E tassi a 3 mesi sotto la media a 10 mesi = +1; il contrario = -1
  credito      rendimento delle obbligazioni aziendali Baa: in 6 mesi sceso oltre il 3% = +1, salito oltre il 6% = -1
  tasso10      Treasury 10 anni contro la sua tendenza di 70 settimane, fascia di 0,4 deviazioni su 3 anni
  materie      prezzi delle materie prime (PPI): in un anno -4% o meno = +1, oltre +8,2% = -1
  finanziari   XLF (media 10 giorni) oltre 0,9 deviazioni dalla media a 200 giorni
  vix          VIX oltre 1 deviazione dalla media di un anno (alto = +1: paura gia' nei prezzi; basso = -1)
PUNTEGGIO = somma pesata / massimo possibile, da -100 a +100. >= +30 FAVOREVOLE, <= -30 SFAVOREVOLE (soglie del libro).
CONFERMA: uno stato nuovo vale dopo 7 giorni di borsa di fila (niente avanti e indietro vicino alla soglia).
STUDIO (studi/studio_ned_davis.py, 23/12/2026): S&P 500 dal 1973, FREQ = quante volte su 100 ha perso oltre il 10% nei 3
  mesi dopo, per stato. La differenza resta dopo ottobre 2014 (dati successivi al libro) ma con pochi episodi: SOLO CONTESTO.
DATI: S&P 500, XLF, DGS10 e DTB3 dall'archivio (storico/); VIXCLS, DBAA e PPIACO in storico/ambiente.json, riscaricate
  ogni RIFAI_ORE ore. Se la fonte non risponde resta la copia salvata: la sezione non sparisce mai.
DEBUG: python -m unittest tests.test_ambiente -v
"""
import csv
import json
import os
from bisect import bisect_right
from datetime import date, datetime, timedelta, timezone

from .log import log

FILE = "ambiente.json"
DAL = "2008-01-01"             # inizio dei calcoli: servono ~4 anni e mezzo prima del primo stato valido
GRAFICO_DAL = "2016-01-01"     # inizio del grafico
RIFAI_ORE = 12
CONFERMA = 7
SOGLIA = 30
SERIE = ("VIXCLS", "DBAA", "PPIACO")
PESI = {"trend": 2, "prezzo_tassi": 1, "credito": 1, "tasso10": 1, "materie": 1, "finanziari": 1, "vix": 1}
STATI = ("SFAVOREVOLE", "NEUTRO", "FAVOREVOLE")
FREQ = {"SFAVOREVOLE": 28, "NEUTRO": 14, "FAVOREVOLE": 7}     # studio del 23/12/2026, stato confermato, S&P 500 dal 1973


# --------------------------------------------------------------------------- piccoli attrezzi (senza librerie)
def _csv(f):
    """[(data, valore)] da un file data,valore dell'archivio. [] se manca."""
    out = []
    if os.path.exists(f):
        with open(f, encoding="utf-8") as fh:
            for r in csv.reader(fh):
                try:
                    out.append((r[0], float(r[1])))
                except (ValueError, IndexError):
                    continue
    return out


def _allinea(punti, giorni, ritardo=0):
    """Ultimo valore GIA' PUBBLICATO a ogni giorno di borsa (ritardo = giorni tra la data del dato e l'uscita)."""
    p = sorted((((date.fromisoformat(d) + timedelta(days=ritardo)).isoformat() if ritardo else d), v)
               for d, v in punti if v is not None)
    date_p = [x[0] for x in p]
    out = []
    for g in giorni:
        i = bisect_right(date_p, g)
        out.append(p[i - 1][1] if i else None)
    return out


def _finestra(x, n, minimo=None):
    """(media, deviazione standard campionaria) mobili su n valori; None finche' non ce ne sono almeno `minimo`."""
    minimo = minimo or n
    med, dev, s, q, k = [], [], 0.0, 0.0, 0
    base = next((v for v in x if v is not None), 0.0)          # si toglie una costante: somme piu' precise
    for i, v in enumerate(x):
        if v is not None:
            s, q, k = s + v - base, q + (v - base) ** 2, k + 1
        if i >= n and x[i - n] is not None:
            w = x[i - n] - base
            s, q, k = s - w, q - w * w, k - 1
        if k >= minimo and k > 1:
            med.append(s / k + base)
            dev.append((max(0.0, q - s * s / k) / (k - 1)) ** 0.5)
        else:
            med.append(None)
            dev.append(None)
    return med, dev


def _scarto_tendenza(y, n):
    """Distanza dell'ultimo valore dalla retta di regressione degli ultimi n (il "tasso contro la sua tendenza")."""
    out, m = [None] * len(y), (n - 1) / 2
    den = sum((j - m) ** 2 for j in range(n))
    for i in range(n - 1, len(y)):
        w = y[i - n + 1:i + 1]
        if None in w:
            continue
        my = sum(w) / n
        k = sum((j - m) * v for j, v in enumerate(w)) / den
        out[i] = w[-1] - (my + k * m)
    return out


def _tre(v, giu, su, inverso=False):
    """+1 sopra `su`, -1 sotto `giu`, 0 in mezzo (rovesciato se inverso). None se manca qualcosa."""
    if v is None or giu is None or su is None:
        return None
    r = 1 if v > su else -1 if v < giu else 0
    return -r if inverso else r


# --------------------------------------------------------------------------- il modello
def misure(giorni, sp, xlf, t10, t3m, serie):
    """Le sette misure giorno per giorno: {nome: [+1/0/-1/None]} + i valori che servono ai testi della scheda."""
    G = giorni
    x10, x3, baa = _allinea(t10, G, 1), _allinea(t3m, G), _allinea(serie.get("DBAA") or [], G, 1)
    vix, fin = _allinea(serie.get("VIXCLS") or [], G), _allinea(xlf, G)
    ppi = serie.get("PPIACO") or []
    ann = [(ppi[i][0], (ppi[i][1] / ppi[i - 12][1] - 1) * 100) for i in range(12, len(ppi)) if ppi[i - 12][1]]
    mat = _allinea(ann, G, 45)
    m50, m200, m252 = _finestra(sp, 50)[0], _finestra(sp, 200)[0], _finestra(sp, 252)[0]
    mt = _finestra(x3, 210)[0]
    sc = _scarto_tendenza(x10, 350)
    msc, dsc = _finestra(sc, 780, 500)
    f10, (f200, fd) = _finestra(fin, 10)[0], _finestra(fin, 200)
    vm, vd = _finestra(vix, 252)
    b6 = [(baa[i] / baa[i - 126] - 1) * 100 if i >= 126 and baa[i] and baa[i - 126] else None for i in range(len(G))]
    n = range(len(G))

    def banda(m, d, k):
        return (None, None) if m is None or d is None else (m - k * d, m + k * d)

    def pt(i):
        if m252[i] is None or mt[i] is None:
            return None
        p, giu, su = sp[i] > m252[i], x3[i] < mt[i], x3[i] > mt[i] + 0.1
        return 1 if p and giu else -1 if not p and su else 0

    M = {"trend": [None if m200[i] is None else 1 if m50[i] > m200[i] else -1 for i in n],
         "prezzo_tassi": [pt(i) for i in n],
         "credito": [_tre(b6[i], -3, 6, True) for i in n],
         "tasso10": [_tre(sc[i], *banda(msc[i], dsc[i], 0.4), True) for i in n],
         "materie": [_tre(mat[i], -4, 8.2, True) for i in n],
         "finanziari": [_tre(f10[i], *banda(f200[i], fd[i], 0.9)) for i in n],
         "vix": [_tre(vix[i], *banda(vm[i], vd[i], 1)) for i in n]}
    u = len(G) - 1
    val = {"credito": b6[u], "materie": mat[u],
           "sopra12": None if m252[u] is None else sp[u] > m252[u],
           "tassi": None if mt[u] is None else -1 if x3[u] < mt[u] else 1 if x3[u] > mt[u] + 0.1 else 0}
    return M, val


def punteggi(M):
    """Punteggio da -100 a +100 di ogni giorno; None finche' mancano le quattro misure di base."""
    out = []
    for i in range(len(M["trend"])):
        if None in (M[k][i] for k in ("trend", "prezzo_tassi", "credito", "tasso10")):
            out.append(None)
            continue
        ok = [k for k in PESI if M[k][i] is not None]
        out.append(100.0 * sum(PESI[k] * M[k][i] for k in ok) / sum(PESI[k] for k in ok))
    return out


def stato(p):
    return None if p is None else "FAVOREVOLE" if p >= SOGLIA else "SFAVOREVOLE" if p <= -SOGLIA else "NEUTRO"


def confermati(grezzi, n=CONFERMA):
    """[(indice del PRIMO giorno del nuovo stato, indice della conferma, stato)] dei cambi confermati: lo stato nuovo
    deve durare n giorni di borsa di fila. grezzi = stato di ogni giorno (None = non calcolabile)."""
    out, cur, serie = [], None, 0
    for i, st in enumerate(grezzi):
        if st is None:
            serie = 0
            continue
        serie = serie + 1 if i and grezzi[i - 1] == st else 1
        if st != cur and serie >= n:
            cur = st
            out.append((i - n + 1, i, st))
    return out


def per_giorno(cambi, n_giorni):
    """Stato CONFERMATO di ogni giorno (dal giorno della conferma: mai conoscenza del futuro)."""
    out = [None] * n_giorni
    for j, (_, b, st) in enumerate(cambi):
        fine = cambi[j + 1][1] if j + 1 < len(cambi) else n_giorni
        out[b:fine] = [st] * (fine - b)
    return out


# --------------------------------------------------------------------------- dati e uscita
def aggiorna_cache(cartella, scarica=True, adesso=None, get=None):
    """Serie di storico/ambiente.json; se hanno piu' di RIFAI_ORE ore si riscaricano. Una serie fallita resta com'era."""
    f = os.path.join(cartella, FILE)
    try:
        with open(f, encoding="utf-8") as fh:
            c = json.load(fh)
    except (OSError, ValueError):
        c = {}
    adesso = adesso or datetime.now(timezone.utc)
    try:
        fresca = adesso - datetime.fromisoformat(c.get("agg", "")) < timedelta(hours=RIFAI_ORE)
    except ValueError:
        fresca = False
    if fresca or not scarica:
        return c.get("serie") or {}
    if get is None:
        from .fonti import get_fred as get
    S, riuscite = c.setdefault("serie", {}), 0
    for sid in SERIE:
        try:
            nuovi = [[d, v] for d, v in get(sid, DAL) if v is not None]
            vecchi = S.get(sid) or []
            if not nuovi or (vecchi and nuovi[-1][0] < vecchi[-1][0]) or len(nuovi) < len(vecchi) * 0.9:
                log.warning("ambiente: %s arrivata incompleta (%d punti), tengo la copia salvata", sid, len(nuovi))
                continue
            S[sid] = nuovi
            riuscite += 1
        except Exception as e:
            log.warning("ambiente: %s non scaricata (%s), tengo la copia salvata", sid, e)
    if riuscite == len(SERIE):                               # con un buco si riprova gia' al prossimo giro
        c["agg"] = adesso.isoformat(timespec="minutes")
    try:
        with open(f + ".tmp", "w", encoding="utf-8") as fh:
            json.dump(c, fh, separators=(",", ":"))
        os.replace(f + ".tmp", f)
    except OSError as e:
        log.warning("ambiente: cache non salvata (%s)", e)
    return S


def calcola(cartella, scarica=True, get=None):
    """Blocco per la pagina, o None se l'archivio non basta:
    {stato, punti, da, conf, prima, attesa?, n, voci: {misura: +1/0/-1}, val, freq,
     g: {dal: data della prima settimana, p: [prezzo di fine settimana], s: "012..." (stato: indice in STATI)}}"""
    if not cartella:
        return None
    y = os.path.join(cartella, "yahoo")
    px = [(d, p) for d, p in _csv(os.path.join(y, "_GSPC.csv")) if d >= DAL and p > 0]
    if len(px) < 1500:
        return None
    G, sp = [d for d, _ in px], [p for _, p in px]
    S = aggiorna_cache(cartella, scarica, get=get)
    M, val = misure(G, sp, _csv(os.path.join(y, "XLF.csv")), _csv(os.path.join(cartella, "DGS10.csv")),
                    _csv(os.path.join(cartella, "DTB3.csv")), S)
    P = punteggi(M)
    grezzi = [stato(p) for p in P]
    c = confermati(grezzi)
    if not c or P[-1] is None:
        log.warning("ambiente di mercato: dati insufficienti (%s)", ", ".join(k for k in PESI if M[k][-1] is None) or "storia")
        return None
    a, b, st = c[-1]
    out = {"stato": st, "punti": round(P[-1]), "da": G[a], "conf": G[b], "prima": c[-2][2] if len(c) > 1 else None,
           "n": CONFERMA, "data": G[-1], "freq": [FREQ[x] for x in STATI],
           "voci": {k: M[k][-1] for k in PESI if M[k][-1] is not None},
           "val": {k: round(v, 1) if isinstance(v, float) else v for k, v in val.items() if v is not None}}
    if grezzi[-1] != st:
        g = next((i for i, x in enumerate(reversed(grezzi)) if x != grezzi[-1]), len(grezzi))
        out["attesa"] = {"stato": grezzi[-1], "giorni": g}
    # grafico: ultimo giorno di borsa di ogni settimana (lunedi' = chiave), prezzo intero e stato confermato
    conf, sett = per_giorno(c, len(G)), {}
    for i, d in enumerate(G):
        if d >= GRAFICO_DAL and conf[i]:
            t = date.fromisoformat(d)
            sett[(t - timedelta(days=t.weekday())).isoformat()] = i
    ch = sorted(sett)
    if ch:
        out["g"] = {"dal": ch[0], "p": [round(sp[sett[k]]) for k in ch], "s": "".join(str(STATI.index(conf[sett[k]])) for k in ch)}
    log.info("ambiente di mercato: %s (punti %d, dal %s), misure %s", st, out["punti"], out["da"], out["voci"])
    return out

# -*- coding: utf-8 -*-
"""
onchain.py - v9.398 CICLO ON-CHAIN DI BITCOIN + HALVING (scheda Crypto, pubblico: lo vede anche Basic).

FONTE: Coin Metrics Community API (pubblica, senza chiave), dati giornalieri dal 2009. Nei testi per gli utenti la
  fonte NON si nomina (regola del sito: nessun fornitore di dati in pagina).
  Metriche scaricate: PriceUSD (prezzo), CapMVRVCur (MVRV), CapMrktCurUSD (capitalizzazione), SplyCur (monete in
  circolazione), IssTotUSD (ricavi dei minatori dalle nuove monete, in $), BlkCnt (blocchi minati nel giorno).

FORMULE (le stesse dell'anteprima approvata da Ya il 14/12/2026):
  capitalizzazione realizzata = capitalizzazione / MVRV   (CapRealUSD non e' nel piano pubblico: si ricava cosi')
  prezzo realizzato           = capitalizzazione realizzata / monete in circolazione (prezzo medio pagato dalla rete)
  NUPL                        = 1 - 1/MVRV                 (quota della rete in guadagno (+) o in perdita (-))
  Z-Score MVRV                = (cap. - cap. realizzata) / deviazione standard della cap. fino a quel giorno
  Mayer Multiple              = prezzo / media dei prezzi degli ultimi 200 giorni
  Puell Multiple              = ricavi dei minatori del giorno / media degli ultimi 365 giorni
  ZONE dell'MVRV: sotto 1 sottovalutato | 1-2,4 neutro | 2,4-3,5 caro | sopra 3,5 molto caro

STATISTICA DELLA ZONA (studio del 13/12/2026): si contano gli EPISODI, non i giorni (i giorni darebbero un falso 99%).
  Un episodio inizia il primo giorno in zona dopo almeno 30 giorni fuori. Si misura il prezzo 12 mesi dopo
  (solo episodi con 12 mesi gia' chiusi) e il ribasso massimo in quei 12 mesi. La statistica si MOSTRA solo se regge
  in tutti e due i periodi 2011-2018 e 2019-oggi (almeno 2 episodi per periodo, stessa direzione in maggioranza): la zona sotto 1 regge, le zone
  alte nel periodo recente no -> per quelle la card non mostra numeri.

HALVING: ogni 210.000 blocchi la ricompensa per blocco si dimezza. Altezza = somma dei blocchi giornalieri - 1
  (il blocco 0 e' del 03/01/2009). Data stimata = oggi + blocchi mancanti / media dei blocchi al giorno degli ultimi
  30 giorni. Solo fatti: nessuna statistica sul prezzo dopo l'halving (4 casi non reggono una verifica).

ANOMALIE (Ya: "cablati per le anomalie"): dato vecchio, MVRV fuori scala, salti impossibili di prezzo o di prezzo
  realizzato, blocchi al giorno impossibili. Con un'anomalia grave si mostra l'ULTIMO CALCOLO VALIDO
  (storico/onchain.json) con la sua data e la sorveglianza manda l'email al fondatore (stato.json -> "oc").
  RESET: non serve un archivio da azzerare. Ogni giro riscarica TUTTA la storia e ricalcola da capo, quindi un dato
  sbagliato sparisce da solo al giro dopo; il file salvato serve solo come paracadute.
DEBUG: python -c "from cot_radar import onchain as o; import json; d=o.calcola(o.scarica()); d.pop('storia'); print(json.dumps(d, indent=1))"
"""
import json
import math
import os
from datetime import date, datetime, timedelta, timezone
from statistics import median

from .log import log

CARTELLA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storico")
FILE = "onchain.json"
URL = ("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&frequency=1d&page_size=10000"
       "&metrics=PriceUSD,CapMVRVCur,CapMrktCurUSD,SplyCur,IssTotUSD,BlkCnt")
ZONE = (1.0, 2.4, 3.5)          # soglie dell'MVRV: zona 0 <1, 1 neutro, 2 caro, 3 molto caro
STAT_ZONE = (0, 2, 3)           # la zona neutra non ha una statistica (non e' un estremo)
PAUSA_EPISODIO = 30             # giorni fuori zona prima di contare un nuovo episodio
ORIZZONTE = 365                 # 12 mesi
DIVISIONE = "2019-01-01"        # verifica fuori campione: 2011-2018 contro 2019-oggi
MD_DAL = "2011-01-01"           # v9.478 MVRV giornaliero per gli indicatori del grafico di Bitcoin
STORIA_DAL = "2011-01-01"       # v9.399 grafico unico della scheda Crypto: tutta la storia, un punto a settimana
BLOCCHI_HALVING = 210000
# date ufficiali degli halving passati (UTC). I conteggi giornalieri possono sbagliare di un blocco a cavallo della
# mezzanotte (2024: blocco 840.000 alle 00:09 del 20/04): per le date gia' avvenute vale questa tabella.
HALVING_NOTI = {1: "2012-11-28", 2: "2016-07-09", 3: "2020-05-11", 4: "2024-04-20"}
GIORNI_VECCHIO = 3              # oltre 3 giorni senza dato nuovo: anomalia
MVRV_LIMITI = (0.2, 15.0)       # fuori da qui il dato e' sbagliato (storia: minimo ~0,4, massimo ~8)


def _json(url):
    import urllib.request
    req = urllib.request.Request(url, headers={"User-Agent": "edgevalor/onchain"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def _f(x):
    """Numero o None (campo assente, vuoto o non finito)."""
    try:
        v = float(x)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


# --------------------------------------------------------------------------- dati
def scarica(leggi=_json):
    """[{d, p, mvrv, cap, sply, iss, blk}] giorno per giorno, dal 2009 a ieri. Segue le pagine se ce ne sono altre."""
    righe, url, pagine = [], URL, 0
    while url and pagine < 20:
        js = leggi(url)
        for r in js.get("data") or []:
            righe.append({"d": str(r.get("time", ""))[:10], "p": _f(r.get("PriceUSD")), "mvrv": _f(r.get("CapMVRVCur")),
                          "cap": _f(r.get("CapMrktCurUSD")), "sply": _f(r.get("SplyCur")), "iss": _f(r.get("IssTotUSD")),
                          "blk": _f(r.get("BlkCnt"))})
        url, pagine = js.get("next_page_url"), pagine + 1
    righe.sort(key=lambda r: r["d"])
    log.info("on-chain: %d giorni scaricati (%s -> %s)", len(righe), righe[0]["d"] if righe else "-", righe[-1]["d"] if righe else "-")
    return righe


def zona(m):
    """0 sottovalutato, 1 neutro, 2 caro, 3 molto caro."""
    return sum(m >= s for s in ZONE)


def _media(v):
    v = [x for x in v if x is not None]
    return sum(v) / len(v) if v else None


# --------------------------------------------------------------------------- statistica per episodi
def episodi(giorni, z):
    """Primo giorno di ogni episodio in zona z (dopo almeno PAUSA_EPISODIO giorni fuori). giorni = [(data, prezzo, zona)]."""
    out, ultimo = [], None
    for d, _p, zz in giorni:
        if zz != z:
            continue
        g = date.fromisoformat(d)
        if ultimo is None or (g - ultimo).days > PAUSA_EPISODIO:
            out.append(d)
        ultimo = g
    return out


def statistica(giorni, z):
    """{zona, n, su, med, dd, dal, robusta, prima, dopo} sugli episodi con 12 mesi chiusi; None se nessuno.
    su = quanti con il prezzo piu' alto dopo 12 mesi; med = variazione mediana %; dd = ribasso peggiore % nei 12 mesi."""
    idx = {d: i for i, (d, _p, _z) in enumerate(giorni)}
    fine = date.fromisoformat(giorni[-1][0])
    casi = []
    for d in episodi(giorni, z):
        g0 = date.fromisoformat(d)
        if (fine - g0).days < ORIZZONTE:
            continue                                         # 12 mesi non ancora chiusi: non si conta
        i0, p0 = idx[d], giorni[idx[d]][1]
        dopo = [p for (dd, p, _z) in giorni[i0 + 1:] if (date.fromisoformat(dd) - g0).days <= ORIZZONTE]
        if not dopo or not p0:
            continue
        casi.append((d, (dopo[-1] / p0 - 1) * 100, (min(dopo) / p0 - 1) * 100))
    if not casi:
        return None
    su = sum(1 for c in casi if c[1] > 0)
    # verifica fuori campione: la maggioranza deve andare nella stessa direzione in tutti e due i periodi
    parti = [[c for c in casi if c[0] < DIVISIONE], [c for c in casi if c[0] >= DIVISIONE]]
    dir_tot = su * 2 > len(casi)
    robusta = len(casi) >= 5 and all(len(p) >= 2 and (sum(1 for c in p if c[1] > 0) * 2 > len(p)) == dir_tot for p in parti)
    return {"zona": z, "n": len(casi), "su": su, "med": round(median(c[1] for c in casi)), "dd": round(min(c[2] for c in casi)),
            "dal": casi[0][0][:4], "robusta": robusta,
            "prima": [len(parti[0]), sum(1 for c in parti[0] if c[1] > 0)], "dopo": [len(parti[1]), sum(1 for c in parti[1] if c[1] > 0)]}


# --------------------------------------------------------------------------- halving
def halving(righe):
    """{h, pross, manca, bpd, data, premio, dopo, ult, ciclo, storia} dai blocchi giornalieri. None se mancano."""
    cum, date_halv = 0, []
    for r in righe:
        if r["blk"] is None:
            continue
        prima = cum
        cum += r["blk"]
        # il blocco 210.000*k e' stato minato nel giorno in cui l'altezza (cum-1) lo supera
        k = int(prima // BLOCCHI_HALVING) + 1 if prima else 1
        while k * BLOCCHI_HALVING <= cum - 1:
            date_halv.append(HALVING_NOTI.get(k, r["d"]))
            k += 1
    if not cum:
        return None
    h = int(cum) - 1
    epoca = h // BLOCCHI_HALVING
    pross = (epoca + 1) * BLOCCHI_HALVING
    bpd = _media([r["blk"] for r in righe[-30:]])
    if not bpd:
        return None
    al = date.fromisoformat(righe[-1]["d"])
    data = al + timedelta(days=round((pross - h) / bpd))
    return {"h": h, "pross": pross, "manca": pross - h, "bpd": round(bpd, 1), "data": data.isoformat(),
            "premio": 50 / 2 ** epoca, "dopo": 50 / 2 ** (epoca + 1), "ult": date_halv[-1] if date_halv else None,
            "ciclo": round((h - epoca * BLOCCHI_HALVING) / BLOCCHI_HALVING * 100), "storia": date_halv}


# --------------------------------------------------------------------------- calcolo
def calcola(righe):
    """Blocco D.onchain. Solleva ValueError se i dati non bastano."""
    v = [r for r in righe if r["p"] and r["mvrv"] and r["cap"] and r["sply"]]
    if len(v) < 800:
        raise ValueError("on-chain: troppi pochi giorni validi (%d)" % len(v))
    ult = v[-1]
    rc = [r["cap"] / r["mvrv"] for r in v]                        # capitalizzazione realizzata
    pr = [c / r["sply"] for c, r in zip(rc, v)]                    # prezzo realizzato
    # Z-Score: deviazione standard della capitalizzazione fino a oggi (tutta la storia)
    caps = [r["cap"] for r in v]
    m = sum(caps) / len(caps)
    sd = math.sqrt(sum((c - m) ** 2 for c in caps) / len(caps))
    z = (ult["cap"] - rc[-1]) / sd if sd else None
    mayer = ult["p"] / _media([r["p"] for r in v[-200:]])
    iss = [r["iss"] for r in righe if r["iss"]]
    puell = iss[-1] / _media(iss[-365:]) if len(iss) >= 365 else None
    giorni = [(r["d"], r["p"], zona(r["mvrv"])) for r in v if r["d"] >= "2011-01-01"]   # come lo studio: dal 2011
    zo = zona(ult["mvrv"])
    gz = 0                                                         # giorni consecutivi nella zona di oggi
    for _d, _p, zz in reversed(giorni):
        if zz != zo:
            break
        gz += 1
    st = statistica(giorni, zo) if zo in STAT_ZONE else None
    # v9.399 STORIA per il grafico unico di Bitcoin (Ya: "gli indicatori li voglio vedere sul prezzo, come l'RSI"):
    #   un punto a settimana (stesso giorno della settimana di oggi) dal 2011:
    #   [data, prezzo, prezzo realizzato, MVRV, Mayer, Puell, prezzo / media 200 settimane]. NUPL in pagina: 1 - 1/MVRV.
    #   v9.583 media a 200 settimane (1.400 giorni): unico tra 11 indicatori provati a reggere in tutti e due i periodi
    #   (studi/studio_onchain_altri.py). A 12 mesi: sotto 1 +159% / +116%, sopra 3 -12% / -59% (fino al 2018 / dal 2019).
    ps = [r["p"] for r in v]
    iss_d = {r["d"]: r["iss"] for r in righe}
    iss_l = [r["iss"] for r in righe]
    pos = {r["d"]: i for i, r in enumerate(righe)}
    storia = []
    for i in range(len(v) - 1, -1, -7):
        r = v[i]
        if r["d"] < STORIA_DAL:
            break
        m200 = _media(ps[max(0, i - 199):i + 1])
        j = pos[r["d"]]
        m365 = _media(iss_l[max(0, j - 364):j + 1])
        pu = iss_d.get(r["d"]) / m365 if iss_d.get(r["d"]) and m365 and j >= 364 else None
        p = r["p"]
        storia.append([r["d"], round(p, 2 if p < 100 else 0), round(pr[i], 2 if pr[i] < 100 else 0), round(r["mvrv"], 3),
                       round(p / m200, 3) if m200 else None, None if pu is None else round(pu, 3),
                       round(p / _media(ps[i - 1399:i + 1]), 3) if i >= 1399 else None])
    storia.reverse()
    # v9.478 MVRV GIORNALIERO per gli indicatori del grafico di Bitcoin (MVRV Momentum, MVRV Giorni consecutivi):
    #   un valore per ogni giorno di calendario da MD_DAL all'ultimo giorno, MVRV x 1000 (intero, per pesare poco).
    #   Un giorno mancante nella fonte ripete il valore del giorno prima (si conta nel log).
    # v9.481 nello stesso calendario: "r" = prezzo realizzato del giorno (indicatore "Prezzo realizzato e fasce") e
    #   "p" = Puell Multiple x 1000 (indicatore dei minatori; 0 = non calcolabile, servono 365 giorni di ricavi).
    md, md_r, md_p, buchi = [], [], [], 0
    per_giorno = {r["d"]: r["mvrv"] for r in v if r["d"] >= MD_DAL}
    rp_giorno = {r["d"]: x for r, x in zip(v, pr)}
    puell_giorno, somma = {}, 0.0
    for j, r in enumerate(righe):                                  # media mobile a 365 giorni dei ricavi, in un passaggio
        somma += iss_l[j] or 0
        if j >= 365:
            somma -= iss_l[j - 365] or 0
        if j >= 364 and iss_l[j] and somma > 0:
            puell_giorno[r["d"]] = iss_l[j] / (somma / 365)
    if per_giorno:
        g, fine, prec = date.fromisoformat(min(per_giorno)), date.fromisoformat(ult["d"]), None
        md_dal = g.isoformat()
        while g <= fine:
            x = per_giorno.get(g.isoformat())
            if x is None:
                buchi += 1
                x = prec
            md.append(int(round(x * 1000)))
            prec = x
            y = rp_giorno.get(g.isoformat())
            md_r.append(md_r[-1] if y is None and md_r else round(y or 0, 2 if (y or 0) < 100 else None))
            md_p.append(int(round((puell_giorno.get(g.isoformat()) or 0) * 1000)))
            g += timedelta(days=1)
        log.info("on-chain: MVRV giornaliero per il grafico, %d giorni dal %s (%d giorni mancanti ripetuti)", len(md), md_dal, buchi)
    out = {"al": ult["d"], "prezzo": round(ult["p"]), "mvrv": round(ult["mvrv"], 3), "zona": zo, "gz": gz,
           "pr": round(pr[-1]), "nupl": round(1 - 1 / ult["mvrv"], 3), "z": None if z is None else round(z, 2),
           "mayer": round(mayer, 2), "puell": None if puell is None else round(puell, 2),
           "stat": st if st and st["robusta"] else None, "storia": storia, "halv": halving(righe),
           "md": {"dal": md_dal, "v": md, "r": md_r, "p": md_p} if md else None}
    if out["halv"]:                                                # quota dei 21 milioni gia' emessa
        out["halv"]["emesse"] = round(ult["sply"] / 21e6 * 100, 2)
    log.info("on-chain: %s MVRV %.3f (zona %d da %d giorni), prezzo realizzato %d, Mayer %.2f, Puell %s, statistica %s",
             out["al"], ult["mvrv"], zo, gz, out["pr"], out["mayer"], out["puell"],
             "%d su %d" % (st["su"], st["n"]) + ("" if st["robusta"] else " (non robusta, nascosta)") if st else "-")
    return out


# --------------------------------------------------------------------------- anomalie
def anomalie(righe, oggi=None):
    """[(grave, messaggio)] sui dati scaricati. grave=True -> non si pubblica il nuovo calcolo."""
    out = []
    oggi = oggi or datetime.now(timezone.utc).date()
    v = [r for r in righe if r["p"] and r["mvrv"] and r["cap"] and r["sply"]]
    if not v:
        return [(True, "nessun dato on-chain valido")]
    eta = (oggi - date.fromisoformat(v[-1]["d"])).days
    if eta > GIORNI_VECCHIO:
        out.append((False, "dati on-chain fermi al %s (%d giorni)" % (v[-1]["d"], eta)))
    if not MVRV_LIMITI[0] <= v[-1]["mvrv"] <= MVRV_LIMITI[1]:
        out.append((True, "MVRV fuori scala (%.3f)" % v[-1]["mvrv"]))
    for a, b in zip(v[-8:], v[-7:]):                               # ultima settimana: salti impossibili
        if abs(b["p"] / a["p"] - 1) > 0.35:
            out.append((True, "prezzo on-chain con un salto del %+.0f%% il %s" % ((b["p"] / a["p"] - 1) * 100, b["d"])))
        pa, pb = a["cap"] / a["mvrv"] / a["sply"], b["cap"] / b["mvrv"] / b["sply"]
        if abs(pb / pa - 1) > 0.05:
            out.append((True, "prezzo realizzato con un salto del %+.1f%% il %s" % ((pb / pa - 1) * 100, b["d"])))
    blk = [r["blk"] for r in righe[-7:] if r["blk"] is not None]
    if not blk or any(b < 60 or b > 300 for b in blk):
        out.append((False, "blocchi al giorno fuori dal normale negli ultimi 7 giorni (%s)" % blk))
    for g, m in out:
        (log.error if g else log.warning)("[controllo on-chain] %s", m)
    return out


def per_pagina(leggi=None, cartella=CARTELLA, oggi=None):
    """Blocco D.onchain: nuovo calcolo se i dati sono buoni, altrimenti l'ultimo valido salvato (vecchio=True).
    Le anomalie trovate restano in out["anom"] (testi per la sorveglianza, non per la pagina)."""
    percorso = os.path.join(cartella, FILE)
    salvato = None
    try:
        with open(percorso, encoding="utf-8") as f:
            salvato = json.load(f)
    except (OSError, ValueError):
        pass
    anom = []
    try:
        righe = scarica(leggi or _json)
        anom = anomalie(righe, oggi)
        if any(g for g, _m in anom):
            raise ValueError("anomalia grave")
        nuovo = calcola(righe)
    except Exception as e:
        log.warning("on-chain: nuovo calcolo non pubblicato (%s), uso l'ultimo valido", e)
        if not anom:
            anom = [(True, "dati on-chain non scaricati (%s)" % type(e).__name__)]
        nuovo = None
    if nuovo:
        nuovo["anom"] = [m for _g, m in anom]
        if os.path.isdir(cartella):
            with open(percorso, "w", encoding="utf-8") as f:
                json.dump(nuovo, f, ensure_ascii=False, separators=(",", ":"))
        return nuovo
    if salvato:
        salvato["vecchio"] = True
        salvato["anom"] = [m for _g, m in anom]
    return salvato


def per_stato(d):
    """Riassunto per stato.json (sorveglianza -> email al fondatore): data del dato, anomalie, ripiego sul salvato."""
    if not d:
        return {"al": None, "anom": ["scheda on-chain senza dati"], "vecchio": True}
    return {"al": d.get("al"), "anom": d.get("anom") or [], "vecchio": bool(d.get("vecchio"))}


def per_sito(d):
    """Copia per la pagina senza i testi delle anomalie (quelli sono solo per il fondatore)."""
    if not d:
        return None
    return {k: v for k, v in d.items() if k != "anom"}

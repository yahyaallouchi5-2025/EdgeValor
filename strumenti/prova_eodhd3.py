# -*- coding: utf-8 -*-
"""
prova_eodhd3.py - v9.381 STUDIO RSI / CANALE A 55 GIORNI SENZA IL VANTAGGIO DELLE AZIENDE SOPRAVVISSUTE
(Ya, 13/12/2026: "raccogliamo un campione" con le aziende fallite e uscite dalla borsa; "parliamo con la statistica").
Lanciato a mano dal workflow prova-eodhd3.yml (Actions -> Prova EODHD 3). La versione precedente (e-Stat) e' in
prova_eodhd3_estat.py.

COSA FA
  1) legge l'elenco di tutte le azioni USA quotate e uscite dalla borsa (ramo "studio-delistate", elenco.json);
  2) ne estrae a caso CAMPIONE (seme fisso: il campione e' sempre lo stesso) e scarica da EODHD lo storico GIORNALIERO
     (apertura, massimo, minimo, chiusura rettificata, volume);
  3) prova le stesse regole dello studio sui 620 titoli di oggi: segnale alla chiusura, ingresso all'apertura dopo,
     costo 0,1% per lato; un segnale conta solo se quel giorno l'azione era "comprabile": prezzo almeno 5 $ e scambi
     medi di 20 giorni almeno 1 milione di $ (regola fissata prima dei numeri);
  4) se lo storico finisce con l'operazione aperta (azienda uscita dalla borsa) si esce all'ultimo prezzo.
Scrive nel ramo "prova-eodhd3" il file rsi_campione.json. Nessuna chiave nel file. Solo Python di base (niente numpy).
"""
import json
import os
import random
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

CAMPIONE = 2500
SEME = 20261213
COSTO = 0.001
MAXG = 60
ELENCO = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/studio-delistate/elenco.json"
ENTRATE = ["RSI<30", "nuovo minimo a 55 giorni", "nuovo massimo a 55 giorni", "RSI>70"]
USCITE = ["RSI>50", "RSI>70", "massimo a 55 giorni", "dopo 20 sedute"]
STOP = [None, 3.0]


def scarica(sym, chiave):
    """Storico giornaliero rettificato: liste parallele (date, apertura, massimo, minimo, chiusura, controvalore)."""
    url = "https://eodhd.com/api/eod/%s.US?%s" % (urllib.parse.quote(sym), urllib.parse.urlencode(
        {"api_token": chiave, "fmt": "json", "period": "d", "from": "1999-01-01"}))
    for n in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "cot-radar/studio"}), timeout=60) as r:
                js = json.load(r)
            d, o, h, l, c, v = [], [], [], [], [], []
            for x in js:
                cl, ad = x.get("close"), x.get("adjusted_close")
                if not cl or not ad or cl <= 0 or ad <= 0 or not x.get("open") or not x.get("high") or not x.get("low"):
                    continue
                k = ad / cl                        # stessa rettifica (dividendi, frazionamenti) su tutta la candela
                d.append(x["date"]); o.append(x["open"] * k); h.append(x["high"] * k); l.append(x["low"] * k); c.append(ad)
                v.append((x.get("volume") or 0) * cl)
            return d, o, h, l, c, v, [cc / k2 for cc, k2 in zip(c, [1] * len(c))]
        except Exception as e:
            if "404" in str(e):
                return None
            time.sleep(2 * (n + 1))
    return None


def indicatori(d, o, h, l, c, v):
    n = len(c)
    rsi = [None] * n
    if n > 15:
        up = [max(c[i] - c[i - 1], 0.0) for i in range(1, n)]
        dn = [max(c[i - 1] - c[i], 0.0) for i in range(1, n)]
        au, ad = sum(up[:14]) / 14, sum(dn[:14]) / 14
        for i in range(14, n):
            if i > 14:
                au, ad = (au * 13 + up[i - 1]) / 14, (ad * 13 + dn[i - 1]) / 14
            rsi[i] = 100 - 100 / (1 + au / ad) if ad > 0 else 100.0
    atr = [None] * n
    if n > 15:
        tr = [h[0] - l[0]] + [max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])) for i in range(1, n)]
        a = sum(tr[:14]) / 14
        atr[13] = a
        for i in range(14, n):
            a = (a * 13 + tr[i]) / 14
            atr[i] = a
    hi, lo = [None] * n, [None] * n            # massimo e minimo delle 55 chiusure PRECEDENTI (oggi escluso)
    for i in range(55, n):
        w = c[i - 55:i]
        hi[i], lo[i] = max(w), min(w)
    liq = [None] * n                           # controvalore medio di 20 giorni
    s = 0.0
    for i in range(n):
        s += v[i]
        if i >= 20:
            s -= v[i - 20]
        if i >= 19:
            liq[i] = s / 20
    return rsi, atr, hi, lo, liq


def simula(X, ke, ku, stop, grezzo):
    d, o, h, l, c, v, R, A, HI, LO, LQ = X
    n, out, libero = len(c), [], 0
    for s in range(60, n - 1):
        if s < libero or R[s] is None or HI[s] is None or A[s] is None or LQ[s] is None:
            continue
        if grezzo[s] < 5 or LQ[s] < 1e6 or d[s] < "2000-01-01":
            continue
        if not ((ke == 0 and R[s] < 30) or (ke == 1 and c[s] < LO[s]) or (ke == 2 and c[s] > HI[s]) or (ke == 3 and R[s] > 70)):
            continue
        e = s + 1
        pe = o[e]
        st = pe - stop * A[s] if stop else None
        j, fine, tronca = e, None, False
        while True:
            if st is not None and l[j] <= st:
                fine = min(o[j], st) if j > e else st
                break
            g = j - e + 1
            esce = (ku == 0 and R[j] > 50) or (ku == 1 and R[j] > 70) or (ku == 2 and c[j] > HI[j]) or (ku == 3 and g >= 20) or g >= MAXG
            if esce:
                if j + 1 < n:
                    fine = o[j + 1]
                    j += 1
                else:
                    fine, tronca = c[j], True
                break
            if j + 1 >= n:
                fine, tronca = c[j], True       # storico finito con l'operazione aperta
                break
            j += 1
        out.append((d[e], fine / pe - 1 - 2 * COSTO, j - e + 1, tronca))
        libero = j + 1
    return out


def riassunto(v):
    if len(v) < 30:
        return {"n": len(v)}
    r = sorted(x[1] for x in v)
    g = sum(x[2] for x in v)
    gu, pe = sum(x for x in r if x > 0), -sum(x for x in r if x < 0)
    return {"n": len(v), "media": round(sum(r) / len(r) * 100, 2), "mediana": round(r[len(r) // 2] * 100, 2),
            "vinte": round(sum(1 for x in r if x > 0) / len(r) * 100, 1), "giorni": round(g / len(v), 1),
            "al_giorno": round(sum(r) / g * 100, 4), "pf": round(gu / pe, 2) if pe else None,
            "peggiore": round(r[0] * 100, 1), "sotto_meno50": round(sum(1 for x in r if x < -0.5) / len(r) * 100, 2),
            "fine_storico": round(sum(1 for x in v if x[3]) / len(v) * 100, 2)}


def main():
    chiave = os.environ.get("EODHD_API_KEY")
    if not chiave:
        print("EODHD_API_KEY mancante"); sys.exit(1)
    with urllib.request.urlopen(ELENCO, timeout=120) as r:
        el = json.load(r)
    tutti = sorted(el)
    random.Random(SEME).shuffle(tutti)
    scelti = tutti[:CAMPIONE]
    print("elenco %d azioni, campione %d (uscite dalla borsa nel campione: %d)" % (
        len(el), len(scelti), sum(1 for t in scelti if el[t].get("stato") == "delistata")), flush=True)
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=6) as ex:
        dati = dict(zip(scelti, ex.map(lambda s: scarica(s, chiave), scelti)))
    print("scaricate in %.0f s: con dati %d" % (time.time() - t0, sum(1 for v in dati.values() if v and len(v[0]) > 300)), flush=True)
    ris, base = {}, {"is": [0.0, 0], "oos": [0.0, 0]}
    usati = {"quotata": 0, "delistata": 0}
    for t in scelti:
        z = dati.get(t)
        if not z or len(z[0]) < 300:
            continue
        d, o, h, l, c, v, _ = z
        grezzo = [vv / 1.0 for vv in c]            # il filtro dei 5 $ usa il prezzo rettificato (prudente: piu' basso del vero)
        R, A, HI, LO, LQ = indicatori(d, o, h, l, c, v)
        X = (d, o, h, l, c, v, R, A, HI, LO, LQ)
        stato = el[t].get("stato") or "quotata"
        usati[stato] = usati.get(stato, 0) + 1
        for i in range(60, len(c)):                # giorno qualsiasi "comprabile": il riferimento
            if LQ[i - 1] is not None and c[i - 1] >= 5 and LQ[i - 1] >= 1e6 and d[i] >= "2000-01-01":
                k = "is" if d[i] < "2016-01-01" else "oos"
                base[k][0] += c[i] / c[i - 1] - 1
                base[k][1] += 1
        for ke in range(len(ENTRATE)):
            for ku in range(len(USCITE)):
                for st in STOP:
                    for op in simula(X, ke, ku, st, grezzo):
                        k = (ke, ku, st, "is" if op[0] < "2016-01-01" else "oos", stato)
                        ris.setdefault(k, []).append(op)
    out = {"campione": len(scelti), "usati": usati, "seme": SEME,
           "base_al_giorno": {k: round(v[0] / v[1] * 100, 4) if v[1] else None for k, v in base.items()},
           "giorni_base": {k: v[1] for k, v in base.items()}, "righe": []}
    for ke in range(len(ENTRATE)):
        for ku in range(len(USCITE)):
            for st in STOP:
                riga = {"entrata": ENTRATE[ke], "uscita": USCITE[ku], "stop_atr": st}
                for per in ("is", "oos"):
                    tutte = ris.get((ke, ku, st, per, "quotata"), []) + ris.get((ke, ku, st, per, "delistata"), [])
                    riga[per] = {"tutte": riassunto(tutte), "quotate": riassunto(ris.get((ke, ku, st, per, "quotata"), [])),
                                 "uscite": riassunto(ris.get((ke, ku, st, per, "delistata"), []))}
                out["righe"].append(riga)
    with open("rsi_campione.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("fatto in %.0f s: %s, riferimento %s" % (time.time() - t0, usati, out["base_al_giorno"]), flush=True)


if __name__ == "__main__":
    main()

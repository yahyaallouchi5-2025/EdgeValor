# -*- coding: utf-8 -*-
"""
studio_master_plan.py - IL "MASTER PLAN" DI LARRY SWING (A Practical Guide to Swing Trading) SUI DATI - Ya, 06/12/2026.
Solo studio: non tocca il sito.

REGOLE DEL LIBRO (cap. 5 e 6), tradotte per candele giornaliere:
  SETUP LONG (alla chiusura del giorno t):
    - chiusura sopra la media a 10 e a 20 giorni; media a 10 sopra la media a 20;
    - ritracciamento di 3 giorni: massimo di oggi < massimo di ieri < massimo dell'altro ieri;
    - ADX (14) > 30 e +DI > -DI;
    - (il Force Index del libro richiede i volumi: nei dati giornalieri raccolti non ci sono -> condizione NON usata).
  ENTRATA: nei 5 giorni dopo, al primo giorno in cui il prezzo supera il massimo del giorno prima (+0,1%):
    prezzo = il piu' alto tra apertura e livello di entrata.
  USCITE: stop iniziale = il piu' alto tra -4% e il minimo del giorno prima (-0,1%); meta' posizione chiusa a +7%;
    ogni giorno lo stop sale al minimo del giorno prima (-0,1%) se e' piu' alto; il resto si chiude sullo stop.
    Se in un giorno si toccano sia lo stop sia +7%, conta prima lo stop (prudente). Al massimo 60 giorni.
  SHORT: tutto a specchio (chiusura sotto le medie, 3 minimi crescenti, -DI > +DI con ADX > 30).
  COSTI: 0,10% a operazione (andata e ritorno).
CONFRONTO ONESTO: i titoli sono quelli dell'Azionario di OGGI (sopravvissuti: i long sembrano migliori del vero). Per
  togliere questo effetto si confronta il setup con le ENTRATE SENZA SETUP sugli stessi titoli e periodi: stesso modo
  di entrare (rottura del massimo del giorno prima) e stesse uscite, un giorno ogni 5 (campione).
REGOLE FISSATE PRIMA: sviluppo 2005-2015, verifica 2016 in poi. Il setup PASSA solo se, nei due periodi, la media
  per operazione supera quella delle entrate senza setup E il rapporto guadagni/perdite e' > 1, e la differenza
  sull'intero periodo ha t >= 2.
USO: python studi/studio_master_plan.py <cartella con i .csv.gz giornalieri> (solo titoli USA, senza suffisso di borsa)
"""
import csv
import gzip
import math
import os
import sys

COSTO = 0.001
CAMBIO = "2016-01-01"


def leggi(p):
    out = []
    with gzip.open(p, "rt") as f:
        for r in csv.DictReader(f):
            try:
                o, h, l, c = float(r["o"]), float(r["h"]), float(r["l"]), float(r["c"])
            except (ValueError, KeyError):
                continue
            if min(o, h, l, c) > 0 and l <= min(o, c) * 1.0001 and h >= max(o, c) * 0.9999:
                out.append((r["data"], o, h, l, c))
    return out


def sma(c, n, i):
    return sum(c[i - n + 1:i + 1]) / n


def dmi(H, L, C, n=14):
    """+DI, -DI, ADX di Wilder (liste allineate, None all'inizio)."""
    N = len(C)
    pdi, mdi, adx = [None] * N, [None] * N, [None] * N
    tr_s = pdm_s = mdm_s = 0.0
    dx_l, ad = [], None
    for i in range(1, N):
        tr = max(H[i] - L[i], abs(H[i] - C[i - 1]), abs(L[i] - C[i - 1]))
        up, dn = H[i] - H[i - 1], L[i - 1] - L[i]
        pdm = up if up > dn and up > 0 else 0.0
        mdm = dn if dn > up and dn > 0 else 0.0
        if i <= n:
            tr_s += tr; pdm_s += pdm; mdm_s += mdm
            if i < n:
                continue
        else:
            tr_s = tr_s - tr_s / n + tr; pdm_s = pdm_s - pdm_s / n + pdm; mdm_s = mdm_s - mdm_s / n + mdm
        if tr_s <= 0:
            continue
        p, m = 100 * pdm_s / tr_s, 100 * mdm_s / tr_s
        pdi[i], mdi[i] = p, m
        dx = 100 * abs(p - m) / (p + m) if p + m else 0.0
        if ad is None:
            dx_l.append(dx)
            if len(dx_l) == n:
                ad = sum(dx_l) / n
        else:
            ad = (ad * (n - 1) + dx) / n
        adx[i] = ad
    return pdi, mdi, adx


def operazione(D, O, H, L, C, t, seg):
    """Entrata dopo il giorno t (fino a 5 giorni), uscite del Master Plan. seg=+1 long, -1 short. Ritorna (data, rend) o None."""
    N = len(C)
    for e in range(t + 1, min(t + 6, N)):
        if seg > 0:
            liv = H[e - 1] * 1.001
            if H[e] < liv:
                continue
            px = max(O[e], liv)
            stop = max(px * 0.96, L[e - 1] * 0.999)
            meta = px * 1.07
        else:
            liv = L[e - 1] * 0.999
            if L[e] > liv:
                continue
            px = min(O[e], liv)
            stop = min(px * 1.04, H[e - 1] * 1.001)
            meta = px * 0.93
        r1 = r2 = None                       # rendimento della prima e della seconda meta'
        # giorno di entrata: solo lo stop puo' scattare (prudente: se il giorno tocca lo stop dopo l'entrata)
        if (seg > 0 and L[e] <= stop) or (seg < 0 and H[e] >= stop):
            r = seg * (stop / px - 1)
            return D[e], r - COSTO
        for k in range(e + 1, min(e + 61, N)):
            # stop aggiornato col minimo/massimo del giorno prima
            stop = max(stop, L[k - 1] * 0.999) if seg > 0 else min(stop, H[k - 1] * 1.001)
            colpito = (L[k] <= stop) if seg > 0 else (H[k] >= stop)
            if colpito:
                ps = min(O[k], stop) if seg > 0 else max(O[k], stop)       # apertura oltre lo stop: si esce all'apertura
                rr = seg * (ps / px - 1)
                if r1 is None:
                    r1 = rr
                r2 = rr
                return D[e], (r1 + r2) / 2 - COSTO
            if r1 is None and ((seg > 0 and H[k] >= meta) or (seg < 0 and L[k] <= meta)):
                pm = max(O[k], meta) if seg > 0 else min(O[k], meta)
                r1 = seg * (pm / px - 1)
        ul = seg * (C[min(e + 60, N - 1)] / px - 1)
        return D[e], ((r1 if r1 is not None else ul) + ul) / 2 - COSTO
    return None


def tstat2(a, b):
    if len(a) < 3 or len(b) < 3:
        return 0.0
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    va = sum((x - ma) ** 2 for x in a) / (len(a) - 1)
    vb = sum((x - mb) ** 2 for x in b) / (len(b) - 1)
    return (ma - mb) / math.sqrt(va / len(a) + vb / len(b))


def sint(L):
    if not L:
        return "(nessuna)"
    g = sum(x for x in L if x > 0)
    p = -sum(x for x in L if x < 0)
    return (f"{len(L):6d} op.  media {sum(L) / len(L) * 100:6.2f}%  vinte {100 * sum(1 for x in L if x > 0) / len(L):4.0f}%  "
            f"guad./perd. {g / p if p else 0:4.2f}")


def main():
    cart = sys.argv[1]
    files = [f for f in os.listdir(cart) if f.endswith(".csv.gz") and "." not in f[:-7]]
    R = {(s, k): [] for s in (1, -1) for k in ("setup", "base")}
    for fi, f in enumerate(sorted(files)):
        b = leggi(os.path.join(cart, f))
        if len(b) < 300:
            continue
        D = [x[0] for x in b]; O = [x[1] for x in b]; H = [x[2] for x in b]; L = [x[3] for x in b]; C = [x[4] for x in b]
        pdi, mdi, adx = dmi(H, L, C)
        libero = {1: 0, -1: 0}
        for t in range(60, len(C) - 2):
            if D[t] < "2005-03-01" or adx[t] is None:
                continue
            s10, s20 = sma(C, 10, t), sma(C, 20, t)
            for seg in (1, -1):
                if t < libero[seg]:
                    continue
                if seg > 0:
                    ok = (C[t] > s10 and C[t] > s20 and s10 > s20 and H[t] < H[t - 1] < H[t - 2]
                          and adx[t] > 30 and pdi[t] > mdi[t])
                else:
                    ok = (C[t] < s10 and C[t] < s20 and s10 < s20 and L[t] > L[t - 1] > L[t - 2]
                          and adx[t] > 30 and mdi[t] > pdi[t])
                if ok:
                    o = operazione(D, O, H, L, C, t, seg)
                    if o:
                        R[(seg, "setup")].append(o)
                        libero[seg] = t + 10            # niente operazioni sovrapposte ravvicinate sullo stesso titolo
                if t % 5 == 0:                          # confronto: entrate senza setup, un giorno ogni 5
                    o = operazione(D, O, H, L, C, t, seg)
                    if o:
                        R[(seg, "base")].append(o)
    print(f"titoli USA usati: {len(files)}")
    for seg, nome in ((1, "LONG"), (-1, "SHORT")):
        print(f"\n===== {nome}")
        esito = True
        diff_tutto = []
        for per, f in (("SVILUPPO 2005-2015", lambda d: d < CAMBIO), ("VERIFICA 2016-2026", lambda d: d >= CAMBIO)):
            a = [r for d, r in R[(seg, "setup")] if f(d)]
            b = [r for d, r in R[(seg, "base")] if f(d)]
            print(f"{per}\n   Master Plan     {sint(a)}\n   senza setup     {sint(b)}")
            g = sum(x for x in a if x > 0); p = -sum(x for x in a if x < 0)
            if not a or not b or sum(a) / len(a) <= sum(b) / len(b) or not p or g / p <= 1:
                esito = False
        a = [r for _, r in R[(seg, "setup")]]; b = [r for _, r in R[(seg, "base")]]
        t = tstat2(a, b)
        print(f"   differenza Master Plan - senza setup, tutto il periodo: t = {t:.2f}")
        print("   ESITO:", "PASSA" if esito and t >= 2 else "SCARTATO")


if __name__ == "__main__":
    main()

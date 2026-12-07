# -*- coding: utf-8 -*-
"""
studio_connors.py - LE STRATEGIE DI LARRY CONNORS SUGLI ETF (Short Term Trading Strategies That Work, 2008;
High Probability ETF Trading, 2009) SUI DATI DOPO LA PUBBLICAZIONE - Ya, 06/12/2026. Solo studio: non tocca il sito.

STRATEGIE (solo chiusure giornaliere, entrata e uscita sulla chiusura, solo long come nel libro sugli ETF azionari):
  R2   : sopra la media a 200 giorni, RSI a 2 periodi < 5          -> esce quando chiude sopra la media a 5 giorni;
  CRSI : sopra la media a 200, somma RSI(2) degli ultimi 2 giorni < 35 -> esce quando RSI(2) > 65;
  D7   : "Double 7": sopra la media a 200, chiusura al minimo di 7 giorni -> esce alla chiusura al massimo di 7 giorni;
  FM   : fine mese: compra alla chiusura del 5o ultimo giorno di borsa del mese, vende alla chiusura del 3o del mese dopo.
DATI: chiusure giornaliere rettificate (dividendi) del ramo "storico": ETF azionari USA e internazionali
  (SPY, QQQ, IWM, DIA, EFA, EEM, EWJ, EWG, EWU, EWQ, EWP, EWI, EWL, EWA, EWC, EWZ, EWY, EWT, EWH, EWW, MCHI, INDA, XLB).
REGOLE FISSATE PRIMA DI VEDERE I RISULTATI
  - costi 0,10% a operazione (andata e ritorno);
  - sviluppo = fino al 2015, verifica = dal 2016 (i libri sono del 2008-2009: tutto dopo il 2009 e' fuori campione);
  - misure: rendimento medio per operazione, % vinte, guadagni/perdite, giorni medi, e VANTAGGIO sul semplice
    possesso = rendimento medio per giorno investito - rendimento medio giornaliero dell'ETF (stesso periodo);
  - una strategia PASSA solo se media per operazione > 0, guadagni/perdite > 1 e vantaggio sul possesso > 0 in
    ENTRAMBI i periodi, e t >= 2 sulle operazioni di tutto il periodo.
USO: python studi/studio_connors.py <cartella storico>
"""
import csv
import math
import os
import sys

ETF = ["SPY", "QQQ", "IWM", "DIA", "EFA", "EEM", "EWJ", "EWG", "EWU", "EWQ", "EWP", "EWI", "EWL", "EWA", "EWC",
       "EWZ", "EWY", "EWT", "EWH", "EWW", "MCHI", "INDA", "XLB"]
COSTO = 0.001
CAMBIO = "2016-01-01"


def leggi(p):
    out = []
    with open(p, encoding="utf-8") as f:
        for r in csv.reader(f):
            try:
                v = float(r[1])
            except (ValueError, IndexError):
                continue
            if v > 0:
                out.append((r[0][:10], v))
    return out


def rsi2(C):
    """RSI di Wilder a 2 periodi."""
    out = [None] * len(C)
    ag = al = None
    for i in range(1, len(C)):
        d = C[i] - C[i - 1]
        g, l = max(d, 0), max(-d, 0)
        if i < 2:
            ag, al = g, l
            continue
        if i == 2:
            ag, al = (ag + g) / 2, (al + l) / 2
        else:
            ag, al = (ag + g) / 2, (al + l) / 2          # Wilder con n=2: (precedente*(n-1)+nuovo)/n
        out[i] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    return out


def sma(C, n, i):
    return sum(C[i - n + 1:i + 1]) / n if i >= n - 1 else None


def operazioni(D, C, strat):
    R = rsi2(C)
    ops = []
    i = 200
    N = len(C)
    while i < N - 1:
        s200 = sma(C, 200, i)
        entra = False
        if strat == "R2":
            entra = C[i] > s200 and R[i] is not None and R[i] < 5
        elif strat == "CRSI":
            entra = C[i] > s200 and R[i] is not None and R[i - 1] is not None and R[i] + R[i - 1] < 35
        elif strat == "D7":
            entra = C[i] > s200 and C[i] <= min(C[i - 6:i + 1])
        elif strat == "FM":
            # 5o ultimo giorno di borsa del mese: il mese cambia esattamente 5 giorni dopo
            entra = i + 5 < N and D[i + 5][:7] != D[i][:7] and D[i + 4][:7] == D[i][:7]
        if not entra:
            i += 1
            continue
        j = i + 1
        while j < N - 1:
            if strat == "R2" and C[j] > sma(C, 5, j):
                break
            if strat == "CRSI" and R[j] is not None and R[j] > 65:
                break
            if strat == "D7" and C[j] >= max(C[j - 6:j + 1]):
                break
            if strat == "FM" and D[j][:7] != D[i][:7] and sum(1 for k in range(i + 1, j + 1) if D[k][:7] != D[i][:7]) >= 3:
                break
            j += 1
        ops.append((D[i], C[j] / C[i] - 1 - COSTO, j - i))
        i = j + 1
    return ops


def tstat(xs):
    n = len(xs)
    if n < 3:
        return 0.0
    m = sum(xs) / n
    sd = math.sqrt(sum((x - m) ** 2 for x in xs) / (n - 1))
    return m / sd * math.sqrt(n) if sd else 0.0


def main():
    cart = sys.argv[1]
    dati = {}
    for e in ETF:
        p = os.path.join(cart, "yahoo", e + ".csv")
        if os.path.exists(p):
            dati[e] = leggi(p)
    print("ETF usati:", ", ".join(f"{e} (dal {v[0][0][:4]})" for e, v in dati.items()))
    for st in ("R2", "CRSI", "D7", "FM"):
        print(f"\n===== {st}")
        tutte, ok = [], True
        for per, f in (("SVILUPPO fino al 2015", lambda d: d < CAMBIO), ("VERIFICA 2016-2026", lambda d: d >= CAMBIO)):
            L, gg, base = [], 0, []
            for e, v in dati.items():
                D = [x[0] for x in v]; C = [x[1] for x in v]
                ops = [o for o in operazioni(D, C, st) if f(o[0])]
                L += [o[1] for o in ops]
                gg += sum(o[2] for o in ops)
                # deriva: rendimento giornaliero medio dell'ETF nello stesso periodo (dopo i primi 200 giorni)
                base += [C[k] / C[k - 1] - 1 for k in range(201, len(C)) if f(D[k])]
            tutte += L
            if not L:
                print(per, "(nessuna)"); ok = False; continue
            g = sum(x for x in L if x > 0); p = -sum(x for x in L if x < 0)
            media = sum(L) / len(L)
            vant = (sum(L) / gg - sum(base) / len(base)) * 100 if gg else 0
            print(f"{per:24} {len(L):5d} op.  media {media * 100:5.2f}%  vinte {100 * sum(1 for x in L if x > 0) / len(L):3.0f}%  "
                  f"guad./perd. {g / p if p else 0:4.2f}  giorni medi {gg / len(L):4.1f}  vantaggio sul possesso {vant:+.3f}% al giorno")
            if not (media > 0 and p and g / p > 1 and vant > 0):
                ok = False
        t = tstat(tutte)
        print(f"t su tutte le operazioni: {t:.2f}   ESITO: {'PASSA' if ok and t >= 2 else 'SCARTATA'}")


if __name__ == "__main__":
    main()


# ---------------------------------------------------------------- PROVA PIU' SEVERA (aggiunta dopo il primo giro)
# Le operazioni su 23 ETF nello stesso giorno sono legate tra loro (stesso crollo, stesso rimbalzo): la t sulle singole
# operazioni esagera. Qui ogni strategia diventa UN portafoglio: ogni giorno, media dei rendimenti degli ETF
# (rendimento dell'ETF se e' in posizione, 0 se e' fuori), costi inclusi il giorno di uscita; t sui rendimenti MENSILI.
def portafoglio(cart, st, solo=None):
    serie = {}
    for e in (solo or ETF):
        p = os.path.join(cart, "yahoo", e + ".csv")
        if not os.path.exists(p):
            continue
        v = leggi(p)
        D = [x[0] for x in v]; C = [x[1] for x in v]
        dentro = {}
        for d0, r, n in operazioni(D, C, st):
            i = D.index(d0)
            for k in range(i + 1, i + n + 1):
                dentro[D[k]] = C[k] / C[k - 1] - 1 - (COSTO if k == i + n else 0)
        for k in range(201, len(C)):
            serie.setdefault(D[k], []).append(dentro.get(D[k], 0.0))
    giorni = sorted(serie)
    return [(d, sum(serie[d]) / len(serie[d])) for d in giorni]


def stat_p(rs):
    v, pk, dd = 1.0, 1.0, 0.0
    mesi = {}
    for d, r in rs:
        v *= 1 + r; pk = max(pk, v); dd = min(dd, v / pk - 1)
        mesi[d[:7]] = mesi.get(d[:7], 1.0) * (1 + r)
    anni = len(rs) / 252
    m = [x - 1 for x in mesi.values()]
    sd = math.sqrt(sum((x - sum(m) / len(m)) ** 2 for x in m) / (len(m) - 1)) * math.sqrt(12)
    cagr = v ** (1 / anni) - 1
    return cagr * 100, sd * 100, dd * 100, tstat(m)


if __name__ == "__main__" and len(sys.argv) > 1:
    print("\n\nPORTAFOGLIO A PESI UGUALI SUGLI ETF (fuori posizione = 0%), rendimento annuo / volatilita' / drawdown / t mensile")
    for nome, solo in (("23 ETF", None), ("solo SPY", ["SPY"])):
        print(f"\n--- {nome}")
        for st in ("R2", "CRSI", "D7", "FM"):
            rs = portafoglio(sys.argv[1], st, solo)
            a = stat_p([x for x in rs if "2004-01-01" <= x[0] < CAMBIO]); b = stat_p([x for x in rs if x[0] >= CAMBIO])
            print(f"{st:5} 2004-2015: {a[0]:5.1f}% vol {a[1]:4.1f}% dd {a[2]:6.1f}% t {a[3]:5.2f} | 2016-2026: {b[0]:5.1f}% vol {b[1]:4.1f}% dd {b[2]:6.1f}% t {b[3]:5.2f}")

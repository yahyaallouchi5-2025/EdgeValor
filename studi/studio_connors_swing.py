# -*- coding: utf-8 -*-
"""
studio_connors_swing.py - OPPORTUNITA' IN FORMATO SWING: INGRESSO IL GIORNO DOPO, TARGET, STOP E SCADENZA
Ya, 07/12/2026 ("si puo' avere gia' target e uscita? cosi' uno sa quando entrare e quando uscire, al massimo il timing
se lateralizza"). Solo studio: non tocca il sito.

SEGNALE (lo stesso della card, studio_connors.py): alla CHIUSURA del giorno t
  RIALZISTA : chiusura sopra la media a 200 giorni e RSI di Wilder a 2 periodi sotto 5;
  RIBASSISTA: chiusura sotto la media a 200 giorni e RSI a 2 periodi sopra 95.
INGRESSI provati
  A) alla chiusura del giorno t (come il libro: serve essere davanti allo schermo alle 22:00 italiane);
  B) all'APERTURA del giorno t+1 (chi vede il segnale la sera ed entra la mattina dopo: e' il caso degli ETF in euro,
     che aprono prima della borsa USA. Qui si usa l'apertura dell'ETF americano come approssimazione).
USCITE provate (regole fissate PRIMA di vedere i risultati, nessuna ottimizzazione)
  X0) dinamica del libro: prima chiusura oltre la media a 5 giorni (sopra per il rialzista, sotto per il ribassista);
  X1) target 1 ATR, stop 2 ATR;   X2) target 1,5 ATR, stop 1,5 ATR;   X3) target 2 ATR, stop 1 ATR.
      ATR = media dei 10 range giornalieri veri al giorno del segnale (si adatta a quanto si muove il mercato).
      Livelli fissati sul prezzo d'ingresso. Se in un giorno si toccano sia target sia stop conta lo STOP (prudente);
      apertura gia' oltre un livello = uscita all'apertura.
      SCADENZA: se dopo 5 giorni di borsa non e' uscita, chiude alla chiusura del 5o giorno.
  Un'operazione alla volta per ETF; il segnale successivo si cerca dal giorno dopo l'uscita.
COSTI tenuti A PARTE (richiesta di Ya): si riporta il risultato LORDO; i costi stimati (0,10% andata e ritorno:
  commissioni + spread) sono indicati separatamente, con il risultato netto.
PERIODI: sviluppo fino al 2015, verifica dal 2016. Una variante PASSA se in ENTRAMBI i periodi il risultato medio NETTO
  e' > 0 e il rapporto guadagni/perdite netto > 1, e se il portafoglio a pesi uguali (rendimenti MENSILI, tutte le
  operazioni insieme) ha t >= 2 nel periodo di verifica. La % di operazioni vinte da sola non decide.
DATI: prezzi giornalieri Yahoo (apertura, massimo, minimo, chiusura) rettificati per i dividendi con adjclose.
USO: python studi/studio_connors_swing.py <cartella con i JSON di Yahoo>
"""
import json
import math
import os
import sys
from datetime import datetime, timezone

ETF = ["SPY", "QQQ", "IWM", "DIA", "EFA", "EEM", "EWJ", "EWG", "EWU", "EWQ", "EWP", "EWI", "EWL", "EWA", "EWC",
       "EWZ", "EWY", "EWT", "EWH", "EWW", "MCHI", "INDA", "XLB"]
COSTO = 0.001
CAMBIO = "2016-01-01"
SCADENZA = 5
USCITE = {"X0": None, "X1": (1.0, 2.0), "X2": (1.5, 1.5), "X3": (2.0, 1.0)}


def leggi(p):
    """[(data, o, h, l, c)] rettificati per i dividendi (fattore adjclose/close applicato a tutta la barra)."""
    r = json.load(open(p))["chart"]["result"][0]
    q = r["indicators"]["quote"][0]
    adj = r["indicators"]["adjclose"][0]["adjclose"]
    out = []
    for i, t in enumerate(r["timestamp"]):
        o, h, l, c, a = q["open"][i], q["high"][i], q["low"][i], q["close"][i], adj[i]
        if None in (o, h, l, c, a) or min(o, h, l, c, a) <= 0:
            continue
        f = a / c
        o, h, l, c = o * f, h * f, l * f, a
        if l > min(o, c) * 1.001 or h < max(o, c) * 0.999:     # barra incoerente: si salta
            continue
        out.append((datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d"), o, h, l, c))
    return out


def rsi2(C):
    out = [None] * len(C)
    ag = al = None
    for i in range(1, len(C)):
        d = C[i] - C[i - 1]
        g, l = max(d, 0.0), max(-d, 0.0)
        if i < 2:
            ag, al = g, l
            continue
        ag, al = (ag + g) / 2, (al + l) / 2
        out[i] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    return out


def somme(C):
    s = [0.0]
    for c in C:
        s.append(s[-1] + c)
    return lambda n, i: (s[i + 1] - s[i + 1 - n]) / n if i >= n - 1 else None


def atr(B, n=10):
    tr = [None] + [max(B[i][2] - B[i][3], abs(B[i][2] - B[i - 1][4]), abs(B[i][3] - B[i - 1][4])) for i in range(1, len(B))]
    out = [None] * len(B)
    for i in range(n, len(B)):
        out[i] = sum(tr[i - n + 1:i + 1]) / n
    return out


def operazioni(B, ingresso, uscita):
    """[(data segnale, lato, rendimento lordo, giorni, scostamento peggiore)] per un ETF."""
    D = [b[0] for b in B]; O = [b[1] for b in B]; H = [b[2] for b in B]; L = [b[3] for b in B]; C = [b[4] for b in B]
    R, M, A = rsi2(C), somme(C), atr(B)
    ops, t, N = [], 200, len(B)
    while t < N - 2:
        s200 = M(200, t)
        lato = 1 if (C[t] > s200 and R[t] is not None and R[t] < 5) else (-1 if (C[t] < s200 and R[t] is not None and R[t] > 95) else 0)
        if not lato or A[t] is None:
            t += 1
            continue
        e = t if ingresso == "A" else t + 1
        px = C[t] if ingresso == "A" else O[t + 1]
        peggio, j, esce = 0.0, None, None
        k0 = e + 1 if ingresso == "A" else e          # con l'ingresso all'apertura conta gia' il resto del giorno t+1
        if USCITE[uscita] is None:                     # X0 uscita dinamica sulla chiusura
            for k in range(max(k0, t + 1), N):
                peggio = min(peggio, lato * ((L[k] if lato > 0 else H[k]) / px - 1))
                if (C[k] > M(5, k)) if lato > 0 else (C[k] < M(5, k)):
                    j, esce = k, C[k]
                    break
        else:
            tg, st = USCITE[uscita]
            tgt, stp = px + lato * tg * A[t], px - lato * st * A[t]
            for k in range(k0, min(N, e + SCADENZA + 1)):
                apri = O[k] if k > e else px
                peggio = min(peggio, lato * ((L[k] if lato > 0 else H[k]) / px - 1))
                if lato > 0:
                    if L[k] <= stp:
                        j, esce = k, min(apri, stp)
                        break
                    if H[k] >= tgt:
                        j, esce = k, max(apri, tgt)
                        break
                else:
                    if H[k] >= stp:
                        j, esce = k, max(apri, stp)
                        break
                    if L[k] <= tgt:
                        j, esce = k, min(apri, tgt)
                        break
                if k == e + SCADENZA:
                    j, esce = k, C[k]
                    break
        if j is None:
            break                                       # ancora aperta: fuori dal conteggio
        ops.append((D[t], lato, lato * (esce / px - 1), j - e + 1, peggio, D[j]))
        t = j + 1
    return ops


def stat(L):
    if not L:
        return None
    lordo = [x[2] for x in L]
    netto = [x - COSTO for x in lordo]
    g = sum(x for x in netto if x > 0); p = -sum(x for x in netto if x < 0)
    n = len(netto); m = sum(netto) / n
    sd = math.sqrt(sum((x - m) ** 2 for x in netto) / (n - 1)) if n > 2 else 0
    peg = sorted(x[4] for x in L)
    return {"n": n, "vinte": round(100 * sum(1 for x in netto if x > 0) / n), "lordo": round(sum(lordo) / n * 100, 3),
            "netto": round(m * 100, 3), "gp": round(g / p, 2) if p else 99, "giorni": round(sum(x[3] for x in L) / n, 1),
            "peggio": round(peg[max(0, n // 20)] * 100, 1), "t": round(m / sd * math.sqrt(n), 2) if sd else 0}


def t_mensile(L):
    """Portafoglio a pesi uguali: ogni mese la media dei rendimenti netti delle operazioni chiuse nel mese; t sui mesi."""
    mesi = {}
    for x in L:
        mesi.setdefault(x[5][:7], []).append(x[2] - COSTO)
    m = [sum(v) / len(v) for v in mesi.values()]
    if len(m) < 3:
        return 0.0
    mu = sum(m) / len(m); sd = math.sqrt(sum((x - mu) ** 2 for x in m) / (len(m) - 1))
    return round(mu / sd * math.sqrt(len(m)), 2) if sd else 0.0


def main():
    cart = sys.argv[1]
    dati = {e: leggi(os.path.join(cart, e + ".json")) for e in ETF if os.path.exists(os.path.join(cart, e + ".json"))}
    print("ETF:", len(dati), "  costi stimati tenuti a parte: %.2f%% a operazione (andata e ritorno)" % (COSTO * 100))
    print("colonne: operazioni | vinte (netto) | medio LORDO | medio NETTO | guadagni/perdite netto | giorni | "
          "scostamento peggiore 5% | t operazioni\n")
    esiti = []
    for ing in ("A", "B"):
        for usc in USCITE:
            for lato, nome in ((1, "RIALZISTA"), (-1, "RIBASSISTA")):
                tutte = []
                for B in dati.values():
                    tutte += [o for o in operazioni(B, ing, usc) if o[1] == lato]
                a = stat([o for o in tutte if o[0] < CAMBIO]); b = stat([o for o in tutte if o[0] >= CAMBIO])
                tm = t_mensile([o for o in tutte if o[0] >= CAMBIO])
                ok = bool(a and b and a["netto"] > 0 and b["netto"] > 0 and a["gp"] > 1 and b["gp"] > 1 and tm >= 2)
                esiti.append((ing, usc, nome, ok))
                f = lambda s: "%5d %3d%% %+7.3f%% %+7.3f%% %5.2f %4.1fg %6.1f%% t%5.2f" % (  # noqa: E731
                    s["n"], s["vinte"], s["lordo"], s["netto"], s["gp"], s["giorni"], s["peggio"], s["t"]) if s else "-"
                print("ingresso %s uscita %s %-10s SVIL %s | VERIF %s | t mensile verifica %5.2f  %s" % (
                    ing, usc, nome, f(a), f(b), tm, "PASSA" if ok else "scartata"))
        print()
    print("PASSANO:", ", ".join("%s/%s %s" % e[:3] for e in esiti if e[3]) or "nessuna")


if __name__ == "__main__":
    main()

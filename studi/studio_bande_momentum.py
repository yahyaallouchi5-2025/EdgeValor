# -*- coding: utf-8 -*-
"""
studio_bande_momentum.py - v9.151 STUDIO "C'E' UN VANTAGGIO VERO?" CON BANDE E MOMENTUM (Ya, 02/12/2026:
"il terminale deve nascere con qualcosa di vero, un edge che esiste: studi con indicatori a bande e momentum").

REGOLE FISSATE PRIMA DI GUARDARE I RISULTATI (non si cambiano dopo):
  - DATI: candele orarie dell'archivio (ramo "orari", EODHD) trasformate in giornaliere.
      forex/metalli/crypto: giorno che chiude alle 17:00 di New York (come i broker);
      ETF USA: solo la seduta regolare 9:30-16:00 di New York (niente pre e dopo borsa).
  - PERIODI: STORICO fino al 31/12/2018, FUORI CAMPIONE dal 01/01/2019. Conta solo il fuori campione.
  - COSTI per operazione (andata e ritorno, % del prezzo): forex principali 0,02, altre coppie 0,04, metalli 0,05,
    ETF 0,03, crypto 0,20. Lo swap overnight NON e' contato (dipende dal broker): e' un limite dichiarato.
  - RISCHIO: ogni operazione rischia 1 "R" = distanza dello stop iniziale (2 ATR a 20 giorni). Risultato in R.
  - STRATEGIE (parametri fissi + un vicino ciascuno per la robustezza):
      M1 momentum di serie: ogni venerdi' long se il prezzo e' sopra quello di L giorni fa, short se sotto (L 60/120/250)
         con stop 2 ATR; esce al cambio di segno o allo stop.
      M2 rottura di Donchian (Turtle): entra in chiusura sopra il massimo (sotto il minimo) di N giorni, esce in chiusura
         sotto il minimo (sopra il massimo) di N/2 giorni o allo stop. N 20/55.
      B1 compressione di Bollinger (20, 2): larghezza delle bande nel 20% piu' basso dei 120 giorni, poi chiusura fuori
         dalla banda -> entra nel verso della rottura; esce alla media a 20 o dopo 10 giorni o allo stop.
      B2 ritorno alla media di Bollinger (20, 2) con il trend: sopra la media a 200 giorni, chiusura sotto la banda bassa
         -> long; sotto la media a 200, chiusura sopra la banda alta -> short; esce alla media a 20 o dopo 10 giorni.
      R2 RSI a 2 giorni (Connors): sopra la media a 200, RSI2 < 10 -> long; sotto, RSI2 > 90 -> short; esce quando la
         chiusura torna oltre la media a 5 giorni o dopo 10 giorni.
  - PROMOSSA solo se, nel FUORI CAMPIONE e al netto dei costi, per una famiglia di mercati:
      media per operazione > 0 con t >= 2, profit factor >= 1,15, stesso segno nello storico,
      e il parametro vicino e' anch'esso positivo. Altrimenti: scartata (si scrive, non si nasconde).
  - La percentuale di operazioni vincenti NON decide nulla (regola di Ya del 26/11): conta il risultato medio in R.
USO: python studi/studio_bande_momentum.py <cartella con i .csv.gz del ramo orari>  -> studi/risultati_bande_momentum.txt
"""
import csv
import gzip
import math
import os
import sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
TAGLIO = "2019-01-01"                       # inizio del fuori campione

# famiglie di mercati e costo per operazione (% del prezzo, andata e ritorno)
PRINCIPALI = {"EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD"}
EM = {"USDBRL", "USDMXN", "USDZAR"}


def famiglia(sym):
    b = sym.split(".")[0]
    if sym.endswith(".FOREX"):
        if b.startswith(("XAU", "XAG")):
            return "Metalli", 0.05
        if b in EM:
            return None, 0                                     # spread troppo variabile: fuori dallo studio
        return ("Forex principali", 0.02) if b in PRINCIPALI else ("Forex incroci", 0.04)
    if sym.endswith(".CC"):
        return "Crypto", 0.20
    if sym.endswith(".US"):
        if b in ("GLD", "SLV", "USO", "UNG", "DBA", "CPER", "BNO", "CORN", "SOYB", "WEAT", "CANE", "UGA"):
            return "Materie prime (ETF)", 0.03
        if b in ("TLT", "IEF", "SHY", "HYG", "LQD"):
            return "Obbligazioni (ETF)", 0.03
        if b == "UUP":
            return None, 0
        return "Azioni (ETF)", 0.03
    return None, 0                                             # indici .INDX: non negoziabili direttamente


def utc_vero(ts):
    """Forex prima di ottobre 2020 (1 minuto): l'orologio e' di New York scritto come UTC (vedi orari.utc_vero)."""
    return int(datetime.fromtimestamp(ts, timezone.utc).replace(tzinfo=NY).timestamp())


SOGLIA_1H = int(datetime(2020, 10, 1, tzinfo=timezone.utc).timestamp())


def giornaliere(f, sym):
    """[(giorno, o, h, l, c)] dalle candele orarie del file."""
    g = {}
    etf = sym.endswith(".US")
    with gzip.open(f, "rt") as fh:
        for r in csv.reader(fh):
            if not r or r[0] == "ts":
                continue
            ts = int(r[0])
            if sym.endswith(".FOREX") and ts < SOGLIA_1H:
                ts = utc_vero(ts)
            o, h, lo, c = map(float, r[1:5])
            t = datetime.fromtimestamp(ts, NY)
            if etf:
                m = t.hour * 60 + t.minute
                if not (570 <= m < 960):                       # solo 9:30-16:00 di New York
                    continue
                d = t.date()
            else:
                d = (t + timedelta(hours=7)).date()            # giorno che chiude alle 17 di New York
                while d.weekday() >= 5 and not sym.endswith(".CC"):
                    d += timedelta(days=1)
            x = g.get(d)
            if x is None:
                g[d] = [o, h, lo, c]
            else:
                x[1], x[2], x[3] = max(x[1], h), min(x[2], lo), c
    return [(d.isoformat(), *v) for d, v in sorted(g.items()) if v[3] > 0]


# --------------------------------------------------------------------------- indicatori
def sma(v, n, i):
    return sum(v[i - n + 1:i + 1]) / n if i >= n - 1 else None


def atr_serie(B, n=20):
    out, a = [None] * len(B), None
    for i in range(1, len(B)):
        tr = max(B[i][2] - B[i][3], abs(B[i][2] - B[i - 1][4]), abs(B[i][3] - B[i - 1][4]))
        a = tr if a is None else (a * (n - 1) + tr) / n
        out[i] = a if i >= n else None
    return out


def rsi2(c, i):
    if i < 3:
        return None
    su = sum(max(c[k] - c[k - 1], 0) for k in (i - 1, i))
    giu = sum(max(c[k - 1] - c[k], 0) for k in (i - 1, i))
    return 100.0 if giu == 0 else 100 - 100 / (1 + su / giu)


# --------------------------------------------------------------------------- motore delle operazioni
def simula(B, segnale, uscita, costo, max_gg=None):
    """Una posizione alla volta. segnale(i) -> +1/-1/0 sulla chiusura di i (entra alla chiusura di i);
    uscita(i, verso, gg) -> True per chiudere alla chiusura di i. Stop 2 ATR toccato dentro la giornata.
    -> [(giorno di entrata, risultato in R al netto dei costi)]"""
    c = [b[4] for b in B]
    A = atr_serie(B)
    ops, pos = [], None
    for i in range(201, len(B)):
        if pos:
            v, px, st, i0 = pos
            gg = i - i0
            colpito = (v > 0 and B[i][3] <= st) or (v < 0 and B[i][2] >= st)
            if colpito:
                esce = st if (v > 0 and B[i][1] > st) or (v < 0 and B[i][1] < st) else B[i][1]   # gap: all'apertura
            elif uscita(i, v, gg) or (max_gg and gg >= max_gg):
                esce = c[i]
            else:
                esce = None
            if esce is not None:
                rischio = 2 * A[i0]                    # 1 R = distanza dello stop iniziale
                r = (v * (esce - px) - px * costo / 100) / rischio
                ops.append((B[i0][0], r))
                pos = None
                continue
        if pos is None and A[i]:
            s = segnale(i)
            if s:
                pos = (s, c[i], c[i] - s * 2 * A[i], i)
    return ops


def strategie(B):
    """{nome: (segnale, uscita, max giorni)} con i parametri fissati nell'intestazione."""
    c = [b[4] for b in B]
    out = {}
    for L in (60, 120, 250):
        def seg(i, L=L):
            if i < L or datetime.fromisoformat(B[i][0]).weekday() != 4:
                return 0
            return 1 if c[i] > c[i - L] else -1 if c[i] < c[i - L] else 0
        def usc(i, v, gg, L=L):
            return i >= L and (c[i] - c[i - L]) * v < 0
        out[f"M1 momentum {L}g"] = (seg, usc, None)
    for N in (20, 55):
        def seg(i, N=N):
            hi, lo = max(b[2] for b in B[i - N:i]), min(b[3] for b in B[i - N:i])
            return 1 if c[i] > hi else -1 if c[i] < lo else 0
        def usc(i, v, gg, N=N):
            k = N // 2
            return (v > 0 and c[i] < min(b[3] for b in B[i - k:i])) or (v < 0 and c[i] > max(b[2] for b in B[i - k:i]))
        out[f"M2 Donchian {N}g"] = (seg, usc, None)

    def banda(i, n=20, k=2.0):
        m = sma(c, n, i)
        sd = math.sqrt(sum((x - m) ** 2 for x in c[i - n + 1:i + 1]) / n)
        return m, m + k * sd, m - k * sd

    larg = [None] * len(B)
    for i in range(20, len(B)):
        m, a, b = banda(i)
        larg[i] = (a - b) / m if m else None
    for q in (0.2, 0.3):
        def seg(i, q=q):
            w = [x for x in larg[i - 120:i] if x is not None]
            if len(w) < 100 or larg[i - 1] is None:
                return 0
            if larg[i - 1] > sorted(w)[int(len(w) * q)]:
                return 0                                       # niente compressione il giorno prima
            m, a, b = banda(i)
            return 1 if c[i] > a else -1 if c[i] < b else 0
        def usc(i, v, gg):
            m = sma(c, 20, i)
            return (c[i] - m) * v < 0
        out[f"B1 compressione Bollinger q{int(q * 100)}"] = (seg, usc, 10)
    for k in (2.0, 2.5):
        def seg(i, k=k):
            m200 = sma(c, 200, i)
            m, a, b = banda(i, 20, k)
            if c[i] > m200 and c[i] < b:
                return 1
            if c[i] < m200 and c[i] > a:
                return -1
            return 0
        def usc(i, v, gg):
            m = sma(c, 20, i)
            return (c[i] - m) * v >= 0
        out[f"B2 ritorno alla media k{k}"] = (seg, usc, 10)
    for soglia in (10, 5):
        def seg(i, soglia=soglia):
            m200, r = sma(c, 200, i), rsi2(c, i)
            if r is None:
                return 0
            return 1 if c[i] > m200 and r < soglia else -1 if c[i] < m200 and r > 100 - soglia else 0
        def usc(i, v, gg):
            m5 = sma(c, 5, i)
            return (c[i] - m5) * v > 0
        out[f"R2 RSI2 <{soglia}"] = (seg, usc, 10)
    return out


# --------------------------------------------------------------------------- statistica
def riassunto(r):
    n = len(r)
    if n < 2:
        return None
    m = sum(r) / n
    sd = math.sqrt(sum((x - m) ** 2 for x in r) / (n - 1)) or 1e-9
    vin, per = sum(x for x in r if x > 0), -sum(x for x in r if x < 0)
    eq = pk = dd = 0.0
    for x in r:
        eq += x
        pk = max(pk, eq)
        dd = min(dd, eq - pk)
    return {"n": n, "media": m, "t": m / sd * math.sqrt(n), "pf": vin / per if per else 99, "vinte": sum(x > 0 for x in r) / n,
            "dd": dd, "tot": sum(r)}


def main(cartella, uscita):
    tutte = {}                                          # (famiglia, strategia, periodo) -> [R]
    simboli = {}
    for f in sorted(os.listdir(cartella)):
        if not f.endswith(".csv.gz"):
            continue
        sym = f[:-7]
        fam, costo = famiglia(sym)
        if not fam:
            continue
        B = giornaliere(os.path.join(cartella, f), sym)
        if len(B) < 600:
            continue
        simboli.setdefault(fam, []).append(sym.split(".")[0])
        for nome, (seg, usc, mx) in strategie(B).items():
            for d, r in simula(B, seg, usc, costo, mx):
                per = "fuori" if d >= TAGLIO else "storico"
                tutte.setdefault((fam, nome, per), []).append(r)
                tutte.setdefault(("TUTTI", nome, per), []).append(r)
    fams = sorted(simboli) + ["TUTTI"]
    nomi = sorted({k[1] for k in tutte})
    righe = ["STUDIO BANDE E MOMENTUM (v9.151) - risultati in R per operazione, al netto dei costi",
             "Storico fino al 2018, fuori campione dal 2019. Promossa: fuori campione t>=2, PF>=1,15, storico dello stesso segno.",
             ""]
    promosse = []
    for fam in fams:
        if fam != "TUTTI":
            righe.append(f"=== {fam} ({len(simboli[fam])}: {', '.join(sorted(simboli[fam]))})")
        else:
            righe.append("=== TUTTI I MERCATI INSIEME")
        righe.append(f"{'strategia':34s} | {'storico: n  media  t':22s} | {'fuori campione: n  media   t    PF  vinte  DD(R)':48s}")
        for nome in nomi:
            s, o = riassunto(tutte.get((fam, nome, "storico"), [])), riassunto(tutte.get((fam, nome, "fuori"), []))
            if not o:
                continue
            ss = f"{s['n']:5d} {s['media']:+.3f} {s['t']:+5.1f}" if s else " " * 18
            ok = o["t"] >= 2 and o["pf"] >= 1.15 and s and s["media"] > 0
            if ok:
                promosse.append((fam, nome, o))
            righe.append(f"{nome:34s} | {ss:22s} | {o['n']:5d} {o['media']:+.3f} {o['t']:+5.1f} {o['pf']:5.2f} {o['vinte'] * 100:4.0f}% {o['dd']:7.1f}"
                         + ("   <- PASSA" if ok else ""))
        righe.append("")
    righe.append("PROMOSSE (prima del controllo del parametro vicino):")
    righe += [f"  {f} - {n}: {o['n']} operazioni, {o['media']:+.3f} R ciascuna, t {o['t']:.1f}, PF {o['pf']:.2f}" for f, n, o in promosse] or ["  nessuna"]
    open(uscita, "w").write("\n".join(righe) + "\n")
    print("\n".join(righe))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "dati_orari",
         os.path.join(os.path.dirname(os.path.abspath(__file__)), "risultati_bande_momentum.txt"))

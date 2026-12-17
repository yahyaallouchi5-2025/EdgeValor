# -*- coding: utf-8 -*-
"""
studio_pattern_btc.py - STUDIO DEI PATTERN DI CANDELE SU BITCOIN (Ya, 17/12/2026).

DOMANDA DI YA: ogni volta che un pattern (engulfing, 3 candele, 4 candele...) si e' chiuso, quante volte il prezzo e'
andato nella sua direzione? C'e' un vantaggio (edge) robusto, con stop e obiettivo FISSI (mai ritarati)? Il pattern
sul settimanale spinge il giornaliero, quello sul giornaliero spinge il 4 ore? Partire da Bitcoin.

REGOLE FISSATE PRIMA DI GUARDARE I RISULTATI (17/12/2026)
  DATI      : archivio orario di Bitcoin (ramo "orari", BTC-USD.CC.csv.gz, dal 11/2013) aggregato in candele UTC:
              4 ore (00-04, 04-08...), giornaliere (00-24 UTC), settimanali (lunedi'-domenica UTC). Solo candele chiuse.
  PERIODI   : STUDIO dal 2014 al 31/12/2024; VERIFICA dal 01/01/2025 a oggi (2 anni tenuti da parte, Ya: "un paio
              d'anni senza guardare"). Nella verifica non si sceglie niente: si guarda solo se regge.
  PATTERN (definizioni classiche, nessuna soglia tarata sui dati):
    engulfing   (2 candele): candela 1 di colore opposto; il corpo della 2 contiene tutto il corpo della 1.
    soldati     (3 candele): tre rialziste di fila, ogni chiusura sopra la precedente, ogni apertura dentro il corpo
                precedente, chiusura nel terzo alto della candela ("tre soldati bianchi"); a specchio "tre corvi neri".
    stella      (3 candele): 1 grande (corpo >= 50% del range) contro, 2 piccola (corpo <= 30% del corpo della 1),
                3 a favore che chiude oltre la meta' del corpo della 1 ("morning / evening star").
    assorbe3    (3 candele): quello del Pattern Detector del sito (pattern.py): 1 contro, 2 e 3 a favore, chiusura
                della 3 oltre l'apertura della 1.
    strike4     (4 candele): tre candele di fila nello stesso verso, la 4 di verso opposto apre oltre la chiusura
                della 3 e chiude oltre l'apertura della 1 ("three line strike"): segnale nel verso della 4.
  CONTESTO  : trend del timeframe superiore al momento del segnale (solo candele GIA' chiuse): chiusura sopra/sotto
              la media a 10 candele del timeframe superiore (4h -> giornaliero, giornaliero -> settimanale,
              settimanale -> media a 40 settimane). Varianti: tutti / a favore del trend / contro.
  OPERAZIONE: ingresso alla CHIUSURA della candela che completa il pattern; stop all'estremo del pattern (minimo per
              i rialzi, massimo per i ribassi); obiettivo 2R (due volte il rischio); uscita forzata dopo 10 candele.
              Se nella stessa candela si toccano stop e obiettivo vale lo stop (ipotesi prudente).
              Costi 0,20% andata e ritorno (motore.COSTI["crypto"]). Risultato in R e in %.
  DIREZIONE : anche senza stop, % di volte che dopo 1, 3, 5, 10 candele il prezzo e' nel verso del pattern, contro
              la stessa % su tutte le candele del periodo ("a caso").
  GIUDIZIO  : si provano 5 pattern x 3 timeframe x 3 contesti = 45 varianti. Per non farsi ingannare dal caso
              (piu' prove = piu' falsi positivi) serve, nello STUDIO, t >= 2,85 sul risultato medio in R (Bonferroni
              su 45 prove, 5% bilaterale) e almeno 30 operazioni; poi nella VERIFICA risultato medio > 0 e almeno 10
              operazioni. Sotto queste soglie: "nessun vantaggio dimostrato".
USO: python3 studi/studio_pattern_btc.py <BTC-USD.CC.csv.gz> [json di uscita]
"""
import csv
import gzip
import json
import math
import sys
from datetime import datetime, timedelta, timezone

FINE_STUDIO = "2024-12-31"
INIZIO = "2014-01-01"
COSTO = 0.20            # % andata e ritorno (crypto)
R_OBIETTIVO = 2.0
MAX_CANDELE = 10
T_SOGLIA = 2.85         # Bonferroni: 45 prove
PATTERN = ("engulfing", "soldati", "stella", "assorbe3", "strike4")
TF = ("4h", "d", "w")
SUPERIORE = {"4h": "d", "d": "w", "w": "w"}


def leggi_orarie(f):
    """[(ts, o, h, l, c)] dall'archivio orario (salta righe rotte)."""
    out = []
    with gzip.open(f, "rt") as fh:
        for r in csv.DictReader(fh):
            try:
                out.append((int(r["ts"]), float(r["o"]), float(r["h"]), float(r["l"]), float(r["c"])))
            except (KeyError, ValueError):
                continue
    out.sort()
    print(f"[dati] {len(out)} candele orarie dal {datetime.fromtimestamp(out[0][0], timezone.utc):%Y-%m-%d}")
    return out


def aggrega(orarie, tf):
    """Candele {t (inizio, UTC), g (giorno ISO), o, h, l, c}. Solo candele complete (l'ultima in corso si scarta)."""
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
    pieno = {"4h": 4, "d": 24, "w": 168}[tf]
    out = [x for x in out if x["n"] >= pieno * 0.75]          # candele con troppe ore mancanti: fuori
    for x in out:
        x["g"] = x["t"].strftime("%Y-%m-%d")
    return out[:-1]                                             # l'ultima puo' essere ancora aperta


def trova(B, i, nome):
    """Verso del pattern che si COMPLETA alla candela i (+1 rialzo, -1 ribasso, 0 niente)."""
    def col(x):
        return 1 if x["c"] > x["o"] else -1 if x["c"] < x["o"] else 0
    def corpo(x):
        return abs(x["c"] - x["o"])
    def rng(x):
        return x["h"] - x["l"]
    if nome == "engulfing" and i >= 1:
        a, b = B[i - 1], B[i]
        if col(a) and col(b) == -col(a) and max(b["o"], b["c"]) >= max(a["o"], a["c"]) \
                and min(b["o"], b["c"]) <= min(a["o"], a["c"]) and corpo(b) > corpo(a):
            return col(b)
    if nome == "soldati" and i >= 2:
        a, b, c = B[i - 2], B[i - 1], B[i]
        v = col(a)
        if v and col(b) == v and col(c) == v:
            ok = all((y["c"] - x["c"]) * v > 0 and min(x["o"], x["c"]) <= y["o"] <= max(x["o"], x["c"])
                     for x, y in ((a, b), (b, c)))
            alto = all(rng(x) > 0 and ((x["c"] - x["l"]) / rng(x) >= 2 / 3 if v > 0 else (x["h"] - x["c"]) / rng(x) >= 2 / 3)
                       for x in (a, b, c))
            if ok and alto:
                return v
    if nome == "stella" and i >= 2:
        a, b, c = B[i - 2], B[i - 1], B[i]
        v = col(c)
        if v and col(a) == -v and rng(a) > 0 and corpo(a) >= 0.5 * rng(a) and corpo(b) <= 0.3 * corpo(a):
            meta = (a["o"] + a["c"]) / 2
            if (c["c"] - meta) * v > 0:
                return v
    if nome == "assorbe3" and i >= 2:
        a, b, c = B[i - 2], B[i - 1], B[i]
        v = col(c)
        if v and col(b) == v and col(a) == -v and (c["c"] - a["o"]) * v > 0:
            return v
    if nome == "strike4" and i >= 3:
        a, b, c, d = B[i - 3], B[i - 2], B[i - 1], B[i]
        v = col(a)
        if v and col(b) == v and col(c) == v and (b["c"] - a["c"]) * v > 0 and (c["c"] - b["c"]) * v > 0 \
                and col(d) == -v and (d["o"] - c["c"]) * v >= 0 and (d["c"] - a["o"]) * -v > 0:
            return -v
    return 0


def n_candele(nome):
    return {"engulfing": 2, "soldati": 3, "stella": 3, "assorbe3": 3, "strike4": 4}[nome]


def trend_superiore(Bsup, lun):
    """{giorno ISO di fine candela superiore: +1/-1} con la media a 'lun' candele: chiusura sopra = +1."""
    out, s = [], []
    for i, x in enumerate(Bsup):
        s.append(x["c"])
        if len(s) >= lun:
            m = sum(s[-lun:]) / lun
            out.append((x, 1 if x["c"] > m else -1))
    return out


def opera(B, i, v, n):
    """Operazione dalla chiusura della candela i: stop all'estremo del pattern, obiettivo 2R, max 10 candele.
    -> (R, %, candele, esito) oppure None se il rischio e' nullo."""
    E = B[i]["c"]
    pat = B[i - n + 1:i + 1]
    S = min(x["l"] for x in pat) if v > 0 else max(x["h"] for x in pat)
    rischio = (E - S) * v
    if rischio <= 0:
        return None
    T = E + v * R_OBIETTIVO * rischio
    for j in range(i + 1, min(len(B), i + 1 + MAX_CANDELE)):
        x = B[j]
        tocca_s = x["l"] <= S if v > 0 else x["h"] >= S
        tocca_t = x["h"] >= T if v > 0 else x["l"] <= T
        if tocca_s:
            usc, es = S, "stop"
        elif tocca_t:
            usc, es = T, "obiettivo"
        else:
            if j == i + MAX_CANDELE or j == len(B) - 1:
                usc, es = x["c"], "tempo"
            else:
                continue
        pc = (usc / E - 1) * 100 * v - COSTO
        return (pc / (rischio / E * 100), pc, j - i, es)
    return None


def stat(v):
    n = len(v)
    if n < 2:
        return {"n": n}
    m = sum(v) / n
    sd = math.sqrt(sum((x - m) ** 2 for x in v) / (n - 1))
    return {"n": n, "pos": round(100 * sum(1 for x in v if x > 0) / n, 1), "media": round(m, 3),
            "t": round(m / (sd / math.sqrt(n)), 2) if sd else 0.0}


def main():
    orarie = leggi_orarie(sys.argv[1])
    C = {tf: aggrega(orarie, tf) for tf in TF}
    for tf in TF:
        print(f"[dati] {tf}: {len(C[tf])} candele dal {C[tf][0]['g']} al {C[tf][-1]['g']}")
    # trend del timeframe superiore, letto all'ultima candela superiore CHIUSA prima della candela del segnale
    TR = {}
    for tf in TF:
        sup = SUPERIORE[tf]
        lun = 40 if tf == "w" else 10
        tr = trend_superiore(C[sup], lun)
        durata = {"d": timedelta(days=1), "w": timedelta(days=7)}[sup]
        TR[tf] = [(x["t"] + durata, v) for x, v in tr]          # istante in cui quella candela superiore e' chiusa
    righe, base = [], {}
    for tf in TF:
        B = C[tf]
        dur = {"4h": timedelta(hours=4), "d": timedelta(days=1), "w": timedelta(days=7)}[tf]
        # direzione "a caso": % di candele con chiusura dopo h candele piu' alta, per periodo
        for per in (True, False):
            for h in (1, 3, 5, 10):
                v = [B[i + h]["c"] > B[i]["c"] for i in range(len(B) - h) if B[i]["g"] >= INIZIO and (B[i]["g"] <= FINE_STUDIO) == per]
                base[(tf, per, h)] = 100 * sum(v) / len(v) if v else None
        k = 0
        for i in range(len(B)):
            if B[i]["g"] < INIZIO:
                continue
            fine = B[i]["t"] + dur
            while k + 1 < len(TR[tf]) and TR[tf][k + 1][0] <= fine:
                k += 1
            trend = TR[tf][k][1] if TR[tf] and TR[tf][k][0] <= fine else 0
            for nome in PATTERN:
                v = trova(B, i, nome)
                if not v:
                    continue
                op = opera(B, i, v, n_candele(nome))
                dirz = {h: (B[i + h]["c"] - B[i]["c"]) * v > 0 for h in (1, 3, 5, 10) if i + h < len(B)}
                righe.append({"tf": tf, "pat": nome, "g": B[i]["g"], "t": B[i]["t"].isoformat(), "v": v, "trend": trend,
                              "studio": B[i]["g"] <= FINE_STUDIO, "R": None if not op else round(op[0], 3),
                              "pc": None if not op else round(op[1], 3), "cand": None if not op else op[2],
                              "esito": None if not op else op[3], "dir": dirz})
    stampa(righe, base)
    if len(sys.argv) > 2:
        json.dump(righe, open(sys.argv[2], "w"), separators=(",", ":"))


def stampa(righe, base):
    print(f"\nsegnali {len(righe)}")
    vinc = []
    for tf in TF:
        print(f"\n=================== TIMEFRAME {tf} ===================")
        for nome in PATTERN:
            for ctx, f in (("tutti", lambda e: True), ("col trend", lambda e: e["trend"] == e["v"]),
                           ("contro trend", lambda e: e["trend"] == -e["v"])):
                E = [e for e in righe if e["tf"] == tf and e["pat"] == nome and f(e) and e["R"] is not None]
                S = [e for e in E if e["studio"]]
                V = [e for e in E if not e["studio"]]
                s, w = stat([e["R"] for e in S]), stat([e["R"] for e in V])
                ds = {h: (100 * sum(e["dir"][h] for e in S if h in e["dir"]) / max(1, sum(1 for e in S if h in e["dir"]))) for h in (1, 5, 10)}
                dv = {h: (100 * sum(e["dir"][h] for e in V if h in e["dir"]) / max(1, sum(1 for e in V if h in e["dir"]))) for h in (1, 5, 10)}
                # base "a caso" nel verso del segnale: % rialzo se v=+1, % ribasso se v=-1 (media pesata sui segnali)
                def caso(L, per, h):
                    if not L:
                        return 0
                    return sum((base[(tf, per, h)] if e["v"] > 0 else 100 - base[(tf, per, h)]) for e in L) / len(L)
                ok = s.get("n", 0) >= 30 and s.get("t", 0) >= T_SOGLIA and w.get("n", 0) >= 10 and w.get("media", -1) > 0
                if ok:
                    vinc.append((tf, nome, ctx, s, w))
                stop = 100 * sum(1 for e in S if e["esito"] == "stop") / max(1, len(S))
                print(f"{nome:10} {ctx:12} STUDIO n {s.get('n',0):4} R medio {s.get('media','-'):>7} t {s.get('t','-'):>5} a favore {s.get('pos','-'):>5}%"
                      f" stop {stop:4.0f}% | dir 1/5/10 {ds[1]:4.0f}/{ds[5]:4.0f}/{ds[10]:4.0f}% (caso {caso(S,True,5):4.0f}% a 5)"
                      f" || VERIFICA n {w.get('n',0):3} R medio {w.get('media','-'):>7} a favore {w.get('pos','-'):>5}% dir 5 {dv[5]:4.0f}% (caso {caso(V,False,5):4.0f}%)"
                      f"{'   <== REGGE' if ok else ''}")
    print("\n=================== VERDETTO ===================")
    if not vinc:
        print("Nessun pattern supera le soglie (t >= 2,85 nello studio con almeno 30 operazioni e risultato > 0 nella verifica).")
    for tf, nome, ctx, s, w in vinc:
        print(f"REGGE: {nome} {tf} {ctx}: studio {s} | verifica {w}")


if __name__ == "__main__":
    main()

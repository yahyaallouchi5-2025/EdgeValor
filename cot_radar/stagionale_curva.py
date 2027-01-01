# -*- coding: utf-8 -*-
"""
stagionale_curva.py - STAGIONALITA' SEMPLICE: l'andamento medio dell'anno e la PROSSIMA FINESTRA (entrata e uscita).

Domanda a cui risponde (Ya, 25/12/2026: "un'interfaccia smart, facile da comprendere e statistica affidabile"):
  "Negli ultimi N anni, come si e' mosso di solito questo strumento durante l'anno? E da oggi, qual e' il periodo
   che storicamente e' andato meglio (o peggio): quando si entrava, quando si usciva, quante volte ha funzionato?"

SOLO CALCOLO: questo modulo non disegna nulla. Riceve prezzi giornalieri [(data ISO, chiusura)] e restituisce numeri;
la pagina (web/js/10c_stag_smart.js) li mostra. Cosi' i conti si provano da soli (tests/test_stagionale_curva.py).

1) CURVA DELL'ANNO: per ogni giorno di calendario (1 gennaio ... 31 dicembre) la media, sugli N anni, del rendimento
   di quel giorno; sommata da gennaio da' l'andamento medio dell'anno, base 100 il 1 gennaio. Il 29 febbraio non conta.
2) FINESTRE: per ogni data di entrata nei prossimi GIORNI_AVANTI giorni e ogni durata tra DURATA_MIN e DURATA_MAX,
   il rendimento anno per anno "compro all'ultima chiusura prima dell'entrata, vendo alla chiusura dell'uscita".
3) AFFIDABILE solo se la finestra supera TUTTI i controlli (contro le coincidenze: si provano molte finestre, quindi
   una bella per caso si trova sempre):
     - almeno ANNI_MIN anni;
     - stesso verso in almeno il QUOTA_MIN degli anni;
     - TENDENZA TOLTA: un mercato che sale sempre (le azioni) e' "in rialzo" in quasi ogni periodo. Per questo il
       rendimento della finestra si confronta con quello di un PERIODO QUALSIASI della stessa durata negli stessi anni
       (campo "tipico"): la finestra deve fare meglio (o peggio, se e' al ribasso) e il test t >= T_MIN si fa sulla
       differenza, non sul rendimento grezzo. T_MIN dipende dagli anni (soglia_t): si provano 527 finestre e si
       tiene la migliore, quindi il t deve superare quello che la migliore di 527 raggiunge PER CASO 1 volta su 20;
     - STABILE NELLE DATE: spostando entrata e uscita di SPOSTA giorni prima e dopo, il verso non cambia;
     - STABILE NEL TEMPO: prima meta' e seconda meta' degli anni nello stesso verso.
   Tra le finestre affidabili si sceglie quella con il test t piu' alto; se nessuna e' affidabile si mostra la
   migliore comunque, marcata "non affidabile".

DEBUG: python -m cot_radar.stagionale_curva <file.csv con righe data,prezzo> [anni]
"""
import math
import sys
from bisect import bisect_left, bisect_right
from datetime import date, timedelta
from statistics import mean, median, pstdev

from .log import log

VERSIONE = 4                   # cambia quando cambiano le regole: i file gia' scritti si ricalcolano
ANNI = (5, 10, 15, 20, 25, 30)  # v9.629 (Ya, 26/12/2026: "5-10-15-20-25-30 anni e cosi' via, per il confronto tra breve e lungo
#                                  termine") periodi offerti nella pagina: ognuno compare solo se lo strumento ha TUTTI i
#                                  suoi anni. Sotto ANNI_MIN anni (i 5) c'e' la curva ma nessuna finestra automatica: la
#                                  pagina valuta sugli stessi anni le date della finestra dei 10 anni, come "non affidabile".
ANNI_MIN = 10
GIORNI_AVANTI = 30             # l'entrata si cerca da oggi a 30 giorni
DURATA_MIN, DURATA_MAX, PASSO = 10, 90, 5
QUOTA_MIN = 0.70               # anni nello stesso verso
# v9.801 (ispezione del 01/01/2027) SOGLIA CALIBRATA. Con t >= 2 passava l'82% delle serie senza nessuna stagionalita' (10 anni): chi prova 527
#   finestre ne trova sempre una bella. Qui c'e' il 95o percentile del t della finestra migliore su calendari rimescolati (ogni anno ruotato a caso:
#   stessa volatilita', stagionalita' cancellata), 78 mercati x 400 prove: studi/stagionalita/permutazioni.py. Falsi positivi: 1 su 20.
SOGLIE_T = ((25, 3.7), (20, 3.85), (15, 4.2), (0, 5.2))      # (anni da, t minimo)


def soglia_t(n):
    return next(t for da, t in SOGLIE_T if n >= da)


SPOSTA = 3                     # giorni di spostamento per il controllo "stabile nelle date"


def _giorno(anno, mg):
    """Data dell'anno per la coppia (mese, giorno); il 29 febbraio diventa 28 negli anni non bisestili."""
    m, g = mg
    try:
        return date(anno, m, g)
    except ValueError:
        return date(anno, m, 28)


def curva_anno(pts, anni):
    """[(mese, giorno, valore)] per i 365 giorni: andamento medio dell'anno, base 100. anni = lista degli anni usati."""
    per_giorno = {}
    for (d0, p0), (d1, p1) in zip(pts, pts[1:]):
        a, m, g = int(d1[:4]), int(d1[5:7]), int(d1[8:10])
        if a in anni and int(d0[:4]) == a and (m, g) != (2, 29) and p0 > 0 and p1 > 0:
            per_giorno.setdefault((m, g), []).append(math.log(p1 / p0))
    out, somma, n = [], 0.0, len(anni)
    d = date(2023, 1, 1)                                  # anno non bisestile qualsiasi: serve solo il calendario
    while d.year == 2023:
        somma += sum(per_giorno.get((d.month, d.day), [])) / n     # un giorno senza borsa conta zero
        out.append((d.month, d.day, round(100 * math.exp(somma), 2)))
        d += timedelta(days=1)
    return out


def _rend_finestra(date_iso, prezzi, entrata, uscita):
    """Rendimento % tra l'ultima chiusura PRIMA dell'entrata e l'ultima chiusura fino all'uscita. None se mancano dati."""
    i = bisect_left(date_iso, entrata.isoformat()) - 1
    j = bisect_right(date_iso, uscita.isoformat()) - 1
    if i < 0 or j <= i:
        return None
    if (entrata - date.fromisoformat(date_iso[i])).days > 7 or (uscita - date.fromisoformat(date_iso[j])).days > 7:
        return None                                       # buco nei dati attorno alla finestra
    return (prezzi[j] / prezzi[i] - 1) * 100


def anni_finestra(date_iso, prezzi, anni, entrata_mg, giorni):
    """[(anno, rendimento %)] della finestra che parte il (mese, giorno) e dura 'giorni' giorni di calendario."""
    out = []
    for a in anni:
        e = _giorno(a, entrata_mg)
        r = _rend_finestra(date_iso, prezzi, e, e + timedelta(days=giorni))
        if r is not None:
            out.append((a, r))
    return out


def tipico(date_iso, prezzi, anni, giorni):
    """Rendimento % medio di un periodo QUALSIASI di 'giorni' giorni negli anni dati (un'entrata ogni 5 giorni)."""
    v = []
    for a in anni:
        e = date(a, 1, 1)
        while e.year == a:
            r = _rend_finestra(date_iso, prezzi, e, e + timedelta(days=giorni))
            if r is not None:
                v.append(r)
            e += timedelta(days=5)
    return mean(v) if v else 0.0


def _stat(rr, tip=0.0):
    """Numeri di una finestra dai rendimenti anno per anno [(anno, %)]. tip = rendimento tipico di pari durata:
    il verso e il test t si calcolano sulla differenza (tendenza tolta)."""
    v = [r for _, r in rr]
    n = len(v)
    if n < 2:
        return None
    m, sd = mean(v), pstdev(v)
    su = sum(1 for x in v if x > 0)
    return {"n": n, "su": su, "media": m, "mediana": median(v), "peggiore": min(v), "migliore": max(v), "tipico": tip,
            "t": (m - tip) / (sd / math.sqrt(n)) if sd > 0 else 0.0}


def _verso(st):
    return 1 if st["media"] - st["tipico"] > 0 else -1


def affidabile(date_iso, prezzi, anni, entrata_mg, giorni, st):
    """(True/False, [controlli non superati]) per la finestra con statistiche st. Vedi i controlli nell'intestazione."""
    no, v = [], _verso(st)
    if st["n"] < ANNI_MIN:
        no.append("anni")
    quota = (st["su"] if v > 0 else st["n"] - st["su"]) / st["n"]
    if quota < QUOTA_MIN:
        no.append("quota")
    if (st["media"] > 0) != (v > 0):
        no.append("tendenza")                             # sale, ma meno di un periodo qualsiasi (o il contrario)
    if abs(st["t"]) < soglia_t(st["n"]):
        no.append("t")
    e0 = _giorno(2023, entrata_mg)
    for s in (-SPOSTA, SPOSTA):                           # stabile nelle date
        e = e0 + timedelta(days=s)
        s2 = _stat(anni_finestra(date_iso, prezzi, anni, (e.month, e.day), giorni), st["tipico"])
        if not s2 or _verso(s2) != v:
            no.append("date")
            break
    rr = anni_finestra(date_iso, prezzi, anni, entrata_mg, giorni)
    meta = len(rr) // 2                                   # stabile nel tempo
    a, b = _stat(rr[:meta], st["tipico"]), _stat(rr[meta:], st["tipico"])
    if not a or not b or _verso(a) != v or _verso(b) != v:
        no.append("tempo")
    return not no, no


def prossima_finestra(pts, oggi, n_anni):
    """La finestra migliore con entrata da oggi a GIORNI_AVANTI giorni. Dizionario pronto per la pagina, o None."""
    date_iso, prezzi = [d for d, _ in pts], [p for _, p in pts]
    ultimo = oggi.year - 1                                # ultimi n anni COMPLETI
    anni = [a for a in range(ultimo - n_anni + 1, ultimo + 1) if date_iso[0] <= f"{a}-01-10"]
    if len(anni) < ANNI_MIN:
        log.info("[stagionale] solo %d anni completi: nessuna finestra", len(anni))
        return None
    meglio, tip = None, {g: tipico(date_iso, prezzi, anni, g) for g in range(DURATA_MIN, DURATA_MAX + 1, PASSO)}
    for avanti in range(0, GIORNI_AVANTI + 1):
        e = oggi + timedelta(days=avanti)
        mg = (e.month, e.day) if (e.month, e.day) != (2, 29) else (2, 28)
        for giorni in range(DURATA_MIN, DURATA_MAX + 1, PASSO):
            # la finestra puo' passare l'anno: gli anni della finestra sono quelli di ENTRATA
            rr = anni_finestra(date_iso, prezzi, anni, mg, giorni)
            st = _stat(rr, tip[giorni])
            if not st or st["n"] < ANNI_MIN:
                continue
            ok, no = affidabile(date_iso, prezzi, anni, mg, giorni, st)
            chiave = (ok, "tendenza" not in no, abs(st["t"]))     # tra le non affidabili: prima quelle coerenti con la tendenza
            if meglio is None or chiave > meglio[0]:
                meglio = (chiave, e, giorni, rr, st, ok, no)
    if meglio is None:
        return None
    _, e, giorni, rr, st, ok, no = meglio
    v = _verso(st)
    ultimi = rr[-5:]
    log.info("[stagionale] %d anni: finestra %s +%dg verso %+d, %d su %d, media %.2f%%, t %.2f, affidabile=%s %s",
             n_anni, e.isoformat(), giorni, v, st["su"] if v > 0 else st["n"] - st["su"], st["n"], st["media"], st["t"], ok, no)
    return {"entrata": e.isoformat(), "uscita": (e + timedelta(days=giorni)).isoformat(), "giorni": giorni,
            "verso": "rialzo" if v > 0 else "ribasso", "n": st["n"],
            "a_favore": st["su"] if v > 0 else st["n"] - st["su"],
            "media": round(st["media"], 2), "mediana": round(st["mediana"], 2),
            "peggiore": round(st["peggiore"] if v > 0 else st["migliore"], 2),      # l'anno andato peggio PER QUEL VERSO
            "tipico": round(st["tipico"], 2), "t": round(st["t"], 2), "affidabile": ok, "non_superati": no,
            "ultimi5": sum(1 for _, r in ultimi if (r > 0) == (v > 0)), "ultimi5_n": len(ultimi),
            "anni": [[a, round(r, 2)] for a, r in rr]}


SALTO_MAX = 0.45               # ETF e azioni: una variazione giornaliera oltre il 45% e' un errore dei dati (frazionamento)


def serie(lunga, recenti, sym=""):
    """Prezzi giornalieri [(data, chiusura)] per il calcolo: la storia lunga (dal 2000) piu' i giorni recenti che le
    mancano. lunga e recenti = righe [giorno, apertura, massimo, minimo, chiusura]. None (con il motivo nel log) se
    la serie non e' adatta: troppo corta, o con un salto impossibile per un ETF (frazionamento non corretto)."""
    per_giorno = {r[0]: float(r[4]) for r in lunga or [] if r and r[4] and r[4] > 0}
    ultimo = max(per_giorno) if per_giorno else ""
    for r in recenti or []:
        if r and r[0] > ultimo and r[4] and r[4] > 0:
            per_giorno[r[0]] = float(r[4])
    pts = sorted(per_giorno.items())
    if len(pts) < 252 * ANNI_MIN:
        log.info("[stagionale] %s: solo %d giorni, serve piu' storia", sym, len(pts))
        return None
    if sym.endswith(".US"):
        for (d0, p0), (d1, p1) in zip(pts, pts[1:]):
            if abs(p1 / p0 - 1) > SALTO_MAX:
                log.warning("[stagionale] %s: salto del %.0f%% il %s, serie scartata (frazionamento non corretto?)",
                            sym, (p1 / p0 - 1) * 100, d1)
                return None
    return pts


def analizza(pts, oggi=None):
    """Tutto cio' che serve alla pagina per uno strumento: {anni: {"10": {curva, finestra, dal, al}, "15": ..., "20": ...}}."""
    oggi = oggi or date.today()
    out = {}
    if not pts:
        return {"oggi": oggi.isoformat(), "anni": out}
    if pts[-1][0] < f"{oggi.year - 1}-12-24":             # l'anno scorso non e' completo nei dati: niente numeri a meta'
        log.warning("[stagionale] dati fermi al %s: l'anno %d non e' completo, calcolo saltato", pts[-1][0], oggi.year - 1)
        return {"oggi": oggi.isoformat(), "anni": out}
    for n in ANNI:
        ultimo = oggi.year - 1
        anni = [a for a in range(ultimo - n + 1, ultimo + 1) if pts and pts[0][0] <= f"{a}-01-10"]
        if len(anni) < n:                                 # v9.618 il periodo si offre solo con TUTTI i suoi anni: prima uno
            continue                                      #   strumento nato nel 2012 mostrava "15 anni" e "20 anni" uguali
        out[str(n)] = {"dal": anni[0], "al": anni[-1], "n": len(anni),
                       "curva": [v for _, _, v in curva_anno(pts, set(anni))],
                       "finestra": prossima_finestra(pts, oggi, n)}
    return {"oggi": oggi.isoformat(), "anni": out}


if __name__ == "__main__":
    import csv
    import json
    righe = [(r[0], float(r[1])) for r in csv.reader(open(sys.argv[1])) if r and r[0][:1].isdigit()]
    ris = analizza(righe)
    for k, v in ris["anni"].items():
        f = v["finestra"]
        print(k, "anni", v["dal"], "-", v["al"], "| curva a fine anno", v["curva"][-1], "|", json.dumps({x: f[x] for x in f if x != "anni"}) if f else None)

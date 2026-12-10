# -*- coding: utf-8 -*-
"""
impatto.py - v8.86 IMPATTO DELLE NOTIZIE MACRO (richiesta di Ya, 23/11/2026): un registro, passato e quotidiano, di come
reagisce ogni strumento alle notizie del calendario (NFP, CPI, Fed, BCE, BoE, BoJ, BoC, RBA, RBNZ, SNB), ora per ora.

DATI: le candele orarie dell'archivio (ramo "orari", gia' riportate all'UTC vero con orari.utc_vero) e gli orari
ufficiali degli annunci (perche.annunci). Quali annunci contano per uno strumento: regola di perche.valute()
(coppia di valute -> le sue due valute; tutto il resto -> annunci USA) PIU' sempre gli annunci USA (valute()).

PER OGNI NOTIZIA (traccia sul grafico):
  - candela della notizia = la candela oraria che contiene l'ora dell'annuncio (inizio <= ora < inizio + 1 ora);
    se il mercato era chiuso (nessuna candela in quell'ora, es. azioni USA alle 8:30 di New York) la notizia si salta;
  - r1  = mossa della prima ora: chiusura della candela della notizia contro la chiusura dell'ora prima (in %);
  - r4, r24 = la stessa mossa fino alla chiusura 4 e 24 ore dopo l'inizio della candela (in %);
  - x   = quante volte r1 e' piu' grande di un'ora normale ALLA STESSA ORA DEL GIORNO: mediana del valore assoluto
          dei rendimenti di quella stessa ora negli ultimi 30 giorni (almeno 10 giorni, altrimenti la notizia si salta);
  - dopo = mossa dalla chiusura della candela della notizia a 24 ore dopo (la parte che viene DOPO la prima ora).
PER OGNI DRIVER (statistiche, solo con almeno MIN_CASI notizie):
  - forte = % delle notizie con una prima ora almeno 2 volte un'ora normale;
  - seg   = % delle volte in cui la mossa dopo la prima ora va nello stesso verso della prima ora;
  - segG  = la stessa cosa solo per le mosse grandi (x >= 3), con almeno 8 casi.
CONTROLLO (per non scambiare il caso per un effetto): le stesse misure su ore qualsiasi dello strumento (una ogni 7),
cosi' la pagina puo' scrivere "ora qualsiasi 49%" accanto a "prosegue 54%".
Niente previsioni: e' un registro di quello che e' successo. La SORPRESA (dato uscito contro consenso) arrivera'
quando ci sara' una fonte del consenso.

USCITA (<uscita>/impatto/):
  <SIMBOLO>.json = {"s", "n", "ev": [[istante "AAAA-MM-GGTHH:MMZ", driver, r1, r4, r24, x, dopo, esito]], "st": [...],
                    "es": {driver: {"+": [n, r1, %su, r24, %su24], "-": [...]}}, "ctrl": {"forte", "seg", "segG"}}
                   esito = +1 valuta della notizia forte, -1 debole, 0 in linea, null se non si legge (v8.87, vedi sotto)
  indice.json    = {"agg", "soglia", "val": {driver: valuta}, "sim": [{"s", "n", "c", "al", "m": {driver: [casi,
                    x mediana, r1 mediana, esito+ [n, r1, %su, r24, %su24], esito- [...]]}}]}
v8.87 DRIVER: anche vendite al dettaglio, PPI, PCE, PIL e JOLTS USA (uscite_usa.py, via perche.annunci(tutte=True)).
USO: stagionalita_orari.calcola() chiama prepara() per ogni simbolo e chiudi() alla fine (mai bloccante).
DEBUG: python -m cot_radar.impatto <cartella archivio> <simbolo>
"""
import json
import logging
import os
import statistics as st
import sys
from bisect import bisect_left, bisect_right
from datetime import datetime, timedelta, timezone

log = logging.getLogger(__name__)

from . import perche

ORA = 3600
MIN_CASI = 12           # sotto: il driver non ha statistiche (troppo pochi casi)
GIORNI_TIP = 30         # finestra dell'ora normale
MIN_TIP = 10            # giorni minimi con la stessa ora


def _tip(T, C, k):
    """Mediana di |rendimento| della stessa ora del giorno negli ultimi GIORNI_TIP giorni prima della candela k."""
    rr = []
    for g in range(1, GIORNI_TIP + 1):
        t = T[k] - g * 86400
        i = bisect_left(T, t)
        if i < len(T) and T[i] == t and i > 0 and T[i] - T[i - 1] <= 2 * ORA:
            rr.append(abs(C[i] / C[i - 1] - 1))
    return st.median(rr) if len(rr) >= MIN_TIP else None


def _dopo(T, C, k, ore):
    """Chiusura dell'ultima candela entro T[k] + ore (None se non c'e' nessuna candela dopo k in quella finestra)."""
    j = bisect_right(T, T[k] + ore * ORA) - 1
    return C[j] if j > k else None


def reazioni(ore, valute, annunci=None):
    """{ts: [o, h, l, c, ...]} orarie UTC -> [[istante, driver, r1, r4, r24, x, dopo]] in ordine di tempo."""
    if not ore:
        return []
    T = sorted(ore)
    C = [ore[t][3] for t in T]
    out = []
    for t, nome, val in (perche.annunci(tutte=True) if annunci is None else annunci):
        if val not in valute:
            continue
        s = int(t.timestamp())
        if s < T[0] + GIORNI_TIP * 86400 or s >= T[-1] + ORA:
            continue
        k = bisect_right(T, s) - 1
        if k < 1 or s - T[k] >= ORA or T[k] - T[k - 1] > 2 * ORA:   # mercato chiuso o ora prima mancante
            continue
        tip = _tip(T, C, k)
        if not tip:
            continue
        base = C[k - 1]
        r1 = (C[k] / base - 1) * 100
        c4, c24 = _dopo(T, C, k, 3), _dopo(T, C, k, 23)
        out.append([t.strftime("%Y-%m-%dT%H:%MZ"), nome, round(r1, 3),
                    round((c4 / base - 1) * 100, 3) if c4 else None,
                    round((c24 / base - 1) * 100, 3) if c24 else None,
                    round(abs(r1) / (tip * 100), 1),
                    round((c24 / C[k] - 1) * 100, 3) if c24 else None])
    return out


def _quote(L):
    """forte, seg, segG, nG su una lista di [.., r1, .., .., x, dopo]."""
    forte = round(sum(1 for e in L if e[5] >= 2) / len(L) * 100) if L else None
    L2 = [e for e in L if e[6] is not None and e[2] != 0]
    seg = round(sum(1 for e in L2 if e[6] * e[2] > 0) / len(L2) * 100) if L2 else None
    G = [e for e in L2 if e[5] >= 3]
    segG = round(sum(1 for e in G if e[6] * e[2] > 0) / len(G) * 100) if len(G) >= 8 else None
    return forte, seg, segG, len(G)


def statistiche(ev):
    """[{n, casi, r1 (mediana |r1|), x (mediana), forte, seg, segG, nG, dal}] per driver, dal piu' frequente."""
    per = {}
    for e in ev:
        per.setdefault(e[1], []).append(e)
    out = []
    for n, L in sorted(per.items(), key=lambda x: (-len(x[1]), x[0])):
        if len(L) < MIN_CASI:
            continue
        forte, seg, segG, nG = _quote(L)
        out.append({"n": n, "casi": len(L), "r1": round(st.median(abs(e[2]) for e in L), 3),
                    "x": round(st.median(e[5] for e in L), 1), "forte": forte, "seg": seg, "segG": segG, "nG": nG,
                    "dal": L[0][0][:4]})
    return out


def controllo(ore, passo=7):
    """Le stesse quote su ore qualsiasi (una candela ogni `passo`): il termine di paragone del caso."""
    T = sorted(ore)
    C = [ore[t][3] for t in T]
    L = []
    for k in range(1, len(T), passo):
        if T[k] < T[0] + GIORNI_TIP * 86400 or T[k] - T[k - 1] > 2 * ORA:
            continue
        tip = _tip(T, C, k)
        if not tip:
            continue
        r1 = (C[k] / C[k - 1] - 1) * 100
        c24 = _dopo(T, C, k, 23)
        L.append([None, None, r1, None, None, abs(r1) / (tip * 100), (c24 / C[k] - 1) * 100 if c24 else None])
    forte, seg, segG, _ = _quote(L)
    return {"forte": forte, "seg": seg, "segG": segG}


def valute(strumento):
    """Valute degli annunci che contano: quelle di perche.valute() piu' SEMPRE gli annunci USA (NFP, CPI e Fed muovono
    tutti i mercati, anche i cambi senza dollaro: qui si studia quanto, quindi si misurano ovunque)."""
    return perche.valute(strumento) | {"USD"}


# --------------------------------------------------------------------------- v8.87 ESITO LETTO DAL PREZZO
# Richiesta di Ya (23/11/2026): per ogni notizia, in base all'ESITO, come si e' comportato ogni mercato.
# Senza il dato atteso (consenso) l'esito si legge dal prezzo: come ha reagito la VALUTA della notizia nella prima ora.
#   forza della valuta = media, su tutte le coppie di valute dell'archivio che la contengono, della mossa della prima ora
#   in "volte un'ora normale" con il segno della valuta (+ se e' la prima valuta della coppia, - se e' la seconda);
#   esito +1 (valuta forte) se la forza e' almeno SOGLIA, -1 (debole) se e' al massimo -SOGLIA, 0 (in linea) altrimenti.
# Per una coppia di valute la sua stessa mossa non entra nel conto (niente cerchio: EUR/USD non "spiega" se stesso).
# Poi, per ogni strumento e ogni driver: con esito forte e con esito debole, mossa mediana della prima ora e delle 24 ore
# e quante volte e' salito. E' la "formula" per famiglia (cambi, metalli, indici, ETF, crypto).
SOGLIA = 1.5            # forza minima della valuta (volte un'ora normale) per dire "forte" o "debole"
MIN_COPPIE = 3          # coppie minime per leggere la forza della valuta
MIN_ESITO = 8           # casi minimi per mostrare la reazione di uno strumento a un esito
VAL = ("EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD", "USD")


def _coppia(sym):
    """'EURUSD.FOREX' -> ('EUR', 'USD'); None per tutto il resto (metalli compresi)."""
    b = sym.split(".")[0]
    return (b[:3], b[3:]) if sym.endswith(".FOREX") and len(b) == 6 and b[:3] in VAL and b[3:] in VAL else None


def prepara(sym, nome, ore, strumento=None):
    """Primo passo (un simbolo alla volta, poi le candele si liberano): reazioni e controllo. None se poche notizie."""
    k = strumento or sym.split(".")[0]
    ev = reazioni(ore, valute(k))
    if len(ev) < MIN_CASI:
        return None
    return {"s": sym, "n": nome, "ev": ev, "ctrl": controllo(ore)}


def _z(e):
    return e[5] if e[2] >= 0 else -e[5]                     # mossa con segno, in volte un'ora normale


def esiti(dati, valuta_di):
    """{(istante, driver): (somma, numero, {simbolo: contributo})} = forza della valuta della notizia."""
    F = {}
    for d in dati:
        cp = _coppia(d["s"])
        if not cp:
            continue
        for e in d["ev"]:
            v = valuta_di.get(e[1])
            if v not in cp:
                continue
            c = _z(e) * (1 if cp[0] == v else -1)
            k = (e[0], e[1])
            s, n, per = F.get(k, (0.0, 0, {}))
            per[d["s"]] = c
            F[k] = (s + c, n + 1, per)
    return F


def esito(F, k, sym):
    """+1 / -1 / 0 per la notizia k vista dallo strumento sym (senza la sua stessa mossa); None se non si legge."""
    if k not in F:
        return None
    s, n, per = F[k]
    if sym in per:
        s, n = s - per[sym], n - 1
    if n < MIN_COPPIE:
        return None
    f = s / n
    return 1 if f >= SOGLIA else -1 if f <= -SOGLIA else 0


def _reaz(L, i):
    v = [e[i] for e in L if e[i] is not None]
    if not v:
        return None, None
    return round(st.median(v), 3), round(sum(1 for x in v if x > 0) / len(v) * 100)


def per_esito(ev):
    """{driver: {"+": [n, r1 mediana, % su nella 1a ora, r24 mediana, % su a 24 ore], "-": [...]}} (solo con MIN_ESITO casi)."""
    out = {}
    for d in sorted({e[1] for e in ev}):
        for seg, v in (("+", 1), ("-", -1)):
            L = [e for e in ev if e[1] == d and len(e) > 7 and e[7] == v]
            if len(L) < MIN_ESITO:
                continue
            m1, p1 = _reaz(L, 2)
            m24, p24 = _reaz(L, 4)
            out.setdefault(d, {})[seg] = [len(L), m1, p1, m24, p24]
    return out


# v9.334 (Ya, 10/12/2026: "dollaro rafforzato o debole dopo l'esito di una notizia, motore deterministico") REAZIONE
#   DELLA VALUTA A 60 MINUTI: media della mossa della prima ora della valuta contro le principali (segno: + = valuta
#   piu' forte) e media delle "volte il normale" delle stesse coppie. Serve almeno 4 coppie su 6 per notizia.
PANIERE = {"USD": [("EURUSD.FOREX", -1), ("GBPUSD.FOREX", -1), ("AUDUSD.FOREX", -1),
                   ("USDJPY.FOREX", 1), ("USDCHF.FOREX", 1), ("USDCAD.FOREX", 1)],
           "EUR": [("EURUSD.FOREX", 1), ("EURJPY.FOREX", 1), ("EURGBP.FOREX", 1),
                   ("EURCHF.FOREX", 1), ("EURCAD.FOREX", 1), ("EURAUD.FOREX", 1)]}
MERCATI_OGGI = ("EURUSD.FOREX", "GLD.US", "SPY.US", "BTC-USD.CC")   # v9.340 card dell'esito: reazione di oggi
GIORNI_VALUTE = 90                                            # nel file solo le notizie degli ultimi 90 giorni (leggero)


def valute_60(dati, cart, adesso=None):
    """Scrive impatto/valute.json = {"agg", "USD": {"utc|driver": [mossa %, volte il normale, coppie]}, "EUR": {...}}."""
    adesso = adesso or datetime.now(timezone.utc)
    da = (adesso - timedelta(days=GIORNI_VALUTE)).strftime("%Y-%m-%dT%H:%MZ")
    per_sim = {d["s"]: {(e[0], e[1]): e for e in d["ev"] if e[0] >= da} for d in dati}
    out = {"agg": adesso.strftime("%Y-%m-%dT%H:%MZ")}
    for val, coppie in PANIERE.items():
        chiavi = set().union(*[set(per_sim.get(s, {})) for s, _ in coppie])
        res = {}
        for k in sorted(chiavi):
            L = [(seg * per_sim[s][k][2], per_sim[s][k][5]) for s, seg in coppie
                 if k in per_sim.get(s, {}) and per_sim[s][k][2] is not None and per_sim[s][k][5] is not None]
            if len(L) >= 4:
                res[k[0] + "|" + k[1]] = [round(sum(a for a, _ in L) / len(L), 3), round(sum(b for _, b in L) / len(L), 2), len(L)]
        out[val] = res
        log.info("impatto: reazione %s a 60 minuti per %d notizie", val, len(res))
    # v9.340 reazione a 60 minuti di oggi dei mercati della card dell'esito: {"utc|notizia": {simbolo: [mossa %, volte]}}
    mk = {}
    for s in MERCATI_OGGI:
        for k, e in per_sim.get(s, {}).items():
            if e[2] is not None:
                mk.setdefault(k[0] + "|" + k[1], {})[s] = [round(e[2], 3), e[5]]
    out["mk"] = mk
    with open(os.path.join(cart, "valute.json"), "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    return out


def chiudi(dati, uscita, annunci=None):
    """Secondo passo: esiti, statistiche, file per simbolo e indice. dati = lista di prepara() (None ignorati)."""
    dati = [d for d in dati if d]
    valuta_di = {n: v for _, n, v in (perche.annunci(tutte=True) if annunci is None else annunci)}
    F = esiti(dati, valuta_di)
    cart = os.path.join(uscita, "impatto")
    os.makedirs(cart, exist_ok=True)
    righe = []
    for d in dati:
        for e in d["ev"]:
            del e[7:]
            e.append(esito(F, (e[0], e[1]), d["s"]))
        stt, es = statistiche(d["ev"]), per_esito(d["ev"])
        with open(os.path.join(cart, d["s"].replace("/", "_") + ".json"), "w") as fh:
            json.dump({"s": d["s"], "n": d["n"], "ev": d["ev"], "st": stt, "es": es, "ctrl": d["ctrl"]},
                      fh, separators=(",", ":"))
        righe.append({"s": d["s"], "n": d["n"], "c": len(d["ev"]), "al": d["ev"][-1][0][:10],   # ultima notizia misurata
                      "m": {x["n"]: [x["casi"], x["x"], x["r1"], (es.get(x["n"]) or {}).get("+"),
                                     (es.get(x["n"]) or {}).get("-")] for x in stt}})
    try:                                                      # v9.334 reazione della valuta (dollaro, euro) a 60 minuti
        valute_60(dati, cart)
    except Exception as e:
        log.warning("impatto: reazione delle valute non scritta (%s: %s)", type(e).__name__, e)
    try:                                                      # v9.340 cosa hanno fatto i mercati le altre volte (esito)
        from . import sorprese
        sorprese.scrivi(dati, cart, uscita)
    except Exception as e:
        log.warning("impatto: sorprese non scritte (%s: %s)", type(e).__name__, e)
    usati = {e[1] for d in dati for e in d["ev"]}             # tutti i driver del registro (anche con pochi casi)
    with open(os.path.join(cart, "indice.json"), "w") as fh:
        json.dump({"agg": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "soglia": SOGLIA,
                   "val": {n: v for n, v in valuta_di.items() if n in usati}, "sim": righe}, fh, separators=(",", ":"))
    return righe


if __name__ == "__main__":
    from . import orari
    sym = sys.argv[2]
    o = orari.utc_vero(sym, orari.leggi(orari.nome_file(sys.argv[1], sym)))
    ev = reazioni(o, valute(sym.split(".")[0]))
    print(len(ev), "notizie; ultime:", ev[-3:])
    for d in statistiche(ev):
        print(d)
    print("controllo", controllo(o))

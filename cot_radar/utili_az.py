# -*- coding: utf-8 -*-
"""
utili_az.py - v9.90 UTILI RISPETTO ALLE ATTESE e SENTIMENT DELLE NOTIZIE per i titoli coperti da EODHD.

PERCHE' (Ya, 29/11/2026: integrare nel terminale tutto quello che il piano EODHD offre): la scheda del titolo ha gia'
i conti trimestrali dalla SEC (fondamentali.py) ma non dice se l'utile per azione e' uscito SOPRA o SOTTO quanto gli
analisti si aspettavano, che e' cio' che muove il titolo il giorno dei conti. EODHD lo da' (calendar/earnings:
estimate / actual / percent) insieme alla data dei PROSSIMI conti con la stima. Dallo stesso giro arriva anche il
SENTIMENT giornaliero delle notizie (sentiments: tono medio da -1 a +1 e numero di articoli).

FLUSSO (gira con il workflow delle azioni, dopo notizie e insider):
  1. utili: calendar/earnings a blocchi di BLOCCO simboli, da 2 anni fa a 4 mesi avanti -> per ogni titolo le ultime
     ULTIMI uscite (data, periodo, stima, effettivo, sorpresa %) e la prossima (data, prima/dopo l'apertura, stima);
  2. sentiment: sentiments a blocchi di BLOCCO simboli, ultimi GIORNI_SENT giorni -> [[data, tono, articoli]];
  3. scrive pubblico/utili/<TICKER>.json = {"t", "v", "agg", "u": [...], "p": {...} | null, "s": [...]}.
Un file si rifa' al massimo ogni RIFAI_ORE ore; se EODHD non risponde resta quello di prima (mai bloccante).
CHIAVE: solo EODHD_API_KEY dai Secrets (eodhd.py non la scrive mai nei log).
"""
import os
from datetime import date, datetime, timedelta, timezone

from . import azioni as A
from . import eodhd
from .log import log

VERSIONE = 1
BLOCCO = 40                    # simboli per richiesta
ULTIMI = 20                    # v9.301 ultime 20 uscite (5 anni): lo studio dei conti usa quelle dentro i prezzi giornalieri
GIORNI_SENT = 45
RIFAI_ORE = 20


# v9.301 (Ya, 09/12/2026: "i conti per ogni azienda, dove li fornisce EODHD") il calendario dei conti di EODHD copre
#   anche le borse che per i PREZZI restano a Yahoo (Milano, Londra, Tokyo, Hong Kong, Cina, India). Per i conti si
#   prova sempre il simbolo EODHD: se il piano non li da', il titolo resta senza file (come prima), mai un errore.
BORSE_CONTI = {".MI": "MI", ".L": "LSE", ".T": "TSE", ".HK": "HK", ".SS": "SHG", ".SZ": "SHE", ".NS": "NSE", ".BO": "BSE"}


# v9.425 (Ya, 16/12/2026: "JBL e' uscita oggi, il terminale ha inviato un alert?") dal 09/12 i conti delle azioni USA
#   non si aggiornavano piu': con 5 anni di storico (v9.301) la richiesta per 40 titoli USA veniva rifiutata e TUTTI i
#   blocchi USA restavano ai file dell'08/12 (le borse estere, con meno dati, passavano). Ora un blocco rifiutato si
#   rifa' a pezzi da PEZZO titoli; se anche il pezzo viene rifiutato, si chiedono 2 anni (come prima della v9.301).
#   Mai bloccante: un pezzo che fallisce del tutto resta al file di prima. I conteggi finiscono nel registro del giro.
PEZZO = 8


def calendario(gruppo, oggi, get=None):
    """calendar/earnings per un blocco di simboli -> {"earnings": [...]} oppure None se non arriva nulla."""
    get = get or eodhd.get
    fino = (oggi + timedelta(days=120)).isoformat()
    def chiedi(simboli, giorni):
        return get("calendar/earnings", {"symbols": ",".join(simboli), "from": (oggi - timedelta(days=giorni)).isoformat(),
                                         "to": fino}, timeout=60, tentativi=2)
    cal = chiedi(gruppo, 1825)
    if isinstance(cal, dict):
        return cal
    righe, ok, ridotti = [], 0, 0
    for i in range(0, len(gruppo), PEZZO):
        pezzo = gruppo[i:i + PEZZO]
        c = chiedi(pezzo, 1825)
        if not isinstance(c, dict):
            c = chiedi(pezzo, 730)
            ridotti += isinstance(c, dict)
        if isinstance(c, dict):
            ok += 1
            righe += c.get("earnings") or []
    log.warning("utili: blocco da %d rifiutato, rifatto a pezzi da %d: %d pezzi arrivati (%d con 2 anni)",
                len(gruppo), PEZZO, ok, ridotti)
    return {"earnings": righe} if ok else None


def simbolo_conti(t):
    """Ticker Yahoo -> simbolo EODHD per il calendario dei conti (prima quello dei prezzi, poi le borse solo-Yahoo)."""
    sym = eodhd.simbolo(t)
    if sym:
        return sym
    for suf, borsa in BORSE_CONTI.items():
        if t.endswith(suf):
            return t[: -len(suf)] + "." + borsa
    return None


def _num(v):
    try:
        x = float(v)
        return None if x != x else x
    except (TypeError, ValueError):
        return None


def utili(righe, oggi):
    """Righe di calendar/earnings di UN titolo -> (ultime uscite, prossima). Sorpresa in % sulla stima (se la stima e'
    quasi zero la % non ha senso e resta vuota)."""
    passate, future = [], []
    for r in righe or []:
        d = str(r.get("report_date") or "")[:10]
        if len(d) != 10:
            continue
        st, ef = _num(r.get("estimate")), _num(r.get("actual"))
        x = {"d": d, "per": str(r.get("date") or "")[:10], "st": st, "ef": ef,
             "quando": {"BeforeMarket": "prima", "AfterMarket": "dopo"}.get(str(r.get("before_after_market") or ""), "")}
        if d > oggi.isoformat() or ef is None:
            if d >= oggi.isoformat():
                future.append(x)
            continue
        x["sorp"] = round((ef - st) / abs(st) * 100, 1) if st is not None and abs(st) >= 0.01 else None
        passate.append(x)
    passate.sort(key=lambda x: x["d"], reverse=True)
    future.sort(key=lambda x: x["d"])
    return passate[:ULTIMI], (future[0] if future else None)


def sentiment(righe):
    """[{"date", "normalized", "count"}] -> [[data, tono arrotondato, articoli]] in ordine di data."""
    out = []
    for r in righe or []:
        n = _num(r.get("normalized"))
        if n is None or not r.get("date"):
            continue
        out.append([str(r["date"])[:10], round(n, 3), int(_num(r.get("count")) or 0)])
    return sorted(out)


def aggiorna(cartella, el=None, oggi=None):
    """Aggiorna pubblico/utili/ per i titoli coperti da EODHD. Restituisce {"aggiornati", "saltati"}."""
    if not eodhd.attivo():
        return {"aggiornati": 0, "saltati": 0}
    oggi = oggi or date.today()
    elenco = el if el is not None else A.elenco()
    titoli = [x["t"] if isinstance(x, dict) else x for x in elenco]
    adesso = datetime.now(timezone.utc)
    da_fare, saltati = {}, 0
    for t in titoli:
        sym = simbolo_conti(t)
        if not sym or sym.endswith((".CC", ".INDX", ".FOREX")):
            continue
        vecchio = A._leggi(os.path.join(cartella, "pubblico", "utili", A._nome_file(t) + ".json")) or {}
        try:
            fresco = adesso - datetime.fromisoformat(vecchio.get("agg", "")) < timedelta(hours=RIFAI_ORE)
        except ValueError:
            fresco = False
        if fresco and vecchio.get("v") == VERSIONE:
            saltati += 1
            continue
        da_fare[sym] = t
    fatti, simboli = 0, list(da_fare)
    for i in range(0, len(simboli), BLOCCO):
        gruppo = simboli[i:i + BLOCCO]
        from .config import EODHD_COMPLETO       # v9.143 piano senza calendario utili: niente chiamata
        cal = None if not EODHD_COMPLETO else calendario(gruppo, oggi)
        sen = eodhd.get("sentiments", {"s": ",".join(gruppo), "from": (oggi - timedelta(days=GIORNI_SENT)).isoformat(),
                                       "to": oggi.isoformat()}, timeout=60, tentativi=2)
        if not isinstance(cal, dict) and not isinstance(sen, dict):
            log.warning("utili/sentiment: EODHD non risponde (blocco %d): restano i file di prima", i // BLOCCO)
            continue
        per_sym = {}
        for r in (cal or {}).get("earnings", []) if isinstance(cal, dict) else []:
            per_sym.setdefault(str(r.get("code") or ""), []).append(r)
        sen = {str(k).upper(): v for k, v in (sen or {}).items()} if isinstance(sen, dict) else {}
        for sym in gruppo:
            u, p = utili(per_sym.get(sym, []), oggi)
            if not isinstance(cal, dict):             # v9.143 calendario non arrivato: utili e prossima uscita del file di prima
                prima = A._leggi(os.path.join(cartella, "pubblico", "utili", A._nome_file(da_fare[sym]) + ".json")) or {}
                u, p = prima.get("u") or [], prima.get("p")
            s = sentiment(sen.get(sym.upper()))
            if not u and not p and not s:
                continue
            A._scrivi(os.path.join(cartella, "pubblico", "utili", A._nome_file(da_fare[sym]) + ".json"),
                      {"t": da_fare[sym], "v": VERSIONE, "agg": adesso.isoformat(timespec="minutes"), "u": u, "p": p, "s": s})
            fatti += 1
    log.warning("utili e sentiment dei titoli: %d aggiornati, %d gia' freschi", fatti, saltati)
    return {"aggiornati": fatti, "saltati": saltati}

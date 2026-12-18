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
    # v9.428 conti delle azioni USA dal calendario pubblico del Nasdaq (il calendario EODHD non e' nel piano):
    #   gira sempre, anche senza chiave EODHD, ed e' mai bloccante
    try:
        nasdaq(cartella, el=el, oggi=oggi)
    except Exception:
        import traceback
        log.error("conti dal Nasdaq non aggiornati:\n%s", traceback.format_exc())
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


# ---------- v9.428 CONTI USA DAL NASDAQ (Ya, 16/12/2026: "quando escono gli esiti arrivano subito, sul grafico e sulle schede;
#   fai in modo che non dipenda da te"). Il calendario dei conti EODHD non e' incluso nel piano (EODHD_COMPLETO = False,
#   risposta 403): dall'08/12 i file pubblico/utili/ delle azioni USA non si aggiornavano piu'. Fonte pubblica senza chiave:
#   https://api.nasdaq.com/api/calendar/earnings?date=AAAA-MM-GG -> per ogni azienda "eps" (effettivo, dopo l'uscita),
#   "epsForecast" (stima), "time" (prima dell'apertura / dopo la chiusura), "fiscalQuarterEnding" ("Nov/2026").
#   A ogni giro: gli ultimi INDIETRO giorni (esiti) e i prossimi AVANTI giorni (prossima data con la stima), una lettura per
#   giorno, pausa breve. Solo azioni USA (simbolo senza suffisso). Si fonde con il file esistente (stessa data = si aggiorna).
#   Gli esiti del giorno arrivano anche ogni 10 minuti dalla funzione allerte-mercato (agenda e grafico, public.conti_esiti).
INDIETRO, AVANTI, PAUSA_NQ = 10, 100, 0.25
_MESI_EN = {m: i + 1 for i, m in enumerate(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])}


def _usd(v):
    """'$1.77' -> 1.77, '($0.12)' -> -0.12, 'N/A' o vuoto -> None."""
    x = str(v or "").replace("$", "").replace(",", "").strip()
    if not x or x.upper() == "N/A":
        return None
    neg = x.startswith("(") and x.endswith(")")
    try:
        n = float(x.strip("()"))
    except ValueError:
        return None
    return -n if neg else n


def _fine_trimestre(fq):
    """'Nov/2026' -> '2026-11-30' (ultimo giorno del mese: e' il periodo dei conti)."""
    try:
        m, a = str(fq).split("/")
        m, a = _MESI_EN[m[:3]], int(a)
    except (ValueError, KeyError):
        return ""
    return (date(a + (m == 12), m % 12 + 1, 1) - timedelta(days=1)).isoformat()


def _leggi_nasdaq(giorno):
    """Righe del calendario Nasdaq di un giorno ([] se non risponde)."""
    import json
    import urllib.request
    req = urllib.request.Request(f"https://api.nasdaq.com/api/calendar/earnings?date={giorno}",
                                 headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        j = json.load(r)
    return ((j or {}).get("data") or {}).get("rows") or []


# v9.467 (Ya, 18/12/2026: "conti fermi dal 16, gravissimo") dal 16/12 sera api.nasdaq.com non risponde ai server di
#   GitHub (timeout su ogni giorno: i giri Azioni duravano un'ora in piu' e non scrivevano nulla). Risponde invece a
#   Supabase: la funzione "conti-nasdaq" (supabase/functions/conti-nasdaq) legge tutti i giorni in una sola chiamata.
#   Prima strada = il ponte Supabase; i giorni che il ponte non ha letto si provano direttamente (strada di prima).
PONTE_NQ = "https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/conti-nasdaq?dal={}&al={}"


def _ponte_nasdaq(dal, al, timeout=120):
    """{giorno: [righe come le da' il Nasdaq]} dal ponte Supabase ({} se non risponde)."""
    import json
    import urllib.request
    try:
        req = urllib.request.Request(PONTE_NQ.format(dal, al), headers={"User-Agent": "EdgeValor"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            j = json.load(r)
    except Exception as e:
        log.warning("conti Nasdaq: ponte Supabase non risponde (%s): si prova la strada diretta", type(e).__name__)
        return {}
    giorni = {g: [{"symbol": x[0], "eps": x[1], "epsForecast": x[2], "time": x[3], "fiscalQuarterEnding": x[4]}
                  for x in righe if len(x) >= 5] for g, righe in ((j or {}).get("giorni") or {}).items()}
    log.warning("conti Nasdaq: ponte Supabase %d giorni letti, %s non letti", len(giorni), (j or {}).get("ko"))
    return giorni


def nasdaq(cartella, el=None, oggi=None, leggi=None, pausa=PAUSA_NQ):
    """Aggiorna pubblico/utili/<T>.json delle azioni USA con esiti e prossime date dal Nasdaq. -> {"esiti", "prossimi", "file", "giorni_ko"}."""
    import time
    oggi = oggi or date.today()
    if leggi is None:                                # v9.467 prima il ponte Supabase, poi la strada diretta giorno per giorno
        ponte = _ponte_nasdaq((oggi - timedelta(days=INDIETRO)).isoformat(), (oggi + timedelta(days=AVANTI)).isoformat())
        leggi = lambda g: ponte[g] if g in ponte else _leggi_nasdaq(g)
        if ponte:
            pausa = 0                                # niente pause: i giorni sono gia' tutti in memoria
    elenco = el if el is not None else A.elenco()
    usa = {(x["t"] if isinstance(x, dict) else x) for x in elenco}
    usa = {t for t in usa if t and "." not in t and "=" not in t and "^" not in t}
    passati, futuri, ko = {}, {}, 0
    for k in range(-INDIETRO, AVANTI + 1):
        g = (oggi + timedelta(days=k)).isoformat()
        try:
            righe = leggi(g)
        except Exception as e:                       # un giorno che non risponde non ferma gli altri
            ko += 1
            log.warning("conti Nasdaq: %s non letto (%s)", g, type(e).__name__)
            righe = []
            if ko >= 5 and ko == k + INDIETRO + 1:   # v9.467 i primi 5 giorni tutti falliti: il Nasdaq non risponde, inutile
                log.error("conti Nasdaq: nessuna risposta dopo 5 giorni, giro dei conti interrotto")   # aspettare 50 min
                ko = INDIETRO + AVANTI + 1
                break
        for r in righe:
            t = str(r.get("symbol") or "").replace("/", "-").upper()
            if t not in usa:
                continue
            st, ef = _usd(r.get("epsForecast")), _usd(r.get("eps"))
            x = {"d": g, "per": _fine_trimestre(r.get("fiscalQuarterEnding")), "st": st, "ef": ef,
                 "quando": {"time-pre-market": "prima", "time-after-hours": "dopo"}.get(str(r.get("time") or ""), "")}
            if ef is not None and g <= oggi.isoformat():
                x["sorp"] = round((ef - st) / abs(st) * 100, 1) if st is not None and abs(st) >= 0.01 else None
                passati.setdefault(t, {})[g] = x
            elif g >= oggi.isoformat() and t not in futuri:
                futuri[t] = x                        # il primo giorno futuro (o di oggi senza esito) = prossimi conti
        if pausa:
            time.sleep(pausa)
    adesso = datetime.now(timezone.utc).isoformat(timespec="minutes")
    scritti = 0
    for t in set(passati) | set(futuri):
        f = os.path.join(cartella, "pubblico", "utili", A._nome_file(t) + ".json")
        v = A._leggi(f) or {"t": t, "v": VERSIONE, "u": [], "p": None, "s": []}
        u = {o["d"]: o for o in (v.get("u") or []) if o.get("d")}
        for d, x in (passati.get(t) or {}).items():
            vecchio = u.get(d) or {}
            u[d] = {**vecchio, **{k2: v2 for k2, v2 in x.items() if v2 not in (None, "")}}
        p = futuri.get(t) or v.get("p")
        if p and (p.get("d", "") < oggi.isoformat() or p.get("d") in (passati.get(t) or {})):
            p = None                                 # data passata o conti gia' usciti: niente "prossimi"
        v.update({"t": t, "v": VERSIONE, "agg": adesso, "u": sorted(u.values(), key=lambda o: o["d"], reverse=True)[:ULTIMI], "p": p})
        A._scrivi(f, v)
        scritti += 1
    out = {"esiti": sum(len(x) for x in passati.values()), "prossimi": len(futuri), "file": scritti, "giorni_ko": ko}
    log.warning("conti Nasdaq: %s", out)
    if ko > (INDIETRO + AVANTI) // 2:
        log.error("conti Nasdaq: %d giorni su %d non letti", ko, INDIETRO + AVANTI + 1)
    return out

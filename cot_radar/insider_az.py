# -*- coding: utf-8 -*-
"""
insider_az.py - v9.89 ACQUISTI E VENDITE DEGLI INSIDER (dirigenti, consiglieri, grandi azionisti) per ogni titolo USA.

PERCHE' (Ya, 29/11/2026: "includi gli insider"): l'inventario del piano EODHD (strumenti/prova_eodhd3.py, 29/11)
mostra che l'endpoint insider-transactions ora risponde (il 12/11 no). Sono i moduli Form 4 depositati alla SEC:
chi dentro l'azienda compra o vende le proprie azioni. Gli ACQUISTI sul mercato aperto sono il segnale piu' letto
(un dirigente compra con soldi suoi); le vendite sono piu' frequenti e spesso programmate (tasse, piani 10b5-1).

FLUSSO (come notizie_az.py, gira con il workflow delle azioni):
  1. per ogni titolo USA dell'elenco con il file vecchio di oltre RIFAI_ORE ore: insider-transactions degli ultimi
     GIORNI giorni (una chiamata per titolo, al massimo TEMPO_MAX secondi per giro: gli altri al giro dopo);
  2. tiene solo acquisti (codice P) e vendite (codice S) sul mercato: niente premi in azioni, opzioni, regali;
  3. scrive pubblico/insider/<TICKER>.json = {"t", "v", "agg", "r": riepilogo 90 e 180 giorni, "u": ultime operazioni}.
Se EODHD non risponde resta il file di prima. Titoli non USA: niente file (la scheda non mostra il riquadro).
CHIAVE: solo EODHD_API_KEY dai Secrets (eodhd.py non la scrive mai nei log).
"""
import os
import re
import time
from datetime import date, datetime, timedelta, timezone

from . import azioni as A
from . import eodhd
from .log import log

VERSIONE = 4                  # v2: ruoli in italiano; v3: vicepresidenti e sigle; v4: quota venduta, link SEC, anno intero
GIORNI = 365                  # finestra scaricata (il riepilogo usa 90 e 180 giorni, l'elenco le ultime ULTIME)
ULTIME = 8
RIFAI_ORE = 20
TEMPO_MAX = 480
TIPI = {"P": "acquisto", "S": "vendita"}


def _num(v):
    try:
        x = float(v)
        return None if x != x else x
    except (TypeError, ValueError):
        return None


# v9.92 regole in ordine di priorita' (la prima che combacia vince). Prima della v9.92 "Vice President" e "EVP"
# diventavano "Presidente" (630 righe su 517 titoli): ora i vicepresidenti hanno la loro voce e le sigle (CFO, GC...) contano.
RUOLI = [
    (r"chief executive|\bceo\b", "CEO"),
    (r"chief financial|\bcfo\b", "CFO"),
    (r"chief operating|\bcoo\b", "COO"),
    (r"chief tech|\bcto\b", "CTO"),
    (r"chief information|\bcio\b", "Responsabile informatico"),
    (r"general counsel|chief legal|\bgc\b", "Responsabile legale"),
    (r"chief accounting|chief accting|\bcao\b|controller|comptroller", "Responsabile contabile"),
    (r"human resources|\bchro\b|chief people", "Responsabile del personale"),
    (r"\bchair", "Presidente del consiglio"),
    (r"vice president|\b[es]?vp\b|exec vp", "Vicepresidente"),
    (r"\bpres(ident)?\b|\bpres\.", "Presidente"),
    (r"10%|ten ?percent", "Azionista oltre il 10%"),
    (r"director", "Consigliere"),
    (r"officer|\bofc?r\b|manager|head\b|secretary|treasurer", "Dirigente"),
]


def ruolo(titolo, relazione):
    """'Chief Executive Officer' -> 'CEO'; 'SVP, GC and ...' -> 'Responsabile legale'; 'Senior Vice President' ->
    'Vicepresidente'; 'See Remarks' (vuoto di fatto) -> la relazione ('Director' -> 'Consigliere').
    Un titolo che non combacia con nessuna regola diventa 'Dirigente' (mai testo inglese grezzo nella scheda)."""
    for testo in (titolo, relazione):
        t = str(testo or "").strip()
        if not t or "remark" in t.lower():
            continue
        for regola, it in RUOLI:
            if re.search(regola, t.lower()):
                return it
        return "Dirigente"
    return ""


def nome(n):
    """'KHOSROWSHAHI DARA' -> 'Khosrowshahi Dara' (i nomi tutti maiuscoli dei moduli SEC)."""
    n = str(n or "").strip()[:60]
    return n.title() if n.isupper() else n


def pulisci(righe, oggi):
    """Risposta EODHD -> (riepilogo, ultime operazioni). Solo acquisti/vendite sul mercato, valori in dollari."""
    ops = []
    for r in righe or []:
        if not isinstance(r, dict):
            continue
        cod = str(r.get("transactionCode") or "").upper()[:1]
        if cod not in TIPI:
            continue
        d = str(r.get("transactionDate") or r.get("date") or "")[:10]
        q, p = _num(r.get("transactionAmount")), _num(r.get("transactionPrice"))
        if len(d) != 10 or not q:
            continue
        dopo = _num(r.get("postTransactionAmount"))      # azioni rimaste dopo l'operazione (campo verificato 29/11)
        # v4: quota della partecipazione venduta (vendita) o aggiunta (acquisto), in % di quanto aveva PRIMA
        prima = (dopo + abs(q)) if cod == "S" and dopo is not None else (dopo - abs(q)) if dopo is not None else None
        quota = round(abs(q) / prima * 100, 1) if prima and prima > 0 else None
        link = str(r.get("link") or "")
        ops.append({"d": d, "tipo": cod, "nome": nome(r.get("ownerName")),
                    "ruolo": ruolo(r.get("ownerTitle"), r.get("ownerRelationship")),
                    "az": round(abs(q)), "px": round(p, 2) if p else None,
                    "val": round(abs(q) * p) if p else None, "quota": quota,
                    "link": link if link.startswith("https://www.sec.gov/") else None})   # solo link ufficiali SEC
    ops.sort(key=lambda o: o["d"], reverse=True)
    rie = {}
    for g in (90, 180, 365):                             # v4: anche l'anno intero, per il confronto "rispetto al solito"
        da = (oggi - timedelta(days=g)).isoformat()
        x = [o for o in ops if o["d"] >= da]
        acq, ven = [o for o in x if o["tipo"] == "P"], [o for o in x if o["tipo"] == "S"]
        rie[str(g)] = {"acq": len(acq), "ven": len(ven), "v_acq": sum(o["val"] or 0 for o in acq),
                       "v_ven": sum(o["val"] or 0 for o in ven), "chi_acq": len({o["nome"] for o in acq}),
                       "chi_ven": len({o["nome"] for o in ven})}
    return rie, ops[:ULTIME]


def aggiorna(cartella, el=None, oggi=None):
    """Aggiorna pubblico/insider/ per i titoli USA. Restituisce {"aggiornati", "saltati"}."""
    from .config import EODHD_COMPLETO
    if not EODHD_COMPLETO:                            # v9.144 piano senza insider: stessi dati dai moduli Form 4 della SEC
        from . import insider_sec
        return insider_sec.aggiorna(cartella, el=el, oggi=oggi)
    if not eodhd.attivo():
        return {"aggiornati": 0, "saltati": 0}
    oggi = oggi or date.today()
    elenco = el if el is not None else A.elenco()
    titoli = [x["t"] if isinstance(x, dict) else x for x in elenco]
    adesso, inizio, fatti, saltati = datetime.now(timezone.utc), time.time(), 0, 0
    for t in titoli:
        sym = eodhd.simbolo(t)
        if not sym or not sym.endswith(".US"):        # i moduli Form 4 esistono solo per i titoli USA
            continue
        f = os.path.join(cartella, "pubblico", "insider", A._nome_file(t) + ".json")
        vecchio = A._leggi(f) or {}
        try:
            fresco = adesso - datetime.fromisoformat(vecchio.get("agg", "")) < timedelta(hours=RIFAI_ORE)
        except ValueError:
            fresco = False
        if fresco and vecchio.get("v") == VERSIONE:
            saltati += 1
            continue
        if time.time() - inizio > TEMPO_MAX:
            log.warning("insider: tempo massimo raggiunto, gli altri titoli al prossimo giro")
            break
        js = eodhd.get("insider-transactions", {"code": sym, "from": (oggi - timedelta(days=GIORNI)).isoformat(),
                                                "limit": 500}, timeout=30, tentativi=2)
        if not isinstance(js, list):                     # EODHD non risponde: resta il file di prima
            continue
        rie, ult = pulisci(js, oggi)
        A._scrivi(f, {"t": t, "v": VERSIONE, "agg": adesso.isoformat(timespec="minutes"), "r": rie, "u": ult})
        fatti += 1
    log.warning("insider dei titoli: %d aggiornati, %d gia' freschi", fatti, saltati)
    return {"aggiornati": fatti, "saltati": saltati}

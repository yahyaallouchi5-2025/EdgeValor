# -*- coding: utf-8 -*-
"""
elenco_extra.py - v9.364 TITOLI AGGIUNTI DA SOLI ALL'AZIONARIO (Ya, 12/12/2026: "nelle schede dei grandi investitori vedo
aziende non cliccabili: sono quotate, hanno un grafico, le integriamo, senza forse o ma").

COSA FA
  I portafogli dei grandi investitori (miliardari.py, moduli 13F della SEC) contengono titoli che non sono negli indici
  dell'Azionario (azioni_elenco.csv): azioni USA piu' piccole, societa' estere quotate a New York, ETF. Qui si prendono
  TUTTI i ticker mostrati in quella scheda (posizioni, vendute, mosse recenti, piu' detenuti / comprati / venduti) e
  quelli che mancano entrano nell'elenco dell'Azionario con il listino "grandi" (Grandi investitori): da quel momento
  hanno prezzi, grafico, scheda e conti come gli altri, e nella scheda dei grandi investitori diventano cliccabili.
  Nome, tipo (azione o ETF) e settore vengono dalla stessa fonte dei prezzi dell'Azionario, una volta per ticker.
FILE  <cartella>/elenco_extra.json = {"v", "titoli": {ticker: {"t", "nome", "s", "l": ["grandi"], "tipo", "dal"}},
                                      "no": {ticker: giorno dell'ultimo tentativo fallito}}
REGOLE
  - un titolo aggiunto RESTA (anche se l'investitore lo vende: la sua scheda non deve sparire);
  - un ticker che la fonte non conosce si riprova dopo RIPROVA giorni e intanto resta fuori (mai una scheda vuota);
  - al massimo MAX_GIRO ricerche per giro; mai bloccante: se qualcosa va storto l'elenco resta quello di prima.
SOLO LIBRERIA STANDARD. DEBUG: python -c "from cot_radar import elenco_extra as e; print(e.cerca('EWY'))"
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import date, timedelta

from .log import log

VERSIONE = 1
FILE = "elenco_extra.json"
LISTINO = "grandi"
URL = "https://{h}.finance.yahoo.com/v1/finance/search?q={q}&quotesCount=6&newsCount=0"
HOST = ("query1", "query2")
PAUSA = 0.35
MAX_GIRO = 200
RIPROVA = 14                  # giorni prima di riprovare un ticker non trovato
TICKER_OK = re.compile(r"^[A-Z][A-Z0-9]{0,5}(-[A-Z])?$")
# settore della fonte -> settore dell'Azionario (azioni.SETTORI). ETF e settori non previsti: "ETF" / "altro"
SETTORI = {"Technology": "tech", "Communication Services": "tlc", "Consumer Cyclical": "cdis", "Consumer Defensive": "cstap",
           "Healthcare": "salute", "Financial Services": "fin", "Industrials": "ind", "Basic Materials": "mat",
           "Energy": "ener", "Utilities": "util", "Real Estate": "imm"}


def _leggi(cartella):
    try:
        with open(os.path.join(cartella, FILE), encoding="utf-8") as f:
            d = json.load(f)
        if isinstance(d, dict) and isinstance(d.get("titoli"), dict):
            d.setdefault("no", {})
            return d
    except (OSError, ValueError):
        pass
    return {"v": VERSIONE, "titoli": {}, "no": {}}


def titoli(cartella):
    """[{t, nome, s, l}] da aggiungere all'elenco dell'Azionario (azioni.elenco). [] se il file non c'e'."""
    return [{"t": x["t"], "nome": x["nome"], "s": x["s"], "l": list(x.get("l") or [LISTINO])}
            for x in _leggi(cartella)["titoli"].values() if x.get("t") and x.get("nome")]


def mostrati(cartella):
    """{ticker: nome del 13F} di tutti i titoli mostrati nella scheda dei grandi investitori."""
    try:
        with open(os.path.join(cartella, "pubblico", "miliardari.json"), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return {}
    out = {}

    def metti(x):
        t = str((x or {}).get("t") or "").upper().replace(".", "-").replace("/", "-")
        if TICKER_OK.match(t):
            out.setdefault(t, x.get("nome") or t)
    for s in d.get("investitori") or []:
        for k in ("pos", "vendute", "mosse"):
            for x in s.get(k) or []:
                metti(x)
    for k in ("piu_presenti", "piu_comprati", "piu_venduti"):
        for x in d.get(k) or []:
            metti(x)
    return out


def cerca(t, timeout=20, tentativi=2):
    """{"nome", "tipo", "s"} del ticker dalla fonte dei prezzi, oppure None (non trovato o non e' un'azione/ETF USA)."""
    for k in range(tentativi):
        try:
            req = urllib.request.Request(URL.format(h=HOST[k % 2], q=urllib.parse.quote(t)),
                                         headers={"User-Agent": "Mozilla/5.0 (cot-radar/azioni)"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                quotes = json.load(r).get("quotes") or []
            for q in quotes:
                if str(q.get("symbol") or "").upper() == t and q.get("quoteType") in ("EQUITY", "ETF"):
                    etf = q["quoteType"] == "ETF"
                    return {"nome": q.get("longname") or q.get("shortname") or t, "tipo": "etf" if etf else "azione",
                            "s": "ETF" if etf else SETTORI.get(q.get("sector") or "", "altro")}
            return None
        except Exception as e:                           # noqa: BLE001
            log.info("elenco extra: %s tentativo %d fallito (%s)", t, k + 1, type(e).__name__)
            time.sleep(1.5 * (k + 1))
    return False                                         # la fonte non ha risposto: si riprova al giro dopo


def aggiorna(cartella, noti, oggi=None, get=None, pausa=PAUSA):
    """noti = ticker gia' nell'elenco fisso (CSV). Aggiunge al file i titoli mostrati che mancano. -> {aggiunti, totale}."""
    oggi = oggi or date.today()
    get = get or cerca
    d = _leggi(cartella)
    noti = {str(t).upper() for t in noti}
    limite = (oggi - timedelta(days=RIPROVA)).isoformat()
    aggiunti, fatte = [], 0
    for t, nome13f in sorted(mostrati(cartella).items()):
        if t in noti or t in d["titoli"] or d["no"].get(t, "") > limite or fatte >= MAX_GIRO:
            continue
        fatte += 1
        r = get(t)
        if pausa:
            time.sleep(pausa)
        if r is False:
            continue
        if not r:
            d["no"][t] = oggi.isoformat()
            continue
        d["titoli"][t] = {"t": t, "nome": r["nome"], "s": r["s"], "l": [LISTINO], "tipo": r["tipo"], "dal": oggi.isoformat()}
        d["no"].pop(t, None)
        aggiunti.append(t)
    if aggiunti or fatte:
        d["v"] = VERSIONE
        with open(os.path.join(cartella, FILE), "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=0, sort_keys=True)
    log.info("elenco extra: %d titoli dei grandi investitori nell'Azionario, %d aggiunti ora%s, %d non trovati",
             len(d["titoli"]), len(aggiunti), (" (" + ", ".join(aggiunti[:10]) + ")") if aggiunti else "", len(d["no"]))
    try:
        segna(cartella, set(d["no"]))
    except Exception as e:                               # noqa: BLE001  mai bloccante
        log.warning("elenco extra: segno dei titoli non piu' quotati non scritto (%s)", type(e).__name__)
    return {"aggiunti": aggiunti, "totale": len(d["titoli"])}


def segna(cartella, non_trovati):
    """v9.367 nelle righe dei grandi investitori mette "nq": 1 ai titoli che la fonte dei prezzi non ha piu' (societa'
    comprate o tolte dal listino dopo la data del 13F): il sito scrive "non piu' quotata" al posto di una sigla che non
    si apre. Lo toglie se il titolo torna. -> numero di righe segnate."""
    f = os.path.join(cartella, "pubblico", "miliardari.json")
    try:
        with open(f, encoding="utf-8") as fh:
            d = json.load(fh)
    except (OSError, ValueError):
        return 0
    n, cambiato = 0, False

    def riga(x):
        nonlocal n, cambiato
        t = str((x or {}).get("t") or "").upper().replace(".", "-").replace("/", "-")
        if t and t in non_trovati:
            n += 1
            if x.get("nq") != 1:
                x["nq"] = 1
                cambiato = True
        elif isinstance(x, dict) and "nq" in x:
            del x["nq"]
            cambiato = True
    for s in d.get("investitori") or []:
        for k in ("pos", "vendute", "mosse"):
            for x in s.get(k) or []:
                riga(x)
    for k in ("piu_presenti", "piu_comprati", "piu_venduti"):
        for x in d.get(k) or []:
            riga(x)
    if cambiato:
        with open(f, "w", encoding="utf-8") as fh:
            json.dump(d, fh, ensure_ascii=False, separators=(",", ":"))
    log.info("elenco extra: %d righe di titoli non piu' quotati", n)
    return n

# -*- coding: utf-8 -*-
"""
listini_etf.py - v9.370 LISTINI COMPLETI DAI FILE UFFICIALI DEGLI ETF (Ya, 12/12/2026: "bisogna allargare i listini...
dobbiamo avere tutti i dati dei loro panieri, dall'immobiliare ai beni di consumo, come abbiamo fatto con gli Stati
Uniti. Dati affidabili").

PERCHE'
  Nell'Azionario l'Australia aveva 43 titoli (ASX 50) e il Canada 59 (TSX 60): quasi tutti i settori sotto 10 titoli,
  troppo pochi per leggere la salute di un settore nel Quadro economico. Gli indici completi non sono pubblici in forma
  leggibile, ma gli ETF che li replicano pubblicano OGNI GIORNO l'elenco completo dei titoli con il settore (obbligo di
  trasparenza): si legge quel file.

FONTI (Australia e Canada qui sotto; Regno Unito ed Eurozona, v9.371, accanto a FONTI) (verificate il 12/12/2026: 201 titoli Australia, 213 Canada, tutti con il settore; i 43 + 59 titoli che avevamo
  ci sono tutti)
  asx50  -> iShares Core S&P/ASX 200 ETF (IOZ)                       sigla + ".AX"
  tsx60  -> iShares Core S&P/TSX Capped Composite Index ETF (XIC)    sigla + ".TO" (classi e quote: "TECK.B" ->
            "TECK-B.TO", "REI.UN" -> "REI-UN.TO", come le scrive la fonte dei prezzi)
  Gli id dei listini restano quelli di prima (asx50, tsx60): cambia solo il nome mostrato (azioni.LISTINI).

FLUSSO
  aggiorna(cartella): una volta a settimana per listino scarica il file, tiene solo le azioni (niente liquidita' ne'
  future), traduce il settore nei nostri 11 e scrive <cartella>/elenco_listini.json. Controlli prima di scrivere:
  almeno MIN_TITOLI righe e nessun settore sconosciuto; se qualcosa non torna resta l'elenco di prima (mai bloccante).
  titoli(cartella) -> [{t, nome, s, l}] per azioni.elenco() (azioni.carica_extra).
  Un titolo uscito dall'indice esce dall'elenco al download dopo; i titoli del CSV fisso non si toccano mai.

SOLO LIBRERIA STANDARD. DEBUG: python -c "from cot_radar import listini_etf as l; print(len(l.leggi_fonte('asx50')))"
"""
import csv
import io
import json
import os
import re
import urllib.request
from datetime import date, timedelta

from .log import log

FILE = "elenco_listini.json"
VERSIONE = 1
GIORNI = 7                    # ogni listino si riscarica una volta a settimana (gli indici cambiano ogni 3 mesi)
MIN_TITOLI = 150              # sotto questo numero il file non e' quello giusto: resta l'elenco di prima
BLACKROCK = "https://www.blackrock.com/"
ISHARES_US = "https://www.ishares.com/us/products/"
# listino -> {"file": [(indirizzo, suffisso fisso | None = dalla colonna Exchange, vedi BORSE)], "min": titoli minimi}
# v9.371 Regno Unito ed Eurozona (verificati il 12/12/2026: 460 titoli in tutto, 281 nuovi, prezzi presenti per 280).
#   Gli ETF europei di iShares hanno cambiato sito e il loro file non si scarica piu' in modo stabile: si usano gli ETF
#   quotati negli USA sugli stessi mercati, che pubblicano lo stesso tipo di file.
#   gbr = MSCI United Kingdom (grandi e medie, EWU) + MSCI United Kingdom Small Cap (EWUS): Borsa di Londra
#   emu = MSCI Eurozone (EZU): 10 paesi dell'euro, borsa di quotazione dalla colonna Exchange
FONTI = {
    "asx50": {"file": [(BLACKROCK + "au/products/251852/ishares-core-s-p-asx-200-etf/1478358644060.ajax"
                        "?fileType=csv&fileName=IOZ_holdings&dataType=fund", ".AX")], "min": 150},
    "tsx60": {"file": [(BLACKROCK + "ca/investors/en/products/239837/ishares-sptsx-capped-composite-index-etf/"
                        "1464253357814.ajax?fileType=csv&fileName=XIC_holdings&dataType=fund", ".TO")], "min": 150},
    "gbr": {"file": [(ISHARES_US + "239690/ishares-msci-united-kingdom-etf/latest-holdings.csv", None),
                     (ISHARES_US + "239691/ishares-msci-united-kingdom-small-cap-etf/latest-holdings.csv", None)],
            "min": 180},
    "emu": {"file": [(ISHARES_US + "239644/ishares-msci-eurozone-etf/latest-holdings.csv", None)], "min": 150},
}
# borsa scritta nel file -> suffisso della sigla (come la fonte dei prezzi). Le borse non previste si saltano
# (es. titoli dell'Eurozona quotati solo a New York).
BORSE = {"London Stock Exchange": ".L", "Nyse Euronext - Euronext Paris": ".PA", "Xetra": ".DE",
         "Deutsche Boerse Xetra": ".DE", "Euronext Amsterdam": ".AS", "Borsa Italiana": ".MI", "Bolsa De Madrid": ".MC",
         "Nyse Euronext - Euronext Brussels": ".BR", "Nasdaq Omx Helsinki Ltd.": ".HE", "Wiener Boerse Ag": ".VI",
         "Irish Stock Exchange - All Market": ".IR", "Nyse Euronext - Euronext Lisbon": ".LS"}
# settore del file (GICS, in inglese) -> settore dell'Azionario (azioni.SETTORI)
SETTORI = {"Materials": "mat", "Financials": "fin", "Industrials": "ind", "Real Estate": "imm",
           "Consumer Discretionary": "cdis", "Health Care": "salute", "Energy": "ener",
           "Information Technology": "tech", "Communication": "tlc", "Communication Services": "tlc",
           "Consumer Staples": "cstap", "Utilities": "util"}
SIGLA_OK = re.compile(r"^[A-Z0-9]{1,6}(-[A-Z]{1,2})?$")           # dopo _sigla()
MINUSCOLE = {"Of", "And", "The", "De", "Du", "La", "Le"}


def _nome(s):
    """'COMMONWEALTH BANK OF AUSTRALIA' -> 'Commonwealth Bank of Australia' (il nome vero arriva poi dai prezzi)."""
    p = [w.capitalize() if len(w) > 3 or w.capitalize() in MINUSCOLE else w for w in str(s or "").split()]
    return " ".join(w.lower() if i and w in MINUSCOLE else w for i, w in enumerate(p))


def _scarica(url, timeout=60):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (cot-radar/azioni)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8-sig", "replace")


def _sigla(t):
    """Sigla del file -> sigla della fonte dei prezzi, senza suffisso: 'TECK.B' -> 'TECK-B', 'RR.' -> 'RR',
    'BT.A' -> 'BT-A', 'NDA FI' -> 'NDA-FI'."""
    return re.sub(r"[ ./]+", "-", str(t or "").strip().upper().rstrip(".")).strip("-")


def leggi_file(testo, suff=None, minimo=MIN_TITOLI):
    """Testo del file dell'ETF -> {ticker: {t, nome, s}} delle sole azioni. suff = suffisso fisso; None = dalla borsa
    scritta nella riga (BORSE). Solleva ValueError se il file non torna."""
    righe = testo.splitlines()
    i = next((k for k, r in enumerate(righe) if r.startswith("Ticker,")), None)
    if i is None:
        raise ValueError("intestazione non trovata")
    out, ignoti = {}, set()
    for r in csv.DictReader(io.StringIO("\n".join(righe[i:]))):
        if (r.get("Asset Class") or "").strip() != "Equity":
            continue                                      # liquidita', garanzie, future
        sig = _sigla(r.get("Ticker"))
        sf = suff or BORSE.get((r.get("Exchange") or "").strip())
        if not sf or not SIGLA_OK.match(sig):
            continue                                      # borsa non prevista, titolo sospeso o diritto senza sigla
        s = SETTORI.get((r.get("Sector") or "").strip())
        if not s:
            ignoti.add(r.get("Sector"))
            continue
        t = sig + sf
        out[t] = {"t": t, "nome": _nome(r.get("Name")), "s": s}
    if ignoti:
        raise ValueError("settori sconosciuti: %s" % sorted(str(x) for x in ignoti))
    if len(out) < minimo:
        raise ValueError("solo %d titoli" % len(out))
    return out


def leggi_fonte(lid, get=None):
    """Tutti i file di un listino uniti. Se un file non torna, il listino intero resta com'era (niente elenchi a meta')."""
    f, out = FONTI[lid], {}
    for url, suff in f["file"]:
        out.update(leggi_file((get or _scarica)(url), suff, minimo=1))
    if len(out) < f["min"]:
        raise ValueError("solo %d titoli" % len(out))
    return out


def _leggi(cartella):
    try:
        with open(os.path.join(cartella, FILE), encoding="utf-8") as f:
            d = json.load(f)
        if isinstance(d, dict) and isinstance(d.get("listini"), dict):
            return d
    except (OSError, ValueError):
        pass
    return {"v": VERSIONE, "listini": {}}


def aggiorna(cartella, oggi=None, get=None):
    """Riscarica i listini scaduti. -> {lid: numero di titoli}. Mai bloccante: un listino che non si legge resta com'era."""
    oggi = oggi or date.today()
    d = _leggi(cartella)
    limite, cambiato = (oggi - timedelta(days=GIORNI)).isoformat(), False
    for lid in FONTI:
        vecchio = d["listini"].get(lid) or {}
        if vecchio.get("titoli") and vecchio.get("agg", "") > limite:
            continue
        try:
            tit = leggi_fonte(lid, get)
        except Exception as e:                           # noqa: BLE001
            log.warning("listini ETF: %s non aggiornato (%s: %s), resta l'elenco di prima (%d titoli)", lid,
                        type(e).__name__, e, len(vecchio.get("titoli") or {}))
            continue
        prima = set(vecchio.get("titoli") or {})
        d["listini"][lid] = {"agg": oggi.isoformat(), "titoli": tit}
        cambiato = True
        log.info("listini ETF: %s %d titoli (entrati %d, usciti %d)", lid, len(tit), len(set(tit) - prima) if prima else 0,
                 len(prima - set(tit)))
    if cambiato:
        d["v"] = VERSIONE
        os.makedirs(cartella, exist_ok=True)
        tmp = os.path.join(cartella, FILE + ".tmp")
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=0, sort_keys=True)
        os.replace(tmp, os.path.join(cartella, FILE))
    return {lid: len((x or {}).get("titoli") or {}) for lid, x in d["listini"].items()}


def titoli(cartella):
    """[{t, nome, s, l: [lid]}] di tutti i listini letti, per azioni.elenco()."""
    out = []
    for lid, x in sorted(_leggi(cartella)["listini"].items()):
        if lid not in FONTI:
            continue
        out += [{"t": r["t"], "nome": r["nome"], "s": r["s"], "l": [lid]} for _, r in sorted((x.get("titoli") or {}).items())]
    return out

# -*- coding: utf-8 -*-
"""
cftc_fonte.py - v9.485 download dei report COT dalla CFTC "a prova di cambi" (Ya: "anche se la CFTC cambia formato,
script intelligenti che riescano a tirar giu' i dati").

COSA PUO' CAMBIARE ALLA CFTC E COME LO GESTIAMO (tre tentativi in fila, si ferma al primo che funziona):
  1) NORMALE: la richiesta con i nomi di colonna che conosciamo (config.py). Va bene quasi sempre.
  2) COLONNE RINOMINATE: se la richiesta fallisce, leggiamo la scheda del dataset (api/views/<id>.json), che elenca
     le colonne vere, e abbiniamo ogni nostro campo alla colonna piu' simile (stesso nome "normalizzato" o nome
     quasi uguale: noncommercial -> noncomm, refusi della CFTC come "postions"/"spead"). Le righe tornano con i
     NOSTRI nomi: il resto del programma non se ne accorge.
  3) DATASET SPOSTATO (nuovo id): se il dataset non risponde, cerchiamo nel catalogo della CFTC un dataset con lo
     stesso titolo (es. "Legacy - Futures Only") e ripetiamo il punto 2 sul nuovo id.
Se tutto fallisce: eccezione, come prima (il sito usa la copia salvata e la sorveglianza manda l'email).
Ogni passaggio scrive nel registro (log) cosa e' successo, cosi' si vede subito quale strada ha funzionato.
"""
import difflib
import json
import re
import urllib.parse

from .log import log

DOMINIO = "https://publicreporting.cftc.gov"
RISORSA = DOMINIO + "/resource/{id}.json"
SCHEDA = DOMINIO + "/api/views/{id}.json"
CATALOGO = ("https://api.us.socrata.com/api/catalog/v1?domains=publicreporting.cftc.gov"
            "&search_context=publicreporting.cftc.gov&q={q}&limit=10")
# titolo ufficiale di ogni dataset (letto dalla scheda CFTC il 19/12/2026): serve a ritrovarlo se cambia id
TITOLI = {"6dca-aqww": "Legacy - Futures Only", "jun7-fc8e": "Legacy - Combined",
          "yw9f-hn96": "TFF - Combined", "kh3c-gbw2": "Disaggregated - Combined"}
CODICE, DATA = "cftc_contract_market_code", "report_date_as_yyyy_mm_dd"
# parole che la CFTC scrive in modi diversi (o con refusi) nei nomi di colonna
SINONIMI = [("noncommercial", "noncomm"), ("commercial", "comm"), ("nonreportable", "nonrept"),
            ("postions", "positions"), ("spead", "spread"), ("asset_manager", "asset_mgr"),
            ("leveraged", "lev"), ("managed_money", "m_money")]


def norma(nome):
    """Nome di colonna in forma confrontabile: minuscolo, solo lettere/cifre separate da un "_", sinonimi uniti."""
    s = re.sub(r"[^a-z0-9]+", "_", str(nome).lower()).strip("_")
    for a, b in SINONIMI:
        s = s.replace(a, b)
    return re.sub(r"_+", "_", s)


def mappa(campi, colonne):
    """{nostro campo: colonna vera}. Prima il nome identico, poi lo stesso nome normalizzato, poi il quasi uguale
    (piccoli refusi parola per parola, un solo candidato). Un campo senza abbinamento sicuro -> KeyError (meglio fermarsi che leggere la colonna sbagliata)."""
    colonne = list(colonne)
    per_norma = {}
    for c in colonne:
        per_norma.setdefault(norma(c), c)
    out = {}
    for f in campi:
        if f in colonne:
            out[f] = f
            continue
        n = norma(f)
        if n in per_norma:
            out[f] = per_norma[n]
            continue
        # quasi uguale: stesse parole nello stesso ordine, ognuna con al massimo un piccolo refuso (somiglianza >= 0,8).
        # Cosi' "noncomm" non diventa mai "comm" (sono gruppi di trader diversi: un abbinamento sbagliato e' peggio di nessuno)
        pn = n.split("_")
        vicini = [c for c in per_norma if len(c.split("_")) == len(pn) and
                  all(difflib.SequenceMatcher(None, a, b).ratio() >= 0.8 for a, b in zip(pn, c.split("_")))]
        if len(vicini) != 1:
            raise KeyError("colonna non trovata (o ambigua) per %s: %s" % (f, vicini))
        out[f] = per_norma[vicini[0]]
    return out


def _pagine(http, id_, sel, codici, dal, ordine, pagina):
    """Tutte le righe del dataset id_ (colonne 'sel' = nomi VERI), a pagine da 'pagina' (limite dell'API)."""
    cod, dat = sel[CODICE], sel[DATA]
    lista = ",".join("'%s'" % c for c in codici)
    righe, offset = [], 0
    while True:
        q = {"$select": ",".join(sel.values()),
             "$where": "%s in(%s) AND %s >= '%s'" % (cod, lista, dat, dal),
             "$order": ",".join(sel.get(o, o) for o in ordine), "$limit": str(pagina), "$offset": str(offset)}
        blocco = json.loads(http(RISORSA.format(id=id_) + "?" + urllib.parse.urlencode(q)))
        if not isinstance(blocco, list):
            raise ValueError("risposta CFTC inattesa: %s" % str(blocco)[:120])
        righe += blocco
        if len(blocco) < pagina:
            return righe
        offset += pagina


def _rinomina(righe, sel):
    """Righe con i nomi veri -> righe con i NOSTRI nomi (solo i campi richiesti)."""
    inv = {v: k for k, v in sel.items()}
    return [{inv[k]: v for k, v in r.items() if k in inv} for r in righe]


def _id_dal_catalogo(http, titolo, escluso):
    """Id dei dataset del catalogo CFTC con esattamente questo titolo (escluso quello che non risponde)."""
    d = json.loads(http(CATALOGO.format(q=urllib.parse.quote(titolo))))
    return [r["resource"]["id"] for r in d.get("results", [])
            if r.get("resource", {}).get("name", "").strip().lower() == titolo.lower() and r["resource"]["id"] != escluso]


def scarica(http, id_, campi, codici, dal, ordine=(DATA,), pagina=50000):
    """Righe COT (dizionari con i nomi in 'campi') dei mercati 'codici' dalla data 'dal'. Vedi i 3 tentativi sopra."""
    campi = list(dict.fromkeys(list(campi) + [CODICE, DATA]))
    diretto = {c: c for c in campi}
    try:
        return _pagine(http, id_, diretto, codici, dal, ordine, pagina)
    except Exception as e:
        errore = e
        log.warning("CFTC %s: richiesta normale non riuscita (%s): leggo le colonne vere dalla scheda", id_, str(e)[:120])
    r = _prova_con_scheda(http, id_, campi, codici, dal, ordine, pagina)    # 2) colonne rinominate
    if r is not None:
        return r
    titolo = TITOLI.get(id_)                                                 # 3) dataset spostato
    if titolo:
        try:
            nuovi = _id_dal_catalogo(http, titolo, id_)
            log.warning("CFTC: cerco '%s' nel catalogo, trovati %s", titolo, nuovi or "nessuno")
        except Exception as e:
            nuovi = []
            log.warning("CFTC: catalogo non leggibile (%s)", str(e)[:120])
        for n in nuovi:
            r = _prova_con_scheda(http, n, campi, codici, dal, ordine, pagina)
            if r is not None:
                log.critical("CFTC: '%s' ora ha id %s (prima %s): aggiornare config.py", titolo, n, id_)
                return r
    raise RuntimeError("CFTC %s non scaricabile: %s" % (id_, errore))


def _prova_con_scheda(http, id_, campi, codici, dal, ordine, pagina):
    """2) colonne vere dalla scheda del dataset -> richiesta con i nomi veri -> righe con i nostri nomi. None = fallito."""
    try:
        colonne = [c["fieldName"] for c in json.loads(http(SCHEDA.format(id=id_)))["columns"]]
        sel = mappa(campi, colonne)
        cambiati = {k: v for k, v in sel.items() if k != v}
        righe = _rinomina(_pagine(http, id_, sel, codici, dal, ordine, pagina), sel)
        log.warning("CFTC %s: scaricate %d righe con le colonne vere (rinominate: %s)", id_, len(righe), cambiati or "nessuna")
        return righe
    except Exception as e:
        log.warning("CFTC %s: anche con la scheda non riesce (%s)", id_, str(e)[:120])
        return None

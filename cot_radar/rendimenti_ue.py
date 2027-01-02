# -*- coding: utf-8 -*-
"""
rendimenti_ue.py - v9.803 RENDIMENTI A 10 ANNI DI ITALIA, GERMANIA, FRANCIA, SPAGNA E STATI UNITI, MESE PER MESE.

PERCHE'  (giro 49 dell'Agente, 2/1/2027) "spread BTP-Bund?", "Treasury contro Bund dal 2022?": le domande piu' comuni in Italia sui titoli di Stato
         ricevevano "non e' tra i dati del terminale". La curva per scadenza (titoli_stato.py) dipende dal piano EODHD, che non si rinnova.
FONTE    BCE, serie IRS "tassi a lungo termine per la convergenza" (dati ufficiali, riuso consentito citando la fonte): media mensile del rendimento
         del titolo a 10 anni di ogni Stato. Stati Uniti: media mensile della serie giornaliera DGS10 gia' in archivio (FRED).
FLUSSO   gira con il Sito, mai bloccante:
  1. se manca ancora il mese appena finito scarica la tabella della BCE dal 1999 (un file solo, circa 400 KB);
  2. salva storico/RENDIMENTI_10A.csv (DATE = primo giorno del mese, poi IT, DE, FR, ES); se la BCE non risponde resta il file di prima;
  3. per_quadro() -> D.economie.lunghi = {"m": [mesi], "IT": [...], "DE": [...], "FR": [...], "ES": [...], "US": [...]}.
CONTROLLO  il file e' un CSV con le date nella prima colonna: storico.scansione() lo fotografa e la sorveglianza avvisa nel Registro anomalie se si ferma.
DEBUG    python3 -m cot_radar.rendimenti_ue CARTELLA   stampa gli ultimi mesi
"""
import csv
import io
import os
import sys
from datetime import date

from .config import ECB_URL
from .log import log

CARTELLA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storico")
FILE = "RENDIMENTI_10A.csv"
PAESI = ("IT", "DE", "FR", "ES")
CHIAVE = "M." + "+".join(PAESI) + ".L.L40.CI.0000.EUR.N.Z"
DAL = "1999-01"
MIN, MAX = -3.0, 45.0           # fuori da qui e' un errore di lettura


def _get(url):
    from .economie import _get as g                 # stesso scaricatore del Quadro economico: nuovi tentativi se il server limita
    return g(url)


def leggi_bce(testo):
    """CSV della BCE -> {"IT": {"2026-11": 4.497}}. Le righe senza numero o fuori scala si saltano."""
    out = {}
    for r in csv.DictReader(io.StringIO(testo)):
        try:
            p, m, v = r["REF_AREA"], r["TIME_PERIOD"], float(r["OBS_VALUE"])
        except (KeyError, TypeError, ValueError):
            continue
        if p in PAESI and len(m) == 7 and MIN < v < MAX:
            out.setdefault(p, {})[m] = round(v, 3)
    return out


def leggi_usa(cartella, oggi=None):
    """Media mensile del Treasury a 10 anni dalla serie giornaliera DGS10.csv. Il mese in corso non si usa: sarebbe una media a meta'."""
    mesi, ora = {}, (oggi or date.today()).isoformat()[:7]
    try:
        with open(os.path.join(cartella, "DGS10.csv"), encoding="utf-8") as f:
            for r in csv.reader(f):
                try:
                    g, v = r[0], float(r[1])
                except (IndexError, ValueError):
                    continue
                if DAL <= g[:7] < ora and MIN < v < MAX:
                    mesi.setdefault(g[:7], []).append(v)
    except OSError:
        return {}
    return {m: round(sum(x) / len(x), 3) for m, x in mesi.items() if len(x) >= 15}


def leggi(cartella=CARTELLA):
    """storico/RENDIMENTI_10A.csv -> {"IT": {"2026-11": 4.497}}; vuoto se manca."""
    out = {}
    try:
        with open(os.path.join(cartella, FILE), encoding="utf-8") as f:
            for r in csv.DictReader(f):
                for p in PAESI:
                    if r.get(p):
                        out.setdefault(p, {})[r["DATE"][:7]] = float(r[p])
    except (OSError, ValueError, KeyError):
        return {}
    return out


def _scrivi(cartella, d):
    os.makedirs(cartella, exist_ok=True)
    tmp = os.path.join(cartella, FILE + ".tmp")
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(("DATE",) + PAESI)
        for m in sorted({m for v in d.values() for m in v}):
            w.writerow([m + "-01"] + ["" if d.get(p, {}).get(m) is None else d[p][m] for p in PAESI])
    os.replace(tmp, os.path.join(cartella, FILE))


def aggiorna(cartella=CARTELLA, get=_get, oggi=None):
    """Scarica solo se manca il mese appena finito. -> i dati salvati, oppure quelli di prima se la fonte non risponde o risponde a meta'."""
    oggi = oggi or date.today()
    prima, atteso = leggi(cartella), "%d-%02d" % ((oggi.year, oggi.month - 1) if oggi.month > 1 else (oggi.year - 1, 12))
    if prima and len(prima) == len(PAESI) and min(max(v) for v in prima.values()) >= atteso:
        return prima
    try:
        n = leggi_bce(get(ECB_URL.format(flow="IRS", key=CHIAVE, since=DAL)))
    except Exception as e:                                          # rete: resta il file di prima
        log.warning("rendimenti a 10 anni: la BCE non risponde (%s), resta il file di prima", type(e).__name__)
        return prima
    if len(n) < len(PAESI) or min(len(x) for x in n.values()) < 24 or prima and min(max(v) for v in n.values()) < min(max(v) for v in prima.values()):
        log.warning("rendimenti a 10 anni: risposta della BCE incompleta (%s), resta il file di prima", {k: len(v) for k, v in n.items()})
        return prima
    _scrivi(cartella, n)
    log.info("rendimenti a 10 anni: %s", {k: (max(v), v[max(v)]) for k, v in n.items()})
    return n


def per_quadro(d, usa):
    """Tabella compatta per la pagina: una lista di mesi e una lista di valori per paese (None dove manca)."""
    if not d:
        return None
    mesi = sorted({m for k in PAESI for m in d.get(k, {})})
    if len(mesi) < 24:
        return None
    out = {"m": mesi}
    for k, v in list(d.items()) + ([("US", usa)] if usa else []):
        out[k] = [None if v.get(m) is None else round(v[m], 2) for m in mesi]
    return out


def calcola(cartella=CARTELLA, scarica=True):
    """Tutto insieme, per pagina.py."""
    return per_quadro(aggiorna(cartella) if scarica else leggi(cartella), leggi_usa(cartella))


if __name__ == "__main__":
    q = calcola(sys.argv[1] if len(sys.argv) > 1 else CARTELLA)
    print(q and {k: v[-3:] for k, v in q.items()})

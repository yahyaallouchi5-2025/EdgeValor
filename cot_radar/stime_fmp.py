# -*- coding: utf-8 -*-
"""
stime_fmp.py - v9.157 STIME DEGLI ANALISTI E SORPRESE DELLE NOTIZIE MACRO (Financial Modeling Prep, FMP)
Ya, 02/12/2026: "prepara il terreno per stime e sorprese sulle notizie, stasera metto la chiave".

COSA FA
  Scarica dal calendario economico di FMP, per le notizie del registro (scheda Notizie, impatto.py), il dato atteso
  (stima), il dato uscito e il precedente; calcola la SORPRESA = effettivo - stima, e la sorpresa "in unita' normali"
  (diviso la sorpresa tipica di quella notizia negli anni). La sorpresa e' cio' che muove il prezzo, non il dato.
  Scrive <cartella>/pubblico/stime/calendario.json:
    {"agg", "fonte": "fmp", "ev": [{"t": "AAAA-MM-GGTHH:MMZ", "n": nome del registro, "st": stima, "ef": effettivo,
                                    "pr": precedente, "s": sorpresa, "z": sorpresa in unita' normali}]}
  Lo studio (prossimo passo, studi/) unisce questo file al registro impatto: reazione nell'ora dopo una sorpresa grande.

QUANDO E' ACCESO
  Solo se esiste la variabile d'ambiente FMP_API_KEY (GitHub -> Settings -> Secrets -> FMP_API_KEY). Senza chiave non fa
  nulla e non segnala errori: il terminale resta identico. La chiave non finisce mai nei log (log.Oscura).
  Primo giro: storico dal 2015 a blocchi di 60 giorni; poi ogni notte solo gli ultimi 45 giorni e i prossimi 14.
  Se FMP risponde con un errore il file di prima resta (mai perso), e il problema finisce nel registro (avviso).

USO: python -m cot_radar.stime_fmp dati_orari     (lo chiama orari.main nel giro notturno)
"""
import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone

from .log import log

URL = "https://financialmodelingprep.com/stable/economic-calendar"
DAL = date(2015, 1, 1)
BLOCCO = 60                      # giorni per richiesta (lo storico si scarica a pezzi)
RIFAI = 45                       # ogni notte si rileggono gli ultimi 45 giorni (revisioni e dati usciti)
AVANTI = 14                      # e i prossimi 14 (stime delle uscite in arrivo)
# notizie del registro -> (paese FMP, espressione sul nome dell'evento FMP). Si tiene la PRIMA che corrisponde.
EVENTI = {
    "NFP USA": ("US", r"^non ?farm payrolls?$"),
    "CPI USA": ("US", r"^(cpi|inflation rate) yoy$"),
    "PPI USA": ("US", r"^ppi (yoy|mom)$"),
    "PCE USA": ("US", r"^core pce price index (mom|yoy)$"),
    "Vendite USA": ("US", r"^retail sales mom$"),
    "PIL USA": ("US", r"^gdp growth rate qoq( adv| advance)?$"),
    "JOLTS USA": ("US", r"^jolts job openings$"),
    "Fed": ("US", r"^fed interest rate decision$"),
    "BCE": ("EU", r"^(ecb )?interest rate decision$|^deposit facility rate$"),
    "BoE": ("GB", r"^(boe )?interest rate decision$"),
    "BoJ": ("JP", r"^(boj )?interest rate decision$"),
    "BoC": ("CA", r"^(boc )?interest rate decision$"),
    "RBA": ("AU", r"^(rba )?interest rate decision$"),
    "RBNZ": ("NZ", r"^(rbnz )?interest rate decision$"),
    "SNB": ("CH", r"^(snb )?interest rate decision$"),
}


def chiave():
    k = os.environ.get("FMP_API_KEY", "").strip().strip('"').strip("'")
    return k.split("=", 1)[1].strip() if k.upper().startswith("FMP_API_KEY=") else k


def _get(da, a, k, leggi=None):
    """Una richiesta al calendario FMP -> lista di eventi o None (errore)."""
    q = urllib.parse.urlencode({"from": da.isoformat(), "to": a.isoformat(), "apikey": k})
    try:
        if leggi:
            testo = leggi(f"{URL}?{q}")
        else:
            req = urllib.request.Request(f"{URL}?{q}", headers={"User-Agent": "edgevalor/stime"})
            with urllib.request.urlopen(req, timeout=60) as r:
                testo = r.read().decode("utf-8")
        js = json.loads(testo)
    except Exception as e:                               # mai la chiave nei log: solo il tipo di errore
        log.warning("stime FMP: richiesta %s..%s non riuscita (%s)", da, a, type(e).__name__)
        return None
    if isinstance(js, dict):                             # FMP risponde con un dizionario quando c'e' un errore
        log.warning("stime FMP: risposta di errore (%s)", str(js.get("Error Message") or js)[:120])
        return None
    return js if isinstance(js, list) else None


def nome_registro(ev):
    """Evento FMP -> nome della notizia del registro (o None se non ci interessa)."""
    paese = str(ev.get("country") or "").upper()
    nome = re.sub(r"\s+", " ", str(ev.get("event") or "").strip().lower())
    nome = re.sub(r"\s*\((?:[^)]*)\)\s*$", "", nome)     # "(Nov)", "(Q3)" in fondo
    for n, (p, rx) in EVENTI.items():
        if (paese == p or (p == "EU" and paese in ("EU", "EA", "EMU"))) and re.search(rx, nome):
            return n
    return None


def _num(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def _utc(s):
    """'2024-01-05 13:30:00' (UTC secondo FMP) -> 'AAAA-MM-GGTHH:MMZ'."""
    try:
        return datetime.strptime(str(s)[:16], "%Y-%m-%d %H:%M").strftime("%Y-%m-%dT%H:%MZ")
    except ValueError:
        return None


def normalizza(grezzi):
    """Eventi FMP -> {chiave: riga} solo per le notizie del registro (chiave = notizia + ora: niente doppioni)."""
    out = {}
    for ev in grezzi or []:
        n = nome_registro(ev)
        t = _utc(ev.get("date"))
        if not n or not t:
            continue
        r = {"t": t, "n": n, "st": _num(ev.get("estimate")), "ef": _num(ev.get("actual")), "pr": _num(ev.get("previous"))}
        out[n + "|" + t] = r
    return out


def sorprese(righe):
    """Aggiunge s = effettivo - stima e z = s / sorpresa tipica (mediana dei valori assoluti, per notizia)."""
    per = {}
    for r in righe:
        if r["ef"] is not None and r["st"] is not None:
            r["s"] = round(r["ef"] - r["st"], 6)
            per.setdefault(r["n"], []).append(abs(r["s"]))
        else:
            r["s"] = None
    tipica = {n: sorted(v)[len(v) // 2] for n, v in per.items() if len(v) >= 8 and sorted(v)[len(v) // 2] > 0}
    for r in righe:
        r["z"] = round(r["s"] / tipica[r["n"]], 2) if r["s"] is not None and r["n"] in tipica else None
    return righe


def aggiorna(cartella, oggi=None, leggi=None, pausa=0.3):
    """Aggiorna <cartella>/pubblico/stime/calendario.json. Restituisce il numero di righe, None se spento/errore."""
    k = chiave()
    if not k and leggi is None:
        return None                                      # nessuna chiave: tutto spento, nessun avviso
    oggi = oggi or datetime.now(timezone.utc).date()
    f = os.path.join(cartella, "pubblico", "stime", "calendario.json")
    prima = {}
    try:
        with open(f, encoding="utf-8") as fh:
            prima = {r["n"] + "|" + r["t"]: r for r in json.load(fh).get("ev", [])}
    except (OSError, ValueError, KeyError):
        pass
    # storico: dal 2015 se il file e' vuoto, altrimenti solo la finestra recente
    da = DAL if not prima else oggi - timedelta(days=RIFAI)
    a_fine = oggi + timedelta(days=AVANTI)
    nuovi, errori, t = {}, 0, da
    while t <= a_fine:
        a = min(t + timedelta(days=BLOCCO - 1), a_fine)
        js = _get(t, a, k, leggi)
        if js is None:
            errori += 1
        else:
            nuovi.update(normalizza(js))
        t = a + timedelta(days=1)
        if pausa and not leggi:
            time.sleep(pausa)
    if errori and not nuovi:
        log.warning("stime FMP: nessun dato ricevuto (%d richieste fallite): resta il file di prima", errori)
        return None
    prima.update(nuovi)                                  # le righe nuove sostituiscono le vecchie (revisioni)
    righe = sorprese(sorted(prima.values(), key=lambda r: r["t"]))
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f + ".tmp", "w", encoding="utf-8") as fh:
        json.dump({"agg": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "fonte": "fmp", "ev": righe}, fh,
                  ensure_ascii=False, separators=(",", ":"))
    os.replace(f + ".tmp", f)
    log.info("stime FMP: %d notizie con stima (%d nuove o aggiornate, %d richieste fallite)", len(righe), len(nuovi), errori)
    return len(righe)


if __name__ == "__main__":
    from .log import setup
    setup()
    print(aggiorna(sys.argv[1] if len(sys.argv) > 1 else "dati_orari"))

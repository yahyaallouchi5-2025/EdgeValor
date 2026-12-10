# -*- coding: utf-8 -*-
"""
calendario_unico.py - v9.101 CALENDARIO UNICO: dati macro, conti trimestrali, IPO e frazionamenti dei prossimi giorni.

PERCHE' (Ya, 29/11/2026: integrare IPO, split futuri e utili di EODHD in una vista sola): gli eventi che muovono i
prezzi erano sparsi (nastro macro della Dashboard, data dei conti nella scheda di ogni titolo) e IPO e split mancavano.

FLUSSO (gira con il Sito, dopo la copia dei dati azioni; mai bloccante):
  1) macro: calendario_eco.settimana(giorni=GIORNI) -> dati ad alto impatto con stima e precedente;
  2) utili: <sito>/azioni/utili/<T>.json (utili_az.py) -> i titoli dell'Azionario con i conti entro GIORNI;
  3) IPO e split: EODHD calendar/ipos e calendar/splits (2 chiamate, al massimo ogni RIFAI_ORE ore, copia in storico/);
  4) scrive <sito>/calendario/eventi.json = {"agg", "macro": [...], "utili": [...], "ipo": [...], "split": [...]}.
Campi IPO/split letti con .get(): se EODHD ne cambia uno, la riga resta senza quel dato invece di rompere tutto.
CHIAVE: solo EODHD_API_KEY dai Secrets.
"""
import glob
import json
import os
from datetime import date, datetime, timedelta, timezone

from . import eodhd
from .log import log

CARTELLA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storico")
FILE = "calendario_unico.json"
GIORNI = 35
RIFAI_ORE = 6
BORSE_IPO = {"NYSE", "NASDAQ", "NYSE MKT", "NYSE ARCA", "AMEX", "XETRA", "LSE", "PA", "AS", "MI", "TO", "F", "MC",
             "BATS", "US"}     # borse principali: le IPO di listini minori (OTC, piccoli mercati asiatici) sono solo rumore


def _num(v):
    try:
        x = float(v)
        return None if x != x else x
    except (TypeError, ValueError):
        return None


LISTINI_DI = {}                 # v9.275 {ticker: [listini]} dall'elenco dell'Azionario (pubblica lo riempie)


def utili(cartella_sito, oggi, nomi):
    """Prossimi conti dei titoli dell'Azionario entro GIORNI: [{"t", "n", "d", "quando", "st"}] in ordine di data."""
    out, fino = [], (oggi + timedelta(days=GIORNI)).isoformat()
    for f in glob.glob(os.path.join(cartella_sito, "azioni", "utili", "*.json")):
        try:
            with open(f, encoding="utf-8") as fh:
                x = json.load(fh)
        except (OSError, ValueError):
            continue
        p = x.get("p") if isinstance(x, dict) else None
        if not p or not (oggi.isoformat() <= str(p.get("d")) <= fino):
            continue
        out.append({"t": x.get("t"), "n": nomi.get(x.get("t"), x.get("t")), "d": p["d"], "quando": p.get("quando") or "",
                    "st": p.get("st"), "l": LISTINI_DI.get(x.get("t"), [])})
    return sorted(out, key=lambda r: (r["d"], r["n"] or ""))


def ipo(righe):
    """Risposta calendar/ipos -> [{"n", "t", "borsa", "d", "da", "a", "px", "stato"}] (solo borse principali)."""
    out = []
    for r in righe or []:
        if not isinstance(r, dict):
            continue
        borsa = str(r.get("exchange") or "").upper()
        d = str(r.get("start_date") or "")[:10]
        if len(d) != 10 or (borsa and borsa not in BORSE_IPO):
            continue
        out.append({"n": str(r.get("name") or r.get("code") or "")[:60], "t": str(r.get("code") or "")[:20], "borsa": borsa,
                    "d": d, "da": _num(r.get("price_from")), "a": _num(r.get("price_to")), "px": _num(r.get("offer_price")),
                    "stato": str(r.get("deal_type") or "")[:20]})
    return sorted(out, key=lambda r: r["d"])


def split(righe, nomi):
    """Risposta calendar/splits -> [{"t", "n", "d", "vecchie", "nuove", "nostro"}]; nostro = titolo dell'Azionario."""
    out = []
    for r in righe or []:
        if not isinstance(r, dict):
            continue
        d = str(r.get("split_date") or r.get("date") or "")[:10]
        v, n = _num(r.get("old_shares")), _num(r.get("new_shares"))
        if len(d) != 10 or not v or not n:
            continue
        cod = str(r.get("code") or "")
        t = cod[:-3] if cod.endswith(".US") else cod
        out.append({"t": t[:20], "n": nomi.get(t, t)[:60], "d": d, "vecchie": v, "nuove": n, "nostro": t in nomi})
    return sorted(out, key=lambda r: (r["d"], not r["nostro"]))


def _cache(cartella, adesso):
    try:
        with open(os.path.join(cartella, FILE), encoding="utf-8") as f:
            c = json.load(f)
        if adesso - datetime.fromisoformat(c["agg"]) < timedelta(hours=RIFAI_ORE):
            return c, True
        return c, False
    except (OSError, ValueError, KeyError):
        return None, False


def pubblica(cartella_sito, cartella=CARTELLA, adesso=None):
    """Scrive <sito>/calendario/eventi.json. Restituisce il numero di eventi per tipo."""
    adesso = adesso or datetime.now(timezone.utc)
    oggi = adesso.date()
    try:
        from . import azioni as A
        el = A.elenco()
        nomi = {x["t"]: x["nome"] for x in el}
        LISTINI_DI.clear()
        LISTINI_DI.update({x["t"]: x["l"] for x in el})        # v9.275 listini: l'Agenda mette prima le aziende maggiori
    except Exception:
        nomi = {}
    c, fresca = _cache(cartella, adesso)
    from .config import EODHD_COMPLETO
    # v9.147 IPO e split futuri non sono nel piano EOD + Intraday (403): niente chiamate a vuoto, resta la copia salvata
    if not fresca and eodhd.attivo() and EODHD_COMPLETO:
        da, a = (oggi - timedelta(days=1)).isoformat(), (oggi + timedelta(days=GIORNI)).isoformat()
        ji = eodhd.get("calendar/ipos", {"from": da, "to": a}, timeout=60, tentativi=2)
        js = eodhd.get("calendar/splits", {"from": da, "to": a}, timeout=60, tentativi=2)
        if isinstance(ji, dict) or isinstance(js, dict):
            c = {"agg": adesso.isoformat(timespec="minutes"),
                 "ipo": ipo((ji or {}).get("ipos")) if isinstance(ji, dict) else (c or {}).get("ipo", []),
                 "split": split((js or {}).get("splits"), nomi) if isinstance(js, dict) else (c or {}).get("split", []),
                 # nomi dei campi ricevuti (solo per la diagnostica: se EODHD li cambia si vede qui)
                 "campi": {k: sorted((((x or {}).get(k) or [{}])[0] or {}).keys())[:20] if isinstance(x, dict) else []
                           for k, x in (("ipos", ji), ("splits", js))}}
            os.makedirs(cartella, exist_ok=True)
            with open(os.path.join(cartella, FILE), "w", encoding="utf-8") as f:
                json.dump(c, f, ensure_ascii=False, separators=(",", ":"))
        else:
            log.warning("calendario unico: EODHD non risponde per IPO e split, resta la copia di prima")
    c = c or {}
    try:
        from . import calendario_eco
        macro = calendario_eco.settimana(adesso=adesso, giorni=GIORNI)
    except Exception:
        macro = []
    try:                                                   # v9.334 dati usciti nelle ultime 40 ore (previsto e
        usciti = calendario_eco.settimana(adesso=adesso - timedelta(hours=38), giorni=38 / 24)   # precedente per l'esito)
    except Exception as e:
        log.warning("calendario unico: dati usciti non letti (%s)", type(e).__name__)
        usciti = []
    out = {"agg": adesso.isoformat(timespec="minutes"), "macro": macro, "usciti": usciti, "utili": utili(cartella_sito, oggi, nomi),
           "ipo": [r for r in c.get("ipo", []) if r["d"] >= (oggi - timedelta(days=1)).isoformat()],
           "split": [r for r in c.get("split", []) if r["d"] >= oggi.isoformat()]}
    os.makedirs(os.path.join(cartella_sito, "calendario"), exist_ok=True)
    with open(os.path.join(cartella_sito, "calendario", "eventi.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    return {k: len(v) for k, v in out.items() if isinstance(v, list)}

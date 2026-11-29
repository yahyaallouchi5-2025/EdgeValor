# -*- coding: utf-8 -*-
"""
titoli_stato.py - v9.96 CURVA DEI TITOLI DI STATO per le economie del Quadro economico (EODHD, simboli .GBOND).

PERCHE' (Ya, 29/11/2026: integrare tutto quello che offre il piano EODHD): il Quadro economico ha la curva 10-2 solo per
gli USA (FRED). EODHD da' i rendimenti dei titoli di Stato per scadenza di molti paesi (verificato con
strumenti/prova_eodhd3.py il 29/11: US, DE, IT, FR, ES, UK, JP, CA, AU hanno 2/5/10 anni; CH solo il 10 anni).
La forma della curva dice cosa si aspetta il mercato: normale (scadenze lunghe piu' alte) = crescita attesa,
invertita (il breve sopra il lungo) = il mercato prevede tagli dei tassi, spesso prima di un rallentamento.

FLUSSO (gira con il Sito, mai bloccante):
  1. al massimo ogni RIFAI_ORE ore: eod/<PAESE><SCADENZA>.GBOND degli ultimi ~13 mesi per ogni simbolo di SIMBOLI;
  2. per ogni paese: rendimento oggi, 1 mese fa e 1 anno fa per scadenza; per l'Eurozona anche lo spread BTP-Bund
     a 10 anni (oggi, 1 anno di storia settimanale);
  3. salva in storico/titoli_stato.json e lo restituisce per D.economie.curve (34_quadro.js).
Se EODHD non risponde resta il file di prima. CHIAVE: solo EODHD_API_KEY dai Secrets.
"""
import json
import os
from datetime import date, datetime, timedelta, timezone

from . import eodhd
from .log import log

CARTELLA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storico")
FILE = "titoli_stato.json"
VERSIONE = 1
RIFAI_ORE = 6
SCADENZE = ["3M", "2Y", "5Y", "10Y", "30Y"]
# economia del Quadro -> paesi da scaricare (il primo e' quello della curva; per l'Eurozona la Germania, come il Bund)
ECONOMIE = {"usa": ["US"], "eur": ["DE", "IT", "FR", "ES"], "jpn": ["JP"], "gbr": ["UK"], "aus": ["AU"], "can": ["CA"]}


def _leggi(cartella):
    try:
        with open(os.path.join(cartella, FILE), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def _scrivi(cartella, d):
    os.makedirs(cartella, exist_ok=True)
    tmp = os.path.join(cartella, FILE + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, os.path.join(cartella, FILE))


def valore_al(serie, giorno):
    """Ultimo rendimento disponibile fino a `giorno` compreso (le borse chiuse non hanno riga). None se manca."""
    v = None
    for d, x in serie:
        if d > giorno:
            break
        v = x
    return v


def riassumi(serie_per_sim, oggi):
    """{"US10Y": [(data, rendimento)...]} -> {"US": {"oggi": {"10Y": 4.1}, "mese": {...}, "anno": {...}, "data": ...}}."""
    out = {}
    for paesi in ECONOMIE.values():
        for p in paesi:
            righe = {sc: serie_per_sim.get(p + sc) or [] for sc in SCADENZE}
            ultimo = max((r[-1][0] for r in righe.values() if r), default=None)
            if not ultimo:
                continue
            g = date.fromisoformat(ultimo)
            punti = {"oggi": g, "mese": g - timedelta(days=30), "anno": g - timedelta(days=365)}
            x = {k: {sc: valore_al(r, d.isoformat()) for sc, r in righe.items() if r} for k, d in punti.items()}
            # una scadenza ferma da oltre 10 giorni (simbolo non piu' aggiornato) non entra nella curva di oggi
            for sc, r in righe.items():
                if r and (g - date.fromisoformat(r[-1][0])).days > 10:
                    for k in x:
                        x[k].pop(sc, None)
            out[p] = dict(x, data=ultimo)
    # spread BTP-Bund 10 anni: storia settimanale dell'ultimo anno (in punti percentuali)
    it, de = dict(serie_per_sim.get("IT10Y") or []), dict(serie_per_sim.get("DE10Y") or [])
    comuni = sorted(set(it) & set(de))
    if comuni:
        da = (date.fromisoformat(comuni[-1]) - timedelta(days=365)).isoformat()
        sett = [d for i, d in enumerate(comuni) if d >= da and (i == len(comuni) - 1 or
                date.fromisoformat(comuni[i + 1]).isocalendar()[1] != date.fromisoformat(d).isocalendar()[1])]
        out["spread_it_de"] = [[d, round(it[d] - de[d], 3)] for d in sett]
    return out


def aggiorna(cartella=CARTELLA, adesso=None):
    """Scarica (se serve) e restituisce {"agg", "v", "paesi"} oppure il file di prima / None."""
    adesso = adesso or datetime.now(timezone.utc)
    vecchio = _leggi(cartella)
    try:
        fresco = vecchio and vecchio.get("v") == VERSIONE and \
            adesso - datetime.fromisoformat(vecchio["agg"]) < timedelta(hours=RIFAI_ORE)
    except (KeyError, ValueError):
        fresco = False
    if fresco or not eodhd.attivo():
        return vecchio
    dal = (adesso.date() - timedelta(days=400)).isoformat()
    serie = {}
    for paesi in ECONOMIE.values():
        for p in paesi:
            for sc in SCADENZE:
                js = eodhd.get("eod/%s%s.GBOND" % (p, sc), {"from": dal}, timeout=30, tentativi=2)
                if isinstance(js, list):
                    s = [(str(r.get("date"))[:10], float(r["close"])) for r in js
                         if isinstance(r, dict) and r.get("close") not in (None, "") and len(str(r.get("date"))) >= 10]
                    if s:
                        serie[p + sc] = sorted(s)
    if not serie:
        log.warning("titoli di Stato: EODHD non risponde, resta il file di prima")
        return vecchio
    d = {"agg": adesso.isoformat(timespec="minutes"), "v": VERSIONE, "paesi": riassumi(serie, adesso.date())}
    _scrivi(cartella, d)
    log.info("titoli di Stato: %d scadenze per %d paesi", len(serie), len(d["paesi"]))
    return d


def per_quadro(d):
    """Dati compatti per D.economie.curve: {economia: {"paese", "oggi", "anno", "data"}, "spread_it_de": [...]}."""
    if not d or not d.get("paesi"):
        return None
    P, out = d["paesi"], {}
    for eco, paesi in ECONOMIE.items():
        x = P.get(paesi[0])
        if x and len(x.get("oggi") or {}) >= 3:            # almeno 3 scadenze per disegnare una curva
            out[eco] = {"paese": paesi[0], "oggi": x["oggi"], "anno": x.get("anno") or {}, "data": x["data"]}
            if eco == "eur":                                # Italia accanto alla Germania (BTP)
                it = P.get("IT")
                if it and len(it.get("oggi") or {}) >= 3:
                    out[eco]["it"] = it["oggi"]
    if P.get("spread_it_de"):
        out["spread_it_de"] = P["spread_it_de"]
    return out or None

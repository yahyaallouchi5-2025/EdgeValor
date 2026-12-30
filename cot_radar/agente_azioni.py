# -*- coding: utf-8 -*-
"""
agente_azioni.py - v9.700 LA TAVOLA DELLE AZIONI per l'Agente EdgeValor (web/agente/3t_tavola.js).

PERCHE' (Ya, 30/12/2026: "crea il palantir in EdgeValor", "domande complesse"): "quali azioni europee vicine ai minimi pubblicano i conti
entro 3 settimane e hanno dirigenti che comprano?" incrocia file che oggi stanno uno per titolo. Aprirne 1.900 dal telefono non si puo':
qui il giro serale, che li ha gia' tutti in mano, prepara UN file con una riga corta per titolo.

COSA SCRIVE: <cartella>/pubblico/agente_azioni.json
  {"al": "2026-12-29", "c": [nomi delle colonne], "r": {"NVDA": [valori nello stesso ordine, null se il dato manca]}}
  ut  prossimi conti (data)                       sb/sn  trimestri sopra le stime / trimestri con stima (ultimi 8)
  us  ultima sorpresa sugli utili, %              ins/iv dirigenti e consiglieri che hanno comprato in 90 giorni e per quanti dollari
  gi  grandi investitori che l'hanno in portafoglio, gp quanti l'hanno aumentata o comprata, gm quanti l'hanno ridotta (ultimo modulo 13F)
  vol volatilita' annua a 60 sedute, %            min    distanza % dal minimo di un anno
Le altre misure (prezzo, variazioni, settore, media a 200, massimo, stagione del mese, forza) stanno gia' in indice.json: qui non si ripetono.

PREMIUM: il file sta nell'elenco dei protetti (chiusi.py). MAI BLOCCANTE: senza questo file l'agente dice quale dato non ha.
DEBUG: python -m cot_radar.agente_azioni <cartella del ramo azioni>
"""
import json
import math
import os
import sys
from datetime import date, timedelta

from .log import log

NOME = "agente_azioni.json"
COLONNE = ("ut", "sb", "sn", "us", "ins", "iv", "gi", "gp", "gm", "vol", "min")
MIN_ACQ = 25_000                                                          # dollari: sotto e' quasi sempre un piano automatico
VECCHIO = 150                                                             # conti piu' vecchi di 150 giorni: la sorpresa non dice piu' niente


def _leggi(*p):
    try:
        with open(os.path.join(*p), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def _file(t):
    return t.replace("^", "_") + ".json"


def conti(u, oggi):
    """Da utili/<T>.json: (prossima data, trimestri sopra le stime, trimestri con stima, ultima sorpresa %)."""
    if not u:
        return None, None, None, None
    p = (u.get("p") or {}).get("d")
    ut = p if p and p >= oggi.isoformat() else None
    q = [x["sorp"] for x in (u.get("u") or [])[:8] if x.get("sorp") is not None]
    primo = next((x for x in u.get("u") or [] if x.get("sorp") is not None), None)
    us = round(float(primo["sorp"]), 1) if primo and primo.get("d", "") >= (oggi - timedelta(days=VECCHIO)).isoformat() else None
    return ut, (sum(1 for x in q if x > 0) if len(q) >= 4 else None), (len(q) if len(q) >= 4 else None), us


def dirigenti(i, oggi):
    """Da insider/<T>.json: (quante persone hanno comprato, per quanti dollari) negli ultimi 90 giorni; None se il titolo non e' seguito.
    Si contano solo gli acquisti di almeno MIN_ACQ dollari: chi compra 50 azioni al mese con il piano dipendenti (32 vicepresidenti di Taiwan
    Semiconductor, 3 mila dollari a testa) non sta dicendo niente sul prezzo."""
    r = ((i or {}).get("r") or {}).get("90")
    if not r:
        return None, None
    dal = (oggi - timedelta(days=90)).isoformat()
    q = [x for x in i.get("u") or [] if x.get("tipo") == "P" and x.get("d", "") >= dal and (x.get("val") or 0) >= MIN_ACQ]
    return len({x.get("nome") for x in q}), round(sum(x["val"] for x in q))


def grandi(m):
    """Da miliardari.json: {titolo: [quanti lo hanno, quanti hanno aumentato o comprato, quanti hanno ridotto]}."""
    out = {}
    for s in (m or {}).get("investitori") or []:
        visti = set()
        for r in s.get("pos") or []:
            t = r.get("t")
            if not t or t in visti:
                continue
            visti.add(t)
            x = out.setdefault(t, [0, 0, 0])
            x[0] += 1
            if r.get("var") in ("nuova", "aumentata"):
                x[1] += 1
            elif r.get("var") == "ridotta":
                x[2] += 1
        for r in s.get("vendute") if isinstance(s.get("vendute"), list) else []:
            if r.get("t") and r["t"] not in visti:
                visti.add(r["t"])
                out.setdefault(r["t"], [0, 0, 0])[2] += 1
    return out


def prezzi(d):
    """Da titoli/<T>.json (chiusure): (volatilita' annua a 60 sedute, distanza % dal minimo di un anno)."""
    p = [float(x[1]) for x in d or [] if x and x[1] and x[1] > 0]
    if len(p) < 200:
        return None, None
    r = [math.log(p[i] / p[i - 1]) for i in range(len(p) - 60, len(p))]
    m = sum(r) / len(r)
    v = math.sqrt(sum((x - m) ** 2 for x in r) / (len(r) - 1)) * math.sqrt(252) * 100
    return (round(v, 1) if v > .5 else None), round((p[-1] / min(p[-252:]) - 1) * 100, 1)


def calcola(cartella, oggi=None):
    oggi, pub = oggi or date.today(), os.path.join(cartella, "pubblico")
    ind = _leggi(pub, "indice.json")
    if not ind or not ind.get("titoli"):
        return None
    g, r = grandi(_leggi(pub, "miliardari.json")), {}
    for x in ind["titoli"]:
        t = x["t"]
        if x.get("ev") or x.get("dq"):                                     # tolto dalla borsa, fermo o seconda quotazione
            continue
        riga = list(conti(_leggi(pub, "utili", _file(t)), oggi)) + list(dirigenti(_leggi(pub, "insider", _file(t)), oggi))
        riga += g.get(t) or ([0, 0, 0] if g and "." not in t else [None] * 3)
        riga += prezzi((_leggi(pub, "titoli", _file(t)) or {}).get("d"))
        if any(v is not None for v in riga):
            r[t] = riga
    return {"al": ind.get("aggiornato"), "c": list(COLONNE), "r": r}


def scrivi(cartella, oggi=None):
    """Mai bloccante: se qualcosa manca resta il file di ieri. -> quanti titoli."""
    try:
        q = calcola(cartella, oggi)
        if not q or not q["r"]:
            log.warning("tavola delle azioni: nessun titolo, resta il file di prima")
            return 0
        with open(os.path.join(cartella, "pubblico", NOME), "w", encoding="utf-8") as f:
            json.dump(q, f, separators=(",", ":"))
        pieni = {c: sum(1 for v in q["r"].values() if v[i] is not None) for i, c in enumerate(COLONNE)}
        log.info("tavola delle azioni: %d titoli al %s, colonne piene %s", len(q["r"]), q["al"], pieni)
        return len(q["r"])
    except Exception as e:                                                 # noqa: BLE001  un file rotto non ferma il giro delle azioni
        log.warning("tavola delle azioni non scritta (%s: %s)", type(e).__name__, e)
        return 0


if __name__ == "__main__":
    print(scrivi(sys.argv[1]))

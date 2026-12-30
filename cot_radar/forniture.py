# -*- coding: utf-8 -*-
"""
forniture.py - v9.700 I NUOVI FORNITORI: mercati e dati che l'Agente EdgeValor impara da solo.

PERCHE' (Ya, 30/12/2026: "se dovessi aggiungere dati da un fornitore un domani, + dati + mercati + asset, l'agente deve essere predisposto
a leggerli e seguire i suoi ragionamenti di calcolo e di risposta"): aggiungere una fonte non deve voler dire riscrivere l'agente.
Ogni cosa nuova porta una SCHEDA (un file .json nella cartella forniture/). Il giro del sito la controlla e la mette nel quadro
dell'agente; da li' in chat funzionano gia' nome, spiegazione, valore, storia, record, legami con i mercati, grafico e ingrediente
per gli indicatori (web/agente/3s_fornitori.js).

COME SI AGGIUNGE (forniture/LEGGIMI.md ha gli esempi completi)
  MERCATO: {"tipo": "mercato", "k": "LITIO", "it": ["litio"], "en": ["lithium"], "art": "il ", "simbolo": "LIT.US", "classe": "metalli"}
           Le candele devono essere nel ramo "orari" (pubblico/d1/<simbolo>.json), come quelle di tutti gli altri mercati.
  DATO:    {"tipo": "dato", "id": "noli", "it": ["indice dei noli"], "en": ["freight index"], "art": "l'", "cosa": [it, en], "alto": [it, en],
            "basso": [it, en], "unita": ["punti", "points"], "dec": 0, "freq": "g", "ritardo": 1, "fonte": "...", "mercati": ["COPPER"],
            "premium": true, "serie": "noli.csv"}         serie = righe "data,valore" nella stessa cartella

CONTROLLI (un dato non affidabile si scarta, e il motivo va nel registro): scheda completa; date in ordine e senza doppioni; almeno 60 valori;
  nessun salto impossibile (oltre 12 volte il movimento tipico e subito rientrato: la riga si toglie); dato fresco rispetto alla sua frequenza.
MAI BLOCCANTE: una scheda sbagliata viene saltata, il resto del sito esce lo stesso.
DEBUG: python -m cot_radar.forniture            (controlla la cartella e dice che cosa entra e che cosa no)
"""
import csv
import json
import os
import re
from datetime import date

from .log import log

DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "forniture")
FREQ = {"g": (1, "giornaliera", 8), "s": (7, "settimanale", 24), "m": (31, "mensile", 75), "t": (92, "trimestrale", 200)}   # giorni, nome, eta' massima
MIN_VALORI = 60
MAX_RIGHE = 1600                    # quanto entra nel file dell'agente: circa 6 anni di giornate; prima si tiene un valore a settimana
_ID = re.compile(r"^[a-z][a-z0-9]{2,19}$")
_K = re.compile(r"^[A-Z][A-Z0-9]{1,14}$")


def _due(v):
    return isinstance(v, list) and len(v) == 2 and all(isinstance(x, str) and x.strip() for x in v)


def _nomi(v):
    return isinstance(v, list) and v and all(isinstance(x, str) and x.strip() for x in v)


def pulisci(righe):
    """[(data, valore)] -> righe in ordine, senza doppioni e senza i valori impossibili. Ritorna (righe, quante tolte)."""
    d = {}
    for g, v in righe:
        try:
            date.fromisoformat(g)
            d[g] = float(v)
        except (TypeError, ValueError):
            continue
    r = [(g, v) for g, v in sorted(d.items()) if v == v and abs(v) != float("inf")]
    if len(r) < 5:
        return r, 0
    passi = sorted(abs(r[i][1] - r[i - 1][1]) for i in range(1, len(r)))
    tip = passi[len(passi) // 2] or (passi[int(len(passi) * .9)] or 1e-12)
    fuori = {i for i in range(1, len(r) - 1)
             if abs(r[i][1] - r[i - 1][1]) > 12 * tip and abs(r[i][1] - r[i + 1][1]) > 12 * tip and abs(r[i + 1][1] - r[i - 1][1]) < 4 * tip}
    return [x for i, x in enumerate(r) if i not in fuori], len(fuori)


def dirada(r):
    """Le ultime giornate tutte, prima un valore a settimana: la storia lunga resta, il file no."""
    if len(r) <= MAX_RIGHE:
        return r
    coda, testa = r[-1000:], r[:-1000]
    out, sett = [], None
    for g, v in testa:
        s = date.fromisoformat(g).isocalendar()[:2]
        if s == sett:
            out[-1] = (g, v)
        else:
            out.append((g, v))
            sett = s
    return out + coda


def _serie(nome, cartella):
    if os.path.basename(nome) != nome or not nome.endswith(".csv"):
        raise ValueError("serie: serve il nome di un file .csv nella stessa cartella")
    with open(os.path.join(cartella, nome), encoding="utf-8") as fh:
        return [(r[0].strip(), r[1].strip().replace(",", ".")) for r in csv.reader(fh) if len(r) >= 2]


def controlla(s, cartella=DIR, oggi=None):
    """Una scheda -> (pronta, None) oppure (None, motivo)."""
    oggi = oggi or date.today()
    if s.get("tipo") == "mercato":
        for c, ok in (("k", isinstance(s.get("k"), str) and _K.match(s["k"])), ("it", _nomi(s.get("it"))), ("en", _nomi(s.get("en"))),
                      ("simbolo", isinstance(s.get("simbolo"), str) and re.match(r"^[A-Z0-9-]+\.[A-Z]+$", s["simbolo"]))):
            if not ok:
                return None, f"campo {c} mancante o scritto male"
        return {"k": s["k"], "it": s["it"], "en": s["en"], "art": s.get("art", ""), "s": s["simbolo"], "cl": s.get("classe", "altro"),
                "p": 0 if s.get("premium") is False else 1}, None
    if s.get("tipo") != "dato":
        return None, "tipo: deve essere mercato o dato"
    for c, ok in (("id", isinstance(s.get("id"), str) and _ID.match(s["id"])), ("it", _nomi(s.get("it"))), ("en", _nomi(s.get("en"))),
                  ("cosa", _due(s.get("cosa"))), ("alto", _due(s.get("alto"))), ("basso", _due(s.get("basso"))),
                  ("unita", isinstance(s.get("unita"), list) and len(s["unita"]) == 2), ("freq", s.get("freq") in FREQ), ("fonte", bool(s.get("fonte")))):
        if not ok:
            return None, f"campo {c} mancante o scritto male"
    try:
        r, tolte = pulisci(s["d"] if "d" in s else _serie(s.get("serie", ""), cartella))
    except (OSError, ValueError, UnicodeDecodeError) as e:
        return None, f"serie non letta ({e})"
    if len(r) < MIN_VALORI:
        return None, f"solo {len(r)} valori: ne servono {MIN_VALORI}"
    eta = (oggi - date.fromisoformat(r[-1][0])).days
    if eta > FREQ[s["freq"]][2]:
        return None, f"dato fermo al {r[-1][0]} ({eta} giorni): non si mostra"
    if tolte:
        log.warning("forniture: %s, tolti %d valori impossibili", s["id"], tolte)
    dec = s.get("dec", 2)
    return {"id": s["id"], "it": s["it"], "en": s["en"], "art": s.get("art", ""), "cosa": s["cosa"], "alto": s["alto"], "basso": s["basso"],
            "u": s["unita"], "dec": dec, "f": s["freq"], "r": int(s.get("ritardo", 0)), "fo": s["fonte"], "m": s.get("mercati", []),
            "p": 0 if s.get("premium") is False else 1, "d": [[g, round(v, max(dec, 4))] for g, v in dirada(r)]}, None


def leggi(cartella=DIR, oggi=None):
    """Tutte le schede buone: {"mercati": [...], "dati": [...]}; quelle sbagliate nel registro, con il motivo."""
    out, visti = {"mercati": [], "dati": []}, set()
    if not os.path.isdir(cartella):
        return out
    for n in sorted(os.listdir(cartella)):
        if not n.endswith(".json") or n.startswith("_"):
            continue
        try:
            with open(os.path.join(cartella, n), encoding="utf-8") as fh:
                s = json.load(fh)
        except (OSError, ValueError) as e:
            log.warning("forniture: %s saltata, file non leggibile (%s)", n, e)
            continue
        for x in s if isinstance(s, list) else [s]:
            ok, motivo = controlla(x, cartella, oggi) if isinstance(x, dict) else (None, "non e' una scheda")
            chi = (x.get("k") or x.get("id")) if isinstance(x, dict) else n
            if ok and chi in visti:
                ok, motivo = None, "nome gia' usato da un'altra scheda"
            if not ok:
                log.warning("forniture: %s (%s) saltata, %s", chi, n, motivo)
                continue
            visti.add(chi)
            out["mercati" if x["tipo"] == "mercato" else "dati"].append(ok)
    if visti:
        log.info("forniture: %d mercati e %d dati nuovi pronti per l'agente", len(out["mercati"]), len(out["dati"]))
    return out


def simboli(f):
    return {m["s"] for m in f["mercati"]}


def parte_basic(f):
    """Solo cio' che la scheda dichiara aperto a tutti (premium: false). Dei dati chiusi resta il nome: l'agente dice che cosa sono."""
    return {"mercati": [m if not m["p"] else {k: m[k] for k in ("k", "it", "en", "art", "cl", "p")} for m in f["mercati"]],
            "dati": [d if not d["p"] else {k: v for k, v in d.items() if k != "d"} for d in f["dati"]]}


if __name__ == "__main__":
    F = leggi()
    for M in F["mercati"]:
        print("mercato", M["k"], M["it"][0], M["s"])
    for D in F["dati"]:
        print("dato   ", D["id"], D["it"][0], len(D["d"]), "valori, dal", D["d"][0][0], "al", D["d"][-1][0])

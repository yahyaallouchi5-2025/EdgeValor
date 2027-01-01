# -*- coding: utf-8 -*-
"""chi_sono.py - v9.800 CHE COSA FA OGNI AZIENDA, IN UNA O DUE FRASI, PER TUTTI
(Ya, 01/01/2027, "Cosa fa Codan?": "non mi ha detto i settori, cosa fa, cosa costruisce, di cosa si tratta").

PERCHE'  la descrizione c'era gia' (profili.py, da Wikidata e Wikipedia, o scritta a mano), ma stava solo nella scheda del titolo e
         l'Agente non la leggeva. Qui diventa un file solo per lingua, piccolo e aperto a tutti: chi non conosce un'azienda deve
         capire subito che cosa fa, anche nel piano Basic.
FILE     <sito>/azioni/chi_sono_it.json e chi_sono_en.json = {ticker: testo}. Creati a ogni pubblicazione PRIMA che i profili
         vengano protetti (premium.proteggi_azioni).
REGOLE   al massimo MAX caratteri; via le parentesi con altri alfabeti e i fatturati di anni fa (un numero vecchio e' peggio di nessun numero).
DEBUG    python -c "from cot_radar import chi_sono as c; print(c.breve('Codan Limited è un produttore...'))"
"""
import json
import os
import re

from .log import log

MAX, BASTA = 320, 150
_PARENTESI = re.compile(r"\s*\([^)]*[^\x00-\u024F’‘“”–—)][^)]*\)")
_SOLDI = re.compile(r",?\s+(?:e\s+|and\s+)?(?:con|with)\s+(?:un|una|a|ricavi|revenues?)?\s*[^.,;]*?(?:fatturato|ricavi|revenues?)\b[^;]*?(?=(?:\.(?!\d)|;|$))", re.I)


def breve(testo):
    """Una o due frasi pulite, oppure None."""
    s = _PARENTESI.sub("", str(testo or ""))
    s = re.sub(r"\s*[\[/][^\]/]{0,60}[ɐ-ʯˈˌː][^\]/]{0,60}[\]/]", "", s)          # la pronuncia: [ɛnˈvɪdiə]
    s = _SOLDI.sub("", s)
    s = re.sub(r"\s+([.,;])", r"\1", s)
    s = re.sub(r"\(\s*\)", "", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    if len(s) < 25:
        return None
    if s[-1] not in ".!?":
        s += "."
    fine, pos = "", 0
    for m in re.finditer(r"[.!?](?=\s+[A-ZÀ-Ý0-9«\"“]|$)", s):
        pezzo = s[pos:m.end()]
        # "Inc.", "Co.", "S.p.A.", "U.S.": il punto non chiude la frase
        if re.search(r"(?:\b(?:Inc|Ltd|Corp|Co|Cos|Bros|St|Dr|Mr|No|Jr|vs|ecc|etc|U\.S|N\.V|S\.A|S\.p\.A|A\.G)|\b[A-Z])\.$", pezzo) and m.end() < len(s):
            continue
        if fine and len(fine) + len(pezzo) > MAX:
            break
        fine, pos = s[:m.end()], m.end()
        if len(fine) >= BASTA:
            break
    fine = (fine or s).strip()
    if len(fine) > MAX + 100:
        fine = fine[:MAX].rsplit(" ", 1)[0].rstrip(",;: ") + "…"
    return fine


def lingue(profilo):
    """{"it": ..., "en": ...} con le descrizioni che ci sono."""
    d = (profilo or {}).get("desc") or {}
    it = d.get("trad") or (d.get("testo") if d.get("lingua") == "it" else None)
    en = d.get("testo") if d.get("lingua") == "en" else d.get("en")
    return {k: v for k, v in (("it", breve(it) if it else None), ("en", breve(en) if en else None)) if v}


FRASI = "https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/chi-sono"


def frasi():
    """Le frasi scritte apposta per chi non conosce l'azienda (funzione chi-sono): {"it": {ticker: frase}, "en": {...}}. {} se non risponde."""
    import urllib.request
    try:
        with urllib.request.urlopen(urllib.request.Request(FRASI, headers={"User-Agent": "edgevalor-sito"}), timeout=25) as r:
            d = json.loads(r.read().decode("utf-8"))
        return {k: {t: s for t, s in (d.get(k) or {}).items() if isinstance(s, str) and len(s) > 25} for k in ("it", "en", "soldi_it", "soldi_en")}
    except Exception as e:                  # noqa: BLE001 - restano le descrizioni di Wikipedia
        log.warning("chi sono: frasi non lette (%s)", type(e).__name__)
        return {}


def crea(dest, scritte=None):
    """Legge <dest>/profili/*.json (ancora in chiaro) e scrive i due file. -> numero di aziende con la descrizione italiana."""
    cart = os.path.join(dest, "profili")
    if not os.path.isdir(cart):
        return 0
    out = {"it": {}, "en": {}}
    for f in sorted(os.listdir(cart)):
        if not f.endswith(".json"):
            continue
        try:
            with open(os.path.join(cart, f), encoding="utf-8") as fh:
                p = json.load(fh)
        except (OSError, ValueError):
            continue
        t = (p or {}).get("t") or f[:-5]
        for k, v in lingue(p).items():
            out[k][t] = v
    scritte = frasi() if scritte is None else scritte
    for k in out:                           # la frase chiara vince sulla descrizione dell'enciclopedia
        out[k].update(scritte.get(k) or {})
    for k in ("soldi_it", "soldi_en"):      # da dove arrivano gli incassi: esiste solo nelle frasi scritte apposta
        out[k] = scritte.get(k) or {}
    for k, v in out.items():
        with open(os.path.join(dest, f"chi_sono_{k}.json"), "w", encoding="utf-8") as fh:
            json.dump(v, fh, ensure_ascii=False, separators=(",", ":"))
    log.info("chi sono: %d aziende in italiano, %d in inglese", len(out["it"]), len(out["en"]))
    return len(out["it"])

# -*- coding: utf-8 -*-
"""
strategy_btc.py - v9.483 BITCOIN DI STRATEGY (ex MicroStrategy) per il grafico di Bitcoin.

PERCHE' (Ya, 19/12/2026: "Strategy e' il piu' grande detentore: se vende o compra ne risente il prezzo di Bitcoin").
FONTE: le dichiarazioni 8-K di Strategy alla SEC (pubbliche; serve solo il contatto SEC_CONTATTO nel User-Agent, come
  per bilanci e insider). Ogni settimana riportano "As of <data>": bitcoin posseduti in totale e prezzo medio di carico.
COSA SI LEGGE: solo (data, posseduti, prezzo medio di carico). Acquisti e vendite = differenza tra una dichiarazione e
  la precedente, cosi' le vendite (estate 2026) si contano senza un formato a parte. Formati riconosciuti: tabelle
  "Aggregate BTC Holdings" (dal 2025) e testo "As of <data> ... holds approximately N bitcoin ... average purchase
  price of approximately $X" oppure "... aggregate purchase price of $Y billion" (prezzo medio = Y / N).
ARCHIVIO: <cartella>/strategy/stato.json = {"visti": [numeri delle dichiarazioni gia' lette], "punti": {data: [pos, costo]}}.
  Ogni giro legge solo le dichiarazioni nuove (al massimo MAX_PER_GIRO). Uscita: pubblico/strategy_btc.json =
  {"agg", "p": [[data, posseduti, prezzo medio di carico], ...]} (finisce nel sito in azioni/strategy_btc.json).
TEST SULLO STORICO (19/12/2026, 115 settimane): gli acquisti settimanali NON hanno anticipato il prezzo (settimane di
  grandi acquisti: Bitcoin in rialzo a 30 giorni 15 volte su 26). Prezzo sotto il costo medio di Strategy: 2 casi chiusi
  a 12 mesi (+49%, +141%), troppo pochi per una statistica. Sul grafico e' quindi CONTESTO (fatti), non un segnale.
ANOMALIE: un calo dei posseduti oltre 5.000 BTC in una settimana o un prezzo medio fuori scala si scartano e si
  segnalano nel log (Strategy ha venduto al massimo poche migliaia di BTC per volta).
DEBUG: python -c "from cot_radar import strategy_btc as s; print(s.leggi(s.testo(open('x.htm','rb').read())))"
"""
import html
import json
import os
import re
import time
import urllib.request
from datetime import date, datetime, timezone

from .log import log

CIK = "0001050446"
DAL = "2020-08-01"
MAX_PER_GIRO = 300
PAUSA = 0.15                      # la SEC chiede al massimo 10 richieste al secondo
CALO_MAX = 5000                   # calo dei posseduti in una dichiarazione oltre il quale il dato si scarta
MESI = {m: i + 1 for i, m in enumerate("January February March April May June July August September October November December".split())}
DATA = r"((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4})"


def _iso(s):
    m = re.match(r"(\w+) (\d{1,2}), (\d{4})", s)
    return "%s-%02d-%02d" % (m.group(3), MESI[m.group(1)], int(m.group(2)))


def _num(s):
    try:
        return float(s.replace(",", ""))
    except ValueError:
        return -1.0


def testo(b):
    """HTML della dichiarazione -> testo su una riga (spazi normalizzati)."""
    t = b.decode("utf-8", "ignore") if isinstance(b, bytes) else b
    t = html.unescape(re.sub(r"<[^>]+>", " ", t)).replace("\xa0", " ").replace("\u2009", " ")
    return re.sub(r"\s+", " ", t)


def leggi(t):
    """[(data, posseduti, prezzo medio di carico)] dal testo di una dichiarazione; [] se non ne parla."""
    out = []
    # 1) tabelle "Aggregate BTC Holdings": la data e' l'ultimo "As of <data>" prima della tabella; i posseduti sono il
    #    numero piu' grande senza "$" (tra 1.000 e 21 milioni); il prezzo medio e' il primo "$" senza milioni/miliardi
    #    dopo i posseduti
    for m in re.finditer(r"Aggregate BTC Holdings", t):
        dd = re.findall(r"As of " + DATA, t[max(0, m.start() - 900):m.start()])
        h = re.search(r"Average Purchase Price(?: \(\d\))?\s*(.*)", t[m.end():m.end() + 500])
        if not dd or not h:
            continue
        toks = re.findall(r"(\$?)\s*([\d,]+(?:\.\d+)?)\s*(million|billion)?(?:\s*\(\d\))?", h.group(1)[:220])
        piani = [(_num(v), i) for i, (d, v, u) in enumerate(toks) if not d and not u and 1000 <= _num(v) <= 21e6 and "," in v]
        if not piani:
            continue
        pos, ip = max(piani)
        costo = next((_num(v) for d, v, u in toks[ip + 1:] if d and not u and 1000 <= _num(v) <= 500000), None)
        if costo is None:
            costo = next((_num(v) for d, v, u in reversed(toks) if d and not u and 1000 <= _num(v) <= 500000), None)
        out.append((_iso(dd[-1]), pos, costo))
    if out:
        return out
    # 2) testo
    for m in re.finditer(r"[Aa]s of " + DATA + r",? [^.]{0,160}?(?:holds|held|hold|owned|owns)[^.]{0,40}?approximately ([\d,]+) bitcoins?(.{0,320})", t):
        pos, resto = _num(m.group(2)), m.group(3)
        a = re.search(r"average (?:purchase )?price of approximately \$([\d,]+)", resto)
        b = re.search(r"aggregate purchase price of (?:approximately )?\$([\d,.]+) (million|billion)", resto)
        costo = _num(a.group(1)) if a else (_num(b.group(1)) * (1e6 if b.group(2) == "million" else 1e9) / pos if b else None)
        out.append((_iso(m.group(1)), pos, round(costo) if costo else None))
    return out


def _get(url, ua, timeout=60):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Encoding": "identity"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except Exception as e:                              # noqa: BLE001
        log.warning("Strategy SEC %s: %s", url.rsplit("/", 1)[-1], getattr(e, "code", type(e).__name__))
        return None
    finally:
        time.sleep(PAUSA)


def dichiarazioni(ua, get=None):
    """[(data deposito, numero, documento)] degli 8-K dal DAL in poi, in ordine di data."""
    get = get or (lambda u: _get(u, ua))
    b = get("https://data.sec.gov/submissions/CIK%s.json" % CIK)
    if not b:
        return []
    d, out = json.loads(b), []

    def aggiungi(r):
        for i in range(len(r.get("form", []))):
            if r["form"][i] in ("8-K", "8-K/A") and r["filingDate"][i] >= DAL:
                out.append((r["filingDate"][i], r["accessionNumber"][i], r["primaryDocument"][i]))
    aggiungi(d.get("filings", {}).get("recent", {}))
    for f in d.get("filings", {}).get("files", []):
        x = get("https://data.sec.gov/submissions/" + f["name"])
        if x:
            aggiungi(json.loads(x))
    return sorted(set(out))


def pulisci(punti):
    """{data: [pos, costo]} -> [[data, pos, costo]] in ordine, senza i dati anomali (calo troppo grande, costo fuori scala)."""
    out, prec = [], None
    for d in sorted(punti):
        pos, costo = punti[d]
        if not (1000 <= pos <= 21e6) or (costo is not None and not (1000 <= costo <= 500000)):
            log.warning("Strategy: dato scartato il %s (posseduti %s, costo %s)", d, pos, costo)
            continue
        if prec is not None and pos < prec - CALO_MAX:
            log.warning("Strategy: calo di %d BTC il %s, dato scartato", prec - pos, d)
            continue
        out.append([d, int(pos), round(costo) if costo else None])
        prec = pos
    return out


def aggiorna(cartella, oggi=None, get=None, ua=None):
    """Legge le dichiarazioni nuove e scrive pubblico/strategy_btc.json. -> numero di punti. Mai bloccante."""
    if ua is None and get is None:
        from .fondamentali import _ua
        ua = _ua()
        if not ua:
            log.warning("Strategy: manca il contatto SEC_CONTATTO, resta il file di prima")
            return 0
    oggi = oggi or date.today()
    fs = os.path.join(cartella, "strategy", "stato.json")
    try:
        with open(fs) as fh:
            st = json.load(fh)
    except (OSError, ValueError):
        st = {}
    visti, punti = set(st.get("visti") or []), dict(st.get("punti") or {})
    g = get or (lambda u: _get(u, ua))
    elenco = dichiarazioni(ua, g)
    # v9.483 (Ya: "anche se la fonte si chiamera' pinco pallino") la data "agg" avanza solo se l'elenco SEC e' stato letto:
    # se la SEC cambia indirizzo o formato la data resta ferma e la sorveglianza manda l'email al fondatore
    letto = oggi.isoformat() if elenco else (st.get("letto") or "")
    if not elenco:
        log.warning("Strategy: elenco delle dichiarazioni SEC non letto, data di lettura ferma al %s", letto or "?")
    nuove = [x for x in elenco if x[1] not in visti][:MAX_PER_GIRO]
    lette = 0
    for dep, acc, doc in nuove:
        b = g("https://www.sec.gov/Archives/edgar/data/%s/%s/%s" % (int(CIK), acc.replace("-", ""), doc))
        if b is None:
            continue                                   # errore di rete: si riprova al giro dopo
        for d, pos, costo in leggi(testo(b)):
            punti[d] = [pos, costo]
            lette += 1
        visti.add(acc)
    os.makedirs(os.path.dirname(fs), exist_ok=True)
    with open(fs, "w") as fh:
        json.dump({"visti": sorted(visti), "punti": punti, "letto": letto}, fh, separators=(",", ":"))
    p = pulisci(punti)
    if p:
        dest = os.path.join(cartella, "pubblico", "strategy_btc.json")
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "w") as fh:
            json.dump({"agg": letto or oggi.isoformat(), "p": p}, fh, separators=(",", ":"))
        log.info("Strategy: %d dichiarazioni nuove (%d punti letti), %d punti dal %s; ultimo %s: %d BTC a %s $",
                 len(nuove), lette, len(p), p[0][0], p[-1][0], p[-1][1], p[-1][2])
    return len(p)

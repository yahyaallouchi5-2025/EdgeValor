# -*- coding: utf-8 -*-
"""
banche_live.py - v9.320 DECISIONI DI FED E BCE PUBBLICATE NEL MINUTO DELL'ANNUNCIO (Ya, 09/12/2026: "la Fed rilascia
sempre dopo pochi minuti ... gestire il flusso di chiamate nel caso dovesse fallire, senza rompere nulla").

PERCHE'
  La serie ufficiale del tasso (FRED: DFEDTARU/ECBDFR, usata da scenari.cambio) mostra il nuovo tasso solo dal giorno
  dopo: nell'Agenda l'esito restava "In arrivo domani" mentre tutti i canali avevano gia' la notizia.
FONTE (pubblica, senza chiave e senza costi)
  - Fed: feed RSS ufficiale dei comunicati di politica monetaria (federalreserve.gov/feeds/press_monetary.xml).
         Il comunicato FOMC esce alle 14:00 di Washington (20:00 in Italia) e contiene la nuova forchetta.
  - BCE: feed RSS ufficiale dei comunicati (ecb.europa.eu/rss/press.html), voce "Monetary policy decisions":
         contiene il nuovo tasso sui depositi.
CHIAMATE GIUSTE
  Gira nel ciclo dei prezzi live (ogni 15 minuti, solo a borse aperte). A ogni giro: 1 lettura leggera del feed per
  banca. La pagina del comunicato si scarica SOLO quando nel feed compare un comunicato nuovo (8 volte l'anno per banca).
SE QUALCOSA FALLISCE
  Ogni banca e' isolata: errore di rete, feed cambiato o testo non riconosciuto -> resta il valore del giro prima
  (oppure nulla). Mai un'eccezione verso il ciclo dei prezzi, mai numeri inventati: se il tasso non si legge con
  certezza, la pagina continua a usare la serie ufficiale del giorno dopo.
USCITA (in live.json, chiave "banche"): {"fed": {...}, "bce": {...}}
  fed: {"data": "AAAA-MM-GG" (Washington), "lo", "hi" (forchetta in %), "var" (punti, +0.25/-0.25/0), "id" (link)}
  bce: {"data": "AAAA-MM-GG" (Francoforte), "v" (tasso sui depositi in %), "var", "id"}
"""
import re
import time
import urllib.request
from email.utils import parsedate_to_datetime
from fractions import Fraction
from zoneinfo import ZoneInfo

from .log import log

FED_RSS = "https://www.federalreserve.gov/feeds/press_monetary.xml"
BCE_RSS = "https://www.ecb.europa.eu/rss/press.html"
TENTATIVI = 2                     # 2 tentativi brevi: se il sito e' lento, si riprova al giro dopo (15 minuti)


def _scarica(url, timeout=15):
    """Testo della pagina o None. Nessuna eccezione verso l'esterno."""
    for n in range(TENTATIVI):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (EdgeValor agenda)"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:
            log.warning("banche_live: %s non letto (tentativo %d, %s)", url.split("/")[2], n + 1, type(e).__name__)
            time.sleep(2)
    return None


def _voci(rss):
    """[(titolo, link, pubDate)] dal feed RSS, nell'ordine del feed (il piu' recente per primo)."""
    out = []
    for item in re.findall(r"<item>(.*?)</item>", rss or "", re.S):
        def campo(nome):
            m = re.search(rf"<{nome}>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</{nome}>", item, re.S)
            return m.group(1).strip() if m else ""
        out.append((campo("title"), campo("link"), campo("pubDate")))
    return out


def _giorno(pub, zona):
    """Giorno locale della banca dalla data RSS ("Wed, 9 Dec 2026 19:00:00 GMT") oppure None."""
    try:
        return parsedate_to_datetime(pub).astimezone(ZoneInfo(zona)).date().isoformat()
    except Exception:
        return None


def _num(t):
    """'4-1/4' -> 4.25 ; '3-3/4' -> 3.75 ; '4' -> 4.0 ; '1/4' -> 0.25 (forme dei comunicati Fed)."""
    t = t.strip()
    if "-" in t:
        a, b = t.split("-", 1)
        return float(int(a) + Fraction(b))
    return float(Fraction(t))


def leggi_fed(testo):
    """(lo, hi, var) dal comunicato FOMC, oppure None se il testo non e' riconosciuto con certezza."""
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", testo or ""))
    m = re.search(r"(raise|lower|maintain)\w* the target range for the federal funds rate"
                  r"(?: by ([0-9/\-]+) percentage point)? (?:at|to) ([0-9/\-]+) to ([0-9/\-]+) percent", t)
    if not m:
        return None
    verso, passo, lo, hi = m.groups()
    lo, hi = _num(lo), _num(hi)
    if not (0 <= lo < hi <= 25):                       # controllo di buon senso: forchetta valida
        return None
    var = 0.0 if verso == "maintain" else round((1 if verso == "raise" else -1) * _num(passo or "0"), 2)
    if verso != "maintain" and not var:
        return None
    return lo, hi, var


def leggi_bce(testo):
    """(tasso sui depositi, var) dal comunicato BCE, oppure None se il testo non e' riconosciuto con certezza."""
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", testo or ""))
    m = re.search(r"interest rates? on the deposit facility[^.]*?(?:to|at) (\d+\.\d+)\s?%", t)
    if not m:
        return None
    v = float(m.group(1))
    # cambio: "decided to lower the three key ECB interest rates by 25 basis points" oppure (2024-2025)
    #   "decided to lower the deposit facility rate - the rate through which ... - by 25 basis points"
    p = re.search(r"(raise|increase|lower|decrease|reduce|cut)\w* the (?:three key ECB interest rates|deposit facility rate)"
                  r"[^.]{0,160}? by (\d+) basis points", t)
    if not p:
        if re.search(r"keep the three key ECB interest rates unchanged|remain unchanged", t):
            return v, 0.0
        return None
    var = round((1 if p.group(1) in ("raise", "increase") else -1) * int(p.group(2)) / 100, 2)
    return v, var


def _banca(prima, rss_url, titolo, zona, leggi, chiavi):
    """Ultima decisione di una banca. prima = valore del giro prima (si riusa se il comunicato non e' cambiato)."""
    rss = _scarica(rss_url)
    if rss is None:
        return prima                                   # feed non raggiungibile: resta il giro prima
    voce = next((v for v in _voci(rss) if titolo in v[0]), None)
    if not voce:
        return prima                                   # nessun comunicato di decisione nel feed: niente da cambiare
    titolo_v, link, pub = voce
    if prima and prima.get("id") == link:
        return prima                                   # stesso comunicato: nessuna altra chiamata
    giorno = _giorno(pub, zona)
    testo = _scarica(link) if giorno else None
    r = leggi(testo) if testo else None
    if not r:
        log.warning("banche_live: comunicato %s non riconosciuto, resta il valore precedente", link.split("/")[-1])
        return prima
    out = dict(zip(chiavi, r))
    out.update(data=giorno, id=link)
    return out


def calcola(prima=None):
    """{"fed": {...}, "bce": {...}} - mai un'eccezione; con errori torna i valori del giro prima."""
    prima = prima if isinstance(prima, dict) else {}
    out = {}
    for nome, args in (("fed", (FED_RSS, "FOMC statement", "America/New_York", leggi_fed, ("lo", "hi", "var"))),
                       ("bce", (BCE_RSS, "Monetary policy decisions", "Europe/Berlin", leggi_bce, ("v", "var")))):
        try:
            v = _banca(prima.get(nome), *args)
        except Exception as e:                         # qualunque sorpresa: si tiene il giro prima
            log.warning("banche_live: %s non aggiornata (%s)", nome, type(e).__name__)
            v = prima.get(nome)
        if v:
            out[nome] = v
    return out

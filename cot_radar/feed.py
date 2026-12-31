# -*- coding: utf-8 -*-
"""
feed.py - v9.753 IL FEED DELLE NOTIZIE per l'Agente: che cosa e' successo oggi e ieri, da piu' fonti, gia' collegato ai mercati.

PERCHE' (Ya, 31/12/2026): "e' lui stesso agente che dovrebbe correlare e proporre il contesto inerente alle ultime (oggi o ieri), ma devono essere
          curiosi e interessanti"; "dare all'agente la possibilita' di collegarsi con un feed e farsi un suo ragionamento".
FLUSSO    sorveglianza.py (ogni ora) -> aggiorna(cartella) -> <cartella>/feed.json sul ramo "anomalie" -> web/js/44g_feed.js -> agente (3z9_racconta.js):
          l'agente sceglie, misura che cosa hanno fatto i mercati toccati e racconta. Qui non si scrive nessun commento: solo raccolta, scarto e collegamento.
FONTI     tabella FONTI. "acceso": False = pronta ma spenta. Le fonti ufficiali (Fed, BCE, energia USA, Istat, Banca d'Inghilterra, Banca del Giappone, Census,
          BEA, FDA, WTO) sono pubbliche. I GIORNALI restano spenti finche' non c'e' il consenso scritto dell'editore: per accenderne uno basta True.
SCARTO    comunicati di servizio (nomine, gare, sanzioni a ex dipendenti, verbali di comitati tecnici...): VIA. Quello che resta prende un voto: quanto tocca un
          mercato, quanto e' insolito (record, minimo dal..., prima volta), quanto pesa la fonte. Sotto SOGLIA non entra.
PORTALI   (Ya, 31/12/2026: "la chiamata alle news deve essere strategica per non stressare i loro portali") gli utenti non chiamano mai le fonti: leggono la nostra copia.
          Ogni fonte ha la sua fascia oraria (FASCE); una richiesta per turno, mai ripetuta, con ETag/Last-Modified: se non e' cambiato nulla il portale risponde 304 e non si scarica niente. Contatto dichiarato.
REGOLE    12 secondi al massimo; una fonte che non risponde non ferma le altre e restano le sue notizie di prima. Il nome della fonte non compare nel racconto (solo il collegamento all'originale).
DEBUG     python -m cot_radar.feed out_feed      (scrive il file e stampa che cosa ha tenuto e che cosa ha scartato)
"""
import hashlib
import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

from . import azioni as A
from .log import log

try:
    from zoneinfo import ZoneInfo
    ROMA = ZoneInfo("Europe/Rome")
except Exception:                                                    # noqa: BLE001  senza archivio dei fusi: ora solare
    ROMA = timezone(timedelta(hours=1))

VERSIONE, FILE, GIORNI, MASSIMO, SOGLIA = 1, "feed.json", 6, 60, 3
CONTATTO = "EdgeValor/1.0 (+https://edgevalor.com; info@edgevalor.com)"
# id: (nome IT, nome EN, indirizzo, lingua, mercati se il titolo non ne nomina, peso, acceso, testo riusabile)
FONTI = {
    "fed": ("Fed", "Fed", "https://www.federalreserve.gov/feeds/press_all.xml", "en", ["US10Y", "DXY", "SP500"], 2, True, True),
    "bce": ("BCE", "ECB", "https://www.ecb.europa.eu/rss/press.html", "en", ["EUR"], 2, True, True),
    "eia": ("Ufficio energia USA (EIA)", "US Energy Information Administration", "https://www.eia.gov/rss/todayinenergy.xml", "en", [], 2, True, True),
    "eia2": ("Ufficio energia USA (EIA)", "US Energy Information Administration", "https://www.eia.gov/rss/press_rss.xml", "en", [], 3, True, True),
    "istat": ("Istat", "Istat", "https://www.istat.it/feed/", "it", ["FTSEMIB"], 1, True, True),
    "boe": ("Banca d'Inghilterra", "Bank of England", "https://www.bankofengland.co.uk/rss/news", "en", ["GBP"], 1, True, True),
    "boj": ("Banca del Giappone", "Bank of Japan", "https://www.boj.or.jp/en/rss/whatsnew.xml", "en", ["JPY"], 1, True, True),
    "census": ("Census Bureau USA", "US Census Bureau", "https://www.census.gov/economic-indicators/indicator.xml", "en", ["SP500", "DXY"], 1, True, True),
    "fda": ("FDA", "FDA", "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml", "en", [], 1, True, True),
    "wto": ("WTO", "WTO", "https://www.wto.org/library/rss/latest_news_e.xml", "en", [], 1, True, True),
    "sec": ("SEC", "SEC", "https://www.sec.gov/news/pressreleases.rss", "en", ["SP500"], 1, True, True),
    "bea": ("Ufficio statistico USA (BEA)", "US Bureau of Economic Analysis", "https://www.bea.gov/rss/rss.xml", "en", ["SP500", "DXY"], 1, True, True),
    # --- GIORNALI: pronti e spenti. Ya, 31/12/2026: "mi hanno confermato e autorizzato... ti mando lo screen; basta un off se non te lo do"
    "yahoo": ("Yahoo Finanza", "Yahoo Finance", "https://finance.yahoo.com/news/rssindex", "en", [], 2, False, False),
    "investing": ("Investing.com", "Investing.com", "https://it.investing.com/rss/news.rss", "it", [], 2, False, False),
}
# QUANDO SI LEGGE (Ya, 31/12/2026: "ogni ora un campione"): (dalle, alle, ogni quante ore) in ora di Roma, attorno all'ora in cui la fonte pubblica di solito.
# Fuori fascia, di notte e nel fine settimana: una volta ogni FUORI ore. I giornali: ogni 2 ore, meta' alle ore pari e meta' alle dispari.
FASCE = {"fed": (15, 22, 1), "bce": (9, 18, 2), "eia": (15, 18, 1), "eia2": (17, 20, 2), "istat": (10, 13, 1), "boe": (8, 14, 2), "boj": (1, 9, 2), "census": (14, 17, 1),
         "fda": (15, 23, 3), "wto": (9, 18, 4), "sec": (15, 23, 3), "bea": (14, 17, 1), "yahoo": (7, 23, 2), "investing": (7, 23, 2)}
FUORI = 6
# parola -> mercati toccati (sigle del terminale). Il primo della lista e' quello di cui si parla
TEMI = [
    (r"\b(?:crude|oil|petroleum|brent|wti|opec|hormuz|tankers?|petrolio|greggio|barili?)\b", ["WTI", "BRENT"]),
    (r"\b(?:diesel|gasoline|jet fuel|refiner\w*|benzina|gasolio|raffineri\w*)\b", ["GASOLINE", "WTI"]),
    (r"\b(?:natural gas|lng|gas storage|gas inventor\w*|gas naturale|stoccagg\w*)\b", ["NATGAS"]),
    (r"\b(?:gold|oro)\b", ["GOLD"]), (r"\b(?:silver|argento)\b", ["SILVER"]), (r"\b(?:copper|rame)\b", ["COPPER"]),
    (r"\b(?:wheat|corn|soy\w*|grain|grano|mais|soia)\b", ["WHEAT", "CORN"]), (r"\b(?:bitcoin|crypto\w*|stablecoins?|digital euro|euro digitale)\b", ["BTC"]),
    (r"\b(?:federal open market|fomc|federal funds)\b", ["US10Y", "DXY", "SP500"]),
    (r"\b(?:monetary policy|interest rates?|rate decision|politica monetaria|tassi)\b", []),
    (r"\b(?:tariffs?|duties|trade war|dazi)\b", ["SP500", "EM"]), (r"\b(?:trade deficit|international trade|trade in goods)\b", ["DXY", "SP500"]),
    (r"\b(?:inflation|consumer prices?|wage\w*|inflazione|prezzi al consumo|retribuzion\w*|salari)\b", []),
    (r"\b(?:housing|home sales|residential|construction)\b", ["SP500", "US10Y"]), (r"\b(?:durable goods|retail sales|manufactur\w*|gdp|pil|employment|occupa\w*|disoccupa\w*|fiducia|confidence)\b", []),
    (r"\b(?:nasdaq|wall street|s&p 500|stocks?|azionari\w*)\b", ["SP500", "NASDAQ"]), (r"\b(?:china|cina|chinese|cines\w*)\b", ["EM"]),
]
VIA = re.compile(r"\b(?:enforcement action|terminat\w+ of enforcement|former employees?|thresholds?|appoint\w*|nomin\w*|advisory panel|court of directors|money markets? committee|community reinvestment|"
                 r"invites? comment|request(?:s)? comment|webinar|factsheet|video message|anniversary|calendar|vacanc\w*|procurement|statistical release schedule|conference|workshop|seminar|speech at|opening remarks|"
                 r"charg\w+|settle\w*|obtains?|whistleblower|names? |to host|roundtable|small business|state(?:s)? personal|by county|metropolitan|puerto rico|trust fund|chairs programme|trade capacity|capacity building|concors[oi]|gar[ae]|procedur[ae]|bando|cig\b|affidament\w*|delibera\w*|certificat\w*|avvis[oi]|presidenti|volume|convegn\w*|seminari\w*|"
                 r"rilevazion\w*|questionari\w*|collateral|account(?:s)? \(|market operations|list of|monthly report of|outright purchases|t-bill|loans by|principal figures|standards advisory|decisions taken by the governing council|lloyd.s)\b", re.I)
FORTE = re.compile(r"\b(?:record|highest|lowest|since (?:19|20)\d\d|first time|for the first time|surg\w*|plung\w*|soar\w*|tumbl\w*|shortage\w*|disrupt\w*|bypass\w*|hormuz|unexpected\w*|minutes of the federal open market|"
                   r"halt\w*|ban(?:s|ned)?|crisis|war\b|sanctions?|massim[oi]|minim[oi] (?:dal|storic\w*)|croll\w*|balz\w*|flett\w*|record storic\w*|prima volta|approves? first|first treatment|double\w*|half)\b", re.I)
MEDIO = re.compile(r"\b(?:increas\w*|decreas\w*|rais\w*|cut\w*|lower\w*|higher|expects?|forecast\w*|grow\w*|fell|rose|declin\w*|recover\w*|deficit|minutes|decision|aument\w*|calo|cresc\w*|sale|scende|rallent\w*|acceler\w*|fiducia|inflazione|stima)\b", re.I)


def _pulito(s, n):
    s = html.unescape(re.sub(r"<!\[CDATA\[|\]\]>", "", s or ""))
    s = html.unescape(re.sub(r"<[^>]+>", " ", s))
    s = re.sub(r"\s+", " ", s).strip()
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def _campo(x, *nomi):
    for t in nomi:
        m = re.search(rf"(?is)<{t}\b[^>]*>(.*?)</{t}>", x)
        if m and m.group(1).strip():
            return m.group(1)
    return ""


def _data(s):
    """Ora della notizia in UTC, oppure None. Accetta "Wed, 30 Dec 2026 09:00:00 EST" e "2026-12-30T10:00:00Z"."""
    s = re.sub(r"\s+", " ", (s or "").strip())
    for f in (lambda: parsedate_to_datetime(s), lambda: datetime.fromisoformat(s.replace("Z", "+00:00"))):
        try:
            d = f()
            return (d if d.tzinfo else d.replace(tzinfo=timezone.utc)).astimezone(timezone.utc)
        except Exception:                                            # noqa: BLE001
            continue
    return None


def voto(titolo, testo, fonte):
    """(punti, mercati, motivo dello scarto). Punti sotto SOGLIA = comunicato di routine."""
    if VIA.search(titolo):
        return 0, [], "routine"
    base, peso, mercati = FONTI[fonte][4], FONTI[fonte][5], []
    for r, m in TEMI:
        if re.search(r, titolo, re.I):
            mercati += [k for k in (m or base) if k not in mercati]
    if not mercati and testo:
        for r, m in TEMI:
            if m and re.search(r, testo[:260], re.I):
                mercati += [k for k in m if k not in mercati]
    n = (2 if mercati else 0) + (3 if FORTE.search(titolo) else 2 if FORTE.search(testo[:260]) else 1 if MEDIO.search(titolo + " " + testo[:160]) else 0) + peso - 1
    return n, mercati[:3], "" if n >= SOGLIA else "poco rilevante"


def leggi(xml, fonte, ora=None):
    """Notizie di una fonte (RSS o Atom), gia' votate. Ritorna (tenute, scartate)."""
    ora, su, giu = ora or datetime.now(timezone.utc), [], []
    for x in re.findall(r"(?is)<(?:item|entry)\b.*?</(?:item|entry)>", xml or "")[:60]:
        t, d = _pulito(_campo(x, "title"), 220), _data(_pulito(_campo(x, "pubDate", "dc:date", "published", "updated"), 60))
        u = _pulito(_campo(x, "link", "guid"), 400) or (re.search(r'<link[^>]+href="([^"]+)"', x) or [None, ""])[1]
        if not t or not d or not re.match(r"https?://", u) or not (ora - timedelta(days=GIORNI) <= d <= ora + timedelta(hours=2)):
            continue
        r = _pulito(_campo(x, "description", "summary", "content:encoded"), 900) if FONTI[fonte][7] else ""
        r = "" if r.lower().startswith(t.lower()[:60]) and len(r) < len(t) + 30 else r
        n, m, no = voto(t, r, fonte)
        v = {"id": hashlib.sha1((fonte + u).encode()).hexdigest()[:12], "d": d.isoformat(timespec="minutes").replace("+00:00", "Z"), "f": fonte, "t": t, "r": r, "u": u, "l": FONTI[fonte][3], "m": m, "n": n}
        (giu if no else su).append(dict(v, no=no) if no else v)
    return su, giu


def _scarica(url, segno=None):
    """(testo, segno). `segno` = (ETag, Last-Modified) della volta prima: se il portale risponde "niente di nuovo" (304) non si scarica nulla e il testo e' "".
    None = non risponde. Un solo tentativo: un portale in difficolta' non si insiste, ci si riprova al giro dopo."""
    h = {"User-Agent": CONTATTO, "Accept": "application/rss+xml, application/xml, text/xml, */*"}
    if segno and segno[0]:
        h["If-None-Match"] = segno[0]
    if segno and segno[1]:
        h["If-Modified-Since"] = segno[1]
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=12) as r:
            b, nuovo = r.read(900_000), [r.headers.get("ETag"), r.headers.get("Last-Modified")]
        try:
            return b.decode("utf-8"), nuovo
        except UnicodeDecodeError:                                   # l'ufficio energia USA scrive in Latin-1
            return b.decode("cp1252", "replace"), nuovo
    except urllib.error.HTTPError as e:
        if e.code == 304:
            return "", segno
        log.info("feed: %s risponde %s", url.split("/")[2], e.code)
    except Exception as e:                                           # noqa: BLE001
        log.info("feed: %s non risponde (%s)", url.split("/")[2], type(e).__name__)
    return None, segno


def _verbali(v):
    """Verbali della Fed: il titolo dice solo la data. Dal documento (pubblico dominio) si prendono le frasi su rischi, inflazione e tassi: l'agente ragiona su quelle."""
    doc = _scarica(v["u"])[0]
    link = re.search(r'href="(/monetarypolicy/fomcminutes\d+\.htm)"', doc or "")
    if link:
        doc = _scarica("https://www.federalreserve.gov" + link.group(1))[0] or doc
    t = _pulito(re.sub(r"(?is)<(?:script|style|nav|header|footer)\b.*?</(?:script|style|nav|header|footer)>", " ", doc or ""), 400_000)
    i = max(t.rfind(x) for x in ("Discussion of Current Conditions", "Views on Current Conditions"))
    fr = [f.strip() for f in re.split(r"(?<=[.])\s+(?=[A-Z])", t[i + 60 if i >= 0 else 0:])]
    fr = [f for f in fr if 60 < len(f) < 420 and re.search(r"\b(?:participants|members|several|most|almost all|some|majority)\b", f, re.I) and re.search(r"\b(?:inflation|rate|risks?|labor market|target range|energy|tariff\w*)\b", f, re.I)]
    out, n = [], 0
    for f in [x for x in fr if re.search(r"\b(?:almost all|most|majority|several|many|vast)\b", x, re.I)][:14]:
        if n + len(f) > 1700:
            break
        out.append(f)
        n += len(f)
    return " ".join(out)


def tocca(fonte, ora, letto):
    """True se questa fonte va letta adesso. `letto` = ora dell'ultima lettura (testo ISO) o None. Mezz'ora di tolleranza: i giri non partono mai al minuto esatto."""
    if not letto:
        return True
    passate, qui = (ora - datetime.fromisoformat(letto.replace("Z", "+00:00"))).total_seconds() / 3600 + .5, ora.astimezone(ROMA)
    da, a, ogni = FASCE.get(fonte, (8, 20, 2))
    if qui.weekday() < 5 and da <= qui.hour <= a:
        if not FONTI[fonte][7] and passate < 6:                      # giornali: a turno, pari e dispari
            return passate >= ogni and qui.hour % 2 == sorted(k for k, x in FONTI.items() if not x[7]).index(fonte) % 2
        return passate >= ogni
    return passate >= FUORI


def aggiorna(cartella, ora=None, scarica=_scarica, prima=None):
    """Aggiorna <cartella>/feed.json. Ritorna il contenuto (anche se una fonte non ha risposto: restano le sue notizie di prima)."""
    ora, f = ora or datetime.now(timezone.utc), os.path.join(cartella, FILE)
    prima = prima if prima is not None else A._leggi(f) or {}
    vecchie, accese = {v["id"]: v for v in (prima.get("L") or []) if v.get("f") in FONTI} if prima.get("v") == VERSIONE else {}, [k for k, x in FONTI.items() if x[6]]
    vs, letto = prima.get("segni") or {}, dict(prima.get("letto") or {}) if prima.get("v") == VERSIONE else {}
    turno = [k for k in accese if tocca(k, ora, letto.get(k))]
    with ThreadPoolExecutor(6) as ex:
        esiti = dict(zip(turno, ex.map(lambda k: scarica(FONTI[k][2], vs.get(k) if letto.get(k) else None), turno)))
    segni = {k: (esiti[k][1] if k in esiti else vs.get(k)) for k in accese if (esiti[k][1] if k in esiti else vs.get(k))}
    letto.update({k: ora.isoformat(timespec="minutes").replace("+00:00", "Z") for k in turno})
    L, stato, visti = [], {}, set()
    for k in accese:
        testo = esiti[k][0] if k in esiti else ""
        if not testo:                                                # "" = niente di nuovo o non e' il suo turno, None = non risponde: restano le notizie di prima
            L += [v for v in vecchie.values() if v["f"] == k]
            stato[k] = "non e' il suo turno" if k not in esiti else "ferma" if testo is None else "niente di nuovo"
            continue
        su, giu = leggi(testo, k, ora)
        stato[k] = f"{len(su)} tenute, {len(giu)} scartate"
        L += su
    da = (ora - timedelta(days=GIORNI)).isoformat()
    out = []
    for v in sorted(L, key=lambda v: (v["d"], v["n"]), reverse=True):
        chiave = re.sub(r"\W+", " ", v["t"].lower())[:70]
        if v["d"] < da or chiave in visti:
            continue
        visti.add(chiave)
        if v["f"] == "fed" and re.search(r"minutes of the federal open market", v["t"], re.I):
            v["r"] = (vecchie.get(v["id"]) or {}).get("r") or (_verbali(v) if scarica is _scarica else "")
        out.append(v)
    out = out[:MASSIMO]
    r = {"v": VERSIONE, "agg": ora.isoformat(timespec="minutes").replace("+00:00", "Z"), "fonti": {k: [FONTI[k][0], FONTI[k][1]] for k in accese}, "segni": segni, "letto": letto, "L": out}
    if not out and vecchie and turno and all(esiti[k][0] is None for k in turno):      # nessun portale raggiungibile: problema nostro di rete, si tiene tutto com'era
        log.warning("feed: nessuna notizia raccolta, resta il file di prima (%s)", json.dumps(stato))
        return prima
    os.makedirs(cartella, exist_ok=True)
    A._scrivi(f, r)
    log.warning("feed: %d notizie; %s", len(out), json.dumps(stato, ensure_ascii=False))
    return r


if __name__ == "__main__":
    D0 = sys.argv[1] if len(sys.argv) > 1 else "out_feed"
    R = aggiorna(D0)
    for v in R["L"]:
        print(v["d"][:16], v["n"], v["f"], ",".join(v["m"]), "|", v["t"][:120], "|", len(v["r"]))

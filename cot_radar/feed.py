# -*- coding: utf-8 -*-
"""
feed.py - v9.753 IL FEED DELLE NOTIZIE per l'Agente: che cosa e' successo oggi e ieri, da piu' fonti, gia' collegato ai mercati.

PERCHE' (Ya, 31/12/2026): "e' lui stesso agente che dovrebbe correlare e proporre il contesto inerente alle ultime (oggi o ieri), ma devono essere
          curiosi e interessanti"; "dare all'agente la possibilita' di collegarsi con un feed e farsi un suo ragionamento".
FLUSSO    sorveglianza.py (ogni ora) -> aggiorna(cartella) -> <cartella>/feed.json sul ramo "anomalie" -> web/js/44g_feed.js -> agente (3z9_racconta.js):
          l'agente sceglie, misura che cosa hanno fatto i mercati toccati e racconta. Qui non si scrive nessun commento: solo raccolta, scarto e collegamento.
FONTI     tabella FONTI. "acceso": False = pronta ma spenta. Le fonti ufficiali (Fed, BCE, energia USA, Istat, Banca d'Inghilterra, Banca del Giappone, Census,
          BEA, FDA, WTO, Casa Bianca, Commissione UE...) sono pubbliche. I GIORNALI (ultimo campo False = testo non riusabile) si accendono uno per uno. YAHOO acceso il 1/1/2027 con il si' esplicito di Ya, che ha
          il loro consenso e se ne assume la responsabilita'. Condizione: "solo se le prendiamo e le contestualizziamo, non vogliono copia incolla". Investing: nessun consenso, resta spento.
PAROLE    v9.758: ogni notizia nuova passa dalla funzione notizie-parole, che scrive il fatto in italiano e in inglese CON PAROLE NOSTRE (campi "it" e "en"). Il titolo originale di un giornale non si
          scrive mai: ne' qui ne' nei log. Se la funzione non risponde o il testo somiglia troppo all'originale (copiata), la notizia del giornale non esce; quelle ufficiali escono com'erano.
DOPPIONI  (Ya, 1/1/2027: "non voglio duplicati... quella che arriva prima, fresca e recente, si prende") lo stesso fatto da due fonti resta una volta sola: vince l'ora di pubblicazione piu' vecchia, e cio'
          che e' gia' online non si sostituisce. Lo riconosce il modello (anche in lingue diverse) e, se manca, il confronto delle parole (stessa).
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
import urllib.parse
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

VERSIONE, FILE, GIORNI, MASSIMO, SOGLIA = 1, "feed.json", 6, 90, 3
GIORNI_GIORNALI, MAX_GIORNALI, A_VOLTA = 2, 60, 40                   # un giornale ne pubblica decine al giorno: contano solo le ultime 48 ore, mai piu' di 60, al massimo 40 per chiamata
MERCATI = set("EUR GBP JPY CHF CAD AUD NZD MXN DXY SP500 NASDAQ DOW RUSSELL NIKKEI EM VIX GOLD SILVER COPPER PLATINUM PALLADIUM WTI BRENT NATGAS GASOLINE CORN WHEAT SOY COFFEE SUGAR COCOA COTTON US10Y BTC ETH FTSEMIB".split())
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
    # --- v9.758 (Ya, 1/1/2027: "che fine hanno fatto le news fresche?"): nei giorni di festa gli uffici di statistica tacciono, chi governa no. Il 31/12 alle 22:36 la Casa Bianca alzava i dazi
    #     sulle auto canadesi e qui non c'era. Atti pubblici, riusabili (Casa Bianca: pubblico dominio; Commissione UE e banca centrale australiana: CC BY 4.0). Entrano solo se toccano un mercato
    "casabianca": ("Casa Bianca", "White House", "https://www.whitehouse.gov/news/feed/", "en", [], 2, True, True),
    "ue": ("Commissione europea", "European Commission", "https://ec.europa.eu/commission/presscorner/api/rss?language=en", "en", [], 1, True, True),
    "boc": ("Banca del Canada", "Bank of Canada", "https://www.bankofcanada.ca/content_type/press-releases/feed/", "en", ["CAD"], 1, True, True),
    "rba": ("Banca centrale australiana", "Reserve Bank of Australia", "https://www.rba.gov.au/rss/rss-cb-media-releases.xml", "en", ["AUD"], 1, True, True),
    # --- GIORNALI. Yahoo: acceso da Ya il 1/1/2027, solo con parole nostre (vedi _riscrivi e copiata). Investing: spento finche' non c'e' il consenso
    # v9.763 il flusso generale di Yahoo (news/rssindex) e' stato chiuso da loro il 6/10/2026 e risponde 404: questo e' quello pubblico per simboli, con indici, grandi titoli, oro, petrolio, Bitcoin e cambio
    # v9.769 ogni indirizzo da' solo le ultime 20 e i grandi titoli coprivano tutto: tre elenchi (borse e aziende, materie prime, cambi e crypto), tre richieste l'ora in tutto. "|" separa gli indirizzi
    "yahoo": ("Yahoo Finanza", "Yahoo Finance", "|".join("https://feeds.finance.yahoo.com/rss/2.0/headline?s=" + s + "&region=US&lang=en-US" for s in (
        "%5EGSPC,%5EIXIC,%5EDJI,%5ETNX,NVDA,AAPL,MSFT,TSLA,AMZN", "GC%3DF,SI%3DF,CL%3DF,BZ%3DF,NG%3DF,HG%3DF", "EURUSD%3DX,JPY%3DX,DX-Y.NYB,BTC-USD,ETH-USD",
        # v9.799 (Ya, 1/1/2027: "non vedo l'agente che mi propone notizie inerenti a settori o aziende") cinque elenchi per settore: chip e software, finanza, salute, energia e industria, consumi
        "GOOGL,META,AVGO,AMD,MU,PLTR,ORCL,NFLX", "JPM,BAC,GS,V,BRK-B", "LLY,UNH,PFE,MRNA,NVO", "XOM,CVX,BA,CAT,GE", "WMT,COST,NKE,MCD,DIS")), "en", [], 2, True, False),
    "benzinga": ("Benzinga", "Benzinga", "", "en", [], 2, True, False),                                  # indirizzo vuoto: la legge notizie-parole, e solo se c'e' la chiave BENZINGA_API_KEY
    "investing": ("Investing.com", "Investing.com", "https://it.investing.com/rss/news.rss", "it", [], 2, False, False),
}
# QUANDO SI LEGGE (Ya, 1/1/2027: "fonti ufficiali, ogni 1h aggiornamenti"): (dalle, alle) in ora di Roma, attorno all'ora in cui la fonte pubblica di solito: li' una volta ogni ora.
# Fuori fascia, di notte e nel fine settimana: una volta ogni FUORI ore. True = ogni ora sempre, anche di notte e nei giorni di festa: chi governa e i giornali non chiudono.
FASCE = {"fed": (15, 22), "bce": (9, 18), "eia": (15, 18), "eia2": (17, 20), "istat": (10, 13), "boe": (8, 14), "boj": (1, 9), "census": (14, 17), "fda": (15, 23), "wto": (9, 18),
         "sec": (15, 23), "bea": (14, 17), "ue": (9, 20), "boc": (14, 18), "rba": (1, 9), "casabianca": (0, 23, True), "yahoo": (0, 23, True), "benzinga": (0, 23, True), "investing": (0, 23, True)}
SOLO_MERCATI = {"casabianca", "ue"}                                  # chi parla di tutto: senza un mercato toccato la notizia non entra, qualunque sia il resto
RUBRICHE = {"casabianca": re.compile(r"presidential actions|fact sheets", re.I)}                                  # della Casa Bianca solo gli atti firmati e le loro schede: mai i comunicati di parte
FUORI = 6
# parola -> mercati toccati (sigle del terminale). Il primo della lista e' quello di cui si parla
TEMI = [
    (r"\b(?:canad\w*)\b", ["CAD"]), (r"\b(?:mexic\w*|messic\w*)\b", ["EM"]),
    (r"\b(?:crude|oil|petroleum|brent|wti|opec|hormuz|tankers?|petrolio|greggio|barili?)\b", ["WTI", "BRENT"]),
    (r"\b(?:diesel|gasoline|jet fuel|refiner\w*|benzina|gasolio|raffineri\w*)\b", ["GASOLINE", "WTI"]),
    (r"\b(?:natural gas|lng|gas storage|gas inventor\w*|gas naturale|stoccagg\w*)\b", ["NATGAS"]),
    (r"\b(?:gold|oro)\b", ["GOLD"]), (r"\b(?:silver|argento)\b", ["SILVER"]), (r"\b(?:copper|rame)\b", ["COPPER"]),
    (r"\b(?:wheat|corn|soy\w*|grain|grano|mais|soia)\b", ["WHEAT", "CORN"]), (r"\b(?:bitcoin|crypto\w*|stablecoins?|digital euro|euro digitale)\b", ["BTC"]),
    (r"\b(?:federal open market|fomc|federal funds)\b", ["US10Y", "DXY", "SP500"]),
    (r"\b(?:monetary policy|interest rates?|rate decision|politica monetaria|tassi)\b", []),
    (r"\b(?:tariffs?|duties|trade war|dazi|adjust\w* imports|section 232|section 301)\b", ["SP500", "EM"]), (r"\b(?:semiconductor\w*|chips?|semiconduttor\w*)\b", ["NASDAQ"]), (r"\b(?:federal reserve|fed chair\w*|policy rate)\b", ["US10Y", "DXY"]), (r"\b(?:trade deficit|international trade|trade in goods)\b", ["DXY", "SP500"]),
    (r"\b(?:inflation|consumer prices?|wage\w*|inflazione|prezzi al consumo|retribuzion\w*|salari)\b", []),
    (r"\b(?:housing|home sales|residential|construction)\b", ["SP500", "US10Y"]), (r"\b(?:durable goods|retail sales|manufactur\w*|gdp|pil|employment|occupa\w*|disoccupa\w*|fiducia|confidence)\b", []),
    (r"\b(?:nasdaq|wall street|s&p 500|stocks?|azionari\w*)\b", ["SP500", "NASDAQ"]), (r"\b(?:china|cina|chinese|cines\w*)\b", ["EM"]),
]
VIA = re.compile(r"\b(?:enforcement action|terminat\w+ of enforcement|former employees?|thresholds?|appoint\w*|nomin\w*|advisory panel|court of directors|money markets? committee|community reinvestment|"
                 r"invites? comment|request(?:s)? comment|webinar|factsheet|video message|anniversary|calendar|vacanc\w*|procurement|statistical release schedule|conference|workshop|seminar|speech at|opening remarks|"
                 r"charg\w+|settle\w*|obtains?|whistleblower|names? |to host|roundtable|small business|state(?:s)? personal|by county|metropolitan|puerto rico|trust fund|chairs programme|trade capacity|capacity building|concors[oi]|gar[ae]|procedur[ae]|bando|cig\b|affidament\w*|delibera\w*|certificat\w*|avvis[oi]|presidenti|volume|convegn\w*|seminari\w*|"
                 r"rilevazion\w*|questionari\w*|collateral|account(?:s)? \(|market operations|list of|monthly report of|outright purchases|t-bill|loans by|principal figures|standards advisory|decisions taken by the governing council|lloyd.s)\b", re.I)
FORTE = re.compile(r"\b(?:record|highest|lowest|since (?:19|20)\d\d|first time|for the first time|surg\w*|plung\w*|soar\w*|tumbl\w*|shortage\w*|disrupt\w*|bypass\w*|hormuz|unexpected\w*|minutes of the federal open market|"
                   r"increasing tariffs|(?:raises?|new|imposes?|higher|additional) (?:tariffs?|duties)|tariffs? on|section 232|adjust\w* imports|halt\w*|ban(?:s|ned)?|crisis|war\b|sanctions?|massim[oi]|minim[oi] (?:dal|storic\w*)|croll\w*|balz\w*|flett\w*|record storic\w*|prima volta|approves? first|first treatment|double\w*|half)\b", re.I)
MEDIO = re.compile(r"\b(?:increas\w*|decreas\w*|rais\w*|cut\w*|lower\w*|higher|expects?|forecast\w*|grow\w*|fell|rose|declin\w*|recover\w*|deficit|minutes|decision|aument\w*|calo|cresc\w*|sale|scende|rallent\w*|acceler\w*|fiducia|inflazione|stima)\b", re.I)


# titoli dei giornali che non sono un fatto: consigli, classifiche, risparmio personale, domande. Si scartano prima, senza spendere una chiamata
FUFFA = re.compile(r"\b(?:stocks? to (?:buy|watch|own|sell)|best (?:stocks?|cards?|rates?|etfs?|savings|cds?|mortgage|credit|high-yield)|should (?:you|i)|how (?:to|much|i|you)|here(?:'|’)?s (?:why|what|how)|what to (?:know|expect|watch)|"
                   r"jim cramer|cramer|zacks|motley fool|millionaire|retire\w*|social security|i(?:'|’)?m (?:\d+|a )|my (?:husband|wife|mother|father|son|daughter)|horoscope|mortgage rates? today|savings (?:account|rate)s? today|"
                   r"\d+ (?:stocks|reasons|things|ways|etfs|dividend)|top \d+|price prediction|is it time to|why i |opinion|podcast|watch live|live updates?)\b|\?\s*$", re.I)
COMUNI = set("the and for with from that this into over after before amid says said will would could than more most have has had its their about year years week month today quarter percent "
             "del della delle degli dei dal dalla con per che sono alla allo agli nel nella anno anni oggi mese settimana dopo prima contro tra fra una uno sul sulla president donald record high low hits new shares stock stocks price prices market markets massimo minimo storico prezzi prezzo titolo azioni borsa mercato mercati".split())
SALE = re.compile(r"\b(?:ris\w+|rais\w+|rose|gain\w*|jump\w*|climb\w*|surg\w*|soar\w*|increas\w*|higher|up|sal\w+|aument\w*|cresc\w*|rialz\w*|alz\w+)\b", re.I)
SCENDE = re.compile(r"\b(?:fall\w*|fell|drop\w*|declin\w*|cut\w*|slip\w*|slid\w*|tumbl\w*|plung\w*|lower\w*|down|scend\w*|sces\w+|cal[aoi]\w*|ribass\w*|tagli\w*|riduc\w*)\b", re.I)


def _chiavi(t):
    """Le parole che contano di un titolo: radice di 5 lettere, cifre intere, senza le parole comuni."""
    return {w if w[0].isdigit() else w[:5] for w in re.findall(r"[a-zà-ù]{3,}|\d+(?:[.,]\d+)?", (t or "").lower()) if w not in COMUNI}


def stessa(a, b, quota=.6, minimo=3):
    """True se due testi raccontano lo stesso fatto. Riserva per quando il modello non c'e': molte parole in comune e nessun verso opposto ("sale" contro "scende")."""
    x, y = _chiavi(a), _chiavi(b)
    n = len(x & y)
    if n < minimo or n / max(1, min(len(x), len(y))) < quota:
        return False
    def verso(t):                                                    # il primo verbo di verso: "sale ... tagli" = +1, "scende ... alza" = -1
        su, giu = SALE.search(t), SCENDE.search(t)
        return 0 if not su and not giu else 1 if su and (not giu or su.start() < giu.start()) else -1
    return verso(a) * verso(b) >= 0


def copiata(originale, nostro, fila=6):
    """True se il nostro testo riprende l'originale: `fila` parole uguali di seguito (nomi e cifre compresi), oppure tutte le parole del titolo nello stesso ordine."""
    a, b = re.findall(r"\w+", (originale or "").lower()), re.findall(r"\w+", (nostro or "").lower())
    if not a or not b:
        return False
    k = min(fila, max(4, len(a)))
    gruppi = {tuple(a[i:i + k]) for i in range(len(a) - k + 1)}
    return any(tuple(b[i:i + k]) in gruppi for i in range(len(b) - k + 1))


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


def _ore(d):
    return datetime.fromisoformat(d.replace("Z", "+00:00")).timestamp() / 3600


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
    if fonte in SOLO_MERCATI and not mercati:
        return 0, [], "nessun mercato toccato"
    n = (2 if mercati else 0) + (3 if FORTE.search(titolo) else 2 if FORTE.search(testo[:260]) else 1 if MEDIO.search(titolo + " " + testo[:160]) else 0) + peso - 1
    return n, mercati[:3], "" if n >= SOGLIA else "poco rilevante"


def leggi(xml, fonte, ora=None):
    """Notizie di una fonte (RSS o Atom), gia' votate. Ritorna (tenute, scartate)."""
    ora, su, giu = ora or datetime.now(timezone.utc), [], []
    for x in re.findall(r"(?is)<(?:item|entry)\b.*?</(?:item|entry)>", xml or "")[:60]:
        t, d = _pulito(_campo(x, "title"), 220), _data(_pulito(_campo(x, "pubDate", "dc:date", "published", "updated"), 60))
        u = _pulito(_campo(x, "link", "guid"), 400) or (re.search(r'<link[^>]+href="([^"]+)"', x) or [None, ""])[1]
        giornale = not FONTI[fonte][7]
        if not t or not d or not re.match(r"https?://", u) or not (ora - timedelta(days=GIORNI_GIORNALI if giornale else GIORNI) <= d <= ora + timedelta(hours=2)):
            continue
        rub = RUBRICHE.get(fonte)
        if rub and not rub.search(" ".join(re.findall(r"(?is)<category\b[^>]*>(.*?)</category>", x))):
            continue
        r = _pulito(_campo(x, "description", "summary", "content:encoded"), 900) if FONTI[fonte][7] else ""
        if fonte == "casabianca":                                    # il testo intero parte dal menu della pagina: si comincia da "Today, President..." e si leva il nome dal titolo
            i = _pulito(_campo(x, "content:encoded"), 30_000)
            k = re.search(r"Today, (?:the )?President\b", i)
            r = _pulito(i[k.start():], 1500) if k else r
            t = re.sub(r"^Fact Sheet: (?:President )?(?:Donald J\. )?Trump ", "US: ", t)
        r = "" if r.lower().startswith(t.lower()[:60]) and len(r) < len(t) + 30 else r
        n, m, no = voto(t, r, fonte)
        if giornale:                                                 # il voto vero lo da' chi la riscrive: qui si leva solo cio' che non e' una notizia
            no = "non e' un fatto" if FUFFA.search(t) else no if no == "routine" else ""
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
        log.warning("feed: %s risponde %s", url.split("/")[2], e.code)
        return None, [segno, f"risponde {e.code}"]                   # il codice finisce in "stato": si vede subito se il portale rifiuta (403), frena (429) o e' guasto (5xx)
    except Exception as e:                                           # noqa: BLE001
        log.warning("feed: %s non risponde (%s)", url.split("/")[2], type(e).__name__)
        return None, [segno, type(e).__name__]
    return None, segno


def _tutti(scarica, url, segno):
    """Una fonte con piu' indirizzi ("a|b|c"): si leggono uno alla volta e si uniscono. None solo se non risponde nessuno."""
    if "|" not in url:
        return scarica(url, segno)
    esiti = [scarica(u, None) for u in url.split("|")]
    testi = [t for t, _ in esiti if t]
    return ("\n".join(testi), None) if testi else esiti[0]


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
    da, a, sempre = (tuple(FASCE.get(fonte, (8, 20))) + (False,))[:3]
    return passate >= (1 if sempre or qui.weekday() < 5 and da <= qui.hour <= a else FUORI)


PAROLE = "https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/notizie-parole"


def parole_nostre(oidc):
    """Ritorna la funzione che manda le notizie a notizie-parole con il token del workflow. None = nessun token (prova in locale): i giornali restano fuori."""
    if not oidc:
        return None

    def chiedi(corpo):
        try:
            q = urllib.request.Request(PAROLE, data=json.dumps(corpo, ensure_ascii=False).encode("utf-8"), method="POST", headers={"Authorization": "Bearer " + oidc, "Content-Type": "application/json", "User-Agent": CONTATTO})
            with urllib.request.urlopen(q, timeout=130) as r:
                j = json.load(r)
            if j.get("ok"):
                return j
            log.warning("feed: parole nostre, la funzione dice %s", str(j.get("errore"))[:80])
        except Exception as e:                                       # noqa: BLE001  mai il token nei log
            log.warning("feed: parole nostre non raggiunte (%s)", type(e).__name__)
        return None
    return chiedi


CHIUDE = re.compile(r"\b(?:clos|end|finish|wrap|conclud)\w*\b.{0,30}\b(?:the year|20\d\d|the quarter|the month)\b.{0,40}\b(?:lower|higher|down|up|loss\w*|gain\w*|fell|rose|decline\w*|drop\w*)\b|\b(?:annual|yearly) (?:loss|gain|decline|rise)\w*\b", re.I)


def periodo_incerto(testo):
    """True se il testo dice che un mercato ha chiuso l'anno (o il mese) in calo o in rialzo senza una cifra.
    Dal vivo, 31/12/2026: un titolo sull'ULTIMA SEDUTA dell'anno in calo era diventato "i mercati hanno chiuso l'anno in ribasso", mentre l'S&P 500 nel 2026 ha fatto +6%. Senza il numero non si puo' sapere: fuori."""
    return bool(CHIUDE.search(testo or "")) and not re.search(r"\d\s?%|\bper ?cent\b", testo or "", re.I)


# v9.798 (quarta ispezione, punto 9) LE PERCENTUALI DELL'ANNO SI CONTROLLANO. Il 31/12/2026 una notizia diceva "Brent finishes 2026 up 7%": il barile aveva fatto
#   circa +44%. La cifra di una notizia che parla di un anno intero si confronta con le serie ufficiali del ramo storico (FRED): se non torna, la notizia non esce.
STORICO = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/storico/%s.csv"
SERIE_ANNO = (("DCOILBRENTEU", r"\bbrent\b"), ("DCOILWTICO", r"\b(?:wti|u\.?s\.? crude|west texas|nymex crude)\b"), ("SP500", r"\bs&(?:amp;)?p ?500\b"), ("NASDAQCOM", r"\bnasdaq(?: composite)?\b(?!.{0,2}-?100)"),
              ("DJIA", r"\bdow(?: jones)?\b"), ("NIKKEI225", r"\bnikkei\b"), ("CBBTCUSD", r"\bbitcoin\b"), ("CBETHUSD", r"\b(?:ether|ethereum)\b"), ("DEXUSEU", r"\beuro\b(?! ?(?:zone|area|stoxx))"))
ANNUALE = re.compile(r"\b(?:20\d\d|(?:the|this|last) year|annual|yearly|year[- ]end|12 months)\b", re.I)
SALE, CALA = re.compile(r"\b(?:up|gain\w*|rose|rise\w*|higher|climb\w*|jump\w*|surg\w*|rall\w*|advance\w*)\b", re.I), re.compile(r"\b(?:down|loss\w*|fell|fall\w*|lower|drop\w*|declin\w*|slid\w*|plung\w*|tumbl\w*|lost)\b", re.I)
BREVE = re.compile(r"\b(?:sessions?|today|yesterday|overnight|(?:mon|tues|wednes|thurs|fri)day|(?:this|last|the) (?:day|week|month|quarter)|weekly|monthly|quarter\w*|hour\w*|since|from (?:its|the) (?:high|low|peak|record))\b", re.I)     # parla di un periodo piu' corto: niente confronto con l'anno
_SERIE = {}


def _serie_ufficiale(nome):
    """{giorno: valore} dal ramo storico (una lettura per giro), {} se non risponde: senza riferimento non si scarta niente."""
    if nome not in _SERIE:
        try:
            with urllib.request.urlopen(urllib.request.Request(STORICO % nome, headers={"User-Agent": "edgevalor-feed"}), timeout=20) as r:
                righe = [x.split(",") for x in r.read().decode("utf-8", "replace").splitlines()[1:]]
            _SERIE[nome] = {x[0]: float(x[1]) for x in righe if len(x) > 1 and re.match(r"-?\d", x[1])}
        except (OSError, ValueError) as e:
            log.warning("feed: serie %s non letta (%s)", nome, type(e).__name__)
            _SERIE[nome] = {}
    return _SERIE[nome]


def non_torna(testo, quando, serie=_serie_ufficiale):
    """Frase del log se la percentuale annuale scritta nella notizia e' lontana da quella vera, altrimenti "".
    Solo casi chiari: un mercato solo, una percentuale sola, un anno intero. Tolleranza larga (future e prezzo a pronti non coincidono)."""
    t = testo or ""
    pc = re.findall(r"(\d{1,3}(?:\.\d+)?)\s?(?:%|per ?cent\b)", t, re.I)
    chi = [n for n, rx in SERIE_ANNO if re.search(rx, t, re.I)]
    if len(pc) != 1 or len(chi) != 1 or not ANNUALE.search(t) or BREVE.search(t):
        return ""
    su, giu = bool(SALE.search(t)), bool(CALA.search(t))
    if su == giu:
        return ""
    y = re.search(r"\b(20\d\d)\b", t)
    anno = int(y.group(1)) if y else int(quando[:4]) - (1 if quando[5:10] <= "01-15" or re.search(r"\blast year\b", t, re.I) else 0)
    s = serie(chi[0])
    a, b = [max((g for g in s if g[:4] == str(k)), default="") for k in (anno - 1, anno)]
    if not a or not b or b[5:] < "12-01" or s[a] <= 0:             # l'anno non e' finito nei nostri dati: non si puo' dire
        return ""
    vero, detto = (s[b] / s[a] - 1) * 100, float(pc[0]) * (1 if su else -1)
    return "" if abs(vero - detto) <= max(4, abs(vero) * .25) else "%s %d: scritto %+.1f%%, vero %+.1f%%" % (chi[0], anno, detto, vero)


def _riscrivi(nuove, online, parole):
    """Le notizie nuove con parole nostre e senza doppioni. `nuove` dalla piu' vecchia; `online` = quelle gia' pubblicate. Ritorna (tenute, id da non rileggere piu', giornali rimasti senza risposta)."""
    tenute, via, mute, perche = [], [], [], {"doppie": 0, "non un fatto": 0, "poco importanti": 0, "troppo simili": 0, "periodo senza cifra": 0, "percentuale che non torna": 0}      # perche' una notizia non esce: solo i conti, mai i titoli
    def vicina(a, b): return abs(_ore(a["d"]) - _ore(b["d"])) <= 48   # noqa: E704
    def dice(v): return [x for x in (v["t"], v.get("en"), v.get("it")) if x]   # noqa: E704
    # 1) doppioni evidenti: le stesse parole. Vince chi e' uscita prima
    da_fare = []
    for v in nuove:
        if any(vicina(v, w) and any(stessa(a, b, .75, 4) for a in dice(v) for b in dice(w)) for w in online + da_fare):
            via.append(v["id"])
            perche["doppie"] += 1
        else:
            da_fare.append(v)
    for g in range(0, len(da_fare), A_VOLTA):
        L = da_fare[g:g + A_VOLTA]
        G = {1001 + i: w for i, w in enumerate((online + tenute)[-60:])}
        r = parole({"note": [{"n": i + 1, "t": v["t"], "r": v["r"][:400], "q": v["d"]} for i, v in enumerate(L)], "gia": [{"n": n, "t": (w.get("en") or w["t"])[:260]} for n, w in G.items()]}) if parole else None
        R = {x["n"]: x for x in (r or {}).get("v") or []}
        for i, v in enumerate(L):
            x, giornale = R.get(i + 1), not FONTI[v["f"]][7]
            if not x:                                                # senza risposta: l'ufficiale esce com'era (se non e' un doppione), il giornale aspetta il giro dopo
                if giornale:
                    mute.append(v)
                elif any(w["f"] != v["f"] and vicina(v, w) and any(stessa(a, b) for a in dice(v) for b in dice(w)) for w in online + tenute):
                    via.append(v["id"])
                    perche["doppie"] += 1
                else:
                    tenute.append(v)
                continue
            if x["d"] or giornale and (not x["k"] or x["g"] < (2 if v.get("di") else 3)):     # stesso fatto gia' preso, oppure non e' un fatto che conta. v9.800: su un'azienda cercata per nome basta un fatto medio
                via.append(v["id"])
                perche["doppie" if x["d"] else "non un fatto" if not x["k"] else "poco importanti"] += 1
                continue
            if giornale and periodo_incerto(x["en"]):
                via.append(v["id"])
                perche["periodo senza cifra"] += 1
                continue
            errata = non_torna(x["en"] or v["t"], v["d"])
            if errata:
                log.warning("feed: notizia scartata, %s", errata)     # solo i numeri, mai il titolo
                via.append(v["id"])
                perche["percentuale che non torna"] += 1
                continue
            buona = len(x["it"]) > 20 and len(x["en"]) > 20 and not copiata(v["t"], x["en"]) and not copiata(v["t"], x["it"])
            if buona:
                v.update(it=x["it"], en=x["en"])
            elif giornale:
                via.append(v["id"])
                perche["troppo simili"] += 1
                continue
            v["p"] = 1
            m = [k for k in x["m"] if k in MERCATI]
            v["m"] = (m or v["m"] if giornale else v["m"] or m)[:3]
            if x["a"] or v.get("di"):                                 # v9.800 "di" = l'azienda per cui la notizia e' stata cercata: si sa gia', non si chiede
                v["a"] = list(dict.fromkeys(([v.pop("di")] if v.get("di") else []) + x["a"]))[:3]
            if giornale:
                v.update(t=v["en"], r="", l="en", n=x["g"] + (1 if v["m"] or x["a"] else 0))
            tenute.append(v)
    return tenute, via, mute, perche


def _da_benzinga(r, ora):
    """Le voci che la funzione ha letto da Benzinga, gia' riscritte: stesse regole degli altri giornali."""
    out = []
    for x in (r or {}).get("v") or []:
        d = _data(x.get("q"))
        if not d or x["d"] or not x["k"] or x["g"] < 3 or len(x["it"]) <= 20 or len(x["en"]) <= 20 or periodo_incerto(x["en"]) or non_torna(x["en"], d.isoformat()) or not re.match(r"https://", x.get("u") or "") or copiata(x.get("o"), x["en"]) or d < ora - timedelta(days=GIORNI_GIORNALI):
            continue
        m = [k for k in x["m"] if k in MERCATI]
        out.append(dict({"id": hashlib.sha1(("benzinga" + x["u"]).encode()).hexdigest()[:12], "d": d.isoformat(timespec="minutes").replace("+00:00", "Z"), "f": "benzinga", "t": x["en"], "r": "", "u": x["u"], "l": "en", "m": m,
                         "n": x["g"] + (1 if m or x["a"] else 0), "it": x["it"], "en": x["en"], "p": 1}, **({"a": x["a"]} if x["a"] else {})))
    return out


def aggiorna(cartella, ora=None, scarica=_scarica, prima=None, parole=None):
    """Aggiorna <cartella>/feed.json. Ritorna il contenuto (anche se una fonte non ha risposto: restano le sue notizie di prima). `parole` = vedi parole_nostre()."""
    ora, f = ora or datetime.now(timezone.utc), os.path.join(cartella, FILE)
    adesso = ora.isoformat(timespec="minutes").replace("+00:00", "Z")
    prima = prima if prima is not None else A._leggi(f) or {}
    buona = prima.get("v") == VERSIONE
    accese = [k for k, x in FONTI.items() if x[6]]
    giornali = {k for k in accese if not FONTI[k][7]}
    vecchie = {v["id"]: v for v in (prima.get("L") or []) if v.get("f") in accese and not (v["f"] in giornali and (periodo_incerto(v.get("en")) or non_torna(v.get("en"), v["d"])))} if buona else {}
    vs, letto = prima.get("segni") or {}, dict(prima.get("letto") or {}) if buona else {}
    limite = (ora - timedelta(days=GIORNI)).isoformat()
    viste = {k: d for k, d in (prima.get("via") or {}).items() if d >= limite} if buona else {}      # gia' valutate e non pubblicate: non si rileggono
    turno = [k for k in accese if FONTI[k][2] and tocca(k, ora, letto.get(k))]
    with ThreadPoolExecutor(6) as ex:
        esiti = dict(zip(turno, ex.map(lambda k: _tutti(scarica, FONTI[k][2], vs.get(k) if letto.get(k) else None), turno)))
    perche = {k: esiti[k][1][1] for k in esiti if esiti[k][0] is None and isinstance(esiti[k][1], list) and len(esiti[k][1]) == 2 and isinstance(esiti[k][1][1], str) and not isinstance(esiti[k][1][0], str)}
    segni = {k: (esiti[k][1] if k in esiti and k not in perche else vs.get(k)) for k in accese if (esiti[k][1] if k in esiti and k not in perche else vs.get(k))}
    letto.update({k: adesso for k in turno})
    L, stato = {}, {}
    for k in accese:
        testo = esiti[k][0] if k in esiti else ""
        mie = {i: v for i, v in vecchie.items() if v["f"] == k}
        if not testo:                                                # "" = niente di nuovo o non e' il suo turno, None = non risponde: restano le notizie di prima
            L.update(mie)
            stato[k] = "non e' il suo turno" if k not in esiti else "ferma" + (f" ({perche[k]})" if k in perche else "") if testo is None else "niente di nuovo"
            continue
        su, giu = leggi(testo, k, ora)
        stato[k] = f"{len(su)} tenute, {len(giu)} scartate"
        if k in giornali:                                            # un giornale toglie dall'elenco dopo poche ore: cio' che e' online resta fino alla sua scadenza
            L.update(mie)
        for v in su:
            if v["id"] in mie and mie[v["id"]].get("p"):             # gia' riscritta: restano le nostre parole, si aggiornano solo voto e mercati delle fonti ufficiali
                L[v["id"]] = mie[v["id"]] if k in giornali else dict(v, **{c: mie[v["id"]][c] for c in ("it", "en", "a", "p") if c in mie[v["id"]]}, m=v["m"] or mie[v["id"]]["m"])
            elif v["id"] not in viste:
                L[v["id"]] = v
    L = sorted((v for v in L.values() if v["d"] >= ((ora - timedelta(days=GIORNI_GIORNALI)).isoformat() if v["f"] in giornali and not v.get("a") else limite)), key=lambda v: (v["d"], -v["n"]))   # v9.799 le notizie su un'azienda restano 6 giorni: di un'azienda se ne parla meno spesso che dei mercati
    visti, una = set(), []
    for v in reversed(L):                                            # la stessa fonte che ripubblica lo stesso titolo: resta l'ultima versione
        chiave = re.sub(r"\W+", " ", v["t"].lower())[:70]
        if chiave in visti:
            continue
        visti.add(chiave)
        if v["f"] == "fed" and re.search(r"minutes of the federal open market", v["t"], re.I):
            v["r"] = (vecchie.get(v["id"]) or {}).get("r") or (_verbali(v) if scarica is _scarica else "")
        una.append(v)
    schede = [v for v in una if v["f"] == "casabianca" and v["t"].startswith("US: ")]
    una = [v for v in una if not (v["f"] == "casabianca" and v not in schede and any(abs(_ore(v["d"]) - _ore(s["d"])) < .75 and set(v["m"]) & set(s["m"]) for s in schede))]
    # parole nostre e doppioni: prima chi e' uscita prima
    online, nuove = [v for v in reversed(una) if v.get("p")], [v for v in reversed(una) if not v.get("p")]
    tenute, via, mute, motivi = _riscrivi(nuove, online, parole)
    viste.update({i: adesso for i in via})
    for k in {v["f"] for v in mute}:                                 # il giornale senza risposta si rilegge per intero al giro dopo
        segni.pop(k, None)
    if "benzinga" in accese and parole and tocca("benzinga", ora, letto.get("benzinga")):
        r = parole({"benzinga": letto.get("benzinga") or (ora - timedelta(hours=24)).isoformat(), "gia": [{"n": 1001 + i, "t": (w.get("en") or w["t"])[:260]} for i, w in enumerate((online + tenute)[-60:])]})
        letto["benzinga"] = adesso
        nuovi = [v for v in _da_benzinga(r, ora) if v["id"] not in {w["id"] for w in online}]
        tenute += nuovi
        stato["benzinga"] = f"{len(nuovi)} tenute" if nuovi or (r or {}).get("benzinga") else "senza chiave"
    tutte = sorted(online + tenute, key=lambda v: (v["d"], v["n"]), reverse=True)
    tetto, out = MAX_GIORNALI, []
    for v in tutte:
        if v["f"] in giornali:
            tetto -= 1
            if tetto < 0:
                continue
        out.append(v)
    out = out[:MASSIMO]
    if nuove:
        stato["parole nostre"] = f"{sum(1 for v in tenute if v.get('en'))} scritte, {len(via)} scartate, {len(mute)} in attesa"
        if via:
            stato["scartate perche'"] = ", ".join(f"{n} {k}" for k, n in motivi.items() if n)
    r = {"v": VERSIONE, "agg": adesso, "fonti": {k: [FONTI[k][0], FONTI[k][1]] for k in accese}, "segni": segni, "letto": letto, "via": viste, "stato": stato, "L": out}
    if not out and vecchie and turno and all(esiti[k][0] is None for k in turno):      # nessun portale raggiungibile: problema nostro di rete, si tiene tutto com'era
        log.warning("feed: nessuna notizia raccolta, resta il file di prima (%s)", json.dumps(stato))
        return prima
    os.makedirs(cartella, exist_ok=True)
    A._scrivi(f, r)
    log.warning("feed: %d notizie; %s", len(out), json.dumps(stato, ensure_ascii=False))
    return r


# ============================================================== v9.800 L'ARCHIVIO E IL GIRO DELLE AZIENDE
# (Ya, 1/1/2027, "Cosa fa Codan?": "non mi ha rilasciato nessuna notizia, anche se non e' recente, magari di una settimana fa o due settimane fa")
# PERCHE'  feed.json tiene 6 giorni, e i giornali letti finora parlano dei mercati e di una quarantina di grandi aziende: di Codan non c'era niente.
# COME     1) ARCHIVIO: ogni notizia pubblicata con parole nostre resta 45 giorni in feed_archivio.json (l'agente lo apre solo quando gli chiedi di un'azienda o di un mercato)
#          2) GIRO: a ogni ora tocca a un gruppo di aziende dell'elenco pubblico (indice.json), a rotazione: in circa due giorni si passano tutte e si ricomincia.
#             Una notizia entra solo se il titolo nomina l'azienda. Poi le stesse regole di sempre: parole nostre, niente consigli, niente doppioni, niente percentuali che non tornano.
ARCHIVIO, GIORNI_ARCHIVIO, MASSIMO_ARCHIVIO, GIORNI_AZ = "feed_archivio.json", 45, 1500, 30
INDICE, GRUPPI, PER_GRUPPO, PAUSA = "https://edgevalor.com/azioni/indice.json", 12, 4, .7
CAMPI = ("id", "d", "f", "t", "u", "l", "m", "a", "n", "it", "en", "p")


def titoli(scarica=_scarica):
    """[(ticker, nome)] dall'elenco pubblico del sito, senza ETF e indici. [] se non risponde."""
    try:
        d = json.loads(scarica(INDICE, None)[0] or "{}")
        return sorted((x["t"], x.get("n") or x["t"]) for x in d.get("titoli") or [] if x.get("t") and x.get("s") != "ETF" and not x["t"].startswith("^"))
    except (ValueError, TypeError, AttributeError) as e:
        log.warning("feed: elenco delle aziende non letto (%s)", type(e).__name__)
        return []


def turno_aziende(elenco, ora):
    """I gruppi di questa ora. L'ordine e' mescolato una volta per tutte: in ogni gruppo capitano aziende grandi e piccole di borse diverse."""
    if not elenco:
        return []
    L = sorted(elenco, key=lambda x: hashlib.sha1(x[0].encode()).hexdigest())
    quante = GRUPPI * PER_GRUPPO
    i = int(ora.timestamp() // 3600) * quante % len(L)
    giro = (L + L)[i:i + quante]
    return [giro[k:k + PER_GRUPPO] for k in range(0, len(giro), PER_GRUPPO)]


def leggi_aziende(xml, gruppo, ora):
    """Le notizie che nominano una delle aziende del gruppo, al massimo 3 per azienda, dalla piu' recente."""
    from .notizie_az import parole_chiave
    chi = [(t, re.compile(r"(?<![A-Za-z])(?:%s)(?![A-Za-z])" % "|".join(re.escape(w) for w in sorted(parole_chiave(n, t))), re.I)) for t, n in gruppo if parole_chiave(n, t)]
    out, conta = [], {}
    for x in re.findall(r"(?is)<item\b.*?</item>", xml or "")[:80]:
        t, d, u = _pulito(_campo(x, "title"), 220), _data(_pulito(_campo(x, "pubDate"), 60)), _pulito(_campo(x, "link", "guid"), 400)
        if not t or not d or not re.match(r"https?://", u) or FUFFA.search(t) or not (ora - timedelta(days=GIORNI_AZ) <= d <= ora + timedelta(hours=2)):
            continue
        di = next((k for k, rx in chi if rx.search(t)), None)
        if not di or conta.get(di, 0) >= 3:
            continue
        conta[di] = conta.get(di, 0) + 1
        n, m, no = voto(t, "", "yahoo")
        if no != "routine":
            out.append({"id": hashlib.sha1(("yahoo" + u).encode()).hexdigest()[:12], "d": d.isoformat(timespec="minutes").replace("+00:00", "Z"), "f": "yahoo", "t": t, "r": "", "u": u, "l": "en", "m": m, "n": n, "di": di})
    return out


def archivia(cartella, r, ora=None, prima=None, parole=None, scarica=_scarica, elenco=None, dormi=None):
    """Scrive <cartella>/feed_archivio.json: l'archivio di prima + le notizie di oggi (r = esito di aggiorna) + quelle trovate nel giro delle aziende."""
    import time
    ora, dormi = ora or datetime.now(timezone.utc), dormi or time.sleep
    prima = prima if isinstance(prima, dict) and prima.get("v") == VERSIONE else {}
    limite, visto = (ora - timedelta(days=GIORNI_ARCHIVIO)).isoformat(), (ora - timedelta(days=GIORNI_AZ + 2)).isoformat()
    L = {v["id"]: v for v in prima.get("L") or [] if v.get("d", "") >= limite and v.get("it") and not (periodo_incerto(v.get("en")) or non_torna(v.get("en"), v["d"]))}
    L.update({v["id"]: {k: v[k] for k in CAMPI if k in v} for v in (r or {}).get("L") or [] if v.get("it") and v.get("en")})
    via = {k: d for k, d in (prima.get("via") or {}).items() if d >= visto}
    gruppi, stato, trovate, ferme = turno_aziende(titoli(scarica) if elenco is None else elenco, ora) if parole and FONTI["yahoo"][6] else [], "", [], 0
    for i, g in enumerate(gruppi):
        if i:
            dormi(PAUSA)
        testo = scarica("https://feeds.finance.yahoo.com/rss/2.0/headline?s=" + ",".join(urllib.parse.quote(t) for t, _ in g) + "&region=US&lang=en-US", None)[0]
        if testo is None:
            ferme += 1
            if ferme >= 3:                                           # il portale non risponde: non si insiste
                break
            continue
        trovate += [v for v in leggi_aziende(testo, g, ora) if v["id"] not in L and v["id"] not in via]
    if trovate:
        trovate = sorted(trovate, key=lambda v: v["d"], reverse=True)[:A_VOLTA]
        online = sorted(L.values(), key=lambda v: v["d"])
        tenute, scartate, mute, motivi = _riscrivi(sorted(trovate, key=lambda v: v["d"]), online, parole)
        via.update({i: ora.isoformat(timespec="minutes") for i in scartate})
        L.update({v["id"]: {k: v[k] for k in CAMPI if k in v} for v in tenute if v.get("it") and v.get("en")})
        stato = f"{len(trovate)} trovate, {len(tenute)} tenute, {len(scartate)} scartate, {len(mute)} in attesa"
    out = sorted(L.values(), key=lambda v: v["d"], reverse=True)[:MASSIMO_ARCHIVIO]
    a = {"v": VERSIONE, "agg": ora.isoformat(timespec="minutes").replace("+00:00", "Z"), "fonti": {k: [x[0], x[1]] for k, x in FONTI.items() if x[6]}, "via": via,
         "giro": {"aziende": sum(len(g) for g in gruppi), "gruppi fermi": ferme, "esito": stato or "niente di nuovo"}, "L": out}
    os.makedirs(cartella, exist_ok=True)
    A._scrivi(os.path.join(cartella, ARCHIVIO), a)
    log.warning("feed: archivio di %d notizie; giro: %s", len(out), json.dumps(a["giro"], ensure_ascii=False))
    return a


if __name__ == "__main__":
    D0 = sys.argv[1] if len(sys.argv) > 1 else "out_feed"
    R = aggiorna(D0)
    for v in R["L"]:
        print(v["d"][:16], v["n"], v["f"], ",".join(v["m"]), "|", v["t"][:120], "|", len(v["r"]))

# -*- coding: utf-8 -*-
"""
azioni.py - SCHEDA AZIONI: ~630 titoli dei listini principali, divisi per settore, con prezzi Yahoo Finance.

LISTINI: S&P 500, Nasdaq-100, FTSE MIB, DAX 40, Euro Stoxx 50 (+ i 5 indici come riferimento).
  L'elenco dei titoli con settore (classificazione GICS, 11 settori) e listini e' in cot_radar/azioni_elenco.csv:
  Yahoo da GitHub Actions non concede il profilo aziendale (settore), quindi l'elenco e' fisso e va aggiornato a
  ogni ribilanciamento trimestrale degli indici. Il NOME del titolo invece arriva da Yahoo a ogni download.

FLUSSO GIORNALIERO (workflow .github/workflows/azioni.yml, dopo la chiusura USA, separato dal sito):
  1. per ogni titolo: ultimi 2 anni giornalieri (prezzi rettificati) -> 1 richiesta;
     una volta a settimana per titolo (giorno scelto dal ticker, cosi' il carico si spalma) anche lo storico
     MENSILE completo per la stagionalita' -> 1 richiesta in piu';
  2. ogni richiesta: fino a 3 tentativi (pausa 2 s, poi 6 s). 5 titoli falliti di fila = Yahoo fermo:
     niente altre richieste in questo giro, restano le copie di ieri;
  3. le copie grezze stanno in <cartella>/grezzi/ (ramo git "azioni", riscritto ogni giorno senza storia:
     non si gonfia mai). Un titolo che non si aggiorna tiene la sua copia: la pagina non salta;
  4. si scrivono i file per il sito in <cartella>/pubblico/: indice.json (tutti i titoli con i numeri della
     tabella, ~200 KB) e titoli/<TICKER>.json (grafico e stagionalita', caricato solo quando si apre il titolo);
  5. ANOMALIA: se Yahoo e' fermo o fallisce oltre il 10% dei titoli -> indice.json riporta {codice, quando}:
     l'utente vede un popup "manutenzione in corso" (una volta per sessione), il workflow fallisce apposta e
     GitHub manda la mail all'admin. I titoli singoli che falliscono (es. appena tolti dal listino) finiscono
     solo nel registro.

USO: python -m cot_radar.azioni <cartella>        (es. dati_azioni; --prova = solo 12 titoli)
"""
import csv
import json
import os
import random
import sys
import time
import urllib.parse
import urllib.request
import zlib
from datetime import date, datetime, timedelta, timezone

from .calcoli import data_yahoo
from .log import log

QUI = os.path.dirname(os.path.abspath(__file__))
ELENCO = os.path.join(QUI, "azioni_elenco.csv")
YAHOO = "https://{h}.finance.yahoo.com/v8/finance/chart/{t}?{q}"
HOST = ("query1", "query2")    # v6.82: i due server di Yahoo, alternati a ogni tentativo (se uno limita, l'altro spesso no)
TENTATIVI = 3                  # tentativi per richiesta
DI_FILA = 5                    # fallimenti consecutivi oltre i quali Yahoo e' considerato fermo
SOGLIA_ANOMALIA = 0.10         # quota di titoli falliti oltre la quale scatta l'avviso di manutenzione
# v6.86 RITMO UMANO: pausa A CASO tra 1,5 e 3 secondi tra una richiesta e l'altra (prima 0,35 s fissi = raffica che
# Yahoo riconosce e blocca). Un numero fisso (es. 0 nei test) resta valido.
PAUSA = (1.5, 3.0)
# v6.82 - BLOCCO TEMPORANEO: il 03/11/2026 Yahoo ha smesso di rispondere dopo 84 titoli (limite di richieste sull'IP
# del server GitHub) e il giro si e' fermato. Ora, ai 5 fallimenti di fila, si aspetta e si riprende dai titoli falliti:
# prima 2 minuti, poi 5. Solo dopo la seconda ripresa fallita Yahoo e' davvero "fermo".
RIPRESE = (120, 300)
CODICE_ERRORE = "503"
CHIUSURA_UTC = "21:00"         # dopo quest'ora (UTC) i prezzi del giorno sono definitivi anche per Wall Street

# v6.86 TRE GIRI PER AREA (workflow azioni.yml), ognuno dopo la chiusura delle SUE borse, cosi' Yahoo riceve tre gruppi
# piccoli a ore di distanza invece di ~1.000 richieste tutte insieme:
#   asia   ~10:30 UTC  Tokyo, Hong Kong, Shanghai, India (l'India chiude alle 10:00 UTC)
#   europa ~17:15 UTC  Milano, Francoforte, Parigi, Amsterdam, Madrid... (chiusura 16:30 UTC)
#   usa    ~21:35 UTC  Wall Street (chiusura 21:00 UTC; anche fondamentali SEC, profili e 5 azioni scelte)
# CHIUSURA = ora UTC dopo la quale i prezzi del giorno di quell'area sono definitivi (giro ripetuto = niente richieste).
AREE = ("asia", "europa", "usa")
CHIUSURA = {"asia": "10:00", "europa": "16:35", "usa": CHIUSURA_UTC}
# v7.23 Sydney (.AX, chiude alle 06:00 UTC) va col giro asiatico, Londra (.L) con l'europeo, Toronto (.TO) con gli USA
SUFFISSI_ASIA = (".T", ".HK", ".SS", ".SZ", ".NS", ".BO", ".AX")
SUFFISSI_USA = (".TO",)
INDICI_AREA = {"^N225": "asia", "^HSI": "asia", "^NSEI": "asia", "000001.SS": "asia", "^AXJO": "asia",
               "FTSEMIB.MI": "europa", "^GDAXI": "europa", "^STOXX50E": "europa", "^FTSE": "europa"}
# DOWNLOAD INCREMENTALE: ogni giorno solo gli ultimi 5 giorni (risposta leggera) aggiunti alla copia. Lo storico di 2 anni
# si riscarica intero una volta a settimana per titolo (stesso giorno dello storico mensile) o se la copia non torna:
# i prezzi sono RETTIFICATI, quindi un dividendo o uno split cambia anche i giorni passati -> giorni in comune diversi
# oltre lo 0,5% = storico da riscaricare.
DIFF_RETTIFICA = 0.005
GIORNI_STORICO = 745           # ~2 anni di copia (come range=2y)

SETTORI = [  # id, nome, ETF di riferimento USA (SPDR)
    ("tech", "Tecnologia", "XLK"), ("tlc", "Comunicazione", "XLC"), ("cdis", "Beni voluttuari", "XLY"),
    ("cstap", "Beni di prima necessità", "XLP"), ("salute", "Salute", "XLV"), ("fin", "Finanza", "XLF"),
    ("ind", "Industria", "XLI"), ("mat", "Materiali", "XLB"), ("ener", "Energia", "XLE"),
    ("util", "Servizi pubblici", "XLU"), ("imm", "Immobiliare", "XLRE"),
]
LISTINI = {"sp500": "S&P 500", "ndx": "Nasdaq-100", "mib": "FTSE MIB", "dax": "DAX 40", "sx5e": "Euro Stoxx 50",
           "n225": "Nikkei 225", "hsi": "Hang Seng", "sse50": "SSE 50 Cina", "nifty": "Nifty 50 India",
           "ftse100": "FTSE 100", "tsx60": "S&P/TSX Composite Canada", "asx50": "S&P/ASX 200 Australia",   # v7.23: 3 nuove borse; v9.370 listini completi (listini_etf.py), id invariati
           "gbr": "Regno Unito", "emu": "Eurozona",       # v9.371 listini ampi dai file degli ETF (listini_etf.py)
           "ipo": "Nuove quotazioni",                                  # v9.274 grandi aziende appena quotate (fuori dagli indici)
           "grandi": "Grandi investitori"}       # v9.364 titoli dei portafogli 13F fuori dagli indici (elenco_extra.py)
INDICI = [("^GSPC", "S&P 500", "sp500"), ("^NDX", "Nasdaq-100", "ndx"), ("FTSEMIB.MI", "FTSE MIB", "mib"),
          ("^GDAXI", "DAX 40", "dax"), ("^STOXX50E", "Euro Stoxx 50", "sx5e"), ("^N225", "Nikkei 225", "n225"),
          ("^HSI", "Hang Seng", "hsi"), ("000001.SS", "Shanghai Composite", "sse50"), ("^NSEI", "Nifty 50", "nifty"),
          ("^FTSE", "FTSE 100", "ftse100"), ("^GSPTSE", "S&P/TSX Composite", "tsx60"), ("^AXJO", "S&P/ASX 200", "asx50")]

# PUNTEGGIO di ogni titolo (0-100), ricalcolato ogni sera: media pesata dei PERCENTILI tra tutti i titoli
# (cosi' valute e mercati diversi sono confrontabili). Forza = momento + trend + stagionalita' del mese in corso.
PESI = {"v1a": 0.30, "v3m": 0.20, "t200": 0.15, "st_media": 0.20, "st_pos": 0.15}
MESI_IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre",
           "novembre", "dicembre"]
# v7.24 ACQUISTABILI: titoli che un privato compra davvero in euro su Scalable Capital (USA ed Europa continentale).
# Gli altri restano nell'Azionario (classifica, ciambelle dei paesi) ma NON entrano nella vetrina della Dashboard ne'
# nelle 5 azioni dei portafogli (satellite.py usa la stessa regola: una sola fonte).
#   India, Cina continentale: chiuse ai privati europei; Tokyo, Hong Kong: di solito assenti su Scalable (v6.90);
#   Toronto, Sydney: liquidita' in euro scarsa o assenti, le grandi canadesi sono gia' a Wall Street;
#   Londra: sui titoli britannici si paga l'imposta di bollo dello 0,5% in acquisto; cosi' lo storico simulato dei
#   portafogli resta sullo stesso universo di prima (cambiano solo le seconde quotazioni, prima ammesse).
NON_ACQUISTABILI = (".NS", ".BO", ".SS", ".SZ", ".T", ".HK", ".AX", ".TO", ".L")
# v7.24 SECONDE QUOTAZIONI della stessa societa' (o altra classe di azioni): restano in tabella con il rimando alla
# principale, ma non entrano in vetrina/portafogli (eviterebbero doppioni). {seconda: principale}
DOPPIE = {"ASML.AS": "ASML", "SHOP.TO": "SHOP", "TRI.TO": "TRI", "0005.HK": "HSBA.L", "RIO.AX": "RIO.L",
          "GOOG": "GOOGL", "FOX": "FOXA", "NWS": "NWSA"}


# v7.27 titoli tolti dalla borsa o con i prezzi fermi (eventi_titoli.py): riempito da pubblica() e dal giro
SOSPESI = set()


def acquistabile(t):
    """True se il titolo puo' entrare nella vetrina e nelle 5 azioni dei portafogli (vedi NON_ACQUISTABILI)."""
    return not t.endswith(NON_ACQUISTABILI) and t not in DOPPIE and t not in SOSPESI


TOP_N = 5                      # titoli nella vetrina della Dashboard (al massimo 1 per settore)
SCONTO_N = 3                   # v6.66: titoli "in sconto" sotto la vetrina (settori diversi da quelli della vetrina)
MIN_ANNI_STAG = 8              # anni minimi di storico mensile perche' la stagionalita' conti


def ora_italia():
    """Data e ora italiane (per il messaggio d'anomalia), con ripiego su UTC."""
    try:
        from zoneinfo import ZoneInfo
        return datetime.now(ZoneInfo("Europe/Rome"))
    except Exception:
        return datetime.now(timezone.utc)


def elenco(percorso=ELENCO):
    """[{t, nome, s (settore), l [listini]}] dal CSV (le righe che iniziano con # sono commenti)."""
    with open(percorso, encoding="utf-8") as f:
        righe = [r for r in f if r.strip() and not r.startswith("#")]
    out = [{"t": r["ticker"], "nome": r["nome"], "s": r["settore"], "l": r["listini"].split(",")}
           for r in csv.DictReader(righe, delimiter=";")]
    NUOVE.update(x["t"] for x in out if "ipo" in x["l"])       # v9.274 nuove quotazioni: poche sedute bastano
    # v9.364 titoli aggiunti da soli (elenco_extra.py: portafogli dei grandi investitori), solo per l'elenco di serie e
    #   solo dopo carica_extra(cartella): test e strumenti che leggono un altro CSV non cambiano
    if percorso == ELENCO and EXTRA:
        noti = {x["t"]: x for x in out}
        for x in EXTRA:
            if x["t"] in noti:                           # v9.371 titolo gia' nel CSV: prende anche il listino in piu'
                noti[x["t"]]["l"] += [l for l in x["l"] if l not in noti[x["t"]]["l"]]   # (es. FTSE 100 + Regno Unito)
            else:
                noti[x["t"]] = dict(x, l=list(x["l"]))
                out.append(noti[x["t"]])
        # i listini "per paese" comprendono anche i titoli del CSV di quel paese che l'ETF non ha (es. 3 del FTSE 100)
        presenti = {l for x in EXTRA for l in x["l"]}
        for lid, suffissi in LISTINI_PAESE.items():
            if lid in presenti:
                for x in out:
                    if x["t"].endswith(suffissi) and lid not in x["l"]:
                        x["l"].append(lid)
    return out


EXTRA = []
# v9.371 listino "per paese" -> suffissi di borsa dei suoi titoli
LISTINI_PAESE = {"gbr": (".L",), "emu": (".MI", ".DE", ".PA", ".AS", ".MC", ".BR", ".HE", ".VI", ".IR", ".LS")}


def carica_extra(cartella):
    """v9.364 legge <cartella>/elenco_extra.json e da qui in poi elenco() comprende quei titoli. Mai bloccante."""
    try:
        from . import elenco_extra
        EXTRA[:] = elenco_extra.titoli(cartella)
        log.info("azioni: %d titoli aggiunti all'elenco (grandi investitori)", len(EXTRA))
        try:                                             # v9.370 listini completi dai file degli ETF (listini_etf.py)
            from . import listini_etf
            piu = listini_etf.titoli(cartella)
            EXTRA.extend(piu)
            log.info("azioni: %d righe dei listini completi (Australia, Canada, Regno Unito, Eurozona)", len(piu))
        except Exception as e:                           # noqa: BLE001
            log.warning("azioni: listini completi non letti (%s)", type(e).__name__)
    except Exception as e:                               # noqa: BLE001
        log.warning("azioni: elenco aggiuntivo non letto (%s)", type(e).__name__)
        EXTRA[:] = []
    return len(EXTRA)


# --------------------------------------------------------------------------- download
def _valida(pts, min_punti=20):
    """Serie plausibile: abbastanza punti, date crescenti, nessun salto fra -75% e +300% (= dato rotto)."""
    if not pts or len(pts) < min_punti:
        return None
    for (d0, v0), (d1, v1) in zip(pts, pts[1:]):
        if d1 <= d0 or not (0.25 < v1 / v0 < 4):
            return None
    return pts


# v9.274 NUOVE QUOTAZIONI (Ya, 06/12/2026: Anthropic, ANT, quotata al Nasdaq dal 19/11/2026): titoli del listino "ipo"
#   in azioni_elenco.csv. Hanno poche sedute, quindi bastano NUOVE_MIN prezzi giornalieri (gli altri titoli: 20).
NUOVE_MIN = 3
NUOVE = set()


def min_punti(intervallo, periodo, ticker=None):
    """v6.97 CORREZIONE: punti minimi perche' una risposta sia valida. Il download INCREMENTALE ("5d", v6.86) porta
    al massimo 5 prezzi: prima si chiedevano comunque 20 punti, quindi OGNI aggiornamento incrementale veniva scartato
    come "risposta incompleta" (3 tentativi a vuoto, titolo alla copia, dopo 5 di fila "Yahoo fermo"). Era una delle
    cause dei giri con 0 titoli aggiornati."""
    if intervallo == "1mo":
        return 12
    return 1 if periodo == "5d" else NUOVE_MIN if ticker in NUOVE else 20


# v9.131 ATR VERO (verifica del 01/12/2026 con l'API tecnica di EODHD): prima l'ATR dei titoli usava solo le chiusure
#   (media delle variazioni assolute) e mostrava circa META' dell'ATR reale (AAPL 1,1% contro 2,3%). Ora si salvano
#   massimo e minimo degli ultimi HL_N giorni come RAPPORTO sulla chiusura dello stesso giorno: [data, max/chius, min/chius].
#   Un rapporto non cambia quando dividendi o frazionamenti rettificano i prezzi passati, quindi si applica alla chiusura
#   rettificata della copia (stessa base di EODHD). Formula = EODHD: true range con la chiusura prima, media di Wilder 14.
# v9.270 (Ya, 06/12/2026: "voglio le candele, non piu' il grafico a linee") 520 sedute = 2 anni di candele nel grafico
#   del titolo; l'ATR (Wilder a 14) usa le stesse righe. Prima 70 sedute, solo per l'ATR.
HL_N = 520
HL_V = 3                                        # versione delle righe: 2 = con l'apertura (candele), 3 = + volumi (v9.388). Sotto: 1 scarico completo


def _i(lista, j):
    """Elemento j della lista (None se manca)."""
    return lista[j] if lista and j < len(lista) else None


def rapporti_hl(d, h, l, c, o=None):
    """[data, massimo/chiusura, minimo/chiusura(, apertura/chiusura)] dai prezzi NON rettificati di un giorno; None se i
    dati non tornano. v9.270 apertura per le candele: aggiunta solo se sta tra minimo e massimo (altrimenti 3 valori).
    I rapporti non cambiano con dividendi e frazionamenti: candela = chiusura RETTIFICATA x rapporto."""
    try:
        h, l, c = float(h), float(l), float(c)
    except (TypeError, ValueError):
        return None
    if not (c > 0 and h >= l > 0 and h >= c * 0.999 and l <= c * 1.001):
        return None
    out = [d, round(h / c, 4), round(l / c, 4)]
    try:
        o = float(o) if o is not None else None
    except (TypeError, ValueError):
        o = None
    if o and l * 0.999 <= o <= h * 1.001:
        out.append(round(o / c, 4))
    return out


def unisci_hl(vecchio, nuovo, n=HL_N):
    """Copia dei massimi/minimi aggiornata: i giorni nuovi sostituiscono quelli vecchi, restano gli ultimi n."""
    m = {r[0]: r for r in (vecchio or []) if isinstance(r, list) and len(r) in (3, 4)}
    m.update({r[0]: r for r in (nuovo or [])})
    return [m[k] for k in sorted(m)][-n:]


def unisci_vo(vecchio, nuovo, n=HL_N):
    """v9.388 copia dei volumi [data, volume] aggiornata: i giorni nuovi sostituiscono quelli vecchi, restano gli ultimi n."""
    m = {r[0]: r for r in (vecchio or []) if isinstance(r, list) and len(r) == 2}
    m.update({r[0]: list(r) for r in (nuovo or []) if isinstance(r, list) and len(r) == 2})
    return [m[k] for k in sorted(m)][-n:]


def atr_vero(d, hl, n=14):
    """ATR di Wilder (n sedute) in % dell'ultima chiusura, dai rapporti massimo/minimo; None con meno di 3*n giorni."""
    r = {x[0]: x for x in hl or []}
    tr, prec = [], None
    for g, c in d:
        x = r.get(g)
        if x and prec:
            h, lo = c * x[1], c * x[2]
            tr.append(max(h - lo, abs(h - prec), abs(lo - prec)))
        elif tr:                                       # buco nei massimi/minimi: si ricomincia (niente medie spezzate)
            tr = []
        prec = c
    if len(tr) < 3 * n:
        return None
    a = sum(tr[:n]) / n
    for v in tr[n:]:
        a = (a * (n - 1) + v) / n
    return round(a / d[-1][1] * 100, 2) if d[-1][1] else None


def dividendi_risposta(res, m):
    """v9.799 (quinta ispezione) [[data di stacco, importo]] dai dividendi gia' presenti nella risposta dei prezzi: la richiesta li
    chiede da sempre (events=div) ma si buttavano via. Servono per i listini senza dividendi dal fornitore (Milano, Londra, Tokyo,
    Hong Kong, India, Shanghai): nessuna richiesta in piu'. Londra: importi in pence -> sterline, come i prezzi."""
    out = {}
    for x in ((res.get("events") or {}).get("dividends") or {}).values():
        try:
            v, g = float(x["amount"]), data_yahoo(int(x["date"]), m)
        except (KeyError, TypeError, ValueError):
            continue
        if v > 0:
            out[g] = out.get(g, 0) + v
    R = [[g, out[g]] for g in sorted(out)]
    if m.get("currency") in ("GBp", "GBX") and R:
        # a Londra qualche importo arriva in sterline e non in pence (cento volte piu' piccolo): si riconosce dagli altri dello stesso titolo
        med = sorted(v for _, v in R[-12:])[len(R[-12:]) // 2]
        R = [[g, v * 100 if 1 / 160 < v / med < 1 / 60 else v / 100 if 60 < v / med < 160 else v] for g, v in R]
        R = [[g, v / 100] for g, v in R]
    return [[g, round(v, 6)] for g, v in R]


def unisci_div(vecchi, nuovi, tutto=False):
    """v9.799 storia dei dividendi aggiornata. tutto=True: la storia intera appena letta sostituisce quella di prima. Altrimenti si aggiungono
    solo gli stacchi dopo l'ultimo gia' scritto (almeno 20 giorni dopo: lo stesso stacco puo' arrivare con una data diversa di pochi giorni)."""
    if tutto or not vecchi:
        return [list(x) for x in nuovi or []]
    R = [list(x) for x in vecchi]
    for g, v in nuovi or []:
        if (date.fromisoformat(g) - date.fromisoformat(R[-1][0])).days > 20:
            R.append([g, v])
    return R


def chiudi_mesi(m, d, n=3):
    """v9.799 (quinta ispezione: dicembre di MRNA a 250,86 con la chiusura del 31/12 a 255,01) LA SERIE MENSILE CHIUDE CON L'ULTIMA SEDUTA.
    Lo storico mensile si riscarica una volta a settimana: il mese appena finito restava fermo al giorno dello scarico. Qui gli ultimi n mesi
    si prendono dalle chiusure giornaliere, che sono sempre aggiornate. Se nel frattempo un dividendo o un frazionamento ha cambiato la scala
    delle giornaliere, si riportano sulla scala della mensile con il rapporto del mese di confronto (il quarto dalla fine)."""
    if not m or not d:
        return m
    G = {}
    for g, v in d:
        if v:
            G[g[:7]] = v
    mesi = sorted(G)
    M = {x[0]: x[1] for x in m}
    rif = [x for x in mesi[1:-n] if M.get(x)]              # il primo mese delle giornaliere puo' essere incompleto: non si usa
    if not rif:
        return m
    k = M[rif[-1]] / G[rif[-1]]
    if not 0.01 < k < 100:
        return m
    for x in mesi[-n:]:
        if x > rif[-1]:
            M[x] = round(G[x] * k, 4)
    return [[x, M[x]] for x in sorted(M)]


def _scoperto(t):
    """True se il fornitore principale non copre il titolo: prezzi e dividendi arrivano dalla riserva."""
    from . import fonte
    return not fonte.simbolo(t)


DIV_EXTRA = 120            # v9.799 titoli per giro a cui si chiede subito la storia intera (i dividendi), senza aspettare il loro giorno


def scarica(ticker, intervallo="1d", periodo="2y", timeout=20, tentativi=TENTATIVI, attesa=2):
    """({meta}, [(data, prezzo rettificato)]) da Yahoo, oppure None dopo `tentativi` prove fallite.
    meta = nome, valuta, borsa (dal grafico: nessun cookie o crumb richiesto)."""
    # ATTENZIONE: con range=max Yahoo "comprime" gli storici lunghi (es. Apple dal 1980) in barre TRIMESTRALI anche se
    # si chiede interval=1mo. Con l'intervallo esplicito period1/period2 rispetta invece la granularita' mensile.
    if periodo == "max":
        q = urllib.parse.urlencode({"period1": 0, "period2": int(time.time()), "interval": intervallo,
                                    "includeAdjustedClose": "true", "events": "div,split"})
    else:
        q = urllib.parse.urlencode({"range": periodo, "interval": intervallo, "includeAdjustedClose": "true",
                                    "events": "div,split"})
    for n in range(tentativi):
        try:
            # tentativo 1 -> query1, 2 -> query2, 3 -> query1 ...
            req = urllib.request.Request(YAHOO.format(h=HOST[n % len(HOST)], t=urllib.parse.quote(ticker), q=q),
                                         headers={"User-Agent": "cot-radar/azioni"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                res = json.load(r)["chart"]["result"][0]
            m = res["meta"]
            ind = res["indicators"]
            valori = (ind.get("adjclose") or [{}])[0].get("adjclose") or ind["quote"][0]["close"]
            qt = (ind.get("quote") or [{}])[0]
            out, hl, vo = {}, [], []
            for j, (ts, v) in enumerate(zip(res.get("timestamp") or [], valori)):
                if v is not None and v > 0:
                    d = data_yahoo(ts, m)                   # v7.64 fuso della borsa (vedi calcoli.data_yahoo)
                    out[d[:7] if intervallo == "1mo" else d] = round(float(v), 4)
                    if intervallo == "1d":                  # v9.131 massimo e minimo per l'ATR vero (vedi rapporti_hl)
                        r = rapporti_hl(d, *(_i(qt.get(k), j) for k in ("high", "low", "close", "open")))
                        if r:
                            hl.append(r)
                        n = _i(qt.get("volume"), j)            # v9.388 volume (Yahoo lo da' gia' sulla base di oggi)
                        if isinstance(n, (int, float)) and n >= 0:
                            vo.append([d, int(n)])
            pts = _valida(sorted(out.items()), min_punti(intervallo, periodo, ticker))
            if pts and intervallo == "1mo" and not mensile_ok(pts):
                log.warning("Yahoo %s: storico mensile non mensile (granularita' %s)", ticker, m.get("dataGranularity"))
                pts = None
            valuta = m.get("currency")
            if pts and valuta in ("GBp", "GBX"):        # v7.23 Londra quota in pence: si passa a sterline (/100)
                pts, valuta = [(d, round(v / 100, 4)) for d, v in pts], "GBP"
            if pts:
                return {"nome": m.get("longName") or m.get("shortName"), "valuta": valuta,
                        "borsa": m.get("fullExchangeName") or m.get("exchangeName"), "hl": hl[-HL_N:], "vo": vo[-HL_N:],
                        "div": dividendi_risposta(res, m)}, pts
            # Risposta arrivata ma inutilizzabile: per lo storico MENSILE e' sempre la stessa (titolo quotato da poco o con
            # buchi), quindi riprovare e' solo tempo perso -> ci si ferma subito e aggiorna() usa i prezzi giornalieri.
            if intervallo == "1mo":
                log.info("Yahoo %s: storico mensile non utilizzabile, uso i prezzi giornalieri", ticker)
                return None
            log.warning("Yahoo %s (%s): risposta incompleta o anomala (tentativo %d/%d)", ticker, intervallo, n + 1, tentativi)
        except Exception as e:
            log.warning("Yahoo %s (%s): %s (tentativo %d/%d)", ticker, intervallo, getattr(e, "code", type(e).__name__),
                        n + 1, tentativi)
        if n + 1 < tentativi and attesa:
            time.sleep(attesa * (3 ** n))
    return None


def scarica_auto(ticker, intervallo="1d", periodo="2y"):
    """v6.97 FONTE PRINCIPALE EODHD, Yahoo come riserva (stesso formato di scarica()).
    1) se c'e' la chiave e il titolo e' coperto (USA, Xetra, Parigi, Amsterdam..., indici) -> EODHD;
    2) altrimenti, o se EODHD non risponde/ha una serie non valida -> Yahoo come prima (Milano, Asia)."""
    from . import fonte                                 # v8.76 il fornitore scelto (EODHD, Marketstack...): vedi fonte.py
    if fonte.attivo() and fonte.simbolo(ticker):
        r = fonte.scarica_azione(ticker, intervallo, periodo)
        if r and _valida(r[1], min_punti(intervallo, periodo, ticker)) and (intervallo != "1mo" or mensile_ok(r[1])):
            return r
        log.info("%s %s (%s %s) non disponibile: provo Yahoo", fonte.nome(), ticker, intervallo, periodo)
    return scarica(ticker, intervallo, periodo)


def pausa_per(ticker, pausa):
    """Pausa tra un titolo e l'altro: serve solo con Yahoo (anti-blocco). Con EODHD basta la sua pausa interna."""
    from . import fonte
    return 0 if (fonte.attivo() and fonte.simbolo(ticker)) else pausa


def _mesi(x):
    """'AAAA-MM' -> numero progressivo del mese (per misurare la distanza tra due barre)."""
    return int(x[:4]) * 12 + int(x[5:7])


def mensile_da_giornaliero(d):
    """[(AAAA-MM-GG, prezzo)] -> [(AAAA-MM, ultimo prezzo del mese)]: storico mensile di riserva (copre solo gli anni
    dei prezzi giornalieri, ma basta per i titoli quotati da poco, che uno storico lungo non ce l'hanno comunque)."""
    m = {}
    for g, v in d or []:
        m[g[:7]] = v
    return sorted(m.items())


def mensile_ok(m):
    """True se lo storico [(AAAA-MM, prezzo)] e' davvero MENSILE: almeno il 90% delle barre consecutive dista 1 mese
    (le copie vecchie scaricate con range=max possono essere trimestrali: vanno riscaricate)."""
    if not m or len(m) < 3:
        return False
    salti = [_mesi(b[0]) - _mesi(a[0]) for a, b in zip(m, m[1:])]
    return sum(s == 1 for s in salti) >= 0.9 * len(salti)


# v9.481 STORIA LUNGA DEI TITOLI (Ya, 19/12/2026: "allunga lo storico anche sull'azionario: chi vuole tornare a un
#   certo periodo per testare ha piu' annualita'"). Il file del titolo (titoli/<T>.json) tiene 2 anni e NON cambia.
#   In piu', nel giorno della settimana del titolo (lo stesso dello storico mensile) e al massimo ogni LUNGA_RINNOVO
#   giorni, si scaricano da Yahoo le candele giornaliere RETTIFICATE da LUNGA_DAL e si scrive
#   lunghi/<T>.json = {"t", "al", "d": [[giorno, apertura, massimo, minimo, chiusura]]} con le sole sedute piu' vecchie
#   di LUNGA_FINO giorni (le altre sono gia' nel file dei 2 anni; restano ~3 mesi in comune per agganciare la scala).
#   La cartella "lunghi" sta nel ramo "azioni" FUORI da pubblico/: non entra nel sito (che resterebbe piu' pesante a
#   ogni pubblicazione); la scheda la legge dal ramo, come i grafici dei mercati leggono il ramo "orari".
#   La scheda del titolo (22_azioni.js) mette davanti alle candele dei 2 anni quelle piu' vecchie, riportate sulla
#   stessa scala nel primo giorno in comune (cosi' un dividendo o un frazionamento recente non crea scalini).
#   Mai bloccante: se lo scarico fallisce resta il file di prima; se il file non c'e' il grafico resta di 2 anni.
#   DEBUG: python -c "from cot_radar import azioni as a; r=a.scarica_lunga('AAPL'); print(len(r), r[0], r[-1])"
LUNGA_DAL = "2010-01-01"
LUNGA_RINNOVO = 30
LUNGA_FINO = 650               # giorni di calendario: le sedute piu' recenti di cosi' non si salvano (sono nel file dei 2 anni)
LUNGA_MIN = 250                # sotto questo numero di sedute vecchie non vale la pena: nessun file
LUNGA_PER_GIRO = 150           # scarichi al massimo per giro (~6 minuti in piu'): gli altri titoli al giro dopo


def scarica_lunga(ticker, timeout=30, tentativi=2, attesa=2, leggi=None):
    """[[giorno, o, h, l, c]] rettificate da LUNGA_DAL (Yahoo), oppure None. `leggi(url)` = risposta JSON (per i test)."""
    p1 = int(datetime(*map(int, LUNGA_DAL.split("-")), tzinfo=timezone.utc).timestamp())
    q = urllib.parse.urlencode({"period1": p1, "period2": int(time.time()), "interval": "1d",
                                "includeAdjustedClose": "true", "events": "div,split"})
    for n in range(tentativi):
        try:
            url = YAHOO.format(h=HOST[n % len(HOST)], t=urllib.parse.quote(ticker), q=q)
            if leggi:
                js = leggi(url)
            else:
                req = urllib.request.Request(url, headers={"User-Agent": "cot-radar/azioni"})
                with urllib.request.urlopen(req, timeout=timeout) as r:
                    js = json.load(r)
            res = js["chart"]["result"][0]
            m, ind = res["meta"], res["indicators"]
            qt = (ind.get("quote") or [{}])[0]
            adj = (ind.get("adjclose") or [{}])[0].get("adjclose") or qt.get("close") or []
            div = 100.0 if m.get("currency") in ("GBp", "GBX") else 1.0     # Londra quota in pence: sterline
            righe = {}
            for j, ts in enumerate(res.get("timestamp") or []):
                o, h, l, c = (_i(qt.get(k), j) for k in ("open", "high", "low", "close"))
                a = _i(adj, j)
                if not (isinstance(c, (int, float)) and c > 0 and isinstance(a, (int, float)) and a > 0):
                    continue
                k = a / c / div                               # dal prezzo grezzo a quello rettificato (dividendi e frazionamenti)
                o = o if isinstance(o, (int, float)) and o > 0 else c
                h = h if isinstance(h, (int, float)) and h > 0 else max(o, c)
                l = l if isinstance(l, (int, float)) and l > 0 else min(o, c)
                righe[data_yahoo(ts, m)] = [float(f"{x * k:.5g}") for x in (o, max(h, o, c), min(l, o, c), c)]
            out = [[g] + righe[g] for g in sorted(righe)]
            if len(out) >= 2:
                # granularita': deve essere giornaliera (Yahoo a volte comprime gli storici lunghi)
                salti = sorted((date.fromisoformat(b[0]) - date.fromisoformat(a[0])).days for a, b in zip(out, out[1:]))
                if salti[len(salti) // 2] > 4:
                    log.warning("storia lunga di %s: Yahoo ha dato barre non giornaliere, scartata", ticker)
                    return None
            return out
        except Exception as e:                                  # noqa: BLE001
            log.info("storia lunga di %s: %s (tentativo %d/%d)", ticker, getattr(e, "code", type(e).__name__), n + 1, tentativi)
        if n + 1 < tentativi and attesa:
            time.sleep(attesa)
    return None


def aggiorna_lunga(t, cartella, oggi, scarica=scarica_lunga):
    """Scrive lunghi/<T>.json se manca o ha piu' di LUNGA_RINNOVO giorni. -> True se ha chiamato la fonte.
    Un titolo con poca storia salva la data con l'elenco vuoto, per non richiederlo a ogni giro."""
    f = os.path.join(cartella, "lunghi", _nome_file(t) + ".json")
    vecchio = _leggi(f) or {}
    if str(vecchio.get("al") or "") >= (oggi - timedelta(days=LUNGA_RINNOVO)).isoformat():
        return False
    righe = scarica(t)
    if righe is None:
        log.info("storia lunga di %s: scarico non riuscito, resta il file di prima", t)
        return True
    fino = (oggi - timedelta(days=LUNGA_FINO)).isoformat()
    righe = [r for r in righe if r[0] < fino]
    if len(righe) < LUNGA_MIN:
        righe = []
    os.makedirs(os.path.dirname(f), exist_ok=True)
    _scrivi(f, {"t": t, "al": oggi.isoformat(), "d": righe})
    if righe:
        log.info("storia lunga di %s: %d sedute dal %s", t, len(righe), righe[0][0])
    return True


def _nome_file(t):
    return t.replace("^", "_").replace("/", "_")


def _leggi(f):
    try:
        with open(f, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return None


def _scrivi(f, dati):
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f + ".tmp", "w", encoding="utf-8") as fh:
        json.dump(dati, fh, separators=(",", ":"), ensure_ascii=False)
    os.replace(f + ".tmp", f)


def giorno_mensile(t):
    """Giorno della settimana (0-4) in cui il titolo riscarica lo storico mensile: sparso sui 5 giorni."""
    return zlib.crc32(t.encode()) % 5


def area(t):
    """Area di borsa del ticker Yahoo: 'asia', 'europa' o 'usa' (decide in quale dei tre giri si aggiorna)."""
    if t in INDICI_AREA:
        return INDICI_AREA[t]
    if t.startswith("^") or "." not in t or t.endswith(SUFFISSI_USA):
        return "usa"                                   # indici USA e titoli USA (BRK-B, BF-B: trattino, nessun punto)
    return "asia" if t.endswith(SUFFISSI_ASIA) else "europa"


def _dormi(pausa):
    """Pausa tra le richieste: numero fisso oppure (minimo, massimo) = a caso nell'intervallo."""
    if not pausa:
        return
    time.sleep(random.uniform(*pausa) if isinstance(pausa, tuple) else pausa)


def unisci(vecchi, nuovi, oggi):
    """Copia [(data, prezzo)] + ultimi giorni da Yahoo -> serie unita, oppure None se va riscaricato tutto
    (giorni in comune con prezzo diverso = rettifica per dividendo/split, oppure un buco tra copia e nuovi dati)."""
    if not vecchi or not nuovi:
        return None
    vv = {g: v for g, v in vecchi}
    for g, v in nuovi:
        if g in vv and vv[g] and abs(v / vv[g] - 1) > DIFF_RETTIFICA:
            return None
    ultimo = vecchi[-1][0]
    nuovi_dopo = [(g, v) for g, v in nuovi if g > ultimo]
    if nuovi_dopo and (date.fromisoformat(nuovi_dopo[0][0]) - date.fromisoformat(ultimo)).days > 6:
        return None                                    # mancano giorni in mezzo: la copia e' troppo vecchia
    taglio = (oggi - timedelta(days=GIORNI_STORICO)).isoformat()
    return [list(x) for x in vecchi if x[0] >= taglio] + [list(x) for x in nuovi_dopo]


def data_minima(oggi, ora_utc, chiusura):
    """v6.95 PARACADUTE: data minima che l'ultimo prezzo di un titolo deve avere per essere ancora "fresco".
    Ultima seduta chiusa = oggi se e' feriale e la borsa dell'area ha gia' chiuso (ora_utc >= chiusura, "HH:MM"),
    altrimenti il giorno feriale prima. Tolleranza di UNA seduta (il giro dopo recupera): minimo = feriale precedente.
    Cosi' un giro fallito durante la seduta o con un solo giorno perso NON accende "in manutenzione"."""
    g = oggi if (oggi.weekday() < 5 and ora_utc >= chiusura) else oggi - timedelta(days=1)
    while g.weekday() >= 5:
        g -= timedelta(days=1)
    g -= timedelta(days=1)
    while g.weekday() >= 5:
        g -= timedelta(days=1)
    return g.isoformat()


def freschezza(cartella, titoli, chiusura, oggi=None, ora_utc=None):
    """v6.95 AUTO-GUARIGIONE: rilegge le copie salvate (nessun download) e dice se un'area e' ancora indietro.
    Ritorna l'anomalia {codice, quando} se piu' di SOGLIA_ANOMALIA titoli hanno dati piu' vecchi di data_minima,
    altrimenti None. Usata a OGNI giro per tutte le aree: l'avviso sparisce da solo appena i dati tornano freschi."""
    if not titoli:
        return None
    oggi = oggi or date.today()
    minimo = data_minima(oggi, ora_utc or datetime.now(timezone.utc).strftime("%H:%M"), chiusura)
    vecchi = 0
    for t in titoli:
        d = (_leggi(os.path.join(cartella, "grezzi", _nome_file(t) + ".json")) or {}).get("d") or []
        if not d or d[-1][0] < minimo:
            vecchi += 1
    if vecchi / len(titoli) > SOGLIA_ANOMALIA:
        return {"codice": CODICE_ERRORE, "quando": ora_italia().strftime("%Y-%m-%d %H:%M")}
    return None


def aggiorna(cartella, titoli=None, oggi=None, scarica=scarica_auto, pausa=PAUSA, riprese=None, chiusura=CHIUSURA_UTC,
             ora_utc=None):
    """Aggiorna le copie grezze (cartella/grezzi/<T>.json). Restituisce lo stato del giro:
    {quando, ok, copia [titoli rimasti alla copia], falliti [senza nessun dato], fermo (Yahoo giu'), anomalia}."""
    oggi = oggi or date.today()
    titoli = titoli if titoli is not None else [x["t"] for x in elenco()] + [i[0] for i in INDICI]
    stato = {"quando": ora_italia().strftime("%Y-%m-%d %H:%M"), "ok": 0, "copia": [], "falliti": [], "fermo": False}
    ora_utc = ora_utc or datetime.now(timezone.utc).strftime("%H:%M")
    minimo = data_minima(oggi, ora_utc, chiusura)    # sotto questa data la copia di un titolo e' "vecchia"
    vecchie = set()                                  # titoli rimasti con dati vecchi (o senza dati): solo loro contano
    di_fila = 0
    # riprese dopo un blocco: solo nel giro vero (pausa > 0); nei test (pausa=0) ci si ferma subito come prima
    riprese = list(RIPRESE if pausa else ()) if riprese is None else list(riprese)
    coda, i, ultimi = list(titoli), 0, []          # ultimi = titoli falliti di fila (da rifare dopo la pausa)
    while i < len(coda):
        t = coda[i]
        i += 1
        f = os.path.join(cartella, "grezzi", _nome_file(t) + ".json")
        vecchio = _leggi(f) or {}
        # gia' aggiornato DOPO la chiusura USA di oggi (giro ripetuto): niente nuove richieste.
        # Un aggiornamento fatto durante la seduta (prezzi provvisori) invece si ripete la sera.
        if vecchio.get("agg") == oggi.isoformat() and vecchio.get("agg_ora", "") >= chiusura:
            stato["ok"] += 1
            continue
        nuovo = None
        if di_fila >= DI_FILA and riprese:
            # BLOCCO: pausa, poi si rifanno i titoli falliti di fila (tolti dalla copia) e si prosegue
            sec = riprese.pop(0)
            log.warning("azioni: Yahoo non risponde da %d titoli: pausa di %d s e ripresa", di_fila, sec)
            time.sleep(sec)
            for x in ultimi:
                for lista in (stato["copia"], stato["falliti"]):
                    if x in lista:
                        lista.remove(x)
            coda[i - 1:i - 1] = ultimi             # si rifanno prima del titolo corrente
            t, ultimi, di_fila = coda[i - 1], [], 0
            f = os.path.join(cartella, "grezzi", _nome_file(t) + ".json")
            vecchio = _leggi(f) or {}
        completo = (oggi.weekday() == giorno_mensile(t) and vecchio.get("agg_full", "") < (oggi - timedelta(days=3)).isoformat()) \
            or vecchio.get("agg_full", "") < (oggi - timedelta(days=8)).isoformat() or len(vecchio.get("d") or []) < 200 \
            or "hl" not in vecchio \
            or vecchio.get("hl_v", 1) < HL_V   # v9.131 ATR vero, v9.270 candele: 2 anni in UNA richiesta, una volta sola
        d = None
        if di_fila < DI_FILA:
            if not completo:
                # giorno normale: solo gli ultimi 5 giorni, uniti alla copia
                nuovo = scarica(t, "1d", "5d")
                _dormi(pausa_per(t, pausa))
                if nuovo:
                    d = unisci(vecchio.get("d"), nuovo[1], oggi)
                    if d is None:
                        log.info("azioni %s: la copia non torna (dividendo/split o buco): riscarico 2 anni", t)
                        completo = True
            if completo:
                nuovo = scarica(t)
                _dormi(pausa_per(t, pausa))
                d = nuovo[1] if nuovo else None
        if nuovo and d:
            di_fila, ultimi = 0, []
            meta = dict(nuovo[0])
            hl = meta.pop("hl", None)                 # v9.131 massimi/minimi: uniti alla copia (5 giorni nuovi + vecchi)
            vo = meta.pop("vo", None)                 # v9.388 volumi: stessa regola
            div = meta.pop("div", None)               # v9.799 dividendi: solo dove il fornitore non li da' (Milano, Londra, Asia)
            rec = dict(vecchio, t=t, agg=oggi.isoformat(), agg_ora=datetime.now(timezone.utc).strftime("%H:%M"), d=d,
                       **{k: v for k, v in meta.items() if v})
            if completo or hl:                         # dopo uno scarico completo "hl" c'e' sempre (anche vuoto):
                rec["hl"] = unisci_hl(None if completo else vecchio.get("hl"), hl)   # niente scarichi completi a ripetizione
            if completo or vo:
                rec["vo"] = unisci_vo(None if completo else vecchio.get("vo"), vo)
            if completo:
                rec["agg_full"] = oggi.isoformat()
                rec["hl_v"] = HL_V                     # v9.270 righe con l'apertura: niente altri scarichi completi
            # storico mensile: nel giorno del titolo (al massimo una volta a settimana) o se e' vecchio di oltre 10 giorni.
            # Se Yahoo non da' uno storico mensile valido, si ricava dai prezzi giornalieri (ultimo prezzo di ogni mese)
            # e si segna la data lo stesso: cosi' NON si richiede di nuovo ogni sera (prima ~3 tentativi a vuoto al giorno).
            vecchio_m = vecchio.get("agg_m", "")
            if div and "div" in vecchio:
                rec["div"] = unisci_div(vecchio["div"], div)
            subito = div is not None and "div" not in vecchio and not t.startswith("^") and stato.get("div", 0) < DIV_EXTRA and _scoperto(t)
            if subito:
                stato["div"] = stato.get("div", 0) + 1
            if subito or (oggi.weekday() == giorno_mensile(t) and vecchio_m < (oggi - timedelta(days=3)).isoformat()) \
                    or vecchio_m < (oggi - timedelta(days=10)).isoformat():
                mm = scarica(t, "1mo", "max")
                _dormi(pausa_per(t, pausa))
                if mm and mm[0].get("div") is not None:             # v9.799 la storia intera dei dividendi
                    rec["div"] = unisci_div(None, mm[0]["div"], True)
                elif subito:
                    rec["div"] = unisci_div(None, div, True)        # storia lunga non disponibile: restano gli ultimi due anni
                if mm:
                    rec["m"], rec["agg_m"] = mm[1], oggi.isoformat()
                else:
                    if not mensile_ok(vecchio.get("m")):
                        rec["m"] = mensile_da_giornaliero(d)
                    rec["agg_m"] = oggi.isoformat()
            # v9.481 storia lunga per il grafico: nel giorno del titolo, solo nel giro vero (pausa > 0), mai bloccante
            if pausa and stato.setdefault("lunghi", 0) < LUNGA_PER_GIRO and oggi.weekday() == giorno_mensile(t):
                try:
                    if aggiorna_lunga(t, cartella, oggi):
                        stato["lunghi"] += 1
                        _dormi(pausa)
                except Exception as e:                      # noqa: BLE001
                    log.warning("storia lunga di %s non aggiornata (%s)", t, e)
            rec["m"] = chiudi_mesi(rec.get("m"), rec.get("d"))      # v9.799 il mese appena finito chiude con l'ultima seduta
            _scrivi(f, rec)
            stato["ok"] += 1
        else:
            di_fila += 1
            if di_fila <= DI_FILA:
                ultimi.append(t)
            (stato["copia"] if vecchio.get("d") else stato["falliti"]).append(t)
            if not vecchio.get("d") or vecchio["d"][-1][0] < minimo:
                vecchie.add(t)
    stato["fermo"] = di_fila >= DI_FILA
    mancati = len(stato["copia"]) + len(stato["falliti"])
    stato["anomalia"] = None
    # v6.95: l'avviso "in manutenzione" scatta SOLO se i dati sono davvero vecchi (oltre una seduta di ritardo).
    # Yahoo bloccato ma copie fresche = nessun avviso (solo log): il sito mostra dati corretti.
    vecchie &= set(stato["copia"]) | set(stato["falliti"])      # tolti quelli recuperati dopo la pausa
    stato["vecchi"] = len(vecchie)
    if titoli and len(vecchie) / len(titoli) > SOGLIA_ANOMALIA:
        stato["anomalia"] = {"codice": CODICE_ERRORE, "quando": stato["quando"]}
        log.error("azioni: aggiornamento non riuscito (%s): %d titoli non aggiornati su %d%s",
                  stato["quando"], mancati, len(titoli), ", Yahoo fermo" if stato["fermo"] else "")
    elif mancati:
        log.warning("azioni: %d titoli non aggiornati (restano le copie): %s", mancati,
                    ", ".join((stato["copia"] + stato["falliti"])[:30]))
    return stato


# --------------------------------------------------------------------------- calcoli per il sito
def _var(d, giorni):
    """Variazione % dall'ultimo prezzo a quello di `giorni` di calendario prima (o il primo disponibile dopo)."""
    if len(d) < 2:
        return None
    lim = (date.fromisoformat(d[-1][0]) - timedelta(days=giorni)).isoformat()
    base = next((v for x, v in reversed(d) if x <= lim), None)
    return round((d[-1][1] / base - 1) * 100, 1) if base else None


def riassunto(rec):
    """Numeri della tabella per un titolo: prezzo, variazioni, distanza dal massimo a 52 settimane, trend rispetto
    alla media a 200 giorni e mini grafico (1 punto a settimana, scala 0-99)."""
    d = rec.get("d") or []
    if len(d) < 2:
        return None
    ult = d[-1][0]
    inizio_anno = next((v for x, v in reversed(d) if x < ult[:4] + "-01-01"), None)
    anno = [v for x, v in d if x >= (date.fromisoformat(ult) - timedelta(days=365)).isoformat()]
    sma = sum(v for _, v in d[-200:]) / len(d[-200:]) if len(d) >= 200 else None
    sett, ultima = [], None
    for x, v in d:
        if x >= (date.fromisoformat(ult) - timedelta(days=365)).isoformat():
            k = date.fromisoformat(x).isocalendar()[:2]
            if k != ultima:
                sett.append(v)
                ultima = k
            else:
                sett[-1] = v
    lo, hi = min(sett), max(sett)
    return {"p": d[-1][1], "data": ult, "v1g": round((d[-1][1] / d[-2][1] - 1) * 100, 2),
            "v1s": _var(d, 7), "v1m": _var(d, 30), "v3m": _var(d, 91),
            "vytd": round((d[-1][1] / inizio_anno - 1) * 100, 1) if inizio_anno else None, "v1a": _var(d, 365),
            "dmax": round((d[-1][1] / max(anno) - 1) * 100, 1) if anno else None,
            "t200": round((d[-1][1] / sma - 1) * 100, 1) if sma else None,
            # v7.7 icona del trend accanto al nome (stessa regola di tecnica(): prezzo e SMA 50 contro SMA 200)
            "tr": stato_trend(d[-1][1], _sma([v for _, v in d], 50), _sma([v for _, v in d], 200)),
            "sp": [round((v - lo) / (hi - lo) * 99) if hi > lo else 50 for v in sett]}


def _rsi(chiusure, n=14):
    """RSI di Wilder (0-100) sulle chiusure: media mobile esponenziale di Wilder di rialzi e ribassi."""
    if len(chiusure) <= n:
        return None
    su = giu = 0.0
    for i in range(1, n + 1):
        x = chiusure[i] - chiusure[i - 1]
        su, giu = su + max(x, 0), giu + max(-x, 0)
    su, giu = su / n, giu / n
    for i in range(n + 1, len(chiusure)):
        x = chiusure[i] - chiusure[i - 1]
        su = (su * (n - 1) + max(x, 0)) / n
        giu = (giu * (n - 1) + max(-x, 0)) / n
    return 100.0 if giu == 0 else round(100 - 100 / (1 + su / giu), 1)


def _sma(v, n, fine=None):
    """Media semplice degli n valori che finiscono all'indice fine (escluso; default: fino all'ultimo)."""
    fine = len(v) if fine is None else fine
    return sum(v[fine - n:fine]) / n if fine >= n else None


def stato_trend(prezzo, sma50, sma200):
    """1 = rialzista (prezzo e SMA 50 sopra la SMA 200), -1 = ribassista (entrambi sotto), 0 = laterale."""
    if not (sma50 and sma200):
        return None
    if prezzo > sma200 and sma50 > sma200:
        return 1
    if prezzo < sma200 and sma50 < sma200:
        return -1
    return 0


def tecnica(d, hl=None):
    """v7.7 ANALISI TECNICA del titolo (chiusure giornaliere [(data, prezzo)]), calcolata qui sui prezzi
    dell'archivio (stesse formule dell'API tecnica di EODHD, senza chiamate in piu'):
      - SMA 50 / SMA 200 e TREND (stato_trend) con i giorni di borsa da cui dura;
      - RSI 14 (Wilder): sopra 70 ipercomprato, sotto 30 ipervenduto;
      - ATR 14 % (v9.131 ATR vero con massimo e minimo, vedi atr_vero; senza massimi/minimi media di Wilder delle
        variazioni assolute delle chiusure): movimento medio di un giorno; utile per la distanza di uno stop;
      - posizione nel range di 52 settimane (0 = minimo, 100 = massimo)."""
    c = [v for _, v in d]
    if len(c) < 60:
        return None
    s50, s200 = _sma(c, 50), _sma(c, 200)
    tr = stato_trend(c[-1], s50, s200)
    gg = 0
    if tr is not None:                                  # da quanti giorni di borsa dura lo stato di oggi
        for i in range(len(c) - 1, 199, -1):
            if stato_trend(c[i], _sma(c, 50, i + 1), _sma(c, 200, i + 1)) != tr:
                break
            gg += 1
    atr = atr_vero(d, hl)                               # v9.131 ATR vero (stessa formula di EODHD)
    if atr is None:                                     # copia senza massimi/minimi (es. primo giro): solo chiusure
        var = [abs(c[i] / c[i - 1] - 1) * 100 for i in range(1, len(c)) if c[i - 1]]
        atr = sum(var[:14]) / 14 if len(var) >= 14 else None
        for x in var[14:]:
            atr = (atr * 13 + x) / 14
    ult = d[-1][0]
    anno = [v for x, v in d if x >= (date.fromisoformat(ult) - timedelta(days=365)).isoformat()]
    lo, hi = min(anno), max(anno)
    return {"sma50": round(s50, 4) if s50 else None, "sma200": round(s200, 4) if s200 else None,
            "tr": tr, "tr_gg": gg if tr is not None else None, "rsi": _rsi(c[-300:]),
            "atr": round(atr, 2) if atr is not None else None,
            "min52": lo, "max52": hi, "pos52": round((c[-1] - lo) / (hi - lo) * 100) if hi > lo else 50}


def stagionalita(m):
    """Stagionalita' mensile dallo storico mensile [(AAAA-MM, prezzo)]: per ogni mese di calendario rendimento
    medio, mediano, % di anni positivi e numero di anni. Il mese in corso (incompleto) e' escluso."""
    if not m or len(m) < 13:
        return None
    corrente = ora_italia().strftime("%Y-%m")
    r = {}
    # le barre mensili di Yahoo portano la chiusura di FINE mese: rendimento del mese b = chiusura b / chiusura a
    for (a, va), (b, vb) in zip(m, m[1:]):
        if b >= corrente:            # mese in corso: non ancora chiuso
            break
        if _mesi(b) - _mesi(a) != 1:  # buco o barra trimestrale: non e' il rendimento di UN mese, si salta
            continue
        r.setdefault(int(b[5:]), []).append(vb / va - 1)
    out = []
    for mese in range(1, 13):
        x = sorted(r.get(mese, []))
        if not x:
            out.append(None)
            continue
        med = x[len(x) // 2] if len(x) % 2 else (x[len(x) // 2 - 1] + x[len(x) // 2]) / 2
        out.append({"media": round(sum(x) / len(x) * 100, 2), "mediana": round(med * 100, 2),
                    "pos": round(100 * sum(v > 0 for v in x) / len(x)), "n": len(x)})
    return {"dal": m[0][0][:4], "mesi": out}


UTILI_GIORNI = 100                      # v9.275 conti "dell'ultimo trimestre": usciti negli ultimi 100 giorni


def sorpresa_recente(cartella, t, oggi=None):
    """v9.275 EARNINGS PER SETTORE (Ya, 06/12/2026): sorpresa % dell'utile per azione sulla stima (file utili/<T>.json,
    utili_az.py, EODHD) se i conti sono usciti negli ultimi UTILI_GIORNI giorni; altrimenti None."""
    u = _leggi(os.path.join(cartella, "pubblico", "utili", _nome_file(t) + ".json")) or {}
    oggi = oggi or date.today()
    for x in u.get("u") or []:
        if x.get("sorp") is not None and str(x.get("d") or "") >= (oggi - timedelta(days=UTILI_GIORNI)).isoformat():
            return round(float(x["sorp"]), 1)
        break                                  # solo l'ultima uscita conta
    return None


def pubblica(cartella, stato=None, titoli=None):
    """Scrive cartella/pubblico/: indice.json (tutti i titoli + indici + settori) e titoli/<T>.json.
    Usa SOLO le copie grezze: se oggi Yahoo non ha risposto, la scheda mostra gli ultimi dati con l'avviso."""
    el = titoli if titoli is not None else elenco()
    righe, dettagli, mensili = [], 0, {}
    ev = _leggi(os.path.join(cartella, "pubblico", "eventi_titoli.json")) or {}     # v7.27 delistati, fermi, split
    SOSPESI.clear()
    SOSPESI.update(set(ev.get("delistati") or {}) | set(ev.get("fermi") or {}))
    spx = _leggi(os.path.join(cartella, "grezzi", _nome_file("^GSPC") + ".json"))     # v8.04 per lo stato del titolo
    # v9.356 QUADRO A 3 MESI (quadro3m.py): si calcola PRIMA per tutte le azioni USA, perche' due dati (forza e
    #   volatilita') sono una posizione nell'universo del giorno. Mai bloccante: senza quadro la scheda resta com'era.
    quadri = {}
    try:
        from . import quadro3m
        # v9.364 anche i titoli USA dei grandi investitori (listino "grandi"); gli ETF restano senza quadro (niente utile)
        usa = [y["t"] for y in el if ("sp500" in y["l"] or "ndx" in y["l"] or "grandi" in y["l"]) and "." not in y["t"]]
        from . import bilanci_mondo
        _prezzi = lambda t: _leggi(os.path.join(cartella, "grezzi", _nome_file(t) + ".json"))      # noqa: E731
        _oggi = date.today()

        def _bilancio_usa(t):
            # v9.360 bilancio SEC; se manca o e' vecchio (Exxon, Synchrony, APA...) i conti di bilanci_mondo.py
            if bilanci_mondo._sec_recente(cartella, t, _oggi):
                return _leggi(os.path.join(cartella, "pubblico", "bilanci", _nome_file(t) + ".json"))
            return bilanci_mondo.leggi(cartella, t) or _leggi(os.path.join(cartella, "pubblico", "bilanci", _nome_file(t) + ".json"))
        quadri = quadro3m.tutti(usa, _prezzi, _bilancio_usa)
        # v9.360 azioni non USA: terzi dentro l'area, conti da bilanci_mondo.py, frequenze dello studio non USA
        try:
            quadri.update(quadro3m.tutti_mondo([y["t"] for y in el if quadro3m.area_di(y["t"])], _prezzi,
                                               lambda t: bilanci_mondo.leggi(cartella, t)))
        except Exception as e:                           # noqa: BLE001
            log.warning("quadro a 3 mesi delle azioni non USA non calcolato (%s: %s)", type(e).__name__, e)
    except Exception as e:                               # noqa: BLE001
        log.warning("quadro a 3 mesi non calcolato (%s: %s)", type(e).__name__, e)
    for x in el:
        rec = _leggi(os.path.join(cartella, "grezzi", _nome_file(x["t"]) + ".json"))
        r = riassunto(rec) if rec else None
        if not r:
            continue
        rec["m"] = chiudi_mesi(rec.get("m"), rec.get("d"))      # v9.799 anche per i titoli gia' aggiornati oggi
        stag = stagionalita(rec.get("m"))
        mese = (stag or {}).get("mesi", [None] * 12)[ora_italia().month - 1] if stag else None
        righe.append(dict({"t": x["t"], "n": rec.get("nome") or x["nome"], "s": x["s"], "l": x["l"],
                           "val": rec.get("valuta"), "st_media": mese and mese["media"], "st_pos": mese and mese["pos"],
                           "st_n": mese and mese["n"]}, **r))
        if x["t"] in DOPPIE:                   # v7.24 seconda quotazione: la tabella rimanda alla principale
            righe[-1]["dq"] = DOPPIE[x["t"]]
        if x["t"] in (ev.get("delistati") or {}):  # v7.27 stato del titolo: "dl" tolto dalla borsa, "fermo" prezzi fermi
            righe[-1]["ev"] = "dl"
        elif x["t"] in (ev.get("fermi") or {}):
            righe[-1]["ev"] = "fermo"
        if x["t"] in (ev.get("split") or {}):      # frazionamento recente: nota nella scheda
            righe[-1]["spl"] = {k: ev["split"][x["t"]][k] for k in ("data", "r")}
        us = sorpresa_recente(cartella, x["t"])     # v9.275 conti dell'ultimo trimestre contro la stima (card dei settori)
        if us is not None:
            righe[-1]["us"] = us
        try:                                   # v7.22 rendimento da dividendo (ultimi 12 mesi) al prezzo di oggi
            from . import dividendi
            righe[-1]["dy"] = dividendi.rendimento(cartella, x["t"], r.get("p"), rec.get("valuta"))
        except Exception:
            pass
        # v8.04 STATO DEL TITOLO (stato_titolo.py): euforia / sconto con cassa / sconto senza cassa. Mai bloccante.
        stt = None
        try:
            from . import stato_titolo
            bil = _leggi(os.path.join(cartella, "pubblico", "bilanci", _nome_file(x["t"]) + ".json"))
            stt = stato_titolo.calcola(rec, spx, bil, x["s"], date.fromisoformat(r["data"]))
            if stt:
                righe[-1]["stt"] = stt["k"]
        except Exception as e:
            log.info("stato del titolo %s non calcolato (%s)", x["t"], type(e).__name__)
        det = {"t": x["t"], "n": rec.get("nome") or x["nome"], "s": x["s"], "l": x["l"], "val": rec.get("valuta"),
               "borsa": rec.get("borsa"), "d": rec["d"], "m": rec.get("m") or [], "stag": stag,
               "tec": tecnica(rec["d"], rec.get("hl")), "stato": stt,                     # v7.7 analisi tecnica, v8.04 stato
               "q3": quadri.get(x["t"]),                                                   # v9.356 quadro a 3 mesi (o None)
               # v9.270 candele dell'ultimo anno: [data, massimo, minimo, apertura] in rapporto alla chiusura del giorno
               "cd": [r for r in (rec.get("hl") or []) if len(r) == 4],
               # v9.388 volumi degli stessi giorni delle candele: [[data, volume], ...] (assente se la fonte non li da')
               **({"vo": [r for r in rec["vo"] if r[1] > 0]} if any(r[1] > 0 for r in rec.get("vo") or []) else {})}
        _scrivi(os.path.join(cartella, "pubblico", "titoli", _nome_file(x["t"]) + ".json"), det)
        mensili[x["t"]] = [v for _, v in (rec.get("m") or [])[:-1]]   # SMART DISCOUNT: solo mesi chiusi
        dettagli += 1
    indici = []
    for t, nome, l in INDICI:
        rec = _leggi(os.path.join(cartella, "grezzi", _nome_file(t) + ".json"))
        r = riassunto(rec) if rec else None
        if r:
            indici.append(dict({"t": t, "n": nome, "l": l, "val": rec.get("valuta")}, **r))
    punteggi(righe)
    try:                                       # v6.55 SMART DISCOUNT (sconto.py): mai bloccante per la scheda
        from . import sconto
        log.warning("smart discount: %d titoli valutati", sconto.calcola(mensili, righe))
    except Exception as e:
        log.warning("smart discount non calcolato (%s: %s)", type(e).__name__, e)
    top = vetrina(righe)
    ultimo = max((r["data"] for r in righe), default=None)
    indice = {"aggiornato": ultimo, "generato": ora_italia().strftime("%Y-%m-%d %H:%M"),
              "anomalia": (stato or {}).get("anomalia"),
              "settori": [{"id": i, "nome": n, "etf": e} for i, n, e in SETTORI],
              "listini": [{"id": k, "nome": v} for k, v in LISTINI.items()],
              "indici": indici, "titoli": righe, "top": [r["t"] for r in top]}
    _scrivi(os.path.join(cartella, "pubblico", "indice.json"), indice)
    # file piccolo per la vetrina della Dashboard (si carica all'apertura del terminale, ~3 KB)
    _scrivi(os.path.join(cartella, "pubblico", "top.json"),
            {"aggiornato": ultimo, "mese": ora_italia().month, "anomalia": indice["anomalia"],
             "settori": {i: n for i, n, _ in SETTORI}, "listini": LISTINI, "titoli": top,
             "sconto": in_sconto(righe, top), "ampiezza": ampiezza(righe),
             "economie": economie_borsa(righe, indici)})
    _scrivi(os.path.join(cartella, "stato.json"), dict(stato or {}, pubblicati=len(righe)))
    log.info("azioni: %d titoli pubblicati (%d schede dettaglio), dati al %s", len(righe), dettagli, ultimo)
    return indice


AREE_AMPIEZZA = (("USA", ("",)), ("Europa", ("MI", "DE", "PA", "AS", "MC", "BR", "HE", "VI", "IR", "LS")),
        ("Asia", ("T", "HK", "SS", "SZ", "NS", "BO")))


def ampiezza(righe):
    """v7.9 AMPIEZZA DEL MERCATO per la Dashboard: quanti titoli sono in trend rialzista / laterale / ribassista
    (stessa regola della freccia dell'Azionario: prezzo e SMA 50 contro SMA 200), in totale e per area."""
    def conta(rr):
        tr = [r.get("tr") for r in rr if r.get("tr") is not None]
        return {"su": sum(1 for x in tr if x == 1), "lat": sum(1 for x in tr if x == 0),
                "giu": sum(1 for x in tr if x == -1), "n": len(tr)}
    suff = lambda t: t.rsplit(".", 1)[1] if "." in t else ""
    return {"tot": conta(righe),
            "aree": [dict(conta([r for r in righe if suff(r["t"]) in s]), nome=n) for n, s in AREE_AMPIEZZA]}


# v7.21 BORSA PER ECONOMIA (sezione "Quadro economico" della Dashboard): per USA, Eurozona e Giappone, settore per
# settore, quanti titoli sono in trend rialzista e il punteggio medio, piu' gli indici della stessa economia.
# Regno Unito, Australia e Canada non hanno titoli nell'Azionario: la Dashboard mostra solo i loro dati economici.
ECONOMIE_BORSA = {"usa": (("",), ("^GSPC", "^NDX")),
                  "eur": (("MI", "DE", "PA", "AS", "MC", "BR", "HE", "VI", "IR", "LS"), ("^STOXX50E", "^GDAXI", "FTSEMIB.MI")),   # v9.371 + Austria, Irlanda, Portogallo
                  "jpn": (("T",), ("^N225",)),
                  "gbr": (("L",), ("^FTSE",)), "can": (("TO",), ("^GSPTSE",)), "aus": (("AX",), ("^AXJO",))}


def economie_borsa(righe, indici):
    """{economia: {"settori": {id: {"n", "su", "pt"}}, "indici": [{"n", "tr", "v3m", "v1a"}]}}.
    su = titoli in trend rialzista (stessa freccia dell'Azionario), pt = punteggio medio 0-100 del settore."""
    suff = lambda t: t.rsplit(".", 1)[1] if "." in t else ""
    per_t = {i["t"]: i for i in indici}
    out = {}
    for eid, (suffissi, idx) in ECONOMIE_BORSA.items():
        settori = {}
        for r in righe:
            if suff(r["t"]) not in suffissi or r.get("tr") is None:
                continue
            s = settori.setdefault(r["s"], {"n": 0, "su": 0, "pt": 0})
            s["n"] += 1
            s["su"] += r["tr"] == 1
            s["pt"] += r.get("pt") or 0
        for s in settori.values():
            s["pt"] = round(s["pt"] / s["n"]) if s["n"] else None
        out[eid] = {"settori": settori,
                    "indici": [{"n": per_t[t]["n"], "tr": per_t[t].get("tr"), "v3m": per_t[t].get("v3m"),
                                "v1a": per_t[t].get("v1a")} for t in idx if t in per_t]}
    return out


def punteggi(righe):
    """Aggiunge a ogni riga 'pt' (0-100) e 'rk' (posizione). Un dato mancante vale il percentile mediano (50)."""
    n = len(righe)
    if not n:
        return righe
    perc = {}
    for k in PESI:
        val = sorted((r[k], i) for i, r in enumerate(righe) if r.get(k) is not None)
        for pos, (_, i) in enumerate(val):
            perc.setdefault(i, {})[k] = 100 * pos / max(1, len(val) - 1)
    for i, r in enumerate(righe):
        p = perc.get(i, {})
        r["pt"] = round(sum(w * p.get(k, 50) for k, w in PESI.items()))
    for pos, r in enumerate(sorted(righe, key=lambda x: -x["pt"])):
        r["rk"] = pos + 1
    return righe


def vetrina(righe, n=TOP_N):
    """I titoli piu' forti di oggi per la Dashboard: punteggio alto E condizioni tutte favorevoli
    (sopra la media a 200 giorni, 3 e 12 mesi positivi, mese in corso storicamente positivo in almeno il 60% degli
    anni con almeno 8 anni di storia, non piu' del 15% sotto il massimo a 52 settimane). Al massimo 1 per settore."""
    ok = [r for r in righe if acquistabile(r["t"]) and (r.get("t200") or -1) > 0 and (r.get("v3m") or -1) > 0 and (r.get("v1a") or -1) > 0
          and (r.get("st_media") or -1) > 0 and (r.get("st_pos") or 0) >= 60 and (r.get("st_n") or 0) >= MIN_ANNI_STAG
          and (r.get("dmax") or -100) > -15]
    out, settori = [], set()
    for r in sorted(ok, key=lambda x: -x["pt"]):
        if r["s"] in settori:
            continue
        settori.add(r["s"])
        out.append({k: r.get(k) for k in ("t", "n", "s", "l", "val", "p", "v1g", "v1m", "v3m", "v1a", "t200", "dmax",
                                          "st_media", "st_pos", "st_n", "pt", "rk", "sp")})
        if len(out) == n:
            break
    return out


def in_sconto(righe, top, n=SCONTO_N):
    """v6.66 TITOLI IN SCONTO per la Dashboard ("da tenere d'occhio", NON una selezione dei portafogli: nello studio
    lo Smart Discount usato come filtro toglieva rendimento). Regole fissate prima:
      - Smart Discount >= 60 (scontato rispetto alla SUA storia) e almeno -10% dal massimo delle ultime 12 chiusure;
      - non un crollo: sconto non oltre -35% (oltre di solito c'e' un problema dell'azienda, non uno sconto);
      - trend di fondo ancora sano: ultimi 12 mesi positivi;
      - in passato comprare a questo sconto e' andato almeno come comprare a caso (qualita' >= 50);
      - settori diversi tra loro e da quelli della vetrina (diversificazione); ordine per punteggio di sconto."""
    usati = {r["s"] for r in top}
    ok = [r for r in righe if acquistabile(r["t"]) and (r.get("sd") or 0) >= 60 and -35 <= (r.get("sdo") or 0) <= -10
          and (r.get("v1a") or -1) > 0 and (r.get("sdq") or 0) >= 50]
    out = []
    for r in sorted(ok, key=lambda x: (-x["sd"], -(x.get("pt") or 0))):
        if r["s"] in usati:
            continue
        usati.add(r["s"])
        out.append({k: r.get(k) for k in ("t", "n", "s", "l", "val", "p", "v1g", "v1a", "pt", "sd", "sdo", "sdr", "sdq",
                                          "sdn", "sdv", "sdb", "sdx", "sp")})
        if len(out) == n:
            break
    return out


# --------------------------------------------------------------------------- copia nel sito
def _premium(dest):
    """v7.93 dati Premium delle azioni cifrati nel sito (premium.py). Un errore qui non deve mai fermare il sito,
    ma i dati Premium non devono restare in chiaro: in caso di errore si tolgono le cartelle per titolo."""
    try:
        from . import premium
        premium.proteggi_azioni(dest)
    except Exception as e:
        import shutil
        log.error("premium: protezione delle azioni non riuscita (%s): tolte le schede dei titoli", type(e).__name__)
        for c in ("titoli", "bilanci", "bilanci_storia", "dividendi", "notizie", "intraday", "profili"):
            shutil.rmtree(os.path.join(dest, c), ignore_errors=True)
        for f in ("top.json", "satellite.json", "bilanci.json", "indice.json"):
            try:
                os.remove(os.path.join(dest, f))
            except OSError:
                pass


def _schede_a_mano(dest):
    """v9.575 (Ya, 23/12/2026: "e' molto grave" una scheda con i dati di un'altra societa') Le correzioni delle schede azienda
    (descrizioni.json, correzioni_profili.json) si applicano anche a OGNI pubblicazione del sito, prima della cifratura: vanno
    online in pochi minuti invece che col giro USA delle 22:35. Mai bloccante. DEBUG: riga "profili: correzioni a mano"."""
    import tempfile
    try:
        from . import profili
        with tempfile.TemporaryDirectory() as d:
            os.symlink(os.path.abspath(dest), os.path.join(d, "pubblico"))      # profili.py lavora su <cartella>/pubblico
            return profili.applica_manuali(d)
    except Exception as e:
        log.error("profili: correzioni non applicate al sito (%s: %s)", type(e).__name__, e)
        return None


def copia_nel_sito(out, ramo="azioni", cartella_locale=None):
    """Copia pubblico/ del ramo git "azioni" dentro <out>/azioni/ (lo fa il workflow del sito).
    Se il ramo non c'e' (primo giorno, PC senza git) non fa niente: la scheda mostra il suo stato vuoto."""
    import shutil
    import subprocess
    import tarfile
    import io
    dest = os.path.join(out, "azioni")
    if cartella_locale:                                   # prova sul PC: copia da una cartella gia' pronta
        src = os.path.join(cartella_locale, "pubblico")
        if os.path.isdir(src):
            shutil.rmtree(dest, ignore_errors=True)
            shutil.copytree(src, dest)
            _schede_a_mano(dest)
            _premium(dest)
            return True
        return False
    try:
        subprocess.run(["git", "fetch", "-q", "--depth", "1", "origin", ramo], check=True, timeout=120,
                       capture_output=True)
        tar = subprocess.run(["git", "archive", "FETCH_HEAD", "pubblico"], check=True, timeout=120,
                             capture_output=True).stdout
        shutil.rmtree(dest, ignore_errors=True)
        with tarfile.open(fileobj=io.BytesIO(tar)) as tf:
            for m in tf.getmembers():
                if m.isfile() and m.name.startswith("pubblico/") and ".." not in m.name:
                    p = os.path.join(dest, m.name[len("pubblico/"):])
                    os.makedirs(os.path.dirname(p), exist_ok=True)
                    with open(p, "wb") as fh:
                        fh.write(tf.extractfile(m).read())
        from . import chiusi                              # v9.578 file Premium: nel ramo sono cifrati
        for n, b in chiusi.dal_ramo().items():
            if n.startswith("pubblico/"):
                p = os.path.join(dest, n[len("pubblico/"):])
                os.makedirs(os.path.dirname(p), exist_ok=True)
                with open(p, "wb") as fh:
                    fh.write(b)
        log.info("azioni: dati copiati nel sito (%s)", dest)
        _schede_a_mano(dest)
        _premium(dest)
        return True
    except Exception as e:
        log.warning("azioni: ramo '%s' non disponibile (%s): la scheda Azioni mostra l'ultimo stato pubblicato",
                    ramo, type(e).__name__)
        return False


def main(argv):
    cartella = argv[1] if len(argv) > 1 and not argv[1].startswith("-") else "dati_azioni"
    titoli = None
    if "--prova" in argv:
        titoli = elenco()[:12]
    else:
        # v9.184 portafogli dei grandi investitori dai moduli 13F della SEC (miliardari.py): mai bloccante.
        # v9.367 PRIMA dell'elenco aggiuntivo: un titolo nuovo in un portafoglio entra nel terminale nello stesso giro
        #   (prima serviva un giro in piu' e per un giorno la riga restava non cliccabile).
        try:
            from . import miliardari
            miliardari.aggiorna(cartella)
        except Exception:
            import traceback
            log.error("portafogli 13F non aggiornati:\n%s", traceback.format_exc())
        # v9.364 titoli dei grandi investitori fuori dagli indici: entrano nell'elenco da soli (elenco_extra.py), mai bloccante
        try:
            from . import elenco_extra
            elenco_extra.aggiorna(cartella, [x["t"] for x in elenco()])
        except Exception:
            import traceback
            log.error("elenco aggiuntivo non aggiornato:\n%s", traceback.format_exc())
        # v9.370 listini completi di Australia e Canada dal file ufficiale dell'ETF (una volta a settimana), mai bloccante
        #   Il download parte solo nel giro vero (dove c'e' la chiave dei prezzi) o con LISTINI_ETF=1: i test e le prove
        #   in locale non toccano la rete; l'elenco gia' salvato si legge comunque (carica_extra).
        try:
            from . import listini_etf
            if os.environ.get("EODHD_API_KEY") or os.environ.get("LISTINI_ETF") == "1":
                listini_etf.aggiorna(cartella)
        except Exception:
            import traceback
            log.error("listini completi non aggiornati:\n%s", traceback.format_exc())
        carica_extra(cartella)
    # v6.86 --area asia|europa|usa: si scaricano solo i titoli di quell'area (gli altri restano alla copia del loro giro).
    # Senza --area (o "tutte", es. avvio a mano) si aggiornano tutti come prima.
    sel = argv[argv.index("--area") + 1] if "--area" in argv and argv.index("--area") + 1 < len(argv) else "tutte"
    sel = sel if sel in AREE else "tutte"
    tutti = [x["t"] for x in (titoli or elenco())] + [i[0] for i in INDICI]
    da_fare = tutti if sel == "tutte" else [t for t in tutti if area(t) == sel]
    try:                                       # v7.25 orari e festivita' delle borse (una volta a settimana)
        from . import orari_borse
        orari_borse.aggiorna(cartella)
    except Exception as e:
        log.warning("calendario borse non aggiornato (%s)", e)
    if sel in ("usa", "tutte"):
        # v7.27 frazionamenti PRIMA dei prezzi: lo storico di chi si e' frazionato si riscarica gia' in questo giro
        try:
            from . import eventi_titoli
            eventi_titoli.aggiorna(cartella, el=titoli)
        except Exception as e:
            log.warning("frazionamenti/delistati non controllati (%s)", e)
    stato = aggiorna(cartella, da_fare, chiusura=CHIUSURA.get(sel, CHIUSURA_UTC))
    try:                                       # v7.27 prezzi fermi ricalcolati con i prezzi appena scaricati
        from . import eventi_titoli
        eventi_titoli.aggiorna(cartella, el=titoli, frazionamenti=False)
    except Exception as e:
        log.warning("controllo prezzi fermi non riuscito (%s)", e)
    errore_giro = bool(stato.get("anomalia"))
    # STATO PER AREA: un giro riuscito toglie solo l'anomalia della SUA area; il popup/striscia resta finche' un'area
    # e' ancora indietro. stato.json conserva {aree: {asia: {...}, europa: {...}, usa: {...}}}.
    aree = (_leggi(os.path.join(cartella, "stato.json")) or {}).get("aree") or {}
    for a in (AREE if sel == "tutte" else (sel,)):
        aree[a] = {"quando": stato["quando"], "anomalia": stato.get("anomalia"), "ok": stato["ok"],
                   "mancati": len(stato["copia"]) + len(stato["falliti"])}
    # v6.95 AUTO-GUARIGIONE delle ALTRE aree: la loro anomalia si ricalcola dalle copie salvate (senza scaricare).
    # Se nel frattempo i dati sono freschi l'avviso sparisce; se un'area resta ferma troppo a lungo, si accende.
    # v7.61 RECUPERO: GitHub a volte ritarda di ore o salta un giro programmato (12/11/2026: giro Europa partito con 5 ore
    # di ritardo, la striscia "In manutenzione" e' rimasta accesa per ore con i dati di un'area indietro di 2 sedute).
    # Se un'ALTRA area risulta indietro, i suoi titoli si scaricano subito in questo giro (solo quando serve).
    for a in AREE:
        if a in aree and (sel != "tutte" and a != sel):
            tit_a = [t for t in tutti if area(t) == a]
            aree[a]["anomalia"] = freschezza(cartella, tit_a, CHIUSURA.get(a, CHIUSURA_UTC))
            if aree[a]["anomalia"] and not stato.get("fermo"):
                log.warning("azioni: area %s indietro (giro saltato o in ritardo): recupero in questo giro", a)
                rec = aggiorna(cartella, tit_a, chiusura=CHIUSURA.get(a, CHIUSURA_UTC))
                aree[a] = {"quando": rec["quando"], "anomalia": rec.get("anomalia"), "ok": rec["ok"],
                           "mancati": len(rec["copia"]) + len(rec["falliti"]), "recupero": True}
    stato["area"], stato["aree"] = sel, aree
    stato["anomalia"] = next((v["anomalia"] for v in aree.values() if v.get("anomalia")), None)
    if sel in ("usa", "tutte"):
        # v7.22 dividendi di ogni titolo (EODHD, una volta a settimana per titolo): mai bloccante.
        # v7.24 PRIMA di pubblica(): cosi' la colonna "Div." usa i dividendi appena scaricati (prima arrivava un giorno dopo)
        try:
            from . import dividendi
            dividendi.aggiorna(cartella, el=titoli)
        except Exception:
            import traceback
            log.error("dividendi dei titoli non aggiornati:\n%s", traceback.format_exc())
    # v9.360 conti annuali delle aziende senza bilancio SEC (bilanci_mondo.py): PRIMA di pubblica(), che li usa per il
    #   Quadro a 3 mesi. Una volta a settimana per titolo, mai bloccante.
    try:
        from . import bilanci_mondo
        bilanci_mondo.aggiorna(cartella, titoli if titoli is not None else elenco())
    except Exception:
        import traceback
        log.error("bilanci mondo non aggiornati:\n%s", traceback.format_exc())
    pubblica(cartella, stato, titoli)
    if sel not in ("usa", "tutte"):
        # giri Asia/Europa: solo prezzi e scheda. 5 azioni scelte, bilanci SEC e profili restano al giro USA della sera
        # (le 5 azioni scelte devono decidere con TUTTI i prezzi del giorno, come prima).
        print(json.dumps({k: (v if not isinstance(v, list) else len(v)) for k, v in stato.items()}, ensure_ascii=False))
        return 1 if errore_giro else 0
    # v7.26 grafici intraday "5 giorni" della scheda del titolo (intraday.py): una volta al giorno, mai bloccante
    try:
        from . import intraday
        from . import eventi_titoli
        ev = _leggi(eventi_titoli.file_eventi(cartella)) or {}
        intraday.aggiorna(cartella, el=titoli, split=ev.get("split"))      # barre rettificate se c'e' un frazionamento
    except Exception as e:
        log.warning("intraday non aggiornato (%s)", e)
    # quota "Azioni scelte" dei portafogli modello (satellite.py): mai bloccante per la scheda Azionario
    try:
        from . import satellite
        satellite.calcola(cartella, titoli=titoli, anomalia=bool(stato.get("anomalia")))
    except Exception:
        import traceback
        log.error("satellite non calcolato:\n%s", traceback.format_exc())
    # bilanci delle aziende USA dalla SEC (fondamentali.py): una volta a settimana per titolo, mai bloccante
    try:
        from . import fondamentali
        fondamentali.aggiorna(cartella, el=titoli)
    except Exception:
        import traceback
        log.error("bilanci SEC non aggiornati:\n%s", traceback.format_exc())
    # v9.01 Magnifiche 7 (mag7.py): peso nell'S&P 500 / Nasdaq-100 e contributo al movimento, mai bloccante
    try:
        from . import mag7
        mag7.aggiorna(cartella, el=titoli)
    except Exception:
        import traceback
        log.error("magnifiche 7 non calcolate:\n%s", traceback.format_exc())
    # v6.64 storico COMPLETO dei bilanci USA con le date di pubblicazione (per gli studi sulla qualita'): mai bloccante
    try:
        from . import fondamentali
        fondamentali.storia(cartella, el=titoli)
    except Exception:
        import traceback
        log.error("storico bilanci non aggiornato:\n%s", traceback.format_exc())
    # profilo delle aziende da Wikidata/Wikipedia (profili.py): ognuno al massimo una volta al mese, mai bloccante
    try:
        from . import profili
        # v9.513 (Ya, 20/12/2026: 710 titoli senza scheda dell'azienda) l'elenco si passa in modo esplicito: profili.py
        #   importa "cot_radar.azioni", che e' una copia diversa da questo programma avviato con "python -m" e non vede i
        #   titoli aggiunti da carica_extra (grandi investitori, listini completi di Londra, Toronto, Australia...).
        #   Prima il passo vedeva solo i titoli del CSV e scriveva "0 da aggiornare".
        profili.aggiorna(cartella, el=titoli if titoli is not None else elenco())
        profili.applica_manuali(cartella)          # v9.304 descrizioni scritte a mano dove Wikipedia non arriva
    except Exception:
        import traceback
        log.error("profili aziende non aggiornati:\n%s", traceback.format_exc())
    # v7.15 ultime notizie di ogni titolo (EODHD, solo titoli e link): mai bloccante
    try:
        from . import notizie_az
        notizie_az.aggiorna(cartella, el=titoli)
    except Exception:
        import traceback
        log.error("notizie dei titoli non aggiornate:\n%s", traceback.format_exc())
    # v9.89 acquisti e vendite degli insider (EODHD, moduli Form 4 della SEC, solo titoli USA): mai bloccante
    try:
        from . import insider_az
        insider_az.aggiorna(cartella, el=titoli)
    except Exception:
        import traceback
        log.error("insider dei titoli non aggiornati:\n%s", traceback.format_exc())
    # v9.483 bitcoin di Strategy (dichiarazioni 8-K alla SEC) per il grafico di Bitcoin: mai bloccante
    try:
        from . import strategy_btc
        strategy_btc.aggiorna(cartella)
    except Exception:
        import traceback
        log.error("Strategy non aggiornata:\n%s", traceback.format_exc())
    # v9.503 Sharpe, Sortino e Calmar di Bitcoin a 1 anno (grafico di Bitcoin, azioni/btc_rischio.json): mai bloccante
    try:
        from . import btc_rischio
        btc_rischio.aggiorna(cartella)
    except Exception:
        import traceback
        log.error("Sharpe/Sortino/Calmar non aggiornati:\n%s", traceback.format_exc())
    # v9.836 titoli e pesi dentro gli ETF americani (moduli N-PORT della SEC, azioni/etf_dentro.json): mai bloccante
    try:
        from . import etf_dentro
        etf_dentro.aggiorna(cartella)
    except Exception:
        import traceback
        log.error("titoli dentro gli ETF non aggiornati:\n%s", traceback.format_exc())
    # v9.367 i portafogli 13F (miliardari.py) si aggiornano all'inizio del giro, prima dell'elenco aggiuntivo (vedi main)
    # v9.90 utili rispetto alle attese e sentiment delle notizie (EODHD): mai bloccante
    try:
        from . import utili_az
        utili_az.aggiorna(cartella, el=titoli)
    except Exception:
        import traceback
        log.error("utili e sentiment dei titoli non aggiornati:\n%s", traceback.format_exc())
    # v9.700 una riga corta per titolo (conti, dirigenti, grandi investitori, volatilita') per le domande a piu' condizioni
    #   dell'Agente: dopo utili, insider e miliardari, che legge. Mai bloccante: se manca qualcosa resta il file di ieri.
    try:
        from . import agente_azioni
        agente_azioni.scrivi(cartella)
    except Exception:
        import traceback
        log.error("tavola delle azioni per l'Agente non scritta:\n%s", traceback.format_exc())
    # v9.524 COPERTURA DELL'AZIONARIO (Ya, 20/12/2026: schede senza descrizione, 700 titoli senza dividendi e utili
    #   scoperti solo guardando a mano): un file piccolo dice quanti titoli hanno scheda, dividendi, utili, notizie e
    #   intraday; la sorveglianza lo legge ogni ora (sorveglianza.problemi_copertura) e avvisa se qualcosa cala.
    try:
        scrivi_copertura(cartella)
    except Exception:
        import traceback
        log.error("copertura dell'Azionario non scritta:\n%s", traceback.format_exc())
    print(json.dumps({k: (v if not isinstance(v, list) else len(v)) for k, v in stato.items()}, ensure_ascii=False))
    return 1 if errore_giro else 0


def copertura(cartella):
    """v9.524 {agg, titoli, descrizioni, altra_societa: [ticker], dividendi, utili, notizie, intraday}: quanti titoli
    dell'elenco hanno ogni tipo di dato in <cartella>/pubblico/. "altra_societa" = schede automatiche la cui descrizione
    non parla dell'azienda (profili.pertinente). Mai un'eccezione per un file strano."""
    from . import profili
    pub = os.path.join(cartella, "pubblico")
    nomi = {x["t"]: x.get("nome") for x in elenco()}
    conta = lambda sotto: sum(1 for t in nomi if os.path.exists(os.path.join(pub, sotto, _nome_file(t) + ".json")))
    desc, altra = 0, []
    for t, nome in nomi.items():
        p = _leggi(os.path.join(pub, "profili", _nome_file(t) + ".json")) or {}
        d = p.get("desc") or {}
        if d.get("testo"):
            desc += 1
            if not d.get("manuale") and not profili.pertinente(d.get("testo"), nome, t):
                altra.append(t)
    return {"agg": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"), "titoli": len(nomi), "descrizioni": desc,
            "altra_societa": sorted(altra)[:30], "dividendi": conta("dividendi"), "utili": conta("utili"),
            "notizie": conta("notizie"), "intraday": conta("intraday")}


def scrivi_copertura(cartella):
    c = copertura(cartella)
    _scrivi(os.path.join(cartella, "pubblico", "copertura.json"), c)
    log.warning("copertura: %s", json.dumps(c, ensure_ascii=False))
    return c


if __name__ == "__main__":
    # v9.515 UN SOLO MODULO. Con "python -m cot_radar.azioni" questo file gira come "__main__"; gli altri moduli
    # (dividendi, utili, notizie, intraday, eventi, profili...) fanno "from . import azioni" e senza questa riga
    # ricevevano una SECONDA copia, con EXTRA vuoto: per loro l'elenco era solo quello del CSV e i ~710 titoli dei
    # listini completi (Londra, Canada, Australia, Eurozona) restavano senza dividendi, utili, notizie e intraday.
    # Qui la copia in esecuzione diventa anche "cot_radar.azioni": elenco() e' lo stesso per tutti.
    sys.modules["cot_radar.azioni"] = sys.modules["__main__"]
    setattr(sys.modules["cot_radar"], "azioni", sys.modules["__main__"])
    log.info("azioni: modulo unico registrato (elenco condiviso con gli altri moduli)")
    sys.exit(main(sys.argv))

# -*- coding: utf-8 -*-
"""
orari.py - v7.62 ARCHIVIO ORARIO (candele di 1 ora) per la STAGIONALITA' IN ORA DI ROMA.

COSA FA
  Scarica da EODHD (endpoint intraday) lo storico piu' lungo possibile e lo salva come CANDELE ORARIE IN UTC:
    - fino a ottobre 2020: barre da 1 MINUTO (le uniche cosi' vecchie: forex e crypto dal 2009, USA dal 2004),
      raggruppate qui in candele da 1 ora (apertura = primo minuto, chiusura = ultimo, massimo, minimo, minuti presenti);
    - da ottobre 2020: barre da 1 ORA gia' pronte (una sola richiesta copre fino a 7.200 giorni).
  Si salva in UTC e si converte in ora di Roma SOLO al momento del calcolo (stagionalita_orari.py): cosi' l'ora
  legale e' sempre giusta, anche negli anni passati e quando cambiano le regole (zoneinfo "Europe/Rome").
  Un'ora di Roma e' sempre un'ora intera UTC (+1 o +2): nessuna candela va spezzata.

FASI (in ordine di priorita', scelte con Ya il 13/11/2026)
  1 forex: 28 coppie delle 8 valute principali + oro e argento spot (simboli .FOREX)
  2 crypto: Bitcoin, Ether e le principali (simboli .CC)
  3 USA: ETF su indici, settori, obbligazioni e materie prime (.US), pre-mercato e after-hours inclusi
  4 indici ed estero: solo candele orarie da ottobre 2020 (storia breve, segnalata in pagina)

RIPRESA: lo stato (fin dove e' arrivato ogni simbolo) sta in <cartella>/_stato.json. Ogni giro lavora per un tempo
  massimo (--tempo) e riparte da dove si era fermato; quando lo storico e' completo aggiunge solo i giorni nuovi.
FILE: <cartella>/<SIMBOLO>.csv.gz  righe "ts,o,h,l,c,n" (ts = inizio dell'ora in secondi UTC, n = minuti presenti;
  n = 60 per le barre orarie gia' pronte).
CHIAVE: solo EODHD_API_KEY dai Secrets (eodhd.py non la scrive mai nei log).
USO: python -m cot_radar.orari <cartella> [--tempo 18000] [--fase 1]
"""
import csv
import gzip
import io
import json
import os
import sys
import time
from datetime import datetime, timezone

from . import eodhd
from .log import log

VALUTE = ["EUR", "GBP", "AUD", "NZD", "USD", "CAD", "CHF", "JPY"]
FOREX = [a + b for i, a in enumerate(VALUTE) for b in VALUTE[i + 1:]]       # 28 coppie, nell'ordine del mercato
METALLI = ["XAUUSD", "XAGUSD"]          # v7.64 via platino e palladio: EODHD non ha candele orarie (0 scaricate)
CRYPTO = ["BTC-USD", "ETH-USD", "XRP-USD", "LTC-USD", "BCH-USD", "ADA-USD", "SOL-USD", "DOGE-USD", "BNB-USD"]
ETF_USA = ["SPY", "QQQ", "DIA", "IWM", "EFA", "EEM", "FXI", "EWJ", "EWG",            # indici
           "XLK", "XLF", "XLE", "XLV", "XLI", "XLY", "XLP", "XLU", "XLB", "XLRE", "XLC",   # settori
           "TLT", "IEF", "SHY", "HYG", "LQD",                                        # obbligazioni
           "GLD", "SLV", "USO", "UNG", "DBA", "CPER", "UUP"]                         # materie prime e dollaro
# v8.79 SOLO CANDELE DELLA SCHEDA LIVE: strumenti del registro live che non avevano candele orarie (cambi emergenti e
# Brent tramite l'ETF BNO). Solo barre orarie (dal 2020): sotto i 10 anni la Stagionalita' non li mostra (regola dei
# 10 anni in stagionalita_orari.calcola), quindi servono solo ai file mensili pubblico/h1 per le candele dei segnali.
# v9.55 + ETF di agricoli e benzina per il grafico della SCHEDA DELLO STRUMENTO (12_grafico.js): il widget di TradingView
# non mostra i future di CBOT e NYMEX, con questi ETF il grafico e' il nostro (fasce degli speculatori, COT, notizie)
SOLO_LIVE = ["USDBRL.FOREX", "USDMXN.FOREX", "USDZAR.FOREX", "BNO.US",
             "CORN.US", "SOYB.US", "WEAT.US", "CANE.US", "UGA.US"]
INDICI = ["GSPC.INDX", "NDX.INDX", "DJI.INDX", "GDAXI.INDX", "FCHI.INDX", "STOXX50E.INDX", "FTSE.INDX",
          "N225.INDX", "HSI.INDX", "FTSEMIB.INDX", "VIX.INDX"]

DAL_1M = int(datetime(2004, 1, 1, tzinfo=timezone.utc).timestamp())    # il piu' vecchio dato a 1 minuto (USA)
SOGLIA_1H = int(datetime(2020, 10, 1, tzinfo=timezone.utc).timestamp())  # da qui esistono le barre orarie
PEZZO_1M = 119 * 86400          # limite EODHD per l'intervallo 1m: 120 giorni a richiesta
# v9.801 INDICI EUROPEI: da agosto 2024 la barra oraria della fonte che contiene l'apertura di Wall Street si ferma dopo pochi minuti (ora_tronca).
#   Si prova a rifarla dalle barre da 5 minuti della stessa fonte: almeno ORA_5M barre su 12, altrimenti resta la chiusura ricavata dall'ora dopo.
EUROPEI = ("GDAXI.INDX", "FCHI.INDX", "STOXX50E.INDX")
# v9.831 anche il VIX: la barra delle 9 di New York si ferma (ampiezza 44 punti base contro 320 dell'ora dopo, salto di 94) e cosi' quella delle 14.
#   Tokyo e Hong Kong restano fuori: misurati gli stessi salti, 1-3 punti base dentro la seduta e 8-16 solo sulla pausa di mezzogiorno, che e' vera
CONTINUI = EUROPEI + ("GSPC.INDX", "NDX.INDX", "DJI.INDX", "VIX.INDX")     # borse senza pausa a meta' seduta: solo qui un salto tra due ore e' un errore (Tokyo e Hong Kong pausano)
PEZZO_5M = 590 * 86400          # limite EODHD per l'intervallo 5m: 600 giorni a richiesta
ORA_5M = 11
SALTO_VOLTE, SALTO_MIN = 5, 3.0  # salto tra due ore della stessa seduta: anomalia oltre 5 volte il normale del mercato e oltre 3 punti base
PEZZO_1H = 7000 * 86400         # limite EODHD per l'intervallo 1h: 7.200 giorni a richiesta
VUOTI_MAX = 3                   # pezzi vuoti di fila prima di saltare avanti di un anno (simbolo nato dopo)


def universo(fase=None):
    """[(simbolo EODHD, fase, usa_1m)] nell'ordine di download. Fasi 4 e 5: solo barre orarie (niente 1m garantito)."""
    out = [(p + ".FOREX", 1, True) for p in FOREX + METALLI]
    out += [(c + ".CC", 2, True) for c in CRYPTO]
    out += [(e + ".US", 3, True) for e in ETF_USA]
    out += [(i, 4, False) for i in INDICI]
    out += [(x, 5, False) for x in SOLO_LIVE]           # v8.79 fase 5: solo barre orarie, solo per le candele Live
    return [x for x in out if fase is None or x[1] == fase]


# --------------------------------------------------------------------------- candele
def a_ore(barre):
    """Barre EODHD [{timestamp, open, high, low, close}] -> {ora UTC: [o, h, l, c, n]} (n = barre unite)."""
    ore = {}
    for b in sorted(barre, key=lambda x: x.get("timestamp") or 0):
        try:
            ts = int(b["timestamp"])
            o, h, l, c = (float(b[k]) for k in ("open", "high", "low", "close"))
        except (KeyError, TypeError, ValueError):
            continue
        if not (o > 0 and c > 0 and h > 0 and l > 0):
            continue
        k = ts - ts % 3600
        x = ore.get(k)
        if x is None:
            ore[k] = [o, h, l, c, 1]
        else:
            x[1], x[2], x[3], x[4] = max(x[1], h), min(x[2], l), c, x[4] + 1
    return ore


def leggi(f):
    """{ts: [o, h, l, c, n]} dal file salvato ({} se non c'e')."""
    if not os.path.exists(f):
        return {}
    out = {}
    with gzip.open(f, "rt") as fh:
        for r in csv.reader(fh):
            if r and r[0] != "ts":
                out[int(r[0])] = [float(r[1]), float(r[2]), float(r[3]), float(r[4]), int(r[5])]
    return out


def utc_vero(sym, ore):
    """v7.65 CORREZIONE DEL FUSO DEL FOREX A 1 MINUTO. Le barre a 1 minuto di EODHD per i simboli .FOREX (fino a
    settembre 2020) hanno l'orologio di NEW YORK scritto come se fosse UTC: la settimana apre la domenica alle 17:00
    e i dati sul lavoro USA (8:30 di New York) cadono alle 8 tutto l'anno. Le barre orarie (da ottobre 2020), le
    crypto e gli ETF USA sono invece in UTC vero. Trovato da Ya il 14/11/2026 (EUR/GBP "aperto" la domenica alle 18
    di Roma) e verificato su 27 coppie: il profilo orario prima del 2020 era spostato di 4 ore rispetto a dopo.
    Qui le candele vecchie del forex vengono riportate all'UTC vero (+4 ore d'estate, +5 d'inverno, ora legale USA).
    L'archivio sul ramo "orari" resta com'e' (dato grezzo): la correzione si applica ogni volta che lo si legge."""
    if sym.endswith(".CC"):
        return mezzanotte_cripto(senza_piatte(sym, ore)[0])
    if sym.endswith(".INDX"):
        return ora_tronca(sym, senza_piatte(sym, ore)[0])[0]
    if not sym.endswith(".FOREX"):
        return ore
    from zoneinfo import ZoneInfo
    ny, out = ZoneInfo("America/New_York"), {}
    for ts, v in ore.items():
        if ts < SOGLIA_1H:
            ts = int(datetime.fromtimestamp(ts, timezone.utc).replace(tzinfo=ny).timestamp())
        out.setdefault(ts, v)                            # l'ora doppia del cambio d'ora autunnale: resta la prima
    return senza_piatte(sym, out)[0]                     # v9.801 dopo la correzione del fuso: la fascia ferma dei cambi si riconosce in UTC vero


def salti(ore):
    """{(mese "AAAA-MM", ora di New York): (salto mediano in punti base, casi)} tra la chiusura di un'ora e l'apertura di quella dopo, nella stessa
    seduta. L'ora e' quella di New York perche' il difetto trovato segue l'apertura di Wall Street, anche quando l'ora legale cambia in date diverse."""
    from statistics import median
    from zoneinfo import ZoneInfo
    ny, g = ZoneInfo("America/New_York"), {}
    for ts, v in ore.items():
        d = ore.get(ts + 3600)
        if d and v[3] > 0:
            t = datetime.fromtimestamp(ts, ny)
            g.setdefault((t.strftime("%Y-%m"), t.hour), []).append(abs(d[0] / v[3] - 1) * 1e4)
    return {k: (median(x), len(x)) for k, x in g.items()}


MINIMO_SYM = {"VIX.INDX": 25.0}      # v9.831 il VIX si muove dieci volte piu' degli indici: sotto 25 punti base un salto e' normale


def ore_con_salto(ore, minimo=SALTO_MIN):
    """[(mese, ora di New York, salto, normale)] delle ore il cui salto mediano supera SALTO_VOLTE volte quello delle altre ore dello stesso mese."""
    from statistics import median
    s, out = salti(ore), []
    for (m, h), (x, n) in sorted(s.items()):
        altre = [y for (m2, h2), (y, n2) in s.items() if m2 == m and h2 != h and n2 >= 8]
        if n >= 8 and len(altre) >= 3:
            norm = median(altre)
            if x > max(minimo, SALTO_VOLTE * norm):
                out.append((m, h, round(x, 1), round(norm, 1)))
    return out


def ora_tronca(sym, ore):
    """v9.801 (Ya, 01/01/2027: "anomalia nei dati orari: la barra delle 15:00 di Roma ha ampiezza 0,3 e c'e' un salto di 13-15 punti base") -> (ore, rapporto).
    CAUSA   alla fonte: dal 1 agosto 2024 la barra da 1 ora di DAX, CAC 40 ed Euro Stoxx 50 che contiene le 9:30 di New York si ferma dopo pochi minuti.
    RIMEDIO la borsa e' continua: la chiusura vera di quell'ora e' l'apertura dell'ora dopo. Si mette quella e si allargano massimo e minimo. Cosi' il
            rendimento dell'ora torna giusto; l'ampiezza resta un minimo certo (il massimo dentro l'ora la fonte non lo da').
    IN PIU' si tolgono le ore ferme dopo una chiusura anticipata (30/12: tre barre con un prezzo solo, uguale all'ultimo).
    L'archivio resta com'e' (dato grezzo): si corregge a ogni lettura. rapporto = {"ricostruite", "dal", "ferme", "restano": ore ancora con il salto}."""
    from zoneinfo import ZoneInfo
    ny, out, ferme = ZoneInfo("America/New_York"), {}, 0
    for ts in sorted(ore):
        v, p = ore[ts], out.get(ts - 3600) or ore.get(ts - 3600)
        if p and v[0] == v[1] == v[2] == v[3] == p[3]:
            ferme += 1
            continue
        out[ts] = v
    if sym not in CONTINUI:
        return out, {"ricostruite": 0, "dal": None, "ferme": ferme, "restano": []}
    rotte = {(m, h) for m, h, _, _ in ore_con_salto(out, MINIMO_SYM.get(sym, SALTO_MIN))}
    fatte, dal = 0, None
    for ts in sorted(out):
        t, d = datetime.fromtimestamp(ts, ny), out.get(ts + 3600)
        if (t.strftime("%Y-%m"), t.hour) in rotte and d and d[0] != out[ts][3]:
            v = out[ts]
            out[ts] = [v[0], max(v[1], d[0]), min(v[2], d[0]), d[0]] + list(v[4:])
            fatte, dal = fatte + 1, dal or t.strftime("%Y-%m-%d")
    restano = [list(x) for x in ore_con_salto(out, MINIMO_SYM.get(sym, SALTO_MIN))]
    if fatte or ferme or restano:
        log.info("orari %s: %d ore interrotte ricostruite dal %s, %d ore ferme tolte, salti rimasti %s", sym, fatte, dal, ferme, restano[:3])
    return out, {"ricostruite": fatte, "dal": dal, "ferme": ferme, "restano": restano}


PIATTA, VIVA = 0.002, 0.01           # ampiezza % sotto cui un'ora e' piatta; ampiezza tipica delle ore vicine sopra cui il mercato si stava muovendo
FERME_FX = (20, 21, 22, 23)          # ore UTC in cui i cambi sono quasi fermi davvero (chiusura di New York e prime ore di Sydney): non si giudicano


def piatte(sym, ore):
    """v9.801 (Ya, 01/01/2027: "EURUSD, la candela delle 02:00 UTC e' piatta in 197 giorni su 315... non e' il mercato fermo: e' il dato") -> insieme delle ore
    piatte mentre quelle vicine si muovono. CAUSA alla fonte: la barra da 1 ora arriva gia' con un prezzo solo (qui le barre orarie si copiano cosi' come sono);
    l'ora colpita cambia con gli anni (00 e 01 UTC nel 2021-2024, 02 UTC dal 2025). Solo cambi, crypto e borse europee: gli ETF
    fuori orario e l'ora dopo la chiusura di Wall Street sono fermi davvero."""
    from statistics import median
    fx, cc = sym.endswith(".FOREX"), sym.endswith(".CC")
    if not (fx or cc or sym in EUROPEI) or sym == "USDBRL.FOREX":      # real brasiliano: fuori dall'orario di San Paolo e' fermo davvero
        return set()
    amp, out = {t: (v[1] / v[2] - 1) * 100 for t, v in ore.items() if v[2] > 0}, set()
    for t, a in amp.items():
        if a >= PIATTA or t < SOGLIA_1H:                # prima di ottobre 2020 le ore nascono qui dalle barre da 1 minuto: una piatta era un mercato sottile vero
            continue
        d = datetime.fromtimestamp(t, timezone.utc)
        if fx and (d.hour in FERME_FX or d.weekday() > 4):
            continue
        vic = [amp[k] for k in (t - 10800, t - 7200, t - 3600, t + 3600, t + 7200, t + 10800) if k in amp]
        if len(vic) >= 3 and median(vic) > VIVA:
            out.add(t)
    return out


def senza_piatte(sym, ore):
    """Le ore senza quelle piatte per errore: un'ora che manca si vede come mancante, un'ora finta sembrerebbe un mercato fermo. -> (ore, quante tolte)"""
    via = piatte(sym, ore)
    return ({t: v for t, v in ore.items() if t not in via}, len(via)) if via else (ore, 0)


def ultimo_mese_piatto(sym, grezze, rimaste):
    """[(ora UTC, giorni piatti, giorni)] delle ore piatte in piu' di 2 giorni su 10 negli ultimi 30 giorni dell'archivio (Registro anomalie)."""
    if not grezze or not rimaste:
        return []
    fine, tot, via = max(grezze), {}, {}
    for t in grezze:
        if t > fine - 30 * 86400:
            h = datetime.fromtimestamp(t, timezone.utc).hour
            tot[h] = tot.get(h, 0) + 1
            via[h] = via.get(h, 0) + (t in rimaste)
    return [[h, via[h], tot[h]] for h in sorted(via) if tot[h] >= 8 and via[h] / tot[h] > 0.2]


def _attacca(v, prima, dopo):
    """Quanto l'ora v si stacca dalle vicine (somma dei due salti). v9.802 le barre da 5 minuti si usano solo se l'ora rifatta si attacca almeno come quella di prima:
    sugli indici USA la fonte le da' sfasate e l'apertura peggiorava."""
    return (abs(v[0] / prima[3] - 1) if prima else 0) + (abs(dopo[0] / v[3] - 1) if dopo else 0)


def da_cinque_minuti(cartella, sym, st, ora):
    """v9.801 rifa' dalle barre da 5 minuti della stessa fonte le ore sbagliate: interrotte (ora_tronca) e piatte (piatte). Si chiedono solo i periodi che ne
    contengono, e ogni ora si prova una volta sola (st["viste_5m"]). Si sostituisce solo con almeno ORA_5M barre su 12 e con un'ora che si muove.
    -> (ore da rifare, ore rifatte). Mai bloccante per il giro."""
    from zoneinfo import ZoneInfo
    f = nome_file(cartella, sym)
    ore = leggi(f)
    vuole = piatte(sym, ore)
    if sym in CONTINUI:
        ny, rotte = ZoneInfo("America/New_York"), {(m, h) for m, h, _, _ in ore_con_salto(ore)}
        for t in ore:
            d = datetime.fromtimestamp(t, ny)
            if (d.strftime("%Y-%m"), d.hour) in rotte:
                vuole.add(t)
    vuole = {t for t in vuole if t > st.get("viste_5m", 0) - 5 * 86400}
    if not vuole:
        return 0, 0
    fatte, corte, t, ultimo = 0, 0, min(vuole), None
    while t <= max(vuole):
        fine = min(t + PEZZO_5M, ora)
        b = pezzo(sym, "5m", t, fine)
        if b is None:
            break
        nuove = a_ore(b)
        for k in [x for x in vuole if t <= x < fine]:
            v = nuove.get(k)
            if v and v[4] >= ORA_5M and (v[1] / v[2] - 1) * 100 >= PIATTA and _attacca(v, ore.get(k - 3600), ore.get(k + 3600)) <= _attacca(ore[k], ore.get(k - 3600), ore.get(k + 3600)) + 1e-9:
                ore[k], fatte = v[:4] + [60], fatte + 1
            else:
                corte += 1
        ultimo = fine
        dopo = [x for x in vuole if x >= fine]
        if not dopo:
            break
        t = min(dopo)                                   # si salta al prossimo periodo che ha ore da rifare
    if fatte:
        scrivi(f, ore)
    if ultimo:
        st["viste_5m"] = ultimo
    log.info("orari %s: %d ore da rifare con le barre da 5 minuti, %d rifatte, %d senza barre buone", sym, len(vuole), fatte, corte)
    return len(vuole), fatte


def mezzanotte_cripto(ore):
    """v9.350 ULTIMA ORA DEL GIORNO DELLE CRIPTO (confronto con Yahoo dell'11/12/2026): la barra oraria delle 23:00 UTC
    di EODHD si ferma prima della mezzanotte. Esempio BTC 07/12: chiusura delle 23:00 a 47.662, apertura delle 00:00 a
    47.390 (Yahoo chiude l'ora a 47.399). Massimo e minimo coincidevano, la chiusura giornaliera no (fino a 0,7%).
    Le cripto si scambiano senza pause: la chiusura delle 23:00 e' l'apertura dell'ora dopo, quando c'e'.
    L'archivio resta com'e' (dato grezzo): la correzione si applica ogni volta che lo si legge. Restituisce una copia."""
    out, corrette = {}, 0
    for ts, v in ore.items():
        dopo = ore.get(ts + 3600)
        if ts % 86400 == 23 * 3600 and dopo and dopo[0] > 0 and dopo[0] != v[3]:
            v = [v[0], max(v[1], dopo[0]), min(v[2], dopo[0]), dopo[0]] + list(v[4:])
            corrette += 1
        out[ts] = v
    if corrette:
        log.info("cripto: chiusura delle 23:00 UTC allineata all'apertura successiva in %d giorni", corrette)
    return out


def scrivi(f, ore):
    """Scrive le candele ordinate per ora (file temporaneo + rename: mai un file a meta')."""
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["ts", "o", "h", "l", "c", "n"])
    for ts in sorted(ore):
        o, h, l, c, n = ore[ts]
        w.writerow([ts, f"{o:.6g}", f"{h:.6g}", f"{l:.6g}", f"{c:.6g}", n])
    tmp = f + ".tmp"
    with gzip.open(tmp, "wt") as fh:
        fh.write(buf.getvalue())
    os.replace(tmp, f)


def nome_file(cartella, sym):
    return os.path.join(cartella, sym.replace("/", "_") + ".csv.gz")


# --------------------------------------------------------------------------- download
def pezzo(sym, intervallo, da, a):
    """Barre EODHD di un pezzo di tempo. None se la richiesta fallisce (si riprova al giro dopo), [] se vuoto."""
    js = eodhd.get("intraday/" + sym, {"interval": intervallo, "from": da, "to": a}, timeout=180)
    if js is None:
        return None
    return js if isinstance(js, list) else []


def scarica_simbolo(cartella, sym, usa_1m, st, scadenza, ora=None):
    """Porta avanti un simbolo fino a 'scadenza' (time.time()). Aggiorna st (stato del simbolo). True = completo."""
    ora = ora or int(time.time())
    f = nome_file(cartella, sym)
    ore = leggi(f)
    nuove = 0
    # 1) storico a 1 minuto fino a ottobre 2020 (solo dove esiste)
    if usa_1m and not st.get("fatto_1m"):
        t = st.get("fino_1m", DAL_1M)
        vuoti = st.get("vuoti", 0)
        while t < SOGLIA_1H and time.time() < scadenza:
            b = pezzo(sym, "1m", t, min(t + PEZZO_1M, SOGLIA_1H))
            if b is None:
                break                                   # errore: si riprende da qui al prossimo giro
            if b:
                ore.update(a_ore(b))
                nuove += len(b)
                vuoti = 0
            else:
                vuoti += 1
            t = min(t + PEZZO_1M, SOGLIA_1H)
            if vuoti >= VUOTI_MAX and not ore:          # nessun dato ancora: il simbolo nasce dopo, si salta avanti
                t, vuoti = min(t + 365 * 86400, SOGLIA_1H), 0
            st["fino_1m"], st["vuoti"] = t, vuoti
        if t >= SOGLIA_1H:
            st["fatto_1m"] = True
    # v9.802 una volta sola: le ore degli indici USA rifatte il 02/01/2027 con barre da 5 minuti sfasate si riscaricano dalla fonte
    if sym in ("GSPC.INDX", "NDX.INDX", "DJI.INDX") and st.get("viste_5m") and not st.get("rifatte_9802"):
        st["fino_1h"], st["rifatte_9802"] = SOGLIA_1H, True
        ore = {}
    # 2) barre orarie da ottobre 2020 (o dall'ultima ora salvata) a oggi
    if (st.get("fatto_1m") or not usa_1m) and time.time() < scadenza:
        t = max(st.get("fino_1h", SOGLIA_1H), SOGLIA_1H)
        # v9.145 RIPRESA DALL'ULTIMA CANDELA VERA (Ya, 02/12: "le candele... vengano aggiornate"): EODHD consegna le
        #   ore degli ETF USA anche con un giorno di ritardo (02/12 alle 06:24 UTC SPY si fermava ancora al 30/11).
        #   Prima si ripartiva da fino_1h (l'ora del giro), quindi un giorno arrivato tardi non si riprendeva piu'.
        #   Ora si riparte dall'ultima candela salvata, ma al massimo 10 giorni prima (simboli fermi da mesi: niente
        #   richieste inutili); poi sempre 2 giorni indietro, perche' l'ultima ora era forse incompleta.
        if ore:
            t = max(min(t, max(ore) + 3600), t - 10 * 86400)
        t = max(t - 2 * 86400, SOGLIA_1H)
        while t < ora and time.time() < scadenza:
            b = pezzo(sym, "1h", t, min(t + PEZZO_1H, ora))
            if b is None:
                break
            for k, v in a_ore(b).items():               # una barra oraria gia' pronta = 60 minuti
                ore[k] = v[:4] + [60]
            nuove += len(b)
            t = min(t + PEZZO_1H, ora)
            st["fino_1h"] = t
    if nuove:
        scrivi(f, ore)
    st["candele"] = len(ore)
    if ore:
        st["dal"], st["al"] = min(ore), max(ore)
    st["completo"] = bool(st.get("fatto_1m") or not usa_1m) and st.get("fino_1h", 0) >= ora - 86400
    return st["completo"]


def aggiorna(cartella, tempo=18000, fase=None, ora=None):
    """Un giro di download entro 'tempo' secondi. Restituisce lo stato complessivo."""
    os.makedirs(cartella, exist_ok=True)
    f_st = os.path.join(cartella, "_stato.json")
    stato = json.load(open(f_st)) if os.path.exists(f_st) else {}
    scadenza = time.time() + tempo
    for sym, fs, usa_1m in universo(fase):
        if time.time() >= scadenza:
            break
        st = stato.setdefault(sym, {"fase": fs})
        if st.get("assente"):                           # EODHD non ha il simbolo: non si richiede piu'
            continue
        err0 = eodhd.CHIAMATE["errori"]
        try:
            scarica_simbolo(cartella, sym, usa_1m, st, scadenza, ora)
            if time.time() < scadenza:
                da_cinque_minuti(cartella, sym, st, ora or int(time.time()))
        except Exception as e:                          # un simbolo rotto non ferma gli altri
            log.warning("orari %s: %s", sym, type(e).__name__)
        if eodhd.CHIAMATE["errori"] > err0 and not st.get("candele"):
            st["errori"] = st.get("errori", 0) + 1      # 3 giri di fila senza un dato = simbolo assente
            st["assente"] = st["errori"] >= 3
        st["agg"] = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        with open(f_st + ".tmp", "w") as fh:            # stato salvato dopo ogni simbolo: ripresa sicura
            json.dump(stato, fh, indent=0, sort_keys=True)
        os.replace(f_st + ".tmp", f_st)
        log.info("orari %s: %s candele, completo=%s", sym, st.get("candele"), st.get("completo"))
    log.info("orari: chiamate EODHD %d (errori %d)", eodhd.CHIAMATE["n"], eodhd.CHIAMATE["errori"])
    return stato


def main(argv):
    cartella = argv[1] if len(argv) > 1 and not argv[1].startswith("-") else "dati_orari"
    tempo = int(argv[argv.index("--tempo") + 1]) if "--tempo" in argv else 18000
    fase = int(argv[argv.index("--fase") + 1]) if "--fase" in argv else None
    from .log import setup                              # messaggi a schermo (log di GitHub Actions)
    setup()
    if not eodhd.attivo():
        log.error("orari: manca EODHD_API_KEY")
        return 1
    aggiorna(cartella, tempo, fase)
    # v9.107c CANDELE GIORNALIERE DI ORO E ARGENTO (stagionalita_orari.SOLO_EOD): si scrivono QUI, perche' solo questo
    #   passo del workflow ha la chiave EODHD. Prima stavano in stagionalita_orari.calcola, che gira in un passo senza
    #   chiave: eodhd.get restituiva None e il file d1/XAUUSD.FOREX.json non nasceva mai. Mai bloccante.
    from . import stagionalita_orari as so
    # v9.145 ULTIMI GIORNI EOD DEGLI ETF USA (riserva del grafico giornaliero): se le ore di EODHD arrivano in
    #   ritardo, il giornaliero prende i giorni mancanti dalla candela EOD ufficiale (so.ultimi_eod). Mai bloccante.
    for sym, _, _ in universo():
        if sym.endswith((".US", ".INDX")):               # v9.351 anche gli indici: candela ufficiale nel giornaliero
            try:
                so.salva_ultimi_eod(sym, cartella)
            except Exception as e:                      # noqa: BLE001
                log.warning("ultimi giorni EOD di %s non salvati (%s)", sym, e)
    # v9.479 STORIA LUNGA dei grafici (candele ufficiali dal 2000, Bitcoin dal 2010): scarico completo una volta per
    #   mercato, poi ogni 30 giorni; al massimo STORIA_LUNGA_PER_GIRO scarichi per giro. Mai bloccante.
    fatti = 0
    for sym, _, _ in universo():
        if fatti >= so.STORIA_LUNGA_PER_GIRO:
            break
        try:
            if so.storia_lunga_da_scaricare(sym, cartella):
                so.salva_storia_lunga(sym, cartella)
                fatti += 1
        except Exception as e:                          # noqa: BLE001
            log.warning("storia lunga di %s non salvata (%s)", sym, e)
    log.info("storia lunga: %d mercati scaricati in questo giro", fatti)
    # v9.157 stime degli analisti e sorprese (FMP): solo se c'e' la chiave FMP_API_KEY, altrimenti non fa nulla
    try:
        from . import stime_fmp
        stime_fmp.aggiorna(cartella)
    except Exception as e:                              # noqa: BLE001 - mai bloccante
        log.warning("stime FMP non aggiornate (%s)", type(e).__name__)
    for sym in so.SOLO_EOD:
        try:
            log.info("candele giornaliere EOD di %s: %d giorni", sym, so.candele_eod(sym, os.path.join(cartella, "pubblico")))
        except Exception as e:                          # noqa: BLE001
            log.warning("candele giornaliere EOD di %s non scritte (%s)", sym, e)
    for sym in so.FRED_TASSI:                           # v9.348 tassi Fed Funds e SOFR (FRED, senza chiave). Mai bloccante
        try:
            log.info("candele dei tassi %s: %d giorni", sym, so.candele_fred(sym, os.path.join(cartella, "pubblico")))
        except Exception as e:                          # noqa: BLE001
            log.warning("candele dei tassi %s non scritte (%s)", sym, e)
    # v9.202 (Ya, 04/12/2026: "le monete cripto devono avere il grafico nel terminale") CANDELE GIORNALIERE DELLE CRIPTO
    #   della tabella (crypto.MONETE) che non hanno gia' le candele orarie (CRYPTO qui sopra): una richiesta EOD a testa,
    #   ~4 anni di giorni (weekend compresi). Mai bloccante: una moneta che non risponde resta senza grafico.
    #   Simboli alternativi (es. TON, SUI): si prova il successivo finche' uno risponde.
    for simboli in cripto_solo_d():
        for sym in simboli:
            try:
                n = so.candele_eod(sym, os.path.join(cartella, "pubblico"))
            except Exception as e:                      # noqa: BLE001
                n = 0
                log.warning("candele giornaliere EOD di %s non scritte (%s)", sym, e)
            log.info("candele giornaliere EOD di %s: %d giorni", sym, n)
            if n:
                break
    return 0


def cripto_solo_d():
    """v9.202 [[simboli EODHD da provare]] delle cripto della tabella senza candele orarie (crypto.MONETE)."""
    from . import crypto
    orarie = {c + ".CC" for c in CRYPTO}
    return [list(m[2]) for m in crypto.MONETE if m[2] and not orarie.intersection(m[2])]


if __name__ == "__main__":
    sys.exit(main(sys.argv))

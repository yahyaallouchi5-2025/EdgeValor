# -*- coding: utf-8 -*-
"""
stagionalita_orari.py - v7.62 STAGIONALITA' IN ORA DI ROMA dalle candele orarie (orari.py).

DOMANDA (Ya, 13/11/2026): "per questo strumento, in questa fascia oraria / in questo giorno / settimana / mese,
quante volte e' salito nello storico, e di quanto in media?" Tutto in ORA DI ROMA, con l'ora legale gestita da sola.

CONVERSIONE: le candele sono salvate in UTC; qui ogni candela prende l'ora di Roma con zoneinfo("Europe/Rome")
  (regole ufficiali dell'ora legale, anche per gli anni passati). controlla_ora_legale() verifica a ogni giro che i
  cambi d'ora cadano davvero l'ultima domenica di marzo e di ottobre alle 01:00 UTC: se no, log CRITICO -> email.

TABELLE (per strumento)
  orario     fascia di Roma hh:00-hh:59, per giorno della settimana e "tutti i giorni":
             rendimento della candela = chiusura / apertura - 1 (candele con almeno 30 minuti di dati)
  giornaliero giornata di Roma 00:00-24:00: prima apertura -> ultima chiusura (almeno 4 ore di mercato), divisa per
             giorno della settimana, giorno del mese e stessa data (mese-giorno)
  settimanale settimana ISO (lunedi'-domenica di Roma), per numero di settimana dell'anno
  mensile    mese di Roma, per mese dell'anno
COLONNE (come il backtester di MT5): N casi, % rialzo, media %, media dei rialzi, media dei ribassi,
  rapporto rialzi/ribassi (somma dei rialzi / somma dei ribassi, come il "profit factor"), z, affidabile.
AFFIDABILE (filtri contro le coincidenze, decisi prima di vedere i risultati):
  - abbastanza casi (orario e giorno della settimana 200, giorno del mese 60, data/settimana/mese 10);
  - la % di rialzo e' diversa da quella NORMALE dello strumento (stessa unita', tutte le celle insieme) oltre il caso:
    test binomiale z con correzione di Bonferroni sul numero di celle della tabella (5% complessivo); per ORE e
    GIORNI DELLA SETTIMANA soglia fissa |z| >= 2,58 (v7.64, vedi Z_FISSO: verificata fuori campione);
  - stabile: nella prima meta' e nella seconda meta' dello storico la differenza ha lo stesso verso.
  Le celle che non passano restano visibili in grigio (scelta di Ya).
USO: python -m cot_radar.stagionalita_orari <cartella orari> <cartella uscita>
"""
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from statistics import NormalDist
from zoneinfo import ZoneInfo

from . import impatto, orari, stagionale_curva
from .log import log

ROMA = ZoneInfo("Europe/Rome")
MIN_MINUTI = 30
MIN_ORE_GIORNO = 4
MIN_N = {"ora": 200, "gsett": 200, "gmese": 60, "data": 10, "sett": 10, "mese": 10}
ALFA = 0.05
# v7.64 STUDIO FUORI CAMPIONE (13/11/2026, 81 strumenti): una tendenza trovata nella prima meta' dello storico con
# |z| >= 2,58 si e' ripetuta nella seconda meta' il 75% delle volte per le ORE (439 casi) e il 93% per i GIORNI DELLA
# SETTIMANA (46 casi). Per giorno del mese, settimana e mese invece ~50% (= caso): li' resta la soglia corretta
# per il numero di caselle (Bonferroni), piu' severa. Con la sola Bonferroni le ore vere risultavano quasi tutte "neutre".
Z_FISSO = 2.58
NOMI = {"EUR": "Euro", "GBP": "Sterlina", "AUD": "Dollaro australiano", "NZD": "Dollaro neozelandese",
        "USD": "Dollaro USA", "CAD": "Dollaro canadese", "CHF": "Franco svizzero", "JPY": "Yen",
        "XAU": "Oro", "XAG": "Argento", "XPT": "Platino", "XPD": "Palladio"}


# --------------------------------------------------------------------------- ora legale
def controlla_ora_legale(anni=None):
    """Lista di problemi (vuota = tutto giusto). Regola UE: +1 d'inverno, +2 d'estate, cambio l'ultima domenica di
    marzo e di ottobre alle 01:00 UTC. Si controllano l'anno corrente e il successivo."""
    oggi = datetime.now(timezone.utc).year
    problemi = []
    for a in anni or (oggi, oggi + 1):
        for mese, prima, dopo in ((3, 1, 2), (10, 2, 1)):
            g = max(d for d in range(25, 32) if datetime(a, mese, d).weekday() == 6)
            t = datetime(a, mese, g, 1, 0, tzinfo=timezone.utc).timestamp()
            o1 = datetime.fromtimestamp(t - 60, ROMA).utcoffset().total_seconds() / 3600
            o2 = datetime.fromtimestamp(t + 60, ROMA).utcoffset().total_seconds() / 3600
            if (o1, o2) != (prima, dopo):
                problemi.append(f"{a}-{mese:02d}-{g:02d}: Roma UTC+{o1:g} -> UTC+{o2:g} (atteso +{prima} -> +{dopo})")
    return problemi


# --------------------------------------------------------------------------- statistiche
def cella(rs, p0, k_celle, minimo, z_fisso=None):
    """[N, % rialzo, media %, media rialzi, media ribassi, rapporto, z, affidabile] di una lista di rendimenti %
    ordinati nel tempo. p0 = quota di rialzi normale dello strumento per questa unita'."""
    n = len(rs)
    if not n:
        return None
    su = [r for r in rs if r > 0]
    giu = [r for r in rs if r < 0]
    k = len(su)
    pct = 100 * k / n
    media = sum(rs) / n
    rap = (sum(su) / -sum(giu)) if giu else None
    z = (k - n * p0) / math.sqrt(n * p0 * (1 - p0)) if 0 < p0 < 1 else 0.0
    # z_fisso (v7.64, ore e giorni della settimana): soglia fissa invece di quella corretta per il numero di caselle
    zc = z_fisso if z_fisso else NormalDist().inv_cdf(1 - ALFA / (2 * max(1, k_celle)))
    met = n // 2
    a, b = rs[:met], rs[met:]
    stab = bool(a and b) and ((sum(r > 0 for r in a) / len(a) - p0) * (sum(r > 0 for r in b) / len(b) - p0) > 0)
    ok = n >= minimo and abs(z) >= zc and stab
    r2 = lambda x: None if x is None else round(x, 4)   # noqa: E731
    return [n, round(pct, 1), r2(media), r2(sum(su) / k if k else None), r2(sum(giu) / len(giu) if giu else None),
            None if rap is None else round(rap, 2), round(z, 2), ok]


def tabella(gruppi, minimo, z_fisso=None):
    """{chiave: [rendimenti]} -> {chiave: cella}, con p0 = quota di rialzi su tutte le celle."""
    tutti = [r for v in gruppi.values() for r in v]
    if not tutti:
        return {}
    p0 = sum(r > 0 for r in tutti) / len(tutti)
    k = sum(1 for v in gruppi.values() if v)
    out = {str(c): cella(v, p0, k, minimo, z_fisso) for c, v in gruppi.items() if v}
    if z_fisso is not None and out:
        # v7.66 ore "fantasma": una casella con meno di un terzo dei casi della casella tipica viene da un periodo
        # diverso dal resto (es. ETF USA fuori seduta, presenti solo nei dati fino al 2020): mai "affidabile".
        n = sorted(v[0] for v in out.values())
        tipico = n[len(n) // 2]
        for v in out.values():
            if v[0] * 3 < tipico:
                v[-1] = False
    return out


ORE_SETT_V = 1


def ore_per_settimana(ore):
    """v9.641 ORE DENTRO IL PERIODO SCELTO (Ya, 22:16 del 25/12/2026: "non solo anno per anno: anche gli orari").
    {ts UTC: [o, h, l, c, n]} -> {"w": {settimana ISO "1".."53": [[somma dei rendimenti %, casi, casi in rialzo] x 24 ore]}}
    in ORA DI ROMA, con le STESSE regole della tabella oraria (calcola_simbolo): candela di almeno MIN_MINUTI minuti e
    non ferma. La scheda somma le settimane toccate dalla finestra scelta e ne ricava, per ogni ora, rendimento medio e
    quota di ore in rialzo: per questo si salvano somme e conteggi, non medie. Precisione: la settimana.
    DEBUG: python -c "from cot_radar import stagionalita_orari as s, orari; ..." oppure la prova tests/test_ore_finestra_9641.py"""
    w = {}
    for ts in sorted(ore):
        o, _, _, c, n = ore[ts]
        if n < MIN_MINUTI or c == o or not o:
            continue
        d = datetime.fromtimestamp(ts, ROMA)
        riga = w.setdefault(str(d.isocalendar()[1]), [[0.0, 0, 0] for _ in range(24)])
        r = (c / o - 1) * 100
        cella_ = riga[d.hour]
        cella_[0] += r
        cella_[1] += 1
        cella_[2] += r > 0
    for riga in w.values():
        for cella_ in riga:
            cella_[0] = round(cella_[0], 4)
    return {"v": ORE_SETT_V, "w": w}


def calcola_simbolo(ore):
    """{ts UTC: [o, h, l, c, n]} -> tabelle in ora di Roma."""
    ora_g = {}                                  # (giorno sett., ora) -> rendimenti
    ora_t = {}                                  # ora -> rendimenti (tutti i giorni)
    giorni = {}                                 # data Roma -> [prima apertura, ultima chiusura, ore]
    for ts in sorted(ore):
        o, h, l, c, n = ore[ts]
        d = datetime.fromtimestamp(ts, ROMA)
        # v7.65 le candele ferme (chiusura = apertura) non contano: non sono ne' rialzo ne' ribasso. Prima la candela
        # "di chiusura" degli ETF USA (un solo prezzo, alle 22 di Roma) contava come "non in rialzo" e creava caselle
        # assurde (es. EFA alle 22: 0,9% in rialzo, segnata affidabile): 169 caselle sbagliate su tutto il sito.
        if n >= MIN_MINUTI and c != o:
            r = (c / o - 1) * 100
            ora_g.setdefault((d.weekday(), d.hour), []).append(r)
            ora_t.setdefault(d.hour, []).append(r)
        g = giorni.get(d.date())
        if g is None:
            giorni[d.date()] = [o, c, 1]
        else:
            g[1], g[2] = c, g[2] + 1
    gs, gm, gd, sett, mese = {}, {}, {}, {}, {}
    sett_acc, mese_acc = {}, {}
    for d in sorted(giorni):
        o, c, n = giorni[d]
        iso = d.isocalendar()
        s = sett_acc.setdefault((iso[0], iso[1]), [o, c])
        s[1] = c
        m = mese_acc.setdefault((d.year, d.month), [o, c])
        m[1] = c
        if n < MIN_ORE_GIORNO:
            continue
        r = (c / o - 1) * 100
        gs.setdefault(d.weekday(), []).append(r)
        gm.setdefault(d.day, []).append(r)
        gd.setdefault(f"{d.month:02d}-{d.day:02d}", []).append(r)
    # l'ultima settimana e l'ultimo mese possono essere ancora in corso: si tolgono
    for acc, out, chiave in ((sett_acc, sett, lambda k: k[1]), (mese_acc, mese, lambda k: k[1])):
        ks = sorted(acc)[:-1]
        for k in ks:
            o, c = acc[k]
            out.setdefault(chiave(k), []).append((c / o - 1) * 100)
    giorni_sett = sorted({k[0] for k in ora_g})
    return {
        "ora": {"tutti": tabella(ora_t, MIN_N["ora"], Z_FISSO),
                **{str(g): tabella({h: v for (gg, h), v in ora_g.items() if gg == g}, MIN_N["ora"], Z_FISSO)
                   for g in giorni_sett}},
        "gsett": tabella(gs, MIN_N["gsett"], Z_FISSO), "gmese": tabella(gm, MIN_N["gmese"]),
        "data": tabella(gd, MIN_N["data"]), "sett": tabella(sett, MIN_N["sett"]), "mese": tabella(mese, MIN_N["mese"]),
    }


# --------------------------------------------------------------------------- v7.64 giornaliero da Yahoo
# EODHD non fornisce piu' candele orarie di oro e argento dopo ottobre 2020 (e il venerdi' sera manca): per le viste
# Giornaliero, Settimanale e Mensile si usano i future continui di Yahoo (COMEX, dal 2000). L'Orario resta EODHD.
# ORA DI ROMA: la sessione COMEX va dalle 18:00 alle 17:00 di New York = dalle 00:00 alle 23:00 di Roma (6 ore di
# scarto quasi tutto l'anno), quindi la data di Yahoo (fuso di New York, ora legale compresa) e' la giornata di Roma.
# La "chiusura" giornaliera di Yahoo e' il prezzo di regolamento COMEX delle 13:30 di New York (19:30 di Roma):
# verificato il 13/11/2026 confrontando 2013-2020 con le candele orarie EODHD (correlazione massima su quell'ora).
# RENDIMENTO = chiusura / chiusura del giorno prima: l'apertura di Yahoo nei primi anni e' spesso uguale alla
# chiusura (non affidabile). Settimana e mese = ultima chiusura / ultima chiusura del periodo prima; quelli in corso
# si tolgono. Il cambio di scadenza del future aggiunge un piccolo salto in alcuni giorni (oro: circa lo 0,3%).
YAHOO_GIORNO = {"XAUUSD.FOREX": "GC=F", "XAGUSD.FOREX": "SI=F", "NZDUSD.FOREX": "NZDUSD=X",
                "GSPC.INDX": "^GSPC", "NDX.INDX": "^NDX", "DJI.INDX": "^DJI", "GDAXI.INDX": "^GDAXI",
                "FCHI.INDX": "^FCHI", "STOXX50E.INDX": "^STOXX50E", "FTSE.INDX": "^FTSE", "N225.INDX": "^N225",
                "HSI.INDX": "^HSI", "FTSEMIB.INDX": "FTSEMIB.MI", "VIX.INDX": "^VIX"}
# v7.65 FOREX, ORE DELLA CHIUSURA DI NEW YORK (17:00 di New York = 23:00 di Roma, 22:00 nelle settimane di ora legale
# sfasata, piu' l'ora dopo): gli spread si allargano e il prezzo fa un movimento meccanico che si ripete ogni giorno.
# Studio del 14/11/2026 su 27 coppie: il 61% delle operazioni "affidabili" e quasi tutto il guadagno lordo cadevano
# in queste ore; tolte, il lordo scende da +0,013% a +0,004% a operazione (costo ~0,015%). E' un effetto dei dati,
# non una tendenza prendibile: le caselle restano visibili ma senza il bordo oro.
ORE_CHIUSURA_NY = ("22", "23", "0")
MIN_ANNI = 10                                            # v7.64: sotto i 10 anni di storico una tabella non si mostra
YAHOO_URL = "https://{h}.finance.yahoo.com/v8/finance/chart/{t}?{q}"


def yahoo_chiusure(ticker, cartella, tentativi=3):
    """{data ISO: chiusura} dei future giornalieri di Yahoo dal 2000. Copia in <cartella>/_yahoo_<ticker>.json:
    se Yahoo non risponde si usa l'ultima copia salvata (lo storico non cambia)."""
    copia = os.path.join(cartella, "_yahoo_" + ticker.replace("=", "_").replace("^", "") + ".json")
    time.sleep(1)                                       # una richiesta al secondo: Yahoo limita chi chiede troppo
    q = urllib.parse.urlencode({"period1": 0, "period2": int(time.time()), "interval": "1d"})
    for n in range(tentativi):
        try:
            req = urllib.request.Request(YAHOO_URL.format(h=("query1", "query2")[n % 2], t=urllib.parse.quote(ticker), q=q),
                                         headers={"User-Agent": "cot-radar/stagionalita"})
            with urllib.request.urlopen(req, timeout=30) as r:
                res = json.load(r)["chart"]["result"][0]
            # ATTENZIONE: gmtoffset e' lo scarto di OGGI (-5 h d'inverno): applicato alle candele estive (mezzanotte di
            # New York = 04:00 UTC) le sposterebbe al giorno prima. Si usa il fuso della borsa con l'ora legale giusta.
            fuso = ZoneInfo(res["meta"].get("exchangeTimezoneName") or "America/New_York")
            qq = res["indicators"]["quote"][0]
            out, prima = {}, None
            cc = qq.get("close") or []
            if ticker.endswith("=X"):                           # v9.574 cambi: chiusura vera = apertura dopo
                from .calcoli import chiusure_cambi
                cc = chiusure_cambi(qq.get("open"), qq.get("high"), qq.get("low"), cc)
            for ts, c, v in zip(res.get("timestamp") or [], cc, qq.get("volume") or []):
                if c is None or c <= 0:
                    continue
                if prima is not None and c == prima and not v:      # festivo: riga copiata senza scambi
                    continue
                out[datetime.fromtimestamp(ts, fuso).date().isoformat()] = float(c)
                prima = c
            if len(out) > 1000:
                with open(copia, "w") as fh:
                    json.dump(out, fh, separators=(",", ":"))
                return out
            log.warning("Yahoo %s: storico troppo corto (%d giorni)", ticker, len(out))
        except Exception as e:
            log.warning("Yahoo %s: %s (tentativo %d/%d)", ticker, getattr(e, "code", type(e).__name__), n + 1, tentativi)
        time.sleep(2 * (3 ** n))
    try:
        with open(copia) as fh:
            log.info("Yahoo %s: uso la copia salvata", ticker)
            return json.load(fh)
    except (OSError, ValueError):
        return {}


def calcola_giorni(chiusure):
    """{data ISO: chiusura} -> tabelle gsett, gmese, data, sett, mese (stesse colonne e filtri delle tabelle orarie)."""
    gs, gm, gd, sett, mese = {}, {}, {}, {}, {}
    fine_s, fine_m = {}, {}                                  # ultima chiusura di ogni settimana ISO e di ogni mese
    prec = None
    for ds in sorted(chiusure):
        d = datetime.strptime(ds, "%Y-%m-%d").date()
        c = chiusure[ds]
        if prec is not None:
            r = (c / prec - 1) * 100
            gs.setdefault(d.weekday(), []).append(r)
            gm.setdefault(d.day, []).append(r)
            gd.setdefault(f"{d.month:02d}-{d.day:02d}", []).append(r)
        prec = c
        iso = d.isocalendar()
        fine_s[(iso[0], iso[1])] = c
        fine_m[(d.year, d.month)] = c
    for fine, out in ((fine_s, sett), (fine_m, mese)):
        ks = sorted(fine)[:-1]                               # l'ultimo periodo puo' essere ancora in corso
        for a, b in zip(ks, ks[1:]):
            out.setdefault(b[1], []).append((fine[b] / fine[a] - 1) * 100)
    return {"gsett": tabella(gs, MIN_N["gsett"], Z_FISSO), "gmese": tabella(gm, MIN_N["gmese"]),
            "data": tabella(gd, MIN_N["data"]), "sett": tabella(sett, MIN_N["sett"]), "mese": tabella(mese, MIN_N["mese"])}


def nome(sym):
    s = sym.split(".")[0]
    if sym.endswith(".FOREX") and len(s) == 6:
        return f"{NOMI.get(s[:3], s[:3])} / {NOMI.get(s[3:], s[3:])}"
    return s


# v8.75 CANDELE ORARIE PER LA SCHEDA LIVE: un tocco su un segnale mostra le sue candele (web/js/13c_candele.js).
# File mensili <uscita>/h1/<SIMBOLO>/<AAAA-MM>.json dal mese in cui e' partito il registro live: la pagina scarica solo
# i mesi che le servono e i mesi passati restano per sempre (non si perdono quando passa il tempo).
# Formato: {"s": simbolo, "t0": inizio del mese in secondi UTC, "b": [[ore dall'inizio del mese, o, h, l, c], ...]}.
H1_DAL = "2025-10"                       # v9.433 (Ya: indicatori sfasati sull'H1 e H4) ~14 mesi: il grafico ne scarica 12
#   e toglie le prime 199 candele di avvio; prima "2026-08" (dal primo segnale del registro live, 21/08/2026)


def candele_mensili(sym, ore, uscita, dal=H1_DAL):
    """Scrive i file mensili delle candele orarie (UTC) da 'dal' in poi. Restituisce il numero di mesi scritti."""
    per_mese = {}
    for ts in sorted(ore):
        mese = datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m")
        if mese >= dal:
            per_mese.setdefault(mese, []).append(ts)
    if not per_mese:
        return 0
    cart = os.path.join(uscita, "h1", sym.replace("/", "_"))
    os.makedirs(cart, exist_ok=True)
    for mese, tss in per_mese.items():
        t0 = int(datetime.strptime(mese + "-01", "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp())
        b = [[(ts - t0) // 3600] + [float(f"{x:.6g}") for x in ore[ts][:4]] for ts in tss]
        with open(os.path.join(cart, mese + ".json"), "w") as fh:
            json.dump({"s": sym, "t0": t0, "b": b}, fh, separators=(",", ":"))
    return len(per_mese)


# v8.84 CANDELE GIORNALIERE PER IL GRAFICO DELLA SCHEDA LIVE (switch Giornaliero / Orario, 13c_candele.js):
# un file per simbolo <uscita>/d1/<SIMBOLO>.json con gli ultimi ~3 anni (v9.62, prima ~2), costruite dalle candele orarie dell'archivio.
# GIORNO DI MERCATO = chiusura delle 17 di New York (come il forex): ora di New York + 7 ore. Per azioni, ETF e indici
# USA la chiusura delle 16 cade nello stesso giorno; per le crypto (24 ore) il giorno finisce alle 17 di New York.
# Sabato e domenica non sono giorni di mercato: le barre a mercato chiuso si scartano (v9.240). Cripto: giorno UTC (v9.221).
# Formato: {"s": simbolo, "d": [["AAAA-MM-GG", o, h, l, c], ...]}.
D1_GIORNI = 2190   # v9.433 ~6 anni (Ya: indicatori corretti anche sul settimanale: la MA 200 settimanale vuole 4 anni di avvio); prima 1430. v9.83 ~4 anni (prima 1130): il grafico toglie le prime 200 candele (servono solo a calcolare la MA 200)
                   #   e mostra ~3 anni completi di MA 50 / MA 200 / RSI / ATR
NY = ZoneInfo("America/New_York")


def giornaliere(ore, oggi=None, cripto=False, giorni=None):
    """{ts UTC: [o, h, l, c, ...]} orarie -> [[giorno, o, h, l, c]] giornaliere degli ultimi D1_GIORNI giorni.
    v9.221 cripto=True (Ya, sabato 05/12/2026: candela di Bitcoin datata "lunedi' 7 dicembre" mentre era sabato): le cripto
    si scambiano tutti i giorni, quindi il giorno e' quello di calendario UTC (00:00-24:00, come i grafici crypto e come la
    chiusura di ieri di EODHD) e sabato e domenica restano giorni veri. Per tutti gli altri mercati nulla cambia."""
    oggi = oggi or datetime.now(timezone.utc).date()
    dal = oggi - timedelta(days=giorni or D1_GIORNI)     # v9.739 giorni: storia piu' lunga di quella del grafico (candele_dalle_ore)
    g = {}
    for ts in sorted(ore):
        if cripto:
            d = datetime.fromtimestamp(ts, timezone.utc).date()
        else:
            d = (datetime.fromtimestamp(ts, NY) + timedelta(hours=7)).date()
            # v9.240 (controllo delle candele, 05/12/2026) barre a mercato chiuso, dal venerdi' alle 17 di New York alla
            #   domenica alle 17: si scartano. Prima finivano nel lunedi': il forex ha una barra-ultimo-prezzo alle 22:00 UTC
            #   del venerdi', che creava una candela del lunedi' gia' il sabato (data nel futuro) e ne falsava l'apertura.
            if d.weekday() >= 5:
                continue
        if d < dal:
            continue
        o, h, l, c = ore[ts][:4]
        x = g.get(d)
        if x is None:
            g[d] = [o, h, l, c]
        else:
            x[1], x[2], x[3] = max(x[1], h), min(x[2], l), c
    if cripto:
        # v9.350 (confronto con Yahoo dell'11/12/2026) le cripto non chiudono mai: la chiusura del giorno e' l'apertura
        #   del giorno dopo. Serve perche' nell'archivio orario le ultime ore del giorno a volte mancano o sono troncate
        #   (BTC 09/12: mancavano le 22:00 e le 23:00, chiusura a -0,55% da Yahoo). Massimo e minimo comprendono la chiusura.
        gg = sorted(g)
        for i, d in enumerate(gg[:-1]):
            dopo = gg[i + 1]
            if (dopo - d).days == 1 and g[dopo][0] > 0:
                x, c = g[d], g[dopo][0]
                x[1], x[2], x[3] = max(x[1], c), min(x[2], c), c
    return [[d.isoformat()] + [float(f"{v:.6g}") for v in x] for d, x in sorted(g.items())]


# v9.145 RISERVA EOD PER GLI ULTIMI GIORNI: le ore degli ETF USA da EODHD possono arrivare con un giorno di ritardo;
# il passo con la chiave (orari.main) salva gli ultimi 15 giorni EOD in <cartella>/_eod/<SIMBOLO>.json e qui si
# aggiungono al giornaliero SOLO i giorni dopo l'ultima giornata costruita dalle ore (mai sostituite).
def salva_ultimi_eod(sym, cartella, get=None):
    from . import eodhd
    get = get or eodhd.get
    # v9.351 ARCHIVIO DELLE CANDELE UFFICIALI (confronto con Yahoo dell'11/12/2026): il file _eod ora si ACCUMULA.
    #   Primo giro (meno di 300 giorni salvati): si chiede tutto lo storico del grafico; poi solo gli ultimi 15 giorni,
    #   uniti a quelli gia' salvati. Serve a candele_giornaliere, che per ETF USA e indici usa la candela ufficiale.
    vecchie = {r[0]: r for r in ultimi_eod(sym, cartella)}
    # v9.433 archivio piu' corto dello storico del grafico (D1_GIORNI allungato): una volta si richiede tutto
    giorni = 15 if len(vecchie) >= D1_GIORNI * .65 else int(D1_GIORNI * 1.45)
    dal = (datetime.now(timezone.utc) - timedelta(days=giorni)).strftime("%Y-%m-%d")
    js = get("eod/" + sym, {"from": dal})
    righe = []
    for r in js if isinstance(js, list) else []:
        try:
            g, v = str(r["date"])[:10], [float(r[k]) for k in ("open", "high", "low", "close")]
        except (KeyError, TypeError, ValueError):
            continue
        if v[3] > 0 and (sym.endswith(".CC") or datetime.strptime(g, "%Y-%m-%d").weekday() < 5):   # v9.221 cripto: anche il fine settimana
            righe.append([g] + [float(f"{x:.6g}") for x in v])
    if righe:
        vecchie.update({r[0]: r for r in righe})
        righe = [vecchie[g] for g in sorted(vecchie)][-D1_GIORNI:]
        cart = os.path.join(cartella, "_eod")
        os.makedirs(cart, exist_ok=True)
        with open(os.path.join(cart, sym + ".json"), "w") as fh:
            json.dump(righe, fh, separators=(",", ":"))
        log.info("candele ufficiali EOD di %s: %d giorni in archivio (chiesti gli ultimi %d)", sym, len(righe), giorni)
    return len(righe)


# v9.479 STORIA LUNGA (Ya, 19/12/2026: "Bitcoin inizia dal 2021, si possono scaricare piu' candele del passato?" e poi
#   "allunga lo storico su tutti i grafici: chi vuole tornare a un certo periodo per testare ha piu' annualita'").
#   Il file giornaliero d1 tiene gli ultimi D1_GIORNI giorni e NON cambia. In piu', per ogni mercato:
#     1) orari.main (il passo con la chiave) -> salva_storia_lunga: <cartella>/_eodx/<SIMBOLO>.json  {"al", "d"}
#        tutte le candele ufficiali di fine giornata dal 2000 (Bitcoin dal 2010). Si scarica una volta, poi si rinnova
#        ogni STORIA_LUNGA_RINNOVO giorni (le candele vecchie non cambiano); al massimo STORIA_LUNGA_PER_GIRO mercati per giro;
#     2) calcola (passo senza chiave) -> candele_lunghe: <uscita>/d1x/<SIMBOLO>.json  {"s", "d": [[giorno, o, h, l, c]]}
#        solo se sui giorni in comune con d1 le chiusure coincidono (STORIA_LUNGA_SCARTO): cosi' una scala diversa
#        (frazionamento non visto, quotazione diversa) non arriva mai sul grafico;
#     3) il grafico (13c_candele.js) mette davanti alle candele di d1 quelle di d1x piu' vecchie della prima di d1.
#   ETF e azioni USA: lo storico prima di ogni frazionamento si riproporziona come nel giornaliero (frazionamenti).
#   Se il file manca o lo scarico fallisce il grafico resta com'era (parte dal file d1). Mai bloccante.
#   DEBUG: python -c "from cot_radar import stagionalita_orari as s; print(len(s.storia_lunga('BTC-USD.CC','dati_orari')))"
STORIA_LUNGA_DAL = "2000-01-01"
STORIA_LUNGA_DAL_PER = {"BTC-USD.CC": "2010-01-01"}
STORIA_LUNGA_RINNOVO = 30          # giorni tra uno scarico completo e il successivo
STORIA_LUNGA_MIN = 1000            # sotto questo numero di giorni lo scarico si considera fallito e non si salva
STORIA_LUNGA_PER_GIRO = 60         # scarichi completi al massimo in un giro (gli altri al giro dopo)
STORIA_LUNGA_SCARTO = 0.01         # scarto mediano ammesso tra le chiusure di d1x e d1 sui giorni in comune


def _file_lunga(sym, cartella):
    return os.path.join(cartella, "_eodx", sym + ".json")


def _lunga_salvata(sym, cartella):
    try:
        with open(_file_lunga(sym, cartella)) as fh:
            js = json.load(fh)
        return js if isinstance(js, dict) else {}
    except (OSError, ValueError):
        return {}


PUNTA_SALTO, PUNTA_VICINI = 0.25, 0.08     # punta isolata: oltre il 25% dai due giorni vicini, che tra loro stanno entro l'8%
LIVELLO_SALTO, LIVELLO_TENUTA = 1.4, 0.15  # cambio di livello: rapporto oltre 1,4 che nei 5 giorni dopo resta entro il 15%


def ripulisci_lunga(sym, righe, dalle_ore=None):
    """v9.618 ERRORI DELLA FONTE nella storia lunga di ETF e azioni USA (trovati il 25/12/2026 dalla Stagionalita'
    semplice: EWG prima del 07/05/2014 valeva 60 volte tanto, CPER aveva due giorni con un prezzo sbagliato).
      1) PUNTA ISOLATA: un giorno lontano oltre il 25% sia dal giorno prima sia dal giorno dopo, mentre quei due giorni
         stanno entro l'8% tra loro -> prezzo sbagliato di un solo giorno: la candela si toglie.
      2) CAMBIO DI LIVELLO: da un giorno all'altro il prezzo cambia di oltre 1,4 volte e nei 5 giorni dopo resta sul
         livello nuovo (entro il 15%) -> non e' un movimento di mercato (un ETF non fa -98% in un giorno e ci resta) ma
         un cambio di unita' o un frazionamento con un rapporto fuori dall'elenco: lo storico PRECEDENTE si riporta al
         livello nuovo con il rapporto esatto tra le due chiusure.
    Solo simboli .US: indici di volatilita' e cripto fanno davvero questi movimenti. Ogni correzione va nel log.
    -> righe nuove (l'elenco ricevuto non viene toccato)."""
    if sym.endswith(".FOREX") and len(righe) > 250:
        return prezzi_fuori_posto(sym, chiusure_copiate(sym, candele_staccate(sym, righe), dalle_ore))
    if not sym.endswith(".US") or len(righe) < 10:
        return righe
    out, tolte = [], []
    for i, r in enumerate(righe):                       # 1) punte isolate
        if 0 < i < len(righe) - 1:
            a, b, c = righe[i - 1][4], r[4], righe[i + 1][4]
            if abs(b / a - 1) > PUNTA_SALTO and abs(b / c - 1) > PUNTA_SALTO and abs(c / a - 1) < PUNTA_VICINI:
                tolte.append(r[0])
                continue
        out.append(list(r))
    if tolte:
        log.warning("storia lunga di %s: %d giorni con un prezzo isolato sbagliato tolti (%s)", sym, len(tolte), ", ".join(tolte[:8]))
    for i in range(len(out) - 6, 0, -1):                # 2) cambi di livello, dal piu' recente al piu' vecchio
        k = out[i][4] / out[i - 1][4]
        if k > LIVELLO_SALTO or k < 1 / LIVELLO_SALTO:
            dopo = sorted(x[4] for x in out[i:i + 5])[2]
            if abs(dopo / out[i][4] - 1) < LIVELLO_TENUTA:
                for r in out[:i]:
                    r[1:5] = [float(f"{x * k:.6g}") for x in r[1:5]]
                log.warning("storia lunga di %s: cambio di livello %.4g il %s (da %.6g a %.6g), storico precedente riportato al livello nuovo",
                            sym, k, out[i][0], out[i - 1][4] / k, out[i][4])
    return out


STACCO_VOLTE, STACCO_MIN = 5, 0.01         # candela staccata: oltre 5 volte il movimento giornaliero tipico, comunque oltre l'1%


def candele_staccate(sym, righe):
    """v9.695 CAMBI E METALLI A PRONTI (trovato il 30/12/2026): una candela che non tocca ne' quella prima ne' quella dopo. Un cambio e' aperto
    24 ore: non puo' saltare a un altro prezzo, restarci tutto il giorno e tornare senza passare in mezzo. EUR/USD aveva 5 giorni cosi' nel 2008
    (8 gennaio, 8 febbraio, 8 settembre, 8 ottobre, 8 dicembre: 1,50-1,56 mentre il cambio era 1,27-1,47) e l'argento uno nel 2000: falsavano
    grafico e Stagionalita' delle finestre che cominciano o finiscono li'. Il prezzo sbagliato si toglie, il giorno manca.
    La soglia si adatta al mercato (movimento giornaliero mediano): sugli altri 40 cambi non toglie nulla."""
    mossi = sorted(abs(b[4] / a[4] - 1) for a, b in zip(righe, righe[1:]) if a[4] > 0)
    m = max(STACCO_MIN, STACCO_VOLTE * mossi[len(mossi) // 2])
    out, tolte = [], []
    for i, r in enumerate(righe):
        if 0 < i < len(righe) - 1:
            a, b = righe[i - 1], righe[i + 1]
            if r[3] > max(a[2], b[2]) * (1 + m) or r[2] < min(a[3], b[3]) * (1 - m):
                tolte.append("%s %.6g" % (r[0], r[4]))
                continue
        out.append(r)
    if tolte:
        log.warning("storia lunga di %s: %d candele staccate da quelle vicine, tolte (%s)", sym, len(tolte), ", ".join(tolte[:8]))
    return out


COPIA_FINESTRA, COPIA_CORPO = 41, 0.12     # chiusura copiata: corpo tipico (mediana di 41 candele) sotto il 12% dell'escursione; un cambio normale sta tra 0,40 e 0,50


def candele_dalle_ore(sym, cartella):
    """v9.739 {giorno: [o, h, l, c]} costruite dalle candele orarie, con il giorno che chiude alle 17 di New York come nel giornaliero d1. Solo i giorni con
    almeno 18 ore: un giorno a meta' sarebbe peggio della candela da correggere. {} se le ore mancano."""
    try:
        ore = orari.utc_vero(sym, orari.leggi(orari.nome_file(cartella, sym)))
    except (OSError, ValueError) as e:
        log.warning("candele dalle ore di %s non lette (%s)", sym, e)
        return {}
    quante = {}
    for ts in ore or ():
        g = _giorno_ny(ts)
        quante[g] = quante.get(g, 0) + 1
    return {r[0]: r[1:5] for r in giornaliere(ore or {}, giorni=40 * 366) if quante.get(r[0], 0) >= 18}


def chiusure_copiate(sym, righe, dalle_ore=None):
    """v9.739 CAMBI (trovato il 31/12/2026: l'Agente contava 50 "martelli" l'anno su EUR/USD tra il 2010 e il 2020 e 10 negli altri anni).
    Per anni interi la fonte scrive come CHIUSURA l'apertura dello stesso giorno: EUR/USD 2010-2022, EUR/CHF 2010-2025, AUD/NZD 2011-2026. Il confronto con
    le candele orarie lo conferma: apertura, massimo e minimo giusti, chiusura fuori di 30 punti base. Tutto quello che usa le chiusure era in ritardo di un giorno.
    COME SI CORREGGE: 1) dove ci sono le candele orarie (dalla fine del 2009) la candela si rifa' da quelle (`dalle_ore`, funzione chiamata solo se serve):
    AUD/NZD ha sbagliati anche massimo e minimo. 2) altrimenti: un cambio e' aperto 24 ore, quindi la chiusura vera e' l'apertura della candela dopo. Se dopo il fine settimana il prezzo riapre fuori
    dalla candela, si usa l'estremo piu' vicino (la chiusura non puo' stare fuori dal massimo e dal minimo del suo giorno).
    Si tocca solo la candela senza corpo dentro un periodo in cui sono quasi tutte senza corpo: un doji vero in un periodo normale resta com'e'.
    Metalli a pronti esclusi (aperture non affidabili). L'ultima candela non ha una candela dopo: resta com'e'."""
    if sym[:3] in ("XAU", "XAG", "XPT", "XPD") or len(righe) < 250:
        return righe
    corpo = [abs(r[4] - r[1]) / (r[2] - r[3]) if r[2] > r[3] else None for r in righe]
    m, n, out, quante, ore, rifatte = COPIA_FINESTRA // 2, len(righe), [list(r) for r in righe], [], None, 0
    for i in range(n):
        if corpo[i] is None or corpo[i] >= COPIA_CORPO:
            continue
        v = sorted(x for x in corpo[max(0, i - m):i + m + 1] if x is not None)
        if v[len(v) // 2] >= COPIA_CORPO:
            continue
        if ore is None:
            ore = (dalle_ore() if dalle_ore else None) or {}
        if righe[i][0] in ore:
            out[i][1:5] = ore[righe[i][0]]
            rifatte += 1
        elif i + 1 < n:
            out[i][4] = min(max(righe[i + 1][1], righe[i][3]), righe[i][2])
        quante.append(righe[i][0])
    if quante:
        log.warning("storia lunga di %s: %d chiusure copiate dall'apertura (dal %s al %s), %d candele rifatte dalle ore", sym, len(quante), quante[0], quante[-1], rifatte)
    return out


FUORI_VOLTE, FUORI_MIN = 8, 0.03           # prezzo fuori posto: oltre 8 volte il movimento giornaliero tipico, comunque oltre il 3%


def prezzi_fuori_posto(sym, righe):
    """v9.700 CAMBI (trovato il 30/12/2026 rileggendo EUR/CHF del 15 gennaio 2015): la candela e' giusta ma UN suo prezzo no.
      1) CHIUSURA: lontana da tutto quello che si e' visto il giorno dopo, mentre l'apertura del giorno dopo sta dentro la candela di oggi. Un cambio
         non chiude mai (tranne il fine settimana), quindi la chiusura vera e' quell'apertura. EUR/CHF: il giorno in cui la banca svizzera tolse la
         soglia (minimo 0,864) risultava chiuso a 1,2008 invece di 0,994, e il crollo finiva sul giorno dopo.
      2) APERTURA: lontana dalla chiusura di ieri e uguale a un estremo del giorno, mentre il resto della candela sta intorno alla chiusura di ieri
         (EUR/JPY 1 maggio 2015: apertura e minimo 120 con il cambio a 134). Un salto vero di inizio settimana non si tocca: li' la chiusura di ieri
         resta fuori dalla candela.
    Metalli a pronti esclusi: le loro aperture non sono affidabili in tutta la storia. Il numero dei giorni non cambia."""
    if sym[:3] in ("XAU", "XAG") or len(righe) < 250:
        return righe
    mossi = sorted(abs(b[4] / a[4] - 1) for a, b in zip(righe, righe[1:]) if a[4] > 0)
    m = max(FUORI_MIN, FUORI_VOLTE * mossi[len(mossi) // 2])
    out, note = [list(r) for r in righe], []
    for i in range(1, len(out) - 1):
        ieri, r, dopo = out[i - 1], out[i], out[i + 1]
        if (r[4] > dopo[2] * (1 + m) or r[4] < dopo[3] * (1 - m)) and r[3] <= dopo[1] <= r[2]:
            note.append("%s chiusura %.6g -> %.6g" % (r[0], r[4], dopo[1]))
            r[4] = dopo[1]
        elif (abs(r[1] / ieri[4] - 1) > m and abs(r[4] / ieri[4] - 1) < m and r[3] <= ieri[4] <= r[2]
              and min(abs(r[1] / r[3] - 1), abs(r[1] / r[2] - 1)) < 0.004):
            note.append("%s apertura %.6g -> %.6g" % (r[0], r[1], ieri[4]))
            alta = r[1] > ieri[4]
            r[1] = ieri[4]
            r[2 if alta else 3] = (max if alta else min)(r[1], r[4])
    if note:
        log.warning("storia lunga di %s: %d prezzi fuori posto corretti (%s)", sym, len(note), ", ".join(note[:6]))
    return out


def storia_lunga(sym, cartella):
    """[[giorno, o, h, l, c]] salvati da salva_storia_lunga ([] se non ci sono), ripuliti dagli errori della fonte
    (ripulisci_lunga): la correzione vale subito per il grafico a storia lunga e per la Stagionalita' semplice,
    senza aspettare il prossimo scarico completo (ogni 30 giorni)."""
    return ripulisci_lunga(sym, _lunga_salvata(sym, cartella).get("d") or [], lambda: candele_dalle_ore(sym, cartella))


def storia_lunga_da_scaricare(sym, cartella, oggi=None):
    """True se l'archivio manca, e' corto o ha piu' di STORIA_LUNGA_RINNOVO giorni."""
    oggi = oggi or datetime.now(timezone.utc).date()
    v = _lunga_salvata(sym, cartella)
    try:
        eta = (oggi - datetime.strptime(str(v.get("al")), "%Y-%m-%d").date()).days
    except (TypeError, ValueError):
        return True
    return not (0 <= eta < STORIA_LUNGA_RINNOVO)


def salva_storia_lunga(sym, cartella, get=None, oggi=None):
    """Scarica tutto lo storico EOD del simbolo se serve (storia_lunga_da_scaricare). -> giorni in archivio.
    Candele ripulite: prezzi positivi, massimo e minimo che contengono apertura e chiusura, niente sabati e domeniche
    fuori dalle cripto, storico riproporzionato ai frazionamenti (ETF e azioni USA).
    Un simbolo senza abbastanza storia salva comunque la data ("al") con l'elenco vuoto, per non richiederlo a ogni giro."""
    oggi = oggi or datetime.now(timezone.utc).date()
    righe_v = storia_lunga(sym, cartella)
    if not storia_lunga_da_scaricare(sym, cartella, oggi):
        return len(righe_v)
    if get is None:
        from . import eodhd
        get = eodhd.get
    js = get("eod/" + sym, {"from": STORIA_LUNGA_DAL_PER.get(sym, STORIA_LUNGA_DAL)})
    if not isinstance(js, list):
        log.warning("storia lunga di %s: scarico non riuscito, resta l'archivio di prima (%d giorni)", sym, len(righe_v))
        return len(righe_v)
    per_giorno, corrette, cripto = {}, 0, sym.endswith(".CC")
    for r in js:
        try:
            g, (o, h, l, c) = str(r["date"])[:10], [float(r[k]) for k in ("open", "high", "low", "close")]
            giorno = datetime.strptime(g, "%Y-%m-%d")
        except (KeyError, TypeError, ValueError):
            continue
        if not (o > 0 and c > 0 and h > 0 and l > 0) or (not cripto and giorno.weekday() >= 5):
            continue
        hh, ll = max(h, o, c), min(l, o, c)
        corrette += (hh != h) + (ll != l)
        per_giorno[g] = [g, o, hh, ll, c]
    righe = [per_giorno[g] for g in sorted(per_giorno)]
    fr = frazionamenti(righe) if sym.endswith(".US") else []
    for g, k in fr:
        for r in righe:
            if r[0] < g:
                r[1:5] = [x / k for x in r[1:5]]
        log.warning("storia lunga di %s: frazionamento %g il %s, storico precedente riproporzionato", sym, k, g)
    righe = [[r[0]] + [float(f"{x:.6g}") for x in r[1:5]] for r in righe]
    if len(righe) < STORIA_LUNGA_MIN:
        log.info("storia lunga di %s: solo %d giorni disponibili, nessun file (si riprova tra %d giorni)", sym, len(righe), STORIA_LUNGA_RINNOVO)
        righe = []
    os.makedirs(os.path.dirname(_file_lunga(sym, cartella)), exist_ok=True)
    with open(_file_lunga(sym, cartella), "w") as fh:
        json.dump({"al": oggi.isoformat(), "d": righe}, fh, separators=(",", ":"))
    if righe:
        log.info("storia lunga di %s: %d giorni dal %s al %s (%d massimi o minimi corretti, %d frazionamenti)", sym, len(righe), righe[0][0], righe[-1][0], corrette, len(fr))
    return len(righe)


def candele_lunghe(sym, uscita, cartella):
    """Scrive <uscita>/d1x/<SIMBOLO>.json con la storia lunga salvata, se combacia col giornaliero d1 appena scritto.
    -> giorni scritti (0 = niente file; un file d1x vecchio che non combacia piu' viene tolto)."""
    righe = storia_lunga(sym, cartella)
    dest = os.path.join(uscita, "d1x", sym + ".json")

    def togli(motivo, *a):
        if os.path.exists(dest):
            os.remove(dest)
        if righe:
            log.warning("storia lunga di %s: file d1x non scritto (" + motivo + ")", sym, *a)
        return 0
    if len(righe) < STORIA_LUNGA_MIN:
        return togli("archivio corto, %d giorni", len(righe))
    try:
        with open(os.path.join(uscita, "d1", sym + ".json")) as fh:
            d1 = {r[0]: r[4] for r in (json.load(fh) or {}).get("d") or []}
    except (OSError, ValueError, IndexError, TypeError):
        d1 = {}
    scarti = sorted(abs(r[4] / d1[r[0]] - 1) for r in righe if d1.get(r[0]))
    if len(scarti) < 100:
        return togli("solo %d giorni in comune col giornaliero", len(scarti))
    med = scarti[len(scarti) // 2]
    if med > STORIA_LUNGA_SCARTO:
        return togli("chiusure diverse dal giornaliero: scarto mediano %.2f%%", med * 100)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "w") as fh:
        json.dump({"s": sym, "d": righe}, fh, separators=(",", ":"))
    log.info("storia lunga di %s: file d1x con %d giorni dal %s (scarto mediano col giornaliero %.3f%%)", sym, len(righe), righe[0][0], med * 100)
    return len(righe)


def ultimi_eod(sym, cartella):
    """[[giorno, o, h, l, c]] salvati da salva_ultimi_eod ([] se non ci sono)."""
    try:
        with open(os.path.join(cartella, "_eod", sym + ".json")) as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return []


# v9.438 FRAZIONAMENTI (pulizia dei prezzi del 17/12/2026: XLB, XLE, XLK, XLU, XLY dimezzati il 05/12/2025, UNG x4 nel
#   2024, WEAT x5 nel 2025): le ore e le candele EOD di EODHD sono prezzi NON rettificati, quindi il grafico mostrava un
#   crollo o un balzo mai avvenuti e gli indicatori che li attraversano erano falsati. Come i broker e TradingView, lo
#   storico PRIMA del frazionamento si riproporziona (prezzo / k). Riconoscimento dai dati: da una chiusura alla
#   successiva il prezzo cambia di un rapporto "tondo" (2, 3, 4, 5, 8, 10, 20 o l'inverso) entro il 6% e l'apertura
#   del giorno nuovo e' gia' al livello nuovo (lo scalino e' nella notte, non dentro la seduta). Solo ETF e azioni USA.
SPLIT_K = (2, 3, 4, 5, 8, 10, 15, 20)


def _giorno_ny(ts):
    """Giorno di mercato di una candela oraria (chiusura delle 17 di New York, come giornaliere)."""
    return (datetime.fromtimestamp(ts, NY) + timedelta(hours=7)).date().isoformat()


def frazionamenti(righe):
    """[[giorno, o, h, l, c]] giornaliere NON rettificate -> [(primo giorno dopo il frazionamento, k)] dove k = vecchio
    prezzo / prezzo nuovo (2 = frazionamento 2 per 1, 0.25 = raggruppamento 1 per 4)."""
    out = []
    for a, b in zip(righe, righe[1:]):
        pc, o, c = a[4], b[1], b[4]
        if not (pc > 0 and c > 0 and o > 0):
            continue
        r = pc / c
        for k in SPLIT_K:
            for kk in (k, 1 / k):
                if abs(r / kk - 1) < .06 and abs(pc / o / kk - 1) < .15:
                    out.append((b[0], kk))
    return out


def rettifica_frazionamenti(sym, ore, extra=None, oggi=None):
    """Riproporziona IN PLACE le ore (e le candele EOD extra) prima di ogni frazionamento. -> elenco dei frazionamenti."""
    if not sym.endswith(".US") or not ore:
        return []
    fr = frazionamenti(giornaliere(ore, oggi))
    for g, k in fr:
        for ts, v in ore.items():
            if _giorno_ny(ts) < g:
                ore[ts] = [x / k for x in v[:4]] + list(v[4:])
        for r in extra or []:
            if r[0] < g:
                r[1:5] = [float(f"{x / k:.6g}") for x in r[1:5]]
        log.warning("%s: frazionamento %s il %s, storico precedente riproporzionato", sym,
                    f"{k:g} per 1" if k >= 1 else f"1 per {1 / k:g}", g)
    return fr


# v9.438 INDICI SENZA ORE (FTSE MIB fermo al 03/09/2021, FTSE 100 al 17/07/2023): EODHD non da' piu' ne' ore ne'
#   candele EOD di Milano e Londra, quindi il file non veniva piu' riscritto e il grafico mostrava il prezzo di anni fa.
#   Riserva: candele giornaliere di Yahoo (FTSEMIB.MI, ^FTSE) con copia salvata se Yahoo non risponde.
def yahoo_candele(ticker, cartella, giorni=D1_GIORNI, tentativi=3):
    """[[giorno, o, h, l, c]] giornaliere di Yahoo (giorno della borsa del titolo). [] se non arrivano."""
    copia = os.path.join(cartella, "_yahooc_" + ticker.replace("=", "_").replace("^", "") + ".json")
    q = urllib.parse.urlencode({"period1": int(time.time() - giorni * 1.45 * 86400), "period2": int(time.time()), "interval": "1d"})
    for n in range(tentativi):
        try:
            time.sleep(1)
            req = urllib.request.Request(YAHOO_URL.format(h=("query1", "query2")[n % 2], t=urllib.parse.quote(ticker), q=q),
                                         headers={"User-Agent": "Mozilla/5.0 edgevalor/candele"})
            with urllib.request.urlopen(req, timeout=30) as r:
                res = json.load(r)["chart"]["result"][0]
            fuso = ZoneInfo(res["meta"].get("exchangeTimezoneName") or "Europe/Rome")
            qq = res["indicators"]["quote"][0]
            out = {}
            for i, ts in enumerate(res.get("timestamp") or []):
                v = [qq.get(k, [None] * (i + 1))[i] for k in ("open", "high", "low", "close")]
                if any(x is None or x <= 0 for x in v):
                    continue
                g = datetime.fromtimestamp(ts, fuso).date()
                if g.weekday() < 5:
                    out[g.isoformat()] = [float(f"{x:.6g}") for x in v]
            righe = [[g] + out[g] for g in sorted(out)][-giorni:]
            if len(righe) > 200:
                with open(copia, "w") as fh:
                    json.dump(righe, fh, separators=(",", ":"))
                return righe
            log.warning("Yahoo %s: candele troppo poche (%d)", ticker, len(righe))
        except Exception as e:                          # noqa: BLE001
            log.warning("Yahoo %s: %s (tentativo %d/%d)", ticker, getattr(e, "code", type(e).__name__), n + 1, tentativi)
        time.sleep(2 * (3 ** n))
    try:
        with open(copia) as fh:
            log.info("Yahoo %s: uso le candele salvate", ticker)
            return json.load(fh)
    except (OSError, ValueError):
        return []


def candele_giornaliere(sym, ore, uscita, oggi=None, extra=None, cartella=None):
    """Scrive <uscita>/d1/<SIMBOLO>.json. Restituisce il numero di giorni scritti (0 = niente file).
    extra = giorni EOD di riserva: si aggiungono solo quelli dopo l'ultimo giorno costruito dalle ore."""
    righe = giornaliere(ore, oggi, cripto=sym.endswith(".CC"))
    if righe and extra:
        if sym.endswith((".US", ".INDX")):
            # v9.351 ETF USA e indici: dove c'e', vale la CANDELA UFFICIALE di fine giornata (stessa di Yahoo e dei
            #   broker). Quella ricostruita dalle ore perdeva a volte l'apertura d'asta o un minimo dentro la seduta
            #   (09/12: minimo di S&P 500 e Nasdaq piu' alto dello 0,2-0,3%). I giorni senza candela ufficiale restano.
            uff = {r[0]: r for r in extra}
            cambiate = sum(1 for r in righe if r[0] in uff and uff[r[0]][1:5] != r[1:5])
            righe = [list(uff.get(r[0], r)) for r in righe]
            if cambiate:
                log.info("giornaliero di %s: %d candele sostituite con quella ufficiale", sym, cambiate)
        righe += [r for r in sorted(extra) if r[0] > righe[-1][0]]
    # v9.438 indice fermo o senza ore: candele di Yahoo (solo nel giro vero, con la cartella dei dati)
    fermo = not righe or (datetime.now(timezone.utc).date() - datetime.strptime(righe[-1][0], "%Y-%m-%d").date()).days > FERMO_GIORNI
    if fermo and cartella and sym.endswith(".INDX") and sym in YAHOO_GIORNO:
        y = yahoo_candele(YAHOO_GIORNO[sym], cartella)
        if y and (not righe or y[-1][0] > righe[-1][0]):
            log.warning("giornaliero di %s: ore ferme al %s, uso le candele di Yahoo (fino al %s)", sym,
                        righe[-1][0] if righe else "-", y[-1][0])
            righe = y
    if not righe:
        return 0
    cart = os.path.join(uscita, "d1")
    os.makedirs(cart, exist_ok=True)
    with open(os.path.join(cart, sym.replace("/", "_") + ".json"), "w") as fh:
        json.dump({"s": sym, "d": righe}, fh, separators=(",", ":"))
    return len(righe)


# v9.102 SOLO GIORNALIERO DA EOD (Ya, 29/11: "XAUUSD senza TradingView"): EODHD non da' piu' le candele orarie
# dell'oro e dell'argento spot (verificato con strumenti/prova_eodhd3.py il 29/11: intraday vuoto, giornaliero si'),
# quindi il file d1 si costruisce dalle chiusure giornaliere EOD. Il grafico di questi simboli e' solo Giornaliero.
SOLO_EOD = ["XAUUSD.FOREX", "XAGUSD.FOREX", "XAUEUR.FOREX",
            # v9.171 (Ya, 03/12/2026: "non voglio piu' dipendere da TradingView") mercati del COT senza grafico nostro:
            #   platino e palladio spot, indice del dollaro vero, Treasury 3-7 anni (ETF IEI) e Ultra Bond (ETF ZROZ).
            #   Verificati con strumenti/prova_eodhd3.py il 03/12: EOD si' (i future .COMM non ci sono nel piano)
            "XPTUSD.FOREX", "XPDUSD.FOREX", "DXY.INDX", "IEI.US", "ZROZ.US"]

# v9.348 TASSI A BREVE (Fed Funds e SOFR): il future vale 100 meno il tasso, il grafico mostra il tasso ufficiale
#   pubblicato dalla Fed (file CSV pubblico di FRED, senza chiave). simbolo del file d1 -> serie FRED
FRED_TASSI = {"DFF.FRED": "DFF", "SOFR.FRED": "SOFR", "ECBDFR.FRED": "ECBDFR"}   # 1/1/2027 tasso BCE sui depositi: il grafico dei tassi dell'agente
FRED_CSV = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=%s&cosd=%s"


NYFED = {"DFF.FRED": "unsecured/effr", "SOFR.FRED": "secured/sofr"}
NYFED_URL = "https://markets.newyorkfed.org/api/rates/%s/last/60.json"


def nyfed_tassi(sym, leggi=None):
    """v9.438 {giorno: tasso} degli ultimi 60 giorni di borsa dalla Fed di New York (EFFR = Fed Funds, SOFR). {} se non
    risponde. DEBUG: python -c "from cot_radar import stagionalita_orari as s; print(s.nyfed_tassi('DFF.FRED'))" """
    if sym not in NYFED:
        return {}
    try:
        if leggi is None:
            req = urllib.request.Request(NYFED_URL % NYFED[sym], headers={"User-Agent": "edgevalor/tassi"})
            with urllib.request.urlopen(req, timeout=30) as r:
                testo = r.read().decode("utf-8", "replace")
        else:
            testo = leggi(NYFED_URL % NYFED[sym])
        out = {}
        for x in json.loads(testo).get("refRates") or []:
            g, v = str(x.get("effectiveDate"))[:10], x.get("percentRate")
            if v is not None and datetime.strptime(g, "%Y-%m-%d").weekday() < 5:
                out[g] = float(v)
        return out
    except Exception as e:                              # noqa: BLE001 - mai bloccante
        log.warning("tassi %s: Fed di New York non letta (%s)", sym, type(e).__name__)
        return {}


def candele_fred(sym, uscita, giorni=D1_GIORNI, leggi=None, leggi_nyfed=None):
    """Scrive <uscita>/d1/<sym>.json dal tasso giornaliero di FRED. Restituisce il numero di giorni (0 = niente).
    Il tasso ha un solo valore al giorno: apertura = valore del giorno prima, cosi' le variazioni si vedono come candele."""
    import urllib.request
    dal = (datetime.now(timezone.utc) - timedelta(days=int(giorni * 1.45))).strftime("%Y-%m-%d")
    leggi_dato = leggi                                  # in prova (leggi passato) anche la Fed di New York non va in rete
    if leggi is None:
        def leggi(url):
            req = urllib.request.Request(url, headers={"User-Agent": "edgevalor/tassi"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8", "replace")
    # v9.438 (Fed Funds e SOFR fermi al 09/12/2026: FRED dal server di GitHub risponde a tratti) FRED puo' non
    #   rispondere: il file non si azzera, si riparte dalle candele gia' pubblicate e i giorni nuovi arrivano dalla
    #   Fed di New York (fonte ufficiale dei due tassi, API pubblica senza chiave: nyfed_tassi)
    try:
        testo = leggi(FRED_CSV % (FRED_TASSI[sym], dal)) or ""
    except Exception as e:                              # noqa: BLE001
        log.warning("tassi FRED %s: FRED non risponde (%s), uso la Fed di New York", sym, type(e).__name__)
        testo = ""
    righe, prima = [], None
    for riga in testo.splitlines()[1:]:
        pezzi = riga.strip().split(",")
        try:
            g, v = pezzi[0][:10], float(pezzi[1])
            datetime.strptime(g, "%Y-%m-%d")
        except (IndexError, ValueError):                # giorni senza dato (".") o riga storta: si saltano
            continue
        if datetime.strptime(g, "%Y-%m-%d").weekday() >= 5:
            continue
        o = v if prima is None else prima
        righe.append([g, o, max(o, v), min(o, v), v])
        prima = v
    if len(righe) < 30:                                 # FRED vuoto: si riparte dal file gia' pubblicato
        try:
            with open(os.path.join(uscita, "d1", sym + ".json")) as fh:
                righe = json.load(fh).get("d") or []
            prima = righe[-1][4] if righe else None
            log.info("tassi FRED %s: riparto dal file pubblicato (%d giorni)", sym, len(righe))
        except (OSError, ValueError):
            righe = []
    ultimo = righe[-1][0] if righe else ""
    nuovi = sorted((g, v) for g, v in nyfed_tassi(sym, leggi_nyfed or leggi_dato).items() if g > ultimo)
    for g, v in nuovi:
        o = v if prima is None else prima
        righe.append([g, o, max(o, v), min(o, v), v])
        prima = v
    if nuovi:
        log.info("tassi %s: %d giorni nuovi dalla Fed di New York (fino al %s)", sym, len(nuovi), nuovi[-1][0])
    righe = righe[-giorni:]
    log.info("tassi FRED %s: %d giorni letti, ultimo %s", sym, len(righe), righe[-1][0] if righe else "-")
    if len(righe) < 30:
        return 0
    cart = os.path.join(uscita, "d1")
    os.makedirs(cart, exist_ok=True)
    with open(os.path.join(cart, sym + ".json"), "w") as fh:
        json.dump({"s": sym, "d": righe}, fh, separators=(",", ":"))
    return len(righe)


FERMO_GIORNI = 10   # oltre questi giorni senza candele nuove un simbolo EOD e' considerato fermo


def candele_eod(sym, uscita, giorni=D1_GIORNI, get=None):
    """Scrive <uscita>/d1/<SIMBOLO>.json dalle candele giornaliere EOD. Restituisce il numero di giorni (0 = niente)."""
    from . import eodhd
    get = get or eodhd.get
    dal = (datetime.now(timezone.utc) - timedelta(days=int(giorni * 1.45))).strftime("%Y-%m-%d")
    js = get("eod/" + sym, {"from": dal})
    righe = []
    for r in js if isinstance(js, list) else []:
        try:
            g, o, h, l, c = str(r["date"])[:10], float(r["open"]), float(r["high"]), float(r["low"]), float(r["close"])
        except (KeyError, TypeError, ValueError):
            continue
        # v9.202 le cripto si scambiano anche il sabato e la domenica: per loro si tengono tutti i giorni
        if c > 0 and (sym.endswith(".CC") or datetime.strptime(g, "%Y-%m-%d").weekday() < 5):
            righe.append([g] + [float(f"{x:.6g}") for x in (o, h, l, c)])
    righe = righe[-giorni:]
    if len(righe) < 30:
        return 0
    # v9.348 SIMBOLO FERMO (revisione dei prezzi dell'11/12/2026): TON-USD.CC, UNI-USD.CC e APT-USD.CC rispondono ma
    #   sono fermi da anni; il file nasceva lo stesso e il simbolo giusto (es. TON11419-USD.CC) non veniva mai provato.
    #   Ultima candela piu' vecchia di FERMO_GIORNI = niente file: chi chiama passa al simbolo successivo.
    if (datetime.now(timezone.utc).date() - datetime.strptime(righe[-1][0], "%Y-%m-%d").date()).days > FERMO_GIORNI:
        log.warning("candele EOD di %s ferme al %s: file non scritto", sym, righe[-1][0])
        # v9.438 il file vecchio di un simbolo fermo (es. TON-USD.CC fermo al 2021) si toglie: non deve restare un
        #   grafico con prezzi di anni fa (la moneta usa il simbolo successivo che risponde)
        vecchio = os.path.join(uscita, "d1", sym + ".json")
        if os.path.exists(vecchio):
            os.remove(vecchio)
            log.warning("candele EOD di %s: tolto il file fermo", sym)
        return 0
    cart = os.path.join(uscita, "d1")
    os.makedirs(cart, exist_ok=True)
    with open(os.path.join(cart, sym + ".json"), "w") as fh:
        json.dump({"s": sym, "d": righe}, fh, separators=(",", ":"))
    return len(righe)


def stagionale_smart(sym, cartella, uscita, oggi=None):
    """v9.617 STAGIONALITA' SEMPLICE (cot_radar/stagionale_curva.py): curva dei prossimi 12 mesi e prossima finestra, per
    10, 15 e 20 anni. Prezzi: la storia lunga del simbolo (dal 2000, gia' ripulita e riproporzionata ai frazionamenti)
    piu' i giorni recenti del giornaliero d1 appena scritto. -> dizionario per la pagina, o None se la storia non basta."""
    try:
        with open(os.path.join(uscita, "d1", sym + ".json")) as fh:
            recenti = (json.load(fh) or {}).get("d") or []
    except (OSError, ValueError):
        recenti = []
    pts = stagionale_curva.serie(storia_lunga(sym, cartella), recenti, sym)
    if not pts:
        return None
    oggi = oggi or datetime.now(ROMA).date()
    # UNA VOLTA AL GIORNO: il giro degli orari parte 3 volte al giorno (02:17, 13:43, 18:11 UTC), ma il risultato cambia
    # solo quando cambia il giorno o arriva una chiusura nuova. Se il file gia' scritto e' di oggi con gli stessi prezzi
    # si riusa: nessun calcolo in piu', nessuna chiamata di rete (qui si leggono solo file gia' scaricati dal giro).
    try:
        with open(os.path.join(uscita, sym.replace("/", "_") + ".json")) as fh:
            prima = (json.load(fh) or {}).get("smart")
        if (isinstance(prima, dict) and prima.get("oggi") == oggi.isoformat() and prima.get("al") == pts[-1][0]
                and prima.get("v") == stagionale_curva.VERSIONE):
            return prima
    except (OSError, ValueError):
        pass
    ris = stagionale_curva.analizza(pts, oggi)
    if not ris["anni"]:
        return None
    ris["al"], ris["v"] = pts[-1][0], stagionale_curva.VERSIONE
    return ris


def calcola(cartella, uscita):
    """Calcola tutti i simboli scaricati e scrive <uscita>/<simbolo>.json + indice.json. Controlla l'ora legale."""
    problemi = controlla_ora_legale()
    if problemi:
        log.critical("stagionalita' oraria: ORA LEGALE DI ROMA NON CORRISPONDE (%s): calcolo sospeso",
                     "; ".join(problemi))
        return None
    os.makedirs(uscita, exist_ok=True)
    indice = []
    salti = {}                                          # v9.801 ore interrotte alla fonte negli indici europei: ricostruite e salti rimasti (sorveglianza.py)
    n_smart = 0                                         # v9.617 strumenti con la Stagionalita' semplice in questo giro
    righe_imp = []
    try:                                                # v8.87 date nuove dei dati USA da ALFRED (una volta, in cache)
        impatto.perche.annunci(tutte=True, rete=True)
    except Exception as e:                              # noqa: BLE001 - mai bloccante
        log.warning("annunci per l'impatto delle notizie non letti (%s)", e)
    # v9.107c le candele EOD di oro/argento (SOLO_EOD) ora le scrive orari.main, il passo che ha la chiave EODHD
    for sym, fase, _ in orari.universo():
        grezze = orari.leggi(orari.nome_file(cartella, sym))
        ore = orari.utc_vero(sym, grezze)               # v7.65 forex vecchio: da ora di New York a UTC
        try:                                            # v9.801 ore sbagliate alla fonte: quante ne restano dopo la ricostruzione (mai bloccante)
            via = orari.piatte(sym, grezze)
            r = {"piatte": len(via), "mese": orari.ultimo_mese_piatto(sym, grezze, via)} if via else {}
            if sym in orari.CONTINUI:
                r.update(orari.ora_tronca(sym, grezze)[1])
            if r:
                salti[sym] = r
        except Exception as e:                          # noqa: BLE001
            log.warning("controllo delle ore di %s non riuscito (%s)", sym, type(e).__name__)
        try:                                            # v8.75 candele per la scheda Live (mai bloccante)
            extra = ultimi_eod(sym, cartella)
            rettifica_frazionamenti(sym, ore, extra)    # v9.438 storico riproporzionato ai frazionamenti (ETF USA)
            candele_mensili(sym, ore, uscita)
            candele_giornaliere(sym, ore, uscita, extra=extra, cartella=cartella)   # v8.84 grafico giornaliero (+ v9.145 riserva EOD, v9.438 Yahoo)
            candele_lunghe(sym, uscita, cartella)       # v9.479 storia lunga (dal 2000, Bitcoin dal 2010) in un file a parte
        except (OSError, ValueError) as e:
            log.warning("candele orarie mensili di %s non scritte (%s)", sym, e)
        try:                                            # v8.86 impatto delle notizie macro (mai bloccante)
            righe_imp.append(impatto.prepara(sym, nome(sym), ore))
        except Exception as e:                          # noqa: BLE001 - un simbolo storto non ferma gli altri
            log.warning("impatto delle notizie di %s non calcolato (%s)", sym, e)
        # v7.64 REGOLA DEI 10 ANNI (scelta di Ya): una tabella si mostra solo con almeno 10 anni di storico.
        #  - candele orarie EODHD >= 10 anni -> tutte le viste (Orario compreso);
        #  - meno di 10 anni ma Yahoo ha >= 10 anni di chiusure giornaliere -> solo Giornaliero, Settimanale, Mensile;
        #  - altrimenti lo strumento non compare.
        anni_ore = (max(ore) - min(ore)) / (365.25 * 86400) if ore else 0
        ch = yahoo_chiusure(YAHOO_GIORNO[sym], cartella) if sym in YAHOO_GIORNO else {}
        anni_g = ((datetime.strptime(max(ch), "%Y-%m-%d") - datetime.strptime(min(ch), "%Y-%m-%d")).days / 365.25
                  if ch else 0)
        con_ore = anni_ore >= MIN_ANNI and len(ore) >= 24 * 200
        if not con_ore and anni_g < MIN_ANNI:
            continue
        out = {"s": sym, "n": nome(sym), "f": fase}
        if con_ore:
            out.update(calcola_simbolo(ore))
            if sym.endswith(".FOREX"):                  # v7.65 chiusura di New York: mai "affidabile" (vedi ORE_CHIUSURA_NY)
                for tab in out["ora"].values():
                    for h in ORE_CHIUSURA_NY:
                        if tab.get(h):
                            tab[h][7] = False
            out["dal"] = datetime.fromtimestamp(min(ore), ROMA).date().isoformat()
            out["al"] = datetime.fromtimestamp(max(ore), ROMA).date().isoformat()
            try:                                        # v9.641 ore per settimana dell'anno, in un file a parte (mai bloccante):
                os.makedirs(os.path.join(uscita, "oresett"), exist_ok=True)   #   la scheda lo scarica solo aprendo "Ore"
                with open(os.path.join(uscita, "oresett", sym.replace("/", "_") + ".json"), "w") as fh:
                    json.dump({"s": sym, "dal": out["dal"], "al": out["al"], **ore_per_settimana(ore)}, fh, separators=(",", ":"))
            except Exception as e:                      # noqa: BLE001 - un simbolo storto non ferma gli altri
                log.warning("ore per settimana di %s non scritte (%s: %s)", sym, type(e).__name__, e)
        else:
            out["solo_giorni"] = True                   # la pagina nasconde l'Orario e la casella della fascia oraria
        if anni_g >= MIN_ANNI:                          # Giornaliero, Settimanale e Mensile da Yahoo (storia piu' lunga)
            out.update(calcola_giorni(ch))
            out["dal_g"], out["al_g"] = min(ch), max(ch)
            if not con_ore:
                out["dal"], out["al"] = out["dal_g"], out["al_g"]
        try:                                            # v9.617 Stagionalita' semplice (mai bloccante)
            smart = stagionale_smart(sym, cartella, uscita)
            if smart:
                out["smart"] = smart
                n_smart += 1
        except Exception as e:                          # noqa: BLE001 - un simbolo storto non ferma gli altri
            log.warning("stagionalita' semplice di %s non calcolata (%s: %s)", sym, type(e).__name__, e)
        with open(os.path.join(uscita, sym.replace("/", "_") + ".json"), "w") as fh:
            json.dump(out, fh, separators=(",", ":"))
        indice.append({k: out[k] for k in ("s", "n", "f", "dal", "al")} | ({"solo_giorni": True} if not con_ore else {}))
    with open(os.path.join(uscita, "indice.json"), "w") as fh:
        # v9.617 "smart": quanti strumenti hanno la Stagionalita' semplice e di che giorno (lo legge la sorveglianza)
        json.dump({"agg": datetime.now(ROMA).strftime("%Y-%m-%d %H:%M"), "fuso": "Europe/Rome",
                   "smart": {"n": n_smart, "oggi": datetime.now(ROMA).date().isoformat()},
                   "salti": salti, "simboli": indice}, fh, separators=(",", ":"))
    log.info("stagionalita' semplice: %d strumenti su %d", n_smart, len(indice))
    try:
        impatto.chiudi(righe_imp, uscita)
    except Exception as e:                              # noqa: BLE001 - mai bloccante
        log.warning("indice dell'impatto delle notizie non scritto (%s)", e)
    log.info("stagionalita' oraria: %d strumenti calcolati", len(indice))
    return indice


if __name__ == "__main__":
    from .log import setup                              # messaggi a schermo (log di GitHub Actions)
    setup()
    fatto = calcola(sys.argv[1], sys.argv[2]) is not None
    try:                                                # v9.724 una volta al mese si rifa' lo studio degli indicatori (studio_mese.py): mai bloccante
        from . import studio_mese
        studio_mese.aggiorna(sys.argv[1])
    except Exception as e:                              # noqa: BLE001
        log.warning("studio del mese non partito (%s: %s)", type(e).__name__, str(e)[:120])
    sys.exit(0 if fatto else 2)                         # 2 = ora legale sbagliata -> job fallito

# -*- coding: utf-8 -*-
"""
pagina.py - trasforma i risultati in UNA pagina HTML autonoma (si apre anche senza internet).

La grafica sta nella cartella web/:
  web/index.html  struttura della pagina (con i segnaposto {{CSS}} e {{JS}})
  web/stile.css   aspetto (colori, spazi, versione telefono, tema scuro)
  web/js/*.js     disegnano tabelle, schede e grafici a partire dai dati (un file per scheda)
Qui li uniamo in un solo file e ci inseriamo i dati in formato JSON (variabile D nel JavaScript).

DEBUG: nel browser premi F12 -> scheda "Console" e scrivi  D  per vedere tutti i dati della pagina.
"""
import json
import math
import os
import re
import traceback
from datetime import datetime, timezone

from .analisi import analyse
from .calendario import sources_status
from . import leggero
from . import __version__
from .config import (ARCHIVI_COT, ASSETS, DIVERGENCE_MIN, MACRO_WEIGHT, NORMAL, REG_WEEKS, SECTORS, STRONG,
                     FEEDBACK_CHIAVE, STATISTICHE_ID, TELEGRAM_CANALE, TV_PAIRS, TV_SYMBOLS, WEB_DIR, WEIGHTS)
from .controlli import controlla
from .cot import cot_series
from .fonti import get_cftc_tutto, get_fred, load_all, recupera_archivio, recupera_cot, scarica_archivio
from .log import log, raccoglitore
from .mercato import fed_liquidity
from . import agenda, backtest, carry, correlazioni, costo_vita, notizie, onchain, portafogli, registro, ritracciamenti, stagionalita, storico, tattica, volatilita
from .admin import pubblico


def clean(o):
    """JSON non accetta NaN/Infinito: li trasformiamo in null, altrimenti il JavaScript si rompe."""
    if isinstance(o, float):
        return None if (math.isnan(o) or math.isinf(o)) else o
    if isinstance(o, dict):
        return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    return o


LINGUA_FILE = re.compile(r"00[a-z]_lingua\.js")
LINGUA_INI, LINGUA_FIN = "/*EB_LINGUA_INIZIO*/", "/*EB_LINGUA_FINE*/"
APP_TAG = '<script id="ebapp" type="text/plain">'


def separa_lingua(page):
    """v9.638 PAGINA PIU' LEGGERA PER CHI USA L'ITALIANO (solo sito; vedi web/lingua_base.js).
    Toglie dalla pagina il dizionario inglese (tra LINGUA_INI e LINGUA_FIN), al suo posto mette web/lingua_base.js e
    scrive sul tag del terminale dove scaricare il dizionario (data-diz="lingua_en.js?v=<impronta>").
    -> (pagina, dizionario): main.py salva il dizionario accanto alla pagina come lingua_en.js.
    Se i segni non ci sono, o qualcosa non torna, restituisce (page, None): la pagina resta com'e' (dizionario dentro)."""
    import hashlib
    a, b = page.find(LINGUA_INI), page.find(LINGUA_FIN)
    if a < 0 or b < a or page.count(LINGUA_INI) != 1 or page.count(LINGUA_FIN) != 1 or page.count(APP_TAG) != 1:
        log.warning("lingua: segni del dizionario non trovati, il dizionario resta dentro la pagina")
        return page, None
    diz = page[a + len(LINGUA_INI):b]
    if "const EB_EN=" not in diz:
        log.warning("lingua: tra i segni non c'e' il dizionario, pagina lasciata com'e'")
        return page, None
    with open(os.path.join(WEB_DIR, "lingua_base.js"), encoding="utf-8") as f:
        base = f.read()
    if os.environ.get("EB_COMMENTI") != "1":
        base = leggero.senza_commenti_js(base, "lingua_base.js")
    imp = hashlib.sha1(diz.encode("utf-8")).hexdigest()[:10]
    nuova = (page[:a + len(LINGUA_INI)] + base + page[b:]).replace(APP_TAG, APP_TAG[:-1] + f' data-diz="lingua_en.js?v={imp}">', 1)
    log.info("lingua: dizionario inglese fuori dalla pagina (%d KB), pagina da %d a %d KB", len(diz) // 1024, len(page) // 1024, len(nuova) // 1024)
    return nuova, diz


def template():
    """Legge i tre file di web/ e li unisce."""
    def read(name):
        with open(os.path.join(WEB_DIR, name), encoding="utf-8") as f:
            return f.read()
    # CODICE DELLA PAGINA: un file per scheda in web/js/, uniti in ordine di nome (01_base.js per primo: aiuti comuni,
    # protezione anti-crollo; poi una scheda per file). Lo script finale e' uno solo, come prima: le variabili
    # globali definite in 01_base.js valgono per tutti. Per aggiungere una scheda: nuovo file con il numero giusto.
    # v9.621 PAGINA PIU' LEGGERA (leggero.py): i commenti restano nel progetto e non viaggiano verso l'utente (circa
    #   580 KB in meno, 177 compressi). Un file alla volta: se un file non si lascia leggere in modo sicuro resta com'e'.
    #   Per vedere la pagina CON i commenti (debug): variabile d'ambiente EB_COMMENTI=1.
    con_commenti = os.environ.get("EB_COMMENTI") == "1"
    js_file = lambda f: read(os.path.join("js", f)) if con_commenti else leggero.senza_commenti_js(read(os.path.join("js", f)), f)
    # v9.638 i file della lingua (00a-00t_lingua.js: il dizionario inglese) stanno tra due segni: sul sito separa_lingua()
    #   li sposta in un file a parte, scaricato solo da chi usa l'inglese. Qui restano dentro la pagina (PC, prove).
    nomi = [f for f in sorted(os.listdir(os.path.join(WEB_DIR, "js"))) if f.endswith(".js")]
    lingua = [f for f in nomi if LINGUA_FILE.fullmatch(f)]
    assert lingua and nomi[:len(lingua)] == lingua, "i file della lingua devono essere i primi della pagina"
    js = (LINGUA_INI + "".join(js_file(f) for f in lingua) + LINGUA_FIN + "".join(js_file(f) for f in nomi[len(lingua):]))
    css = read("stile.css") if con_commenti else leggero.senza_commenti_css(read("stile.css"))
    return read("index.html").replace("{{CSS}}", css).replace("{{JS}}", js) \
        .replace("{{TELEGRAM}}", TELEGRAM_CANALE).replace("{{STATISTICHE}}", statistiche()) \
        .replace("__FEEDBACK_KEY__", "".join(c for c in (os.environ.get("WEB3FORMS_KEY") or FEEDBACK_CHIAVE)
                                             if c.isalnum() or c == "-"))


def statistiche():
    """Codice delle statistiche anonime (web/statistiche.js) con il Website ID di config.STATISTICHE_ID.
    Usato dal terminale (qui sopra) e dalla landing page (vetrina.py). ID vuoto = statistiche spente."""
    with open(os.path.join(WEB_DIR, "statistiche.js"), encoding="utf-8") as f:
        js = f.read()
    sid = "".join(c for c in STATISTICHE_ID if c.isalnum() or c == "-")     # solo caratteri validi di un ID
    return js.replace("__STAT_ID__", sid)


# Dati dell'ultima dashboard creata, per la landing page (vetrina.py): segnali e numeri VERI, mai inventati.
ULTIMI = {}


def neutri7(reg, adesso, giorni=7):
    """v8.66 TORNATI NEUTRI (idea di Ya, 22/11/2026): posizionamenti chiusi negli ultimi 7 giorni perche' tornati
    NEUTRI (non le inversioni), presi dal registro live: sono gli stessi che il canale Telegram annuncia come
    "chiuso il posizionamento ... torna neutro". La Dashboard li mostra in una riga compatta in fondo a ogni famiglia,
    con il perche' (calcolato nella pagina dai dati di oggi). Uno per strumento, il piu' recente."""
    if not reg or not reg.get("chiusi"):
        return []
    from datetime import timedelta
    limite = (adesso - timedelta(days=giorni)).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out, visti = [], set()
    for r in reg["chiusi"]:                                   # gia' ordinati dal piu' recente
        c = r.get("chiuso") or {}
        if c.get("motivo") != "neutro" or (c.get("quando") or "") < limite or r.get("iniziale") or r["strumento"] in visti:
            continue
        visti.add(r["strumento"])
        out.append({"s": r["strumento"], "prima": r.get("etichetta"), "q": c["quando"], "dal": r.get("generato")})
    return out


def build(data_source=load_all, demo=False, sito=False):
    """Scarica (o riceve) i dati, calcola tutto e restituisce (html, stato).
    data_source si puo' sostituire: la modalita' --demo passa dati finti invece di scaricarli.
    stato = riepilogo dell'esecuzione (fonti, avvisi, errori): finisce nella scheda "Registro" e in stato.json.
    sito=True: e' l'aggiornamento ufficiale del sito, l'unico che scrive il registro live dei segnali."""
    t0 = datetime.now()
    t0_utc = datetime.now(timezone.utc)
    cache, status, errors = data_source()
    fred = cache.get("fred", {}).get("data", {}) or {}
    ecb = cache.get("ecb", {}).get("data", {}) or {}
    assets, pairs, corr, market = analyse(cache["cot"]["data"], fred, ecb)
    if not assets:
        raise RuntimeError("nessun dato COT utilizzabile")
    # v9.07 SEGNALI SOLO AL REPORT COT (fotografia.py): sul sito ufficiale etichette e punteggi restano quelli del
    # giorno di uscita del report fino al report successivo (la parte macro giornaliera non fa nascere segnali)
    if sito and not demo:
        try:
            from . import fotografia
            cot_f = max((a.get("date") or "" for a in assets.values()), default="") or None
            fotografia.applica(assets, pairs, cot_f, status, t0_utc.strftime("%Y-%m-%dT%H:%MZ"))
        except Exception:
            log.warning("fotografia dei segnali COT non applicata:\n%s", traceback.format_exc())
    # la liquidita' Fed e' un "extra": se fallisce la dashboard si crea lo stesso (scheda Mutui tolta in v6.35)
    mort = None
    try:
        fed = fed_liquidity(fred)
    except Exception:
        log.warning("liquidita' Fed non calcolata:\n%s", traceback.format_exc())
        fed = None
    # AGENDA delle notizie (agenda.py): calendario automatico + reazione del mercato + segnali esposti.
    # Isolata: se fallisce il motore notizie usa il suo calendario di riserva e mancano solo gli avvisi Telegram.
    agenda_out = None
    if not demo:
        try:
            agenda_out = agenda.costruisci(fred, ecb, pairs)
            log.info("agenda notizie: %d eventi (fonte %s)", len(agenda_out["eventi"]), agenda_out["fonte"])
            # SCENARI (scenari.py, v6.73): lettura, dato precedente e reazione tipica di ogni tipo di evento
            try:
                from . import scenari
                agenda_out["scenari"] = scenari.calcola(fred)
            except Exception:
                log.warning("scenari degli eventi non calcolati:\n%s", traceback.format_exc())
        except Exception:
            log.warning("agenda notizie non costruita:\n%s", traceback.format_exc())
    try:                              # motore notizie (vedi notizie.py): se fallisce mancano solo le righe "Notizie"
        news = notizie.motore(fred, ecb, calendario=agenda.calendario_motore(agenda_out))
        notizie.applica(pairs, assets, news)
    except Exception:
        log.warning("motore notizie non calcolato:\n%s", traceback.format_exc())
        news = {"prossimi": [], "valute": {}}
    # STAGIONALITA' (vedi storico.py e stagionalita.py). Isolata: se qualcosa va storto mancano solo
    # i riquadri "Stagionalita'", il resto della dashboard non cambia.
    rie_storico, stag, stag_meta, archivio = None, {}, None, {}
    try:
        if demo:
            from .demo import storico_demo
            archivio = storico_demo()
        else:
            archivio, rie_storico = storico.aggiorna(fred, scarica=get_fred,
                                                     fred_giu=status.get("fred") == "manutenzione")
        serie = cot_series(cache["cot"]["data"])
        hist = {a[0]: serie[a[1]] for a in ASSETS if a[1] in serie and a[0] in assets}
        # partenza = venerdi' di uscita del COT in uso: la stagionalita' segue il ciclo settimanale del segnale
        stag, stag_meta = stagionalita.calcola(hist, storico.prezzi_usd(archivio), pairs, assets,
                                               oggi=stagionalita.ancora_cot(assets))
        log.info("stagionalita': %d strumenti/coppie, peso dal backtest %s", len(stag), stag_meta.get("peso"))
    except Exception:
        log.warning("stagionalita' non calcolata:\n%s", traceback.format_exc())
    # VERIFICA DEI SEGNALI (vedi motore.py): registro live (registro.py) e backtest simulato (backtest.py).
    # Isolati come il resto: se falliscono manca solo la scheda "Backtest storico", la dashboard non cambia.
    prezzi = storico.prezzi_usd(archivio) if archivio else {}
    reg = bt = rie_cot = None
    righe_cot = None
    try:
        cot_data = max((a.get("date") or "" for a in assets.values()), default="") or None
        # v6.75: ponte Yahoo sui cambi (solo sul sito vero): FRED li pubblica una volta a settimana
        prezzi_reg, prov = (registro.ponte_yahoo(prezzi, t0_utc.date().isoformat()) if sito and not demo
                            else (prezzi, {}))
        reg = registro.aggiorna(pairs, assets, prezzi_reg, status, t0_utc, cot_data,
                                scrivi=sito and not demo, prov=prov)
    except Exception:
        log.error("registro segnali non calcolato:\n%s", traceback.format_exc())
    try:
        righe_cot, rie_cot = (cache["cot"]["data"], {"stato": "demo"}) if demo else \
            storico.aggiorna_cot(cache["cot"]["data"], scarica=get_cftc_tutto, recupera=recupera_cot)
        bt = backtest.calcola(righe_cot, prezzi, con_eventi=demo) if prezzi else None
        if demo and bt:
            from datetime import date, timedelta
            bt["inizio_demo"] = (date.fromisoformat(bt["al"]) - timedelta(days=90)).isoformat()
        if demo and bt:              # DEMO: registro finto con gli ultimi 3 mesi simulati, per vedere la scheda
            ev = [e for e in bt.pop("_eventi") if (e.get("quando") or e["generato"]) >= bt["inizio_demo"]]
            reg = registro.vista(registro.concatena(ev, registro.ZERO, 0),
                                 registro.strumenti(pairs, assets, prezzi), True, True)
    except Exception:
        log.warning("backtest non calcolato:\n%s", traceback.format_exc())
    # v8.71 COMPORTAMENTO COT (comportamento.py): al posto del Backtest simulato nella scheda Live. Isolato: se non
    # riesce manca solo quella vista. Stessi dati del backtest (archivio COT + prezzi), pochi secondi.
    cmp_pag = None
    try:
        if righe_cot and prezzi:
            from . import comportamento
            mstor = None
            try:                      # v9.473 fasce = punteggio finale (COT + Mercato), settimana per settimana
                import time as _t
                from datetime import date as _d, timedelta as _td
                from .mercato import punteggi_storici
                t_m, dal = _t.time(), (_d.today() - _td(days=comportamento.BANDE_GIORNI + 400)).isoformat()
                mar = sorted({x["date"] for s_ in cot_series(righe_cot).values() for x in s_ if x["date"] >= dal})
                mstor = punteggi_storici(fred, ecb, mar)
                log.info("fasce COT: punteggio Mercato storico su %d settimane in %.1f s", len(mstor), _t.time() - t_m)
            except Exception:
                log.warning("punteggio Mercato storico non calcolato, fasce sul solo COT:\n%s", traceback.format_exc())
            cmp_pag = comportamento.calcola(righe_cot, prezzi, mstor)
    except Exception:
        log.warning("comportamento COT non calcolato:\n%s", traceback.format_exc())
    # v8.72 TEST IN AVANTI contro gli speculatori su 5 mercati (prova_contro.py): solo nel registro admin cifrato,
    # mai nella pagina dei clienti. Scrive (dopo la pubblicazione) solo sul sito vero.
    pc_pag = None
    try:
        if righe_cot and prezzi and not demo:
            from . import prova_contro
            pc_pag = prova_contro.aggiorna(righe_cot, prezzi, status, t0_utc, scrivi=sito)
    except Exception:
        log.warning("test in avanti contro non calcolato:\n%s", traceback.format_exc())
    # ARCHIVI COT EXTRA (combined, TFF, Disaggregated): solo per il confronto nel backtest (confronto.py),
    # non cambiano nulla nella pagina. Ognuno isolato: se uno non arriva, gli altri e il sito vanno avanti.
    rie_extra, righe_extra = {}, {}
    if not demo:
        for nome in ARCHIVI_COT:
            try:
                righe_extra[nome], rie_extra[nome] = storico.aggiorna_extra(nome, scarica_archivio(nome), recupera=recupera_archivio(nome))
            except Exception:
                log.warning("archivio %s non aggiornato:\n%s", nome, traceback.format_exc())
                rie_extra[nome] = {"stato": "errore"}
    # CARRY TRADE (carry.py, v6.61): tassi d'interesse delle valute in un archivio a parte (storico/tassi.json),
    # carry di ogni coppia (colonna della tabella Forex) e studio storico (scheda Backtest storico -> Carry).
    # Isolato: se FRED non da' i tassi manca solo il carry, il resto del sito non cambia.
    carry_pag = carry_st = None
    try:
        carry_pag, carry_st = carry.calcola(pairs, prezzi, righe_cot, scarica=None if demo else get_fred)
    except Exception:
        log.warning("carry non calcolato:\n%s", traceback.format_exc())
    # v7.94 BUSSOLA MACRO DI BITCOIN (btc_macro.py): tre fattori macro, punteggio, storia e correlazioni, ricalcolati
    # a ogni giro da EODHD + FRED. Isolata: se le fonti non rispondono resta l'ultimo calcolo valido (storico/btc_macro.json).
    btcmacro = btcsent = None
    if not demo:
        try:
            from . import btc_macro
            btcmacro = btc_macro.per_pagina()
        except Exception:
            log.warning("bussola BTC non calcolata:\n%s", traceback.format_exc())
        try:                                           # termometro del sentiment (pubblico, solo contesto)
            from . import btc_macro
            btcsent = btc_macro.sentimento_per_pagina()
        except Exception:
            log.warning("termometro BTC non calcolato:\n%s", traceback.format_exc())
    # v9.398 CICLO ON-CHAIN + HALVING (onchain.py, scheda Crypto, pubblico): isolato, con paracadute sull'ultimo calcolo
    #   valido (storico/onchain.json). Le anomalie vanno in stato.json -> sorveglianza -> email al fondatore.
    oc = None
    if not demo:
        try:
            oc = onchain.per_pagina()
        except Exception:
            log.warning("on-chain non calcolato:\n%s", traceback.format_exc())
    # v8.01 SCHEDA CRYPTO (crypto.py): Bitcoin e le principali altcoin da EODHD. Isolata: se EODHD non risponde
    # resta l'ultimo calcolo valido (storico/crypto.json).
    crypto_pag = None
    if not demo:
        try:
            from . import crypto
            crypto_pag = crypto.per_pagina()
        except Exception:
            log.warning("scheda crypto non calcolata:\n%s", traceback.format_exc())
    # VOLATILITA' di ogni strumento (giorni, settimane, mesi, anni, regime attuale): vedi volatilita.py
    vol = {}
    try:
        vol = volatilita.calcola(pairs, prezzi) if prezzi else {}
    except Exception:
        log.warning("volatilita' non calcolata:\n%s", traceback.format_exc())
    # v6.88 LETTURA TATTICA (regressione, RSI, media a 200, movimento medio): solo informativa, vedi tattica.py
    tat = {}
    try:
        tat = tattica.calcola(pairs, prezzi) if prezzi else {}
        if prezzi:                                   # v6.89: forza delle valute per il riepilogo del grafico
            tat["_forza"] = tattica.forza(prezzi)
    except Exception:
        log.warning("lettura tattica non calcolata:\n%s", traceback.format_exc())
    # PORTAFOGLI MODELLO a rotazione mensile (portafogli.py): conservativo, moderato, aggressivo.
    # Isolati come il resto: se Yahoo o il calcolo falliscono manca solo la scheda "Portafogli".
    port, px, sat = None, None, None
    port_riserva = False                              # v9.159 True = mostrata l'ultima scheda salvata
    try:
        righe = righe_cot or cache["cot"]["data"]
        px = portafogli.prezzi_demo() if demo else portafogli.prezzi()
        # quota "Azioni scelte": satellite.json dal ramo "azioni" (GitHub) o da AZIONI_LOCALE (prova sul PC)
        sat = None
        try:
            from . import satellite
            if os.environ.get("AZIONI_LOCALE"):
                sat = satellite.leggi(os.environ["AZIONI_LOCALE"])
            elif os.environ.get("GITHUB_ACTIONS"):
                sat = satellite.leggi()
        except Exception:
            log.warning("satellite non letto:\n%s", traceback.format_exc())
        if sat is None:
            log.warning("portafogli: dati delle azioni scelte assenti, la loro quota resta in liquidita'")
        pue = {}
        if not demo:                     # v6.91: prezzi in euro degli ETF UCITS per l'acquisto a quote intere
            try:
                pue = portafogli.prezzi_ue()
            except Exception:
                log.warning("prezzi UCITS in euro non disponibili:\n%s", traceback.format_exc())
        port = portafogli.calcola(righe, px, scrivi=sito and not demo, sat=sat, pue=pue)
        if port:
            log.info("portafogli: rotazione del %s, prossima il %s", port["rotazione"], port["prossima"])
    except Exception:
        log.error("portafogli non calcolati:\n%s", traceback.format_exc())
    if port is None and not demo:
        # calcolo fallito o prezzi assenti: resta online l'ultima scheda buona, con l'avviso di manutenzione
        port = portafogli.di_riserva()
        port_riserva = True
        if port:
            log.error("portafogli: mostrata l'ultima scheda salvata (%s) con avviso di manutenzione", port.get("aggiornato"))
    # v9.281 OPPORTUNITA' DELLA DASHBOARD (ritracciamenti.py): regola di Connors sui 23 ETF azionari, livelli per la
    #   prossima chiusura e registro reale. Legge i prezzi appena aggiornati da portafogli.prezzi() (storico/yahoo).
    #   Isolata: se fallisce manca solo la card. Il registro si scrive solo sul sito (mai in demo).
    ritr = None
    if not demo:
        try:
            ritr = ritracciamenti.calcola(scrivi=sito)
            if ritr:
                log.info("opportunita': prezzi al %s, %d ETF in evidenza, vantaggio %s", ritr["al"], len(ritr["etf"]), ritr["stato"])
        except Exception:
            log.error("opportunita' (ritracciamenti) non calcolate:\n%s", traceback.format_exc())
    # v9.286 COSTO DELLA VITA (costo_vita.py, scheda della pagina Mercati, libera per tutti): carburanti MASE, Brent,
    #   bollette (indici Eurostat), gas europeo, fase economica e COT. Isolato: se fallisce manca solo la scheda.
    cv = None
    if not demo:
        try:
            cv = costo_vita.calcola()
            if cv:
                log.info("costo della vita: carburanti al %s, benzina %.3f, gasolio %.3f", cv["carb"]["al"], cv["carb"]["b"]["p"], cv["carb"]["g"]["p"])
        except Exception:
            log.error("costo della vita non calcolato:\n%s", traceback.format_exc())
    # FORECASTER (forecaster.py, v6.65): previsioni e sfidanti registrati PRIMA di ogni mese e verificati dopo.
    # Isolato: se fallisce manca solo la scheda "Forecaster". Scrive nel registro solo sul sito (mai in demo).
    # v7.49 ELIMINATO: lo studio sui mesi 2005-2026 (stesse regole) non ha trovato vantaggi ne' nelle previsioni ne' nelle
    # varianti dei portafogli. Il registro non si aggiorna piu'; codice e registro restano nel repository.
    fore = None
    try:
        if False and px:
            from . import forecaster
            fore = forecaster.calcola(righe_cot or cache["cot"]["data"], px, sat if not demo else None,
                                      scrivi=sito and not demo)
    except Exception:
        log.error("forecaster non calcolato:\n%s", traceback.format_exc())
    # CHI TIENE LE VALUTE (categorie.py, v6.80): banche dealer, hedge fund e asset manager dal report TFF della CFTC.
    # Solo informativo (non entra nei segnali). Isolato: senza archivio TFF il blocco non compare.
    cat_pag = None
    try:
        from . import categorie
        cat_pag = categorie.calcola(righe_extra.get("TFF") if not demo else storico.leggi_extra("TFF"))
    except Exception:
        log.warning("categorie TFF non calcolate:\n%s", traceback.format_exc())
    # PAESI EMERGENTI (paesi.py, v6.72): crescita del PIL secondo il FMI. Isolato; in demo solo la copia salvata.
    paesi_pag = None
    try:
        from . import paesi
        paesi_pag = paesi.carica(scarica=not demo)
        if not demo:      # v7.67 borsa di ogni paese (ETF): prezzi gia' scaricati oggi da portafogli.prezzi()
            paesi_pag = paesi.aggiungi_borse(paesi_pag, lambda t: portafogli._leggi(portafogli.CARTELLA, t))
            paesi_pag = paesi.armonizza(paesi_pag, cv)         # v9.798 una sola inflazione per paese
    except Exception:
        log.error("paesi emergenti non calcolati:\n%s", traceback.format_exc())
    # v7.20-21 QUADRO ECONOMICO (economie.py + quadro.py): fase di 6 economie, solo informativa. Isolato.
    quadro_pag = None
    try:
        from . import economie                      # v7.21: 6 economie (OCSE + BIS + FRED), cache nell'archivio
        quadro_pag = economie.calcola(fred, storico.CARTELLA if os.path.isdir(storico.CARTELLA) else None,
                                      scarica=not demo)
    except Exception:
        log.warning("quadro economico non calcolato:\n%s", traceback.format_exc())
    # v9.96 CURVA DEI TITOLI DI STATO (titoli_stato.py, EODHD .GBOND) nel dettaglio di ogni economia. Isolata.
    from .config import EODHD_COMPLETO               # v9.143 interruttore del piano EODHD (vedi config.py)
    if quadro_pag and sito and not demo and EODHD_COMPLETO:
        try:
            from . import titoli_stato
            cu = titoli_stato.per_quadro(titoli_stato.aggiorna())
            if cu:
                quadro_pag["curve"] = cu
        except Exception:
            log.warning("curva dei titoli di Stato non calcolata:\n%s", traceback.format_exc())
    # v9.803 RENDIMENTI A 10 ANNI di Italia, Germania, Francia, Spagna e USA, medie mensili ufficiali (rendimenti_ue.py): spread BTP-Bund per l'Agente. Isolato.
    try:
        if quadro_pag and os.path.isdir(storico.CARTELLA):
            from . import rendimenti_ue
            lu = rendimenti_ue.calcola(storico.CARTELLA, scarica=not demo)
            if lu:
                quadro_pag["lunghi"] = lu
    except Exception:
        log.warning("rendimenti a 10 anni non calcolati:\n%s", traceback.format_exc())
    # v9.586 AMBIENTE DI MERCATO USA (ambiente.py, al posto di modalita.py): nel dettaglio USA, solo contesto. Isolato.
    try:
        if quadro_pag:
            from . import ambiente
            am = ambiente.calcola(storico.CARTELLA if os.path.isdir(storico.CARTELLA) else None, scarica=not demo)
            if am:
                quadro_pag["ambiente"] = am
    except Exception:
        log.warning("ambiente di mercato non calcolato:\n%s", traceback.format_exc())
    # v9.67 REGISTRO UNICO DEI CAMBI DI STATO (stati.py): ciclo economico, allarme recessione, ambiente, debito, clima,
    # politica dei tassi. Per ognuno: stato, da quando, stato di prima. Isolato: se fallisce mancano solo "prima -> dopo".
    stati_pag = stati_prem = None
    try:
        from . import stati
        stati_pag, stati_prem = stati.aggiorna(
            storico.CARTELLA if (os.path.isdir(storico.CARTELLA) and not demo) else None,
            quadro=quadro_pag, market=market, carry=carry_pag, port=port)
    except Exception:
        log.warning("registro degli stati non aggiornato:\n%s", traceback.format_exc())
    # v8.50 COSTO / GUADAGNO DEL RINNOVO DEI FUTURE sulle materie prime (rinnovo.py): solo informativo. Isolato.
    rinnovo_pag = None
    try:
        from . import rinnovo
        rinnovo_pag = rinnovo.calcola(storico.CARTELLA if os.path.isdir(storico.CARTELLA) else None) or None
    except Exception:
        log.warning("rinnovo dei future non calcolato:\n%s", traceback.format_exc())
    # v8.54 S&P 500 SOTTO LA MEDIA A 200 GIORNI (sconto_sp.py): solo informativo nella scheda S&P 500. Isolato.
    sconto_pag = None
    try:
        from . import sconto_sp
        sconto_pag = sconto_sp.calcola(storico.CARTELLA if os.path.isdir(storico.CARTELLA) else None)
    except Exception:
        log.warning("sconto dell'S&P 500 non calcolato:\n%s", traceback.format_exc())
    # CORRELAZIONI DEI PREZZI (correlazioni.py): stessi prezzi dei portafogli + settori USA e dollaro. Isolate.
    corr_px = None
    try:
        corr_px = correlazioni.calcola(px)
    except Exception:
        log.warning("correlazioni dei prezzi non calcolate:\n%s", traceback.format_exc())
    # punteggio corretto = COT/mercato + notizie + stagionalita' (il punteggio originale resta quello mostrato nell'anello)
    for p in pairs:
        extra = ((p.get("news") or {}).get("adj") or 0) + ((p.get("stag") or {}).get("adj") or 0)
        p["corretto"] = round(p["score"] + extra, 1) if extra else None
    try:
        sources = sources_status(cache, status, errors, assets, mort, fred)
    except Exception:
        log.exception("stato delle fonti non calcolato")
        sources = []
    controlli = controlla(assets, pairs, fred, ecb, mort)        # qualita' dei dati (errori "invisibili")
    if not demo:
        from .controlli import schede as _schede
        controlli += _schede(quadro_pag)                         # v9.71 numeri vuoti nelle schede del Quadro economico
        from .controlli import plausibili as _plausibili
        controlli += _plausibili({"cv": cv, "market": market, "fed": fed, "quadro": quadro_pag})   # v9.695 numeri fuori da ogni intervallo possibile
    if sito and not demo and EODHD_COMPLETO:                    # v9.143 solo col piano completo
        try:                                                     # v9.85 calendario economico EODHD (linee sui grafici)
            from . import calendario_eco
            calendario_eco.aggiorna()
            controlli += [{"livello": "WARNING", "fonte": "Calendario economico", "messaggio": m}
                          for m in calendario_eco.anomalie()]
        except Exception:
            log.warning("calendario economico non aggiornato:\n%s", traceback.format_exc())
    # v9.487 dati della settimana con stima e precedente (Agenda della Dashboard): letti dall'archivio, che dal 02/12/2026
    #   riempiono le fonti pubbliche (calendario_pub.py). Prima stavano dentro il blocco EODHD e dal 02/12 l'elenco era vuoto.
    if sito and not demo and agenda_out is not None:
        try:
            from . import calendario_eco
            agenda_out["settimana"] = calendario_eco.settimana()
            log.info("agenda: %d dati macro della settimana con stima e precedente", len(agenda_out["settimana"]))
            from . import calendario_unico as CU                 # v9.798 pochi dati nel mese = calendario rotto: lo sa solo l'admin
            _ora = datetime.now(timezone.utc)
            _pochi = CU.pochi(CU.completa_macro(calendario_eco.settimana(giorni=CU.GIORNI), _ora), _ora)
            if _pochi:
                controlli.append({"livello": "WARNING", "fonte": "Calendario economico", "messaggio": _pochi})
        except Exception:
            log.warning("dati della settimana non letti:\n%s", traceback.format_exc())
    log.info("Calcolo fatto: %d strumenti, %d coppie, mercato %s", len(assets), len(pairs), "si" if market else "no")

    n_err = raccoglitore.conta("ERROR") + raccoglitore.conta("CRITICAL")
    n_warn = raccoglitore.conta("WARNING")
    stato = {
        "creato": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "durata_s": round((datetime.now() - t0).total_seconds(), 1),
        "esito": "errori" if n_err else ("avvisi" if n_warn else "ok"),
        "errori": n_err, "avvisi": n_warn, "fonti": status,
        "strumenti": len(assets), "coppie": len(pairs), "mercato": bool(market),
        "voci": raccoglitore.voci[-200:],             # ultimi avvisi/errori di questa esecuzione
        # v9.13 data dell'ultimo COT nel sito: la sorveglianza controlla che il report uscito sia arrivato
        "cot_ultimo": max((str(a["date"])[:10] for a in assets.values() if a.get("date")), default=None),
        "controlli": controlli, "demo": demo, "storico": rie_storico, "archivio_cot": rie_cot, "archivi_extra": rie_extra,
        # v9.159 (Ya, 02/12/2026: "il portafoglio deve essere collegato alla spia") ultimo giorno di prezzi dei
        #   portafogli e scheda di riserva: la sorveglianza segnala prezzi fermi anche quando il sito si ricostruisce "ok"
        "port_al": ((((port or {}).get("profili") or [{}])[0].get("corrente") or {}).get("al")),
        "port_riserva": bool(port and port_riserva),
        # v9.281 card Opportunita': data dei prezzi degli ETF e stato del vantaggio statistico (email al fondatore)
        "ritr": ritracciamenti.per_stato(ritr),
        # v9.286 scheda Costo della vita: data dell'ultimo dato di ogni fonte (email al fondatore se si fermano)
        "cv": costo_vita.per_stato(cv),
        # v9.398 scheda on-chain: data del dato, anomalie trovate, ripiego sull'ultimo calcolo valido
        "oc": None if demo else onchain.per_stato(oc),
    }
    # v9.140 PROSSIMA USCITA di ogni notizia per la scheda Notizie: {nome breve: "AAAA-MM-GGTHH:MMZ"} dalle date
    # ufficiali (perche.annunci: USA, BCE e altre banche centrali). Nessuna fonte a pagamento. Se fallisce: {}.
    annunci_pros = {}
    futuri_fred = (agenda_out or {}).pop("_futuri", None) or []   # v9.147 mai nella pagina (vedi agenda.costruisci)
    try:
        from . import perche
        adesso_utc = datetime.now(timezone.utc)
        for t, n, _v in perche.annunci(tutte=True):
            if t > adesso_utc and (n not in annunci_pros or t.strftime("%Y-%m-%dT%H:%MZ") < annunci_pros[n]):
                annunci_pros[n] = t.strftime("%Y-%m-%dT%H:%MZ")
        # v9.147 VENDITE, PPI, PCE, PIL e JOLTS: le date future non sono in perche.annunci (ALFRED da' solo i rilasci
        #   passati): si prendono dal calendario FRED dell'agenda (date ufficiali). PIL: solo la PRIMA stima (gennaio,
        #   aprile, luglio, ottobre dal giorno 20), la stessa misurata dal registro delle Notizie (uscite_usa.pulisci).
        fred_n = {"us-retail-sales": "Vendite USA", "us-ppi": "PPI USA", "us-pce": "PCE USA", "us-gdp": "PIL USA",
                  "us-jolts": "JOLTS USA"}
        adesso_s = adesso_utc.strftime("%Y-%m-%dT%H:%MZ")
        for e in futuri_fred:
            n, u, g = fred_n.get(e.get("codice")), e.get("utc"), e.get("data") or ""
            if not n or not u or u <= adesso_s:
                continue
            if n == "PIL USA" and not (int(g[5:7]) in (1, 4, 7, 10) and int(g[8:10]) >= 20):
                continue
            if n not in annunci_pros or u < annunci_pros[n]:
                annunci_pros[n] = u
    except Exception:
        log.warning("prossime uscite delle notizie non calcolate:\n%s", traceback.format_exc())
    meta = {"now": datetime.now().strftime("%d/%m/%Y %H:%M"), "w": WEIGHTS, "strong": STRONG, "normal": NORMAL,
            "divmin": DIVERGENCE_MIN, "mw": MACRO_WEIGHT, "regw": REG_WEEKS, "demo": demo,
            "version": __version__}
    data = {"meta": meta, "sources": sources,
            "assets": assets, "pairs": pairs, "corr": corr, "corr_px": corr_px, "market": market, "fed": fed,
            "order": [a[0] for a in ASSETS] + ["USD"], "sectors": SECTORS, "stato": pubblico(stato), "admin": "__ADMIN__", "eventi": news["prossimi"], "agenda": agenda_out,
            "stag": stag, "stag_meta": stag_meta, "reg": reg, "bt": bt, "cmp": cmp_pag, "vol": vol, "tat": tat, "port": port, "opp": ritr, "cv": cv, "fore": fore,
            "carry": carry_pag, "carry_st": carry_st, "btcmacro": btcmacro, "btcsent": btcsent, "onchain": onchain.per_sito(oc), "crypto": crypto_pag, "paesi": paesi_pag, "categorie": cat_pag, "economie": quadro_pag, "rinnovo": rinnovo_pag, "sconto_sp": sconto_pag,
            "tv": {k: {"s": v[0], "inv": v[1]} for k, v in TV_SYMBOLS.items()}, "tvp": TV_PAIRS,
            "neutri7": neutri7(reg, t0_utc), "stati": stati_pag, "annunci_pros": annunci_pros, "eodhd_completo": EODHD_COMPLETO}
    # "stato" pubblico = solo esito e fonti; "admin" = segnaposto che main.py sostituisce con il registro
    # completo (cifrato sul sito, in chiaro sul PC). Vedi cot_radar/admin.py
    # JSON compatto (senza spazi dopo virgole e due punti): stessa informazione, pagina piu' leggera
    # SUL SITO registro live + backtest (oltre meta' della pagina) vanno in un file a parte, letto dalla scheda
    # "Backtest storico" solo quando la si apre (web/js/13_verifica.js). main.py lo scrive accanto alla pagina.
    verifica, storia_cot = None, {}
    if sito:
        # v8.71 il backtest simulato non si mostra piu' (sostituito da "Comportamento COT"): fuori dal file, piu' leggero
        data.pop("bt")
        # v9.62 posizione degli speculatori settimana per settimana (3 anni): serve solo al grafico, va nel file a richiesta
        pos = {k: a.pop("pos") for k, a in assets.items() if isinstance(a, dict) and "pos" in a}
        # v9.103 (Ya: COT Index vuoto all'inizio del grafico) il download CFTC del giro copre ~3,3 anni (HISTORY_WEEKS,
        # serve ai punteggi e non si tocca); la posizione per il grafico si prende dall'ARCHIVIO COT (storico/), piu'
        # lungo: cosi' il COT Index (3 anni prima di ogni candela) c'e' dalla prima candela. Mai bloccante.
        try:
            from .analisi import posizioni, storia_lunga
            from .calcoli import una_per_settimana
            from .config import ASSETS as _AS
            # v9.146 niente "from .cot import cot_series" qui: l'import dentro build() rendeva cot_series una variabile
            #   locale e la stagionalita' (riga ~151, prima di qui) falliva con UnboundLocalError dal 29/11. Basta
            #   l'import in cima al file.
            # 1/1/2027: l'archivio tiene TUTTE le date e dal 16/12/2026 i report sono due a settimana. Il COT Index del
            #   grafico (156 righe = 3 anni) e i calcoli dell'agente ("4 settimane") contano le righe come settimane:
            #   qui si tiene una riga per settimana, come nei punteggi.
            lunghe = cot_series(una_per_settimana(storico.leggi_cot())) if os.path.isdir(storico.CARTELLA) else {}
            for k_, code_, *_r in _AS:
                pl = posizioni(lunghe.get(code_) or [])
                if len(pl) > len(pos.get(k_) or []):
                    pos[k_] = pl
                if pos.get(k_):                                # v9.799 i report prima di quelli del file generale
                    st_ = storia_lunga(k_, lunghe.get(code_) or [], pos[k_][0][0])
                    if st_:
                        storia_cot[k_] = st_
            # v9.799 il Dollaro composito usa la posizione dell'indice del dollaro (analisi.py, punto 3), ma restava con i soli
            #   3 anni del download del giro: per questo USD/CHF, EUR/USD e tutte le coppie col dollaro si fermavano al 2023.
            if "USD" in pos and len(pos.get("DXY") or []) > len(pos["USD"] or []):
                pos["USD"] = pos["DXY"]
                if "DXY" in storia_cot:
                    storia_cot["USD"] = storia_cot["DXY"]
        except Exception:
            log.warning("posizioni lunghe del COT non lette:\n%s", traceback.format_exc())
        verifica = clean({"reg": data.pop("reg"), "cmp": data.pop("cmp"), "carry_st": data.pop("carry_st"), "pos": pos,
                          "stati": stati_prem})        # v9.67 stati Premium (politica dei tassi): prima -> dopo
        data["verifica"] = "verifica.json?v=" + datetime.now().strftime("%Y%m%d%H%M")
    # v7.93 DATI PREMIUM (premium.py): sul sito escono cifrati; senza chiave del database resta solo la parte Basic
    blocco = None
    if sito:
        # v9.05 copia ridotta per il riepilogo COT del venerdi' e il briefing del lunedi' (Telegram): la pagina
        # pubblica ha i blocchi COT cifrati, le notifiche leggono questa copia dal ramo "storico" (riepilogo.py)
        from . import riepilogo, registro as _reg
        riepilogo.salva_copia(clean(data), _reg.CARTELLA)
        from . import premium
        data, blocco = premium.pagina(data)
    payload = json.dumps(clean(data), ensure_ascii=False, separators=(",", ":"))
    ULTIMI.clear()
    ULTIMI.update(data=clean({"assets": assets, "pairs": pairs}), bt_dal=(bt or {}).get("dal"), bt_n=(bt or {}).get("n"),
                  demo=demo, verifica=verifica, storia_cot=storia_cot, pc=pc_pag, livelli=clean(ritracciamenti.per_avvisi(ritr)),
                  # v7.69 per le anteprime VERE della landing (vetrina.dentro): gli stessi oggetti della pagina
                  extra={"port": port, "paesi": paesi_pag, "economie": quadro_pag, "market": market, "agenda": agenda_out,
                         "cv": cv})                                  # v9.315 carburanti per la home
    # "</" dentro <script> chiuderebbe il tag per errore: lo "spezziamo" in "<\/"
    return template().replace("{{PREMIUM}}", json.dumps(blocco or {"vuoto": True}) if sito else "null").replace("{{DATA}}", payload.replace("</", "<\\/")), clean(stato)


def error_page(msg):
    """Pagina mostrata quando qualcosa va storto: contiene il testo dell'errore per il debug."""
    return ("<!doctype html><meta charset='utf-8'><title>COT Radar</title>"
            "<body style='font-family:system-ui;padding:48px;max-width:760px;margin:auto;line-height:1.5'>"
            "<h1>COT Radar: non riesco a creare la dashboard</h1><p>Controlla la connessione a internet e riapri il programma. "
            "Se il problema resta, copia il testo qui sotto: indica il file e la riga dell'errore.</p>"
            f"<pre style='background:#f3f3f3;padding:16px;border-radius:8px;white-space:pre-wrap'>{msg}</pre></body>")

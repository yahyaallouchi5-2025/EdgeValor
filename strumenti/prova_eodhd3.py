# -*- coding: utf-8 -*-
"""
prova_eodhd3.py - v9.85 INVENTARIO COMPLETO DEL PIANO EODHD: cosa risponde davvero con la nostra chiave?
Lanciato a mano dal workflow prova-eodhd3.yml (Actions -> Prova EODHD 3). Versioni precedenti conservate:
prova_eodhd3_cal.py (calendario economico, 28/11), prova_eodhd3_opz.py (opzioni), _btc.py, _v725.py.

PERCHE' (Ya, 29/11/2026): "interroga sempre la API key: magari offrono qualcosa nel piano che non sappiamo e siamo
abbonati". Qui si prova OGNI endpoint noto di EODHD (documentazione pubblica) con una richiesta minima e si salva
solo se risponde: cosi' sappiamo tutto quello che il nostro abbonamento include, senza indovinare.

COSA SCRIVE (ramo "prova-eodhd3", file inventario.json): SOLO metadati - codice http, numero di righe, NOMI dei
campi. Del profilo utente solo il TIPO di abbonamento e i limiti di chiamate (mai nome, email o altro).
Nessun prezzo, nessun dato grezzo di terzi. Chiave solo dall'ambiente (EODHD_API_KEY): mai stampata, mai salvata.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

KEY = os.environ.get("EODHD_API_KEY", "")
if not KEY:
    raise SystemExit("manca il secret EODHD_API_KEY")


def get(path, par):
    """(codice http, json o None). Nessun URL nei log: contiene la chiave."""
    q = dict(par, api_token=KEY, fmt="json")
    url = "https://eodhd.com/api/" + path + "?" + urllib.parse.urlencode(q)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "edgevalor/inventario"})
        with urllib.request.urlopen(req, timeout=90) as r:
            raw = r.read()
            try:
                return r.status, json.loads(raw)
            except ValueError:
                return r.status, None
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:
        return type(e).__name__, None


def forma(js):
    """Solo la forma della risposta: tipo, righe, nomi dei campi (mai i valori)."""
    if js is None:
        return None
    if isinstance(js, list):
        r0 = js[0] if js and isinstance(js[0], dict) else {}
        return {"righe": len(js), "campi": sorted(r0)[:40]}
    if isinstance(js, dict):
        out = {"chiavi": sorted(js)[:40]}
        dati = js.get("data")
        if isinstance(dati, list):
            out["righe"] = len(dati)
            if dati and isinstance(dati[0], dict):
                out["campi"] = sorted(dati[0].get("attributes", dati[0]))[:40]
        return out
    return {"tipo": type(js).__name__}


def main():
    oggi = date.today()
    ieri, mese = (oggi - timedelta(days=3)).isoformat(), (oggi - timedelta(days=30)).isoformat()
    avanti = (oggi + timedelta(days=30)).isoformat()
    PROVE = [
        # prezzi e borse
        ("eod", "eod/AAPL.US", {"from": ieri}),
        ("live_ritardato", "real-time/AAPL.US", {}),
        ("us_quote_delayed", "us-quote-delayed", {"s": "AAPL.US"}),
        ("intraday_5m", "intraday/AAPL.US", {"interval": "5m"}),
        ("tick", "ticks", {"s": "AAPL", "limit": "5"}),
        ("bulk_ultimo_giorno", "eod-bulk-last-day/US", {"symbols": "AAPL,MSFT"}),
        ("dividendi", "div/AAPL.US", {"from": "2025-01-01"}),
        ("split", "splits/AAPL.US", {"from": "2015-01-01"}),
        ("borse", "exchanges-list", {}),
        ("simboli_borsa", "exchange-symbol-list/XETRA", {}),
        ("dettagli_borsa", "exchange-details/US", {}),
        ("ricerca", "search/Apple", {"limit": "3"}),
        ("id_mapping", "id-mapping", {"filter[symbol]": "AAPL.US"}),
        ("cap_storica", "historical-market-cap/AAPL.US", {"from": mese}),
        ("tecnici", "technical/AAPL.US", {"function": "sma", "period": "50", "from": mese}),
        ("screener", "screener", {"limit": "3"}),
        # fondamentali
        ("fondamentali_azione", "fundamentals/AAPL.US", {"filter": "General::Code"}),
        ("fondamentali_etf", "fundamentals/SPY.US", {"filter": "ETF_Data::Holdings_Count"}),
        ("fondamentali_indice", "fundamentals/GSPC.INDX", {"filter": "General::Code"}),
        ("bond", "bond-fundamentals/US912828R366", {}),
        ("insider", "insider-transactions", {"code": "AAPL.US", "limit": "3"}),
        # calendari
        ("utili", "calendar/earnings", {"from": oggi.isoformat(), "to": avanti}),
        ("utili_trend", "calendar/trends", {"symbols": "AAPL.US"}),
        ("ipo", "calendar/ipos", {"from": oggi.isoformat(), "to": avanti}),
        ("split_futuri", "calendar/splits", {"from": oggi.isoformat(), "to": avanti}),
        ("dividendi_futuri", "calendar/dividends", {"filter[date_from]": oggi.isoformat(), "filter[date_to]": avanti}),
        ("calendario_economico", "economic-events", {"from": mese, "to": oggi.isoformat(), "limit": "5"}),
        # macro
        ("macro_paese", "macro-indicator/USA", {"indicator": "gdp_current_usd"}),
        ("tassi_titoli_stato", "eod/US10Y.GBOND", {"from": ieri}),
        ("cambi", "eod/EURUSD.FOREX", {"from": ieri}),
        ("cripto", "eod/BTC-USD.CC", {"from": ieri}),
        ("indici_cboe", "cboe/indices", {}),
        ("componenti_indice", "fundamentals/GSPC.INDX", {"filter": "Components"}),
        # notizie e sentiment
        ("notizie", "news", {"s": "AAPL.US", "limit": "3"}),
        ("sentiment", "sentiments", {"s": "AAPL.US", "from": mese}),
        ("parole_chiave", "news-word-weights", {"s": "AAPL.US", "filter[date_from]": mese, "page[limit]": "5"}),
        # marketplace (si paga a parte: qui solo per sapere se e' attivo)
        ("mp_opzioni", "mp/unicornbay/options/eod", {"filter[underlying_symbol]": "SPY", "page[limit]": "2"}),
        ("mp_tick_us", "mp/unicornbay/tickdata/ticks", {"s": "AAPL", "limit": "2"}),
        ("mp_esg", "mp/investverte/esg/AAPL", {}),
        ("mp_praams", "mp/praams/analyse/equity/ticker/AAPL", {}),
        ("mp_indici_sp", "mp/unicornbay/spglobal/list", {}),
        ("logo", "logo/AAPL.US", {}),
    ]
    # v9.102 oro spot per il grafico senza TradingView: giornaliero e orario di XAUUSD/XAUEUR (solo righe, mai valori)
    for sim in ("XAUUSD.FOREX", "XAUEUR.FOREX", "XAGUSD.FOREX"):
        PROVE.append(("oro_d_" + sim, "eod/" + sim, {"from": mese}))
        PROVE.append(("oro_h_" + sim, "intraday/" + sim, {"interval": "1h", "from": str(int(time.time()) - 7 * 86400)}))
    PROVE.append(("oro_future_d", "eod/GC.COMM", {"from": mese}))
    # v9.102 borse senza ETF (Egitto, Costa d'Avorio...): esiste un indice locale su EODHD?
    for nome, sim in (("egitto_egx30", "EGX30.INDX"), ("costa_avorio_brvm", "BRVMCI.INDX"), ("nigeria", "NGSE.INDX"),
                      ("kenya", "NSE20.INDX"), ("marocco", "MASI.INDX"), ("pakistan", "KSE.INDX")):
        PROVE.append(("idx_" + nome, "eod/" + sim, {"from": mese}))
    # v9.96 curva dei titoli di Stato: quali scadenze esistono per paese (solo righe/campi, mai i valori)
    for paese in ("US", "DE", "IT", "FR", "ES", "UK", "JP", "CA", "AU", "CH"):
        for sc in ("3M", "2Y", "5Y", "10Y", "30Y"):
            PROVE.append(("gbond_%s%s" % (paese, sc), "eod/%s%s.GBOND" % (paese, sc), {"from": mese}))
    out = {"quando": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()), "prove": {}}
    c, js = get("user", {})                       # solo tipo di abbonamento e limiti (niente dati personali)
    if isinstance(js, dict):
        out["abbonamento"] = {k: js.get(k) for k in ("subscriptionType", "paymentMethod", "apiRequests",
                                                     "dailyRateLimit", "extraLimit") if k != "paymentMethod"}
    out["abbonamento_http"] = c
    for nome, path, par in PROVE:
        c, js = get(path, par)
        out["prove"][nome] = {"http": c, "ok": c == 200 and js not in (None, [], {}), "forma": forma(js)}
        print(f"{nome:22s} {c}")
        time.sleep(0.5)
    # v9.102 ricerche per nome: solo codice, borsa e tipo dei primi risultati (per trovare il simbolo giusto)
    out["ricerche"] = {}
    for q in ("EGX30", "BRVM", "Egypt", "Ivory", "NGSE", "MASI", "KSE100", "Nairobi"):
        c, js = get("search/" + q, {"limit": "6"})
        out["ricerche"][q] = [[x.get("Code"), x.get("Exchange"), x.get("Type"), str(x.get("Name"))[:40]]
                              for x in (js if isinstance(js, list) else [])][:6]
        time.sleep(0.5)
    json.dump(out, open("inventario.json", "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()

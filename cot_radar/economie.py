# -*- coding: utf-8 -*-
"""
economie.py - v7.21 QUADRO ECONOMICO DI 6 ECONOMIE (Dashboard): USA, Eurozona, Giappone, Regno Unito, Australia,
Canada. Solo CONTESTO, non un segnale operativo (lo studio storico di quadro.py: le fasi non anticipano i mercati).

STESSA REGOLA PER TUTTE (cosi' si confrontano tra loro)
  crescita SU    = indicatore anticipatore OCSE (CLI, "amplitude adjusted") piu' alto di 3 mesi prima
                   (Eurozona: media di Germania, Francia, Italia e Spagna pesata per il PIL)
  inflazione SU  = inflazione annua piu' alta di 6 mesi prima di oltre 0,3 punti, oppure ferma sopra il 3% (BIS; USA
                   da FRED; v9.104, vedi SOGLIA_INFL)
  -> Ripresa (su, giu'), Espansione (su, su), Stagflazione (giu', su), Rallentamento (giu', giu')  [quadro.REGIMI]
     (v9.68: "Rallentamento" si chiamava "Recessione"; la crescita ha una soglia minima, vedi SOGLIA_CLI)
  ALLARME RECESSIONE = regola di Sahm sulla disoccupazione (OCSE; USA da FRED) >= 0,5 punti;
                       per gli USA anche curva 10-2 invertita + spread high yield in salita (quadro.stato)

FONTI (verificate con il workflow "Prova OCSE" il 09/11/2026; API pubbliche, senza chiave)
  OCSE CLI          sdmx.oecd.org  DSD_STES@DF_CLI       ultimi dati ~1 mese fa
  OCSE disoccupaz.  sdmx.oecd.org  DSD_LFS@DF_IALFS_UNE_M (destagionalizzata, 15 anni e piu')
  BIS inflazione    stats.bis.org  WS_LONG_CPI, 771 = variazione annua %   (l'OCSE non pubblica piu' il Giappone)
CACHE: storico/economie.json (salvata nel ramo "storico" dal workflow del sito). Si riscarica se ha piu' di 20 ore;
  se una fonte non risponde restano i dati della volta prima (le serie sono mensili: un giorno di ritardo non conta).

DEBUG: python -c "from cot_radar import economie; help(economie.calcola)"
"""
import re
import csv
import io
import json
import math
import os
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from . import quadro as Q
from .log import log

FILE = "economie.json"
RIFAI_ORE = 20
UA = "EdgeValor/economie (+https://github.com/" + (os.environ.get("GITHUB_REPOSITORY") or "yahyaallouchi5-2025/cot-radar") + ")"
# id, nome, codice OCSE (CLI e disoccupazione), codice BIS (inflazione), valuta (punteggio COT nella Dashboard)
ECONOMIE = [("usa", "USA", "USA", "US", "DXY"), ("eur", "Eurozona", None, "XM", "EUR"),
            ("jpn", "Giappone", "JPN", "JP", "JPY"), ("gbr", "Regno Unito", "GBR", "GB", "GBP"),
            ("aus", "Australia", "AUS", "AU", "AUD"), ("can", "Canada", "CAN", "CA", "CAD")]
# Eurozona = media dei 4 paesi piu' grandi, pesi = quota di PIL (circa, 2025): Germania, Francia, Italia, Spagna
PESI_EUR = {"DEU": 0.39, "FRA": 0.27, "ITA": 0.20, "ESP": 0.14}
# v9.72 (Ya, 28/11/2026) disoccupazione dell'EUROZONA: l'OCSE la pubblica gia' come aggregato "EA" nello stesso file
#       degli altri paesi. Prima mancava: nella scheda Eurozona non c'era il dato e l'allarme (regola di Sahm) non
#       poteva mai accendersi.
UNE_EUR = "EA"
OCSE = "https://sdmx.oecd.org/public/rest/data/"
URL_CLI = OCSE + "OECD.SDD.STES,DSD_STES@DF_CLI,4.1/{paesi}.M.LI...AA...H?startPeriod={dal}&format=csvfile"
URL_UNE = OCSE + "OECD.SDD.TPS,DSD_LFS@DF_IALFS_UNE_M,1.0/all?startPeriod={dal}&format=csvfile"
URL_BIS = "https://stats.bis.org/api/v1/data/WS_LONG_CPI/M.{paesi}.771?startPeriod={dal}&format=csv"
# v9.259 (Ya, 06/12/2026: "pendenza della curva dei titoli di Stato per tutte e 6 le economie") rendimento del titolo di
#   Stato a 10 anni e tasso a 3 mesi dell'OCSE, mensili, pubblicati su FRED (file CSV pubblico, nessuna chiave).
#   Eurozona = Germania (come il Bund). Regno Unito: il 3 mesi su FRED e' fermo a gennaio 2026 -> tasso a breve
#   overnight (IRSTCI01), aggiornato. Pendenza = 10 anni - breve; sotto zero = curva invertita.
URL_FRED_CSV = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={serie}"
TASSI = {"usa": ("IRLTLT01USM156N", "IR3TIB01USM156N"), "eur": ("IRLTLT01DEM156N", "IR3TIB01DEM156N"),
         "jpn": ("IRLTLT01JPM156N", "IR3TIB01JPM156N"), "gbr": ("IRLTLT01GBM156N", "IRSTCI01GBM156N"),
         "aus": ("IRLTLT01AUM156N", "IR3TIB01AUM156N"), "can": ("IRLTLT01CAM156N", "IR3TIB01CAM156N")}


# --------------------------------------------------------------------------- download
def _get(url, timeout=120):
    """Testo della risposta; nuovi tentativi se il server limita le richieste (429) o non risponde."""
    for t in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code != 429 or t == 2:
                raise
        except (urllib.error.URLError, TimeoutError):
            if t == 2:
                raise
        time.sleep(15 * (t + 1))


def _righe(testo):
    return list(csv.DictReader(io.StringIO(testo)))


def scarica_cli(get=_get):
    """{paese OCSE: {'AAAA-MM': valore}} dell'indicatore anticipatore, dal 1960 (serve la storia lunga USA)."""
    paesi = "+".join([e[2] for e in ECONOMIE if e[2]] + list(PESI_EUR))
    out = {}
    for r in _righe(get(URL_CLI.format(paesi=paesi, dal="1960-01"))):
        try:
            out.setdefault(r["REF_AREA"], {})[r["TIME_PERIOD"]] = float(r["OBS_VALUE"])
        except (KeyError, ValueError):
            pass
    return out


def scarica_disoccupazione(get=_get, oggi=None):
    """{paese OCSE: {'AAAA-MM': %}}: tasso destagionalizzato, totale, 15 anni e piu', solo mensile (ultimi 3 anni)."""
    dal = ((oggi or datetime.now(timezone.utc).date()) - timedelta(days=3 * 366)).strftime("%Y-%m")
    voluti, out = {e[2] for e in ECONOMIE if e[2]} | {UNE_EUR}, {}      # v9.72 anche l'Eurozona (aggregato "EA")
    for r in _righe(get(URL_UNE.format(dal=dal))):
        if (r.get("REF_AREA") in voluti and r.get("MEASURE") == "UNE_LF_M" and r.get("ADJUSTMENT") == "Y"
                and r.get("SEX") == "_T" and r.get("AGE") == "Y_GE15" and _MESE.match(r.get("TIME_PERIOD", ""))):
            try:
                out.setdefault(r["REF_AREA"], {})[r["TIME_PERIOD"]] = float(r["OBS_VALUE"])
            except ValueError:
                pass
    return out


def scarica_inflazione(get=_get):
    """{paese BIS: {'AAAA-MM': inflazione annua %}} dal 2000."""
    out = {}
    for r in _righe(get(URL_BIS.format(paesi="+".join(e[3] for e in ECONOMIE), dal="2000-01"))):
        try:
            v = float(r["OBS_VALUE"])
            if math.isfinite(v):                     # v9.71 la BIS scrive "NaN" nei mesi senza dato: non e' un numero
                out.setdefault(r["REF_AREA"], {})[r["TIME_PERIOD"]] = v
        except (KeyError, ValueError):
            pass
    return out


# --------------------------------------------------------------------------- v9.372 INFLAZIONE DAGLI ISTITUTI UFFICIALI
# (Ya, 12/12/2026: "aggiungi delle fonti, Eurostat eccetera: dobbiamo avere dati affidabili")
# La BIS raccoglie i dati degli istituti nazionali ma li pubblica dopo: l'Eurozona era un mese indietro e l'Australia
# aveva lo stesso valore trimestrale ripetuto su tre mesi (3,9% "ferma" mentre il dato mensile vero era salito al 4,9%).
# Qui si legge l'inflazione annua direttamente da chi la calcola. Verifica del 12/12/2026 sui mesi in comune con la BIS:
#   Eurozona (Eurostat, HICP)        differenza mediana 0,03 punti su 142 mesi, e ha un mese in piu' (stima flash)
#   Regno Unito (ONS, CPI)           0,04 su 322 mesi
#   Canada (Statistics Canada, CPI)  0,02 su 148 mesi (variazione annua calcolata dall'indice)
#   Australia (ABS, CPI mensile)     serie mensile vera, dal 2025-04: per i mesi prima resta la BIS
# USA: gia' da FRED (calcola). Giappone: resta la BIS (l'istituto giapponese chiede una chiave).
# REGOLA DI SICUREZZA (unisci_inflazione): il dato ufficiale sostituisce quello BIS mese per mese SOLO se sui mesi in
# comune le due serie raccontano la stessa cosa (differenza mediana entro la tolleranza); altrimenti resta la BIS e lo
# si scrive nel log. Ogni fonte e' isolata: se una cade, le altre e la BIS restano.
URL_EUROSTAT = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ei_cphi_m"
                "?format=JSON&geo=EA&indic=TOTAL&unit=RT12&sinceTimePeriod={dal}")
URL_ONS = "https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7g7/mm23/data"
URL_STATCAN = "https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods"
VETTORE_CPI_CANADA = 41690973          # indice dei prezzi al consumo, tutte le voci, Canada (2002=100)
URL_ABS = "https://data.api.abs.gov.au/rest/data/ABS,CPI,2.0.0/3.10001.10.50.M?format=jsondata"
MESI_ONS = {"JAN": "01", "FEB": "02", "MAR": "03", "APR": "04", "MAY": "05", "JUN": "06", "JUL": "07", "AUG": "08",
            "SEP": "09", "OCT": "10", "NOV": "11", "DEC": "12"}
# codice BIS dell'economia -> tolleranza (punti) della differenza mediana con la BIS. Australia piu' larga: la BIS ha
# il dato trimestrale ripetuto, quindi i mesi non possono coincidere.
TOLLERANZA_INFL = {"XM": 0.3, "GB": 0.3, "CA": 0.3, "AU": 0.8, "JP": 0.3}
# v9.373 GIAPPONE: istituto di statistica (e-Stat), indice dei prezzi al consumo base 2025, tutte le voci, tutto il
#   Giappone, variazione sull'anno. Serve la chiave ESTAT_APP_ID (Secret di GitHub, creata da Ya il 13/12/2026): senza
#   chiave la fonte si salta e resta la BIS. Verifica del 13/12/2026: settembre 2,1% come la BIS, e ha gia' ottobre.
#   La tabella con base 2020 (0003427113) da' valori di 0,1 punti piu' alti: e' la serie vecchia, non si usa.
URL_ESTAT = "https://api.e-stat.go.jp/rest/3.0/app/json/getStatsData"
ESTAT_PREZZI = {"statsDataId": "0004052037", "cdTab": "3", "cdCat01": "0001", "cdArea": "00000"}
RIPROVA_UFF_ORE = 1                    # una fonte ufficiale mancante nella cache si riprova al massimo una volta l'ora
MESI_CONFRONTO = 24                    # mesi in comune (i piu' recenti) usati per il confronto
MIN_COMUNI = 6                         # sotto questo numero di mesi in comune il confronto non e' possibile
INFL_PLAUSIBILE = (-5.0, 30.0)         # fuori da qui e' un errore della fonte, non un dato


def _post(url, corpo, timeout=120):
    req = urllib.request.Request(url, data=json.dumps(corpo).encode(),
                                 headers={"User-Agent": UA, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def _eurostat(get):
    j = json.loads(get(URL_EUROSTAT.format(dal="2015-01")))
    mesi = {v: k for k, v in j["dimension"]["time"]["category"]["index"].items()}
    return {mesi[int(k)]: float(v) for k, v in j["value"].items() if v is not None}


def _ons(get):
    out = {}
    for x in json.loads(get(URL_ONS)).get("months") or []:
        p = str(x.get("date", "")).split()
        if len(p) == 2 and p[1].upper() in MESI_ONS and x.get("value") not in ("", None):
            out[p[0] + "-" + MESI_ONS[p[1].upper()]] = float(x["value"])
    return out


def _statcan(get, post=_post):
    j = json.loads(post(URL_STATCAN, [{"vectorId": VETTORE_CPI_CANADA, "latestN": 160}]))
    idx = {p["refPer"][:7]: float(p["value"]) for p in j[0]["object"]["vectorDataPoint"] if p.get("value") is not None}
    return {m: round((v / idx[Q.mm(m, -12)] - 1) * 100, 1) for m, v in idx.items() if idx.get(Q.mm(m, -12))}


def _abs(get):
    j = json.loads(get(URL_ABS))
    tempi = [v["id"] for v in j["data"]["structure"]["dimensions"]["observation"][0]["values"]]
    serie = list(j["data"]["dataSets"][0]["series"].values())
    if len(serie) != 1:
        raise ValueError("attesa una serie, trovate %d" % len(serie))
    return {tempi[int(k)]: float(v[0]) for k, v in serie[0]["observations"].items() if v and v[0] is not None}


class SenzaChiave(Exception):
    """La fonte chiede una chiave che in questo ambiente non c'e' (prove in locale, test): si salta senza allarmi."""


def _estat(get, chiave=None):
    chiave = chiave if chiave is not None else os.environ.get("ESTAT_APP_ID")
    if not chiave:
        raise SenzaChiave("ESTAT_APP_ID")
    par = dict(ESTAT_PREZZI, appId=chiave, lang="E", metaGetFlg="N", cntGetFlg="N", limit="100000")
    try:
        j = json.loads(get(URL_ESTAT + "?" + "&".join("%s=%s" % kv for kv in sorted(par.items()))))
    except Exception as e:                               # la chiave non deve mai finire in un messaggio di errore
        raise OSError(type(e).__name__) from None
    ris = j["GET_STATS_DATA"]
    if str(ris.get("RESULT", {}).get("STATUS")) != "0":
        raise ValueError("stato %s" % ris.get("RESULT", {}).get("STATUS"))
    valori = ris["STATISTICAL_DATA"]["DATA_INF"]["VALUE"]
    out = {}
    for v in valori if isinstance(valori, list) else [valori]:
        t = str(v.get("@time", ""))                      # 'AAAA00MMMM' = mese; 'AAAA000000' = anno intero (si salta)
        if len(t) == 10 and t[-2:] != "00" and (v.get("@tab"), v.get("@cat01"), v.get("@area")) == ("3", "0001", "00000"):
            try:
                out[t[:4] + "-" + t[-2:]] = float(v.get("$"))
            except (TypeError, ValueError):              # "-" = dato non disponibile
                pass
    return out


FONTI_INFL = (("XM", "Eurostat", _eurostat), ("GB", "ONS", _ons), ("CA", "Statistics Canada", _statcan),
              ("AU", "ABS", _abs), ("JP", "e-Stat", _estat))


def scarica_inflazione_ufficiale(get=_get, post=_post, oggi=None):
    """{codice BIS: {'AAAA-MM': inflazione annua %}} dagli istituti ufficiali. Ogni fonte e' isolata; una serie passa
    solo se ha almeno 12 mesi, valori plausibili e nessun mese nel futuro."""
    adesso = (oggi or datetime.now(timezone.utc).date()).strftime("%Y-%m")
    out = {}
    for codice, nome, fn in FONTI_INFL:
        try:
            s = fn(get, post) if fn is _statcan else fn(get)
            s = {m: v for m, v in s.items() if _MESE.match(str(m)) and isinstance(v, float) and math.isfinite(v)}
            if len(s) < 12:
                raise ValueError("solo %d mesi" % len(s))
            if max(s) > adesso:
                raise ValueError("mese nel futuro: %s" % max(s))
            strani = [m for m, v in s.items() if not INFL_PLAUSIBILE[0] <= v <= INFL_PLAUSIBILE[1]]
            if strani:
                raise ValueError("valori fuori scala in %s" % strani[:3])
            out[codice] = s
            log.info("economie: inflazione %s da %s, %d mesi fino a %s (%.1f%%)", codice, nome, len(s), max(s), s[max(s)])
        except SenzaChiave:
            log.info("economie: inflazione %s da %s saltata (chiave assente in questo ambiente), resta la BIS", codice, nome)
        except Exception as e:                           # noqa: BLE001  una fonte giu' non ferma le altre
            log.warning("economie: inflazione %s da %s non letta (%s: %s), resta la BIS", codice, nome, type(e).__name__, e)
    return out


def unisci_inflazione(bis, ufficiale, tolleranza):
    """Serie da usare: quella BIS con sopra i mesi dell'istituto ufficiale, se le due sono coerenti. -> (serie, fonte)
    fonte = "ufficiale" | "BIS". Senza serie ufficiale, o se sui mesi in comune la differenza mediana supera la
    tolleranza, o se l'ufficiale e' piu' vecchia della BIS, resta la BIS (mai un dato peggiore di prima)."""
    bis, uff = solo_mesi(bis), solo_mesi(ufficiale)
    if not uff:
        return bis, "BIS"
    if not bis:
        return uff, "ufficiale"
    if max(uff) < max(bis):
        log.warning("economie: inflazione ufficiale ferma a %s, la BIS arriva a %s: resta la BIS", max(uff), max(bis))
        return bis, "BIS"
    comuni = sorted(set(bis) & set(uff))[-MESI_CONFRONTO:]
    if len(comuni) < MIN_COMUNI:
        log.warning("economie: solo %d mesi in comune tra ufficiale e BIS: resta la BIS", len(comuni))
        return bis, "BIS"
    diff = sorted(abs(bis[m] - uff[m]) for m in comuni)
    mediana = diff[len(diff) // 2]
    if mediana > tolleranza:
        log.warning("economie: inflazione ufficiale diversa dalla BIS (mediana %.2f punti su %d mesi, tolleranza %.2f): "
                    "resta la BIS", mediana, len(comuni), tolleranza)
        return bis, "BIS"
    return dict(bis, **uff), "ufficiale"



# --------------------------------------------------------------------------- crescita: produzione e vendite (v9.374)
# v9.374 (Ya, 12/12/2026: "confermo anch'io che 3 indicatori non 1") CRESCITA CON 3 INDICATORI.
#   La direzione della crescita non la decide piu' il solo anticipatore OCSE: decide la MAGGIORANZA di tre indicatori
#   (anticipatore OCSE, produzione industriale, vendite al dettaglio in volume). Prova sullo storico dal 2000, regola
#   fissata prima di guardare i numeri, confronto con il PIL trimestrale (USA: recessioni NBER):
#     USA         contrazioni viste 89% -> 96%, falsi "in calo" 43% -> 24%
#     Eurozona    79% -> 93%, 38% -> 27%          Regno Unito 44% -> 53%, 51% -> 36%
#     Canada      54% -> 54%, 51% -> 21%  (terzo indicatore: PIL mensile; i volumi al dettaglio partono dal 2017)
#   NON attiva per Giappone (peggiora: 62% -> 55% e cambi di direzione piu' che doppi) e Australia (non esiste una
#   produzione industriale mensile; occupati e spesa salgono quasi sempre: 81% -> 38%): li' resta il solo anticipatore.
#   Fonti senza chiave: Eurostat (sts_inpr_m, sts_trtu_m), ONS (k222, j5ek), Statistics Canada, OCSE (USA).
ATT_ECONOMIE = ("usa", "eur", "gbr", "can")
ATT_NOMI = {"ip": "Produzione industriale", "ret": "Vendite al dettaglio", "pil": "PIL mensile"}
URL_ATT_EUROSTAT = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{tab}?format=JSON&geo=EA20"
                    "&s_adj=SCA&unit=I21&{filtro}&sinceTimePeriod={dal}")
URL_ATT_ONS = {"ip": "https://www.ons.gov.uk/economy/economicoutputandproductivity/output/timeseries/k222/diop/data",
               "ret": "https://www.ons.gov.uk/businessindustryandtrade/retailindustry/timeseries/j5ek/drsi/data"}
VETTORI_ATT_CANADA = {"ip": 65201219, "pil": 65201210}   # produzione industriale e PIL di tutte le industrie (volumi)
URL_ATT_OCSE = OCSE + "OECD.SDD.STES,DSD_STES@DF_INDSERV,4.3/USA.M.PRVM+TOVM.IX.BTE+G47.Y...?startPeriod={dal}&format=csvfile"
ATT_MESI_STATCAN = 420
ATT_VALIDITA_MESI = 3                  # un indicatore vota con l'ultimo dato, se non e' piu' vecchio di 3 mesi


def _att_eurostat(get):
    out = {}
    for k, tab, filtro in (("ip", "sts_inpr_m", "nace_r2=B-D"), ("ret", "sts_trtu_m", "nace_r2=G47&indic_bt=VOL_SLS")):
        j = json.loads(get(URL_ATT_EUROSTAT.format(tab=tab, filtro=filtro, dal="1995-01")))
        mesi = {v: k2 for k2, v in j["dimension"]["time"]["category"]["index"].items()}
        out[k] = {mesi[int(i)]: float(v) for i, v in (j.get("value") or {}).items() if v is not None}
    return out


def _att_ons(get):
    out = {}
    for k, url in URL_ATT_ONS.items():
        ser = {}
        for x in json.loads(get(url)).get("months") or []:
            try:
                ser["%s-%s" % (x["year"], MESI_ONS[str(x["month"])[:3].upper()])] = float(x["value"])
            except (KeyError, TypeError, ValueError):
                continue
        out[k] = ser
    return out


def _att_statcan(get, post=None):
    post = post or _post
    j = json.loads(post(URL_STATCAN, [{"vectorId": v, "latestN": ATT_MESI_STATCAN} for v in VETTORI_ATT_CANADA.values()]))
    per_vettore = {int(x["object"]["vectorId"]): x["object"]["vectorDataPoint"] for x in j if x.get("status") == "SUCCESS"}
    return {k: {p["refPer"][:7]: float(p["value"]) for p in per_vettore.get(v, []) if p.get("value") is not None}
            for k, v in VETTORI_ATT_CANADA.items()}


def _att_ocse_usa(get):
    out = {"ip": {}, "ret": {}}
    for r in _righe(get(URL_ATT_OCSE.format(dal="1960-01"))):
        try:
            out["ip" if r["MEASURE"] == "PRVM" else "ret"][r["TIME_PERIOD"]] = float(r["OBS_VALUE"])
        except (KeyError, TypeError, ValueError):
            continue
    return out


FONTI_ATT = (("usa", "OCSE", _att_ocse_usa), ("eur", "Eurostat", _att_eurostat), ("gbr", "ONS", _att_ons),
             ("can", "Statistics Canada", _att_statcan))


def scarica_attivita(get=_get, post=None):
    """Produzione e vendite delle economie in ATT_ECONOMIE: {id: {"ip": {mese: indice}, "ret"|"pil": {...}}}.
    Ogni fonte e' isolata: chi non risponde manca dal risultato (in cache resta la sua copia precedente)."""
    out = {}
    for eid, nome, fn in FONTI_ATT:
        try:
            d = fn(get, post) if fn is _att_statcan else fn(get)
            d = {k: solo_mesi(v) for k, v in (d or {}).items()}
            d = {k: v for k, v in d.items() if len(v) >= 24}
            if d:
                out[eid] = d
                log.info("economie: attivita' %s da %s: %s", eid, nome,
                         ", ".join("%s %d mesi fino a %s" % (k, len(v), max(v)) for k, v in d.items()))
            else:
                log.warning("economie: attivita' %s da %s senza dati utilizzabili", eid, nome)
        except Exception as e:
            log.warning("economie: attivita' %s da %s non scaricata (%s)", eid, nome, e)
    return out


def scarica_tassi(get=_get):
    """{serie FRED: {'AAAA-MM': %}} per tutte le serie di TASSI (una richiesta per serie; una serie che non risponde
    resta fuori e le altre restano valide)."""
    out = {}
    for serie in sorted({x for c in TASSI.values() for x in c}):
        try:
            righe = _righe(get(URL_FRED_CSV.format(serie=serie), timeout=60))
        except Exception as e:
            log.warning("economie: tassi %s non scaricati (%s)", serie, e)
            continue
        m = {}
        for r in righe:
            vals = list(r.values())
            if len(vals) < 2 or not _MESE.match(str(vals[0])[:7]):
                continue
            try:
                m[str(vals[0])[:7]] = float(vals[1])
            except (TypeError, ValueError):            # "." = dato mancante
                pass
        if m:
            out[serie] = m
    return out


def curva_10_3(lungo, breve, anni=5):
    """Pendenza della curva: {v, mese, l10, breve, anno (valore di 12 mesi prima), serie (ultimi 'anni' anni),
    ult_inv (ultimo mese con la curva invertita)} sui mesi in cui ci sono tutte e due le serie. None se mancano."""
    mesi = sorted(set(lungo or {}) & set(breve or {}))
    if len(mesi) < 13:
        return None
    s = [[m, round(lungo[m] - breve[m], 2)] for m in mesi]
    ult = s[-1][0]
    prima = Q.mm(ult, -12)
    anno = next((v for m, v in reversed(s) if m <= prima), None)
    dal = Q.mm(ult, -12 * anni)
    inv = [m for m, v in s if v < 0]
    return {"v": s[-1][1], "mese": ult, "l10": round(lungo[ult], 2), "breve": round(breve[ult], 2), "anno": anno,
            "serie": [x for x in s if x[0] >= dal], "ult_inv": inv[-1] if inv else None}


# v9.827 CAMBI CHE IL TERMINALE NON QUOTA (banca dati ufficiale della Fed, serie H.10, unita' per un dollaro). Servono a una
#   cosa sola: confrontare il prezzo di un titolo con i conti scritti in un'altra valuta (Tencent e' quotata in dollari
#   di Hong Kong e pubblica i conti in yuan). Non sono un mercato del terminale e non si mostrano come quotazione.
CAMBI_FED = {"CNY": "DEXCHUS", "TWD": "DEXTAUS", "HKD": "DEXHKUS", "INR": "DEXINUS", "KRW": "DEXKOUS",
             "DKK": "DEXDNUS", "SEK": "DEXSDUS", "NOK": "DEXNOUS"}


def scarica_cambi(get=_get, oggi=None):
    """{"CNY": [unita' per un dollaro, "AAAA-MM-GG"]}: l'ultimo valore pubblicato di ogni serie (una che non risponde
    resta fuori, le altre restano valide)."""
    da = ((oggi or datetime.now(timezone.utc)) - timedelta(days=45)).strftime("%Y-%m-%d")
    out = {}
    for val, serie in CAMBI_FED.items():
        try:
            righe = _righe(get(URL_FRED_CSV.format(serie=serie) + "&cosd=" + da, timeout=60))
        except Exception as e:
            log.warning("economie: cambio %s non scaricato (%s)", val, e)
            continue
        for r in righe:
            vals = list(r.values())
            try:
                v = float(vals[1])
            except (TypeError, ValueError, IndexError):   # "." = giorno di festa
                continue
            if v > 0:
                out[val] = [round(v, 4), str(vals[0])[:10]]
    log.info("economie: cambi della Fed letti %d su %d", len(out), len(CAMBI_FED))
    return out


def aggiorna_cache(cartella, scarica=True, adesso=None):
    """Legge storico/economie.json e, se ha piu' di RIFAI_ORE ore, riscarica le fonti (ognuna isolata:
    se una fallisce resta la sua copia precedente). Restituisce il dizionario della cache."""
    f = os.path.join(cartella, FILE) if cartella else None
    cache = {}
    if f and os.path.exists(f):
        try:
            with open(f, encoding="utf-8") as fh:
                cache = json.load(fh)
        except (OSError, ValueError):
            cache = {}
    adesso = adesso or datetime.now(timezone.utc)
    try:
        fresca = adesso - datetime.fromisoformat(cache.get("agg", "")) < timedelta(hours=RIFAI_ORE)
    except ValueError:
        fresca = False
    if UNE_EUR not in (cache.get("une") or {}):          # v9.72 cache di prima dell'Eurozona: si riscarica subito
        fresca = False
    if not cache.get("tassi"):                          # v9.259 cache di prima delle curve: si riscarica subito
        fresca = False
    if "cpi_uff" not in cache:                          # v9.372 cache di prima delle fonti ufficiali: si riscarica subito
        fresca = False
    if "cambi" not in cache:                          # v9.827 cache di prima dei cambi della Fed: si riscarica subito
        fresca = False
    if "att" not in cache:                              # v9.374 cache di prima di produzione e vendite: si riscarica subito
        fresca = False
    # v9.373 RECUPERO DELLE FONTI UFFICIALI MANCANTI: se una fonte attesa non e' nella cache (appena collegata, come il
    #   Giappone, o caduta al giro della mattina) si riprova SOLO quella famiglia di fonti, al massimo una volta l'ora,
    #   senza aspettare il rinnovo delle 20 ore e senza riscaricare tutto il resto.
    solo_uff = False
    if scarica and fresca:
        attese = [c for c, _, fn in FONTI_INFL if fn is not _estat or os.environ.get("ESTAT_APP_ID")]
        mancano = [c for c in attese if c not in (cache.get("cpi_uff") or {})]
        try:
            riposo = adesso - datetime.fromisoformat(cache.get("cpi_uff_prova", "")) < timedelta(hours=RIPROVA_UFF_ORE)
        except ValueError:
            riposo = False
        solo_uff = bool(mancano) and not riposo
        if solo_uff:
            log.info("economie: fonti ufficiali mancanti nella cache (%s): nuovo tentativo", ", ".join(mancano))
    if solo_uff:
        cache["cpi_uff_prova"] = adesso.isoformat(timespec="minutes")
        try:
            cache["cpi_uff"] = dict(cache.get("cpi_uff") or {}, **(scarica_inflazione_ufficiale() or {}))
        except Exception as e:
            log.warning("economie: cpi_uff non scaricato (%s), resta la copia precedente", e)
        if f:
            try:
                tmp = f + ".tmp"
                with open(tmp, "w", encoding="utf-8") as fh:
                    json.dump(cache, fh, separators=(",", ":"))
                os.replace(tmp, f)
            except OSError as e:
                log.warning("economie: cache non salvata (%s)", e)
    if scarica and not fresca:
        for chiave, fn in (("cli", scarica_cli), ("une", scarica_disoccupazione), ("cpi", scarica_inflazione),
                           ("tassi", scarica_tassi), ("cpi_uff", scarica_inflazione_ufficiale),
                           ("att", scarica_attivita), ("cambi", scarica_cambi)):
            try:
                dati = fn()
                if chiave in ("cpi_uff", "att", "cambi"):        # v9.372 fonte per fonte: chi non risponde oggi tiene la copia di ieri
                    cache[chiave] = dict(cache.get(chiave) or {}, **(dati or {}))
                elif dati:
                    cache[chiave] = dati
            except Exception as e:                     # una fonte giu' non ferma le altre
                log.warning("economie: %s non scaricato (%s), resta la copia precedente", chiave, e)
        cache["agg"] = adesso.isoformat(timespec="minutes")
        if f:
            try:
                tmp = f + ".tmp"
                with open(tmp, "w", encoding="utf-8") as fh:
                    json.dump(cache, fh, separators=(",", ":"))
                os.replace(tmp, f)
            except OSError as e:
                log.warning("economie: cache non salvata (%s)", e)
    return cache


# --------------------------------------------------------------------------- calcolo
def cli_eurozona(cli):
    """Media pesata per PIL dei 4 paesi grandi, solo nei mesi in cui ci sono tutti."""
    serie = [cli.get(p) or {} for p in PESI_EUR]
    mesi = set.intersection(*(set(s) for s in serie)) if all(serie) else set()
    return {m: round(sum(PESI_EUR[p] * cli[p][m] for p in PESI_EUR), 4) for m in mesi}


_MESE = re.compile(r"^\d{4}-\d{2}$")


def solo_mesi(serie):
    """Tiene solo le chiavi 'AAAA-MM' (v7.22b: l'OCSE manda alcune disoccupazioni trimestrali, '2026-Q3',
    anche lunghe 7 caratteri: nella cache vecchia ci sono ancora)."""
    return {k: v for k, v in (serie or {}).items()
            if _MESE.match(str(k)) and isinstance(v, (int, float)) and math.isfinite(v)}     # v9.71 via anche i "NaN" in cache


CONFERMA_MESI = 2
# v9.68 (Ya, 28/11/2026: "Australia in recessione? Non credo") SOGLIA MINIMA SULLA CRESCITA.
#   Prima bastava un movimento qualsiasi dell'indicatore OCSE per dire "crescita giu'": l'Australia era passata di fase
#   con -0,08 punti in 3 mesi, cioe' praticamente ferma. Ora un movimento a 3 mesi dentro +/-SOGLIA_CLI NON cambia la
#   direzione: resta quella di prima (isteresi). Misura sullo storico OCSE (dal 1960, 6 economie): meta' dei movimenti
#   a 3 mesi supera 0,3-0,45 punti, un quarto sta sotto 0,13-0,21; con la soglia a 0,10 i cambi di direzione scendono
#   del 15-25% (USA 71 -> 59, Australia 65 -> 49, Giappone 65 -> 50, Germania 61 -> 47): spariscono i passaggi da rumore.
SOGLIA_CLI = 0.10


def direzione(cli, soglia=SOGLIA_CLI):
    """{mese: True se la crescita sale} con la soglia minima: variazione a 3 mesi oltre +soglia = sale, sotto -soglia =
    scende, in mezzo = resta la direzione del mese prima (al primo mese disponibile decide il segno)."""
    out, prec = {}, None
    for m in sorted(cli):
        m3 = Q.mm(m, -3)
        if m3 not in cli:
            continue
        d = cli[m] - cli[m3]
        prec = True if d > soglia else False if d < -soglia else (prec if prec is not None else d > 0)
        out[m] = prec
    return out


def direzione_attivita(serie):
    """{mese: True se l'attivita' sale}: media degli ultimi 3 mesi contro la media dei 3 mesi di 6 mesi prima
    (produzione, vendite e PIL mensile sono indici di volume: la media a 3 mesi toglie il rumore del singolo mese)."""
    out = {}
    for m in sorted(serie):
        a = [serie.get(Q.mm(m, -k)) for k in range(3)]
        b = [serie.get(Q.mm(m, -6 - k)) for k in range(3)]
        if None in a or None in b:
            continue
        out[m] = sum(a) > sum(b)
    return out


def variazione_attivita(serie, m):
    """Variazione % della media a 3 mesi rispetto a quella di 6 mesi prima (il numero mostrato nella scheda)."""
    a = [serie.get(Q.mm(m, -k)) for k in range(3)]
    b = [serie.get(Q.mm(m, -6 - k)) for k in range(3)]
    if None in a or None in b or not sum(b):
        return None
    return (sum(a) / sum(b) - 1) * 100


def direzione_voto(dir_cli, altre):
    """{mese: True se la crescita sale} a MAGGIORANZA: l'anticipatore OCSE (dir_cli) piu' le direzioni in `altre`.
    Ogni indicatore vota con il suo ultimo dato, vecchio al massimo ATT_VALIDITA_MESI mesi. Parita' (es. 1 contro 1
    quando un indicatore manca) = resta la direzione del mese prima. Senza altri indicatori = solo anticipatore."""
    out, prec = {}, None
    for m in sorted(dir_cli):
        voti = [dir_cli[m]]
        for d in altre:
            for k in range(ATT_VALIDITA_MESI + 1):
                if Q.mm(m, -k) in d:
                    voti.append(d[Q.mm(m, -k)])
                    break
        su = sum(voti)
        if su * 2 != len(voti):
            prec = su * 2 > len(voti)
        elif prec is None:
            prec = True
        out[m] = prec
    return out


# v9.104 INFLAZIONE CON SOGLIA E LIVELLO (Ya, 30/11/2026: "come devono essere i dati quando un'economia e' in
#   espansione, stagflazione o reflazione? In base a cosa?"). Fonti: Investment Clock (Merrill Lynch) = direzione di
#   crescita e inflazione rispetto al loro andamento; Dalio (Principles): "solo due forze, crescita e inflazione, ognuna
#   sale o scende"; CFA Economics (Business Cycle Phase Characteristics) e OCSE (CLI sopra/sotto 100 = sopra/sotto il
#   trend). Prima bastava un decimo in piu' o in meno in 6 mesi per cambiare fase (es. 4,0 -> 3,9).
#   1) SOGLIA_INFL: una variazione a 6 mesi dentro +/-0,3 punti = inflazione FERMA (la direzione resta quella di prima,
#      come per la crescita). Sullo storico dal 1995 i cambi di fase scendono del 12-31% nelle 6 economie
#      (Eurozona 65 -> 48, Giappone 74 -> 51, USA 77 -> 68): una fase dura in media 5-6 mesi invece di 4-5.
#   2) INFL_ALTA: inflazione ferma ma sopra il 3% (oltre la fascia di tolleranza delle banche centrali, 2% +/- 1) con la
#      crescita in calo = Stagflazione, non Rallentamento: l'Investment Clock la descrive come "inflazione ancora alta".
SOGLIA_INFL = 0.30
INFL_ALTA = 3.0


def direzione_infl(cpi, soglia=SOGLIA_INFL):
    """{mese: True se l'inflazione sale} con la soglia: variazione a 6 mesi oltre +soglia = sale, sotto -soglia = scende,
    in mezzo = resta la direzione del mese prima (al primo mese disponibile decide il segno)."""
    out, prec = {}, None
    for m in sorted(cpi):
        m6 = Q.mm(m, -6)
        if m6 not in cpi:
            continue
        d = cpi[m] - cpi[m6]
        prec = True if d > soglia else False if d < -soglia else (prec if prec is not None else d > 0)
        out[m] = prec
    return out


def regime(cresce, sale, infl, infl6):
    """Fase del ciclo. Inflazione 'su' = in salita (con la soglia, direzione_infl) oppure ferma sopra INFL_ALTA."""
    ferma = abs(infl - infl6) <= SOGLIA_INFL
    # v9.375 (Ya, 12/12/2026: "etichette che dicono il vero") con la crescita in calo il nome lo decide il LIVELLO
    #   dell'inflazione, non il verso: "Stagflazione" solo dal 3% in su (INFL_ALTA), altrimenti "Rallentamento".
    #   Prima il Giappone era "Stagflazione" con l'inflazione al 2,3% solo perche' in salita dall'1,4%.
    if not cresce:
        return Q.REGIMI[(False, infl >= INFL_ALTA)]
    return Q.REGIMI[(cresce, bool(sale) or (ferma and infl >= INFL_ALTA))]


def tipo_infl(infl, infl6, sale):
    """Stato dell'inflazione sotto il riquadro, in parole semplici (v9.107, Ya: niente gergo; prima Deflazione,
    Disinflazione, Reflazione): Sotto zero, Stabile, Stabile sopra il 3%, In calo, In salita."""
    if infl < 0:
        return "Sotto zero"
    if abs(infl - infl6) <= SOGLIA_INFL:
        return "Stabile sopra il 3%" if infl >= INFL_ALTA else "Stabile"
    return "In calo" if not sale else "In salita"


def fase(cli, cpi, une, oggi_mese=None, att=None):
    """Stato di un'economia con le sue serie mensili {'AAAA-MM': v}. None se mancano i dati essenziali.
    att (v9.374) = {"ip": serie, "ret"|"pil": serie}: se c'e', la crescita si decide a maggioranza di 3 indicatori."""
    cli, cpi, une = solo_mesi(cli), solo_mesi(cpi), solo_mesi(une)
    att = {k: solo_mesi(v) for k, v in (att or {}).items() if solo_mesi(v)}
    if not cli or not cpi:
        return None
    m_cli = max(cli)
    m_cpi = max(cpi)
    try:
        dire = dire_cli = direzione(cli)                # v9.68 con la soglia minima (SOGLIA_CLI)
        dire_att = {k: direzione_attivita(v) for k, v in att.items()}
        dire_att = {k: d for k, d in dire_att.items() if d}
        if dire_att:                                    # v9.374 maggioranza di 3 indicatori
            dire = direzione_voto(dire_cli, list(dire_att.values()))
        cresce = dire[m_cli]
        dinf = direzione_infl(cpi)                      # v9.104 con la soglia minima (SOGLIA_INFL)
        sale = dinf[m_cpi]
    except KeyError:
        return None
    infl, infl6 = cpi[m_cpi], cpi[Q.mm(m_cpi, -6)]
    out = {"regime": regime(cresce, sale, infl, infl6), "cresce": cresce, "sale": sale,
           "tipo_infl": tipo_infl(infl, infl6, sale),
           "infl_ferma": abs(infl - infl6) <= SOGLIA_INFL,            # v9.104 freccia grigia nella scheda
           "mese": min(m_cli, m_cpi), "mese_cli": m_cli, "mese_cpi": m_cpi,
           "cli": round(cli[m_cli], 2), "cli3": round(cli[Q.mm(m_cli, -3)], 2),
           "ferma": abs(cli[m_cli] - cli[Q.mm(m_cli, -3)]) <= SOGLIA_CLI,     # v9.68 movimento dentro la soglia
           "infl": round(infl, 1), "infl6": round(infl6, 1)}
    if dire_att:                                        # v9.374 i voti di oggi, per la scheda
        ind = [{"k": "cli", "su": dire_cli[m_cli], "mese": m_cli}]
        for k, d in dire_att.items():
            validi = [Q.mm(m_cli, -j) for j in range(ATT_VALIDITA_MESI + 1) if Q.mm(m_cli, -j) in d]
            if validi:
                v = variazione_attivita(att[k], validi[0])
                ind.append({"k": k, "su": d[validi[0]], "mese": validi[0], "var": None if v is None else round(v, 2) + 0.0})   # v9.375 due decimali: la scheda mostra "-0,03%" e non "0,0%"
            else:
                log.warning("economie: indicatore %s fermo a %s (oltre %d mesi): non vota", k, max(d), ATT_VALIDITA_MESI)
        out["voti"] = {"su": sum(1 for x in ind if x["su"]), "tot": len(ind), "ind": ind}
        log.info("economie: crescita a maggioranza %d su %d in aumento (%s) -> %s", out["voti"]["su"], len(ind),
                 ", ".join("%s %s %s" % (x["k"], "su" if x["su"] else "giu", x["mese"]) for x in ind),
                 "su" if cresce else "giu")
    # v8.44 ULTIMO CAMBIO DI FASE CONFERMATO (avviso nelle Novita'): la fase del mese deve restare uguale CONFERMA_MESI
    #   mesi di fila (studi/risultati_conferma_stati.txt: con 2 mesi i cambi che durano meno di 3 mesi scendono dal
    #   43% al 10%). Solo per l'avviso: la scheda mostra sempre la fase di oggi.
    try:
        storia = [(m, regime(dire[m], dinf[m], cpi[m], cpi[Q.mm(m, -6)]))
                  for m in sorted(cli) if m in cpi and m in dire and m in dinf][-36:]
        cur, serie, ultimo = None, 0, None
        for i, (m, r) in enumerate(storia):
            serie = serie + 1 if i and storia[i - 1][1] == r else 1
            if r != cur and serie >= CONFERMA_MESI:
                if cur is not None:
                    ultimo = {"prima": cur, "dopo": r, "mese": m}
                cur = r
        if ultimo:
            out["cambio"] = ultimo
    except (KeyError, TypeError):
        pass
    if une:
        u = max(une)
        s = Q.sahm(une, u)
        out.update({"disoc": round(une[u], 1), "mese_disoc": u,
                    "sahm": None if s is None else round(s, 2), "allarme": bool(s is not None and s >= Q.SAHM_SOGLIA)})
    return out


def storico_usa(cli, cartella, att=None):
    """Tabella della (i): rendimento medio annualizzato del mese dopo per fase, dal 1990 (oro dal 2004), con la regola
    di oggi (CLI + inflazione). Inflazione USA dal CPI archiviato (FRED), pubblicato con 1 mese di ritardo."""
    cpi_i = Q.colma(Q._csv(cartella, "CPIAUCSL.csv"))
    spx, gld = Q._csv(cartella, os.path.join("yahoo", "_GSPC.csv")), Q._csv(cartella, os.path.join("yahoo", "GLD.csv"))
    d10 = Q._csv(cartella, "DGS10.csv")
    if not (cli and cpi_i and spx):
        return None
    yoy = {m: (cpi_i[m] / cpi_i[Q.mm(m, -12)] - 1) * 100 for m in cpi_i if Q.mm(m, -12) in cpi_i}
    tab, dc, di = {}, direzione(cli), direzione_infl(yoy)       # v9.104 stessa regola della scheda (con le soglie)
    altre = [d for d in (direzione_attivita(solo_mesi(v)) for v in (att or {}).values()) if d]
    if altre:                                                   # v9.374 stessa maggioranza della scheda
        dc = direzione_voto(dc, altre)
    for m in sorted(x for x in spx if x >= Q.STORICO_DAL):
        u, n = Q.mm(m, -1), Q.mm(m, 1)                 # a fine mese m si conosce il dato del mese prima
        if u not in dc or u not in di or n not in spx:
            continue
        reg = regime(dc[u], di[u], yoy[u], yoy[Q.mm(u, -6)])
        r = {"sp": spx[n] / spx[m] - 1 + 0.02 / 12}
        if m in d10 and n in d10:
            r["tr"] = d10[m] / 1200 - 8 * (d10[n] - d10[m]) / 100
        if m in gld and n in gld:
            r["oro"] = gld[n] / gld[m] - 1
        for k, v in r.items():
            tab.setdefault(reg, {}).setdefault(k, []).append(v)
    return {reg: {k: [round(sum(v) / len(v) * 1200, 1), len(v)] for k, v in d.items()} for reg, d in tab.items()}


def calcola(fred, cartella=None, scarica=True):
    """Dati della sezione "Quadro economico": {"economie": [...], "storico": tabella USA}. None se non c'e' nulla.
    USA: inflazione, disoccupazione (Sahm), curva e spread da FRED (quadro.py); crescita dal CLI dell'OCSE."""
    cache = aggiorna_cache(cartella, scarica=scarica)
    cli, une, cpi = cache.get("cli") or {}, cache.get("une") or {}, cache.get("cpi") or {}
    usa_fred = None
    try:
        usa_fred = Q.calcola(fred, None)            # indicatori FRED degli USA (anche la curva 10-2 e l'allarme)
    except Exception as e:
        log.warning("economie: indicatori USA da FRED non calcolati (%s)", e)
    if fred and not usa_fred:
        log.warning("economie: indicatori USA da FRED mancanti (curva, spread, produzione): scheda USA ridotta")
    out = []
    for eid, nome, ocse, bis, valuta in ECONOMIE:
        c = cli_eurozona(cli) if eid == "eur" else cli.get(ocse) or {}
        p = cpi.get(bis) or {}
        fonte_infl = "BIS"
        if bis in TOLLERANZA_INFL:                   # v9.372 istituto ufficiale al posto della BIS, se coerente
            try:
                p, fonte_infl = unisci_inflazione(p, (cache.get("cpi_uff") or {}).get(bis), TOLLERANZA_INFL[bis])
            except Exception as e:
                log.warning("economie: inflazione ufficiale di %s non usata (%s)", nome, e)
        if eid == "usa" and usa_fred:                # inflazione USA: stessa serie della card USA (FRED, piu' fresca)
            vero = Q.mensile(fred.get("CPIAUCSL"))
            cpi_f = Q.colma(vero)                                  # v9.71 ottobre 2025 mai pubblicato
            p = {m: (cpi_f[m] / cpi_f[Q.mm(m, -12)] - 1) * 100 for m in cpi_f if Q.mm(m, -12) in cpi_f} or p
            # v9.308 l'ultimo dato mostrato deve avere il mese di un anno prima VERO: con la base stimata (ottobre 2025)
            #   l'inflazione di ottobre 2026 usciva 3,9% contro il 3,7% ufficiale. Si tolgono solo i mesi finali stimati.
            while p and not (max(p) in vero and Q.mm(max(p), -12) in vero):
                del p[max(p)]
            fonte_infl = "FRED" if p else fonte_infl
        u = Q.mensile(fred.get("UNRATE")) if eid == "usa" else (une.get(UNE_EUR if eid == "eur" else ocse) or {})
        try:
            st = fase(c, p, u, att=(cache.get("att") or {}).get(eid) if eid in ATT_ECONOMIE else None)
        except Exception as e:                       # un'economia con dati strani non toglie le altre
            log.warning("economie: %s non calcolata (%s)", nome, e)
            st = None
        if not st:
            log.warning("economie: %s senza dati sufficienti", nome)
            continue
        st.update({"id": eid, "nome": nome, "valuta": valuta, "fonte_infl": fonte_infl})
        try:                                         # v9.259 pendenza della curva 10 anni - 3 mesi (mai bloccante)
            tl, tb = TASSI.get(eid, (None, None))
            c3 = curva_10_3((cache.get("tassi") or {}).get(tl), (cache.get("tassi") or {}).get(tb))
            if c3:
                st["c3m"] = c3
        except Exception as e:
            log.warning("economie: curva di %s non calcolata (%s)", nome, e)
        if eid == "usa" and usa_fred:
            st.update({k: usa_fred.get(k) for k in ("curva", "invertita", "hy", "prod")})
            gn = sorted(fred.get("GDPNOW") or [])     # v8.35 GDPNow: [data inizio trimestre, % annualizzata]
            if gn:
                d0, v0 = gn[-1]
                st["gdpnow"] = {"v": round(v0, 1), "trim": f"T{(int(d0[5:7]) - 1) // 3 + 1} {d0[:4]}"}
            st["allarme"] = bool(st.get("allarme") or usa_fred.get("allarme"))
        out.append(st)
    if not out:
        return None
    res = {"economie": out, "agg": cache.get("agg")}
    if cache.get("cambi"):
        res["cambi"] = cache["cambi"]                   # v9.827 usati dall'Agente per il P/E delle aziende con conti in altra valuta
    try:                                             # v7.40 ciclo del debito USA (debito.py): riga in piu', mai bloccante
        from . import debito
        deb = debito.calcola(cartella, scarica_ora=scarica)
        if deb:
            res["debito"] = deb
    except Exception as e:
        log.warning("economie: ciclo del debito non calcolato (%s)", e)
    if cartella and cli.get("USA"):
        try:
            res["storico"] = storico_usa(solo_mesi(cli["USA"]), cartella, att=(cache.get("att") or {}).get("usa"))
        except Exception as e:
            log.warning("economie: storico USA non calcolato (%s)", e)
    return res

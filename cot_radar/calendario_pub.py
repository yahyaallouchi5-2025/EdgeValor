"""
calendario_pub.py - v9.390 FONTI PUBBLICHE PER IL CALENDARIO ECONOMICO (quando EODHD non da' piu' i valori usciti).

Perche' esiste: dal 2026-12-02 il piano EODHD non comprende piu' il calendario economico (config.EODHD_COMPLETO=False),
quindi nell'archivio storico/calendario_eco.json mancano i valori usciti di dicembre e le notizie oltre meta' gennaio.
Questo modulo NON sostituisce calendario_eco.py: completa soltanto le righe che mancano, sempre nello stesso archivio.

Due passi (mai bloccanti: se una fonte non risponde l'archivio resta com'era):
  1) settimana(): calendario pubblico della settimana (faireconomy, JSON) -> date, orari, previsto e precedente.
     - riga gia' in archivio (stesso paese e sigla entro 36 ore): riempie SOLO previsto/precedente vuoti;
     - riga nuova: aggiunta con il periodo calcolato dalla data di uscita.
  2) usciti(): valori usciti dalle fonti ufficiali (FRED per gli USA, Eurostat e BCE per l'Eurozona).
     Ogni serie viene prima CONTROLLATA sui valori usciti che EODHD ci aveva gia' dato: se non coincide almeno
     nell'80% dei casi (con la tolleranza della sigla) non si usa e finisce nel log. Un valore uscito gia' presente
     non viene mai riscritto.

DEBUG: python -c "from cot_radar import calendario_pub as p; print(p.completa())"
       (stampa quante righe sono state aggiunte/riempite e quali serie sono state scartate dal controllo)
"""
import csv
import io
import json
import os
import re
import urllib.request
from datetime import datetime, timedelta, timezone

from .log import log
from . import calendario_eco as CE

TIMEOUT = 60
UA = {"User-Agent": "curl/8.5.0"}          # il grafico FRED chiude la connessione ai nomi "browser" non veri
URL_SETT = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"
URL_FRED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={}"
URL_FRED_API = ("https://api.stlouisfed.org/fred/series/observations?series_id={}&observation_start=2018-01-01"
                "&file_type=json&api_key={}")
URL_ES = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{}?{}&sinceTimePeriod={}"
URL_BCE = "https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.MRR_FR.LEV?format=csvdata&startPeriod=2019-01-01"
MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"]
VALUTA_PAESE = {"USD": "US", "EUR": "EU", "GBP": "GB", "JPY": "JP", "CAD": "CA", "AUD": "AU", "NZD": "NZ", "CHF": "CH"}

# titolo del calendario pubblico (minuscolo) -> sigla. Solo i confronti uguali a quelli gia' in archivio
# (CPI annuale, PPI mensile USA, vendite mensili...). Tutto il resto non entra (niente rumore).
TITOLI = [
    (r"^cpi y/y$", "CPI"), (r"^core cpi y/y$", "CPI core"),
    (r"^core pce price index y/y$", "PCE core"), (r"^pce price index y/y$", "PCE"),
    (r"^ppi m/m$", "PPI"),
    (r"^non-farm employment change$", "NFP"), (r"^unemployment rate$", "Disoc."), (r"^employment change$", "Occupati"),
    (r"^(advance |prelim |final |flash |prelim flash )?gdp q/q$", "PIL"),
    (r"^retail sales m/m$", "Vendite"),
    (r"^ism manufacturing pmi$", "ISM man."), (r"^ism services pmi$", "ISM serv."),
    (r"^flash manufacturing pmi$", "PMI man."), (r"^flash services pmi$", "PMI serv."),
    (r"^(federal funds rate|main refinancing rate|official bank rate|boj policy rate|overnight rate|cash rate|"
     r"official cash rate|snb policy rate)$", "Tassi"),
]
_TITOLI = [(re.compile(r), s) for r, s in TITOLI]
FAM = {"CPI": "inf", "CPI core": "inf", "PCE": "inf", "PCE core": "inf", "PPI": "inf", "NFP": "lav", "Disoc.": "lav",
       "Occupati": "lav", "PIL": "cre", "Vendite": "cre", "ISM man.": "cre", "ISM serv.": "cre", "PMI man.": "cre",
       "PMI serv.": "cre", "Tassi": "tassi"}
SOLO = {"NFP": {"US"}, "PCE": {"US"}, "PCE core": {"US"}, "ISM man.": {"US"}, "ISM serv.": {"US"},
        "Occupati": {"CA", "AU", "NZ"}, "PPI": {"US"}}          # PPI dell'Eurozona in archivio e' annuale: fuori

# fonti ufficiali dei valori usciti: (paese, sigla) -> (fonte, serie, calcolo)
#   calcolo: "a" = variazione annuale %, "m" = variazione mensile %, "d" = differenza in migliaia, "d1" = idem con un
#   decimale, "v" = valore, "g" = tasso in vigore
UFFICIALI = {
    ("US", "CPI"): ("fred", "CPIAUCNS", "a"), ("US", "CPI core"): ("fred", "CPILFENS", "a"),
    ("US", "PCE"): ("fred", "PCEPI", "a"), ("US", "PCE core"): ("fred", "PCEPILFE", "a"),
    ("US", "PPI"): ("fred", "PPIFIS", "m"), ("US", "Disoc."): ("fred", "UNRATE", "v"),
    ("US", "NFP"): ("fred", "PAYEMS", "d"), ("US", "Vendite"): ("fred", "RSAFS", "m"),
    ("US", "PIL"): ("fred", "A191RL1Q225SBEA", "v"), ("US", "Tassi"): ("fred", "DFEDTARU", "g"),
    ("EU", "CPI"): ("es", "prc_hicp_minr|unit=RCH_A&coicop18=TOTAL&geo=EA21", "v"),
    ("EU", "CPI core"): ("es", "prc_hicp_minr|unit=RCH_A&coicop18=TOT_X_NRG_FOOD&geo=EA21", "v"),
    ("EU", "Disoc."): ("es", "une_rt_m|geo=EA21&s_adj=SA&age=TOTAL&sex=T&unit=PC_ACT", "v"),
    ("EU", "Vendite"): ("es", "sts_trtu_m|geo=EA21&nace_r2=G47&s_adj=SCA&unit=PCH_PRE&indic_bt=VOL_SLS", "v"),
    ("EU", "PIL"): ("es", "namq_10_gdp|geo=EA21&na_item=B1GQ&s_adj=SCA&unit=CLV_PCH_PRE", "v"),
    ("EU", "Tassi"): ("bce", "MRR", "g7"),
    # v9.486 altre valute (Ya: dati usciti anche per GBP, CAD, AUD, CHF): fonti ufficiali senza chiave.
    # Ogni serie passa lo stesso controllo delle altre (accordo >= 80% con i valori usciti gia' in archivio):
    # se la serie non e' quella giusta viene scartata da sola e finisce nel log, non arriva mai sul sito.
    # v9.498 tasso letto il giorno stesso (BoE, in vigore dalla decisione) o il giorno dopo (BNS, BoC, RBA): con "g"
    #   (2 giorni) il dato restava vuoto fino al lunedi'. Controllo sugli ultimi 15 casi: accordo 100% per tutti e quattro.
    ("GB", "Tassi"): ("boe", "IUDBEDR", "g0"), ("CA", "Tassi"): ("boc", "V39079", "g1"),
    ("AU", "Tassi"): ("rba", "FIRMMCRTD", "g1"), ("CH", "Tassi"): ("snb", "LZ", "g1"),
    ("GB", "CPI"): ("ons", "/economy/inflationandpriceindices/timeseries/d7g7/mm23", "v"),
    ("GB", "CPI core"): ("ons", "/economy/inflationandpriceindices/timeseries/dko8/mm23", "v"),
    # v9.633 disoccupazione UK: e' una media di 3 mesi. Il calendario la chiama col mese FINALE (ago-ott = "ott"), l'ONS la
    #   mette sul mese CENTRALE (set): con "v" non coincideva mai e il dato del 15/12 restava vuoto. "vp" = mese prima.
    ("GB", "Disoc."): ("ons", "/employmentandlabourmarket/peoplenotinwork/unemployment/timeseries/mgsx/lms", "vp"),
    ("GB", "PIL"): ("ons", "/economy/grossdomesticproductgdp/timeseries/ihyq/qna", "v"),
    ("GB", "Vendite"): ("ons", "/businessindustryandtrade/retailindustry/timeseries/j5ek/drsi", "m"),   # indice di volume -> variazione mensile
    ("CA", "CPI"): ("statcan", "41690973", "a"), ("CA", "Disoc."): ("statcan", "2062815", "v"),
    ("CA", "Occupati"): ("statcan", "2062811", "d1"),
}
URL_BOC = "https://www.bankofcanada.ca/valet/observations/{}/json?start_date=2019-01-01"
URL_BOE = ("https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2019"
           "&Dateto=now&SeriesCodes={}&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N")
URL_RBA = "https://www.rba.gov.au/statistics/tables/csv/f1-data.csv"   # tabella F1 giornaliera
URL_SNB = "https://data.snb.ch/api/cube/snbgwdzid/data/csv/en"
URL_ONS = "https://www.ons.gov.uk{}/data"
URL_STATCAN = "https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods"
MESI_EN = {m: i + 1 for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}
# tolleranza del controllo: i dati vengono rivisti dopo la prima uscita (PIL e vendite di piu')
# v9.632 PCE e PCE core 0,3: FRED da' la serie RIVISTA (revisione annuale), l'archivio la prima uscita: sui 15 casi le
#   differenze sono tutte tra 0 e 0,3 (controllo del 26/12/2026); con 0,15 la serie veniva scartata (accordo 73% e 67%)
#   e il dato del 23/12 restava vuoto. Il valore appena uscito non e' ancora rivisto: coincide con la prima uscita.
TOLL = {"NFP": 80.0, "Occupati": 15.0, "PIL": 0.8, "Vendite": 0.5, "PPI": 0.3, "Disoc.": 0.2, "PCE": 0.3, "PCE core": 0.3}
TOLL_BASE = 0.15
QUOTA_MIN, CAMPIONI_MIN = 0.8, 5


def _get(url, tentativi=2):
    """Testo della pagina. Un secondo tentativo se la fonte e' lenta (il grafico FRED a volte tarda)."""
    for i in range(tentativi):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                return r.read().decode("utf-8")
        except Exception:
            if i == tentativi - 1:
                raise


def _num(s):
    """'0.3%' / '20.5K' / '<1.50%' / '-43.5K' -> float; '' -> None."""
    m = re.search(r"-?\d+(?:\.\d+)?", str(s or ""))
    return float(m.group()) if m else None


# ---------------------------------------------------------------- periodi
def _mese(dt, indietro):
    m = dt.month - 1 - indietro
    a = dt.year + m // 12
    return f"{MESI[m % 12]} {a}"


def periodo(sigla, paese, t):
    """Periodo a cui si riferisce un dato uscito il giorno t (come lo scrive EODHD in archivio: 'nov 2026', 'T3 2026')."""
    if sigla == "Tassi":
        return "" if paese == "US" else _mese(t, 0)
    if sigla.startswith("PMI"):
        return _mese(t, 0)                              # stima flash: e' il mese in corso
    if sigla == "PIL":
        q = (t.month - 1) // 3                          # trimestre precedente a quello di uscita
        return f"T4 {t.year - 1}" if q == 0 else f"T{q} {t.year}"
    if paese == "GB" and sigla == "Disoc.":
        return _mese(t, 2)                              # il dato britannico esce con due mesi di ritardo
    if paese == "EU" and sigla in ("Disoc.", "Vendite", "PPI"):
        return _mese(t, 2)                              # Eurozona: lavoro, vendite e prezzi alla produzione a 2 mesi
    return _mese(t, 1)


def _chiave_per(per):
    """'nov 2026' -> '2026-11'; 'T3 2026' -> '2026-Q3'; altro -> None."""
    p = str(per or "").strip().split()
    if len(p) != 2 or not p[1].isdigit():
        return None
    if p[0] in MESI:
        return f"{p[1]}-{MESI.index(p[0]) + 1:02d}"
    if re.fullmatch(r"T[1-4]", p[0]):
        return f"{p[1]}-Q{p[0][1]}"
    return None


# ---------------------------------------------------------------- 1) settimana pubblica
def sigla_di(titolo):
    t = str(titolo or "").strip().lower()
    for r, s in _TITOLI:
        if r.search(t):
            return s
    return None


def _ora_utc(s):
    try:
        return datetime.fromisoformat(str(s)).astimezone(timezone.utc)
    except ValueError:
        return None


def settimana(d, testo=None):
    """Fonde il calendario pubblico della settimana nell'archivio d. Restituisce (aggiunte, riempite)."""
    try:
        righe = json.loads(testo if testo is not None else _get(URL_SETT))
    except Exception as e:                                    # fonte giu': resta l'archivio
        log.warning("calendario pubblico della settimana non letto: %s", e)
        return 0, 0
    d["_letta"] = isinstance(righe, list) and len(righe) >= 5      # la fonte ha risposto con una settimana vera (vedi completa)
    agg = rie = 0
    for e in righe if isinstance(righe, list) else []:
        paese = VALUTA_PAESE.get(str(e.get("country") or "").upper())
        sigla = sigla_di(e.get("title"))
        t = _ora_utc(e.get("date"))
        if not paese or not sigla or not t or (sigla in SOLO and paese not in SOLO[sigla]):
            continue
        prev, prec = _num(e.get("forecast")), _num(e.get("previous"))
        # stessa notizia gia' in archivio (EODHD): si riempiono solo i buchi
        vicina = None
        for k, r in d["ev"].items():
            if r[1] == paese and r[3] == sigla:
                try:
                    dt = abs((datetime.fromisoformat(r[0].replace("Z", "+00:00")) - t).total_seconds())
                except ValueError:
                    continue
                if dt <= 36 * 3600:
                    vicina = r
                    break
        if vicina is not None:
            if vicina[5] is None and prev is not None:
                vicina[5], rie = prev, rie + 1
            if vicina[7] is None and prec is not None:
                vicina[7], rie = prec, rie + 1
            continue
        ts = t.strftime("%Y-%m-%dT%H:%MZ")
        unita = "K" if "K" in str(e.get("forecast") or e.get("previous") or "") else (
            "%" if "%" in str(e.get("forecast") or e.get("previous") or "") else "")
        d["ev"][f"{ts}|{paese}|{sigla}"] = [ts, paese, FAM[sigla], sigla, periodo(sigla, paese, t), prev, None, prec,
                                            unita]
        agg += 1
    return agg, rie


# ---------------------------------------------------------------- 2) valori usciti ufficiali
def _fred(serie, testo=None):
    """{'2026-11': valore, ...} (mensile/trimestrale: chiave mese di inizio) oppure giornaliera {'2026-12-10': v}."""
    out = {}
    chiave = os.environ.get("FRED_API_KEY", "").strip().strip('"').strip("'")
    if testo is None and chiave:                          # sul server: API ufficiale con la chiave (mai nel log)
        try:
            for o in json.loads(_get(URL_FRED_API.format(serie, chiave))).get("observations", []):
                v = _num(o.get("value")) if o.get("value") not in (".", "") else None
                if v is not None:
                    out[o["date"]] = v
            if out:
                return out
        except Exception as e:
            log.warning("FRED API %s non letta (%s): provo il grafico pubblico", serie, type(e).__name__)
    for r in csv.reader(io.StringIO(testo if testo is not None else _get(URL_FRED.format(serie)))):
        if len(r) == 2 and re.fullmatch(r"\d{4}-\d\d-\d\d", r[0]):
            v = _num(r[1]) if r[1] not in (".", "") else None
            if v is not None:
                out[r[0]] = v
    return out


def _eurostat(spec, testo=None):
    ds, q = spec.split("|")
    if testo is None:
        da = "2019-Q1" if ds.startswith("namq") else "2019-01"
        testo = _get(URL_ES.format(ds, q, da))
    d = json.loads(testo)
    idx = d["dimension"]["time"]["category"]["index"]
    inv = {v: k for k, v in idx.items()}
    return {inv[int(k)]: float(v) for k, v in (d.get("value") or {}).items() if int(k) in inv}


def _bce(testo=None):
    out = {}
    rr = list(csv.DictReader(io.StringIO(testo if testo is not None else _get(URL_BCE))))
    for r in rr:
        v = _num(r.get("OBS_VALUE"))
        if v is not None and r.get("TIME_PERIOD"):
            out[r["TIME_PERIOD"]] = v
    # v9.632 la serie della BCE ha una riga solo quando il tasso CAMBIA: l'ultima data restava indietro e _calcola
    #   (che aspetta una data >= 7 giorni dopo la decisione) non trovava mai il valore: la decisione del 17/12/2026
    #   (2,90 dal 23/12) e' rimasta senza "uscito". Il tasso in vigore vale fino a oggi: si aggiunge la data di oggi.
    if out:
        out.setdefault(datetime.now(timezone.utc).strftime("%Y-%m-%d"), out[max(out)])
    return out


def _boc(serie, testo=None):
    """Banca del Canada (Valet): {'2026-12-10': 2.25, ...}."""
    d = json.loads(testo if testo is not None else _get(URL_BOC.format(serie)))
    return {o["d"]: float(o[serie]["v"]) for o in d.get("observations", []) if o.get(serie, {}).get("v") not in (None, "")}


def _boe(serie, testo=None):
    """Banca d'Inghilterra (database IADB, CSV "01 Oct 2026,3.75"): {'2026-10-01': 3.75, ...}."""
    out = {}
    for r in csv.reader(io.StringIO(testo if testo is not None else _get(URL_BOE.format(serie)))):
        if len(r) >= 2 and re.fullmatch(r"\d\d \w{3} \d{4}", r[0].strip()):
            g, m, a = r[0].split()
            v = _num(r[1])
            if v is not None and m.lower() in MESI_EN:
                out[f"{a}-{MESI_EN[m.lower()]:02d}-{int(g):02d}"] = v
    return out


def _rba(serie, testo=None):
    """Banca centrale australiana (tabella F1.1, CSV con righe di intestazione): colonna con l'id di serie."""
    out, col = {}, None
    for r in csv.reader(io.StringIO(testo if testo is not None else _get(URL_RBA))):
        if r and r[0].strip().lower() == "series id" and serie in r:
            col = r.index(serie)
            continue
        if col is not None and len(r) > col and re.fullmatch(r"\d\d-\w{3}-\d{4}", r[0].strip()):
            g, m, a = r[0].strip().split("-")
            v = _num(r[col])
            if v is not None and m.lower() in MESI_EN:
                out[f"{a}-{MESI_EN[m.lower()]:02d}-{int(g):02d}"] = v
    return out


def _snb(serie, testo=None):
    """Banca nazionale svizzera (cubo snbgwdzid, CSV con ';'): riga con D0 = serie (LZ = tasso guida)."""
    out = {}
    for r in csv.reader(io.StringIO(testo if testo is not None else _get(URL_SNB)), delimiter=";"):
        if len(r) >= 3 and r[1] == serie and re.fullmatch(r"\d{4}-\d\d-\d\d", r[0]):
            v = _num(r[2])
            if v is not None:
                out[r[0]] = v
    return out


def _ons(percorso, testo=None):
    """Istituto di statistica britannico: mesi "2026 OCT" -> '2026-10-01', trimestri "2026 Q3" -> '2026-07-01'."""
    d = json.loads(testo if testo is not None else _get(URL_ONS.format(percorso)))
    out = {}
    for o in (d.get("months") or []) + (d.get("quarters") or []):
        p, v = str(o.get("date", "")).split(), _num(o.get("value"))
        if len(p) != 2 or v is None:
            continue
        if p[1].lower() in MESI_EN:
            out[f"{p[0]}-{MESI_EN[p[1].lower()]:02d}-01"] = v
        elif re.fullmatch(r"Q[1-4]", p[1]):
            out[f"{p[0]}-{(int(p[1][1]) - 1) * 3 + 1:02d}-01"] = v
    return out


def _statcan(vettore, testo=None):
    """Statistics Canada (WDS, richiesta POST): ultimi 90 periodi del vettore -> {'2026-09-01': valore}."""
    if testo is None:
        req = urllib.request.Request(URL_STATCAN, data=json.dumps([{"vectorId": int(vettore), "latestN": 90}]).encode(),
                                     headers={**UA, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            testo = r.read().decode("utf-8", "ignore")
    out = {}
    for blocco in json.loads(testo):
        for p in (blocco.get("object") or {}).get("vectorDataPoint", []):
            if p.get("value") is not None and p.get("refPer"):
                out[p["refPer"]] = float(p["value"])
    return out


FONTI = {"fred": _fred, "es": _eurostat, "boc": _boc, "boe": _boe, "rba": _rba, "snb": _snb, "ons": _ons,
         "statcan": _statcan}


def _calcola(serie, calcolo, per, t=None):
    """Valore per il periodo per ('2026-11' / '2026-Q3') dalla serie grezza. None se manca."""
    if calcolo[0] == "g":                                 # tasso: valore in vigore 2 giorni dopo la decisione
        # v9.486 "g7" = 7 giorni: la BCE applica i tassi nuovi dal mercoledi' successivo alla riunione (6 giorni dopo)
        giorno = (t + timedelta(days=int(calcolo[1:] or 2))).strftime("%Y-%m-%d")
        date = sorted(k for k in serie if k <= giorno)
        if not date or max(serie) < giorno:
            return None
        return serie[date[-1]]
    if per is None:
        return None
    if per[5] == "Q":                                     # trimestrale
        a, q = int(per[:4]), int(per[6])
        k = f"{a}-{(q - 1) * 3 + 1:02d}-01"
        v = serie.get(k, serie.get(per))
        return round(v, 1) if v is not None and calcolo == "v" else None
    a, m = int(per[:4]), int(per[5:7])
    if calcolo == "vp":                                   # v9.633 valore del mese PRIMA (media mobile di 3 mesi: vedi GB Disoc.)
        a, m, calcolo = (a, m - 1, "v") if m > 1 else (a - 1, 12, "v")
    k = f"{a}-{m:02d}-01"
    cur = serie.get(k, serie.get(per))
    if cur is None:
        return None
    if calcolo == "v":
        return round(cur, 1)
    pa = f"{a - 1}-{m:02d}-01" if calcolo == "a" else (f"{a}-{m - 1:02d}-01" if m > 1 else f"{a - 1}-12-01")
    prima = serie.get(pa)
    if prima in (None, 0):
        return None
    if calcolo == "d":
        return round(cur - prima, 0)
    if calcolo == "d1":                                   # v9.486 differenza con un decimale (occupati del Canada, migliaia)
        return round(cur - prima, 1)
    return round((cur / prima - 1) * 100, 1)


def _scarica(fonte, spec, cache):
    if (fonte, spec) not in cache:
        try:
            cache[(fonte, spec)] = _bce() if fonte == "bce" else FONTI[fonte](spec)
        except Exception as e:
            log.warning("fonte ufficiale %s %s non letta: %s", fonte, spec, e)
            cache[(fonte, spec)] = None
    return cache[(fonte, spec)]


def _per(r):
    """Periodo della riga: quello scritto da EODHD, altrimenti calcolato dalla data di uscita (righe vecchie senza)."""
    return _chiave_per(r[4]) or _chiave_per(periodo(r[3], r[1], _t(r)))


def _t(r):
    return datetime.fromisoformat(r[0].replace("Z", "+00:00"))


def controllo(righe, serie, calcolo, sigla):
    """Quota di accordo con i valori usciti EODHD (ultimi 15 con valore). (quota, campioni)."""
    tol = TOLL.get(sigla, TOLL_BASE)
    ok = n = 0
    for r in sorted((r for r in righe if r[6] is not None), key=lambda r: r[0])[-15:]:
        v = _calcola(serie, calcolo, _per(r), _t(r))
        if v is None:
            continue
        n += 1
        ok += abs(v - r[6]) <= tol + 1e-9
    return (ok / n if n else 0.0), n


def usciti(d, adesso, scarica=None):
    """Riempie i valori usciti mancanti. Restituisce (riempite, scartate: lista di 'paese sigla (motivo)')."""
    cache, riempite, scartate = {}, 0, []
    scarica = scarica or _scarica
    for (paese, sigla), (fonte, spec, calcolo) in UFFICIALI.items():
        righe = [r for r in d["ev"].values() if r[1] == paese and r[3] == sigla]
        vuote = [r for r in righe if r[6] is None and _t(r) <= adesso and _t(r) >= adesso - timedelta(days=120)]
        if not vuote:
            continue
        serie = scarica(fonte, spec, cache)
        if not serie:
            scartate.append(f"{paese} {sigla} (fonte non risponde)")
            continue
        quota, n = controllo(righe, serie, calcolo, sigla)
        if n < CAMPIONI_MIN or quota < QUOTA_MIN:
            scartate.append(f"{paese} {sigla} (accordo {quota:.0%} su {n})")
            continue
        for r in vuote:
            v = _calcola(serie, calcolo, _per(r), _t(r))
            if v is not None:
                r[6] = v
                riempite += 1
    return riempite, scartate


def completa(cartella=CE.CARTELLA, adesso=None, testo_sett=None, scarica=None):
    """Passi 1 e 2 sull'archivio. Scrive solo se qualcosa e' cambiato. Restituisce un dizionario per il log."""
    adesso = adesso or datetime.now(timezone.utc)
    d = CE._leggi(cartella)
    if not d["ev"]:
        return {"archivio": 0}
    agg, rie = settimana(d, testo_sett)
    usc, scartate = usciti(d, adesso, scarica)
    # v9.732 "letto" = ultima volta che la fonte ha risposto, anche senza dati nuovi (nelle feste capita per giorni): senza, il Registro anomalie
    #   dava per ferma una fonte che funzionava. Si riscrive al massimo una volta al giorno.
    letta, vecchio = d.pop("_letta", False), str(d.get("letto") or "")
    segna = letta and vecchio[:10] != adesso.date().isoformat()
    if letta and (segna or agg or rie or usc):
        d["letto"] = adesso.isoformat(timespec="minutes")
    if agg or rie or usc:
        d["pub"] = adesso.isoformat(timespec="minutes")
    if agg or rie or usc or segna:
        CE._scrivi(cartella, d)
    esito = {"aggiunte": agg, "previsti": rie, "usciti": usc, "scartate": scartate}
    log.info("calendario da fonti pubbliche: %s", esito)
    return esito

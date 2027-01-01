# -*- coding: utf-8 -*-
"""
calendario_eco.py - v9.85 CALENDARIO ECONOMICO CON PREVISTO / USCITO / PRECEDENTE (linee delle notizie sui grafici).

PERCHE' (Ya, 28/11/2026): sui grafici le notizie erano palline senza nome ne' esito. Ya vuole una linea verticale per
ogni notizia, con il tipo, quanto era previsto e quanto e' uscito, filtrabile, e anche le notizie FUTURE, il tutto
aggiornato da solo. La prova del 28/11/2026 (strumenti/prova_eodhd3.py) ha confermato che il nostro piano EODHD
include l'endpoint economic-events con estimate / actual / previous, notizie future fino a ~6 settimane e storico
almeno dal 2020.

FLUSSO (una sola strada, ogni dato ha un solo compito):
  1. aggiorna(): al massimo una volta ogni ORE_MIN ore (il sito gira molte volte al giorno) scarica
       - la finestra recente: da 10 giorni fa a 45 giorni avanti (cosi' entrano i valori USCITI e le notizie future);
       - una sola volta lo STORICO dal 2020, mese per mese (poi non si richiede piu').
     Tiene solo i paesi in PAESI e i tipi in TIPI (notizie che muovono il mercato), in forma compatta.
     Archivio: storico/calendario_eco.json (ramo "storico", come crypto.json). Se EODHD non risponde resta l'archivio.
  2. pubblica(cartella_sito): scrive <sito>/calendario/<VALUTA>.json con le notizie degli ultimi GIORNI_SITO giorni e
     quelle future. Il grafico (13c_candele.js) scarica solo le valute dello strumento (EURUSD -> EUR e USD).
  3. anomalie(): "calendario fermo" o "notizia uscita senza valore": vanno SOLO all'admin (stato del giro / email),
     mai agli utenti.
RIGA COMPATTA: [ora UTC "AAAA-MM-GGTHH:MMZ", paese, famiglia, sigla, periodo, previsto, uscito, precedente, unita']
  famiglia: "tassi" | "inf" (inflazione) | "lav" (lavoro) | "cre" (crescita)
CHIAVE: solo EODHD_API_KEY dai Secrets (eodhd.py non la scrive mai nei log).
DEBUG: python -c "from cot_radar import calendario_eco as c; print(c.normalizza([{...}]))"
"""
import json
import os
import re
from datetime import date, datetime, timedelta, timezone

from .log import log

CARTELLA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storico")
FILE = "calendario_eco.json"
VERSIONE = 4                   # se cambiano PAESI/TIPI si alza: lo storico si riscarica da capo (v2: richieste per paese)
DAL_STORICO = date(2020, 1, 1)
ORE_MIN = 6                    # al massimo un download della finestra recente ogni 6 ore
INDIETRO, AVANTI = 10, 45      # finestra recente (giorni)
GIORNI_SITO = 800              # quanto storico va sul sito (il grafico giornaliero mostra ~2-3 anni)
LIMITE = 1000                  # righe per richiesta (EODHD)
PASSO = 16                     # giorni per richiesta (un paese in 16 giorni sta sempre sotto il limite)
FERMO_ORE = 48                 # oltre questo senza aggiornamento riuscito -> anomalia per l'admin

# paese EODHD -> valuta (UK compare sia come "UK" sia come "GB")
PAESI = {"US": "USD", "EU": "EUR", "UK": "GBP", "GB": "GBP", "JP": "JPY", "CA": "CAD", "AU": "AUD", "NZ": "NZD",
         "CH": "CHF"}
NOMI_PAESI = {"US": "USA", "EU": "Eurozona", "UK": "UK", "GB": "UK", "JP": "Giappone", "CA": "Canada",
              "AU": "Australia", "NZ": "Nuova Zelanda", "CH": "Svizzera"}

# tipo EODHD (regex sul nome, minuscolo) -> (famiglia, sigla, confronto preferito tra i doppioni dello stesso istante)
# L'ordine conta: vince la prima regola che combacia. I tipi non elencati non entrano (niente rumore).
TIPI = [
    (r"interest rate decision|rate decision|cash rate|bank rate$|policy rate", ("tassi", "Tassi", None)),
    (r"^core pce price index", ("inf", "PCE core", "yoy")),
    (r"^pce price index", ("inf", "PCE", "yoy")),
    (r"^core inflation rate", ("inf", "CPI core", "yoy")),
    (r"^inflation rate$", ("inf", "CPI", "yoy")),
    (r"^producer price index$|^ppi$", ("inf", "PPI", "mom")),
    (r"^non farm payrolls$", ("lav", "NFP", None)),
    (r"^unemployment rate$", ("lav", "Disoc.", None)),
    (r"^employment change$", ("lav", "Occupati", None)),       # il "NFP" di Canada, Australia, Nuova Zelanda
    (r"^gdp growth rate$", ("cre", "PIL", "qoq")),
    (r"^retail sales$", ("cre", "Vendite", "mom")),
    (r"^ism manufacturing pmi$", ("cre", "ISM man.", None)),
    (r"^ism services pmi$|^ism non-manufacturing pmi$", ("cre", "ISM serv.", None)),
    (r"^s&p global manufacturing pmi", ("cre", "PMI man.", None)),
    (r"^s&p global services pmi", ("cre", "PMI serv.", None)),
]
_TIPI = [(re.compile(r), v) for r, v in TIPI]
SOLO_USA = {"NFP", "PCE", "PCE core", "ISM man.", "ISM serv."}
SOLO_IN = {"Occupati": {"CA", "AU", "NZ"}}       # l'"Employment Change" dell'Eurozona e' trimestrale: non e' il loro NFP
CONFRONTI = {}                 # "paese|tipo|confronto" -> righe tenute (diagnostica per l'admin)
SCARTATI = {}                  # "paese|tipo" -> quante righe scartate (solo nomi: per l'admin, mai sul sito)
MESI = {"jan": "gen", "feb": "feb", "mar": "mar", "apr": "apr", "may": "mag", "jun": "giu", "jul": "lug",
        "aug": "ago", "sep": "set", "oct": "ott", "nov": "nov", "dec": "dic"}


def tipo(nome):
    """'Inflation Rate' -> ("inf", "CPI", "yoy"), None se il tipo non interessa."""
    n = (nome or "").strip().lower()
    for r, v in _TIPI:
        if r.search(n):
            return v
    return None


def periodo_it(p):
    """'Oct. 2026' -> 'ott 2026', 'Q3 2026' -> 'T3 2026', 'Nov. 24, 2026' -> '24 nov'. Vuoto se non si legge."""
    p = (p or "").strip()
    m = re.match(r"^Q([1-4])\s+(\d{4})$", p)
    if m:
        return f"T{m.group(1)} {m.group(2)}"
    m = re.match(r"^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),\s*(\d{4})$", p)
    if m and m.group(1).lower() in MESI:
        return f"{int(m.group(2))} {MESI[m.group(1).lower()]}"
    m = re.match(r"^([A-Za-z]{3})[a-z]*\.?\s+(\d{4})$", p)
    if m and m.group(1).lower() in MESI:
        return f"{MESI[m.group(1).lower()]} {m.group(2)}"
    m = re.match(r"^([A-Za-z]{3})[a-z]*\.?$", p)          # solo il mese ("Jul"): l'anno lo aggiunge normalizza
    if m and m.group(1).lower() in MESI:
        return MESI[m.group(1).lower()]
    return ""


def _num(v):
    """Numero arrotondato (4 cifre significative bastano per un'etichetta) o None."""
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    if x != x or abs(x) == float("inf"):
        return None
    return round(x, 3)


def _ora(s):
    """'2026-11-27 13:30:00' (UTC) -> '2026-11-27T13:30Z', None se non si legge."""
    try:
        t = datetime.strptime(str(s)[:16], "%Y-%m-%d %H:%M")
    except ValueError:
        try:
            t = datetime.strptime(str(s)[:10], "%Y-%m-%d")
        except ValueError:
            return None
    return t.strftime("%Y-%m-%dT%H:%MZ")


def normalizza(righe):
    """Risposta EODHD -> {chiave: riga compatta}. Tra i doppioni dello stesso istante/paese/sigla (es. CPI mensile e
    annuale) vince il confronto preferito della sigla."""
    out, peso = {}, {}
    for r in righe or []:
        if not isinstance(r, dict):
            continue
        paese = str(r.get("country") or "").upper()
        if paese not in PAESI:
            continue
        tp = tipo(r.get("type"))
        t = _ora(r.get("date"))
        if not tp and SCARTATI is not None and len(SCARTATI) < 400:
            k = f"{paese}|{r.get('type')}"
            SCARTATI[k] = SCARTATI.get(k, 0) + 1
        if not tp or not t:
            continue
        fam, sigla, pref = tp
        if sigla in SOLO_USA and paese != "US":          # es. "Non Farm Payrolls" svizzero: altra cosa, fuori
            continue
        if sigla in SOLO_IN and paese not in SOLO_IN[sigla]:
            continue
        conf = re.sub(r"[^a-z]", "", str(r.get("comparison") or "").lower())     # "y/y", "YoY" -> "yoy"
        if len(CONFRONTI) < 300:                         # diagnostica (solo nomi): quali confronti da' EODHD per ogni tipo
            kc = f"{paese}|{r.get('type')}|{r.get('comparison')}"
            CONFRONTI[kc] = CONFRONTI.get(kc, 0) + 1
        unita = "%" if str(r.get("unit") or "").strip() == "%" else str(r.get("scale") or r.get("unit") or "").strip()[:3]
        per = periodo_it(r.get("period"))
        if per in MESI.values():                          # mese senza anno: quello del dato (dicembre letto a gennaio = anno prima)
            per = f"{per} {int(t[:4]) - (1 if list(MESI.values()).index(per) + 1 > int(t[5:7]) else 0)}"
        riga = [t, "GB" if paese == "UK" else paese, fam, sigla, per, _num(r.get("estimate")),
                _num(r.get("actual")), _num(r.get("previous")), unita]
        k = f"{t}|{riga[1]}|{sigla}"
        p = (4 if pref and conf == pref else 2 if not conf else 0) + (1 if riga[6] is not None else 0)
        if k not in out or p > peso[k]:
            out[k], peso[k] = riga, p
            # v9.86e se EODHD non ha il confronto preferito (es. CPI di ottobre solo mensile) si tiene l'altro, ma con
            #   la sigla che lo dice ("CPI m/m"): mai un mensile spacciato per annuale nella stessa serie
            if pref and conf and conf != pref:
                riga[3] = f"{sigla} {conf[0]}/{conf[-1]}".replace("y/y", "a/a")
    return out


def scarica(dal, al, get=None):
    """Tutte le notizie dei nostri paesi tra due date (estremi compresi). None se EODHD non risponde.
    v9.86 una richiesta PER PAESE e a blocchi di PASSO giorni: tutto insieme (tutti i paesi del mondo) superava il
    limite di righe per richiesta e le ultime notizie (banche centrali di fine finestra) restavano fuori."""
    if get is None:
        from . import eodhd
        get = eodhd.get
    tutte, a, rispose = [], dal, False
    while a <= al:
        b = min(al, a + timedelta(days=PASSO - 1))
        for paese in sorted({"UK" if p == "GB" else p for p in PAESI}):
            js = get("economic-events", {"from": a.isoformat(), "to": b.isoformat(), "country": paese,
                                         "limit": str(LIMITE)})
            if isinstance(js, list):
                rispose = True
                tutte += js
                if len(js) >= LIMITE:
                    log.warning("calendario economico: %s %s-%s al limite di %d righe", paese, a, b, LIMITE)
        a = b + timedelta(days=1)
    return tutte if rispose else None


def _leggi(cartella):
    try:
        with open(os.path.join(cartella, FILE), encoding="utf-8") as f:
            d = json.load(f)
        if d.get("v") == VERSIONE and isinstance(d.get("ev"), dict):
            return d
    except (OSError, ValueError):
        pass
    return {"v": VERSIONE, "ev": {}, "mesi": [], "agg": None}


def _scrivi(cartella, d):
    os.makedirs(cartella, exist_ok=True)
    f = os.path.join(cartella, FILE)
    with open(f + ".tmp", "w", encoding="utf-8") as fh:
        json.dump(d, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(f + ".tmp", f)


def _mesi_storico(oggi):
    """Quanti mesi di storico servono (dal 2020 al mese che termina la finestra recente)."""
    f = oggi - timedelta(days=INDIETRO)
    return (f.year - DAL_STORICO.year) * 12 + f.month - DAL_STORICO.month + 1


def aggiorna(cartella=CARTELLA, oggi=None, get=None, adesso=None):
    """Aggiorna l'archivio (finestra recente + storico mancante). Restituisce il numero di notizie in archivio.
    Mai bloccante: se EODHD non risponde l'archivio resta quello di prima."""
    oggi = oggi or date.today()
    adesso = adesso or datetime.now(timezone.utc)
    d = _leggi(cartella)
    ultimo = d.get("agg")
    completo = len(d.get("mesi") or []) >= _mesi_storico(oggi)
    if ultimo and completo:
        try:
            if adesso - datetime.fromisoformat(ultimo) < timedelta(hours=ORE_MIN):
                return len(d["ev"])
        except ValueError:
            pass
    cambiato = False
    # 1) storico mese per mese, solo i mesi mai scaricati (al massimo 36 per giro: il primo riempimento dura pochi giri)
    fatti, nuovi = set(d.get("mesi") or []), 0
    m = (oggi - timedelta(days=INDIETRO)).replace(day=1)
    while m >= DAL_STORICO and nuovi < 36:          # dal mese piu' recente all'indietro: il sito vede subito gli ultimi anni
        chiave = m.strftime("%Y-%m")
        prossimo = (m.replace(day=28) + timedelta(days=4)).replace(day=1)
        precedente = (m - timedelta(days=1)).replace(day=1)
        if chiave not in fatti:
            righe = scarica(m, prossimo - timedelta(days=1), get)
            if righe is None:
                log.warning("calendario economico: EODHD non risponde (storico %s)", chiave)
                break
            d["ev"].update(normalizza(righe))
            fatti.add(chiave)
            nuovi += 1
            cambiato = True
        m = precedente
    d["mesi"] = sorted(fatti)
    if SCARTATI:                                     # elenco dei tipi non usati (solo nomi) per controllare i filtri
        d["scartati"] = dict(sorted(SCARTATI.items(), key=lambda x: -x[1])[:250])
    if CONFRONTI:
        d["confronti"] = dict(sorted(CONFRONTI.items()))
    # 2) finestra recente: sostituisce le righe di quei giorni (valori usciti, orari spostati, notizie cancellate)
    dal, al = oggi - timedelta(days=INDIETRO), oggi + timedelta(days=AVANTI)
    righe = scarica(dal, al, get)
    if righe is None:
        log.warning("calendario economico: EODHD non risponde (finestra recente): resta l'archivio")
    else:
        a, b = dal.isoformat(), (al + timedelta(days=1)).isoformat()
        d["ev"] = {k: v for k, v in d["ev"].items() if not (a <= v[0][:10] < b)}
        d["ev"].update(normalizza(righe))
        d["agg"] = adesso.isoformat(timespec="minutes")
        cambiato = True
    if cambiato:
        _scrivi(cartella, d)
    log.info("calendario economico: %d notizie in archivio (%d mesi di storico)", len(d["ev"]), len(d["mesi"]))
    return len(d["ev"])


def pubblica(cartella_sito, cartella=CARTELLA, oggi=None):
    """<sito>/calendario/<VALUTA>.json = {"agg": ..., "ev": [righe in ordine di tempo]}. Restituisce le valute scritte."""
    oggi = oggi or date.today()
    d = _leggi(cartella)
    if not d["ev"]:
        return []
    da = (oggi - timedelta(days=GIORNI_SITO)).isoformat()
    per_val = {}
    visti = {}
    for r in sorted(d["ev"].values()):
        # stima "flash" / preliminare e poi dato definitivo dello stesso periodo (PMI, CPI dell'Eurozona, PIL USA in tre
        # stime): sul grafico basta la prima uscita, quella che muove il mercato
        k = (r[1], r[3], r[4])
        if r[4] and k in visti and (datetime.fromisoformat(r[0][:10]) - visti[k]).days < 75:
            continue
        visti[k] = datetime.fromisoformat(r[0][:10])
        if r[0][:10] >= da:
            per_val.setdefault(PAESI.get(r[1]), []).append(r)
    os.makedirs(os.path.join(cartella_sito, "calendario"), exist_ok=True)
    for val, righe in per_val.items():
        if not val:
            continue
        righe.sort(key=lambda r: (r[0], r[3]))
        with open(os.path.join(cartella_sito, "calendario", val + ".json"), "w", encoding="utf-8") as f:
            json.dump({"agg": d.get("agg"), "ev": righe}, f, ensure_ascii=False, separators=(",", ":"))
    return sorted(v for v in per_val if v)


def anomalie(cartella=CARTELLA, adesso=None):
    """Solo per l'admin: calendario fermo da oltre FERMO_ORE, notizie uscite da piu' di un giorno ancora senza valore."""
    adesso = adesso or datetime.now(timezone.utc)
    d = _leggi(cartella)
    out = []
    try:
        if not d.get("agg") or adesso - datetime.fromisoformat(d["agg"]) > timedelta(hours=FERMO_ORE):
            out.append(f"Calendario economico non aggiornato da oltre {FERMO_ORE} ore (ultimo: {d.get('agg') or 'mai'})")
    except ValueError:
        out.append("Calendario economico: data di aggiornamento illeggibile")
    ieri = (adesso - timedelta(days=1)).strftime("%Y-%m-%dT%H:%MZ")
    sett = (adesso - timedelta(days=8)).strftime("%Y-%m-%dT%H:%MZ")
    vuote = [r for r in d["ev"].values() if sett <= r[0] <= ieri and r[6] is None and r[2] != "tassi"]
    if len(vuote) > 5:
        out.append(f"Calendario economico: {len(vuote)} notizie dell'ultima settimana senza valore uscito")
    return out


# v9.94 SETTIMANA per il nastro "Prossimi eventi ad alto impatto" della Dashboard (04_dashboard.js).
# Il nastro nasce dall'agenda FRED + banche centrali (agenda.py): mancano ISM, l'inflazione degli altri paesi, il lavoro
# di Canada/Australia, il PIL... e non c'e' mai la STIMA degli analisti. Qui si prendono dal calendario EODHD solo i dati
# ad alto impatto dei prossimi giorni; il frontend li unisce all'agenda (stesso codice e giorno = stesso evento: si
# aggiunge solo la stima) senza toccare l'agenda usata dagli avvisi Telegram.
ALTO_IMPATTO = {"CPI", "NFP", "Occupati", "PIL", "ISM man.", "ISM serv.", "PCE"}
SOLO_USA_NASTRO = {"Vendite", "PPI"}                    # per gli USA contano anche vendite al dettaglio e prezzi alla produzione
CODICI = {("US", "NFP"): "us-nfp", ("US", "CPI"): "us-cpi", ("US", "PCE"): "us-pce", ("US", "PIL"): "us-gdp",
          ("US", "Vendite"): "us-retail-sales", ("US", "PPI"): "us-ppi", ("US", "ISM man."): "us-ism-manufacturing",
          ("US", "ISM serv."): "us-ism-services", ("EU", "CPI"): "eu-cpi", ("UK", "CPI"): "gb-cpi", ("GB", "CPI"): "gb-cpi",
          ("CA", "CPI"): "ca-cpi", ("AU", "CPI"): "au-cpi"}     # codici dell'agenda: cosi' il fumetto ha anche lo scenario
NOMI_NASTRO = {"CPI": "Inflazione (CPI)", "NFP": "Occupazione (NFP)", "Occupati": "Occupati", "PIL": "PIL",
               "ISM man.": "ISM manifatturiero", "ISM serv.": "ISM servizi", "PCE": "Inflazione (PCE)",
               "Vendite": "Vendite al dettaglio", "PPI": "Prezzi alla produzione (PPI)"}   # nome lungo (fumetto)
CORTI = {"CPI": "CPI", "NFP": "NFP", "PCE": "PCE", "PPI": "PPI", "Vendite": "Vendite"}          # nome nella pillola
GIORNI_NASTRO = 8
PAESI_NASTRO = dict(NOMI_PAESI, UK="Regno Unito", GB="Regno Unito")   # nel nastro come nell'agenda ("CPI Regno Unito")


PERCENTI = {"CPI", "CPI core", "PCE", "PCE core", "PPI", "PIL", "Vendite"}     # si leggono in percento: un valore sopra LIVELLO e' il livello di un indice
LIVELLO = 40.0


def _percento(v, paese, sigla, prima, righe):
    """v9.798 (quarta ispezione, punto 11): il precedente del PPI era 160,254, cioe' l'indice e non la variazione. Se v e' un livello si usa
    l'ultimo valore uscito in percento della stessa serie, altrimenti None (meglio nessun numero che uno sbagliato)."""
    if sigla not in PERCENTI or v is None or abs(v) < LIVELLO:
        return v
    usciti = [r for r in righe if r[1] == paese and r[3] == sigla and r[0] < prima and r[6] is not None and abs(r[6]) < LIVELLO]
    return max(usciti, key=lambda r: r[0])[6] if usciti else None


def settimana(cartella=CARTELLA, adesso=None, giorni=GIORNI_NASTRO):
    """Dati ad alto impatto da adesso a +giorni: [{"utc", "valuta", "codice", "nome", "nomeL", "periodo", "stima", "prec", "unita"}].
    Una sola uscita per (paese, dato, periodo): la stima flash, quella che muove il mercato. Mai bloccante: [] se vuoto."""
    adesso = adesso or datetime.now(timezone.utc)
    da, a = (adesso - timedelta(hours=2)).strftime("%Y-%m-%dT%H:%MZ"), (adesso + timedelta(days=giorni)).strftime("%Y-%m-%dT%H:%MZ")
    out, visti = [], set()
    righe = sorted(_leggi(cartella)["ev"].values())
    for r in righe:
        t, paese, _fam, sigla, periodo, est, _act, prev, unita = r[:9]
        if not (da <= t < a) or paese not in PAESI:
            continue
        if sigla not in ALTO_IMPATTO and not (paese == "US" and sigla in SOLO_USA_NASTRO):
            continue
        k = (paese, sigla, periodo)
        if k in visti:
            continue
        visti.add(k)
        est, prev, _act = (_percento(x, paese, sigla, t, righe) for x in (est, prev, _act))
        unita = unita or ("%" if sigla in PERCENTI else "")
        out.append({"utc": t, "valuta": PAESI[paese], "codice": CODICI.get((paese, sigla), "eo-%s-%s" % (paese.lower(), sigla)),
                    "nome": "%s %s" % (CORTI.get(sigla, NOMI_NASTRO.get(sigla, sigla)), PAESI_NASTRO.get(paese, paese)),
                    "nomeL": "%s %s" % (NOMI_NASTRO.get(sigla, sigla), PAESI_NASTRO.get(paese, paese)),
                    "periodo": periodo, "stima": est, "prec": prev, "unita": unita,
                    "att": _act})                                # v9.340 valore uscito (None prima dell'uscita)
    return out

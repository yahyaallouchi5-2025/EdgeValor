# -*- coding: utf-8 -*-
"""
live.py - v7.1 PREZZI INTRADAY (con il ritardo di borsa, ~15-20 minuti) per i Portafogli. Fonte: EODHD real-time.

FLUSSO
  workflow prezzi-live-continuo.yml (v7.24): 4 partenze al giorno, ognuna un CICLO fino a ~6 ore che ogni 15 minuti,
  se una borsa e' aperta, scarica e pubblica (prima: un giro ogni 15 minuti, ma GitHub ne avviava pochissimi):
    1) simboli in EURO degli strumenti acquistabili (STRUMENTI_UE: ISIN -> Xetra), ricordati da un giro all'altro;
    2) simboli USA usati dal modello (SPY, QQQ, GLD... + Bitcoin) e il cambio EUR/USD;
    3) UNA richiesta real-time per gruppo (fino a 15 simboli), scrive live.json nel ramo "live" (un solo commit).
  La pagina (web/js/33_live.js) legge live.json ogni minuto: prezzi in euro della card "Acquisto diretto" e
  variazione di OGGI del portafoglio nel "mese in corso". Le decisioni del modello restano sulle chiusure (EOD).
CHIAVE: solo EODHD_API_KEY dai Secrets (mai nei file o nei log). Senza chiave non fa nulla.
v7.22 AZIONARIO: nello stesso giro anche i titoli dell'Azionario coperti da EODHD (USA ed Europa) MENTRE LA LORO BORSA
  E' APERTA (+20 minuti per il ritardo), nel file separato live_az.json {"quando", "ritardo_min", "p": {ticker:
  [prezzo, chiusura di ieri, timestamp]}} letto solo dalla scheda Azionario. I titoli di borse chiuse tengono il valore
  del giro prima (stesso giorno). Circa 20.000 chiamate EODHD al giorno (1 per titolo per giro), dentro il piano.
USO: python -m cot_radar.live <cartella di uscita> [live.json del giro prima, per riusare i simboli]
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from . import eodhd
from . import portafogli as P
from .log import log

GRUPPO = 15                    # simboli per richiesta real-time
# v9.162 PREZZO DEL GRAFICO (Ya, 02/12/2026: "mettili in tempo reale"): gli strumenti che hanno il grafico EdgeValor
#   (13c_candele.js, mappa SIM + coppie forex) entrano nello stesso giro. Costo: 1 chiamata per simbolo a giro (~55 x ~64
#   giri = ~3.500 chiamate al giorno, il piano ne ha 100.000). Forex e crypto: ritardo ~1 minuto; ETF e indici ~15-20.
#   In live.json sotto "graf": {codice EODHD: {p, prev, t}}. Per ora la pagina lo mostra solo al fondatore.
_VALUTE = ["EUR", "GBP", "AUD", "NZD", "USD", "CAD", "CHF", "JPY"]
GRAFICO = ([a + b + ".FOREX" for i, a in enumerate(_VALUTE) for b in _VALUTE[i + 1:]]
           + ["XAUUSD.FOREX", "XAGUSD.FOREX", "XAUEUR.FOREX", "USDBRL.FOREX", "USDMXN.FOREX", "USDZAR.FOREX",
              "BTC-USD.CC", "ETH-USD.CC", "GSPC.INDX", "NDX.INDX", "DJI.INDX", "N225.INDX",
              "GLD.US", "SLV.US", "IWM.US", "EEM.US", "EFA.US", "USO.US", "UNG.US", "CPER.US", "BNO.US",
              "CORN.US", "SOYB.US", "WEAT.US", "CANE.US", "UGA.US",
              # v9.171 mercati del COT passati dal grafico di TradingView al nostro
              "VIX.INDX", "DXY.INDX", "SHY.US", "IEI.US", "IEF.US", "TLT.US", "ZROZ.US", "XPTUSD.FOREX", "XPDUSD.FOREX"]
           # v9.283 ETF della card Opportunita' (ritracciamenti.py): lancette della Dashboard durante la seduta USA
           + [t + ".US" for t in ("SPY", "QQQ", "DIA", "EWJ", "EWG", "EWU", "EWQ", "EWP", "EWI", "EWL", "EWA", "EWC",
                                  "EWZ", "EWY", "EWT", "EWW", "MCHI", "INDA", "XLB")])


def tempo_reale(simboli):
    """{simbolo: {"p", "prev", "t"}} dai simboli EODHD (es. SXR8.XETRA, SPY.US). Un'assenza non ferma gli altri."""
    out = {}
    for i in range(0, len(simboli), GRUPPO):
        gr = simboli[i:i + GRUPPO]
        js = eodhd.get("real-time/" + gr[0], {"s": ",".join(gr[1:])} if len(gr) > 1 else None)
        for x in (js if isinstance(js, list) else [js] if isinstance(js, dict) else []):
            c, p, prev, t = x.get("code"), x.get("close"), x.get("previousClose"), x.get("timestamp")
            if c and isinstance(p, (int, float)) and p > 0:
                out[c] = {"p": round(float(p), 4), "prev": round(float(prev), 4) if isinstance(prev, (int, float)) else None,
                          "t": int(t) if isinstance(t, (int, float)) else None}
    return out


# v9.694 LA CHIUSURA PRECEDENTE NON CAMBIA DURANTE LA STESSA SEDUTA. Dopo la fine delle contrattazioni il fornitore sposta
# "previousClose" sulla chiusura di OGGI: da quel momento la variazione del giorno diventava ~0% per tutta la sera e la
# notte (29/12 alle 00:20: SPY +0,01% con l'S&P 500 a -0,34%). Se l'ultimo prezzo e' della stessa seduta del giro prima si
# tiene la chiusura precedente gia' scritta; alla seduta nuova si prende quella nuova. Forex e crypto (sempre aperti) no.
FUSO_BORSA = {"US": "America/New_York", "XETRA": "Europe/Berlin", "TO": "America/Toronto", "AU": "Australia/Sydney"}
FUSO_INDICE = {"N225.INDX": "Asia/Tokyo", "GDAXI.INDX": "Europe/Berlin", "STOXX50E.INDX": "Europe/Berlin", "FTSEMIB.INDX": "Europe/Berlin"}


def _seduta(simbolo, t):
    """Giorno di borsa del prezzo (data locale della sua piazza)."""
    fuso = FUSO_INDICE.get(simbolo) or FUSO_BORSA.get(simbolo.rsplit(".", 1)[-1], "America/New_York")
    return datetime.fromtimestamp(t, timezone.utc).astimezone(ZoneInfo(fuso)).date()


def chiusura_ferma(simbolo, nuovo, vecchio):
    """nuovo e vecchio = {"p", "prev", "t"} dello stesso simbolo: stessa seduta -> resta la chiusura precedente di prima."""
    if not nuovo or not vecchio or not vecchio.get("prev") or not nuovo.get("t") or not vecchio.get("t"):
        return nuovo
    if simbolo.endswith((".FOREX", ".CC")) or _seduta(simbolo, nuovo["t"]) != _seduta(simbolo, vecchio["t"]):
        return nuovo
    return dict(nuovo, prev=vecchio["prev"])


def _giro_prima(prima, mappa_usa):
    """{simbolo del fornitore: valori del giro prima} dalle tre parti di live.json (grafico, ETF in euro, USA)."""
    v = dict((prima or {}).get("graf") or {})
    sim = (prima or {}).get("simboli_ue") or {}
    v.update({sim[k]: x for k, x in ((prima or {}).get("ue") or {}).items() if sim.get(k)})
    u = (prima or {}).get("usa") or {}
    v.update({s: u[t] for s, t in mappa_usa.items() if u.get(t) and s not in v})
    return v


def calcola(prima=None):
    """live.json: {"quando", "ue": {chiave: {...}}, "usa": {ticker: {...}}, "eurusd": {...}, "simboli_ue": {...}}"""
    simboli_ue = dict((prima or {}).get("simboli_ue") or {})
    for k, (_, isin, _) in P.STRUMENTI_UE.items():
        if k == "CASH":
            continue                                   # la liquidita' resta sul conto: nessun prezzo serve
        if not simboli_ue.get(k):
            s = eodhd.cerca_eur(isin)
            if s:
                simboli_ue[k] = s
    usa = sorted({P._ticker(u[0]) for u in P.UNIVERSO} | {P.LIQUIDITA[1]})
    mappa_usa = {eodhd.simbolo(t): t for t in usa if eodhd.simbolo(t)}
    tutti = list(simboli_ue.values()) + list(mappa_usa) + ["EURUSD.FOREX"]
    tutti += [s for s in GRAFICO if s not in tutti]          # v9.162 una sola richiesta per simbolo, anche se in comune
    rt = tempo_reale(tutti)
    vecchi = _giro_prima(prima, mappa_usa)
    rt = {s: chiusura_ferma(s, x, vecchi.get(s)) for s, x in rt.items()}
    return {"quando": int(time.time()), "ritardo_min": 15,
            "ue": {k: rt[s] for k, s in simboli_ue.items() if s in rt},
            "usa": {t: rt[s] for s, t in mappa_usa.items() if s in rt},
            "eurusd": rt.get("EURUSD.FOREX"), "simboli_ue": simboli_ue,
            "graf": {s: rt[s] for s in GRAFICO if s in rt}}      # v9.162 prezzo dell'ultimo giro per i grafici


# borse aperte (ora locale) per i titoli dell'Azionario: (fuso, apertura, chiusura + ritardo dei prezzi)
# v7.47 fine finestra = chiusura +40 minuti (prima +20): il ciclo gira ogni ~15-20 minuti (pausa + download), con +20 il
# giro dopo la chiusura poteva cadere fuori e restava l'ultimo prezzo di 20 minuti prima (DLTR 11/11: ore 21:39 italiane)
ORARI = {"US": ("America/New_York", "09:30", "16:40"), "EU": ("Europe/Berlin", "09:00", "18:10"),
         "TO": ("America/Toronto", "09:30", "16:40"), "AU": ("Australia/Sydney", "10:00", "16:40")}   # v7.23
RAW_AZ = "https://raw.githubusercontent.com/{repo}/live/live_az.json"
# v9.100 PREZZI LIVE DEGLI INDICI (Ya, 29/11: "prezzi live di ETF e indici"): gli ETF dell'Azionario erano gia' nel giro
# (simboli .US/.XETRA come i titoli); gli indici (.INDX) erano esclusi. Ora entrano quelli con una borsa in ORARI.
BORSA_INDICE = {"GSPC.INDX": "US", "NDX.INDX": "US", "GDAXI.INDX": "EU", "STOXX50E.INDX": "EU", "FTSEMIB.INDX": "EU"}


# v7.25 FESTIVITA': per ogni gruppo di ORARI la borsa di riferimento nel calendario (orari_borse.py, da EODHD)
CAL_BORSA = {"US": "US", "EU": "XETRA", "TO": "TO", "AU": "AU"}
_CAL = {}


def calendario():
    """calendario.json pubblicato (una lettura per processo: il ciclo del workflow riparte ogni 15 minuti)."""
    if "c" not in _CAL:
        from . import orari_borse
        _CAL["c"] = orari_borse.leggi_remoto()
    return _CAL["c"]


def aperta(borsa, adesso=None, cal=None):
    """True se la borsa ("US", "EU", "TO", "AU") e' aperta adesso: giorno feriale, NON festivo (v7.25, dal calendario
    di EODHD) e dentro l'orario (+20 minuti per il ritardo dei prezzi)."""
    fuso, da, a = ORARI[borsa]
    loc = (adesso or datetime.now(timezone.utc)).astimezone(ZoneInfo(fuso))
    if loc.weekday() >= 5 or not (da <= loc.strftime("%H:%M") <= a):
        return False
    from . import orari_borse
    cal = calendario() if cal is None else cal
    return not orari_borse.festivo(CAL_BORSA[borsa], loc.strftime("%Y-%m-%d"), cal)


def azioni_live(prima=None, adesso=None):
    """live_az.json: prezzi dei titoli dell'Azionario delle borse aperte (+ quelli del giro prima dello stesso giorno)."""
    from . import azioni as A
    adesso = adesso or datetime.now(timezone.utc)
    simboli = {}
    # v9.110 gli indici NON sono in azioni_elenco.csv ma in A.INDICI: v9.100 non li vedeva mai (live_az.json senza
    # ^GSPC ecc., controllo del 30/11). Ora si aggiungono qui, senza doppioni.
    righe = A.elenco()
    gia = {x["t"] for x in righe}
    righe = righe + [{"t": t} for t, _, _ in A.INDICI if t not in gia]
    milano = []                                        # v9.114 titoli di Milano: EODHD non li copre, prezzo da Yahoo
    for x in righe:
        s = eodhd.simbolo(x["t"])
        if not s:
            if x["t"].endswith(".MI") and aperta("EU", adesso):
                milano.append(x["t"])
            continue
        if s.endswith(".INDX"):                        # v9.100 anche gli indici, con l'orario della loro borsa
            borsa = BORSA_INDICE.get(s)
            if not borsa:                              # indici asiatici: nessun orario in ORARI, restano sulle chiusure
                continue
        else:
            borsa = s.rsplit(".", 1)[1] if s.endswith((".US", ".TO", ".AU")) else "EU"
        if aperta(borsa, adesso):
            simboli[s] = x["t"]
    rt = tempo_reale(list(simboli)) if simboli else {}
    # v9.113 FTSE MIB: il tempo reale di EODHD non copre Milano (FTSEMIB.INDX non torna mai, controllo del 30/11).
    #   Per gli indici che EODHD non restituisce si legge l'ultimo prezzo dal grafico Yahoo (stessa fonte di riserva
    #   gia' usata dall'Azionario, ritardo simile). Se anche Yahoo non risponde, la card resta sulla chiusura.
    for s, t in simboli.items():
        if s.endswith(".INDX") and s not in rt:
            v = yahoo_ultimo(t)
            if v:
                rt[s] = v
    # v9.114 Milano (40 titoli) dal grafico Yahoo, uno per volta. Se Yahoo non risponde a 3 titoli di fila ci si ferma:
    #   il giro non deve allungarsi (restano i prezzi del giro prima o la chiusura).
    falliti = 0
    for t in milano:
        if falliti >= 3:
            log.warning("live: Yahoo non risponde, salto i titoli di Milano rimasti")
            break
        v = yahoo_ultimo(t, timeout=8)
        falliti = 0 if v else falliti + 1
        if v:
            rt[t + "#y"] = v
            simboli[t + "#y"] = t
    oggi = adesso.date().isoformat()
    p = {t: v for t, v in ((prima or {}).get("p") or {}).items()
         if v and v[2] and datetime.fromtimestamp(v[2], timezone.utc).date().isoformat() == oggi}
    for s, t in simboli.items():
        if s in rt:
            v, q = rt[s], ((prima or {}).get("p") or {}).get(t)          # v9.694 stessa regola per i titoli dell'Azionario
            v = chiusura_ferma(s.replace("#y", ""), v, {"p": q[0], "prev": q[1], "t": q[2]} if q and len(q) > 2 else None)
            p[t] = [v["p"], v["prev"], v["t"]]
    return {"quando": int(time.time()), "ritardo_min": 15, "p": p}


def yahoo_ultimo(ticker, timeout=15):
    """v9.113 {"p", "prev", "t"} dall'ultimo prezzo del grafico Yahoo (meta del grafico di oggi), oppure None.
    Serve solo per gli indici che il tempo reale di EODHD non copre (FTSE MIB)."""
    from . import azioni as A
    q = urllib.parse.urlencode({"range": "1d", "interval": "5m"})
    for h in A.HOST:
        try:
            req = urllib.request.Request(A.YAHOO.format(h=h, t=urllib.parse.quote(ticker), q=q),
                                         headers={"User-Agent": "cot-radar/live"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                m = json.load(r)["chart"]["result"][0]["meta"]
            p, prev, ts = m.get("regularMarketPrice"), m.get("chartPreviousClose") or m.get("previousClose"), m.get("regularMarketTime")
            if isinstance(p, (int, float)) and p > 0:
                return {"p": round(float(p), 4), "prev": round(float(prev), 4) if isinstance(prev, (int, float)) else None,
                        "t": int(ts) if isinstance(ts, (int, float)) else None}
        except Exception as e:
            log.warning("live: Yahoo %s non risponde (%s)", ticker, getattr(e, "code", type(e).__name__))
    return None


ORE_TENUTE = 72      # v9.195 ore di candele tenute in ore.json


def ore_grafico(prima, graf, adesso=None):
    """v9.195 CANDELE ORARIE DI OGGI dai giri live (Ya, 04/12/2026: "il prezzo si muove senza la candela corrente").
    L'intraday a 1 ora di EODHD arriva con ore di ritardo: senza queste candele il grafico H1/H4 del terminale aveva
    la linea del prezzo che si muoveva da sola. A ogni giro (~15 minuti) il prezzo di ogni strumento del grafico entra
    nella candela della sua ora: apertura = primo prezzo dell'ora, massimo/minimo dei prezzi visti, chiusura = ultimo.
    -> {simbolo: [[inizio ora in secondi, o, h, l, c], ...]} delle ultime ORE_TENUTE ore."""
    out = {k: [list(x) for x in v] for k, v in ((prima or {}).items()) if isinstance(v, list)}
    limite = int((adesso or time.time()) - ORE_TENUTE * 3600)
    for sim, x in (graf or {}).items():
        p, t = x.get("p"), x.get("t")
        if not p or not t or p <= 0:
            continue
        ora = int(t) // 3600 * 3600
        c = out.setdefault(sim, [])
        if c and c[-1][0] == ora:
            u = c[-1]
            u[2], u[3], u[4] = max(u[2], p), min(u[3], p), p
        elif not c or c[-1][0] < ora:
            c.append([ora, p, p, p, p])
    return {k: [x for x in v if x[0] >= limite] for k, v in out.items() if any(x[0] >= limite for x in v)}


def _prima_az(nome="live_az.json"):
    """live_az.json (o oggi_az.json) del giro prima, dal ramo "live": titoli delle borse gia' chiuse e serie di oggi."""
    repo = os.environ.get("GITHUB_REPOSITORY")
    if not repo:
        return None
    try:
        req = urllib.request.Request(RAW_AZ.format(repo=repo).replace("live_az.json", nome), headers={"User-Agent": "cot-radar/live"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return None


def qualche_borsa_aperta(adesso=None, cal=None):
    """v7.24 True se almeno una borsa di ORARI e' aperta (il ciclo del workflow scarica solo allora)."""
    return any(aperta(b, adesso, cal) for b in ORARI)


def borsa_entro(ore=6.5, adesso=None, cal=None):
    """v9.53 STAFFETTA del ciclo live: True se una borsa di ORARI e' aperta adesso o apre entro `ore` ore.
    Il workflow, prima di chiudersi, avvia da solo il giro successivo solo se servira' (mai nel fine settimana a vuoto).
    Si controlla ogni 15 minuti della finestra: basta un istante con una borsa aperta."""
    t0 = adesso or datetime.now(timezone.utc)
    cal = calendario() if cal is None else cal
    passi = int(ore * 4) + 1
    return any(qualche_borsa_aperta(t0 + timedelta(minutes=15 * i), cal) for i in range(passi))


def main(argv):
    if "--aperta" in argv:                         # v7.24 per il ciclo del workflow: codice 0 = almeno una borsa aperta
        return 0 if qualche_borsa_aperta() else 1
    if "--staffetta" in argv:                      # v9.53 codice 0 = serve il giro successivo (borsa aperta entro 6,5 ore)
        return 0 if borsa_entro() else 1
    if not eodhd.attivo():
        log.warning("live: manca EODHD_API_KEY, niente prezzi intraday")
        return 0
    out = argv[1] if len(argv) > 1 else "."
    prima = None
    if len(argv) > 2 and os.path.exists(argv[2]):
        try:
            prima = json.load(open(argv[2], encoding="utf-8"))
        except (OSError, ValueError):
            prima = None
    dati = calcola(prima)
    try:                                           # v9.320 decisioni Fed/BCE dal comunicato ufficiale (mai bloccante)
        from . import banche_live
        dati["banche"] = banche_live.calcola((prima or {}).get("banche"))
    except Exception as e:
        log.warning("live: decisioni Fed/BCE non aggiornate (%s)", type(e).__name__)
        if (prima or {}).get("banche"):
            dati["banche"] = prima["banche"]
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "live.json"), "w", encoding="utf-8") as f:
        json.dump(dati, f, separators=(",", ":"))
    try:                                           # v9.195 candele orarie di oggi per il grafico (mai bloccante)
        with open(os.path.join(out, "ore.json"), "w", encoding="utf-8") as f:
            json.dump(ore_grafico(_prima_az("ore.json"), dati.get("graf")), f, separators=(",", ":"))
    except Exception as e:
        log.warning("live: candele orarie non aggiornate (%s)", e)
    try:                                           # v7.22 titoli dell'Azionario: mai bloccante per i Portafogli
        az = azioni_live(_prima_az())
        with open(os.path.join(out, "live_az.json"), "w", encoding="utf-8") as f:
            json.dump(az, f, separators=(",", ":"))
        print("live azioni:", len(az["p"]), "titoli")
        # v7.26 serie "Oggi" per il grafico della scheda: un punto per giro, file piccolo per titolo (oggi/<T>.json)
        from . import intraday
        from . import azioni as A
        serie = intraday.serie_oggi(_prima_az("oggi_az.json"), az["p"])
        with open(os.path.join(out, "oggi_az.json"), "w", encoding="utf-8") as f:
            json.dump(serie, f, separators=(",", ":"))
        os.makedirs(os.path.join(out, "oggi"), exist_ok=True)
        for t, punti in serie.items():
            with open(os.path.join(out, "oggi", A._nome_file(t) + ".json"), "w", encoding="utf-8") as f:
                json.dump(punti, f, separators=(",", ":"))
    except Exception as e:
        log.warning("live: titoli dell'Azionario non aggiornati (%s)", e)
    print("live:", len(dati["ue"]), "ETF in euro,", len(dati["usa"]), "USA, cambio", bool(dati["eurusd"]),
          "chiamate", eodhd.CHIAMATE["n"])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))

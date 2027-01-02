# -*- coding: utf-8 -*-
"""
bilanci_mondo.py - v9.360 CONTI ANNUALI DELLE AZIENDE FUORI DALLA SEC (Ya, 12/12/2026: "le aziende estere hanno i loro
bilanci ufficiali: Europa, Giappone, Cina, Australia, Regno Unito, Canada").

COSA FA
  Per ogni azione dell'Azionario che NON ha un bilancio SEC recente (tutte le estere, piu' le poche USA rimaste senza)
  scarica i conti annuali pubblicati dalla societa' nel suo paese, dalla stessa fonte dei prezzi dell'Azionario
  (ultimi 4 anni): utile netto, azioni in circolazione a fine anno, flusso di cassa libero, debito, cassa, patrimonio.
  Scrive <cartella>/bilanci_mondo/<TITOLO>.json:
     {"t", "val" (valuta dei conti), "agg" (giorno del download), "v", "anni": [{"a", "fine", "ricavi", "utile", "az", "fcf",
      "debito", "cassa", "pn", "attivo"}]}     (un campo mancante alla fonte resta assente: mai inventato)
A COSA SERVE  Quadro a 3 mesi delle azioni estere (quadro3m.py). I file SEC (pubblico/bilanci) non si toccano.
QUANDO  una volta a settimana per titolo (ogni titolo ha il suo giorno), subito se il file manca. Mai bloccante: un
  titolo che non risponde resta com'era e si riprova al giro dopo. Al massimo MAX_GIRO download per giro.
SOLO LIBRERIA STANDARD. Nessuna chiave. DEBUG: python -c "from cot_radar import bilanci_mondo as b; print(b.scarica('ENI.MI'))"
"""
import json
import os
import time
import urllib.parse
import urllib.request
import zlib
from datetime import date, timedelta

from .log import log

VERSIONE = 3                  # v9.836: via i ricavi negativi. v9.384: +ricavi (i file della versione 1 si riscaricano da soli, MAX_GIRO per giro)
URL = ("https://{h}.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/{t}"
       "?type={tipi}&period1=1300000000&period2={ora}")
HOST = ("query1", "query2")
# campo della fonte -> nostro campo
# ricavi: la fonte riempie quasi sempre "OperatingRevenue"; "TotalRevenue", quando c'e', ha la precedenza (vedi estrai)
CAMPI = {"annualOperatingRevenue": "ricavi", "annualTotalRevenue": "ricavi", "annualNetIncome": "utile", "annualOrdinarySharesNumber": "az", "annualFreeCashFlow": "fcf",
         "annualTotalDebt": "debito", "annualCashAndCashEquivalents": "cassa", "annualStockholdersEquity": "pn",
         "annualTotalAssets": "attivo",
         # v9.829 reddito operativo ed EBITDA: servono all'Agente per EV/EBITDA e debito/EBITDA. Arrivano con il giro
         #   settimanale di ogni titolo (nessuna versione nuova: il resto del file non cambia)
         "annualOperatingIncome": "op", "annualEBITDA": "ebitda"}
PAUSA = 0.25                  # secondi tra un titolo e l'altro
MAX_GIRO = 900                # download al massimo in un giro
MESI_SEC = 18                 # un bilancio SEC piu' vecchio di cosi' non basta: si usa questa fonte


def _nome_file(t):
    return t.replace("^", "_")


def leggi(cartella, t):
    """Conti salvati di un titolo oppure None."""
    try:
        with open(os.path.join(cartella, "bilanci_mondo", _nome_file(t) + ".json"), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def estrai(t, grezzo, oggi):
    """Risposta della fonte -> il nostro file (anni in ordine di data). None se non c'e' nemmeno un anno con l'utile."""
    anni, valuta = {}, None
    for r in ((grezzo or {}).get("timeseries") or {}).get("result") or []:
        k = ((r.get("meta") or {}).get("type") or [None])[0]
        if k not in CAMPI:
            continue
        for x in r.get(k) or []:
            v = ((x or {}).get("reportedValue") or {}).get("raw")
            fine = (x or {}).get("asOfDate")
            if v is None or not fine or (x.get("periodType") or "12M") != "12M":
                continue
            riga = anni.setdefault(fine, {"a": int(fine[:4]), "fine": fine})
            if k == "annualOperatingRevenue" and "ricavi" in riga:
                continue                                 # gia' scritto da TotalRevenue
            riga[CAMPI[k]] = v
            valuta = x.get("currencyCode") or valuta
    righe = [anni[f] for f in sorted(anni) if anni[f].get("utile") is not None]
    # v9.836 ricavi negativi (assicurazioni e holding: dentro ci sono le variazioni di valore degli investimenti, LGEN 2022): non
    #   sono vendite, quindi ne' crescita ne' margine hanno senso. Si tolgono da TUTTI gli anni: una serie a meta' ingannerebbe.
    if any(r.get("ricavi") is not None and r["ricavi"] <= 0 for r in righe):
        for r in righe:
            r.pop("ricavi", None)
    if not righe:
        return None
    return {"t": t, "val": valuta, "agg": oggi.isoformat(), "v": VERSIONE, "anni": righe}


def scarica(t, tentativi=3, timeout=20):
    """Risposta grezza della fonte per un titolo oppure None (dopo i tentativi)."""
    for k in range(tentativi):
        try:
            u = URL.format(h=HOST[k % 2], t=urllib.parse.quote(t), tipi=",".join(CAMPI), ora=int(time.time()) + 86400)
            req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (cot-radar/azioni)"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.load(r)
        except Exception as e:                           # noqa: BLE001
            log.info("bilanci mondo: %s tentativo %d fallito (%s)", t, k + 1, type(e).__name__)
            time.sleep(1.5 * (k + 1))
    return None


def _sec_recente(cartella, t, oggi):
    """True se il titolo ha un bilancio SEC con un anno chiuso da non piu' di MESI_SEC mesi."""
    try:
        with open(os.path.join(cartella, "pubblico", "bilanci", _nome_file(t) + ".json"), encoding="utf-8") as f:
            anni = json.load(f).get("anni") or []
        fine = anni[-1]["fine"]
        return (oggi.year - int(fine[:4])) * 12 + oggi.month - int(fine[5:7]) <= MESI_SEC
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return False


def aggiorna(cartella, el, oggi=None, get=None, pausa=PAUSA):
    """el = titoli dell'Azionario ({"t": ...}). Scarica i conti che mancano o sono scaduti. -> {ok, aggiornati, falliti}."""
    oggi = oggi or date.today()
    get = get or scarica
    os.makedirs(os.path.join(cartella, "bilanci_mondo"), exist_ok=True)
    ok = aggiornati = 0
    falliti = []
    for x in el or []:
        t = x.get("t") or ""
        if not t or t.startswith("^") or _sec_recente(cartella, t, oggi):
            continue
        vecchio = leggi(cartella, t) or {}
        giorno = zlib.crc32(("mondo" + t).encode()) % 7
        scaduto = vecchio.get("agg", "") < (oggi - timedelta(days=10)).isoformat() or vecchio.get("v") != VERSIONE
        if vecchio and not scaduto and not (oggi.weekday() == giorno and vecchio.get("agg") != oggi.isoformat()):
            ok += 1
            continue
        if aggiornati + len(falliti) >= MAX_GIRO:
            ok += bool(vecchio)
            continue
        nuovo = None
        try:
            nuovo = estrai(t, get(t), oggi)
        except Exception as e:                           # noqa: BLE001
            log.info("bilanci mondo: %s risposta non leggibile (%s)", t, type(e).__name__)
        if pausa:
            time.sleep(pausa)
        if not nuovo:
            falliti.append(t)                            # il file vecchio, se c'e', resta
            ok += bool(vecchio)
            continue
        with open(os.path.join(cartella, "bilanci_mondo", _nome_file(t) + ".json"), "w", encoding="utf-8") as f:
            json.dump(nuovo, f, ensure_ascii=False, separators=(",", ":"))
        aggiornati += 1
        ok += 1
    log.info("bilanci mondo: %d titoli con i conti, %d scaricati ora, %d senza risposta%s", ok, aggiornati, len(falliti),
             (" (" + ", ".join(falliti[:8]) + ")") if falliti else "")
    return {"ok": ok, "aggiornati": aggiornati, "falliti": falliti}

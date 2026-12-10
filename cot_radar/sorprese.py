"""v9.340 ESITO QUANTITATIVO DELLE NOTIZIE (Ya, 10/12/2026: "sotto le attese, quindi cosa mi aspetto? dollaro debole o
forte, per quanto? timing e volatilita'. Siamo un terminale di analisi quantitativa").

COSA CALCOLA: per ogni notizia USA ad alto impatto e per ogni esito (dato sopra, sotto o in linea con le attese; per la
Fed: tassi alzati, tagliati o invariati) cosa hanno fatto i mercati LE ALTRE VOLTE dal 2020:
  - a 60 minuti, 4 ore e 24 ore dall'annuncio: in quanti casi su quanti il prezzo era piu' alto e la variazione mediana
    (registro impatto.py: r1, r4, r24 di ogni uscita);
  - Dollaro = media delle sue 6 coppie principali con il segno del dollaro (impatto.PANIERE["USD"]);
  - Oro e S&P 500: se l'annuncio e' prima dell'apertura della borsa USA il registro intraday (GLD, SPY) non ha la
    notizia: si usa la GIORNATA (chiusura del giorno sulla chiusura del giorno prima, file d1). Meno di 8 casi intraday =
    si usa la giornata.
  - volatilita' nell'ora dell'annuncio: mediana delle "volte il normale" del dollaro (o dell'EUR/USD).

DATI: storico del calendario economico (calendario_eco.json: previsto e attuale di ogni uscita dal 2020), letto dalla
cartella "storico" se c'e', altrimenti dal ramo "storico" del repository. Mai bloccante: senza calendario niente file.
USCITA: <uscita>/impatto/sorprese.json = {"agg", "dal", "ev": {"CPI USA": {"sotto": {...}, "sopra": {...}}, ...}}
  ogni esito: {"n": casi, "x": volte il normale (mediana), "m": {"USD": {"h": [[su, n, mediana] x 60m, 4h, 24h]},
               "XAUUSD.FOREX": {"g": [su, n, mediana]}, ...}}
"""
import json
import logging
import os
import statistics as st
import urllib.request

log = logging.getLogger(__name__)

URL_CAL = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/storico/calendario_eco.json"
CARTELLA_STORICO = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storico")
# sigla del calendario -> nome della notizia nel registro impatto.py
MAPPA = {"CPI": "CPI USA", "NFP": "NFP USA", "Vendite": "Vendite USA", "PPI": "PPI USA", "PCE": "PCE USA",
         "PIL": "PIL USA", "Tassi": "Fed"}
# mercati della card: chiave -> (registro intraday, file d1 per la giornata)
MERCATI = {"EURUSD.FOREX": ("EURUSD.FOREX", None), "XAUUSD.FOREX": ("GLD.US", "XAUUSD.FOREX"),
           "GSPC.INDX": ("SPY.US", "GSPC.INDX"), "BTC-USD.CC": ("BTC-USD.CC", None)}
MIN_CASI = 8          # sotto: il mercato non si mostra per quell'esito (troppo pochi casi)
DAL = "2020-01-01"


def leggi_calendario(rete=True):
    """Storico del calendario economico (dizionario), None se non disponibile."""
    p = os.path.join(CARTELLA_STORICO, "calendario_eco.json")
    try:
        with open(p) as fh:
            return json.load(fh)
    except (OSError, ValueError):
        pass
    if not rete:
        return None
    try:
        with urllib.request.urlopen(URL_CAL, timeout=40) as r:
            return json.loads(r.read().decode())
    except Exception as e:                                    # noqa: BLE001 - mai bloccante
        log.warning("sorprese: calendario storico non letto (%s)", type(e).__name__)
        return None


def esiti(cal):
    """{(utc, notizia): "sopra"|"sotto"|"in linea"|"alzati"|"tagliati"|"invariati"} dalle uscite USA dal 2020.
    Una sola riga per uscita: la prima (il dato principale; es. CPI sull'anno prima del CPI core)."""
    out = {}
    for r in sorted((cal or {}).get("ev", {}).values()):
        t, paese, _f, sigla, _per, est, act, prev = r[:8]
        if paese != "US" or sigla not in MAPPA or t < DAL:
            continue
        k = (t, MAPPA[sigla])
        if k in out:
            continue
        if sigla == "Tassi":                                  # Fed: la decisione rispetto al tasso di prima
            if act is None or prev is None:
                continue
            out[k] = "alzati" if act > prev else "tagliati" if act < prev else "invariati"
        else:
            if act is None or est is None:
                continue
            d = round(act - est, 3)
            out[k] = "sopra" if d > 0 else "sotto" if d < 0 else "in linea"
    return out


def _conta(v):
    """[in rialzo, casi, mediana] arrotondati; None senza casi."""
    v = [x for x in v if x is not None]
    if not v:
        return None
    return [sum(1 for x in v if x > 0), len(v), round(st.median(v), 3)]


def _giornata(d1, giorno):
    """Variazione % della chiusura del giorno sulla chiusura del giorno prima (file d1), None se manca."""
    i = d1.get(giorno)
    if i is None or i[0] == 0:
        return None
    righe = d1["_r"]
    a, b = righe[i[0] - 1][4], righe[i[0]][4]
    return (b / a - 1) * 100 if a else None


def calcola(dati, cal, cart_d1=None):
    """dati = registri di impatto.prepara (lista di {"s","ev"}). Restituisce il dizionario di sorprese.json."""
    from .impatto import PANIERE
    reg = {d["s"]: {(e[0], e[1]): e for e in d["ev"]} for d in dati if d}
    D1 = {}
    for _k, (_r, f) in MERCATI.items():
        if f and cart_d1:
            try:
                with open(os.path.join(cart_d1, f + ".json")) as fh:
                    righe = json.load(fh)["d"]
                D1[f] = {r[0]: (i,) for i, r in enumerate(righe)}
                D1[f]["_r"] = righe
            except (OSError, ValueError, KeyError):
                log.info("sorprese: d1 di %s non disponibile", f)
    E = esiti(cal)
    gruppi = {}
    for k, c in E.items():
        gruppi.setdefault(k[1], {}).setdefault(c, []).append(k)
    out = {}
    for drv, per_c in gruppi.items():
        for c, chiavi in per_c.items():
            m, xs = {}, []
            # dollaro: media delle 6 coppie (segno del dollaro), almeno 4 coppie per uscita
            usd = {0: [], 1: [], 2: []}
            for k in chiavi:
                for j, col in enumerate((2, 3, 4)):
                    L = [sg * reg[s][k][col] for s, sg in PANIERE["USD"] if k in reg.get(s, {}) and reg[s][k][col] is not None]
                    if len(L) >= 4:
                        usd[j].append(sum(L) / len(L))
                X = [reg[s][k][5] for s, _ in PANIERE["USD"] if k in reg.get(s, {}) and reg[s][k][5] is not None]
                if len(X) >= 4:
                    xs.append(sum(X) / len(X))
            h = [_conta(usd[j]) for j in range(3)]
            if h[0] and h[0][1] >= MIN_CASI:
                m["USD"] = {"h": h}
            for chiave, (rs, f) in MERCATI.items():
                R = reg.get(rs, {})
                L = [R[k] for k in chiavi if k in R]
                if len(L) >= MIN_CASI:
                    m[chiave] = {"h": [_conta([x[col] for x in L]) for col in (2, 3, 4)]}
                    if chiave == "EURUSD.FOREX" and not xs:
                        xs = [x[5] for x in L if x[5] is not None]
                elif f in D1:                                  # prima dell'apertura USA: la giornata
                    g = _conta([_giornata(D1[f], k[0][:10]) for k in chiavi])
                    if g and g[1] >= MIN_CASI:
                        m[chiave] = {"g": g}
            if m:
                out.setdefault(drv, {})[c] = {"n": len(chiavi), "x": round(st.median(xs), 2) if xs else None, "m": m}
                log.info("sorprese: %s %s, %d casi, mercati %s", drv, c, len(chiavi), ",".join(sorted(m)))
    return out


def scrivi(dati, cart, uscita, adesso=None, cal=None):
    """Scrive <cart>/sorprese.json. Mai bloccante (False se non scritto)."""
    from datetime import datetime, timezone
    cal = cal if cal is not None else leggi_calendario()
    if not cal:
        log.warning("sorprese: niente calendario storico, file non aggiornato")
        return False
    ev = calcola(dati, cal, os.path.join(uscita, "d1"))
    adesso = adesso or datetime.now(timezone.utc)
    with open(os.path.join(cart, "sorprese.json"), "w") as fh:
        json.dump({"agg": adesso.strftime("%Y-%m-%dT%H:%MZ"), "dal": DAL[:4], "ev": ev}, fh, separators=(",", ":"))
    log.info("sorprese: scritte %d notizie", len(ev))
    return True

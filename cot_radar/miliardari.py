# -*- coding: utf-8 -*-
"""
miliardari.py - v9.184 PORTAFOGLI DEI GRANDI INVESTITORI DAI MODULI 13F DELLA SEC (fonte ufficiale, nessun abbonamento)

IDEA (Ya, 03/12/2026: "allora gli integri!"): come la sezione "portafogli dei miliardari" di Investing, ma alla fonte.
  Chi gestisce piu' di 100 milioni di dollari in azioni USA deposita alla SEC, ogni trimestre, il modulo 13F con TUTTE
  le posizioni a fine trimestre. Scadenza: 45 giorni dopo la fine del trimestre (per questo i dati sono "in ritardo":
  e' la legge, nessun fornitore li ha prima). Per accorciare il ritardo si aggiungono due moduli piu' veloci, depositati
  dallo stesso investitore:
    - 13D / 13G: chi supera il 5% di una societa' lo dichiara in pochi giorni (percentuale posseduta);
    - Form 4: chi possiede oltre il 10% dichiara ogni acquisto e vendita entro 2 giorni lavorativi.

COSA SI CALCOLA PER OGNI INVESTITORE (ultimo 13F-HR contro quello del trimestre prima)
  - posizioni raggruppate per CUSIP (lo stesso titolo compare su piu' righe, una per gestore interno), SOLO azioni:
    le opzioni (put/call) si contano a parte e non entrano nei pesi;
  - peso = valore della posizione / valore totale delle azioni dichiarate;
  - variazione sulle AZIONI (non sul valore, che si muove con il prezzo): nuova, aumentata, ridotta, invariata,
    venduta (c'era il trimestre prima e ora no);
  - mosse recenti: 13D/13G e Form 4 depositati DOPO la fine del trimestre del 13F.
  E fra tutti gli investitori: titoli presenti in piu' portafogli e titoli comprati da piu' investitori nel trimestre.

TICKER: il 13F riporta il CUSIP, non il ticker. Si traduce con OpenFIGI (servizio pubblico di Bloomberg, senza
  chiave: 25 richieste al minuto da 10 codici), una sola volta per CUSIP: cache in <cartella>/cusip_ticker.json.
CACHE: ogni 13F letto resta in <cartella>/sec_13f/<cik>_<numero>.json (un deposito non cambia piu').
USCITA: <cartella>/pubblico/miliardari.json (copiato nel sito come azioni/miliardari.json, cifrato Premium da premium.py)
SICUREZZA DEI DATI: se la SEC non risponde per un investitore resta la sua scheda del giro prima.
DEBUG: SEC_CONTATTO="nome email" python -m cot_radar.miliardari <cartella>
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

from .log import log

VERSIONE = 1
PAUSA = 0.13                      # ~7-8 richieste al secondo (limite SEC: 10)
TEMPO_MAX = 420                   # secondi per giro: quello che resta si fa al giro dopo
MAX_POS = 30                      # posizioni pubblicate per investitore (le altre restano nel conteggio)
MAX_VENDUTE = 10
MAX_MOSSE = 12
FIGI_MAX = 40                     # richieste OpenFIGI per giro (400 CUSIP)
URL_DEP = "https://data.sec.gov/submissions/CIK{cik:010d}.json"
URL_DIR = "https://www.sec.gov/Archives/edgar/data/{cik}/{acc}/"
URL_FIGI = "https://api.openfigi.com/v3/mapping"
# v9.367 CUSIP che OpenFIGI non traduce (emittenti esteri quotati a New York, titoli diversi dalle azioni ordinarie):
#   tabella fissa, vince su tutto. Verificati a mano il 12/12/2026. Una riga in piu' qui = una riga cliccabile in piu'.
CUSIP_NOTI = {
    "N07059210": "ASML",      # ASML Holding (registro di New York)
    "G25508105": "CRH",       # CRH plc
    "G61188127": "LBTYK",     # Liberty Global, classe C
    "N62509109": "NAMS",      # NewAmsterdam Pharma
    "H5919C104": "ONON",      # On Holding
    "74736K101": "QRVO",      # Qorvo
    "77543R102": "ROKU",      # Roku
    "934423104": "WBD",       # Warner Bros. Discovery
    "02079K404": "GOOGL",     # Alphabet, privilegiate convertibili 6,25% 2029 serie A
    "02079K602": "GOOGL",     # Alphabet, privilegiate convertibili 6,25% 2029 serie B
}
# titoli che non sono azioni ordinarie: la riga apre la societa', il nome dice di che titolo si tratta
CUSIP_NOTA = {"02079K404": "privilegiate convertibili", "02079K602": "privilegiate convertibili"}

# Elenco fisso, scelto per notorieta' e stile diverso. "cik": piu' numeri quando la societa' ha cambiato codice
# (Pershing Square dal 2026 deposita come "Pershing Square Inc."): vale il 13F piu' recente fra tutti.
INVESTITORI = [
    # v9.820 Warren Buffett ha lasciato la guida a fine 2025 ed e' morto il 1/12/2026: il portafoglio e' della societa', che oggi decide con Greg Abel
    {"id": "buffett", "chi": "Berkshire Hathaway", "fondo": "Greg Abel, dopo Warren Buffett", "cik": [1067983], "stile": "Valore"},
    {"id": "ackman", "chi": "Bill Ackman", "fondo": "Pershing Square", "cik": [2026053, 1336528], "stile": "Attivista"},
    {"id": "dalio", "chi": "Ray Dalio", "fondo": "Bridgewater Associates", "cik": [1350694], "stile": "Macro"},
    {"id": "tepper", "chi": "David Tepper", "fondo": "Appaloosa", "cik": [1656456], "stile": "Opportunista"},
    {"id": "druckenmiller", "chi": "Stanley Druckenmiller", "fondo": "Duquesne Family Office", "cik": [1536411],
     "stile": "Macro"},
    {"id": "lilu", "chi": "Li Lu", "fondo": "Himalaya Capital", "cik": [1709323], "stile": "Valore"},
    {"id": "klarman", "chi": "Seth Klarman", "fondo": "Baupost Group", "cik": [1061768], "stile": "Valore"},
    {"id": "loeb", "chi": "Dan Loeb", "fondo": "Third Point", "cik": [1040273], "stile": "Attivista"},
    {"id": "icahn", "chi": "Carl Icahn", "fondo": "Icahn Enterprises", "cik": [921669], "stile": "Attivista"},
    {"id": "smith", "chi": "Terry Smith", "fondo": "Fundsmith", "cik": [1569205], "stile": "Qualità"},
    {"id": "gates", "chi": "Bill Gates", "fondo": "Gates Foundation Trust", "cik": [1166559], "stile": "Fondazione"},
    {"id": "coleman", "chi": "Chase Coleman", "fondo": "Tiger Global", "cik": [1167483], "stile": "Crescita"},
    {"id": "pabrai", "chi": "Mohnish Pabrai", "fondo": "Dalal Street", "cik": [1549575], "stile": "Valore"},
]
FORM_VELOCI = ("SCHEDULE 13D", "SCHEDULE 13D/A", "SCHEDULE 13G", "SCHEDULE 13G/A", "4")


# --------------------------------------------------------------------------- utilita'
def _ua():
    c = os.environ.get("SEC_CONTATTO", "").strip()
    return f"EdgeValor {c}" if c else ""


def _scarica(url, ua, timeout=60, dati=None, intest=None):
    """Byte della risposta, None se errore (un solo tentativo: il giro dopo riprova)."""
    try:
        h = {"User-Agent": ua, "Accept-Encoding": "identity"}
        h.update(intest or {})
        req = urllib.request.Request(url, data=dati, headers=h)
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if e.code != 404:
            log.warning("13F %s: HTTP %s", url.rsplit("/", 2)[-2:], e.code)
    except Exception as e:
        log.warning("13F %s: %s", url.rsplit("/", 2)[-2:], type(e).__name__)
    finally:
        time.sleep(PAUSA)
    return None


def _leggi(f):
    try:
        with open(f, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return None


def _scrivi(f, dati):
    os.makedirs(os.path.dirname(f), exist_ok=True)
    tmp = f + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(dati, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, f)


def _num(v):
    try:
        return float(str(v).replace(",", ""))
    except (TypeError, ValueError):
        return None


def _senza_ns(root):
    """Toglie i namespace XML: i tag si cercano per nome semplice."""
    for el in root.iter():
        if isinstance(el.tag, str) and "}" in el.tag:
            el.tag = el.tag.split("}", 1)[1]
    return root


def _chiave(nome):
    """Prime due parole del nome, senza punteggiatura: "Alphabet Inc" e "ALPHABET INC CL C" -> "ALPHABET INC";
    serve a contare una volta sola le societa' con piu' classi (GOOG / GOOGL) e a riconoscere i nomi."""
    w = re.sub(r"[^A-Z0-9 ]", " ", (nome or "").upper()).split()
    w = [x for x in w if x not in ("THE", "INC", "CORP", "CO", "LTD", "PLC", "NV", "SA", "LP", "LLC", "HLDGS", "HLDG",
                                   "HOLDINGS", "HOLDING", "GROUP", "DEL", "NEW", "CL", "CLASS", "COM", "LIMITED", "AG", "COMPANY",
                                   "INCORPORATED", "CORPORATION", "SE", "ADR") and len(x) > 1]
    return " ".join(w[:2])


def _data_us(s):
    """'09/30/2026' o '09-30-2026' -> '2026-09-30'; '2026-09-30' resta com'e'."""
    s = (s or "").strip()
    m = re.match(r"(\d{2})[/-](\d{2})[/-](\d{4})", s)
    return f"{m.group(3)}-{m.group(1)}-{m.group(2)}" if m else s[:10]


# --------------------------------------------------------------------------- 1) depositi di un investitore
def depositi(cik, ua):
    """Elenco dei depositi recenti (dal piu' nuovo): [{form, d, periodo, acc, doc, cik}] oppure None."""
    b = _scarica(URL_DEP.format(cik=cik), ua)
    if not b:
        return None
    try:
        r = json.loads(b)["filings"]["recent"]
    except (ValueError, KeyError):
        return None
    return [{"form": r["form"][i], "d": r["filingDate"][i], "periodo": r["reportDate"][i] or "",
             "acc": r["accessionNumber"][i], "doc": r["primaryDocument"][i], "cik": cik}
            for i in range(len(r["form"]))]


def ultimi_13f(dep):
    """Gli ultimi due 13F-HR di periodi diversi (il piu' nuovo prima). Gli emendamenti (13F-HR/A) non si usano."""
    out, visti = [], set()
    for x in sorted((x for x in dep if x["form"] == "13F-HR" and x["periodo"]), key=lambda x: (x["periodo"], x["d"]),
                    reverse=True):
        if x["periodo"] not in visti:
            visti.add(x["periodo"])
            out.append(x)
        if len(out) == 2:
            break
    return out


# --------------------------------------------------------------------------- 2) lettura di un 13F
def tabella(xml_byte):
    """Righe della tabella delle posizioni (information table) -> {chiave: posizione} raggruppate per CUSIP.
    chiave = CUSIP per le azioni, CUSIP+PUT/CALL per le opzioni."""
    root = _senza_ns(ET.fromstring(xml_byte))
    pos = {}
    for it in root.iter("infoTable"):
        cusip = (it.findtext("cusip") or "").strip().upper()
        if not cusip:
            continue
        pc = (it.findtext("putCall") or "").strip().upper()
        tipo = (it.findtext("shrsOrPrnAmt/sshPrnamtType") or "SH").strip().upper()
        k = cusip + ("_" + pc if pc else "")
        p = pos.setdefault(k, {"cusip": cusip, "nome": (it.findtext("nameOfIssuer") or "").strip(),
                               "classe": (it.findtext("titleOfClass") or "").strip(), "val": 0.0, "az": 0.0,
                               "opz": pc or None, "prn": tipo == "PRN"})
        p["val"] += _num(it.findtext("value")) or 0
        p["az"] += _num(it.findtext("shrsOrPrnAmt/sshPrnamt")) or 0
    return pos


def leggi_13f(f, ua, cartella):
    """Posizioni di un deposito 13F (dalla cache se gia' letto): {"periodo", "d", "acc", "pos"} oppure None."""
    cache = os.path.join(cartella, "sec_13f", f"{f['cik']}_{f['acc']}.json")
    x = _leggi(cache)
    if x and x.get("v") == VERSIONE:
        return x
    base = URL_DIR.format(cik=f["cik"], acc=f["acc"].replace("-", ""))
    idx = _scarica(base + "index.json", ua)
    if not idx:
        return None
    try:
        nomi = [i["name"] for i in json.loads(idx)["directory"]["item"]]
    except (ValueError, KeyError):
        return None
    # la tabella e' l'XML che non e' primary_doc.xml (nome libero: "60471.xml", "infotable.xml"...)
    cand = [n for n in nomi if n.lower().endswith(".xml") and n.lower() != "primary_doc.xml"]
    pos = None
    for n in cand:
        b = _scarica(base + n, ua)
        if b and b"infoTable" in b:
            try:
                pos = tabella(b)
            except ET.ParseError:
                pos = None
            break
    if pos is None:
        return None
    # alcuni gestori scrivono ancora il valore in MIGLIAIA di dollari (regola precedente al 2023): se il prezzo
    # implicito mediano (valore / azioni) e' sotto 0,50 $ il valore si moltiplica per 1000
    px = sorted(p["val"] / p["az"] for p in pos.values() if p["az"] and not p["opz"] and not p["prn"])
    if px and px[len(px) // 2] < 0.5:
        for p in pos.values():
            p["val"] *= 1000
    x = {"v": VERSIONE, "periodo": f["periodo"], "d": f["d"], "acc": f["acc"], "cik": f["cik"],
         "link": base, "pos": pos}
    _scrivi(cache, x)
    return x


# --------------------------------------------------------------------------- 3) confronto fra due trimestri
def confronta(ora, prima):
    """Posizioni in azioni dell'ultimo 13F con peso e variazione rispetto al trimestre prima, piu' le vendute.
    Restituisce (posizioni ordinate per valore, vendute ordinate per valore di prima, riepilogo)."""
    az = {k: p for k, p in ora["pos"].items() if not p["opz"] and not p["prn"] and p["val"] > 0}
    opz = [p for p in ora["pos"].values() if p["opz"]]
    tot = sum(p["val"] for p in az.values()) or 1
    pr = {k: p for k, p in ((prima or {}).get("pos") or {}).items() if not p["opz"] and not p["prn"] and p["val"] > 0}
    righe = []
    for k, p in az.items():
        q = pr.get(k)
        if prima is None:
            var, pct = None, None
        elif not q:
            var, pct = "nuova", None
        else:
            d = (p["az"] - q["az"]) / q["az"] * 100 if q["az"] else 0
            var, pct = ("aumentata" if d >= 1 else "ridotta" if d <= -1 else "invariata"), round(d, 1)
        righe.append({"cusip": p["cusip"], "nome": p["nome"], "peso": round(p["val"] / tot * 100, 2),
                      "val": round(p["val"]), "az": round(p["az"]), "var": var, "pct": pct})
    righe.sort(key=lambda r: -r["val"])
    vendute = sorted(({"cusip": q["cusip"], "nome": q["nome"], "val_prima": round(q["val"]), "az_prima": round(q["az"])}
                      for k, q in pr.items() if k not in az), key=lambda r: -r["val_prima"]) if prima else []
    pesi = [r["peso"] for r in righe]
    rie = {"tot": round(tot), "n": len(righe), "top10": round(sum(pesi[:10]), 1), "opzioni": len(opz),
           "nuove": sum(r["var"] == "nuova" for r in righe), "aumentate": sum(r["var"] == "aumentata" for r in righe),
           "ridotte": sum(r["var"] == "ridotta" for r in righe), "n_vendute": len(vendute),
           "tot_prima": round(sum(q["val"] for q in pr.values())) if prima else None}
    return righe, vendute, rie


# --------------------------------------------------------------------------- 4) mosse piu' veloci (13D/G, Form 4)
def _xml_doc(f):
    """Il primaryDocument indica la versione impaginata ("xslF345X06/ownership.xml"): l'XML vero e' senza prefisso."""
    return f["doc"].split("/", 1)[1] if "/" in f["doc"] and f["doc"].startswith("xsl") else f["doc"]


def mossa(f, ua):
    """Una riga {d, form, nome, cusip, t, quota, az, val, tipo, link} da un 13D/13G (XML dal 2025) o da un Form 4."""
    if not f["doc"].lower().endswith(".xml"):
        return None                                   # vecchi depositi in testo: non si leggono
    base = URL_DIR.format(cik=f["cik"], acc=f["acc"].replace("-", ""))
    b = _scarica(base + _xml_doc(f), ua)
    if not b:
        return None
    try:
        r = _senza_ns(ET.fromstring(b))
    except ET.ParseError:
        return None
    riga = {"d": f["d"], "form": f["form"], "link": base, "t": None, "cusip": None, "quota": None, "az": None,
            "val": None, "tipo": None}
    if f["form"] == "4":
        riga["nome"] = (r.findtext(".//issuerName") or "").strip()
        riga["t"] = (r.findtext(".//issuerTradingSymbol") or "").strip().upper() or None
        if riga["t"] in ("NONE", "N/A", "NA"):
            riga["t"] = None
        acq = ven = val_a = val_v = 0.0
        for tr in r.iter("nonDerivativeTransaction"):
            cod = (tr.findtext(".//transactionCode") or "").strip()
            q = _num(tr.findtext(".//transactionShares/value")) or 0
            px = _num(tr.findtext(".//transactionPricePerShare/value")) or 0
            if cod == "P":
                acq, val_a = acq + q, val_a + q * px
            elif cod == "S":
                ven, val_v = ven + q, val_v + q * px
        if not acq and not ven:
            return None                                   # solo regali, conversioni, ecc.
        riga["tipo"] = "acquisto" if acq >= ven else "vendita"
        riga["az"] = round(acq if acq >= ven else ven)
        riga["val"] = round(val_a if acq >= ven else val_v) or None
        dopo = _num(r.findtext(".//postTransactionAmounts/sharesOwnedFollowingTransaction/value"))
        riga["az_dopo"] = round(dopo) if dopo is not None else None
    else:
        riga["nome"] = (r.findtext(".//issuerName") or "").strip()
        riga["cusip"] = (r.findtext(".//issuerCusipNumber") or r.findtext(".//issuerCusip") or "").strip().upper() or None
        q = r.findtext(".//classPercent") or r.findtext(".//percentOfClass")
        riga["quota"] = _num(q)
        riga["tipo"] = "quota"
    return riga if riga["nome"] else None


# --------------------------------------------------------------------------- 5) CUSIP -> ticker (OpenFIGI)
def _figi(gruppo, ua, borsa):
    """Una richiesta OpenFIGI (al massimo 10 CUSIP): [lista dei risultati] oppure None (limite o errore)."""
    q = [dict({"idType": "ID_CUSIP", "idValue": c}, **({"exchCode": "US"} if borsa else {})) for c in gruppo]
    b = _scarica(URL_FIGI, ua, dati=json.dumps(q).encode(), intest={"Content-Type": "application/json"})
    time.sleep(2.4)                                        # 25 richieste al minuto senza chiave
    try:
        return [r.get("data") or [] for r in json.loads(b)] if b else None
    except (ValueError, AttributeError):
        return None


def _scegli(dati):
    """Ticker di una borsa USA (codici che iniziano con U: UN, UW, UQ...), azioni prima di tutto."""
    az = [d for d in dati if d.get("marketSector") == "Equity" and (d.get("exchCode") or "").startswith("U")]
    if az:
        return (az[0].get("ticker") or "").replace("/", "-")
    # v9.367 senza quotazione USA nella risposta: la quotazione di riflesso in Messico ha il ticker USA + "*" (QRVO*, ROKU*)
    mx = [d for d in dati if d.get("securityType") == "Common Stock" and (d.get("exchCode") or "") in ("MM", "MF", "MU")
          and (d.get("ticker") or "").endswith("*")]
    return mx[0]["ticker"][:-1].replace("/", "-") if mx else ""


def _per_nome(ua, cartella):
    """{chiave del nome: ticker} dall'elenco ufficiale SEC (company_tickers.json), solo nomi senza doppioni."""
    b = _scarica("https://www.sec.gov/files/company_tickers.json", ua)
    try:
        el = json.loads(b).values() if b else []
    except ValueError:
        el = []
    out, doppi = {}, set()
    for x in el:
        k = _chiave(x.get("title"))
        if k in out and out[k] != x["ticker"]:
            doppi.add(k)
        out.setdefault(k, x["ticker"])
    return {k: v.replace(".", "-") for k, v in out.items() if k not in doppi}


def tickers(nomi, cartella, ua):
    """{cusip: ticker | ""} per {cusip: nome}. Cache; per i CUSIP nuovi: 1) OpenFIGI borsa USA, 2) OpenFIGI tutte le
    borse (si tiene la quotazione USA), 3) nome nell'elenco SEC (emittenti esteri: ASML, Smurfit Westrock...)."""
    f = os.path.join(cartella, "cusip_ticker.json")
    mappa = _leggi(f) or {}
    fissi = {c: t for c, t in CUSIP_NOTI.items() if c in nomi and mappa.get(c) != t}
    if fissi:                                              # v9.367 tabella fissa: vince sulla cache
        mappa.update(fissi)
        _scrivi(f, mappa)
        log.info("13F: %d CUSIP dalla tabella fissa (%s)", len(fissi), ", ".join(sorted(fissi.values())))
    nuovi = [c for c in nomi if c and c not in mappa]
    if not nuovi:
        return mappa
    trovati, fatte = {}, 0
    for borsa in (True, False):
        manca = [c for c in nuovi if not trovati.get(c)]
        for i in range(0, len(manca), 10):
            if fatte >= FIGI_MAX:
                break
            ris = _figi(manca[i:i + 10], ua, borsa)
            fatte += 1
            if ris is None:
                fatte = FIGI_MAX                           # limite raggiunto: il resto al giro dopo
                break
            for c, dati in zip(manca[i:i + 10], ris):
                trovati[c] = (dati[0].get("ticker") or "").replace("/", "-") if borsa and dati else _scegli(dati)
    manca = [c for c in nuovi if c in trovati and not trovati[c]]
    if manca:
        pn = _per_nome(ua, cartella)
        for c in manca:
            trovati[c] = pn.get(_chiave(nomi[c]), "")
    # si salvano solo i ticker trovati: i CUSIP senza risposta si richiedono al giro dopo (entro FIGI_MAX)
    mappa.update({c: t for c, t in trovati.items() if t})
    _scrivi(f, mappa)
    return mappa


# --------------------------------------------------------------------------- 6) tutto insieme
def scheda(inv, ua, cartella):
    """Scheda di un investitore oppure None (SEC non raggiunta)."""
    dep = []
    for c in inv["cik"]:
        x = depositi(c, ua)
        if x is None:
            return None
        dep += x
    ult = ultimi_13f(dep)
    if not ult:
        return None
    ora = leggi_13f(ult[0], ua, cartella)
    if not ora:
        return None
    prima = leggi_13f(ult[1], ua, cartella) if len(ult) > 1 else None
    pos, vendute, rie = confronta(ora, prima)
    # mosse veloci depositate dopo la fine del trimestre del 13F (solo quelle dello stesso investitore)
    veloci = [f for f in dep if f["form"] in FORM_VELOCI and f["d"] > ora["periodo"]]
    veloci.sort(key=lambda f: f["d"], reverse=True)
    mosse = []
    for f in veloci[:MAX_MOSSE * 2]:
        m = mossa(f, ua)
        if m and _chiave(m["nome"]) == _chiave(inv["fondo"]):
            m = None                                       # deposito sulla societa' dell'investitore stesso
        if m:
            mosse.append(m)
        if len(mosse) >= MAX_MOSSE:
            break
    return {"id": inv["id"], "chi": inv["chi"], "fondo": inv["fondo"], "stile": inv["stile"],
            "periodo": ora["periodo"], "depositato": ora["d"], "link": ora["link"],
            "periodo_prima": prima["periodo"] if prima else None, **rie,
            "pos": pos[:MAX_POS], "tutte": [(r["cusip"], r["var"]) for r in pos], "vendute": vendute[:MAX_VENDUTE],
            "mosse": mosse}


def consenso(schede, mappa):
    """Fra tutti gli investitori: societa' presenti in piu' portafogli, comprate e vendute da piu' investitori.
    Si conta per societa' (chiave del nome), non per CUSIP: Alphabet classe A e classe C contano una volta."""
    nomi, cusip_di = {}, {}
    for s in schede:
        for r in s["pos"] + s["vendute"]:
            k = _chiave(r["nome"])
            nomi.setdefault(k, r["nome"])
            cusip_di.setdefault(k, r["cusip"])
    dentro, comprati, venduti = {}, {}, {}
    for s in schede:
        cc = {r["cusip"]: _chiave(r["nome"]) for r in s["pos"] + s["vendute"]}
        for c, var in s.pop("tutte", []):
            k = cc.get(c)
            if not k:
                continue
            dentro.setdefault(k, set()).add(s["id"])
            if var in ("nuova", "aumentata"):
                comprati.setdefault(k, set()).add(s["id"])
            elif var == "ridotta":
                venduti.setdefault(k, set()).add(s["id"])
        for v in s.get("vendute") or []:
            venduti.setdefault(_chiave(v["nome"]), set()).add(s["id"])

    def lista(d):
        x = [{"cusip": cusip_di[k], "t": mappa.get(cusip_di[k]) or None, "nome": nomi[k], "chi": sorted(v)}
             for k, v in d.items() if len(v) >= 2 and k in nomi]
        return sorted(x, key=lambda r: (-len(r["chi"]), r["nome"]))[:15]
    return {"piu_presenti": lista(dentro), "piu_comprati": lista(comprati), "piu_venduti": lista(venduti)}


def aggiorna(cartella, oggi=None):
    """Scrive pubblico/miliardari.json. Mai bloccante: chi non si legge resta come al giro prima."""
    ua = _ua()
    if not ua:
        log.warning("13F: manca il contatto SEC_CONTATTO, resta il file di prima")
        return None
    uscita = os.path.join(cartella, "pubblico", "miliardari.json")
    vecchio = {s["id"]: s for s in (_leggi(uscita) or {}).get("investitori") or []}
    inizio, schede, letti = time.time(), [], 0
    for inv in INVESTITORI:
        s = None
        if time.time() - inizio < TEMPO_MAX:
            try:
                s = scheda(inv, ua, cartella)
            except Exception as e:                        # un investitore non blocca gli altri
                log.warning("13F %s: %s", inv["id"], type(e).__name__)
        if s:
            letti += 1
        else:
            s = vecchio.get(inv["id"])
            if s:
                s = dict(s, chi=inv["chi"], fondo=inv["fondo"], tutte=[(r["cusip"], r["var"]) for r in s["pos"]])
        if s:
            schede.append(s)
    if not letti:
        log.warning("13F: SEC non raggiunta, resta il file di prima")
        return None
    nomi = {r["cusip"]: r["nome"] for s in schede for r in s["pos"] + s["vendute"] + s["mosse"] if r.get("cusip")}
    mappa = tickers(nomi, cartella, ua)
    for s in schede:
        for r in s["pos"] + s["vendute"] + s["mosse"]:
            if not r.get("t") and r.get("cusip"):
                r["t"] = mappa.get(r["cusip"]) or None
            if r.get("cusip") in CUSIP_NOTA:               # v9.367 non e' un'azione ordinaria: il sito lo scrive dopo il nome
                r["cl"] = CUSIP_NOTA[r["cusip"]]
    cons = consenso(schede, mappa)
    out = {"v": VERSIONE, "agg": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
           "investitori": schede, **cons}
    _scrivi(uscita, out)
    log.info("13F: %d investitori (%d letti ora)", len(schede), letti)
    return out


if __name__ == "__main__":
    r = aggiorna(sys.argv[1] if len(sys.argv) > 1 else ".")
    for s in (r or {}).get("investitori") or []:
        print(f"{s['chi']:22} {s['periodo']} {s['tot'] / 1e9:8.1f} mld  {s['n']:4} pos  top10 {s['top10']}%  "
              f"nuove {s['nuove']} vendute {s['vendute']}  mosse {len(s['mosse'])}  1a: {s['pos'][0]['nome']} "
              f"{s['pos'][0].get('t')} {s['pos'][0]['peso']}%")

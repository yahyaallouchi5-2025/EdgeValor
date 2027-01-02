# -*- coding: utf-8 -*-
"""
etf_dentro.py - v9.836 CHE COSA C'E' DENTRO UN ETF: primi titoli, pesi, concentrazione (Ya, 02/01/2027).

PERCHE': l'Agente rispondeva "il peso dei primi cinque titoli non ce l'ho". Gli ETF americani depositano alla SEC
l'elenco completo dei titoli con il peso (modulo N-PORT): fonte ufficiale, pubblica, senza chiavi. Per gli indici che
in Europa si comprano con altri ETF (MSCI World, Nasdaq 100, S&P 500...) i pesi dell'indice sono gli stessi.

FLUSSO (uno alla settimana basta: il modulo cambia ogni tre mesi):
  1. company_tickers_mf.json: dalla sigla (IVV) al fondo (CIK e serie, perche' una casa deposita per decine di fondi);
  2. elenco dei depositi NPORT-P di quella serie (formato Atom di EDGAR): si prende il piu' recente;
  3. primary_doc.xml del deposito: una voce per titolo con nome e peso (pctVal), gia' in percentuale del patrimonio.
REGOLE: due classi della stessa societa' (Alphabet A e C) restano separate nei titoli e si sommano nelle societa';
  liquidita', fondi monetari e derivati non sono titoli; il dato porta sempre la sua data (esce circa 60 giorni dopo).
SICUREZZA: un fondo che non si legge tiene il dato di prima; un deposito con pesi che non tornano si scarta.
USCITA: <cartella>/pubblico/etf_dentro.json {"agg","e":{"IVV":{"n","data","quanti","t":[[nome,peso]..10],"p5","p10","dep"}}}
DEBUG: SEC_CONTATTO=... python -m cot_radar.etf_dentro <cartella>
"""
import json
import os
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import date, datetime, timezone

from .log import log
from .miliardari import _leggi, _scarica, _scrivi, _ua

VERSIONE = 1
GIORNI = 7                     # ogni quanto si ricontrolla un fondo
TEMPO_MAX = 240                # secondi per giro: chi resta si fa al giro dopo
URL_MF = "https://www.sec.gov/files/company_tickers_mf.json"
URL_SERIE = ("https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK={serie}&type=NPORT-P&dateb=&owner=include"
             "&count=10&output=atom")
URL_XML = "https://www.sec.gov/Archives/edgar/data/{cik}/{acc}/primary_doc.xml"
# sigla -> indice che segue (nome per l'utente). Solo fondi aperti: SPY e DIA sono "unit trust" con regole diverse
FONDI = {
    "IVV": "S&P 500", "QQQ": "Nasdaq 100", "QQQM": "Nasdaq 100", "URTH": "MSCI World", "ACWI": "MSCI ACWI",
    "VT": "azioni di tutto il mondo", "IWM": "Russell 2000", "EFA": "MSCI EAFE", "EEM": "MSCI Emerging Markets",
    "IEMG": "MSCI Emerging Markets IMI", "MCHI": "MSCI China", "INDA": "MSCI India", "EWJ": "MSCI Japan",
    "EWI": "MSCI Italy 25/50", "EWG": "MSCI Germany", "EZU": "MSCI EMU", "IEUR": "MSCI Europe IMI",
    "SOXX": "semiconduttori USA", "SMH": "semiconduttori", "XLK": "tecnologia S&P 500", "XLF": "finanza S&P 500",
    "XLV": "salute S&P 500", "XLE": "energia S&P 500", "XLU": "servizi pubblici S&P 500", "XLI": "industria S&P 500",
    "XLP": "beni di prima necessità S&P 500", "XLY": "consumi S&P 500", "XLB": "materiali S&P 500",
    "XLC": "comunicazione S&P 500", "XLRE": "immobiliare S&P 500", "VNQ": "immobiliare USA", "QUAL": "MSCI USA Quality",
    "MTUM": "MSCI USA Momentum", "USMV": "MSCI USA Minimum Volatility", "GDX": "miniere d'oro", "RSP": "S&P 500 a peso uguale",
}
# categorie del modulo che sono azioni: EC azioni ordinarie, EP privilegiate. Il resto (fondi monetari, derivati) non conta
AZIONI = {"EC", "EP"}


def _ns(t):
    return t.rsplit("}", 1)[-1]


def serie_di(grezzo):
    """company_tickers_mf.json -> {sigla: (cik, serie)}."""
    try:
        j = json.loads(grezzo)
        f = {n: i for i, n in enumerate(j["fields"])}
        return {str(r[f["symbol"]]).upper(): (int(r[f["cik"]]), str(r[f["seriesId"]])) for r in j["data"]}
    except (ValueError, KeyError, TypeError, IndexError):
        return {}


def ultimo_deposito(atom):
    """Il deposito NPORT-P piu' recente dell'elenco Atom -> numero con i trattini, oppure ''."""
    try:
        r = ET.fromstring(atom)
    except ET.ParseError:
        return ""
    v = []
    for e in r.iter():
        if _ns(e.tag) != "entry":
            continue
        c = {_ns(x.tag): (x.text or "").strip() for x in e.iter()}
        acc, d, form = c.get("accession-number", ""), c.get("filing-date", ""), c.get("filing-type", "NPORT-P")
        if re.fullmatch(r"\d{10}-\d{2}-\d{6}", acc) and form.startswith("NPORT-P"):
            v.append((d, acc))
    return max(v)[1] if v else ""


# "APPLE INC" -> "Apple", "Alphabet Inc Class A" -> "Alphabet A"
def bel_nome(n, titolo=""):
    testo = f" {n} ".replace(",", " ").replace(".", " ")
    cl = re.search(r"\b(?:class|cl)\s+([A-C])\b", f"{n} {titolo}", re.I)
    testo = re.sub(r"\b(?:class|cl)\s+[A-C]\b", " ", testo, flags=re.I)
    testo = re.sub(r"\b(?:inc|corp|corporation|co|company|ltd|limited|plc|nv|sa|ag|se|holdings?|group|the|/\w+/)\b", " ",
                   testo, flags=re.I)
    testo = re.sub(r"\s+", " ", testo.replace("&amp;", "&")).strip(" -&/")
    testo = " ".join(p if (len(p) <= 3 and p.isupper() and not re.search("[AEIOU]", p)) or not p.isupper()
                     else p.capitalize() for p in testo.split(" ")) or str(n)
    return testo, (cl.group(1).upper() if cl else "")


def leggi(xml_byte):
    """primary_doc.xml -> {"data","quanti","t","p5","p10"} oppure None se i conti non tornano."""
    try:
        r = ET.fromstring(xml_byte)
    except ET.ParseError:
        return None
    data, righe, tot = "", [], 0.0
    for e in r.iter():
        k = _ns(e.tag)
        if k == "repPdDate":
            data = (e.text or "").strip()[:10]
        if k != "invstOrSec":
            continue
        c = {}
        for x in e.iter():
            c.setdefault(_ns(x.tag), (x.text or "").strip())
            if _ns(x.tag) == "assetConditional":
                c["assetCat"] = ""
        try:
            p = float(c.get("pctVal") or "nan")
        except ValueError:
            continue
        if p != p or c.get("assetCat") not in AZIONI or p <= 0:
            continue
        tot += p
        righe.append((p, *bel_nome(c.get("name", ""), c.get("title", ""))))
    # un fondo azionario e' quasi tutto in azioni: se la somma e' lontana da 100 il modulo non e' quello giusto
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", data) or len(righe) < 15 or not 85 <= tot <= 103:
        return None
    righe.sort(reverse=True)
    doppi = {n for _, n, _ in righe[:30] if sum(1 for _, m, _ in righe[:30] if m == n) > 1}
    t = [[f"{n} {cl}".strip() if n in doppi else n, round(p, 2)] for p, n, cl in righe]
    return {"data": data, "quanti": len(t), "t": t[:10], "p5": round(sum(x[1] for x in t[:5]), 1),
            "p10": round(sum(x[1] for x in t[:10]), 1)}


def aggiorna(cartella, oggi=None, scarica=_scarica):
    """Scrive pubblico/etf_dentro.json. -> numero di ETF nel file. Mai bloccante: chi non si legge resta com'era."""
    ua, oggi = _ua(), oggi or date.today()
    f = os.path.join(cartella, "pubblico", "etf_dentro.json")
    prima = _leggi(f) or {}
    e = dict(prima.get("e") or {}) if prima.get("v") == VERSIONE else {}
    da_fare = [k for k in FONDI if not (k in e and (oggi - date.fromisoformat(e[k]["visto"])).days < GIORNI)]
    if not da_fare:
        return len(e)
    if not ua:
        log.warning("ETF dentro: manca SEC_CONTATTO, resta il file di prima")
        return len(e)
    mappa, fine, fatti, no = serie_di(scarica(URL_MF, ua) or b""), time.time() + TEMPO_MAX, 0, []
    for k in da_fare:
        if time.time() > fine:
            break
        if k not in mappa:
            no.append(k)
            continue
        cik, s = mappa[k]
        acc = ultimo_deposito(scarica(URL_SERIE.format(serie=s), ua) or b"<x/>")
        if acc and k in e and e[k].get("dep") == acc:      # nessun deposito nuovo: si segna solo il controllo
            e[k]["visto"] = oggi.isoformat()
            continue
        d = leggi(scarica(URL_XML.format(cik=cik, acc=acc.replace("-", "")), ua) or b"") if acc else None
        if not d:
            no.append(k)
            continue
        e[k] = dict(d, n=FONDI[k], dep=acc, visto=oggi.isoformat())
        fatti += 1
    if e:
        _scrivi(f, {"v": VERSIONE, "agg": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "e": e})
    log.info("ETF dentro: %d aggiornati, %d nel file%s", fatti, len(e), ", non letti: " + " ".join(no) if no else "")
    return len(e)


if __name__ == "__main__":
    aggiorna(sys.argv[1] if len(sys.argv) > 1 else "dati_azioni")

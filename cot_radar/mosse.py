# -*- coding: utf-8 -*-
"""
mosse.py - v9.722 LE MOSSE DELLE AZIENDE: acquisti dei dirigenti con i loro soldi e fatti importanti (comunicati 8-K), dai depositi SEC.

PERCHE' (Ya, 30-31/12/2026): "agente delle notizie: acquisti importanti da CEO o aziende"; "la newsletter del giorno inerente va sempre allegata".
FONTE     solo la SEC (dati pubblici degli Stati Uniti). Nessun testo copiato: si salvano data, azienda, TIPO di fatto e il link al documento
          ufficiale; le parole le scrive il sito.
FLUSSO    ogni mattina (giro "pattern" delle 5:08 UTC, quando l'indice della sera di New York e' completo):
          1) indice del giorno (un file solo) -> moduli 4 e 8-K delle nostre aziende;
          2) modulo 4: acquisti sul mercato (codice P); 8-K: le voci -> tipi_fatti.tipi() -> tipo di fatto;
          3) <cartella>/mosse.json = {"v","agg","giorni":[letti],"acq":[...],"fatti":[...]} con gli ultimi GIORNI giorni.
REGOLE    mai piu' di 9 richieste al secondo (la SEC ne accetta 10); tempo massimo TEMPO_MAX, il resto al giro dopo; un giorno si segna "letto"
          solo se tutti i suoi documenti sono arrivati; se la SEC non risponde resta il file di prima. Mai bloccante.
DEBUG     python -m cot_radar.mosse dati_pattern      (scrive il file e stampa un riassunto)
"""
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from threading import Lock

from . import azioni as A
from . import fondamentali as F
from . import insider_sec as I
from . import tipi_fatti as TF
from .log import log

VERSIONE, FILE = 1, "mosse.json"
GIORNI = 30                   # quanto resta nel file
INDIETRO = 7                  # giorni di calendario da recuperare se manca qualcosa
TEMPO_MAX = 420               # secondi per giro
MIN_ACQ = 25_000              # dollari: sotto e' quasi sempre un piano automatico
CONTATTO = "info@edgevalor.com"   # indirizzo pubblico del sito: la SEC chiede un contatto a chi legge i suoi archivi
URL_IDX = "https://www.sec.gov/Archives/edgar/daily-index/{a}/QTR{t}/form.{g}.idx"
BASE = "https://www.sec.gov/Archives/"
VOCI = {"5.02", "8.01", "7.01", "1.01", "2.01", "2.05", "2.06", "3.01", "3.02", "4.01", "4.02", "5.01", "1.03", "1.05", "2.04", "1.02"}
# i tipi che un investitore vuole sapere; gli altri (prestiti, stipendi, consiglieri, dividendo di sempre) si contano nel log e basta
TIPI = {"ceo_via", "ceo_nuovo", "cfo_via", "cfo_nuovo", "fusione_preda", "fusione_compra", "fusione_saltata", "riacquisto", "dividendo_su", "dividendo_giu",
        "dividendo_extra", "azioni_nuove", "convertibili", "tagli", "svalutazione", "conti_da_rifare", "attacco", "richiamo", "farmaco_ok", "farmaco_no",
        "studio_ok", "studio_no", "attese_su", "attese_giu", "attivista", "accordo", "acquisto_chiuso", "cambio_controllo", "fallimento", "delisting",
        "debito_anticipato", "causa"}
_ritmo, _ultimo = Lock(), [0.0]


def _piano():
    """Non piu' di 9 partenze al secondo, contando tutti i fili insieme."""
    with _ritmo:
        a = _ultimo[0] + 1 / 9 - time.time()
        if a > 0:
            time.sleep(a)
        _ultimo[0] = time.time()


def _leggi(url, ua, massimo=600_000):
    """Testo del documento (al massimo i primi `massimo` byte: gli allegati non servono). None = non arrivato, "" = non esiste."""
    for n in range(2):
        _piano()
        try:
            r = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Encoding": "identity"})
            with urllib.request.urlopen(r, timeout=40) as x:
                return x.read(massimo).decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return ""
        except Exception as e:                                       # noqa: BLE001
            log.info("mosse: %s, %s", url.rsplit("/", 1)[-1], type(e).__name__)
        time.sleep(1.5 * (n + 1))
    return None


def indice(testo):
    """[(modulo, cik, percorso)] dall'indice del giorno della SEC (colonne a larghezza fissa)."""
    out = []
    for r in testo.splitlines():
        m = re.match(r"^(\S+(?: \S+)*?)\s{2,}.+?\s{2,}(\d+)\s+(\d{8}|\d{4}-\d\d-\d\d)\s+(edgar/\S+)\s*$", r)
        if m:
            out.append((m.group(1), int(m.group(2)), m.group(4)))
    return out


def piano_testo(s):
    """HTML -> testo semplice, una riga per blocco."""
    s = re.sub(r"(?is)<(script|style|ix:header).*?</\1>", " ", s)
    s = re.sub(r"(?i)<(br|/p|/div|/tr|/td|/h\d)[^>]*>", "\n", s)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s)).replace("\xa0", " ")
    return re.sub(r"[ \t]+", " ", re.sub(r"\s*\n\s*", "\n", s))


def voci(s, lungo=1500):
    """{voce: inizio del suo testo}: dall'intestazione "Item 5.02" fino alla voce dopo."""
    P, o = [(m.start(), m.end(), m.group(1)) for m in re.finditer(r"(?i)\bitem\s*(\d\.\d\d)\b", s)], {}
    for i, (_, b, k) in enumerate(P):
        if k not in VOCI:
            continue
        fine = next((q[0] for q in P[i + 1:] if q[2] != k), len(s))
        t = re.sub(r"\s+", " ", s[b:min(fine, b + lungo + 200)]).strip(" .\u2014-")
        if len(t) > len(o.get(k, "")):
            o[k] = t[:lungo]
    return o


def _ora(doc):
    m = re.search(r"<ACCEPTANCE-DATETIME>\s*(\d{8})(\d\d)(\d\d)", doc)
    return m.group(2) + ":" + m.group(3) if m else ""


def _link(percorso):
    """edgar/data/320193/0001140361-26-049485.txt -> pagina ufficiale del deposito"""
    p = percorso.rsplit("/", 1)
    return BASE + p[0] + "/" + p[1].replace(".txt", "").replace("-", "") + "/"


def acquisto(doc, cik, g, t, nome, percorso):
    """Riga di un acquisto sul mercato (modulo 4) o None. Piu' operazioni dello stesso deposito si sommano."""
    m = re.search(r"(?is)<XML>\s*(.*?)\s*</XML>", doc)
    if not m:
        return None
    x = m.group(1)
    e = re.search(r"(?is)<issuerCik>\s*(\d+)\s*</issuerCik>", x)
    if not e or int(e.group(1)) != cik:                              # la nostra azienda qui e' chi compra, non l'azienda comprata
        return None
    L = [o for o in I.leggi_xml(x[x.find("<ownershipDocument"):], cik, percorso.rsplit("/", 1)[1].replace(".txt", "")) if o["tipo"] == "P" and o["val"]]
    val, az = sum(o["val"] for o in L), sum(o["az"] for o in L)
    if val < MIN_ACQ or not az:
        return None
    tit = re.search(r"(?is)<officerTitle>\s*(.*?)\s*</officerTitle>", x)
    r = {"d": g, "ora": _ora(doc), "t": t, "n": nome, "chi": L[0]["nome"], "ruolo": L[0]["ruolo"], "tit": html.unescape(tit.group(1))[:60] if tit else "",
         "val": val, "az": az, "px": round(val / az, 2), "op": max(o["d"] for o in L), "link": _link(percorso)}
    q = [o["quota"] for o in L if o["quota"]]
    if q:
        r["quota"] = round(sum(q), 1)
    return r


def fatto(doc, g, t, nome, percorso):
    """(riga del fatto o None, tipi riconosciuti)"""
    d = re.search(r"(?is)<TYPE>8-K[^\n]*\n.*?<TEXT>(.*?)</TEXT>", doc) or re.search(r"(?is)<TEXT>(.*)", doc)
    if not d:
        return None, set()
    V = voci(piano_testo(d.group(1)))
    tipi = TF.tipi(V, nome) if V else set()
    buoni = sorted(tipi & TIPI)
    return ({"d": g, "ora": _ora(doc), "t": t, "n": nome, "tipi": buoni, "link": _link(percorso)} if buoni else None), tipi


def giorno(g, ua, di, scadenza):
    """(acquisti, fatti, completo) di un giorno. di = {cik: (ticker, nome)}"""
    d = date.fromisoformat(g)
    testo = _leggi(URL_IDX.format(a=d.year, t=(d.month - 1) // 3 + 1, g=d.strftime("%Y%m%d")), ua, 30_000_000)
    if testo is None or testo == "":                                  # non risponde, oppure indice non ancora pubblicato
        return [], [], False
    L, visti = [], set()
    for modulo, cik, p in indice(testo):
        if modulo in ("4", "8-K") and cik in di and p not in visti:
            visti.add(p)
            L.append((modulo, cik, p))
    acq, fatti, mancano, conta = [], [], 0, {}

    def uno(x):
        if time.time() > scadenza:
            return x, None
        return x, _leggi(BASE + x[2], ua)
    with ThreadPoolExecutor(6) as ex:
        for (modulo, cik, p), doc in ex.map(uno, L):
            if doc is None:
                mancano += 1
                continue
            t, nome = di[cik]
            try:
                if modulo == "4":
                    r = acquisto(doc, cik, g, t, nome, p)
                    if r:
                        acq.append(r)
                else:
                    r, tipi = fatto(doc, g, t, nome, p)
                    for k in tipi:
                        conta[k] = conta.get(k, 0) + 1
                    if r:
                        fatti.append(r)
            except Exception as e:                                   # noqa: BLE001  un documento strano non ferma il giorno
                log.info("mosse: %s non letto (%s)", p, type(e).__name__)
    log.warning("mosse %s: %d documenti, %d acquisti, %d fatti, %d non arrivati; tipi %s", g, len(L), len(acq), len(fatti), mancano,
                json.dumps(dict(sorted(conta.items(), key=lambda z: -z[1])[:14])))
    return acq, fatti, mancano == 0


def aggiorna(cartella, oggi=None, el=None):
    """Aggiorna <cartella>/mosse.json. Ritorna il contenuto, o None se non c'era niente da fare."""
    inizio, oggi = time.time(), oggi or datetime.now(timezone.utc).date()
    f = os.path.join(cartella, FILE)
    v = A._leggi(f) or {}
    if v.get("v") != VERSIONE:
        v = {"v": VERSIONE, "giorni": [], "acq": [], "fatti": []}
    ua = "EdgeValor (analisi di mercato) " + (os.environ.get("SEC_CONTATTO", "").strip() or CONTATTO)
    fare = [g for g in ((oggi - timedelta(days=i)).isoformat() for i in range(1, INDIETRO + 1)) if g not in v["giorni"] and date.fromisoformat(g).weekday() < 5]
    if not fare:
        return None
    mappa, di = F._cik(cartella, ua, oggi), {}
    for x in (el if el is not None else A.elenco()):
        if "." in x["t"]:
            continue
        c = mappa.get(x["t"].replace("-", ".").upper()) or mappa.get(x["t"].upper())
        if c:
            di.setdefault(c, (x["t"], x["nome"]))
    if not di:
        log.warning("mosse: elenco SEC delle aziende non disponibile, resta il file di prima")
        return None
    for g in fare:                                                    # dal giorno piu' recente
        if time.time() - inizio > TEMPO_MAX - 60:
            break
        acq, fatti, completo = giorno(g, ua, di, inizio + TEMPO_MAX)
        noti = {r["link"] for r in v["acq"] + v["fatti"]}
        v["acq"] += [r for r in acq if r["link"] not in noti]
        v["fatti"] += [r for r in fatti if r["link"] not in noti]
        if completo:
            v["giorni"].append(g)
    da = (oggi - timedelta(days=GIORNI)).isoformat()
    for k in ("acq", "fatti"):
        v[k] = sorted((r for r in v[k] if r["d"] >= da), key=lambda r: (r["d"], r["ora"]), reverse=True)
    v["giorni"] = sorted(g for g in v["giorni"] if g >= da)
    v["agg"] = datetime.now(timezone.utc).isoformat(timespec="minutes")
    A._scrivi(f, v)
    log.warning("mosse: %d giorni letti, %d acquisti e %d fatti negli ultimi %d giorni, %.0f secondi", len(v["giorni"]), len(v["acq"]), len(v["fatti"]), GIORNI, time.time() - inizio)
    return v


if __name__ == "__main__":
    R = aggiorna(sys.argv[1] if len(sys.argv) > 1 else "dati_pattern")
    print(json.dumps({"acq": len(R["acq"]), "fatti": len(R["fatti"])} if R else {"niente": 1}))

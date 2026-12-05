# -*- coding: utf-8 -*-
"""
insider_sec.py - v9.144 INSIDER DAI MODULI FORM 4 DELLA SEC (fonte ufficiale, nessun abbonamento).

PERCHE' (Ya, 02/12/2026): il piano EODHD "EOD + Intraday" non comprende gli insider (inventario del 02/12: HTTP 403).
I dati sono gli stessi di prima perche' EODHD li prendeva proprio dai moduli Form 4 depositati alla SEC: qui li si
legge alla fonte. Il file di ogni titolo ha lo STESSO formato di insider_az.py, quindi la scheda del sito non cambia.

DUE FONTI SEC, ENTRAMBE PUBBLICHE (serve solo il contatto nel User-Agent: Secret SEC_CONTATTO, come per i bilanci):
  1. archivi trimestrali "Insider Transactions Data Sets" (uno zip per trimestre con TUTTI i moduli 3/4/5): coprono
     l'anno passato in 4-5 download. Ogni trimestre si scarica UNA volta e si salva in sec_insider/<trimestre>.json
     (solo i titoli dell'elenco), poi si rilegge da li';
  2. moduli depositati DOPO l'ultimo trimestre pubblicato: elenco dei depositi di ogni societa' (submissions) e, per
     ogni modulo 4 nuovo, il suo file XML. Ogni modulo letto resta in sec_insider/recenti.json: al giro dopo si scarica
     solo quello che e' nuovo.
REGOLE (le stesse di insider_az.py): solo acquisti (codice P) e vendite (codice S) sul mercato; finestra di 365 giorni;
riepilogo 90/180/365 giorni e ultime ULTIME operazioni; link al deposito ufficiale sec.gov.
SICUREZZA DEI DATI: il file di un titolo si riscrive SOLO quando tutti i suoi moduli recenti sono stati letti; se la SEC
non risponde o il tempo del giro finisce, resta il file di prima (anche quello fatto con EODHD).
DEBUG: python -c "from cot_radar import insider_sec as I; print(I.trimestri(__import__('datetime').date.today()))"
"""
import io
import json
import os
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import date, datetime, timedelta, timezone

from . import azioni as A
from . import eodhd
from . import fondamentali as F
from .insider_az import RIFAI_ORE, TIPI, ULTIME, nome, ruolo
from .log import log

VERSIONE = 6                  # v6 (v9.233): campo "g" = acquisto di gruppo degli ultimi 90 giorni (vedi gruppo())
GIORNI = 365
TEMPO_MAX = 600               # secondi per giro: i titoli che restano si fanno al giro dopo
PAUSA = 0.13                  # ~7-8 richieste al secondo (limite SEC: 10)
CARTELLA = "sec_insider"
URL_Q = ("https://www.sec.gov/files/datastandardsinnovation/data/insider-transactions-data-sets/{q}_form345.zip",
         "https://www.sec.gov/files/structureddata/data/insider-transactions-data-sets/{q}_form345.zip")
URL_DEP = "https://data.sec.gov/submissions/CIK{cik:010d}.json"
URL_XML = "https://www.sec.gov/Archives/edgar/data/{cik}/{acc}/{doc}"
URL_IDX = "https://www.sec.gov/Archives/edgar/data/{cik}/{acc}/"
MESI = {m: i + 1 for i, m in enumerate("JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split())}


def _num(v):
    try:
        x = float(v)
        return None if x != x else x
    except (TypeError, ValueError):
        return None


def _data(s):
    """'2026-09-28' oppure '28-SEP-2026' -> '2026-09-28'; '' se non e' una data."""
    s = str(s or "").strip()[:11]
    try:
        if len(s) >= 10 and s[4] == "-":
            return date.fromisoformat(s[:10]).isoformat()
        g, m, a = s.split("-")
        return date(int(a), MESI[m.upper()], int(g)).isoformat()
    except (KeyError, ValueError):
        return ""


def _scarica(url, ua, timeout=60):
    """Byte della risposta, None se 404 o errore (un solo tentativo: il giro dopo riprova)."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Encoding": "identity"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if e.code != 404:
            log.warning("SEC insider %s: HTTP %s", url.rsplit("/", 1)[-1], e.code)
    except Exception as e:
        log.warning("SEC insider %s: %s", url.rsplit("/", 1)[-1], type(e).__name__)
    finally:
        time.sleep(PAUSA)
    return None


def operazione(d, cod, chi, rel, tit, q, p, dopo, cik, acc):
    """Una riga nel formato di insider_az.py (stessi campi, stessa quota della partecipazione)."""
    q = abs(q)
    prima = (dopo + q) if cod == "S" and dopo is not None else (dopo - q) if dopo is not None else None
    return {"d": d, "tipo": cod, "nome": nome(chi), "ruolo": ruolo(tit, rel),
            "az": round(q), "px": round(p, 2) if p else None, "val": round(q * p) if p else None,
            "quota": round(q / prima * 100, 1) if prima and prima > 0 else None,
            "link": URL_IDX.format(cik=int(cik), acc=acc.replace("-", "")), "acc": acc}


# --------------------------------------------------------------------------- 1) archivi trimestrali
def trimestri(oggi):
    """Trimestri CHIUSI che coprono gli ultimi GIORNI giorni, dal piu' vecchio: ['2025q4', ..., '2026q3']."""
    inizio = oggi - timedelta(days=GIORNI)
    a, t = inizio.year, (inizio.month - 1) // 3 + 1
    fine = (oggi.year, (oggi.month - 1) // 3 + 1)                   # trimestre in corso (escluso)
    out = []
    while (a, t) < fine:
        out.append(f"{a}q{t}")
        a, t = (a + 1, 1) if t == 4 else (a, t + 1)
    return out


def fine_trimestre(q):
    """'2026q3' -> date(2026, 9, 30)."""
    a, t = int(q[:4]), int(q[-1])
    return date(a + (t == 4), 1, 1) - timedelta(days=1) if t == 4 else date(a, 3 * t + 1, 1) - timedelta(days=1)


def _tabella(z, nome_file):
    """Righe (dict per nome di colonna) di un .tsv dello zip, senza caricarlo tutto in memoria."""
    vero = next((n for n in z.namelist() if n.upper().endswith(nome_file)), None)
    if not vero:
        return
    with z.open(vero) as fh:
        testa = None
        for riga in io.TextIOWrapper(fh, encoding="utf-8", errors="replace"):
            campi = riga.rstrip("\r\n").split("\t")
            if testa is None:
                testa = [c.strip().upper() for c in campi]
                continue
            yield dict(zip(testa, campi))


def trimestre(q, ua, cik_set, cartella):
    """{cik: [operazioni]} di un trimestre (solo le societa' di cik_set). Copia locale se gia' scaricato;
    None se la SEC non ha ancora pubblicato il trimestre."""
    f = os.path.join(cartella, CARTELLA, q + ".json")
    vecchio = A._leggi(f)
    if vecchio and vecchio.get("v") == VERSIONE:
        return vecchio["op"]
    grezzo = None
    for u in URL_Q:
        grezzo = _scarica(u.format(q=q), ua, timeout=180)
        if grezzo:
            break
    if not grezzo:
        return None
    z = zipfile.ZipFile(io.BytesIO(grezzo))
    dep, chi = {}, {}
    for x in _tabella(z, "SUBMISSION.TSV"):
        try:
            c = int(x.get("ISSUERCIK") or 0)
        except ValueError:
            continue
        if c in cik_set:
            dep[x.get("ACCESSION_NUMBER")] = c
    for x in _tabella(z, "REPORTINGOWNER.TSV"):
        acc = x.get("ACCESSION_NUMBER")
        if acc in dep and acc not in chi:                # piu' dichiaranti nello stesso modulo: il primo
            chi[acc] = (x.get("RPTOWNERNAME"), x.get("RPTOWNER_RELATIONSHIP"), x.get("RPTOWNER_TITLE"))
    out = {}
    for x in _tabella(z, "NONDERIV_TRANS.TSV"):
        acc = x.get("ACCESSION_NUMBER")
        cod = str(x.get("TRANS_CODE") or "").strip().upper()[:1]
        if acc not in dep or cod not in TIPI:
            continue
        d, q_, p = _data(x.get("TRANS_DATE")), _num(x.get("TRANS_SHARES")), _num(x.get("TRANS_PRICEPERSHARE"))
        if not d or not q_:
            continue
        n, rel, tit = chi.get(acc, ("", "", ""))
        out.setdefault(str(dep[acc]), []).append(
            operazione(d, cod, n, rel, tit, q_, p, _num(x.get("SHRS_OWND_FOLWNG_TRANS")), dep[acc], acc))
    A._scrivi(f, {"q": q, "v": VERSIONE, "op": out})
    log.info("insider SEC: trimestre %s, %d societa' con operazioni", q, len(out))
    return out


# --------------------------------------------------------------------------- 2) moduli recenti (XML)
def _testo(el, percorso):
    x = el.find(percorso)
    return (x.text or "").strip() if x is not None and x.text else ""


def leggi_xml(grezzo, cik, acc):
    """Operazioni P/S di un modulo 4 (XML ufficiale). [] se non ce ne sono o il file non si legge."""
    try:
        r = ET.fromstring(grezzo)
    except ET.ParseError:
        return []
    o = r.find("reportingOwner")
    n = _testo(o, "reportingOwnerId/rptOwnerName") if o is not None else ""
    rel_el = o.find("reportingOwnerRelationship") if o is not None else None
    rel, tit = "", ""
    if rel_el is not None:
        voci = [("isDirector", "Director"), ("isOfficer", "Officer"), ("isTenPercentOwner", "TenPercentOwner"),
                ("isOther", "Other")]
        rel = ",".join(v for k, v in voci if _testo(rel_el, k).lower() in ("1", "true"))
        tit = _testo(rel_el, "officerTitle")
    out = []
    for t in r.findall("nonDerivativeTable/nonDerivativeTransaction"):
        cod = _testo(t, "transactionCoding/transactionCode").upper()[:1]
        if cod not in TIPI:
            continue
        d = _data(_testo(t, "transactionDate/value"))
        q = _num(_testo(t, "transactionAmounts/transactionShares/value"))
        if not d or not q:
            continue
        out.append(operazione(d, cod, n, rel, tit, q, _num(_testo(t, "transactionAmounts/transactionPricePerShare/value")),
                              _num(_testo(t, "postTransactionAmounts/sharesOwnedFollowingTransaction/value")), cik, acc))
    return out


def recenti(cik, ua, dal, cache, scadenza, conti):
    """Legge i moduli 4 della societa' depositati dal giorno `dal` che non sono ancora in cache.
    True = tutti letti; False = tempo finito o SEC non raggiungibile (il titolo si completa al giro dopo)."""
    grezzo = _scarica(URL_DEP.format(cik=cik), ua)
    if not grezzo:
        return False
    try:
        r = json.loads(grezzo)["filings"]["recent"]
    except (ValueError, KeyError):
        return False
    # v9.144 date dei CONTI TRIMESTRALI: comunicato stampa dei risultati = modulo 8-K con la voce 2.02.
    #   Servono a stimare la prossima uscita (stesso trimestre dell'anno prima + 364 giorni, vedi stima_conti)
    conti[cik] = [[r["filingDate"][i], r.get("acceptanceDateTime", [""] * len(r["form"]))[i]]
                  for i, forma in enumerate(r.get("form", []))
                  if forma == "8-K" and "2.02" in str((r.get("items") or [""] * len(r["form"]))[i])][:12]
    for i, forma in enumerate(r.get("form", [])):
        if forma not in ("4", "4/A") or r["filingDate"][i] < dal:
            continue
        acc = r["accessionNumber"][i]
        if acc in cache:
            continue
        if time.time() > scadenza:
            return False
        doc = os.path.basename(r["primaryDocument"][i])        # 'xslF345X06/form4.xml' -> 'form4.xml' (XML grezzo)
        x = _scarica(URL_XML.format(cik=cik, acc=acc.replace("-", ""), doc=doc), ua)
        if x is None:
            return False
        cache[acc] = {"cik": cik, "f": r["filingDate"][i], "op": leggi_xml(x, cik, acc)}
    return True


# --------------------------------------------------------------------------- prossimi conti (stima)
def stima_conti(date_conti, oggi):
    """Prossima uscita dei conti STIMATA: per ogni comunicato degli ultimi 13 mesi la data + 364 giorni (stesso giorno
    della settimana, stesso trimestre dell'anno dopo); vince la prima dopo oggi. Il momento ("prima"/"dopo") e' quello
    del comunicato dell'anno prima: prima delle 13:30 UTC = prima dell'apertura USA, dopo le 20:00 UTC = dopo la chiusura.
    None se mancano i dati. Le societa' spostano la data di pochi giorni: la scheda la scrive come stimata."""
    oggi_s, cand = oggi.isoformat(), []
    for d, acc in date_conti or []:
        try:
            g = date.fromisoformat(d)
        except ValueError:
            continue
        if (oggi - g).days > 400:
            continue
        nuova = (g + timedelta(days=364)).isoformat()
        if nuova > oggi_s:
            ora = str(acc or "")[11:16]
            cand.append((nuova, "prima" if ora and ora < "13:30" else "dopo" if ora >= "20:00" else ""))
    return min(cand) if cand else None


def aggiorna_conti(cartella, t, date_conti, oggi):
    """Scrive in pubblico/utili/<T>.json la prossima uscita stimata, tenendo tutto il resto del file (utili passati
    e tono delle notizie). Una data VERA gia' nel file (da un fornitore) e ancora futura non si tocca."""
    f = os.path.join(cartella, "pubblico", "utili", A._nome_file(t) + ".json")
    x = A._leggi(f) or {"t": t, "u": [], "s": []}
    p = x.get("p") or {}
    if p.get("d", "") >= oggi.isoformat() and not p.get("stim"):
        return
    st = stima_conti(date_conti, oggi)
    nuovo = {"d": st[0], "st": None, "quando": st[1], "stim": True} if st else None
    if nuovo != x.get("p"):
        x["p"] = nuovo
        A._scrivi(f, x)


# --------------------------------------------------------------------------- riepilogo (come insider_az.pulisci)
def riassumi(ops, oggi):
    """(riepilogo 90/180/365 giorni, ultime ULTIME operazioni) - stesse regole e stessi campi di insider_az.py."""
    ops = sorted(ops, key=lambda o: o["d"], reverse=True)
    rie = {}
    for g in (90, 180, 365):
        da = (oggi - timedelta(days=g)).isoformat()
        x = [o for o in ops if o["d"] >= da]
        acq, ven = [o for o in x if o["tipo"] == "P"], [o for o in x if o["tipo"] == "S"]
        rie[str(g)] = {"acq": len(acq), "ven": len(ven), "v_acq": sum(o["val"] or 0 for o in acq),
                       "v_ven": sum(o["val"] or 0 for o in ven), "chi_acq": len({o["nome"] for o in acq}),
                       "chi_ven": len({o["nome"] for o in ven})}
    return rie, [{k: v for k, v in o.items() if k != "acc"} for o in ops[:ULTIME]]


# --------------------------------------------------------------------------- v9.233 ACQUISTI DI GRUPPO
# (Ya, 05/12/2026, dal libro "Insider Buy Superstocks": "ok, procedi") un segnale si ha quando PIU' insider comprano
# insieme, sul mercato e con soldi propri. Regole: ultimi GIORNI_G giorni; solo acquisti (codice P) con prezzo; esclusi
# gli azionisti oltre il 10% (fondi, non dirigenti); ogni insider conta se ha comprato almeno MIN_PERSONA dollari;
# servono almeno MIN_CHI insider diversi; 4 o piu' insider tutti nello stesso giorno = acquisto programmato, escluso.
# Il file del titolo porta "g"; insider_gruppo.json raccoglie tutti i titoli (prezzo e contesto da indice.json).
GIORNI_G = 90
MIN_CHI = 2
MIN_PERSONA = 10000
MAX_RIGHE = 12


def gruppo(ops, oggi):
    """{chi, val, ruoli, d1, p1, du, n} dell'acquisto di gruppo degli ultimi GIORNI_G giorni, oppure None."""
    da = (oggi - timedelta(days=GIORNI_G)).isoformat()
    acq = [o for o in ops if o.get("tipo") == "P" and o.get("d", "") >= da and o.get("px") and o.get("val")
           and o.get("ruolo") != "Azionista oltre il 10%"]
    per = {}
    for o in acq:
        per.setdefault(o["nome"], []).append(o)
    validi = {n: v for n, v in per.items() if sum(o["val"] for o in v) >= MIN_PERSONA}
    if len(validi) < MIN_CHI:
        return None
    tutte = sorted((o for v in validi.values() for o in v), key=lambda o: o["d"])
    # acquisti programmati (es. compensi dei consiglieri pagati in azioni a fine trimestre): 4 o piu' insider tutti
    # nello stesso giorno non sono una scelta di mercato -> non contano (caso SPG, 30/09/2026)
    if len(validi) >= 4 and len({o["d"] for o in tutte}) == 1:
        return None
    ruoli = []
    for o in tutte:
        if o.get("ruolo") and o["ruolo"] not in ruoli:
            ruoli.append(o["ruolo"])
    return {"chi": len(validi), "n": len(tutte), "val": sum(o["val"] for o in tutte), "ruoli": ruoli[:4],
            "d1": tutte[0]["d"], "p1": tutte[0]["px"], "du": tutte[-1]["d"]}


def etichetta(v3m, t200):
    """Contesto del prezzo quando comprano: forte ribasso degli ultimi 3 mesi, oppure sopra / sotto la media a 200 giorni."""
    if v3m is not None and v3m <= -15:
        return "Dopo un forte ribasso"
    if t200 is not None and t200 >= 0:
        return "Comprano in salita"
    return "Comprano in discesa"


def raccogli_gruppo(cartella, oggi=None):
    """Scrive pubblico/insider_gruppo.json: i titoli con acquisto di gruppo ancora valido, dal valore piu' alto.
    Prezzo, variazione a 3 mesi e distanza dalla media a 200 giorni da pubblico/indice.json. -> numero di titoli."""
    oggi = oggi or date.today()
    da = (oggi - timedelta(days=GIORNI_G)).isoformat()
    ind = A._leggi(os.path.join(cartella, "pubblico", "indice.json")) or {}
    info = {x.get("t"): x for x in ind.get("titoli") or [] if isinstance(x, dict)}
    cart = os.path.join(cartella, "pubblico", "insider")
    righe = []
    for f in sorted(os.listdir(cart)) if os.path.isdir(cart) else []:
        if not f.endswith(".json"):
            continue
        d = A._leggi(os.path.join(cart, f)) or {}
        g, t = d.get("g"), d.get("t")
        if not g or not t or g.get("du", "") < da:
            continue
        x = info.get(t) or {}
        p = x.get("p")
        righe.append({"t": t, "n": x.get("n") or t, "s": x.get("s"), "chi": g["chi"], "val": g["val"],
                      "ruoli": g.get("ruoli") or [], "d1": g["d1"], "du": g["du"], "p1": g["p1"], "p": p,
                      "dal": round((p / g["p1"] - 1) * 100, 1) if p and g.get("p1") else None,
                      "v3m": x.get("v3m"), "tag": etichetta(x.get("v3m"), x.get("t200"))})
    righe.sort(key=lambda r: -r["val"])
    A._scrivi(os.path.join(cartella, "pubblico", "insider_gruppo.json"),
              {"v": 1, "agg": oggi.isoformat(), "giorni": GIORNI_G, "min_chi": MIN_CHI, "titoli": righe[:MAX_RIGHE],
               "totale": len(righe)})
    return len(righe)


def aggiorna(cartella, el=None, oggi=None):
    """Aggiorna pubblico/insider/ dai moduli SEC. Restituisce {"aggiornati", "saltati"}. Mai bloccante."""
    ua = F._ua()
    if not ua:
        log.warning("insider SEC: manca il contatto SEC_CONTATTO, restano i file di prima")
        return {"aggiornati": 0, "saltati": 0}
    oggi = oggi or date.today()
    adesso, inizio = datetime.now(timezone.utc), time.time()
    elenco = el if el is not None else A.elenco()
    titoli = [x["t"] if isinstance(x, dict) else x for x in elenco]
    titoli = [t for t in titoli if (eodhd.simbolo(t) or "").endswith(".US")]   # i moduli Form 4 esistono solo per gli USA
    mappa = F._cik(cartella, ua, oggi)
    cik_di = {t: mappa.get(t.replace("-", ".").upper()) or mappa.get(t.upper()) for t in titoli}
    cik_set = {c for c in cik_di.values() if c}
    # 1) archivi trimestrali: l'ultimo pubblicato decide da quando leggere i moduli recenti
    per_cik, ultimo = {}, None
    for q in trimestri(oggi):
        op = trimestre(q, ua, cik_set, cartella)
        if op is None:
            continue
        ultimo = q
        for c, righe in op.items():
            per_cik.setdefault(c, []).extend(righe)
    dal = (fine_trimestre(ultimo) + timedelta(days=1)).isoformat() if ultimo else (oggi - timedelta(days=GIORNI)).isoformat()
    # 2) moduli recenti con la loro copia (si tolgono quelli piu' vecchi di un anno e un mese)
    fc = os.path.join(cartella, CARTELLA, "recenti.json")
    cache = (A._leggi(fc) or {}).get("acc") or {}
    limite = (oggi - timedelta(days=GIORNI + 30)).isoformat()
    cache = {a: v for a, v in cache.items() if v.get("f", "") >= limite}
    fatti, saltati, scadenza, conti = 0, 0, inizio + TEMPO_MAX, {}
    da_tenere = (oggi - timedelta(days=GIORNI)).isoformat()
    for t in titoli:
        c = cik_di.get(t)
        if not c:
            continue
        f = os.path.join(cartella, "pubblico", "insider", A._nome_file(t) + ".json")
        vecchio = A._leggi(f) or {}
        try:
            fresco = adesso - datetime.fromisoformat(vecchio.get("agg", "")) < timedelta(hours=RIFAI_ORE)
        except ValueError:
            fresco = False
        if fresco and vecchio.get("v") == VERSIONE:
            saltati += 1
            continue
        if time.time() > scadenza or not recenti(c, ua, dal, cache, scadenza, conti):
            if time.time() > scadenza:
                log.warning("insider SEC: tempo massimo raggiunto, gli altri titoli al prossimo giro")
                break
            continue                                     # SEC non raggiungibile per questo titolo: resta il file di prima
        aggiorna_conti(cartella, t, conti.get(c), oggi)   # v9.144 prossimi conti stimati (stessa richiesta SEC)
        ops, visti = [], set()
        for o in per_cik.get(str(c), []) + [o for v in cache.values() if v["cik"] == c for o in v["op"]]:
            k = (o["acc"], o["d"], o["tipo"], o["az"], o["px"])
            if o["d"] >= da_tenere and k not in visti:
                visti.add(k)
                ops.append(o)
        rie, ult = riassumi(ops, oggi)
        A._scrivi(f, {"t": t, "v": VERSIONE, "agg": adesso.isoformat(timespec="minutes"), "fonte": "sec",
                      "r": rie, "u": ult, "g": gruppo(ops, oggi)})
        fatti += 1
        if fatti % 25 == 0:
            A._scrivi(fc, {"agg": adesso.isoformat(timespec="minutes"), "acc": cache})
    A._scrivi(fc, {"agg": adesso.isoformat(timespec="minutes"), "acc": cache})
    log.warning("insider SEC: %d titoli aggiornati, %d gia' freschi (moduli recenti in copia: %d)", fatti, saltati, len(cache))
    try:                                                  # v9.233 riepilogo degli acquisti di gruppo (mai bloccante)
        log.warning("insider SEC: %d titoli con acquisto di gruppo", raccogli_gruppo(cartella, oggi))
    except Exception as e:
        log.warning("insider SEC: acquisti di gruppo non calcolati (%s)", type(e).__name__)
    return {"aggiornati": fatti, "saltati": saltati}

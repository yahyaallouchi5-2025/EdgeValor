# -*- coding: utf-8 -*-
"""
premium.py - v7.93 DATI PREMIUM CIFRATI (Basic vede la base, Premium vede il valore).

PERCHE'
  Il terminale e' una pagina statica: tutto quello che ci scriviamo lo puo' leggere chiunque apra il codice sorgente.
  Nascondere i dati Premium solo con la grafica (sfocatura) non basta. Per questo, sul sito, i dati Premium escono
  CIFRATI (AES-GCM 256 bit) e la chiave la consegna il database solo a chi ha diritto.

COME FUNZIONA
  1) ogni costruzione del sito chiede al database una chiave nuova: rpc "nuova_pubblicazione" -> {id, k}
     (la crea Postgres con gen_random_bytes; chiunque puo' chiederne una, ma ottiene una chiave sua, inutile);
  2) qui si TOLGONO dalla pagina i dati Premium (elenco PERCORSI) e si cifrano in un blocco {id, iv, c}
     (JSON -> compresso zlib -> AES-GCM -> base64); lo stesso per i file Premium delle azioni (azioni.py);
  3) nel browser (web/index.html, "caricatore") chi ha la prova attiva, Premium o un'email riservata chiede la
     chiave con rpc "chiave_premium(id)", decifra e rimette i dati al loro posto PRIMA che il terminale parta.
     Gli altri ricevono null: vedono la parte Basic e il lucchetto al posto del resto.

SICUREZZA
  - nessuna chiave segreta nel codice o nei Secrets: la chiave vive solo nel database (schema "privato");
  - se il database non risponde, i dati Premium NON vengono pubblicati (si chiude, non si apre): resta la parte Basic;
  - chiamato SOLO nella costruzione del sito (pagina.build con sito=True e azioni.copia_nel_sito): test e PC no.
DEBUG: python -c "from cot_radar import premium as p; print(p.separa({'paesi':{'paesi':list(range(8))}})[1])"
"""
import base64
import hashlib
import copy
import json
import os
import sys
import urllib.request
import zlib

from .config import SUPABASE_PUBBLICA, SUPABASE_URL
from .log import log

CRYPTO_BASIC = 5          # (fino alla v9.147) Crypto: prime 5 monete in Basic. Dalla v9.148 la tabella e' tutta Basic
PAESI_BASIC = 5           # (fino alla v9.147) Paesi: 5 economie in Basic. Dalla v9.148 la tabella e' tutta Basic
# campi Premium di ogni portafoglio modello (l'andamento, le statistiche e i rischi restano in Basic)
PORT_PREMIUM = ("composizione", "base", "ammessi", "esclusi", "rischio_quote", "rotazioni", "compatto", "cfr_sp")   # v8.55 + riepilogo S&P 500
# campi Premium della stagionalita' di ogni strumento: "Adesso" (finestra, settimana) e dettaglio (mesi, giorni).
# La mappa (mappa, da, al) resta in Basic.
STAG_PREMIUM = ("finestra", "sett", "mesi", "giorni")
ASSET_PREMIUM = ("mkt", "macro")                    # v9.695 per ogni mercato: prezzo contro i driver macro (scheda Macro, Premium)

# v8.07 blocchi di dati interamente Premium -> valore vuoto lasciato al Basic (stessa forma, nessun dato)
# v9.148 (Ya, 02/12/2026: "cio' che e' gratis altrove ed e' pubblico non va chiuso"): APERTI AL BASIC il report COT
#   (assets, order, tv per la lista e il grafico dello strumento), la scheda Crypto (crypto, btcsent: tabella completa e
#   sentiment) e la tabella completa dei Paesi. Restano Premium la bussola macro di Bitcoin (btcmacro), il Forex e il
#   Posizionamento della Dashboard (segnali con conferme di macro, stagionalita' e notizie: il valore del terminale).
CHIUSE = {"pairs": [], "corr": {"keys": [], "m": []}, "corr_px": None, "stag": {}, "vol": {}, "tat": {},
          "carry": None, "categorie": None, "tvp": {}, "fed": None,
          "neutri7": []}                                     # v8.66 tornati neutri: parte del Posizionamento (Premium)

# v9.650 ASSAGGIO PER IL BASIC (Ya, 26/12/2026): di un blocco chiuso resta in chiaro UNO strumento, cosi' chi non ha
#   Premium vede la scheda vera su quello e il lucchetto per gli altri (web/js/45_chiuse.js). Il resto resta cifrato.
ASSAGGIO = {"vol": ("EURUSD",)}

_PUB = None               # (id, chiave) della costruzione in corso: una sola chiave per pagina e file delle azioni


def _b64(b):
    return base64.b64encode(b).decode()


def segreto_pubblicazione(env=None):
    """v9.620 segreto con cui il giro del sito chiede la chiave di pubblicazione: impronta della chiave dell'archivio
    (Secret ARCHIVIO_KEY, gia' presente nel passo che costruisce il sito). None se il Secret non c'e' (PC, prove).
    Il Secret non esce mai dal giro: al database arriva solo questa impronta, e il database ne salva l'impronta."""
    k = (env if env is not None else os.environ).get("ARCHIVIO_KEY")
    return hashlib.sha256(("pubblicazione:" + k).encode("utf-8")).hexdigest() if k else None


def _rpc_chiave(corpo, apri=None):
    """Chiama rpc nuova_pubblicazione con il corpo dato -> {id, k}. apri = funzione di prova al posto della rete."""
    req = urllib.request.Request(SUPABASE_URL + "/rest/v1/rpc/nuova_pubblicazione", data=json.dumps(corpo).encode(), method="POST",
                                 headers={"apikey": SUPABASE_PUBBLICA, "Content-Type": "application/json",
                                          "User-Agent": "edgevalor/premium"})
    with (apri or urllib.request.urlopen)(req, timeout=30) as r:
        return json.loads(r.read().decode())


def _chiedi_chiave(env=None, apri=None):
    """v9.620 chiave di pubblicazione in due passi (analisi di sicurezza del 25/12/2026):
      1) con il segreto del giro (funzione nuova del database: senza segreto non risponde);
      2) se la funzione nuova non c'e' ancora o non risponde, la richiesta di prima (senza segreto), cosi' il sito
         esce comunque con i dati Premium. Quando il passo 1 funziona in un giro vero, la funzione vecchia si chiude.
    Ogni esito va nel log del giro (mai il segreto)."""
    s = segreto_pubblicazione(env)
    if s:
        try:
            j = _rpc_chiave({"p_segreto": s}, apri)
            log.info("premium: chiave di pubblicazione ottenuta con il segreto del giro")
            return j
        except Exception as e:
            log.warning("premium: richiesta con il segreto non riuscita (%s %s): uso la richiesta di prima",
                        type(e).__name__, getattr(e, "code", ""))
    else:
        log.info("premium: Secret ARCHIVIO_KEY assente, chiave chiesta senza segreto")
    return _rpc_chiave({}, apri)


def pubblicazione(chiedi=None):
    """(id, chiave di 32 byte) per questa costruzione del sito, chiesta UNA volta al database. None se non si puo'.
    chiedi = funzione di prova (test) al posto della chiamata vera."""
    global _PUB
    if _PUB is None and not chiedi and "unittest" in sys.modules:
        return None                        # nei test non si chiama mai il database vero
    if _PUB is None:
        try:
            if chiedi:
                j = chiedi()
            else:
                j = _chiedi_chiave()
            k = base64.b64decode(j["k"])
            if len(k) != 32 or not j.get("id"):
                raise ValueError("risposta non valida")
            _PUB = (str(j["id"]), k)
        except Exception as e:
            log.warning("premium: chiave non ottenuta (%s): i dati Premium non vengono pubblicati in questo giro",
                        type(e).__name__)
            _PUB = False
    return _PUB or None


def azzera():
    """Dimentica la chiave (test, o una nuova costruzione nello stesso processo)."""
    global _PUB
    _PUB = None


def cifra(obj, pub=None):
    """oggetto -> {"id", "iv", "c"} (JSON compresso e cifrato) oppure None se manca la chiave o la libreria."""
    pub = pub or pubblicazione()
    if not pub:
        return None
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except ImportError:
        log.warning("premium: libreria cryptography assente, dati Premium non pubblicati")
        return None
    dati = zlib.compress(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), 9)
    iv = os.urandom(12)
    return {"id": pub[0], "iv": _b64(iv), "c": _b64(AESGCM(pub[1]).encrypt(iv, dati, None))}


def separa(data):
    """Toglie da una COPIA dei dati della pagina le parti Premium.
    -> (dati Basic, toppe) dove toppe = [[percorso, valore], ...]: il browser le rimette con D[p0][p1]... = valore."""
    d = copy.deepcopy(data)
    toppe = []

    def togli(o, percorso, chiave):
        if isinstance(o, dict) and chiave in o and o[chiave] is not None:
            toppe.append([percorso + [chiave], o.pop(chiave)])

    port = d.get("port") or {}
    for i, p in enumerate(port.get("profili") or []):
        for c in PORT_PREMIUM:
            togli(p, ["port", "profili", i], c)
        for j, m in enumerate(p.get("mesi_chiusi") or []):
            togli(m, ["port", "profili", i, "mesi_chiusi", j], "asset")
            togli(m, ["port", "profili", i, "mesi_chiusi", j], "serie")      # v8.55 confronto con l'S&P 500 (Rotazioni)
            togli(m, ["port", "profili", i, "mesi_chiusi", j], "sp")
        togli(p.get("mese"), ["port", "profili", i, "mese"], "mercati")      # stagionalita' del mese PER MERCATO
        togli(p.get("corrente"), ["port", "profili", i, "corrente"], "serie")   # v8.55 mese in corso contro l'S&P 500
        togli(p.get("corrente"), ["port", "profili", i, "corrente"], "sp")
    togli(port, ["port"], "strumenti")                                        # ISIN degli strumenti (Il mio conto)
    # v9.254 (Ya, 05/12/2026: "i portafogli sulla Dashboard li lascerei aperti anche al Basic") reale_g resta pubblico:
    #   andamento giornaliero dei 3 profili dal registro. Composizione, ISIN e importi restano Premium (vedi sopra).
    togli(d, [], "btcmacro")                                                  # v7.94 bussola macro di Bitcoin
    # v9.281 card Opportunita' della Dashboard (livelli, grafici, registro): Premium per intero finche' Ya non decide la
    #   divisione Basic/Premium. Il Basic non riceve nulla (la card per ora e' visibile solo al fondatore).
    togli(d, [], "opp")
    for k, s in (d.get("stag") or {}).items():
        for c in STAG_PREMIUM:
            togli(s, ["stag", k], c)
    # v9.695 "Prezzo e macro a confronto" (assets[k].mkt e .macro) e' della scheda Macro, chiusa al Basic: fino alla v9.694 non si vedeva
    #   a schermo ma restava leggibile nel codice della pagina. Il report COT di ogni mercato resta aperto (v9.148).
    for k, x in (d.get("assets") or {}).items():
        for c in ASSET_PREMIUM:
            togli(x, ["assets", k], c)
    # v9.148 Paesi (tabella completa) e Crypto (tutte le monete) aperti al Basic: niente tagli qui
    # v8.07 SCHEDE CHIUSE AL BASIC (Ya, 18/11/2026): COT, Forex, Crypto, Volatilita', Stagionalita' e Correlazioni sono
    # Premium per intero. I loro dati escono dalla pagina e al loro posto resta un contenitore VUOTO della stessa forma
    # (cosi' il terminale non si rompe e mostra il lucchetto: vedi 45_chiuse.js). Le toppe gia' create qui sopra per
    # stag e crypto vengono sostituite da quella dell'intero blocco.
    originale = data
    # v8.09 POSIZIONAMENTO COT APERTO AL BASIC (Ya, 18/11/2026): la card della Dashboard mostra solo i CONTEGGI
    # (quanti posizionamenti al rialzo, al ribasso e quanti forti), calcolati qui prima di togliere pairs/assets.
    # Stessa regola di 04_dashboard.js: coppie Forex + strumenti non valutari (senza USD).
    etichette = [p.get("label") or "" for p in (originale.get("pairs") or []) if isinstance(p, dict)]
    etichette += [a.get("label") or "" for a in (originale.get("assets") or {}).values()
                  if isinstance(a, dict) and a.get("key") != "USD" and a.get("group") != "Valute"]
    if etichette:
        d["cotsum"] = {"su": sum("BUY" in l for l in etichette), "giu": sum("SELL" in l for l in etichette),
                       "forti": sum(l.startswith("STRONG") for l in etichette)}
    toppe = [t for t in toppe if t[0][0] not in CHIUSE]
    for k, vuoto in CHIUSE.items():
        if originale.get(k) is not None:
            toppe.append([[k], copy.deepcopy(originale[k])])
            d[k] = copy.deepcopy(vuoto)
            if k in ASSAGGIO and isinstance(originale[k], dict):      # v9.650 uno strumento resta aperto al Basic
                d[k] = {s: copy.deepcopy(originale[k][s]) for s in ASSAGGIO[k] if s in originale[k]}
                d.setdefault("assaggio", {})[k] = len(originale[k])   # quanti strumenti in tutto (per il lucchetto)
                log.info("premium: assaggio Basic %s = %s su %d strumenti", k, list(d[k]), len(originale[k]))
    # v8.08 MACRO chiusa al Basic (Ya, 18/11/2026): driver, tabella "gia' scontato" e liquidita' Fed sono Premium.
    # Al Basic resta solo il punteggio del clima (lancetta "Clima del mercato" della Dashboard).
    m = originale.get("market")
    if isinstance(m, dict):
        toppe.append([["market"], copy.deepcopy(m)])
        d["market"] = {"risk": m.get("risk")}
    return d, toppe


def pagina(data):
    """Dati della pagina del sito -> (dati da pubblicare, blocco Premium cifrato o None).
    Senza chiave si pubblica SOLO la parte Basic (mai i dati Premium in chiaro)."""
    basic, toppe = separa(data)
    blocco = cifra(toppe) if toppe else None
    if toppe and not blocco:
        log.warning("premium: %d blocchi Premium tolti dalla pagina e non pubblicati (manca la chiave)", len(toppe))
    return basic, blocco


def file_premium(obj, basic=None):
    """Contenuto di un file JSON del sito con parte Premium:
    basic=None -> tutto Premium: {"__p": cifrato}; altrimenti la versione Basic con dentro "__p" (il file completo).
    Senza chiave: solo la versione Basic (o {} se tutto il file e' Premium)."""
    blocco = cifra(obj)
    out = dict(basic) if basic is not None else {}
    if blocco:
        out["__p"] = blocco
    return out


# --------------------------------------------------------------------------- file delle azioni nel sito
# cartelle con un file per titolo: tutto Premium (scheda completa: grafico, bilanci, dividendi, notizie, profilo con ISIN)
AZ_CARTELLE = ("titoli", "bilanci", "bilanci_storia", "dividendi", "notizie", "intraday", "profili")
# file non usati dalla pagina che contengono nomi Premium: non si pubblicano
AZ_VIA = ("satellite.json", "bilanci.json")
# campi di ogni titolo che restano in Basic (ricerca per nome, prezzo, carte dei settori); il resto e' Premium
AZ_BASIC = ("t", "n", "s", "l", "val", "p", "data", "v1g", "v1m", "vytd", "t200", "dq", "ev", "spl")
# parti di top.json che restano in Basic (quadro economico, stato dei dati); "titoli" e "sconto" sono Premium
TOP_BASIC_N = 2          # v8.65 (Ya, 22/11/2026): aziende della "Selezione di oggi" visibili al Basic
TOP_BASIC = ("aggiornato", "mese", "anomalia", "settori", "listini", "economie", "ampiezza")


def _leggi(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def _scrivi(p, obj):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


def proteggi_azioni(dest):
    """Rende Premium i dati delle azioni copiati nel sito (<sito>/azioni): file per titolo cifrati, indice e top.json
    con la sola parte Basic in chiaro. Senza chiave: si pubblica solo la parte Basic. -> numero di file cifrati."""
    if not os.path.isdir(dest):
        return 0
    n = 0
    try:                                    # v9.800 che cosa fa ogni azienda: un file aperto a tutti, creato prima di proteggere i profili
        from . import chi_sono
        chi_sono.crea(dest)
    except Exception as e:                  # noqa: BLE001 - mai bloccante
        log.warning("chi sono non creato: %s", type(e).__name__)
    for nome in AZ_VIA:
        try:
            os.remove(os.path.join(dest, nome))
        except OSError:
            pass
    for c in AZ_CARTELLE:
        cart = os.path.join(dest, c)
        if not os.path.isdir(cart):
            continue
        for f in os.listdir(cart):
            if not f.endswith(".json"):
                continue
            p = os.path.join(cart, f)
            try:
                _scrivi(p, file_premium(_leggi(p)))
                n += 1
            except Exception as e:
                log.warning("premium: %s/%s non protetto (%s), tolto dal sito", c, f, type(e).__name__)
                os.remove(p)
    p = os.path.join(dest, "indice.json")
    if os.path.isfile(p):
        d = _leggi(p)
        basic = {k: v for k, v in d.items() if k not in ("titoli", "top")}
        basic["titoli"] = [{k: t[k] for k in AZ_BASIC if k in t} for t in d.get("titoli") or []]
        _scrivi(p, file_premium(d, basic))
        n += 1
    p = os.path.join(dest, "mag7.json")                # v9.01 Magnifiche 7: tutto Premium
    if os.path.isfile(p):
        _scrivi(p, file_premium(_leggi(p)))
        n += 1
    p = os.path.join(dest, "agente_azioni.json")       # v9.700 la tavola delle azioni dell'Agente: tutta Premium
    if os.path.isfile(p):
        _scrivi(p, file_premium(_leggi(p)))
        n += 1
    p = os.path.join(dest, "miliardari.json")          # v9.184 portafogli 13F: il Basic vede chi sono e le prime 3
    if os.path.isfile(p):
        d = _leggi(p)
        basic = {k: d[k] for k in ("v", "agg") if k in d}
        basic["investitori"] = [dict({k: v for k, v in s.items() if k not in ("pos", "vendute", "mosse")},
                                     pos=(s.get("pos") or [])[:3]) for s in d.get("investitori") or []]
        basic["piu_presenti"] = (d.get("piu_presenti") or [])[:5]
        _scrivi(p, file_premium(d, basic))
        n += 1
    p = os.path.join(dest, "insider_gruppo.json")     # v9.233 acquisti di gruppo: il Basic vede il totale e le prime 2
    if os.path.isfile(p):
        d = _leggi(p)
        basic = {k: d[k] for k in ("v", "agg", "giorni", "min_chi", "totale") if k in d}
        basic["titoli"] = (d.get("titoli") or [])[:2]
        _scrivi(p, file_premium(d, basic))
        n += 1
    p = os.path.join(dest, "top.json")
    if os.path.isfile(p):
        d = _leggi(p)
        basic = {k: d[k] for k in TOP_BASIC if k in d}
        basic["titoli"] = (d.get("titoli") or [])[:TOP_BASIC_N]   # v8.65 il Basic vede le prime 2 della Selezione di oggi
        _scrivi(p, file_premium(d, basic))
        n += 1
    log.info("premium: %d file delle azioni protetti%s", n, "" if pubblicazione() else " (SENZA chiave: solo Basic)")
    return n

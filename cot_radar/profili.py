"""PROFILO DELLE AZIENDE (v6.52): la scheda "chi e'" di ogni titolo dell'Azionario.

Cosa contiene (solo il necessario, in italiano dove possibile):
  - descrizione breve (cosa fa e cosa produce): riassunto di Wikipedia in italiano (in inglese se manca);
  - anno di fondazione, sede e paese, amministratore delegato (CEO), numero di dipendenti (ultimo dato);
  - borse dove e' quotata;
  - se negli ultimi 10 anni e' stata acquistata, da chi e in che anno.
Fonti libere e gratuite: Wikidata (dati strutturati, interrogazione SPARQL) e Wikipedia (riassunto della voce).
Il settore e il listino arrivano gia' dai dati di EdgeValor (azioni.py).

Come lavora (dentro il workflow Azioni, mai bloccante):
  - il ticker di Yahoo viene tradotto nel ticker di borsa di Wikidata (es. 0700.HK -> 700 su Hong Kong) e la borsa
    giusta e' riconosciuta dal suffisso, cosi' due aziende con lo stesso ticker su borse diverse non si confondono;
  - ogni profilo si riscarica al massimo una volta ogni 30 giorni, al massimo 300 titoli per giro (i dati cambiano
    di rado: CEO, dipendenti, acquisizioni);
  - User-Agent onesto con il nome del servizio e il contatto (Secret SEC_CONTATTO), come chiede Wikimedia.
Limite noto: "in vendita" non e' un dato pubblico affidabile, quindi non viene mostrato.
File scritto: pubblico/profili/<TICKER>.json (letto dalla scheda del titolo, solo quando la si apre)."""
import json
import re
import logging
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

from . import azioni as A

log = logging.getLogger(__name__)
SPARQL = "https://query.wikidata.org/sparql"
RIASSUNTO = "https://{lingua}.wikipedia.org/api/rest_v1/page/summary/{titolo}"
GIORNI_VALIDITA = 30            # un profilo si riscarica dopo 30 giorni
VERSIONE = 2                    # v6.73: profili con ISIN e abbinamento migliorato (i vecchi si rifanno una volta)
RIPROVA_VUOTI = 7               # titolo non trovato su Wikidata: si riprova dopo 7 giorni
RICERCA = 4                     # v7.13: anche la descrizione cercata su Wikipedia quando l'elemento non ha la voce; v7.7: ricerca anche su Wikipedia; i titoli senza descrizione si riprovano subito
RIPROVA_DESC = 3                # trovato ma riassunto Wikipedia non scaricato: si riprova dopo 3 giorni
MAX_PER_GIRO = 2000             # titoli aggiornati al massimo in un giro (v6.54: prima 300, troppo lento)
TEMPO_MAX = 2700                # secondi massimi per giro: oltre si riprende al giro dopo
LOTTO = 60                      # ticker per interrogazione SPARQL
PAUSA = 0.2                     # secondi tra le richieste a Wikipedia

# suffisso del ticker Yahoo -> parole che devono comparire nel nome (inglese) della borsa su Wikidata
BORSE = {"": ("nasdaq", "new york stock exchange", "nyse"), "MI": ("borsa italiana", "milan", "italian"),
         "DE": ("frankfurt", "xetra"), "PA": ("paris",), "AS": ("amsterdam",), "MC": ("madrid", "spanish"),
         "BR": ("brussels",), "HE": ("helsinki",), "T": ("tokyo",), "HK": ("hong kong",),
         "SS": ("shanghai",), "SZ": ("shenzhen",), "NS": ("national stock exchange of india", "bombay"),
         "L": ("london",), "TO": ("toronto",), "AX": ("australian securities exchange", "australian stock exchange")}


def _ua():
    c = os.environ.get("SEC_CONTATTO", "").strip()
    return "EdgeValor/1.0 (https://github.com/" + (os.environ.get("GITHUB_REPOSITORY") or "yahyaallouchi5-2025/cot-radar") + (f"; {c}" if "@" in c else "") + ")"


def _get(url, timeout=40):
    req = urllib.request.Request(url, headers={"User-Agent": _ua(), "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


# v9.512 (Ya, 20/12/2026: 710 titoli senza scheda) Wikidata a volte limita le interrogazioni a 1 al minuto (errore 429,
#   "rate-limiting to 1 req / min"): prima il lotto veniva saltato e i profili non arrivavano mai. Ora si aspetta e si
#   riprova (fino a 3 volte) e, dopo il primo 429, tutte le interrogazioni del giro rispettano la pausa di un minuto.
ATTESA_429 = 62
_stato_sparql = {"lento": False, "ultima": 0.0}


def _sparql(q, dormi=time.sleep):
    url = SPARQL + "?format=json&query=" + urllib.parse.quote(q)
    for giro in range(4):
        if _stato_sparql["lento"]:
            manca = ATTESA_429 - (time.time() - _stato_sparql["ultima"])
            if manca > 0:
                dormi(manca)
        try:
            _stato_sparql["ultima"] = time.time()
            return _get(url)["results"]["bindings"]
        except urllib.error.HTTPError as e:
            if e.code != 429 or giro == 3:
                raise
            if not _stato_sparql["lento"]:
                log.warning("profili: Wikidata limita le richieste (429): da ora una interrogazione al minuto")
            _stato_sparql["lento"] = True


def ticker_borsa(t):
    """Ticker Yahoo -> (ticker come su Wikidata, suffisso). Hong Kong senza zeri iniziali (0700.HK -> 700).
    v6.73: il trattino diventa punto SOLO per gli USA (BRK-B -> BRK.B); in India il trattino fa parte del
    ticker (BAJAJ-AUTO.NS) e prima veniva rovinato."""
    base, _, suf = t.partition(".")
    if suf == "HK":
        base = base.lstrip("0") or "0"
    # v7.23 classi di azioni a Londra e Toronto: Yahoo BT-A.L, RCI-B.TO -> su Wikidata BT.A, RCI.B
    return (base.replace("-", ".") if suf in ("", "L", "TO") else base), suf


def varianti(t):
    """v6.73: ticker alternativi con cui Wikidata registra lo stesso titolo (zeri iniziali a Hong Kong,
    ticker USA con il trattino originale)."""
    tk, suf = ticker_borsa(t)
    base = t.partition(".")[0]
    altri = {tk}
    if suf == "HK":
        altri |= {base, tk.zfill(4)}
    elif suf in ("", "L", "TO"):
        altri.add(base)
    return sorted(altri)


def _v(b, k):
    return (b.get(k) or {}).get("value")


def _qid(url):
    return url.rsplit("/", 1)[-1] if url else None


def trova_item(lotto):
    """{ticker Yahoo: QID} per un lotto di ticker, scegliendo la borsa coerente con il suffisso."""
    per_tk = {}
    for t in lotto:
        suf = ticker_borsa(t)[1]
        for tk in varianti(t):
            per_tk.setdefault(tk, []).append((t, suf))
    valori = " ".join(json.dumps(k) for k in per_tk)
    righe = _sparql(f"""SELECT ?tk ?item ?exL WHERE {{ VALUES ?tk {{ {valori} }}
      ?item p:P414 ?st . ?st ps:P414 ?ex; pq:P249 ?tk . ?ex rdfs:label ?exL FILTER(lang(?exL)="en") }}""")
    candidati = {}
    for b in righe:
        candidati.setdefault(_v(b, "tk"), []).append((_qid(_v(b, "item")), (_v(b, "exL") or "").lower()))
    out = {}
    for tk, lista in per_tk.items():
        for t, suf in lista:
            if t in out:
                continue                                  # gia' trovato con un'altra variante del ticker
            c = candidati.get(tk, [])
            buoni = [q for q, ex in c if any(p in ex for p in BORSE.get(suf, ()))]
            scelta = buoni or ([c[0][0]] if len({q for q, _ in c}) == 1 and c else [])
            if scelta:
                out[t] = scelta[0]
    return out


# v6.73 RICERCA PER NOME (quando il ticker non e' su Wikidata): si accetta un risultato SOLO se e' un'azienda
# quotata (borsa P414 o ISIN P946) e, se Wikidata indica il paese, e' lo stesso della borsa del titolo.
PAESE = {"": {"Q30"}, "MI": {"Q38"}, "DE": {"Q183"}, "PA": {"Q142"}, "AS": {"Q55"}, "MC": {"Q29"}, "BR": {"Q31"},
         "HE": {"Q33"}, "T": {"Q17"}, "HK": {"Q148", "Q8646"}, "SS": {"Q148"}, "SZ": {"Q148"}, "NS": {"Q668"},
         "L": {"Q145"}, "TO": {"Q16"}, "AX": {"Q408"}}
CERCA = "https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&type=item&limit=5&language=en&search="
FORME = r"[,.]?\s+(inc|incorporated|corp|corporation|co|company|ltd|limited|plc|s\.?p\.?a|ag|sa|se|nv|n\.v|holdings? co|group co)\.?$"


def pulisci_nome(n):
    """'Kikkoman Corporation' -> 'Kikkoman', 'Bajaj Auto Ltd.' -> 'Bajaj Auto' (forme societarie in coda)."""
    import re
    n = (n or "").strip()
    for _ in range(3):
        n2 = re.sub(FORME, "", n, flags=re.I).strip(" ,.")
        if n2 == n:
            break
        n = n2
    return n


# v7.7 RICERCA SU WIKIPEDIA (inglese): molte aziende asiatiche, indiane e italiane hanno la voce su Wikipedia ma
# la ricerca per nome di Wikidata non le trova (es. "JD.com", "Campari", "PetroChina"). Dai primi risultati di
# Wikipedia si prende l'elemento Wikidata collegato alla voce, che deve superare lo STESSO controllo di per_nome
# (azienda quotata, paese della borsa): nessun abbinamento a caso.
CERCA_WP = "https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srlimit=3&srsearch="
PROPS_WP = "https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageprops&ppprop=wikibase_item&titles="


def candidati_wikipedia(nome):
    """QID Wikidata delle prime voci di Wikipedia trovate per il nome dell'azienda (in ordine di pertinenza)."""
    r = _get(CERCA_WP + urllib.parse.quote(nome), timeout=20) or {}
    titoli = [x["title"] for x in (r.get("query") or {}).get("search", [])]
    if not titoli:
        return []
    pp = (_get(PROPS_WP + urllib.parse.quote("|".join(titoli)), timeout=20) or {}).get("query") or {}
    per_titolo = {x.get("title"): (x.get("pageprops") or {}).get("wikibase_item") for x in (pp.get("pages") or {}).values()}
    norm = {x.get("to"): x.get("from") for x in pp.get("normalized") or []}
    return [q for q in (per_titolo.get(t) or per_titolo.get(norm.get(t)) for t in titoli) if q]


def _norm(x):
    """minuscolo, senza accenti (Mondelēz -> mondelez, Tōkyū -> tokyu)."""
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", str(x or "")) if not unicodedata.combining(c)).lower()


GENERICHE = {"group", "groupe", "gruppo", "holdings", "holding", "plc", "inc", "corp", "corporation", "company", "limited",
             "ltd", "energy", "resources", "real", "estate", "bank", "banking", "banco", "financial", "finance", "capital",
             "international", "global", "industries", "mining", "gold", "silver", "metals", "minerals", "oil", "gas",
             "power", "electric", "motor", "motors", "technologies", "technology", "systems", "services", "trust", "reit",
             "units", "stapled", "class", "pharmaceutical", "pharmaceuticals", "investment", "investments", "entertainment",
             "communications", "software", "medical", "health", "healthcare", "insurance", "properties", "property",
             "national", "american", "china", "japan", "united", "royal", "first", "new", "general", "europe", "european",
             "solutions", "partners", "ventures", "exploration", "petroleum", "sports", "fashion", "retail", "value",
             "strategies", "securities", "airlines", "logistics", "infrastructure", "utilities", "foods", "brands", "enterprises"}


def pertinente(testo, nome, t):
    """v7.22 La descrizione parla davvero di QUESTA azienda? Deve citare una parola significativa del nome, il nome
    intero o il ticker. Evita le voci sbagliate trovate per nome (es. Baycurrent -> Toyota, Mediobanca -> Mindbody,
    l'indice SSE 50 al posto dell'azienda). Senza nome non si giudica (True)."""
    if not testo or not nome:
        return bool(testo)
    from .notizie_az import VUOTE
    txt = _norm(testo)
    parole = set(re.findall(r"[a-z0-9][a-z0-9&']*", txt.replace("-", " ")))     # v9.521 "coca-cola" -> coca, cola
    # v9.520 (20/12/2026: Unity "U" mostrava US Airways, Linde "LIN" mostrava LIN Media, JD Sports mostrava JD.com,
    #   Wise mostrava HSBC) regola piu' severa: le parole generiche del nome (group, energy, resources, bank...) non
    #   bastano piu', e il ticker vale solo se ha almeno 4 lettere e compare in MAIUSCOLO nel testo.
    nomi_p = re.findall(r"[a-z][a-z&']+", _norm(nome))                 # "mettler-toledo" -> mettler, toledo
    sign = [w for w in nomi_p if len(w) >= 3 and w not in VUOTE and w not in GENERICHE]
    base = t.split(".")[0]
    compatto = re.sub(r"[^a-z0-9]", "", _norm(nome))
    gen = [w for w in nomi_p if len(w) >= 3 and (w in GENERICHE or w in VUOTE)]
    corto = re.sub(r"[^a-z0-9]", "", _norm(pulisci_nome(nome)))        # "Plus500 Ltd." -> plus500
    # parola propria del nome nel testo (anche dentro un nome composto: "unibail" in "unibail-rodamco"), oppure, per i
    # nomi fatti solo di parole comuni ("Bank of China", "General Motors"), almeno due di quelle parole
    return (any(w in parole or (len(w) >= 5 and w in txt) for w in sign) or (not sign and len(gen) >= 2
                                                                           and sum(w in parole for w in gen) >= 2)
            or (len(corto) >= 4 and corto in re.sub(r"[^a-z0-9]", "", txt))
            # v9.521 nomi cortissimi (BP, A2A, ICG, E.ON, 3M): il nome intero come parola, o in testa al testo
            or (len(corto) >= 2 and corto in parole) or (len(corto) >= 3 and corto in re.sub(r"[^a-z0-9]", "", txt[:80]))
            or (len(compatto) >= 4 and compatto in re.sub(r"[^a-z0-9]", "", txt))
            or (len(base) >= 4 and base.isalpha() and re.search(r"(?<![A-Za-z])" + re.escape(base.upper()) + r"(?![A-Za-z])",
                                                                  str(testo)) is not None))


# v9.574 parole del nome che non dicono CHI e' l'azienda (forme societarie, classi di azioni): non contano nel confronto
LEGALI = {"incorporated", "aktiengesellschaft", "societe", "sociedad", "societa", "anonyme", "anonima", "europeenne", "koninklijke",
          "compagnie", "subordinate", "voting", "public", "worldwide", "companies", "enterprise", "information", "engineering", "with", "cayman", "deutsche", "subor", "groep"}
# nome commerciale diverso da quello di borsa, voce controllata a mano il 23/12/2026
VOCE_OK = {"FICO", "ZBH", "DSFIR.AS", "600690.SS", "6690.HK", "ERIE", "ROK", "9007.T", "9001.T", "9009.T", "AXON", "BGA.AX", "SGO.PA",
           "5706.T", "600887.SS", "AD.AS", "EDP.LS"}


def altra_azienda(testo, etichetta, nome, t):
    """v9.574 (23/12/2026: NewAmsterdam Pharma mostrava Kite Pharma, Oxford Biomedica mostrava Oxford Nanopore, Tokyu Fudosan
    mostrava Mitsui Fudosan) True se la voce parla di una societa' dal nome SIMILE: una parola propria del nome (almeno 5
    lettere) non compare ne' nel testo ne' nel nome dell'elemento. "pertinente" si accontenta di una parola in comune."""
    if not testo or not nome or t in VOCE_OK:
        return False
    tutto = re.sub(r"[^a-z0-9]", "", _norm(testo) + _norm(etichetta))
    from .notizie_az import VUOTE
    parole = [w for w in re.findall(r"[a-z]{5,}", _norm(nome).replace("'", "")) if w not in VUOTE and w not in GENERICHE and w not in LEGALI]
    return any(w[:6] not in tutto for w in parole)


def voce_giusta(desc, etichetta, nome, t):
    """v9.517 L'elemento trovato su Wikidata e' davvero questa azienda? Si': se c'e' una descrizione (gia' passata da
    pertinente) oppure se il nome dell'elemento cita il nome dell'azienda. Senza il nostro nome non si giudica (True)."""
    if desc or not nome:
        return True
    return bool(etichetta) and pertinente(etichetta, nome, t)


def desc_da_wikipedia(t, nome, qid=None):
    """v7.13 Descrizione quando l'elemento Wikidata trovato non ha la voce italiana/inglese collegata (es. la
    "holding" invece dell'azienda): si cerca il nome su Wikipedia inglese e si prende la prima voce il cui elemento
    Wikidata e' lo stesso trovato prima oppure supera il controllo di _accetta (azienda quotata, paese giusto)."""
    q = pulisci_nome(nome)
    if len(q) < 3:
        return None
    r = _get(CERCA_WP + urllib.parse.quote(q), timeout=20) or {}
    titoli = [x["title"] for x in (r.get("query") or {}).get("search", [])]
    if not titoli:
        return None
    pp = (_get(PROPS_WP + urllib.parse.quote("|".join(titoli)), timeout=20) or {}).get("query") or {}
    per_titolo = {x.get("title"): (x.get("pageprops") or {}).get("wikibase_item") for x in (pp.get("pages") or {}).values()}
    for ti in titoli:
        c = per_titolo.get(ti)
        if c and (c == qid or _accetta(t, [c])):
            return riassunto("https://en.wikipedia.org/wiki/" + urllib.parse.quote(ti.replace(" ", "_")))
    return None


def _accetta(t, cand):
    """Il primo candidato che e' un'azienda quotata (borsa P414 o ISIN P946) del paese della borsa, oppure None."""
    if not cand:
        return None
    righe = _sparql(f"""SELECT ?item (SAMPLE(?pa) AS ?paese) (COUNT(?b) AS ?nb) (COUNT(?i) AS ?ni) WHERE {{
      VALUES ?item {{ {" ".join("wd:" + c for c in cand)} }}
      OPTIONAL{{?item wdt:P414 ?b}} OPTIONAL{{?item wdt:P946 ?i}} OPTIONAL{{?item wdt:P17 ?pa}} }} GROUP BY ?item""")
    info = {_qid(_v(b, "item")): (int(_v(b, "nb") or 0) + int(_v(b, "ni") or 0), _qid(_v(b, "paese"))) for b in righe}
    paesi = PAESE.get(ticker_borsa(t)[1], set())
    for c in cand:                                        # nell'ordine di pertinenza della ricerca
        quotata, pa = info.get(c, (0, None))
        if quotata and (pa is None or not paesi or pa in paesi):
            return c
    return None


def per_nome(titoli):
    """{ticker: QID} cercando il nome dell'azienda su Wikidata e poi (v7.7) su Wikipedia; titoli = [(ticker, nome)]."""
    out = {}
    for t, nome in titoli:
        q = pulisci_nome(nome)
        if len(q) < 3:
            continue
        for fonte in ("wikidata", "wikipedia"):
            try:
                cand = ([x["id"] for x in _get(CERCA + urllib.parse.quote(q), timeout=20).get("search", [])]
                        if fonte == "wikidata" else candidati_wikipedia(q))
                c = _accetta(t, cand)
            except Exception as e:
                log.warning("profili: ricerca per nome (%s) non riuscita per %s (%s)", fonte, t, type(e).__name__)
                c = None
            if c:
                out[t] = c
                break
            time.sleep(PAUSA)
    return out


# ISIN: prefisso del paese atteso per ogni borsa (Hong Kong: molte societa' sono registrate alle Cayman o Bermuda)
PREFISSO_ISIN = {"": ("US",), "MI": ("IT",), "DE": ("DE",), "PA": ("FR",), "AS": ("NL",), "MC": ("ES",), "BR": ("BE",),
                 "HE": ("FI",), "T": ("JP",), "HK": ("HK", "KY", "BM", "CN"), "SS": ("CN",), "SZ": ("CN",), "NS": ("IN",),
                 "L": ("GB", "JE", "GG", "IE", "IM"), "TO": ("CA",), "AX": ("AU", "NZ")}


def scegli_isin(lista, t):
    """L'ISIN del titolo: quello con il prefisso del paese della borsa, altrimenti il primo (in ordine)."""
    lista = sorted({x for x in lista if x and len(x) == 12})
    pref = PREFISSO_ISIN.get(ticker_borsa(t)[1], ())
    for p in pref:
        for x in lista:
            if x.startswith(p):
                return x
    # v9.568 titolo quotato fuori dagli USA con il solo ISIN americano = certificato di deposito (ADR/GDR), un altro
    #   strumento: chi lo copia nel broker compra una cosa diversa. Meglio nessun ISIN.
    if pref and "US" not in pref:
        lista = [x for x in lista if not x.startswith("US")]
    return lista[0] if lista else None


def scegli_sede(sedi, paesi, t=None):
    """v9.574 (Tesla "Austin, Israele", FedEx "Canada", Canon "Krefeld": trovati il 23/12/2026) SEDE E PAESE GIUSTI.
    Wikidata elenca anche le sedi passate, le filiali e tutti i paesi dove l'azienda opera; prima se ne prendeva una a caso.
      sedi  = [{"id", "nome", "paese" (etichetta), "pq" (codice del paese), "pref", "fine", "da"}]
      paesi = [{"id", "nome", "pref", "fine"}]
    REGOLA: via le sedi chiuse; se ce n'e' una "preferita" solo quelle; prima quelle nel paese della borsa, poi la piu'
    recente. Il paese e' SEMPRE quello della sede scelta; senza sede, il paese della borsa se e' tra quelli elencati.
    DEBUG: scegli_sede([{"id": "Q1", "nome": "Austin", "paese": "Stati Uniti d'America", "pq": "Q30"}], [], "TSLA")"""
    casa = PAESE.get(ticker_borsa(t)[1], set()) if t else set()

    def attive(l):
        l = [x for x in l if x.get("nome") and not x.get("fine")]
        return [x for x in l if x.get("pref")] or l
    s = sorted(attive(sedi), key=lambda x: x.get("da") or "", reverse=True)
    s = [x for x in s if x.get("pq") in casa] or s
    if s and s[0].get("paese"):
        return s[0]["nome"], s[0]["paese"]
    pa = attive(paesi)
    pa = [x for x in pa if x["id"] in casa] or pa
    return (s[0]["nome"] if s else None), (pa[0]["nome"] if len({x["id"] for x in pa}) == 1 else None)   # piu' paesi possibili = nessuno


def fatti(qids):
    """Dati strutturati per una lista di QID: fondazione, CEO, sede, paese, sito, voci Wikipedia, borse,
    dipendenti (ultimo dato), acquisizioni fatte e subite negli ultimi 10 anni."""
    val = " ".join("wd:" + q for q in qids)
    out = {q: {"ceo": [], "borse": [], "acq": [], "da": [], "dip": [], "isin": [], "sedi": [], "paesi": []} for q in qids}
    for b in _sparql(f"""SELECT ?item (MIN(?inc) AS ?fond)
      (SAMPLE(?itA) AS ?it) (SAMPLE(?enA) AS ?en) (SAMPLE(?sito) AS ?web) (SAMPLE(?lab) AS ?nome)
      WHERE {{ VALUES ?item {{ {val} }}
      OPTIONAL{{?item wdt:P571 ?inc}}
      OPTIONAL{{?item rdfs:label ?lab FILTER(lang(?lab)="en")}}
      OPTIONAL{{?itA schema:about ?item; schema:isPartOf <https://it.wikipedia.org/>}}
      OPTIONAL{{?enA schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>}}
      OPTIONAL{{?item wdt:P856 ?sito}} }} GROUP BY ?item"""):
        q = _qid(_v(b, "item"))
        out[q].update({"fond": (_v(b, "fond") or "")[:4] or None, "it": _v(b, "it"), "en": _v(b, "en"), "web": _v(b, "web"), "nome": _v(b, "nome")})
    # v9.574 sedi e paesi uno per uno, con data di inizio, di fine e il paese della sede: la scelta la fa scegli_sede
    #   VALUES ripetuto nei due rami: scritto una volta sola fuori, Wikidata non risponde in tempo (errore 500, 23/12/2026)
    for b in _sparql(f"""SELECT ?item ?k ?h ?hL ?c ?cL ?rk ?fine ?da WHERE {{
      {{ VALUES ?item {{ {val} }} ?item p:P159 ?s. ?s ps:P159 ?h; wikibase:rank ?rk. ?h rdfs:label ?hL. FILTER(lang(?hL)="it") BIND("s" AS ?k)
         OPTIONAL{{?h wdt:P17 ?c. ?c rdfs:label ?cL. FILTER(lang(?cL)="it")}} OPTIONAL{{?s pq:P582 ?fine}} OPTIONAL{{?s pq:P580 ?da}} }}
      UNION {{ VALUES ?item {{ {val} }} ?item p:P17 ?s. ?s ps:P17 ?h; wikibase:rank ?rk. ?h rdfs:label ?hL. FILTER(lang(?hL)="it") BIND("p" AS ?k)
         OPTIONAL{{?s pq:P582 ?fine}} }} }}"""):
        if (_v(b, "rk") or "").endswith("DeprecatedRank"):
            continue
        x = {"id": _qid(_v(b, "h")), "nome": _v(b, "hL"), "paese": _v(b, "cL"), "pq": _qid(_v(b, "c")),
             "pref": (_v(b, "rk") or "").endswith("PreferredRank"), "fine": _v(b, "fine"), "da": _v(b, "da")}
        out[_qid(_v(b, "item"))]["sedi" if _v(b, "k") == "s" else "paesi"].append(x)
    for b in _sparql(f"""SELECT ?item ?l WHERE {{ VALUES ?item {{ {val} }} ?item wdt:P169 ?c.
      ?c rdfs:label ?l FILTER(lang(?l)="en") }}"""):
        out[_qid(_v(b, "item"))]["ceo"].append(_v(b, "l"))
    for b in _sparql(f"""SELECT ?item ?l WHERE {{ VALUES ?item {{ {val} }} ?item wdt:P414 ?e.
      ?e rdfs:label ?l FILTER(lang(?l)="it") }}"""):
        out[_qid(_v(b, "item"))]["borse"].append(_v(b, "l"))
    for b in _sparql(f"""SELECT ?item ?i WHERE {{ VALUES ?item {{ {val} }} ?item wdt:P946 ?i }}"""):   # v6.73 ISIN
        out[_qid(_v(b, "item"))]["isin"].append(_v(b, "i"))
    for b in _sparql(f"""SELECT ?item ?n ?d WHERE {{ VALUES ?item {{ {val} }} ?item p:P1128 ?s. ?s ps:P1128 ?n.
      OPTIONAL{{?s pq:P585 ?d}} }}"""):
        out[_qid(_v(b, "item"))]["dip"].append((_v(b, "d") or "", _v(b, "n")))
    anno_min = date.today().year - 10
    # "acquisita da" negli ultimi 10 anni (proprietario con data d'inizio). Le acquisizioni FATTE dall'azienda
    # su Wikidata sono troppo incomplete (e l'interrogazione inversa e' lenta): non vengono mostrate.
    try:
        for b in _sparql(f"""SELECT ?item ?xL ?inizio WHERE {{ VALUES ?item {{ {val} }}
          ?item p:P127 ?s. ?s ps:P127 ?x; pq:P580 ?inizio. FILTER(YEAR(?inizio) >= {date.today().year - 10})
          ?x rdfs:label ?xL FILTER(lang(?xL)="en") }}"""):
            voce = {"nome": _v(b, "xL"), "anno": int((_v(b, "inizio") or "0")[:4])}
            lista = out[_qid(_v(b, "item"))]["da"]
            if voce["nome"] not in [x["nome"] for x in lista]:
                lista.append(voce)
    except Exception as e:
        log.warning("profili: proprietari non scaricati (%s)", type(e).__name__)
    return out


def riassunto(url_voce):
    """Prime 2 frasi del riassunto di Wikipedia (max ~360 caratteri). None se la voce non c'e'."""
    if not url_voce:
        return None
    lingua = url_voce.split("//", 1)[1].split(".", 1)[0]
    titolo = url_voce.rsplit("/wiki/", 1)[-1]
    try:
        testo = (_get(RIASSUNTO.format(lingua=lingua, titolo=titolo)) or {}).get("extract") or ""
    except Exception as e:
        log.warning("profili: riassunto %s non scaricato (%s)", titolo, type(e).__name__)
        return None
    frasi, out = testo.replace("\n", " ").split(". "), ""
    for f in frasi:
        if len(out) + len(f) > 360 and out:
            break
        out += f.rstrip(".") + ". "
    return {"testo": out.strip(), "lingua": lingua, "url": url_voce} if out.strip() else None


URL_TRADUCI = "https://translate.googleapis.com/translate_a/single?client=gtx&sl={da}&tl=it&dt=t&q={q}"


def traduci(desc):
    """v6.54c: aggiunge alla descrizione non italiana la traduzione automatica (campo "trad"). Servizio gratuito
    senza chiave; se non risponde la scheda si arrangia da sola (traduce nel browser). Mai bloccante."""
    if not desc or desc.get("lingua") == "it" or desc.get("trad"):
        return desc
    try:
        r = _get(URL_TRADUCI.format(da=desc.get("lingua") or "auto", q=urllib.parse.quote(desc["testo"])), timeout=20)
        it = "".join(x[0] for x in (r[0] or []) if x and x[0]).strip()
        if it:
            desc = dict(desc, trad=it)
    except Exception as e:
        log.warning("profili: traduzione non riuscita (%s)", type(e).__name__)
    return desc


def componi(t, f, desc, oggi):
    """Il profilo pubblicato (compatto). Dipendenti: il dato piu' recente."""
    dip = sorted((d, n) for d, n in f.get("dip", []) if n)
    if f.get("sedi") or f.get("paesi"):                    # v9.574 (la strada di riserva passa gia' sede e paese)
        sede, paese = scegli_sede(f.get("sedi") or [], f.get("paesi") or [], t)
        f = dict(f, sede=sede, paese=paese)
    return {"t": t, "agg": oggi.isoformat(), "desc": desc, "fondata": f.get("fond"), "sede": f.get("sede"),
            "paese": f.get("paese"), "ceo": sorted(set(f.get("ceo", [])))[:2],
            "dipendenti": {"n": int(float(dip[-1][1])), "anno": dip[-1][0][:4] or None} if dip else None,
            "borse": sorted(set(f.get("borse", [])))[:4],
            "acquisita_da": sorted(f.get("da", []), key=lambda x: -x["anno"])[:1],
            "sito": f.get("web"), "isin": scegli_isin(f.get("isin", []), t), "v": VERSIONE, "rv": RICERCA,
            "fonte": "Wikidata e Wikipedia"}


# v9.512 STRADA DI RISERVA SENZA SPARQL (Ya, 20/12/2026: "Bombardier... non spiega nulla"; 710 titoli senza scheda).
#   Quando le interrogazioni a Wikidata (SPARQL) non rispondono, il profilo si costruisce lo stesso con le API normali
#   di Wikipedia e Wikidata, che hanno limiti molto piu' larghi:
#     1) ricerca del nome su Wikipedia inglese (prime 3 voci);
#     2) dell'elemento Wikidata collegato si leggono i dati (wbgetentities): deve essere un'azienda quotata
#        (borsa, ticker o ISIN presenti), cosi' un omonimo non passa;
#     3) descrizione: voce italiana se esiste, altrimenti inglese (poi tradotta); deve parlare di questa azienda;
#     4) anno di fondazione, sede, paese e sito dai dati dell'elemento.
#   DEBUG: registro del workflow Azioni, righe "profili: riserva ...".
ENTITA_WD = "https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims%7Csitelinks%7Clabels&languages=it%7Cen&ids="


def _valore(claims, prop):
    """Primo valore di una proprieta' Wikidata (id dell'elemento, testo o anno), None se manca."""
    for c in claims.get(prop) or []:
        v = ((c.get("mainsnak") or {}).get("datavalue") or {}).get("value")
        if isinstance(v, dict):
            if v.get("id"):
                return v["id"]
            if v.get("time"):
                return v["time"][1:5]
            if v.get("text"):
                return v["text"]
        elif v:
            return v
    return None


def _etichette(ids):
    ids = [i for i in ids if i]
    if not ids:
        return {}
    e = (_get(ENTITA_WD + "%7C".join(ids), timeout=20) or {}).get("entities") or {}
    return {i: ((x.get("labels") or {}).get("it") or (x.get("labels") or {}).get("en") or {}).get("value") for i, x in e.items()}


def profilo_riserva(t, nome, oggi):
    """Profilo costruito senza SPARQL (vedi sopra). None se nessuna voce affidabile."""
    q = pulisci_nome(nome or "")
    if len(q) < 3:
        return None
    r = _get(CERCA_WP + urllib.parse.quote(q), timeout=20) or {}
    titoli = [x["title"] for x in (r.get("query") or {}).get("search", [])]
    if not titoli:
        return None
    pp = (_get(PROPS_WP + urllib.parse.quote("|".join(titoli)), timeout=20) or {}).get("query") or {}
    per_titolo = {x.get("title"): (x.get("pageprops") or {}).get("wikibase_item") for x in (pp.get("pages") or {}).values()}
    for ti in titoli:
        qid = per_titolo.get(ti)
        if not qid:
            continue
        ent = ((_get(ENTITA_WD + qid, timeout=20) or {}).get("entities") or {}).get(qid) or {}
        cl = ent.get("claims") or {}
        if not (cl.get("P414") or cl.get("P249") or cl.get("P946")):      # borsa, ticker o ISIN: azienda quotata
            continue
        it = ((ent.get("sitelinks") or {}).get("itwiki") or {}).get("title")
        desc = (riassunto("https://it.wikipedia.org/wiki/" + urllib.parse.quote(it.replace(" ", "_"))) if it else None) \
            or riassunto("https://en.wikipedia.org/wiki/" + urllib.parse.quote(ti.replace(" ", "_")))
        if not desc or not pertinente(desc.get("testo"), nome, t):
            continue
        sede, paese = _valore(cl, "P159"), _valore(cl, "P17")
        nomi_id = _etichette([sede, paese])
        f = {"fond": _valore(cl, "P571"), "sede": nomi_id.get(sede), "paese": nomi_id.get(paese), "web": _valore(cl, "P856"),
             "isin": [v for v in [_valore(cl, "P946")] if v]}
        log.warning("profili: riserva senza SPARQL per %s -> %s (%s)", t, ti, qid)
        return componi(t, f, traduci(desc), oggi)
    return None


# v9.568 schede da rifare una volta con il controllo nuovo: avevano sede, sito o paese di un'altra societa'
RIFARE = {"5101.T", "9633.HK", "600030.SS", "MB.MI", "5201.T", "5214.T", "5301.T", "SRG.MI", "POW.TO", "SGH.AX", "TT",
          "SU.TO", "EQR.AX", "PYC.AX", "WEB.AX"}
RIFARE_DAL = "2026-12-23"


def aggiorna(cartella, oggi=None, el=None, pausa=PAUSA):
    """Aggiorna i profili scaduti (piu' vecchi di 30 giorni o mancanti), al massimo MAX_PER_GIRO per giro."""
    oggi = oggi or date.today()
    titoli = [x["t"] for x in (el if el is not None else A.elenco())]
    file_di = lambda t: os.path.join(cartella, "pubblico", "profili", A._nome_file(t) + ".json")
    limite = (oggi - timedelta(days=GIORNI_VALIDITA)).isoformat()
    # v6.54: prima i titoli USA (ticker senza suffisso di borsa), poi gli altri; quelli senza voce su Wikidata
    # ricevono un file "vuoto" con la data, cosi' non vengono richiesti a ogni giro
    lim_vuoti = (oggi - timedelta(days=RIPROVA_VUOTI)).isoformat()
    lim_desc = (oggi - timedelta(days=RIPROVA_DESC)).isoformat()

    nomi = {x["t"]: x.get("nome") for x in (el if el is not None else A.elenco())}

    def scaduto(t):                              # vecchio di 30 giorni, oppure in inglese senza traduzione (v6.54c)
        p = A._leggi(file_di(t)) or {}
        d = p.get("desc") or {}
        agg = p.get("agg") or ""
        if p.get("vuoto"):                       # v6.73: i titoli non trovati si riprovano ogni settimana
            return agg < lim_vuoti or p.get("rv") != RICERCA            # v7.7: e subito con la ricerca nuova
        if t in RIFARE and agg < RIFARE_DAL:
            return True
        return (agg < limite or p.get("v") != VERSIONE or (not d and (agg < lim_desc or p.get("rv") != RICERCA))
                or (not d and p.get("cv") != 1)        # v9.517 scheda senza descrizione mai verificata: si rifa' una volta
                or (d.get("lingua") not in (None, "it") and not d.get("trad"))
                or (d and not pertinente(d.get("testo"), nomi.get(t), t)))     # v7.22: descrizione di un'altra azienda
    da_fare = [t for t in titoli if scaduto(t)]
    # v9.510 (Ya, 20/12/2026: "Bombardier... non spiega nulla") PRIMA i titoli che non hanno ancora nessun profilo: prima
    #   venivano sempre rifatti per primi i titoli USA scaduti e il tempo del giro finiva prima di arrivare ai listini
    #   aggiunti dopo (Londra, Toronto, Australia: circa 700 titoli senza scheda). Poi USA, poi gli altri.
    senza = {t for t in da_fare if not os.path.exists(file_di(t))}
    log.warning("profili: %d titoli da aggiornare, di cui %d senza nessun profilo (passano per primi)", len(da_fare), len(senza))
    da_fare = sorted(da_fare, key=lambda t: (t not in senza, "." in t))[:MAX_PER_GIRO]
    fatti_ok, mancanti, inizio = 0, [], time.time()
    for i in range(0, len(da_fare), LOTTO):
        if time.time() - inizio > TEMPO_MAX:
            log.warning("profili: tempo massimo raggiunto, %d titoli rimandati al prossimo giro", len(da_fare) - i)
            break
        lotto = da_fare[i:i + LOTTO]
        try:
            qid = trova_item(lotto)
            persi = [(t, nomi.get(t)) for t in lotto if t not in qid and nomi.get(t)]
            if persi:                               # v6.73: ticker non su Wikidata -> ricerca per nome
                qid.update(per_nome(persi))
            if i == 0:
                log.warning("profili: primo lotto, %d ticker su %d trovati su Wikidata", len(qid), len(lotto))
            dati = fatti(sorted(set(qid.values()))) if qid else {}
        except Exception as e:                      # Wikidata lento o giu': riprova al prossimo giro, niente blocchi
            log.warning("profili: lotto %d non scaricato (%s: %s)", i // LOTTO + 1, type(e).__name__, e)
            # v9.512 SPARQL non risponde: i titoli SENZA nessun profilo si fanno con la strada di riserva (uno per uno);
            #   quelli che hanno gia' una scheda restano com'e' e si riprovano al prossimo giro
            for t in lotto:
                if t not in senza or time.time() - inizio > TEMPO_MAX:
                    continue
                try:
                    p = profilo_riserva(t, nomi.get(t), oggi)
                except Exception as e2:
                    log.warning("profili: riserva non riuscita per %s (%s)", t, type(e2).__name__)
                    continue
                if p:
                    A._scrivi(file_di(t), p)
                    fatti_ok += 1
                if pausa:
                    time.sleep(pausa)
            continue
        for t in lotto:
            if t not in qid:
                mancanti.append(t)
                A._scrivi(file_di(t), {"t": t, "agg": oggi.isoformat(), "vuoto": 1, "rv": RICERCA})   # il sito mostra i dati base
                continue
            f = dati.get(qid[t], {})
            desc = riassunto(f.get("it")) or riassunto(f.get("en"))
            # v9.568 ELEMENTO DI UN'ALTRA SOCIETA' (trovato il 22/12/2026: Mediobanca con sede e sito di Mindbody, Snam con
            #   quelli di Seritage). Il ticker su Wikidata puo' portare a un'azienda di un'altra borsa; prima la descrizione
            #   giusta, trovata per nome, faceva passare anche i dati sbagliati. Se ne' il nome dell'elemento ne' la SUA voce
            #   parlano di questa azienda, l'elemento si butta e si cerca per nome. DEBUG: "profili: elemento sbagliato".
            if nomi.get(t) and f.get("nome") and not pertinente(f["nome"], nomi[t], t) \
                    and not (desc and pertinente(desc.get("testo"), nomi[t], t)):
                log.warning("profili: elemento sbagliato per %s (%r invece di %r), cerco per nome", t, f["nome"], nomi[t])
                f, desc = {}, None
                try:
                    q2 = per_nome([(t, nomi[t])]).get(t)
                    f2 = fatti([q2]).get(q2, {}) if q2 and q2 != qid[t] else {}
                    if f2.get("nome") and pertinente(f2["nome"], nomi[t], t):
                        f = f2
                        desc = riassunto(f.get("it")) or riassunto(f.get("en"))
                except Exception as e:
                    log.warning("profili: ricerca per nome non riuscita per %s (%s)", t, type(e).__name__)
            if not desc and nomi.get(t):                # v7.13: voce non collegata all'elemento -> ricerca per nome
                try:
                    desc = desc_da_wikipedia(t, nomi[t], qid[t])
                except Exception as e:
                    log.warning("profili: descrizione da Wikipedia non trovata per %s (%s)", t, type(e).__name__)
            if desc and not pertinente(desc.get("testo"), nomi.get(t), t):   # v7.22: voce di un'altra azienda
                log.warning("profili: descrizione scartata per %s (parla di un'altra azienda)", t)
                desc = None
            if desc and altra_azienda(desc.get("testo"), f.get("nome"), nomi.get(t), t):     # v9.574 societa' dal nome simile
                log.warning("profili: nome simile, voce scartata per %s (%r non e' %r)", t, f.get("nome"), nomi.get(t))
                if not (f.get("nome") and not altra_azienda(f["nome"], "", nomi.get(t), t)):
                    f = {}                                # anche l'elemento e' di un'altra societa': via sede, sito e ISIN
                desc = None
            # v9.517 VOCE DI UN'ALTRA AZIENDA (trovato il 20/12/2026: Keyera KEY.TO con sede a Cleveland e il sito di
            #   KeyCorp; 21 titoli di Toronto tutti "fondata 2002, Toronto"). Il ticker su Wikidata puo' portare a
            #   un'altra societa' (stesso ticker in un'altra borsa, o un elemento sbagliato). Se non c'e' una descrizione
            #   che parla di questa azienda E nemmeno il nome dell'elemento le corrisponde, i dati non si pubblicano:
            #   meglio nessuna scheda che anno, sede e sito di un'altra societa'. DEBUG: riga "profili: voce scartata".
            if not voce_giusta(desc, f.get("nome"), nomi.get(t), t):
                log.warning("profili: voce scartata per %s (elemento Wikidata %r non corrisponde a %r)", t, f.get("nome"),
                            nomi.get(t))
                mancanti.append(t)
                A._scrivi(file_di(t), {"t": t, "agg": oggi.isoformat(), "vuoto": 1, "rv": RICERCA})
                continue
            desc = traduci(desc)
            if pausa:
                time.sleep(pausa)
            A._scrivi(file_di(t), dict(componi(t, f, desc, oggi), cv=1))
            fatti_ok += 1
    # riepilogo sempre visibile nel registro del workflow (livello warning: le info non vengono stampate)
    log.warning("profili aziende: %d da aggiornare, %d aggiornati, %d senza voce su Wikidata%s", len(da_fare), fatti_ok,
                len(mancanti), (" (es. " + ", ".join(mancanti[:8]) + ")") if mancanti else "")
    return {"aggiornati": fatti_ok, "mancanti": mancanti}


# ---------- v9.304 DESCRIZIONI SCRITTE A MANO (Ya, 09/12/2026: "non posso comprare un'azione e non sapere cosa produce")
# Per le aziende che Wikidata e Wikipedia non coprono (o coprono senza riassunto) la descrizione arriva da
# cot_radar/descrizioni.json, scritto da Claude con fonti affidabili (sito dell'azienda, relazioni annuali, Borsa):
#   {"TICKER": {"testo": "...", "fondata": "1925", "sede": "Milano", "paese": "Italia", "ceo": ["Nome Cognome"],
#               "sito": "https://...", "fonte": "Sito ufficiale e relazione annuale 2025"}}
# Si applica DOPO aggiorna() e non dipende dalla rete: il profilo prende la descrizione scritta a mano (anche al posto
# di quella automatica, se troppo vaga); i dati gia' presenti da Wikidata (ISIN, dipendenti, borse...) restano. Mai bloccante.
FILE_MANUALI = os.path.join(os.path.dirname(__file__), "descrizioni.json")


def manuali():
    try:
        with open(FILE_MANUALI, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def unisci_manuale(p, m, t, oggi):
    """Profilo esistente (anche vuoto o None) + descrizione scritta a mano -> profilo da pubblicare."""
    p = dict(p or {})
    if p.get("vuoto") or not p:
        p = {"t": t, "agg": oggi.isoformat(), "v": VERSIONE, "rv": RICERCA, "borse": [], "acquisita_da": [], "ceo": []}
    # v9.304 la descrizione a mano sostituisce anche quella automatica troppo vaga ("e' una holding giapponese...")
    p["desc"] = {"testo": m["testo"], "lingua": "it", "manuale": 1}
    for k in ("fondata", "sede", "paese", "sito"):
        # v9.574 il dato scritto a mano vince SEMPRE su quello automatico (prima solo con "vince": Everpure mostrava la
        #   sede di Pandora Media e AbraSilver quella di un'azienda israeliana, con la sede giusta gia' scritta qui)
        if m.get(k):
            p[k] = m[k]
    if not p.get("ceo") and m.get("ceo"):
        p["ceo"] = list(m["ceo"])[:2]
    p["fonte"] = m.get("fonte") or p.get("fonte") or "EdgeValor"
    return p


def applica_manuali(cartella, oggi=None):
    """Scrive la descrizione a mano nei profili che non ce l'hanno. Restituisce quanti profili sono stati completati."""
    oggi = oggi or date.today()
    M, fatti = manuali(), 0
    for t, m in M.items():
        if not m.get("testo"):
            continue
        f = os.path.join(cartella, "pubblico", "profili", A._nome_file(t) + ".json")
        p = A._leggi(f)
        nuovo = unisci_manuale(p, m, t, oggi)          # la descrizione scritta a mano vince sempre (piu' chiara)
        if nuovo != p:
            A._scrivi(f, nuovo)
            fatti += 1
    log.warning("profili: %d descrizioni scritte a mano applicate (%d nel file)", fatti, len(M))
    completa_fatti(cartella)
    correggi_profili(cartella)                         # v9.564 per ultime: tolgono i dati di un'altra societa'
    return fatti


# ---------- v9.519 DATI DI BASE A MANO (Ya, 20/12/2026: "completalo una volta per sempre") ----------
# cot_radar/fatti_aziende.json = {"TICKER": {"fondata": "1917", "sede": "Espoo", "paese": "Finlandia"}} per le schede
# che hanno la descrizione ma non l'anno di fondazione o la sede (Wikidata non li riporta). Si riempie SOLO il campo
# vuoto: un dato gia' presente non si tocca. DEBUG: registro del workflow Azioni, riga "profili: dati di base".
FILE_FATTI = os.path.join(os.path.dirname(__file__), "fatti_aziende.json")


def completa_fatti(cartella, percorso=None):
    """Riempie fondata/sede/paese mancanti dai dati scritti a mano. Restituisce quante schede sono state completate."""
    try:
        with open(percorso or FILE_FATTI, encoding="utf-8") as fh:
            F = json.load(fh)
    except (OSError, ValueError) as e:
        log.warning("profili: dati di base a mano non letti (%s)", type(e).__name__)
        return 0
    n = 0
    for t, m in F.items():
        f = os.path.join(cartella, "pubblico", "profili", A._nome_file(t) + ".json")
        p = A._leggi(f)
        if not p or p.get("vuoto"):
            continue
        nuovo = dict(p)
        for k in ("fondata", "sede", "paese"):
            if not nuovo.get(k) and m.get(k):
                nuovo[k] = m[k]
        if nuovo != p:
            A._scrivi(f, nuovo)
            n += 1
    log.warning("profili: dati di base completati a mano in %d schede (%d nel file)", n, len(F))
    return n


# ---------- v9.564 CORREZIONI A MANO (22/12/2026: ISIN e paese di un'altra societa' su una ventina di schede) ----------
# cot_radar/correzioni_profili.json = {"TICKER": {"isin": null, "paese": "Italia"}}. A differenza di fatti_aziende.json
# (che riempie solo i campi vuoti) qui il valore scritto SOSTITUISCE quello automatico; null = il campo non si mostra.
# Serve quando Wikidata collega il ticker a un'altra azienda (Terna -> ISIN e paese USA): l'ISIN si usa per cercare il
# titolo dal broker, sbagliato e' peggio che assente. DEBUG: registro del workflow Azioni, riga "profili: correzioni".
FILE_CORREZIONI = os.path.join(os.path.dirname(__file__), "correzioni_profili.json")
CAMPI_CORREZIONE = ("isin", "paese", "sede", "fondata", "sito", "borse", "ceo", "dipendenti")


def correggi_profili(cartella, percorso=None):
    """Sostituisce nei profili i campi elencati nelle correzioni a mano. Restituisce quante schede sono cambiate."""
    try:
        with open(percorso or FILE_CORREZIONI, encoding="utf-8") as fh:
            C = json.load(fh)
    except (OSError, ValueError) as e:
        log.warning("profili: correzioni a mano non lette (%s)", type(e).__name__)
        return 0
    n = 0
    for t, m in C.items():
        f = os.path.join(cartella, "pubblico", "profili", A._nome_file(t) + ".json")
        p = A._leggi(f)
        if not p or p.get("vuoto"):
            continue
        nuovo = dict(p)
        for k in CAMPI_CORREZIONE:
            if k in m:
                nuovo[k] = m[k]
        if nuovo != p:
            A._scrivi(f, nuovo)
            n += 1
    log.warning("profili: correzioni a mano applicate a %d schede (%d nel file)", n, len(C))
    return n

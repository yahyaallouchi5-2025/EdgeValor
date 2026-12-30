"""AGENTE EDGEVALOR - 2) genera le domande di addestramento (italiano e inglese) da: nomi degli argomenti x forme di domanda,
domande vere, frasi di dialogo. Aggiunge saluti, errori di battitura, abbreviazioni da messaggio, articoli e preposizioni.
Uso: python3 genera.py <quante> <seme> [--tieni]  ->  lavoro/frasi.tsv  (domanda, atto, argomento, lingua, numero della domanda vera o -1)
--tieni: il 15% delle domande vere resta fuori dall'addestramento e va in lavoro/tenute.txt, per misurare onestamente le scelte."""
import json
import os
import random
import re
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
LAV = os.path.join(QUI, "lavoro")
N, SEME = int(sys.argv[1]), int(sys.argv[2])
R = random.Random(SEME)
K = json.load(open(os.path.join(LAV, "conoscenza.json"), encoding="utf-8"))
C = K["concetti"]


def blocchi(nome):
    out, atto = {}, None
    for r in open(os.path.join(QUI, nome), encoding="utf-8"):
        r = r.rstrip("\n")
        if not r or r[0] == "#":
            continue
        if r[0] == "[":
            atto = r[1:-1].rstrip("+")
            out.setdefault(atto, ([], []))
        else:
            a, _, b = r.partition("|")
            if a:
                out[atto][0].append(a)
            if b:
                out[atto][1].append(b)
    return out


FORME, DIAL = blocchi("modelli_domande.txt"), blocchi("modelli_dialogo.txt")
VIVE = []
for nf in ("domande_vive.txt", "domande_vive2.txt", "domande_vive3.txt"):
    for r in open(os.path.join(QUI, nf), encoding="utf-8"):
        if r[0] == "#" or not r.strip():
            continue
        i, atto, a, b = r.rstrip("\n").split("|")
        VIVE += [(x.strip(), atto, i, 0) for x in a.split(";") if x.strip()] + [(x.strip(), atto, i, 1) for x in b.split(";") if x.strip()]
NUM = {(v[0], v[1], v[2]): j for j, v in enumerate(VIVE)}                       # numero della domanda vera: lega ogni variante al vettore dell'insegnante
if "--tieni" in sys.argv:                                                      # esame interno: queste domande la rete non le vede
    R0 = random.Random(1)
    fuori_ = set(R0.sample(range(len(VIVE)), int(len(VIVE) * .12)))
    with open(os.path.join(LAV, "tenute.txt"), "w", encoding="utf-8") as f:
        f.write("".join(f"{VIVE[j][0]}|{VIVE[j][1]}|{VIVE[j][2]}|\n" for j in sorted(fuori_)))
    VIVE = [v for j, v in enumerate(VIVE) if j not in fuori_]


def atto_di(q):
    """intenzione della domanda "giusta" di un argomento (domande_concetti.txt)"""
    q = q.lower()
    return ("def" if re.match(r"cos'è|cosa sono|chi sono|chi sei|cosa vuol dire|chi c'è|what is|what are|what do(es)? .* mean|who |what's", q) else "quando" if re.match(r"quando|when", q)
            else "confronto" if re.match(r"confronta|compare", q) else "alto" if re.search(r"più (alta|forti|di più)|migliore|the most|highest|strongest|best", q) else "fai" if re.match(r"come (metto|disdico|accedo|elimino|cambio|installo|attivo|invito|condivido|contatto|collaboro|aggiungo|uso|disegno|scarico|si usa)|how do i", q)
            else "consiglio" if re.search(r"fa per me|right for me|inizio|do i start", q) else "val")


for c in C:
    VIVE += [(c["qi"].rstrip("?"), atto_di(c["qi"]), c["id"], 0)] * 3 + [(c["qe"].rstrip("?"), atto_di(c["qe"]), c["id"], 1)] * 3
PER_ARG = {}
for v in VIVE:
    PER_ARG.setdefault(v[2], []).append(v)
ARGV = list(PER_ARG)
OGG = {}
for t, k, a, b in K["entita"]:
    OGG.setdefault(t, []).append((a, b))
TIT = ["apple", "tesla", "nvidia", "microsoft", "amazon", "eni", "enel", "ferrari", "intesa sanpaolo", "netflix", "meta", "google", "unicredit", "stellantis",
       "coca cola", "lvmh", "asml", "volkswagen", "intel", "visa", "AAPL", "NVDA", "TSLA", "leonardo", "generali", "toyota", "palantir", "oracle"]
COP = ["eurusd", "eur/usd", "euro dollaro", "gbpusd", "usd/jpy", "dollaro yen", "eurgbp", "euro sterlina", "audusd", "usdchf", "eurjpy", "EURUSD", "GBP/JPY"]
TIPI = [("m", 44), ("c", 14), ("t", 20), ("f", 11), ("p", 8), ("i", 3)]
# nelle forme senza argomento ("migliori azioni") l'argomento si capisce dalle parole
TEMA = [(r"\bazion|\bstock|\btitol", "azionario"), (r"crypto|coin", "crypto"), (r"inflazion|inflation", "inflazione"), (r"paes|countr|recession", "paesi"), (r"settor|sector", "settori"),
        (r"valut|currenc", "forex"), (r"volatil|si muov|moves the|calm", "vol"), (r"compr|vend|bought|sold|buying|selling|bullish|bearish|fondi|speculat|rialzo|ribasso", "cot"), (r"crollo|crash|crollerà|crollare", "rischio3m"),
        (r"borsa è migliore|stock market is best", "azionario")]
ART = ["il ", "lo ", "la ", "l'", "i ", "gli ", "le ", "un ", "una "]
PREP = {"di ": ["di ", "del ", "della ", "dell'", "dei ", "delle "], "su ": ["su ", "sul ", "sulla ", "sull'", "sui "], "a ": ["a ", "al ", "alla ", "all'", "ai ", "alle "], "con ": ["con ", "con il ", "con la "],
        "in ": ["in ", "nel ", "nella ", "nell'"], "per ": ["per ", "per il ", "per la "]}
PRIMA = (["ciao, ", "scusa ", "senti ", "mi sai dire ", "vorrei sapere ", "per favore ", "ma ", "ok ", "e ", "allora ", "buongiorno, ", "una domanda: ", "secondo te ", "sai ", "dimmi ", "mi dici ", "ehi ", "però ", "quindi ", "volevo chiederti ", "puoi dirmi "],
         ["hi, ", "sorry, ", "hey ", "can you tell me ", "i'd like to know ", "please ", "but ", "ok ", "and ", "so ", "hello, ", "quick question: ", "do you know ", "tell me ", "well ", "actually ", "could you tell me "])
DOPO = (["?", "??", " per favore", " grazie", " adesso", " oggi", " esattamente", " secondo te", " in questo momento", " scusa", "!", " ?", " di preciso", " per me"],
        ["?", "??", " please", " thanks", " now", " today", " exactly", " in your opinion", " right now", "!", " ?", " for me", " then"])
SMS = [("che ", "ke "), ("perché", "xke"), ("perché", "perche"), ("non ", "nn "), ("comunque", "cmq"), ("quanto", "qnt"), ("per ", "x "), ("cos'è", "cose"), ("cos'è", "cos'e"), ("cosa ", "csa "), ("quando", "qnd"), ("com'è", "come"), ("sono", "so"),
       ("you", "u"), ("are ", "r "), ("what's", "whats"), ("please", "pls"), ("because", "cuz"), ("tomorrow", "tmr"), ("i'm", "im"), ("don't", "dont")]
LET = "abcdefghijklmnopqrstuvwxyz"


def oggetto(lg):
    t = R.choices([x[0] for x in TIPI], [x[1] for x in TIPI])[0]
    if t == "t":
        return R.choice(TIT)
    if t == "f":
        return R.choice(COP)
    n = R.choice(OGG[t])[lg if R.random() > .04 else 1 - lg]
    return n[0] if R.random() < .6 else R.choice(n)


def numero():
    return R.choice(["100", "500", "1000", "1.000", "2000", "5000", "5.000", "10000", "10.000", "50000", "1", "2", "3", "5", "10", "20", "25", "30", "0,5", "1,5"])


def sbaglia(w):
    if len(w) < 4:
        return w
    i = R.randrange(1, len(w) - 1)
    k = R.random()
    if k < .3:
        return w[:i] + w[i + 1:]
    if k < .55:
        return w[:i] + w[i + 1] + w[i] + w[i + 2:]
    if k < .75:
        return w[:i] + w[i] + w[i:]
    return w[:i] + R.choice(LET) + w[i + 1:]


SIN = [{}, {}]
for r in open(os.path.join(QUI, "sinonimi.txt"), encoding="utf-8"):
    if r[:3] in ("it:", "en:"):
        g = r[3:].strip().split(";")
        SIN[r[:2] == "en"].setdefault(g[0], g[1:])
RXS = [re.compile(r"\b(" + "|".join(re.escape(w) for w in sorted(d, key=len, reverse=True)) + r")\b") for d in SIN]


def varia(q, lg):
    """Cambia qualche parola con un sinonimo: insegna il senso, non la forma esatta."""
    return RXS[lg].sub(lambda m: R.choice(SIN[lg][m.group(1)]) if R.random() < .5 else m.group(1), q)


def sporca(q, lg):
    if R.random() < .45:
        q = varia(q, lg)
    r = R.random()
    if r < .22:
        q = R.choice(PRIMA[lg]) + q
    if R.random() < .3:
        q += R.choice(DOPO[lg])
    if R.random() < .06:
        q = R.choice(PRIMA[lg]) + q
    if R.random() < .12:
        a, b = R.choice(SMS)
        q = q.replace(a, b)
    if R.random() < .2:
        q = q.replace("è", "e").replace("é", "e").replace("à", "a").replace("ì", "i").replace("ò", "o").replace("ù", "u")
    if R.random() < .16:
        p = q.split(" ")
        i = R.randrange(len(p))
        p[i] = sbaglia(p[i])
        q = " ".join(p)
    if R.random() < .1:
        p = q.split(" ")
        p = [w for w in p if w not in ("il", "lo", "la", "i", "gli", "le", "di", "del", "della", "the", "a", "an", "of", "is") or R.random() < .4]
        q = " ".join(p) or q
    if R.random() < .15:
        q = q[:1].upper() + q[1:]
    if R.random() < .02:
        q = q.upper()
    return q


def nome(c, lg):
    n = c["it" if lg == 0 else "en"]
    x = n[0] if R.random() < .3 else R.choice(n)
    if R.random() < .03:
        x = R.choice(c["en" if lg == 0 else "it"])
    return x[:1].lower() + x[1:] if R.random() < .7 and not x.isupper() else x


def riempi(f, lg, c=None):
    q = f
    if c is not None:
        n = nome(c, lg)
        if lg == 0 and R.random() < .45:
            m = re.search(r"(\b(?:di|su|a|con|in|per) )\{T\}", q)
            if m:
                q = q.replace(m.group(0), R.choice(PREP[m.group(1)]) + "{T}")
            elif R.random() < .8:
                q = q.replace("{T}", R.choice(ART) + "{T}", 1)
        elif lg == 1 and R.random() < .3:
            q = q.replace("{T}", R.choice(["the ", "a ", "the "]) + "{T}", 1)
        q = q.replace("{T}", n).replace("{T2}", nome(R.choice(C), lg))
    while "{E}" in q or "{F}" in q or "{N}" in q:
        o = oggetto(lg)
        if lg == 0 and R.random() < .4:
            o = R.choice(ART[:7]) + o
        q = q.replace("{E}", o, 1).replace("{F}", oggetto(lg), 1).replace("{N}", numero(), 1)
    return q


CONT = {a: ([f for f in v[0] if "{T}" in f], [f for f in v[1] if "{T}" in f]) for a, v in FORME.items()}
SENZA = {a: ([f for f in v[0] if "{T}" not in f], [f for f in v[1] if "{T}" not in f]) for a, v in FORME.items()}
PESI_T = {"def": 26, "leggi": 15, "val": 22, "alto": 6, "basso": 4, "vai": 12, "fai": 9, "perche": 4, "quando": 6, "affidabile": 5, "fonte": 7}
EVENTI = {"fed", "bce", "cpi", "nfp", "pce", "ppi", "jolts", "retail", "claims", "ism", "uscita_cot", "rotazione", "halving", "calendario", "utili", "borse_orari", "aggiornamento", "prova"}
AZIONI = {"alert", "disdetta", "elimina", "lingua", "app", "notifiche", "invita", "condividi", "pagamento", "account", "lista", "pdf", "mio_conto", "indicatori", "disegni", "assistenza", "grafico", "timeframe", "community", "isin"}
CE = [c for c in C if c["id"] in EVENTI]
CA = [c for c in C if c["id"] in AZIONI]


def tema(q):
    for rx, i in TEMA:
        if re.search(rx, q):
            return i
    return "-"


def una():
    lg = 0 if R.random() < .55 else 1
    if R.random() < .05:
        return fuori(lg)
    x = R.random()
    if x < .25:                                                             # argomento
        a = R.choices(list(PESI_T), list(PESI_T.values()))[0]
        c = R.choice(C)
        if a == "quando" and R.random() < .8:
            c = R.choice(CE)
        if a == "fai" and R.random() < .75:
            c = R.choice(CA)
        f = R.choice(CONT[a][lg])
        return riempi(f, lg, c), a, c["id"], lg
    if x < .40:                                                             # oggetto (mercato, titolo, paese...)
        a = R.choices(["stato", "prezzo", "confronto", "vai", "perche", "quando", "consiglio", "previsione", "alto", "basso", "affidabile"], [26, 12, 14, 8, 8, 3, 15, 13, 8, 6, 1])[0]
        L = SENZA[a][lg]
        f = R.choice(L)
        q = riempi(f, lg)
        t = tema(f) if a in ("alto", "basso", "previsione") else ("utili" if a == "quando" else "-")
        return q, a, t, lg
    if x < .90:                                                             # domande vere: meta' scelte per argomento, cosi' nessuno resta indietro
        q, a, i, l2 = R.choice(VIVE) if R.random() < .5 else R.choice(PER_ARG[R.choice(ARGV)])
        return q, a, i, l2
    a = R.choices(list(DIAL), [1 if k not in ("fuori", "schermo", "punto", "calcolo", "critica") else 1.8 for k in DIAL])[0]
    q = riempi(R.choice(DIAL[a][lg]), lg)
    return q, a, ("dimensione" if a == "calcolo" and re.search(r"rischio|risk|stop|lott|lots", q) else "mio_conto" if a == "calcolo" and re.search(r"moderat|conserv|aggress", q) else "-"), lg


# FUORI TEMA: parole di tutti i giorni che non c'entrano con i mercati ("cos'e' una bicicletta", "how do i cook fish")
from wordfreq import top_n_list  # noqa: E402

NOSTRE = set()
for c in C:
    for x in c["it"] + c["en"]:
        NOSTRE |= set(re.findall(r"[a-zà-ù0-9]+", x.lower()))
for t in OGG.values():
    for a, b in t:
        for x in a + b:
            NOSTRE |= set(re.findall(r"[a-zà-ù0-9]+", x.lower()))
MERC = re.compile(r"merc|econom|finan|banc|bank|invest|azion|stock|market|trad|prezz|price|money|sold[oi]|euro|dollar|tass|rate|fond|fund|risch|risk|dat[ioa]|grafic|chart|port|valor|value|perd|guadagn|profit|loss|capital|credit|debit|debt|cost|pag|pay|vend|sell|compr|buy|crypt|coin|oro|gold")
COMUNI = [[w for w in top_n_list(lg, 9000)[250:] if len(w) > 3 and w.isalpha() and w not in NOSTRE and not MERC.search(w)] for lg in ("it", "en")]
FUORI = (["cos'è {W}", "cosa significa {W}", "come si fa {W}", "dove trovo {W}", "chi è {W}", "parlami di {W}", "{W}", "{W} {W2}", "mi piace {W}", "voglio {W}", "perché {W} {W2}", "quando {W}", "scrivimi {W}", "scrivi {W} su {W2}", "mi scrivi {W}",
          "raccontami {W}", "quanto {W}", "chi vincerà {W}", "mi aiuti con {W}", "come {W} {W2}", "traduci {W}", "cerca {W}", "ho {W}", "sono {W}", "dammi {W}", "qual è {W} migliore", "{W} o {W2}", "consigliami {W}", "ti piace {W}", "apri {W}"],
         ["what is {W}", "what does {W} mean", "how do i {W}", "where do i find {W}", "who is {W}", "tell me about {W}", "{W}", "{W} {W2}", "i like {W}", "i want {W}", "why {W} {W2}", "when {W}", "write me {W}", "write {W} about {W2}", "can you write {W}",
          "tell me {W}", "how much {W}", "who will win {W}", "help me with {W}", "how {W} {W2}", "translate {W}", "search {W}", "i have {W}", "i am {W}", "give me {W}", "what is the best {W}", "{W} or {W2}", "recommend {W}", "do you like {W}", "open {W}"])


def fuori(lg):
    return R.choice(FUORI[lg]).replace("{W}", R.choice(COMUNI[lg]), 1).replace("{W2}", R.choice(COMUNI[lg]), 1), "fuori", "-", lg


visti = set()
with open(os.path.join(LAV, "frasi.tsv"), "w", encoding="utf-8") as f:
    while len(visti) < N:
        q, a, t, lg = una()
        v = NUM.get((q, a, t), -1)
        q = sporca(q, lg).replace("\t", " ").strip()
        if (q, a, t) in visti or not q:
            continue
        visti.add((q, a, t))
        f.write(f"{q}\t{a}\t{t}\t{lg}\t{v}\n")
print("frasi", len(visti), "parole", sum(len(q.split()) for q, _, _ in visti))

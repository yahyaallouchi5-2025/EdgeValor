# -*- coding: utf-8 -*-
"""
ritracciamenti.py - v9.281 CARD "OPPORTUNITA'" DELLA DASHBOARD: RITRACCIAMENTI SUGLI INDICI (Ya, 07/12/2026).

REGOLA (Larry Connors, "Short Term Trading Strategies That Work" e "High Probability ETF Trading"; studio in
  studi/studio_connors.py e studi/studio_connors_azioni_vendita.py, regole fissate PRIMA di vedere i risultati):
  COMPRA : chiusura SOPRA la media a 200 giorni e RSI a 2 periodi sotto 5  -> esce alla prima chiusura SOPRA la media a 5;
  VENDI  : chiusura SOTTO la media a 200 giorni e RSI a 2 periodi sopra 95 -> esce alla prima chiusura SOTTO la media a 5.
  Entrata e uscita sulla chiusura. Costi 0,10% a operazione. Un'operazione alla volta per ETF.
  Nello studio (dal 2016, fuori campione: i libri sono del 2008-2009) la regola PASSA sui 23 ETF azionari qui sotto;
  sulle singole azioni no (per questo la card lavora solo sugli indici).

LIVELLI PER LA PROSSIMA CHIUSURA (calcolati in modo esatto, non stimati):
  RSI di Wilder a 2 periodi: medie dei rialzi (ag) e dei ribassi (al) aggiornate con (vecchia + nuova) / 2.
  - COMPRA se la prossima chiusura e' sotto L: con ribasso RSI<5 <=> 19*ag < al + (c - x)  ->  L = c - (19*ag - al);
    se l'RSI e' gia' bassissimo (19*ag <= al) basta anche un piccolo rialzo: L = c + (al - 19*ag) / 19.
  - VENDI se la prossima chiusura e' sopra L: con rialzo RSI>95 <=> ag + (x - c) > 19*al  ->  L = c + (19*al - ag);
    se e' gia' altissimo: L = c - (ag - 19*al) / 19.
  - la media a 200 di domani contiene la chiusura di domani: x > media200 <=> x > (somma delle ultime 199) / 199.
    Se il livello di entrata cade dall'altra parte di questa soglia il segnale non puo' nascere: l'ETF non e' "vicino".
  - USCITA: chiusura sopra (compra) o sotto (vendi) la media a 5 di domani <=> x > o < media delle ultime 4 chiusure.

REGISTRO (storico/ritracciamenti/registro.json, ramo "storico"): ogni giorno di borsa nuovo, dopo INIZIO, apre e chiude
  le operazioni con le stesse regole e i prezzi di chiusura di quel giorno. Le righe gia' scritte NON si modificano mai:
  i risultati veri non si possono "aggiustare". Scritto solo nella costruzione del sito (scrivi=True).

SORVEGLIANZA DEL VANTAGGIO STATISTICO (regole fissate prima, come lo studio):
  - "raccolta": meno di MIN_CHIUSE operazioni chiuse nel registro (troppo poche per giudicare);
  - "linea"   : registro con risultato medio > 0 e guadagni/perdite > 1 (la sola % di operazioni vinte non decide);
  - "verifica": il registro non rispetta i due criteri, OPPURE la stessa regola sugli ultimi 12 mesi di storia (verifica
    rifatta a ogni costruzione, quindi anche ogni mese) ha risultato medio <= 0 o guadagni/perdite <= 1.
  Lo stato e la data dei prezzi finiscono anche in stato.json ("ritr"): la sorveglianza manda l'email al fondatore se i
  prezzi sono fermi o se lo stato passa a "verifica".

DATI: storico/yahoo/<ETF>.csv (chiusure rettificate per i dividendi, scaricate da portafogli.prezzi() una volta al
  giorno, la mattina presto: contengono la chiusura USA del giorno prima). L'ultima chiusura rettificata e' uguale al
  prezzo vero, quindi i livelli di domani sono prezzi reali.
DEBUG: python -c "from cot_radar import ritracciamenti as r; import json; d=r.calcola(); print(json.dumps(d['stato']))"
"""
import json
import os
from datetime import datetime, timedelta, timezone

from .config import ROOT
from .log import log

try:
    from zoneinfo import ZoneInfo
    NY = ZoneInfo("America/New_York")
except Exception:                                     # pragma: no cover - zoneinfo assente: si usa UTC-5
    NY = timezone(timedelta(hours=-5))

CARTELLA = os.path.join(ROOT, "storico")
# (ticker, nome italiano, nome inglese) - gli ETF dello studio che hanno un ETF UCITS in euro sullo stesso mercato.
# v9.283 (Ya, 07/12/2026: ETF a spot, senza leva, ISIN da copiare nel broker) tolti EFA (Europa, Asia e Oceania) ed
#   EWH (Hong Kong): nessun ETF in euro sullo stesso indice. ISIN verificati sulle schede justETF il 07/12/2026.
ETF = [
    ("SPY", "S&P 500", "S&P 500"), ("QQQ", "Nasdaq-100", "Nasdaq-100"), ("IWM", "Russell 2000", "Russell 2000"),
    ("DIA", "Dow Jones", "Dow Jones"),
    ("EEM", "Paesi emergenti", "Emerging markets"), ("EWJ", "Giappone", "Japan"), ("EWG", "Germania", "Germany"),
    ("EWU", "Regno Unito", "United Kingdom"), ("EWQ", "Francia", "France"), ("EWP", "Spagna", "Spain"),
    ("EWI", "Italia", "Italy"), ("EWL", "Svizzera", "Switzerland"), ("EWA", "Australia", "Australia"),
    ("EWC", "Canada", "Canada"), ("EWZ", "Brasile", "Brazil"), ("EWY", "Corea del Sud", "South Korea"),
    ("EWT", "Taiwan", "Taiwan"), ("EWW", "Messico", "Mexico"),
    ("MCHI", "Cina", "China"), ("INDA", "India", "India"), ("XLB", "Materiali USA", "US materials"),
]
# v9.344 (Ya, 10/12/2026: "il prezzo dell'ETF svizzero su Scalable alle 22 e' fermo") SOLO INDICI USA PER I SEGNALI NUOVI.
#   Il segnale si verifica alla chiusura USA (22:00 in Italia): a quell'ora gli ETF in euro su indici con la borsa locale
#   chiusa (Europa, Asia) hanno il prezzo fermo alla chiusura locale. Studio dal 2016 (11 indici non USA, 420 operazioni):
#   misurato sull'ETF USA in dollari +0,47% medio, con il prezzo in euro che si compra davvero -0,36% medio (56% positive);
#   con segnale sulla chiusura locale +0,11% medio (circa zero dopo i costi). Indici USA: 202 operazioni, 77% positive,
#   +0,54% medio. Gli altri indici restano nel grafico e nelle statistiche dello studio, ma niente segnali nuovi; le
#   posizioni gia' aperte finiscono con la loro regola di uscita (nessuno resta senza uscita).
USA = {"SPY", "QQQ", "IWM", "DIA", "XLB"}
# ETF UCITS in euro da comprare (nome, ISIN). simile=True: stesso mercato ma indice principale del paese (DAX, FTSE 100,
#   CAC 40, IBEX 35, FTSE MIB, MSCI Switzerland 20/35) invece dello stesso indice MSCI dell'ETF americano.
UCITS = {
    "SPY": ("iShares Core S&P 500 UCITS ETF (Acc)", "IE00B5BMR087", False),
    "QQQ": ("iShares Nasdaq 100 UCITS ETF (Acc)", "IE00B53SZB19", False),
    "IWM": ("SPDR Russell 2000 US Small Cap UCITS ETF", "IE00BJ38QD84", False),
    "DIA": ("iShares Dow Jones Industrial Average UCITS ETF (Acc)", "IE00B53L4350", False),
    "EEM": ("iShares MSCI EM UCITS ETF (Dist)", "IE00B0M63177", False),
    "EWJ": ("iShares MSCI Japan UCITS ETF (Dist)", "IE00B02KXH56", False),
    "EWG": ("iShares Core DAX UCITS ETF (DE)", "DE0005933931", True),
    "EWU": ("iShares Core FTSE 100 UCITS ETF (Dist)", "IE0005042456", True),
    "EWQ": ("Amundi CAC 40 UCITS ETF Dist", "FR0007052782", True),
    "EWP": ("Amundi IBEX 35 UCITS ETF Dist", "FR0010251744", True),
    "EWI": ("iShares FTSE MIB UCITS ETF (Acc)", "IE00B53L4X51", True),
    "EWL": ("UBS MSCI Switzerland 20/35 UCITS ETF CHF acc", "LU0977261329", True),
    "EWA": ("iShares MSCI Australia UCITS ETF", "IE00B5377D42", False),
    "EWC": ("iShares MSCI Canada UCITS ETF (Acc)", "IE00B52SF786", False),
    "EWZ": ("iShares MSCI Brazil UCITS ETF (Dist)", "IE00B0M63516", False),
    "EWY": ("iShares MSCI Korea UCITS ETF (Dist)", "IE00B0M63391", False),
    "EWT": ("iShares MSCI Taiwan UCITS ETF", "IE00B0M63623", False),
    "EWW": ("Xtrackers MSCI Mexico UCITS ETF 1C", "LU0476289466", False),
    "MCHI": ("iShares MSCI China UCITS ETF USD (Acc)", "IE00BJ5JPG56", False),
    "INDA": ("iShares MSCI India UCITS ETF USD (Acc)", "IE00BZCQB185", False),
    "XLB": ("SPDR S&P US Materials Select Sector UCITS ETF", "IE00BWBXM831", False),
}
# v9.283 SOLO RIALZISTE: nello studio studi/studio_connors_swing.py il ribassista non passa in nessuna variante e su ETF
#   spot senza leva non si puo' fare. LATI = (1,) per tutto il modulo (registro, stati, statistiche).
LATI = (1,)
COSTO = 0.001                 # 0,10% a operazione (andata e ritorno), come nello studio
CAMBIO = "2016-01-01"         # statistiche mostrate: solo il periodo fuori campione
INIZIO = "2026-12-07"         # primo giorno di borsa del registro (chiusura del 7/12/2026)
MIN_CHIUSE = 30               # sotto questo numero di operazioni chiuse il registro e' "in raccolta dati"
FINESTRA = 130                # giorni di borsa mostrati nel grafico (~6 mesi)
VICINO_RSI = 30               # "vicino al livello": RSI(2) sotto 30 (compra) o sopra 70 (vendi), lato giusto della 200
ORA_CHIUSURA_NY = (16, 30)    # una chiusura di OGGI vale solo dopo le 16:30 di New York (niente barre a meta' seduta)


# ---------------------------------------------------------------- lettura dei prezzi
def leggi(cartella, ticker):
    """[(data, chiusura)] dal CSV dell'archivio, in ordine e senza doppioni."""
    p = os.path.join(cartella, "yahoo", ticker + ".csv")
    out = {}
    try:
        with open(p, encoding="utf-8") as f:
            for riga in f:
                parti = riga.strip().split(",")
                if len(parti) < 2:
                    continue
                try:
                    v = float(parti[1])
                except ValueError:
                    continue                          # intestazione
                if v > 0:
                    out[parti[0][:10]] = v
    except OSError:
        return []
    return sorted(out.items())


def chiuse_solo(pts, adesso=None):
    """Toglie l'ultima barra se e' di oggi e la borsa di New York non ha ancora chiuso (prezzo a meta' seduta)."""
    if not pts:
        return pts
    ora = (adesso or datetime.now(timezone.utc)).astimezone(NY)
    if pts[-1][0] == ora.strftime("%Y-%m-%d") and (ora.hour, ora.minute) < ORA_CHIUSURA_NY:
        return pts[:-1]
    return pts


# ---------------------------------------------------------------- indicatori
def rsi2(C):
    """RSI di Wilder a 2 periodi (identico a studi/studio_connors.py). None nei primi 2 giorni."""
    out = [None] * len(C)
    ag = al = None
    for i in range(1, len(C)):
        d = C[i] - C[i - 1]
        g, l = max(d, 0.0), max(-d, 0.0)
        if i < 2:
            ag, al = g, l
            continue
        ag, al = (ag + g) / 2, (al + l) / 2
        out[i] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    return out


def medie_rsi(C):
    """(ag, al) dopo l'ultima chiusura: servono per i livelli esatti di domani."""
    ag = al = None
    for i in range(1, len(C)):
        d = C[i] - C[i - 1]
        g, l = max(d, 0.0), max(-d, 0.0)
        if i < 2:
            ag, al = g, l
        else:
            ag, al = (ag + g) / 2, (al + l) / 2
    return ag or 0.0, al or 0.0


class Medie:
    """Medie mobili veloci con le somme cumulative (le serie hanno ~5.000 giorni per 23 ETF)."""

    def __init__(self, C):
        self.s = [0.0]
        for c in C:
            self.s.append(self.s[-1] + c)

    def __call__(self, n, i):
        return (self.s[i + 1] - self.s[i + 1 - n]) / n if i >= n - 1 else None


def entra(lato, c, s200, r):
    if s200 is None or r is None:
        return False
    return (c > s200 and r < 5) if lato > 0 else (c < s200 and r > 95)


def esce(lato, c, s5):
    return (c > s5) if lato > 0 else (c < s5)


def operazioni(C, R=None, M=None):
    """Operazioni della regola su una serie: [(i_entrata, i_uscita o None se ancora aperta, lato)].
    Come lo studio: un'operazione alla volta, la ricerca riparte il giorno dopo l'uscita."""
    R = R or rsi2(C)
    M = M or Medie(C)
    out, i, N = [], 200, len(C)
    while i < N:
        lato = next((l for l in LATI if entra(l, C[i], M(200, i), R[i])), 0)
        if not lato:
            i += 1
            continue
        j = i + 1
        while j < N and not esce(lato, C[j], M(5, j)):
            j += 1
        if j >= N:
            out.append((i, None, lato))
            break
        out.append((i, j, lato))
        i = j + 1
    return out


def livelli(C, lato):
    """Livello di entrata per la prossima chiusura, soglia della media a 200 di domani, livello di uscita."""
    c = C[-1]
    ag, al = medie_rsi(C)
    if lato > 0:
        k = 19 * ag - al
        liv = c - k if k > 0 else c + (-k) / 19
    else:
        k = 19 * al - ag
        liv = c + k if k > 0 else c - (-k) / 19
    soglia200 = sum(C[-199:]) / 199 if len(C) >= 199 else None
    uscita = sum(C[-4:]) / 4
    return liv, soglia200, uscita


def sintesi(L):
    """L = [(rendimento netto, giorni, scostamento peggiore)] -> statistiche mostrate nelle tessere."""
    if not L:
        return None
    g = sum(x[0] for x in L if x[0] > 0)
    p = -sum(x[0] for x in L if x[0] < 0)
    peg = sorted(x[2] for x in L)
    return {"n": len(L), "vinte": round(100 * sum(1 for x in L if x[0] > 0) / len(L)),
            "media": round(sum(x[0] for x in L) / len(L) * 100, 2), "giorni": round(sum(x[1] for x in L) / len(L), 1),
            "gp": round(g / p, 2) if p else None, "peggio": round(peg[max(0, len(peg) // 20)] * 100, 1)}


def _r(v, d=4):
    return None if v is None else round(v, d)


# ---------------------------------------------------------------- registro (mai riscritto)
def leggi_registro(cartella):
    try:
        with open(os.path.join(cartella, "ritracciamenti", "registro.json"), encoding="utf-8") as f:
            reg = json.load(f)
        if isinstance(reg, dict) and isinstance(reg.get("operazioni"), list):
            return reg
    except (OSError, ValueError):
        pass
    return {"inizio": INIZIO, "ultimo": None, "ultimi": {}, "operazioni": []}


def scrivi_registro(cartella, reg):
    p = os.path.join(cartella, "ritracciamenti", "registro.json")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(reg, f, ensure_ascii=False, indent=1)
    os.replace(p + ".tmp", p)


def aggiorna_registro(reg, serie):
    """Aggiunge al registro i giorni di borsa nuovi (dopo reg["ultimo"], dal giorno INIZIO). serie = {ticker: (D, C)}.
    Le operazioni chiuse non si toccano; una aperta riceve solo la sua uscita. -> True se e' cambiato qualcosa."""
    ultimi = reg.setdefault("ultimi", {})             # ultimo giorno registrato PER ETF (un ETF in ritardo non perde giorni)
    ops = reg["operazioni"]
    aperte = {o["t"]: o for o in ops if o.get("al") is None}
    giorni = set()
    cambiato = False
    for t, (D, C) in serie.items():
        if len(C) < 205:
            continue
        R, M = rsi2(C), Medie(C)
        ultimo = ultimi.get(t) or ""
        for i in range(200, len(C)):
            d = D[i]
            if d < INIZIO or d <= ultimo:
                continue
            giorni.add(d)
            ultimi[t] = d
            o = aperte.get(t)
            if o is not None:
                if d > o["dal"] and esce(o["lato"], C[i], M(5, i)):
                    o["al"], o["out"] = d, _r(C[i])
                    o["r"] = round((o["lato"] * (C[i] / o["in"] - 1) - COSTO) * 100, 3)
                    o["giorni"] = sum(1 for x in D if o["dal"] < x <= d)
                    del aperte[t]
                    cambiato = True
                continue                              # uscita oggi: la ricerca riparte domani (come lo studio)
            if t not in USA:                          # v9.344 segnali nuovi solo sugli indici USA
                continue
            for lato in LATI:
                if entra(lato, C[i], M(200, i), R[i]):
                    n = {"t": t, "lato": lato, "dal": d, "in": _r(C[i]), "al": None, "out": None, "r": None}
                    ops.append(n)
                    aperte[t] = n
                    cambiato = True
                    break
    if giorni:
        nuovo = max(giorni)
        if nuovo != reg.get("ultimo"):
            reg["ultimo"] = nuovo
            cambiato = True
    return cambiato


def riepilogo_registro(reg):
    chiuse = [o for o in reg["operazioni"] if o.get("r") is not None]
    L = [o["r"] / 100 for o in chiuse]
    g = sum(x for x in L if x > 0)
    p = -sum(x for x in L if x < 0)
    out = {"inizio": reg.get("inizio") or INIZIO, "ultimo": reg.get("ultimo"), "chiuse": len(chiuse),
           "aperte": sum(1 for o in reg["operazioni"] if o.get("al") is None),
           "media": round(sum(L) / len(L) * 100, 2) if L else None,
           "vinte": round(100 * sum(1 for x in L if x > 0) / len(L)) if L else None,
           "gp": round(g / p, 2) if p else (None if not L else 99.0),
           "ultime": [[o["t"], o["lato"], o["dal"], o["al"], o["r"]] for o in chiuse[-8:]][::-1]}
    return out


def stato_vantaggio(reg_rie, anno):
    """'raccolta' / 'linea' / 'verifica' (regole nel docstring del modulo)."""
    anno_ok = bool(anno and anno["n"] >= 10 and anno["media"] > 0 and (anno["gp"] or 0) > 1)
    if anno and anno["n"] >= 10 and not anno_ok:
        return "verifica"
    if reg_rie["chiuse"] < MIN_CHIUSE:
        return "raccolta"
    return "linea" if (reg_rie["media"] or 0) > 0 and (reg_rie["gp"] or 0) > 1 else "verifica"


# ---------------------------------------------------------------- calcolo per la pagina
def aperta_reg(cartella, t, chiusa=False):
    """v9.344 l'indice non USA ha un'operazione del registro dal vivo ancora aperta (o chiusa da meno di 2 giorni)?"""
    try:
        reg = leggi_registro(cartella)
    except Exception:                                  # noqa: BLE001 - registro illeggibile: nessuna posizione
        return False
    for o in reg.get("operazioni", []):
        if o.get("t") != t:
            continue
        if o.get("al") is None and not chiusa:
            return True
        if chiusa and o.get("al") and o["al"] >= (reg.get("ultimo") or ""):
            return True
    return False


def calcola(cartella=CARTELLA, scrivi=False, adesso=None):
    """Dati della card (dict) o None se mancano i prezzi. scrivi=True aggiorna il registro nell'archivio."""
    adesso = adesso or datetime.now(timezone.utc)
    oggi_ny = adesso.astimezone(NY).strftime("%Y-%m-%d")
    serie, etf, mancanti = {}, [], []
    st = {1: [], -1: []}
    anno = []
    dal_anno = (adesso.astimezone(NY) - timedelta(days=365)).strftime("%Y-%m-%d")
    for t, nome, nome_en in ETF:
        pts = chiuse_solo(leggi(cartella, t), adesso)
        if len(pts) < 260:
            mancanti.append(t)
            continue
        D = [p[0] for p in pts]
        C = [p[1] for p in pts]
        serie[t] = (D, C)
        R, M = rsi2(C), Medie(C)
        tutte = operazioni(C, R, M)
        # statistiche dello studio fuori campione (dal 2016) e degli ultimi 12 mesi, per lato
        stat_l = {1: [], -1: []}
        for i, j, lato in tutte:
            if j is None:
                continue
            r = lato * (C[j] / C[i] - 1) - COSTO
            peg = min(lato * (C[k] / C[i] - 1) for k in range(i + 1, j + 1))
            if D[i] >= CAMBIO:
                stat_l[lato].append((r, j - i, peg))
                if t in USA:                           # v9.344 statistiche della card: solo gli indici dei segnali
                    st[lato].append((r, j - i, peg))
            if D[j] >= dal_anno and t in USA:
                anno.append((r, j - i, peg))
        c, s200, rsi = C[-1], M(200, len(C) - 1), R[-1]
        aperta = tutte[-1] if tutte and tutte[-1][1] is None else None
        chiusa = tutte[-1] if tutte and tutte[-1][1] == len(C) - 1 else None   # v9.283 liquidata all'ultima chiusura
        # v9.344 indici non USA: una posizione si mostra solo se era gia' nel registro dal vivo (aperta prima del cambio)
        if aperta and t not in USA and not aperta_reg(cartella, t):
            aperta = None
        if chiusa and t not in USA and not aperta_reg(cartella, t, chiusa=True):
            chiusa = None
        if aperta:
            stato, lato = "posizione", aperta[2]
        elif chiusa:
            stato, lato = "chiusa", chiusa[2]
        elif t in USA and c > s200 and rsi is not None and rsi < VICINO_RSI:   # v9.344 nuovi segnali solo USA
            stato, lato = "vicino", 1
        else:
            stato, lato = "neutro", 1
        liv, soglia200, usc = livelli(C, lato)
        # il segnale puo' nascere solo se il livello resta dal lato giusto della media a 200 di domani
        if stato == "vicino" and soglia200 is not None and ((lato > 0 and liv <= soglia200) or (lato < 0 and liv >= soglia200)):
            stato = "neutro"
        u = UCITS.get(t) or ("", "", False)
        rec = {"t": t, "n": nome, "en": nome_en, "stato": stato, "lato": lato, "c": _r(c), "d": D[-1],
               "rsi": round(rsi, 1) if rsi is not None else None, "s200": _r(s200), "sopra200": c > s200,
               # v9.283 livelli in % sulla chiusura di ieri (valgono per qualsiasi ETF sullo stesso indice) + ETF in euro
               "pe": round((liv / c - 1) * 100, 3), "px": round((usc / c - 1) * 100, 3),
               "etf": u[0], "isin": u[1], "simile": u[2]}
        if stato != "neutro":
            a = max(0, len(C) - FINESTRA)
            rec.update({
                "entra": _r(liv), "esci": _r(usc), "stat": sintesi(stat_l[lato]),
                "serie": [[D[k], round(C[k], 2)] for k in range(a, len(C))],
                "s200s": [round(M(200, k), 2) for k in range(a, len(C))],
                "rsis": [round(R[k], 1) for k in range(a, len(C))],
                "segnali": [[D[i], D[j] if j is not None else None, lt, round(C[i], 2), round(C[j], 2) if j is not None else None]
                            for i, j, lt in tutte if i >= a]})
            if aperta:
                rec["dal"], rec["prezzo_in"] = D[aperta[0]], _r(C[aperta[0]])
            if chiusa:
                rec["dal"], rec["prezzo_in"], rec["prezzo_out"] = D[chiusa[0]], _r(C[chiusa[0]]), _r(C[chiusa[1]])
                rec["r"] = round((C[chiusa[1]] / C[chiusa[0]] - 1) * 100, 2)
        etf.append(rec)
    if not serie:
        log.warning("ritracciamenti: nessun prezzo degli ETF nell'archivio")
        return None
    if mancanti:
        log.warning("ritracciamenti: prezzi assenti o troppo corti per %s", ", ".join(mancanti))
    reg = leggi_registro(cartella)
    if aggiorna_registro(reg, serie) and scrivi:
        try:
            scrivi_registro(cartella, reg)
        except OSError:
            log.warning("ritracciamenti: registro non salvato")
    rie = riepilogo_registro(reg)
    a12 = sintesi(anno)
    stato = stato_vantaggio(rie, a12)
    al = max(v[0][-1] for v in serie.values())
    ordine = {"vicino": 0, "posizione": 1, "chiusa": 2, "neutro": 3}
    etf.sort(key=lambda x: (ordine[x["stato"]], x["t"] not in ("SPY", "QQQ"), x["n"]))
    # v9.283 livelli del giorno per le NOTIFICHE (funzione edge "allerte" di Supabase, ogni minuto con il prezzo in tempo
    #   reale): solo i campi che servono, nel ramo "storico" accanto al registro. Si scrive solo sul sito.
    if scrivi:
        try:
            p = os.path.join(cartella, "ritracciamenti", "oggi.json")
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p + ".tmp", "w", encoding="utf-8") as f:
                json.dump(per_avvisi({"al": al, "etf": etf}), f, ensure_ascii=False, separators=(",", ":"))
            os.replace(p + ".tmp", p)
        except OSError:
            log.warning("ritracciamenti: livelli per le notifiche non salvati")
    return {"al": al, "oggi_ny": oggi_ny, "etf": [x for x in etf if x["stato"] != "neutro"],
            # v9.289 (Dashboard smart) per gli indici senza segnale: livello di entrata di domani in % (pe) e se sono sopra
            #   la media a 200 giorni; la card mostra "Piu' vicini a un segnale" anche quando non c'e' nessuna opportunita'
            # v9.588 sesto valore: distanza % dalla media a 200 giorni (card "Indici USA" della nuova Dashboard)
            "neutri": [[x["t"], x["n"], x["en"], x["pe"], bool(x["sopra200"]), round((x["c"] / x["s200"] - 1) * 100, 2) if x["s200"] else None] for x in etf if x["stato"] == "neutro" and x["t"] in USA],
            "n_etf": sum(1 for t in serie if t in USA),
            "studio": {"1": sintesi(st[1])}, "anno": a12, "registro": rie, "stato": stato,
            "min_chiuse": MIN_CHIUSE, "mancanti": mancanti}


def per_avvisi(d):
    """Livelli del giorno per gli avvisi: solo i campi che servono, solo gli ETF con un segnale. None senza dati.
    v9.799 la funzione "opportunita" li legge da <sito>/livelli_opp.json, protetto come gli altri file Premium: dalla v9.794 la copia nel
    ramo "storico" e' cifrata con la chiave dell'archivio, che gli avvisi non hanno (e non devono avere)."""
    if not d:
        return None
    return {"al": d["al"], "etf": [{k: x.get(k) for k in ("t", "n", "stato", "c", "pe", "px", "isin", "etf", "dal", "prezzo_in", "r")}
                                   for x in d["etf"] if x["stato"] != "neutro"]}


def per_stato(d):
    """Riassunto per stato.json (sorveglianza): data dei prezzi, stato del vantaggio, ETF senza prezzi."""
    if not d:
        return None
    return {"al": d["al"], "stato": d["stato"], "chiuse": d["registro"]["chiuse"], "mancanti": d["mancanti"]}

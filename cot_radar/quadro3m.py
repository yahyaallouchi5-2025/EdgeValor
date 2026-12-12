# -*- coding: utf-8 -*-
"""
quadro3m.py - v9.356 QUADRO A 3 MESI di ogni azione USA (Ya, 11/12/2026: "una valutazione unica: e' interessante o no
tenerla per un trimestre? Senza calcoli sballati che fanno perdere soldi agli utenti").

DA DOVE VENGONO LE REGOLE: studi/studio_giudizio.py -> studi/risultati_giudizio.txt (20.123 azioni USA, anche uscite
dalla borsa; dati scelti sul 2010-2017 e verificati sul 2018-2026, che il punteggio non aveva mai visto).

I 6 DATI (ognuno vale +1 se favorevole, -1 se sfavorevole, 0 negli altri casi):
  trend     prezzo sopra la media a 10 mesi e media in salita (+1); sotto e in discesa (-1)
  forza     rendimento da 12 mesi fa a 1 mese fa: terzo piu' forte dell'universo (+1), terzo piu' debole (-1)
  vol       oscillazione dei rendimenti mensili degli ultimi 12 mesi: terzo piu' calmo (+1), piu' agitato (-1)
  stag      i 3 mesi di calendario in arrivo negli anni passati: positivi 7 su 10 o piu' (+1), 4 su 10 o meno (-1)
  utile     utile dell'ultimo bilancio annuale (al massimo 18 mesi fa): positivo (+1), negativo (-1)
  azioni    azioni in circolazione rispetto all'anno prima: in calo oltre l'1% (+1), in aumento oltre il 5% (-1)
STATO: punteggio >= +3 FAVOREVOLE, <= -1 SFAVOREVOLE, in mezzo NEUTRO (soglie fissate sul 2010-2017).
COSA E' SUCCESSO NEI 3 MESI DOPO (verifica 2018-2026): favorevole 57% positivi e 9% con perdita oltre il 15%;
  neutro 56% e 14%; sfavorevole 52% e 23%. Il quadro misura soprattutto il RISCHIO, non promette un rialzo.

REGOLE DI SICUREZZA (un dato mancante non deve mai produrre uno stato inventato):
  - servono almeno 26 mesi di prezzi e TUTTI e tre i dati di prezzo (trend, forza, volatilita'): altrimenti niente quadro;
  - serve l'utile di un bilancio recente: altrimenti niente quadro (solo aziende USA con bilancio SEC);
  - stagionalita' e azioni possono mancare: valgono 0 e non compaiono tra le etichette;
  - i terzi si calcolano sull'universo del giorno; con meno di MIN_UNIVERSO titoli validi non si calcola nulla;
  - prezzo fermo da oltre MESI_FERMO mesi (titolo tolto dalla borsa): niente quadro.
DIFFERENZE DALLO STUDIO (dichiarate): l'universo e' S&P 500 + Nasdaq-100 (nello studio le 1.000 azioni piu' scambiate);
  le azioni in circolazione sono la media diluita dell'anno fiscale (campo "azd" dei bilanci, corretta per i
  frazionamenti dalla SEC), nello studio le azioni a fine periodo. L'ultimo "mese" e' il prezzo di oggi.
SOLO LIBRERIA STANDARD. DEBUG: python -c "from cot_radar import quadro3m as q; help(q.tutti)"
"""
import math
from datetime import date

from .log import log
from .stato_titolo import _mese, mensili

FAVOREVOLE, SFAVOREVOLE = 3, -1          # soglie del punteggio (studio, periodo 2010-2017)
STAG_SU, STAG_GIU, STAG_ANNI = 0.7, 0.4, 8
AZ_CALO, AZ_AUMENTO = -0.01, 0.05
MESI_BILANCIO = 18
MESI_FERMO = 2
MIN_UNIVERSO = 150
# frequenze misurate nel periodo di verifica 2018-2026: [positivi a 3 mesi, perdita oltre il 15%] come "n su m"
ESITI = {"fav": ["6 su 10", "1 su 11"], "neu": ["6 su 10", "1 su 7"], "sfa": ["5 su 10", "1 su 4"]}
# v9.360 AZIONI FUORI DAGLI USA (studi/studio_quadro_mondo.py -> risultati_quadro_mondo.txt, prova B: 6 dati, stesse
#   soglie, 2023-2026, 686 azioni di Europa, Giappone, Cina e Hong Kong, India, Canada, Australia). In OGNI area la
#   perdita oltre il 15% cresce da favorevole a sfavorevole. Frequenze di tutte le aree insieme:
#   favorevole 62,0% e 5,5%; neutro 58,4% e 9,0%; sfavorevole 54,3% e 13,9%; tutte le azioni 59,0% e 8,6%.
ESITI_MONDO = {"fav": ["6 su 10", "1 su 18"], "neu": ["6 su 10", "1 su 11"], "sfa": ["5 su 10", "1 su 7"]}
BASE_MONDO = ["6 su 10", "1 su 12"]
MIN_AREA = 30                 # titoli validi per calcolare i terzi di un'area (nello studio: 30)
AREE = {"EU": ("L", "MI", "DE", "PA", "AS", "MC", "BR", "HE", "SW", "ST", "CO", "OL", "LS", "VI", "IR"), "JP": ("T",),
        "CN": ("HK", "SS", "SZ"), "IN": ("NS", "BO"), "CA": ("TO",), "AU": ("AX",)}


def area_di(t):
    """Area di un titolo dal suffisso della borsa ("ENI.MI" -> "EU"); None per gli USA e per le borse non previste."""
    suff = t.rsplit(".", 1)[1] if "." in t else ""
    for a, s in AREE.items():
        if suff in s:
            return a
    return None


def prezzo(pm, ult, k):
    return pm.get(_mese(ult, -k))


def ingressi(rec, bil, oggi=None):
    """Numeri grezzi di un titolo: {"trend", "forza", "vol", "stag", "utile", "az"} oppure None se mancano i dati base."""
    oggi = oggi or date.today()
    pm = mensili(rec or {})
    if len(pm) < 26:
        return None
    ult = max(pm)
    mesi_fa = (oggi.year - int(ult[:4])) * 12 + oggi.month - int(ult[5:7])
    if mesi_fa > MESI_FERMO:                             # prezzi fermi: titolo sospeso o tolto dalla borsa
        return None
    p = [prezzo(pm, ult, k) for k in range(14)]          # p[0] = oggi, p[k] = k mesi fa
    if any(v is None or v <= 0 for v in p):
        return None
    ma, ma3 = sum(p[0:10]) / 10, sum(p[3:13]) / 10
    trend = 1 if (p[0] > ma and ma > ma3) else -1 if (p[0] < ma and ma < ma3) else 0
    r = [p[k] / p[k + 1] - 1 for k in range(12)]
    m = sum(r) / 12
    vol = math.sqrt(sum((x - m) ** 2 for x in r) / 12)
    su = n = 0                                           # i 3 mesi in arrivo, negli anni passati
    for a in range(1, 21):
        p0, p1 = prezzo(pm, ult, 12 * a), prezzo(pm, ult, 12 * a - 3)
        if p0 and p1:
            n += 1
            su += p1 > p0
    anni = (bil or {}).get("anni") or []
    utile = az = None
    if anni:
        u = anni[-1]
        eta = (oggi.year - int(u["fine"][:4])) * 12 + oggi.month - int(u["fine"][5:7])
        if eta <= MESI_BILANCIO and u.get("utile") is not None:
            utile = u["utile"]
            if len(anni) >= 2 and u.get("azd") and anni[-2].get("azd") and anni[-2]["azd"] > 0:
                q = u["azd"] / anni[-2]["azd"]
                if 0.2 < q < 5:                          # fuori da qui e' un frazionamento o un dato rotto
                    az = q - 1
            elif len(anni) >= 2 and u.get("az") and anni[-2].get("az") and anni[-2]["az"] > 0:
                # v9.360 conti non SEC (bilanci_mondo.py): azioni a fine anno, NON corrette per i frazionamenti.
                #   Oltre il 25% di variazione puo' essere un frazionamento: il dato non si usa (vale 0).
                q = u["az"] / anni[-2]["az"]
                if 0.75 < q < 1.25:
                    az = q - 1
    return {"trend": trend, "forza": p[1] / p[12], "vol": vol, "stag": su / n if n >= STAG_ANNI else None,
            "utile": utile, "az": az}


def _terzi(valori):
    """{titolo: -1 terzo basso / 0 centrale / +1 terzo alto}"""
    o = sorted(valori, key=valori.get)
    n = len(o)
    return {t: (-1 if i < n / 3 else 1 if i >= 2 * n / 3 else 0) for i, t in enumerate(o)}


def stati(ing, minimo=None, esiti=None, base=None):
    """{titolo: ingressi} -> {titolo: {"st": "fav"|"neu"|"sfa", "pt": punteggio, "v": {dato: +1|0|-1}, "e": [positivi, perdite]}}.
    Solo i titoli con tutti i dati di prezzo e l'utile; {} se l'universo valido e' troppo piccolo."""
    validi = {t: x for t, x in ing.items() if x and x.get("utile") is not None}
    minimo, esiti = minimo or MIN_UNIVERSO, esiti or ESITI
    if len(validi) < minimo:
        log.warning("quadro a 3 mesi: solo %d titoli con tutti i dati (minimo %d): non calcolato", len(validi), minimo)
        return {}
    forza = _terzi({t: x["forza"] for t, x in validi.items()})
    vol = _terzi({t: x["vol"] for t, x in validi.items()})
    out, conta = {}, {"fav": 0, "neu": 0, "sfa": 0}
    for t, x in validi.items():
        v = {"trend": x["trend"], "forza": forza[t], "vol": -vol[t],             # volatilita' bassa = favorevole
             "stag": 0 if x["stag"] is None else 1 if x["stag"] >= STAG_SU else -1 if x["stag"] <= STAG_GIU else 0,
             "utile": 1 if x["utile"] > 0 else -1,
             "az": 0 if x["az"] is None else 1 if x["az"] < AZ_CALO else -1 if x["az"] > AZ_AUMENTO else 0}
        pt = sum(v.values())
        st = "fav" if pt >= FAVOREVOLE else "sfa" if pt <= SFAVOREVOLE else "neu"
        conta[st] += 1
        out[t] = {"st": st, "pt": pt, "v": v, "e": esiti[st]}
        if base:                                         # v9.360 azioni non USA: il confronto "tutte le azioni" e' diverso
            out[t]["b"] = base
    log.info("quadro a 3 mesi: %d titoli (favorevole %d, neutro %d, sfavorevole %d); senza dati %d",
             len(out), conta["fav"], conta["neu"], conta["sfa"], len(ing) - len(out))
    return out


def tutti(titoli, leggi_prezzi, leggi_bilancio, oggi=None):
    """titoli = ticker USA; leggi_prezzi(t) -> record grezzo {"m": [...], "d": [...]}; leggi_bilancio(t) -> bilancio.
    -> {titolo: stato}. Mai bloccante: un titolo con dati rotti resta senza quadro."""
    ing = {}
    for t in titoli:
        try:
            ing[t] = ingressi(leggi_prezzi(t), leggi_bilancio(t), oggi)
        except Exception as e:                           # noqa: BLE001
            log.info("quadro a 3 mesi: %s non calcolato (%s)", t, type(e).__name__)
            ing[t] = None
    return stati(ing)


def tutti_mondo(titoli, leggi_prezzi, leggi_bilancio, oggi=None):
    """v9.360 azioni NON USA: stesse regole, ma i terzi (forza, volatilita') si calcolano dentro l'area del titolo
    (Europa, Giappone, Cina e Hong Kong, India, Canada, Australia) e le frequenze sono quelle dello studio sulle
    azioni non USA. Un'area con meno di MIN_AREA titoli validi resta senza quadro. -> {titolo: stato con "b"}."""
    per_area = {}
    for t in titoli:
        a = area_di(t)
        if not a:
            continue
        try:
            per_area.setdefault(a, {})[t] = ingressi(leggi_prezzi(t), leggi_bilancio(t), oggi)
        except Exception as e:                           # noqa: BLE001
            log.info("quadro a 3 mesi: %s non calcolato (%s)", t, type(e).__name__)
    out = {}
    for a, ing in sorted(per_area.items()):
        log.info("quadro a 3 mesi, area %s: %d titoli", a, len(ing))
        out.update(stati(ing, MIN_AREA, ESITI_MONDO, BASE_MONDO))
    return out

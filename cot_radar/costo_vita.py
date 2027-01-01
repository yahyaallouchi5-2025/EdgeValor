# -*- coding: utf-8 -*-
"""
costo_vita.py - v9.286 SCHEDA "COSTO DELLA VITA" (pagina Mercati, libera per tutti). Ya, 07/12/2026.

COSA CALCOLA (regole misurate in studi/studio_costo_vita.py, risultati in studi/risultati_costo_vita.txt)
  - CARBURANTI: prezzo medio settimanale di benzina e gasolio in Italia (MASE), scomposto in accisa, IVA,
    petrolio (Brent in euro al litro) e "raffinazione, logistica e margini" (il resto).
    Direzione: quanto del movimento recente del Brent deve ancora arrivare alla pompa (ritardi misurati, settimane 0-6)
    MENO quanto il prezzo e' gia' sopra/sotto cio' che il Brent spiega nelle ultime 8 settimane.
    > +2 cent = PRESSIONE AL RIALZO, < -2 cent = PRESSIONE AL RIBASSO, altrimenti STABILE.
  - BOLLETTE: indici dei prezzi di luce e gas in Italia (Eurostat HICP, 2015 = 100), variazione in un anno e
    nell'ultimo mese. Direzione: effetto ancora da arrivare dei movimenti del gas europeo degli ultimi 12 mesi
    (ritardi misurati, mesi 0-12). > +1% = PRESSIONE AL RIALZO, < -1% = PRESSIONE AL RIBASSO, altrimenti STABILE.
  - FASE ECONOMICA dell'Italia dal PIL reale trimestrale: due trimestri in calo = Recessione; ultimo trimestre tra
    -0,1% e +0,1% = Crescita ferma; sopra = Espansione; sotto -0,1% (un solo trimestre) = Contrazione.
  - COT (contesto, NON previsione: nei test non anticipa il Brent): indice 0-100 su 3 anni dei non commercial netti
    su petrolio WTI e gasolio di New York.
  - EPISODI storici a confronto (finestre fisse), l'ultimo arriva fino all'ultimo mese disponibile.
FONTI (pubbliche, nessuna chiave): MASE prezzi settimanali carburanti; FRED (Brent, cambio, gas Europa FMI, indici
  HICP Eurostat per l'Italia, PIL reale Italia); archivio COT del sito (storico/COT.csv).
CACHE: storico/costo_vita.json (si riscarica ogni RIFAI_ORE ore; se una fonte non risponde resta la copia precedente).
ACCISE: tabella ACCISE qui sotto, con la fonte di ogni valore. Va aggiornata a ogni cambio di legge.
DEBUG: python -c "from cot_radar import costo_vita as c; import json; print(json.dumps(c.calcola(), indent=1)[:3000])"
"""
import csv
import io
import json
import math
import os
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from .config import ROOT
from .log import log

CARTELLA = os.path.join(ROOT, "storico")
FILE = "costo_vita.json"
RIFAI_ORE = 20
UA = "EdgeValor/costo-vita (+https://github.com/" + (os.environ.get("GITHUB_REPOSITORY") or "yahyaallouchi5-2025/EdgeValor") + ")"
URL_MASE = "https://sisen.mase.gov.it/dgsaie/api/v1/weekly-prices/report/export?format=CSV&lang=it"
URL_FRED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={serie}"
FRED = {"brent": "DCOILBRENTEU", "cambio": "DEXUSEU", "gas": "PNGASEUUSDM", "luce_i": "CP0451ITM086NEST",
        "gas_i": "CP0452ITM086NEST", "carb_i": "CP0722ITM086NEST", "tutto_i": "CP0000ITM086NEST", "pil": "CLVMNACSCAB1GQIT"}
# BCE: Euribor 3 mesi (media mensile) e tassi dei mutui casa nuovi (MIR): F = variabile o fisso fino a 1 anno,
#   P = fisso oltre 10 anni; IT = Italia, U2 = zona euro. Chiavi salvate: "euribor", "mir_IT_F", "mir_U2_P"...
#   v9.297 mutui di tutti i paesi dell'euro (stessa statistica) ed euro/dollaro giornaliero (fattori dei costi)
EURO = ["IT", "DE", "FR", "ES", "PT", "NL", "BE", "LU", "AT", "IE", "FI", "GR", "SK", "SI", "EE", "LV", "LT", "HR", "MT", "CY", "BG"]
BCE = {"euribor": ("FM", "M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA"),
       "mir": ("MIR", "M." + "+".join(EURO + ["U2"]) + ".B.A2C.F+P.R.A.2250.EUR.N"),
       "eur": ("EXR", "D.USD.EUR.SP00.A")}
MUTUO_CAPITALE, MUTUO_ANNI = 100000, 25
LITRI_BARILE = 158.987
IVA = 0.22
# accise in euro per 1000 litri: (dal giorno, benzina, gasolio). Fonti: Agenzia delle Dogane 2012; taglio 2022 (decreti
# di marzo e dicembre 2022); ACI "Carburanti, scatta il riallineamento" 15/05/2025; Il Post 31/12/2025 (672,90 dal 2026).
ACCISE = [("2012-01-01", 728.40, 617.40), ("2022-03-22", 478.40, 367.40), ("2022-12-01", 578.40, 467.40),
          ("2023-01-01", 728.40, 617.40), ("2025-05-15", 713.40, 632.40), ("2026-01-01", 672.90, 672.90)]
# passaggio del Brent al prezzo alla pompa senza IVA, settimane 0..6 (studio, periodo intero 2005-2026)
PASSA = {"b": [0.26, 0.40, 0.09, 0.0, -0.05, 0.08, 0.02], "g": [0.32, 0.47, 0.12, 0.01, -0.04, 0.06, 0.0]}
# passaggio del gas europeo (in euro) agli indici di luce e gas, mesi 0..12 (studio, log-variazioni mensili)
PASSA_GAS = {"luce": [-0.043, 0.015, 0.06, 0.108, 0.035, 0.037, -0.036, 0.005, -0.002, 0.004, 0.049, 0.007, 0.017],
             "gas": [-0.009, 0.044, 0.056, 0.081, 0.04, 0.038, -0.054, -0.011, 0.005, 0.024, 0.053, -0.007, -0.022]}
SOGLIA_CENT, SOGLIA_BOLL = 0.02, 1.0
EPISODI = [("2007-07", "2008-07", "Petrolio record", "Oil at a record"), ("2008-07", "2009-03", "Crisi finanziaria", "Financial crisis"),
           ("2014-06", "2016-01", "Petrolio dimezzato", "Oil halved"), ("2020-01", "2020-04", "Covid", "Covid"),
           ("2021-01", "2022-08", "Gas russo e Ucraina", "Russian gas and Ukraine"),
           ("2026-02", None, "Crisi di Hormuz", "Hormuz crisis")]


# --------------------------------------------------------------------------- download
def _get(url, timeout=90):
    """Testo della risposta, con 3 tentativi."""
    for t in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except (urllib.error.URLError, TimeoutError):
            if t == 2:
                raise
            time.sleep(10 * (t + 1))


def num_it(s):
    """Numero del CSV del MASE: '1.941,59' -> 1941.59; '1.088' (punto delle migliaia, senza decimali) -> 1088."""
    s = (s or "").strip()
    if not s:
        return None
    if "," in s:
        return float(s.replace(".", "").replace(",", "."))
    if s.count(".") == 1 and len(s.split(".")[1]) == 3:
        return float(s.replace(".", ""))
    return float(s)


def leggi_mase(testo):
    """[[data, benzina euro/l, gasolio euro/l]] dal CSV del MASE."""
    out = []
    for r in csv.DictReader(io.StringIO(testo)):
        try:
            b, g = num_it(r.get("BENZINA")), num_it(r.get("GASOLIO_AUTO"))
        except ValueError:
            continue
        if b and g and 500 < b < 5000 and 500 < g < 5000:          # euro per 1000 litri: valori plausibili
            out.append([r["DATA_RILEVAZIONE"][:10], round(b / 1000, 5), round(g / 1000, 5)])
    return sorted(out)


def leggi_fred(testo):
    """{data: valore} da un CSV di FRED (salta i '.')."""
    out = {}
    for r in csv.reader(io.StringIO(testo)):
        if len(r) >= 2 and r[0][:1].isdigit() and r[1] not in ("", "."):
            try:
                out[r[0]] = float(r[1])
            except ValueError:
                pass
    return out


def aggiorna_cache(cartella=CARTELLA, scarica=True, adesso=None, get=_get, get_bce=None, get_eu=None, get_ue=None):
    """storico/costo_vita.json: {"agg", "mase": [...], "fred": {nome: {data: valore}}}. Ogni fonte isolata."""
    f = os.path.join(cartella, FILE) if cartella else None
    cache = {}
    if f and os.path.exists(f):
        try:
            with open(f, encoding="utf-8") as fh:
                cache = json.load(fh)
        except (OSError, ValueError):
            cache = {}
    adesso = adesso or datetime.now(timezone.utc)
    try:
        fresca = adesso - datetime.fromisoformat(cache.get("agg", "")) < timedelta(hours=RIFAI_ORE)
    except ValueError:
        fresca = False
    # v9.295 copia "fresca" ma senza i tassi BCE (prima della v9.294): si rifa' subito per riempire il box mutuo
    if scarica and (not fresca or "bce" not in cache or "eu" not in cache or "ue" not in cache):
        try:
            m = leggi_mase(get(URL_MASE))
            if len(m) > 100:
                cache["mase"] = m
        except Exception as e:
            log.warning("costo della vita: prezzi MASE non scaricati (%s), resta la copia precedente", e)
        fr = cache.setdefault("fred", {})
        for nome, serie in FRED.items():
            try:
                d = leggi_fred(get(URL_FRED.format(serie=serie)))
                if d:
                    fr[nome] = d
            except Exception as e:
                log.warning("costo della vita: %s non scaricato (%s), resta la copia precedente", serie, e)
        # v9.294 MUTUO PRIMA CASA (Ya, 08/12/2026): Euribor 3 mesi e tassi medi dei mutui nuovi (BCE, statistiche MIR:
        #   quanto le banche hanno applicato davvero), Italia e zona euro. Ogni serie isolata: se manca resta la copia.
        #   get_bce: per i test; di default il lettore BCE di fonti.py (solo se si usa anche il lettore HTTP vero)
        bce = cache.setdefault("bce", {})
        if get_bce is None and get is _get:
            from .fonti import get_ecb as get_bce
        for nome, (flusso, chiave) in (BCE.items() if get_bce else ()):
            try:
                for k, punti in get_bce(flusso, chiave, "2015-01").items():
                    if punti:
                        bce[nome if "+" not in chiave else nome + "_" + k.split(".")[2] + "_" + k.split(".")[5]] = dict(punti)
            except Exception as e:
                log.warning("costo della vita: BCE %s non scaricata (%s), resta la copia precedente", nome, e)
        # v9.297 dati Eurostat per paese (potere.py): solo con il lettore HTTP vero o con un lettore di prova
        if get_eu is None and get is _get:
            from .potere import _json as get_eu
        if get_eu:
            from . import potere
            cache["eu"] = potere.scarica(cache.get("eu"), get=get_eu)
        # v9.306 CARBURANTI IN EUROPA (carburanti_ue.py): bollettino settimanale UE, ultime 60 settimane per paese.
        #   Solo con il lettore HTTP vero o con un lettore di prova; se non risponde resta la copia precedente.
        if get_ue is None and get is _get:
            from .carburanti_ue import _get_bytes as get_ue
        if get_ue:
            from . import carburanti_ue
            try:
                cache["ue"] = carburanti_ue.scarica(get=get_ue)
            except Exception as e:                       # noqa: BLE001 - mai bloccante
                log.warning("costo della vita: carburanti UE non scaricati (%s), resta la copia precedente", e)
                cache.setdefault("ue", None)
        cache["agg"] = adesso.isoformat(timespec="minutes")
        if f:
            try:
                os.makedirs(cartella, exist_ok=True)
                with open(f + ".tmp", "w", encoding="utf-8") as fh:
                    json.dump(cache, fh, separators=(",", ":"))
                os.replace(f + ".tmp", f)
            except OSError as e:
                log.warning("costo della vita: cache non salvata (%s)", e)
    return cache


# --------------------------------------------------------------------------- calcolo
def accisa(d, tipo):
    """Accisa in euro/l alla data d (iso) per 'b' (benzina) o 'g' (gasolio); None prima del 2012."""
    v = None
    for dal, b, g in ACCISE:
        if d >= dal:
            v = (b if tipo == "b" else g) / 1000
    return v


def brent_settimane(mase, brent, cambio):
    """Brent medio in euro/l nella settimana che finisce a ogni rilevazione MASE (cambio: ultimo noto se manca)."""
    giorni = sorted(brent)
    camb = sorted(cambio.items())
    out, j, ultimo_c = [], 0, None
    ci = 0
    for i in range(1, len(mase)):
        d0, d1 = mase[i - 1][0], mase[i][0]
        v = []
        while j < len(giorni) and giorni[j] <= d1:
            g = giorni[j]
            while ci < len(camb) and camb[ci][0] <= g:
                ultimo_c = camb[ci][1]
                ci += 1
            if g > d0 and ultimo_c:
                v.append(brent[g] / ultimo_c / LITRI_BARILE)
            j += 1
        out.append((d1, sum(v) / len(v) if v else None))
    return out


def mensile(serie):
    """{'AAAA-MM': valore} (per le serie mensili di FRED la data e' il primo del mese)."""
    return {k[:7]: v for k, v in serie.items()}


def media_mensile(serie):
    m = {}
    for k, v in serie.items():
        m.setdefault(k[:7], []).append(v)
    return {k: sum(v) / len(v) for k, v in m.items()}


def _mesi_tra(a, b):
    """Mesi da 'AAAA-MM' a 'AAAA-MM' (negativo se b viene prima di a)."""
    return (int(b[:4]) - int(a[:4])) * 12 + int(b[5:7]) - int(a[5:7])


def tag(v, soglia):
    return "su" if v > soglia else "giu" if v < -soglia else "stabile"


def carburanti(mase, fred):
    """Ultima settimana, variazioni, composizione e direzione di benzina e gasolio."""
    if len(mase) < 20 or not fred.get("brent") or not fred.get("cambio"):
        return None
    br = brent_settimane(mase, fred["brent"], fred["cambio"])
    # allineo: W[i] = (data, brent euro/l, benzina, gasolio) solo dove il Brent c'e'
    W = [(d, b, m[1], m[2]) for (d, b), m in zip(br, mase[1:]) if b]
    if len(W) < 16:
        return None
    u = W[-1]
    out = {"al": u[0], "brent": round(u[1], 4), "brent_usd": round(u[1] * LITRI_BARILE * _ultimo(fred["cambio"]), 1)}
    for k, i in (("b", 2), ("g", 3)):
        p = u[i]
        ac = accisa(u[0], k)
        iva = p - p / (1 + IVA)
        # effetto ancora da arrivare: per ogni variazione settimanale del Brent, i ritardi non ancora trascorsi
        pend = sum((W[-1 - a][1] - W[-2 - a][1]) * sum(PASSA[k][a + 1:]) for a in range(len(PASSA[k]))) * (1 + IVA)
        # scarto delle ultime 8 settimane: movimento vero alla pompa contro quello spiegato dal Brent (senza tasse)
        n8 = 8
        spieg = sum((W[-1 - a][1] - W[-2 - a][1]) * sum(PASSA[k][:a + 1]) for a in range(n8)) * (1 + IVA)
        vero = (p - W[-1 - n8][i]) - _salti_accisa(W[-1 - n8][0], u[0], k)
        scarto = vero - spieg                         # > 0 = prezzo sopra quanto spiega il Brent
        atteso = pend - scarto
        out[k] = {"p": round(p, 3), "d1": round(p - W[-2][i], 3), "d8": round(p - W[-1 - n8][i], 3),
                  "accisa": round(ac, 4) if ac else None, "iva": round(iva, 4),
                  "brent": round(u[1], 4), "resto": round(p - iva - (ac or 0) - u[1], 4) if ac else None,
                  "pend": round(pend, 3), "scarto": round(scarto, 3), "atteso": round(atteso, 3), "tag": tag(atteso, SOGLIA_CENT)}
    # serie per il grafico: 2 anni, prezzo senza accisa e IVA
    G = W[-105:]
    out["serie"] = [[d, round(b, 4), round(pb / (1 + IVA) - accisa(d, "b"), 4) if accisa(d, "b") else None,
                     round(pg / (1 + IVA) - accisa(d, "g"), 4) if accisa(d, "g") else None] for d, b, pb, pg in G]
    return out


def _ultimo(serie):
    return serie[max(serie)] if serie else 1.0


def _salti_accisa(d0, d1, k):
    """Cambio d'accisa (con IVA) tra due date: si toglie dal movimento vero (non dipende dal Brent)."""
    a0, a1 = accisa(d0, k), accisa(d1, k)
    return (a1 - a0) * (1 + IVA) if a0 is not None and a1 is not None else 0.0


def bollette(fred):
    """Indici di luce e gas: livello, variazione in un anno e nel mese, direzione dal gas europeo."""
    gas = mensile(fred.get("gas") or {})
    cam = media_mensile(fred.get("cambio") or {})
    ge = {m: gas[m] / cam[m] for m in gas if m in cam}
    mesi_g = sorted(ge)
    out = {}
    for nome, chiave in (("luce", "luce_i"), ("gas", "gas_i")):
        h = mensile(fred.get(chiave) or {})
        if len(h) < 14:
            continue
        M = sorted(h)
        u = M[-1]
        a12 = "%04d-%s" % (int(u[:4]) - 1, u[5:])
        # effetto ancora da arrivare dei movimenti del gas negli ultimi 12 mesi (in %)
        #   per ogni variazione del gas nel mese m1, i ritardi gia' trascorsi fino al mese u dell'indice sono
        #   (u - m1) mesi: resta da arrivare la somma dei coefficienti dei ritardi successivi
        pend = 0.0
        if len(mesi_g) > 14:
            for a in range(len(PASSA_GAS[nome])):
                m1, m0 = mesi_g[-1 - a], mesi_g[-2 - a]
                trascorsi = _mesi_tra(m1, u)
                pend += math.log(ge[m1] / ge[m0]) * sum(PASSA_GAS[nome][max(trascorsi + 1, 0):])
        out[nome] = {"al": u, "v": h[u], "a12": round(100 * (h[u] / h[a12] - 1), 1) if a12 in h else None,
                     "m1": round(100 * (h[u] / h[M[-2]] - 1), 1), "pend": round(100 * pend, 1), "tag": tag(100 * pend, SOGLIA_BOLL)}
    if mesi_g:
        g0 = mesi_g[-1]
        g3 = mesi_g[-4] if len(mesi_g) > 4 else None
        out["gas_eu"] = {"al": g0, "d3": round(100 * (ge[g0] / ge[g3] - 1), 1) if g3 else None}
    base = "2019-01"
    out["serie"] = [[m, round(100 * ge[m] / ge[base], 1) if base in ge else None,
                     round(100 * mensile(fred["luce_i"])[m] / mensile(fred["luce_i"])[base], 1),
                     round(100 * mensile(fred["gas_i"])[m] / mensile(fred["gas_i"])[base], 1)]
                    for m in sorted(mensile(fred.get("luce_i") or {})) if m >= base and m in ge
                    and m in mensile(fred.get("gas_i") or {}) and base in mensile(fred.get("luce_i") or {})]
    return out


def fase(fred):
    """Fase economica dell'Italia dal PIL reale trimestrale."""
    pil = fred.get("pil") or {}
    q = sorted(pil)
    if len(q) < 3:
        return None
    c1 = 100 * (pil[q[-1]] / pil[q[-2]] - 1)
    c2 = 100 * (pil[q[-2]] / pil[q[-3]] - 1)
    if c1 < 0 and c2 < 0:
        f = "recessione"
    elif c1 < -0.1:
        f = "contrazione"
    elif c1 <= 0.1:
        f = "ferma"
    else:
        f = "espansione"
    tri = (int(q[-1][5:7]) - 1) // 3 + 1
    return {"fase": f, "q": "%s-T%d" % (q[-1][:4], tri), "c1": round(c1, 2), "c2": round(c2, 2)}


def cot_indici(righe_cot):
    """Indice 0-100 su 3 anni (156 settimane) dei non commercial netti su open interest: WTI e gasolio NY."""
    out = {}
    for cod, nome in (("067651", "wti"), ("022651", "gasolio")):
        L = []
        for r in righe_cot:
            if r.get("cftc_contract_market_code") == cod:
                try:
                    oi = float(r["open_interest_all"])
                    L.append((r["report_date_as_yyyy_mm_dd"], (float(r["noncomm_positions_long_all"]) - float(r["noncomm_positions_short_all"])) / oi))
                except (TypeError, ValueError, ZeroDivisionError, KeyError):
                    pass
        L.sort()
        if len(L) < 160:
            continue
        f = [x[1] for x in L[-157:]]
        lo, hi = min(f), max(f)
        if hi > lo:
            out[nome] = {"al": L[-1][0], "idx": round(100 * (f[-1] - lo) / (hi - lo)), "d4": round(100 * (f[-1] - f[-5]) / (hi - lo))}
    return out


def episodi(mase, fred):
    """Variazione % dal mese di inizio al mese di fine per Brent, gas Europa, benzina, gasolio, luce e gas di casa."""
    br = media_mensile(fred.get("brent") or {})
    gas = mensile(fred.get("gas") or {})
    cam = media_mensile(fred.get("cambio") or {})
    ge = {m: gas[m] / cam[m] for m in gas if m in cam}
    bz, gs = {}, {}
    for d, b, g in mase:
        bz.setdefault(d[:7], []).append(b)
        gs.setdefault(d[:7], []).append(g)
    bz = {k: sum(v) / len(v) for k, v in bz.items()}
    gs = {k: sum(v) / len(v) for k, v in gs.items()}
    lu, gi = mensile(fred.get("luce_i") or {}), mensile(fred.get("gas_i") or {})
    fine_dati = min(max(lu) if lu else "0", max(ge) if ge else "0")
    out = []
    for a, z, it, en in EPISODI:
        z = z or fine_dati
        if z <= a:
            continue
        ch = lambda s: round(100 * (s[z] / s[a] - 1)) if a in s and z in s and s[a] else None  # noqa: E731
        out.append({"a": a, "z": z, "n": it, "en": en, "brent": ch(br), "gas": ch(ge), "benzina": ch(bz),
                    "gasolio": ch(gs), "luce_c": ch(lu), "gas_c": ch(gi)})
    return out


def rata(tasso, capitale=MUTUO_CAPITALE, anni=MUTUO_ANNI):
    """Rata mensile alla francese (tasso annuo in %)."""
    n, r = anni * 12, tasso / 1200
    return capitale / n if r <= 0 else capitale * r / (1 - (1 + r) ** -n)


def mutuo_paese(bce, c):
    """v9.297 tassi dei mutui nuovi di un paese dell'euro (variabile e fisso) con rata su 100.000 euro a 25 anni."""
    def b(serie):
        if not serie:
            return None
        m = sorted(serie)
        u, v = m[-1], serie[m[-1]]
        prima = "%04d-%s" % (int(u[:4]) - 1, u[5:7])
        return {"al": u, "t": round(v, 2), "a12": round(v - serie[prima], 2) if prima in serie else None,
                "rata": round(rata(v)), "rata12": round(rata(serie[prima])) if prima in serie else None}
    cod = {"EL": "GR"}.get(c, c)
    f, p = (bce or {}).get("mir_%s_F" % cod), (bce or {}).get("mir_%s_P" % cod)
    return {"var": b(f), "fisso": b(p)} if f or p else None


def fattori(fred, bce):
    """v9.297 "Cosa muove i costi": Brent (dollari al barile), gas europeo (euro al MWh), euro/dollaro, con la variazione
    in circa un mese. Il gas FRED e' in dollari per milione di BTU: 1 MMBtu = 0,293071 MWh."""
    out = {}
    br = sorted((fred or {}).get("brent", {}).items())
    if len(br) > 22:
        out["brent"] = {"al": br[-1][0], "v": round(br[-1][1], 1), "m1": round(100 * (br[-1][1] / br[-22][1] - 1), 1)}
    eu = sorted(((bce or {}).get("eur") or {}).items())
    if len(eu) > 22:
        out["eur"] = {"al": eu[-1][0], "v": round(eu[-1][1], 4), "m1": round(100 * (eu[-1][1] / eu[-22][1] - 1), 1)}
    gs = sorted((fred or {}).get("gas", {}).items())
    if len(gs) > 1 and eu:
        cam = eu[-1][1]
        out["gas"] = {"al": gs[-1][0], "v": round(gs[-1][1] / 0.293071 / cam), "m1": round(100 * (gs[-1][1] / gs[-2][1] - 1), 1)}
    return out


def mutuo(bce):
    """Box "Mutuo prima casa": Euribor e tassi medi dei mutui nuovi (Italia e zona euro), rata su 100.000 euro a 25 anni,
    confronto con 12 mesi prima e serie di 3 anni per il grafico. None se mancano i tassi italiani."""
    bce = bce or {}
    it_f, it_p = bce.get("mir_IT_F") or {}, bce.get("mir_IT_P") or {}
    if not it_f or not it_p:
        return None
    def blocco(serie):
        if not serie:
            return None
        m = sorted(serie)
        u, v = m[-1], serie[m[-1]]
        prima = "%04d-%s" % (int(u[:4]) - 1, u[5:7])
        return {"al": u, "t": round(v, 2), "a12": round(v - serie[prima], 2) if prima in serie else None,
                "rata": round(rata(v)), "rata12": round(rata(serie[prima])) if prima in serie else None}
    out = {"capitale": MUTUO_CAPITALE, "anni": MUTUO_ANNI, "euribor": blocco(bce.get("euribor")),
           "it": {"var": blocco(it_f), "fisso": blocco(it_p)},
           "eu": {"var": blocco(bce.get("mir_U2_F")), "fisso": blocco(bce.get("mir_U2_P"))}}
    mesi = sorted(it_f)[-36:]
    eur = bce.get("euribor") or {}
    out["serie"] = [[m, round(eur[m], 3) if m in eur else None, it_f.get(m), it_p.get(m)] for m in mesi]
    return out


def calcola(cartella=CARTELLA, scarica=True, righe_cot=None, adesso=None):
    """Dati della scheda (D.cv), liberi per tutti. None se mancano i prezzi dei carburanti."""
    cache = aggiorna_cache(cartella, scarica=scarica, adesso=adesso)
    mase, fred = cache.get("mase") or [], cache.get("fred") or {}
    c = carburanti(mase, fred)
    if not c:
        return None
    d = {"agg": cache.get("agg"), "carb": c, "boll": bollette(fred), "fase": fase(fred), "episodi": episodi(mase, fred),
         "mutuo": mutuo(cache.get("bce")), "fattori": fattori(fred, cache.get("bce"))}
    # v9.306 carburanti nei paesi UE (None se il bollettino non c'e': la card non si mostra)
    try:
        from . import carburanti_ue
        d["ue"] = carburanti_ue.riassunto(cache.get("ue"))
    except Exception as e:                                   # noqa: BLE001
        log.warning("carburanti UE: riassunto non calcolato (%s)", e)
        d["ue"] = None
    # v9.297 potere d'acquisto per paese (Eurostat) con i mutui dei paesi dell'euro
    try:
        from . import potere
        pa = potere.tutti(cache.get("eu"))
        for p, x in pa.items():
            m = mutuo_paese(cache.get("bce"), p)
            if m:
                x["mutuo"] = m
        d["paesi"] = pa
    except Exception as e:                                   # noqa: BLE001 - la scheda resta con i dati italiani
        log.warning("potere d'acquisto: paesi non calcolati (%s)", e)
        d["paesi"] = {}
    if righe_cot is None:
        try:
            from . import storico
            from .calcoli import una_per_settimana          # 1/1/2027: due report a settimana, qui le righe sono settimane
            righe_cot = una_per_settimana(storico.leggi_cot(cartella))
        except Exception:
            righe_cot = []
    d["cot"] = cot_indici(righe_cot)
    return d


def per_stato(d):
    """Riassunto per stato.json (sorveglianza): date dell'ultimo dato di ogni fonte."""
    if not d:
        return None
    b = d.get("boll") or {}
    return {"carb": d["carb"]["al"], "luce": (b.get("luce") or {}).get("al"), "gas_eu": (b.get("gas_eu") or {}).get("al"),
            "pil": (d.get("fase") or {}).get("q"),
            "mutuo": (((d.get("mutuo") or {}).get("it") or {}).get("var") or {}).get("al"),
            # v9.297 potere d'acquisto per paese: quanti paesi e data dei prezzi italiani (Eurostat)
            "ue": (d.get("ue") or {}).get("al"),         # v9.306 settimana del bollettino carburanti UE
            "pa_n": len(d.get("paesi") or {}), "pa_it": ((((d.get("paesi") or {}).get("IT") or {}).get("k") or {}).get("TOTAL") or {}).get("al")}

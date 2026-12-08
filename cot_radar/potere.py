"""
potere.py - v9.297 POTERE D'ACQUISTO PER PAESE (Ya, 08/12/2026: "non tutti sono italiani": scheda per ogni paese).

FONTI (ufficiali, nessuna chiave):
  - Eurostat prc_hicp_minr (nuova serie dei prezzi al consumo, ECOICOP 2, mensile): variazione in 12 mesi e indice
    2015=100 per Totale, Alimentari, Energia, Servizi, Altri beni, Luce e gas, Carburanti;
  - Eurostat namq_10_gdp: PIL reale, variazione sul trimestre precedente;
  - Eurostat une_rt_m: disoccupazione mensile destagionalizzata (% della forza lavoro);
  - Eurostat lfsi_emp_q: tasso di occupazione 20-64 anni (trimestrale, destagionalizzato).
PAESI: i 27 dell'Unione europea piu' Svizzera e Norvegia (codici Eurostat: la Grecia e' "EL").
CACHE: costo_vita.json, chiave "eu" = {serie: {paese: {codice: {periodo: valore}}}}; ogni richiesta isolata:
  se una fonte non risponde resta la copia precedente.
USCITA (D.cv.paesi): per paese le 6 metriche della scheda (valore, dato prima, mini-serie di 2 anni), l'indice dei prezzi
  da gennaio 2021 = 100 (Totale, Alimentari, Energia) per il confronto con un'inflazione stabile al 2%, e le voci di spesa.
DEBUG: python -c "from cot_radar import potere; ..."  (vedi tests/test_potere.py)
"""
import json
import logging
import urllib.request

log = logging.getLogger("cot_radar")

URL = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
PAESI = ["IT", "DE", "FR", "ES", "PT", "NL", "BE", "LU", "AT", "IE", "FI", "EL", "SK", "SI", "EE", "LV", "LT", "HR", "MT",
         "CY", "BG", "PL", "CZ", "HU", "RO", "SE", "DK", "CH", "NO"]
VOCI = ["TOTAL", "FOOD", "NRG", "SERV", "IGD_NNRG", "ELC_GAS", "FUEL"]
INDICE = ["TOTAL", "FOOD", "NRG"]          # indice per il grafico "quanto costa oggi la spesa"
BASE = "2021-01"                          # base del confronto con l'inflazione al 2%
UA = {"User-Agent": "EdgeValor/potere-acquisto"}


def _json(url, timeout=120):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def leggi(d, chiave):
    """Risposta JSON-stat di Eurostat -> {(paese, valore della dimensione 'chiave'): {periodo: valore}}."""
    dims, sz = d["id"], d["size"]
    inv = {k: {v: c for c, v in d["dimension"][k]["category"]["index"].items()} for k in dims}
    out = {}
    for pos, v in d.get("value", {}).items():
        pos, coord = int(pos), {}
        for k, s in zip(reversed(dims), reversed(sz)):
            coord[k] = inv[k][pos % s]
            pos //= s
        out.setdefault((coord.get("geo"), coord.get(chiave) if chiave else None), {})[coord["time"]] = v
    return out


def richieste():
    """(nome, url, dimensione che distingue le serie) per ogni fonte."""
    g = "&".join("geo=" + p for p in PAESI)
    voci = "&".join("coicop18=" + c for c in VOCI)
    return [("hicp_a", f"{URL}prc_hicp_minr?{g}&unit=RCH_A&{voci}&sinceTimePeriod=2024-06", "coicop18"),
            ("hicp_i", f"{URL}prc_hicp_minr?{g}&unit=I15&" + "&".join("coicop18=" + c for c in INDICE)
             + f"&sinceTimePeriod={BASE}", "coicop18"),
            ("pil", f"{URL}namq_10_gdp?{g}&na_item=B1GQ&unit=CLV_PCH_PRE&s_adj=SCA&sinceTimePeriod=2023-Q1", None),
            ("disocc", f"{URL}une_rt_m?{g}&sex=T&age=TOTAL&unit=PC_ACT&s_adj=SA&sinceTimePeriod=2024-06", None),
            ("occup", f"{URL}lfsi_emp_q?{g}&sex=T&age=Y20-64&unit=PC_POP&s_adj=SA&indic_em=EMP_LFS"
                      "&sinceTimePeriod=2022-Q1", None)]


def scarica(eu=None, get=_json):
    """Aggiorna la copia 'eu' (dict) fonte per fonte; restituisce il dict aggiornato."""
    eu = dict(eu or {})
    for nome, url, dim in richieste():
        try:
            dati = leggi(get(url), dim)
            serie = {}
            for (p, c), punti in dati.items():
                if p and punti:
                    serie.setdefault(p, {})[c or "v"] = punti
            if serie:
                eu[nome] = serie
        except Exception as e:                       # noqa: BLE001 - una fonte ferma non blocca le altre
            log.warning("potere d'acquisto: Eurostat %s non scaricato (%s), resta la copia precedente", nome, e)
    return eu


def _metrica(punti, n=24, dec=1):
    """{periodo: valore} -> {"al", "v", "prima", "spark"} (ultimo dato, quello prima, ultimi n valori)."""
    if not punti:
        return None
    m = sorted(punti)
    return {"al": m[-1], "v": round(punti[m[-1]], dec), "prima": round(punti[m[-2]], dec) if len(m) > 1 else None,
            "spark": [round(punti[k], dec) for k in m[-n:]]}


def paese(eu, p):
    """Dati della scheda per un paese (None se mancano i prezzi)."""
    a = ((eu or {}).get("hicp_a") or {}).get(p) or {}
    if not a.get("TOTAL"):
        return None
    out = {"k": {}}
    for c in VOCI:
        x = _metrica(a.get(c))
        if x:
            out["k"][c] = x
    for nome, n in (("pil", 12), ("disocc", 24), ("occup", 12)):
        x = _metrica((((eu or {}).get(nome) or {}).get(p) or {}).get("v"), n)
        if x:
            out["k"][nome] = x
    ix = ((eu or {}).get("hicp_i") or {}).get(p) or {}
    t = ix.get("TOTAL") or {}
    mesi = [m for m in sorted(t) if m >= BASE]
    if mesi and BASE in t:
        out["mesi"] = [mesi[0], mesi[-1]]
        out["idx"] = {c: [round(100 * ix[c][m] / ix[c][BASE], 1) if m in ix.get(c, {}) and BASE in ix.get(c, {}) else None
                          for m in mesi] for c in INDICE if ix.get(c)}
    return out


def tutti(eu):
    """{paese: dati} per tutti i paesi con i prezzi."""
    out = {}
    for p in PAESI:
        x = paese(eu, p)
        if x:
            out[p] = x
    return out

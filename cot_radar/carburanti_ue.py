# -*- coding: utf-8 -*-
"""
carburanti_ue.py - v9.306 CARBURANTI IN EUROPA (Ya, 09/12/2026: "prezzi dei carburanti per paese", anteprima approvata)

FONTE: Weekly Oil Bulletin della Commissione europea (pagina pubblica, nessuna chiave), file "Prices History":
  un foglio "Prices with taxes" e uno "Prices wo taxes", una riga per settimana (lunedi') dal 2005, per ogni paese le
  colonne <PAESE>_price_with_tax_euro95 / _diesel (euro per 1000 litri). Il file si aggiorna ogni settimana.
LETTURA: il file .xlsx si legge con la libreria standard (zip + XML), senza pacchetti in piu' nel workflow.
  Si tengono solo le ultime SETTIMANE settimane (bastano per le variazioni a 4 e 52 settimane).
USCITA (D.cv.ue, letto da web/js/44_costo_vita.js carbUE):
  {"al": "AAAA-MM-GG", "p": {"IT": {b, g, tb, tg, b4, g4, b52, g52}, ...}, "ue": {stessi campi, media UE}}
  b/g = benzina/gasolio in euro al litro tasse incluse; tb/tg = quota di tasse (accise + IVA) sul prezzo (0-1);
  b4/g4, b52/g52 = variazione % in 4 e 52 settimane. Grecia: il bollettino usa GR, la scheda EL (come Eurostat).
MAI BLOCCANTE: se la pagina o il file non rispondono resta la copia precedente nella cache di costo_vita.json.
DEBUG: python -m cot_radar.carburanti_ue  (scarica e stampa il riassunto)
"""
import io
import re
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import date, timedelta

PAGINA = "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en"
BASE = "https://energy.ec.europa.eu"
# link di riserva se nella pagina non si trova il file dello storico
STORICO = BASE + "/document/download/906e60ca-8b6a-44e7-8589-652854d2fd3f_en?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx"
SETTIMANE = 60
FOGLI = {"t": "Prices with taxes", "n": "Prices wo taxes"}
FUORI = {"UK", "EUR"}               # Regno Unito (fermo dal 2020) e media zona euro: non sono nella scheda
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}


def _get_bytes(url, timeout=120):
    req = urllib.request.Request(url, headers={"User-Agent": "EdgeValor/carburanti-ue (info@edgevalor.com)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def link_storico(html):
    """Link del file "Prices History" nella pagina del bollettino (None se non c'e')."""
    m = re.search(r'href="([^"]*document/download/[^"]*Prices_History[^"]*\.xlsx)"', html or "")
    return (BASE + m.group(1) if m.group(1).startswith("/") else m.group(1)) if m else None


def _col(ref):
    """'AB12' -> indice di colonna 0-based (27)."""
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):
        n = n * 26 + ord(ch) - 64
    return n - 1


def leggi_xlsx(dati):
    """Bytes del file storico -> {"t": {paese: {data: {"b","g"}}}, "n": {...}} (ultime SETTIMANE settimane)."""
    z = zipfile.ZipFile(io.BytesIO(dati))
    sh = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            sh.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rel = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    percorso = {}
    for s in wb.find("m:sheets", NS):
        t = rel.get(s.get("{%s}id" % NS["r"]), "")
        t = t.lstrip("/")                                # "worksheets/sheet1.xml" oppure "/xl/worksheets/sheet1.xml"
        percorso[s.get("name")] = t if t.startswith("xl/") else "xl/" + t
    out = {}
    for k, nome in FOGLI.items():
        if nome not in percorso:
            raise ValueError("foglio mancante: " + nome)
        righe = []
        for r in ET.fromstring(z.read(percorso[nome])).iter("{%s}row" % NS["m"]):
            celle = {}
            for c in r.findall("m:c", NS):
                v = c.find("m:v", NS)
                if v is None or v.text is None:
                    continue
                celle[_col(c.get("r"))] = sh[int(v.text)] if c.get("t") == "s" else v.text
            righe.append(celle)
        testa = righe[0] if righe else {}
        colonne = {}                                   # indice -> (paese, "b"|"g")
        for j, h in testa.items():
            if isinstance(h, str) and h.endswith(("_euro95", "_diesel")):
                colonne[j] = (h.split("_")[0], "b" if h.endswith("_euro95") else "g")
        D = {}
        for r in righe[1:]:
            try:
                d = (date(1899, 12, 30) + timedelta(days=int(float(r.get(0))))).isoformat()   # data Excel
            except (TypeError, ValueError):
                continue
            for j, (p, t) in colonne.items():
                try:
                    v = float(r[j])
                except (KeyError, ValueError):
                    continue
                if v > 0:
                    D.setdefault(p, {}).setdefault(d, {})[t] = round(v / 1000, 4)   # euro per 1000 litri -> al litro
        # solo le ultime settimane (il file parte dal 2005)
        tutte = sorted({d for s in D.values() for d in s})[-SETTIMANE:]
        out[k] = {p: {d: s[d] for d in tutte if d in s} for p, s in D.items()}
    return out


def scarica(get=_get_bytes):
    """Scarica e legge lo storico (eccezione se non riesce: chi chiama tiene la copia precedente)."""
    try:
        url = link_storico(get(PAGINA).decode("utf-8", "replace")) or STORICO
    except Exception:                                   # noqa: BLE001 - la pagina non risponde: link di riserva
        url = STORICO
    return leggi_xlsx(get(url))


def _var(s, ds, n, k):
    if len(ds) <= n:
        return None
    a, z = s[ds[-1 - n]].get(k), s[ds[-1]].get(k)
    return round((z / a - 1) * 100, 2) if a and z else None


def riassunto(raw):
    """Cache {"t","n"} -> D.cv.ue (None se mancano i dati)."""
    if not raw or not raw.get("t"):
        return None
    T, N = raw["t"], raw.get("n") or {}
    out = {"p": {}}
    for p, s in T.items():
        if p in FUORI:
            continue
        ds = sorted(d for d in s if s[d].get("b") and s[d].get("g"))
        if not ds:
            continue
        u, x, n = ds[-1], s[ds[-1]], (N.get(p) or {}).get(ds[-1]) or {}
        r = {"b": x["b"], "g": x["g"],
             "tb": round(1 - n["b"] / x["b"], 3) if n.get("b") else None,
             "tg": round(1 - n["g"] / x["g"], 3) if n.get("g") else None,
             "b4": _var(s, ds, 4, "b"), "g4": _var(s, ds, 4, "g"), "b52": _var(s, ds, 52, "b"), "g52": _var(s, ds, 52, "g")}
        if p == "EU":
            out["ue"], out["al"] = r, u
        else:
            out["p"]["EL" if p == "GR" else p] = r
    return out if out.get("ue") and len(out["p"]) >= 20 else None


if __name__ == "__main__":
    import json
    print(json.dumps(riassunto(scarica()), indent=1)[:2500])

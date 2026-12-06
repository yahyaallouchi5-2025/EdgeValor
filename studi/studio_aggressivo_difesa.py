# -*- coding: utf-8 -*-
"""
studio_aggressivo_difesa.py - L'AGGRESSIVO HA LA DIFESA GIUSTA? (Ya, 06/12/2026). Solo studio: i portafogli NON cambiano.

PARTENZA: nel 2026 l'Aggressivo fa +7,3% con drawdown -11,0% contro l'S&P 500 in euro +15,9% / -9,7%. La difesa
dell'Aggressivo e' 15% oro + 5% Treasury; oro, petrolio e Bitcoin hanno pesato. Ya chiede tre prove:
  1) piu' Treasury, meno oro;   2) obbligazioni legate alla fase dell'economia;   3) volatilita' obiettivo.

VARIANTI (regole fissate PRIMA di guardare i numeri):
  0    Attuale (cot_radar/portafogli.py)
  V1a  oro 15% -> 5%, Treasury 5% -> 15% (stessa quota di difesa, piu' obbligazioni)
  V1b  Treasury 5% -> 15% togliendo 10 punti agli indici azionari in proporzione (oro resta 15%)
  V1c  oro 10%, Treasury 15%, indici azionari -5 punti (via di mezzo)
  V2   FASE DELL'ECONOMIA (USA): crescita = variazione annua della produzione industriale (INDPRO), inflazione =
       variazione annua dei prezzi (CPI); fase dalla direzione rispetto a 3 mesi prima, con 2 mesi di ritardo dei
       dati (come studi/studio_regime_macro.py). Con crescita IN CALO (stagflazione o rallentamento) 10 punti degli
       indici azionari vanno nel Treasury; con crescita in aumento il portafoglio resta quello attuale.
  V2b  come V2 ma i 10 punti vanno nel Treasury solo con crescita in calo E inflazione in calo (rallentamento):
       nella stagflazione le obbligazioni soffrono l'inflazione.
  V3a  VOLATILITA' OBIETTIVO 11%: al controllo del mese si stima la volatilita' del portafoglio (covarianze 63
       giorni); se supera l'11% la parte rischiosa scende in proporzione, il resto in liquidita'. Mai leva.
  V3b  come V3a con obiettivo 12% (gia' provato il 26/11: scartato, si ripete con i dati di oggi)
MISURA: quella del sito (euro senza copertura, liquidita' al tasso BCE, acquisto prudente, azioni scelte = S&P 500,
  costi 0,10%). Studio 2006-2015, FUORI CAMPIONE dal 2016. Crisi 2008, 2020, 2022, ultimi 12 mesi e anno per anno.
REGOLA DI SCELTA (identica agli studi del 07/11, 13/11 e 26/11): una variante entra solo se FUORI CAMPIONE migliora
  rendimento/volatilita' E non peggiora il drawdown massimo di oltre 1 punto, E nello STUDIO il rapporto
  rendimento/volatilita' non scende di oltre 0,05, E il rendimento annuo fuori campione resta almeno il 90% di
  quello attuale (l'Aggressivo esiste per la crescita: una variante che lo trasforma in un Moderato non entra).
USO: python studi/studio_aggressivo_difesa.py <cartella storico> <satellite.json>
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import portafogli as P          # noqa: E402
import studio_ribilancio as R                   # noqa: E402
import studio_freno_volatilita as F             # noqa: E402
import studio_regime_macro as M                 # noqa: E402

INDICI = ("SP500", "NASDAQ", "EAFE", "EM")      # indici azionari da cui si tolgono i punti
CRISI = (("2008", "2007-10-01", "2009-03-31"), ("2020", "2020-02-01", "2020-04-30"), ("2022", "2022-01-01", "2022-10-31"))


def base_mod(prof, oro=None, tsy=None, meno_az=0.0):
    """Copia del profilo con nuovi pesi di oro/Treasury e indici azionari ridotti di meno_az in proporzione."""
    b = dict(prof["base"])
    if oro is not None:
        b["GOLD"] = oro
    if tsy is not None:
        b["US10Y"] = tsy
    if meno_az:
        tot = sum(b[k] for k in INDICI if k in b)
        for k in INDICI:
            if k in b:
                b[k] = b[k] * (tot - meno_az) / tot
    s = sum(b.values())
    assert abs(s - 1) < 1e-9, s                  # i pesi devono restare al 100%
    return dict(prof, base=b)


def sposta(pesi, punti):
    """Toglie fino a 'punti' agli indici azionari TENUTI (in proporzione) e li mette nel Treasury."""
    tenuti = {k: w for k, w in pesi.items() if k in INDICI and w > 0}
    tot = sum(tenuti.values())
    if not tot:
        return pesi
    q = min(punti, tot)
    out = dict(pesi)
    for k, w in tenuti.items():
        out[k] = w - q * w / tot
    out["US10Y"] = out.get("US10Y", 0) + q
    return out


def piano(prof, g, giorni, trasforma=None):
    """Calendario del sito; con una trasformazione dinamica si scambia anche quando i pesi cambiano di oltre 1 punto."""
    out, prec, prec_w = {}, None, None
    for i in giorni:
        pesi, _, _ = P.scegli(prof, g, i, {})
        if trasforma:
            pesi = trasforma(pesi, g, i)
        insieme = frozenset(k for k in pesi if k != "CASH")
        diverso = prec_w is not None and any(abs(pesi.get(k, 0) - prec_w.get(k, 0)) > 0.01 for k in set(pesi) | set(prec_w))
        if prec is None or insieme != prec or g.date[i][5:7] in P.TRIMESTRI or (trasforma and diverso):
            out[i] = pesi
            prec_w = pesi
        prec = insieme
    return out


def per_anno(curva):
    """{anno: (rendimento %, drawdown %)} da una curva [(data, valore)]."""
    out, prec, anni = {}, None, {}
    for d, v in curva:
        anni.setdefault(d[:4], []).append(v)
    for a in sorted(anni):
        v = anni[a]
        b = prec if prec else v[0]
        picco, dd = b, 0.0
        for x in v:
            picco = max(picco, x)
            dd = min(dd, x / picco - 1)
        out[a] = (round((v[-1] / b - 1) * 100, 1), round(dd * 100, 1))
        prec = v[-1]
    return out


def ultimi12(curva):
    """Rendimento e drawdown dal 31/12/2025 all'ultimo giorno (stesso tratto della testata del sito)."""
    t = [(d, v) for d, v in curva if d >= "2025-12-31"]
    b, picco, dd = t[0][1], t[0][1], 0.0
    for _, v in t:
        picco = max(picco, v)
        dd = min(dd, v / picco - 1)
    return round((t[-1][1] / b - 1) * 100, 1), round(dd * 100, 1)


def main():
    cartella, satf = sys.argv[1], sys.argv[2]
    px = P.prezzi(scarica=None, cartella=cartella)
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    fx, te = P.cambio_eur(cartella), P.tassi_eur(cartella)
    g = P.Griglia(px)
    giorni = P.date_ribilancio(g)
    # fase dell'economia: dati FRED nella cartella dello storico
    leggi = lambda n: M.fine_mese(M.leggi(n, cartella))
    ind, cpi = leggi("INDPRO.csv"), leggi("CPIAUCSL.csv")

    def fase_al(i):
        return M.fase(ind, cpi, M.mesi_prima(g.date[i][:7], 1))   # nota a fine del mese prima della rotazione

    conteggio = {}

    def v2(pesi, g_, i):
        f = fase_al(i)
        conteggio[f] = conteggio.get(f, 0) + 1
        return sposta(pesi, 0.10) if f in (M.FASI[2], M.FASI[3]) else pesi

    def v2b(pesi, g_, i):
        return sposta(pesi, 0.10) if fase_al(i) == M.FASI[3] else pesi

    agg = [p for p in P.PROFILI if p["id"] == "aggressivo"][0]
    prove = [("0 attuale", agg, None),
             ("V1a oro 5 / Treasury 15", base_mod(agg, oro=0.05, tsy=0.15), None),
             ("V1b Treasury 15, azioni -10", base_mod(agg, tsy=0.15, meno_az=0.10), None),
             ("V1c oro 10 / Tsy 15, az -5", base_mod(agg, oro=0.10, tsy=0.15, meno_az=0.05), None),
             ("V2 fase: crescita in calo", agg, v2),
             ("V2b fase: solo rallentam.", agg, v2b),
             ("V3a volatilita' 11%", agg, lambda p, g_, i: F.tetto(p, g_, i, 0.11)),
             ("V3b volatilita' 12%", agg, lambda p, g_, i: F.tetto(p, g_, i, 0.12))]
    anni_tot = (len(g.date) - giorni[0]) / 252
    print(f"Periodo {g.date[giorni[0]]} - {g.date[-1]} ({anni_tot:.1f} anni). Misura: EURO, acquisto prudente, AZ = S&P 500")
    sp = R.simula(g, {giorni[0]: {"SP500": 1.0}}, giorni[0], fx, te)[0]
    f = lambda s: f"{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{(s['cagr'] / s['vol'] if s['vol'] else 0):6.3f}"
    rv = lambda s: s["cagr"] / s["vol"] if s["vol"] else 0
    print(f"\n{'':30}{'STUDIO 2006-2015':^25}|{'FUORI CAMPIONE 2016+':^25}| ord./a | crisi 2008  2020  2022 | 2026 r / dd")
    print(f"{'':30}" + ("  CAGR   Vol  MaxDD  R/V|" * 2))
    rif, curve = None, {}
    for nome, prof, tr in prove:
        pi = piano(prof, g, giorni, tr)
        c, _ = R.simula(g, pi, giorni[0], fx, te)
        curve[nome] = c
        st, oo = R.misura(c)
        cr = "  ".join(f"{F.dd_periodo(c, d0, d1):5.1f}" for _, d0, d1 in CRISI)
        u = ultimi12(c)
        esito = ""
        if rif is None:
            rif = (st, oo)
        else:
            ok = (rv(oo) > rv(rif[1]) and oo["maxdd"] >= rif[1]["maxdd"] - 1 and rv(st) >= rv(rif[0]) - 0.05
                  and oo["cagr"] >= rif[1]["cagr"] * 0.9)
            esito = "  ENTRA" if ok else "  scartata"
        print(f"{nome:30}{f(st)}|{f(oo)}| {len(pi) / anni_tot:5.1f}  | {cr} | {u[0]:5.1f} {u[1]:6.1f}{esito}")
    st, oo = R.misura(sp)
    cr = "  ".join(f"{F.dd_periodo(sp, d0, d1):5.1f}" for _, d0, d1 in CRISI)
    u = ultimi12(sp)
    print(f"{'S&P 500 (riferimento)':30}{f(st)}|{f(oo)}|   -    | {cr} | {u[0]:5.1f} {u[1]:6.1f}")
    print("\nMesi di rotazione per fase (V2):", {k: v for k, v in conteggio.items()})
    print("\nANNO PER ANNO (rendimento % / drawdown %), fuori campione")
    nomi = list(curve)
    pa = {n: per_anno(curve[n]) for n in nomi}
    ps = per_anno(sp)
    print(f"{'anno':6}" + "".join(f"{n[:12]:>15}" for n in nomi) + f"{'S&P 500':>15}")
    for a in sorted(ps):
        if a < "2016":
            continue
        print(f"{a:6}" + "".join(f"{pa[n][a][0]:7.1f}/{pa[n][a][1]:6.1f}" if a in pa[n] else f"{'':>15}" for n in nomi)
              + f"{ps[a][0]:7.1f}/{ps[a][1]:6.1f}")


if __name__ == "__main__":
    main()

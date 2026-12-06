# -*- coding: utf-8 -*-
"""
studio_bund.py - TITOLI DI STATO TEDESCHI (BUND 10 ANNI) NEI PORTAFOGLI? (Ya, 06/12/2026). Solo studio.

OGGI: la parte obbligazionaria e' il Treasury USA 7-10 anni, coperto in euro dal 2027 (v9.175). Domanda: il Bund in
euro, al posto o accanto al Treasury, migliora i portafogli?
DATI: il Bund non ha un ETF quotato dal 2006 nei nostri prezzi. Si RICOSTRUISCE il rendimento totale di un titolo a 10
  anni dal rendimento mensile del Bund (FRED IRLTLT01DEM156N, OCSE): ogni mese si compra un titolo a 10 anni con cedola
  pari al rendimento del mese prima e lo si rivaluta al rendimento nuovo (prezzo esatto del titolo, cedola annua).
  VERIFICA DEL METODO: lo stesso calcolo sul Treasury USA (IRLTLT01USM156N) confrontato con IEF vero, mese per mese.
  Il rendimento mensile si spalma sui giorni di borsa del mese (il FRED da' la media del mese: un po' piu' liscio
  del vero; per questo si guarda soprattutto il risultato annuo e il drawdown a fine mese).
VARIANTI (regole fissate PRIMA di guardare i numeri):
  0   Attuale (sito v9.263: Treasury coperto in euro, difesa dell'Aggressivo)
  B1  Bund AL POSTO del Treasury
  B2  meta' Treasury, meta' Bund
  B3  Treasury invariato; meta' della liquidita' di base nel Bund (solo Conservativo e Moderato, che hanno liquidita')
MISURA E REGOLA DI SCELTA: come gli studi precedenti (euro, costi 0,10%, fuori campione dal 2016; entra solo se
  migliora rendimento/volatilita' fuori campione, drawdown non peggiore di oltre 1 punto, studio non peggiore di
  oltre 0,05, rendimento fuori campione almeno il 90% di quello attuale).
USO: python studi/studio_bund.py <cartella storico> <satellite.json> <bund.csv FRED> <us10.csv FRED>
"""
import csv
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import portafogli as P          # noqa: E402
import studio_aggressivo_difesa as A            # noqa: E402

CRISI = A.CRISI


def leggi(f):
    out = {}
    with open(f, encoding="utf-8") as fh:
        for r in csv.reader(fh):
            try:
                out[r[0][:7]] = float(r[1])
            except (ValueError, IndexError):
                continue
    return out


def prezzo(c, y, anni):
    """Prezzo (per 100) di un titolo con cedola annua c% e 'anni' alla scadenza, al rendimento y%."""
    c, y = c / 100, y / 100
    n = int(anni)
    fr = anni - n                                  # frazione di anno alla prossima cedola
    v = sum(c * 100 / (1 + y) ** (fr + k) for k in range(n + 1)) + 100 / (1 + y) ** (fr + n)
    return v - c * 100 * (1 - fr)                  # prezzo "secco" (senza rateo): il rateo entra come cedola maturata


def rend_mensili(y):
    """{mese: rendimento totale %} di un titolo a 10 anni comprato a inizio mese (cedola = rendimento del mese prima)."""
    ks = sorted(y)
    out = {}
    for a, b in zip(ks[:-1], ks[1:]):
        y0, y1 = y[a], y[b]
        p1 = prezzo(y0, y1, 10 - 1 / 12)
        out[b] = (p1 + y0 / 12 - 100) / 100 * 100
    return out


def serie_giornaliera(g, rm, fx=None):
    """Prezzo sintetico giornaliero: ogni rendimento mensile spalmato sui giorni di borsa del mese.
    Con fx (USD per 1 EUR) il prezzo e' 'in dollari' cosi' che la conversione in euro del simulatore lo riporti in euro."""
    per = {}
    for i, d in enumerate(g.date):
        per.setdefault(d[:7], []).append(i)
    v, out = 100.0, []
    uf = None
    for d in g.date:
        m = d[:7]
        r = rm.get(m)
        n = len(per[m])
        if r is not None:
            v *= (1 + r / 100) ** (1 / n)
        uf = fx.get(d, uf) if fx else None
        out.append((d, v * uf if fx and uf else v))
    return out


def main():
    cartella, satf, fb, fu = sys.argv[1:5]
    bund, us = leggi(fb), leggi(fu)
    rb, ru = rend_mensili(bund), rend_mensili(us)
    px = P.prezzi(scarica=None, cartella=cartella)
    # verifica del metodo: Treasury ricostruito contro IEF vero (rendimenti mensili, 2006-oggi)
    ief = {}
    for d, v in px["IEF"]:
        ief[d[:7]] = v
    ks = sorted(k for k in ief if k >= "2006-01")
    vere = {b: (ief[b] / ief[a] - 1) * 100 for a, b in zip(ks[:-1], ks[1:])}
    cop = [(vere[m], ru[m]) for m in vere if m in ru]
    n = len(cop)
    ma, mb = sum(x for x, _ in cop) / n, sum(y for _, y in cop) / n
    cv = sum((x - ma) * (y - mb) for x, y in cop)
    co = cv / (sum((x - ma) ** 2 for x, _ in cop) * sum((y - mb) ** 2 for _, y in cop)) ** 0.5
    ann = lambda serie: ((1 + 0) if False else None)
    tv = 1.0
    tr = 1.0
    for x, y in cop:
        tv *= 1 + x / 100
        tr *= 1 + y / 100
    anni = n / 12
    print(f"VERIFICA METODO (Treasury ricostruito contro IEF vero, {n} mesi): correlazione {co:.2f}, "
          f"rendimento annuo IEF {(tv ** (1 / anni) - 1) * 100:.2f}% contro ricostruito {(tr ** (1 / anni) - 1) * 100:.2f}%")
    tb = 1.0
    nb = 0
    for m, r in rb.items():
        if m >= "2006-01":
            tb *= 1 + r / 100
            nb += 1
    print(f"Bund ricostruito {min(k for k in rb if k >= '2006-01')} - {max(rb)}: {(tb ** (12 / nb) - 1) * 100:.2f}% l'anno in euro")
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    fx, te = P.cambio_eur(cartella), P.tassi_eur(cartella)
    ih = P.ief_coperto(px["IEF"], fx, te, P.tassi_usa(cartella))
    if ih:
        px["IEF_H"] = ih
    g0 = P.Griglia(px)
    px["BUND_S"] = serie_giornaliera(g0, rb, fx)
    g = P.Griglia(px)
    P.TUTTI["BUND"] = ("BUND", "BUND_S", "Bund 10 anni", "ETF titoli di Stato tedeschi", "obbligazioni")
    P.SEMPRE = P.SEMPRE + ("BUND",)
    giorni = P.date_ribilancio(g)
    P.CRESCITA_CALO.clear()
    P.CRESCITA_CALO.update(P.fasi_crescita(cartella))

    def var(prof, kind):
        b = dict(prof["base"])
        t = b.get("US10Y", 0)
        if kind == "B1":
            b["BUND"] = t
            b.pop("US10Y", None)
        elif kind == "B2":
            b["US10Y"], b["BUND"] = t / 2, t / 2
        elif kind == "B3":
            if not b.get("CASH"):
                return None
            b["BUND"], b["CASH"] = b["CASH"] / 2, b["CASH"] / 2
        return dict(prof, base=b)

    def curva(prof):
        out, prec = {}, None
        for i in giorni:
            pesi, _, _ = P.scegli(prof, g, i, {})
            ins = frozenset(k for k in pesi if k != "CASH")
            if prof.get("difesa_calo") and P.CRESCITA_CALO.get(P._mese_meno(g.date[i][:7], 1)):
                ins = ins | {"_difesa"}
            if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI:
                out[i] = pesi
            prec = ins
        return P.simula_prudente(g, out, giorni[0], sostituisci=P._coperti(g, fx, {"AZ": "SPY"}), fx=fx, tassi=te)

    rv = lambda s: s["cagr"] / s["vol"] if s["vol"] else 0
    f = lambda s: f"{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{rv(s):6.3f}"
    for prof in P.PROFILI:
        print(f"\n=== {prof['nome']} ===")
        print(f"{'':26}{'STUDIO 2006-2015':^25}|{'FUORI CAMPIONE 2016+':^25}| crisi 2008  2020  2022 | 2022 anno | 2026")
        rif = None
        for nome, kind in (("0 attuale", None), ("B1 Bund al posto", "B1"), ("B2 meta' e meta'", "B2"), ("B3 liquidita' -> Bund", "B3")):
            pr = prof if kind is None else var(prof, kind)
            if pr is None:
                continue
            c = curva(pr)
            st, oo = P.statistiche(P._tagli(c, al="2015-12-31")), P.statistiche(P._tagli(c, dal=P.OOS_DAL))
            cr = "  ".join(f"{A.F.dd_periodo(c, d0, d1) if hasattr(A, 'F') else 0:5.1f}" for _, d0, d1 in CRISI)
            pa = A.per_anno(c)
            esito = ""
            if rif is None:
                rif = (st, oo)
            else:
                ok = (rv(oo) > rv(rif[1]) and oo["maxdd"] >= rif[1]["maxdd"] - 1 and rv(st) >= rv(rif[0]) - 0.05
                      and oo["cagr"] >= rif[1]["cagr"] * 0.9)
                esito = "  ENTRA" if ok else "  scartata"
            print(f"{nome:26}{f(st)}|{f(oo)}| {cr} | {pa['2022'][0]:6.1f}    | {pa['2026'][0]:5.1f}{esito}")


if __name__ == "__main__":
    main()

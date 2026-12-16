# -*- coding: utf-8 -*-
"""
studio_copertura_azioni_usa.py - COPRIRE DAL DOLLARO ANCHE L'S&P 500? (Ya, 16/12/2026: "sono investitore in euro,
non voglio essere esposto al dollaro"). Seguito di studio_cambio_copertura.py (06/12) e della scelta del 03/12
(Treasury in classe EUR Hedged da gennaio 2027).

FATTO DI PARTENZA: tutti gli ISIN del sito si comprano e si vendono IN EURO (Xetra / Borsa Italiana). Comprare in
euro pero' NON toglie il rischio dollaro: l'ETF possiede azioni USA in dollari, quindi se il dollaro scende l'ETF
in euro scende. Il rischio si toglie solo con la classe "EUR Hedged" (copertura con contratti a termine): rende
come il mercato in dollari + (tasso BCE - tasso USA a 3 mesi), meno ~0,1-0,2% l'anno di costo della copertura.
VARIANTI DELLO STESSO PORTAFOGLIO (stesse rotazioni del sito), fissate prima di vedere i risultati:
  T   PIANO DI GENNAIO: solo i Treasury coperti, tutto il resto in euro senza copertura (= sito dal 2027)
  T+A Treasury + S&P 500 + Nasdaq + quota azioni coperti (EUR Hedged esiste: IE00B3ZW0K18, IE00BYVTMS52)
  TUTTO tutti i mercati in dollari coperti (oro compreso: l'oro coperto esiste come ETC EUR Hedged)
COSTO DELLA COPERTURA: 0,15% l'anno in piu' (prudente, sui soli mercati coperti).
REGOLA (come il 06/12): si copre l'S&P 500 solo se, in ENTRAMBI i periodi (2006-2015 e 2016-oggi), il drawdown
  massimo migliora E il rendimento/volatilita' non peggiora. Si riportano anche le tre crisi (2008, 2020, 2022).
USO: python studi/studio_copertura_azioni_usa.py <cartella storico> <satellite.json>
"""
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import portafogli as P            # noqa: E402
from studio_cambio_copertura import fred         # noqa: E402

COSTO_COP = 0.0015
CRISI = (("2008", "2007-10-01", "2009-03-31"), ("2020", "2020-02-01", "2020-04-30"), ("2022", "2022-01-01", "2022-10-31"))
VARIANTI = {"T   solo Treasury coperti": {"US10Y"},
            "T+A Treasury e azioni USA coperti": {"US10Y", "SP500", "NASDAQ", "AZ"},
            "TUTTO coperto": None}


def simula(g, piani, dal_i, fx, ecb, us, coperti):
    """Curva in euro. coperti = insieme di mercati coperti (None = tutti tranne la liquidita'). Un mercato coperto
    rende come in dollari + (BCE - USA 3 mesi) - costo; uno scoperto rende in dollari convertito al cambio del giorno."""
    def serie(m):
        out, u = [], None
        for d in g.date:
            u = m.get(d, u)
            out.append(u)
        return out
    cam, te, tu = serie(fx), serie(ecb), serie(us)
    tick = lambda k: P._ticker("SPY" if k == "AZ" else k)
    valore, curva, quote = 100.0, [], {}
    for i in range(dal_i, len(g.date)):
        if quote:
            f = cam[i - 1] / cam[i] if cam[i] and cam[i - 1] else 1.0
            gg = (date.fromisoformat(g.date[i]) - date.fromisoformat(g.date[i - 1])).days
            rc = (1 + (te[i] or 0) / 100) ** (gg / 365) - 1
            ch = (1 + ((te[i] or 0) - (tu[i] or 0)) / 100 - COSTO_COP) ** (gg / 365) - 1
            nuove = {}
            for k, v in quote.items():
                if k == "CASH":
                    nuove[k] = v * (1 + rc)
                elif coperti is None or k in coperti:
                    nuove[k] = v * (1 + g.rend(tick(k), i) + ch)
                else:
                    nuove[k] = v * (1 + g.rend(tick(k), i)) * f
            quote = nuove
            valore = sum(quote.values())
        if i in piani:
            valore, quote = P._ribilancia(valore, quote, piani[i])
        curva.append((g.date[i], valore))
    return curva


def dd(curva, dal, al):
    picco, peggio = None, 0.0
    for d, v in curva:
        if dal <= d <= al:
            picco = v if picco is None else max(picco, v)
            peggio = min(peggio, v / picco - 1)
    return peggio * 100


def main():
    cartella, satf = sys.argv[1], sys.argv[2]
    px = P.prezzi(scarica=None, cartella=cartella)
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    g = P.Griglia(px)
    giorni = P.date_ribilancio(g)
    P.CRESCITA_CALO.clear()
    P.CRESCITA_CALO.update(P.fasi_crescita(cartella))
    fx, ecb, us = P.cambio_eur(cartella), P.tassi_eur(cartella), fred(cartella, "DTB3.csv")
    print(f"Periodo {g.date[giorni[0]]} - {g.date[-1]}. Misura in euro, stesse rotazioni del sito, costo copertura "
          f"{COSTO_COP * 100:.2f}% l'anno.")
    for prof in P.PROFILI:
        out, prec = {}, None
        for i in giorni:
            pesi, _, _ = P.scegli(prof, g, i, {})
            ins = frozenset(k for k in pesi if k != "CASH")
            if prof.get("difesa_calo") and P.CRESCITA_CALO.get(P._mese_meno(g.date[i][:7], 1)):
                ins = ins | {"_difesa"}
            if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI:
                out[i] = pesi
            prec = ins
        print(f"\n=== {prof['nome']} ===")
        print(f"{'':36}{'STUDIO 2006-2015':^24}|{'VERIFICA 2016-oggi':^24}| crisi 2008   2020   2022")
        print(f"{'':36}" + ("  CAGR   Vol  MaxDD  R/V |" * 2))
        for nome, cop in VARIANTI.items():
            c = simula(g, out, giorni[0], fx, ecb, us, cop)
            s = P.statistiche(P._tagli(c, al="2015-12-31"))
            o = P.statistiche(P._tagli(c, dal=P.OOS_DAL))
            rv = lambda x: x["cagr"] / x["vol"] if x["vol"] else 0
            cr = "  ".join(f"{dd(c, a, b):5.1f}" for _, a, b in CRISI)
            print(f"{nome:36}{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{rv(s):5.2f} |"
                  f"{o['cagr']:6.1f}{o['vol']:6.1f}{o['maxdd']:7.1f}{rv(o):5.2f} | {cr}")


if __name__ == "__main__":
    main()

# -*- coding: utf-8 -*-
"""
studio_oro_titoli.py - ORO E TITOLI DI STATO NEI PORTAFOGLI MODELLO (Ya, 17/12/2026). Solo studio: i portafogli NON cambiano.

PARTENZA: lo studio sui portafogli fissi (azionario mondiale + Treasury) ha dato: l'oro protegge meglio dei Treasury,
  i Treasury dal 2022 si muovono con le azioni (correlazione +0,43 in euro), un 10% di oro migliora rendimento e drawdown
  dentro e fuori campione. Qui la stessa domanda sul MOTORE VERO dei portafogli (cot_radar/portafogli.py): oggi tutti e
  tre i profili tengono il 15% di oro e i Treasury (22,5% / 15% / 5%) come difesa sempre presente.

VARIANTI (regole fissate PRIMA di guardare i numeri; la somma dei pesi resta al 100%):
  Conservativo e Moderato (oro 15%):
    A  oro 10%, +5 punti ai Treasury            B  oro 20%, -5 punti ai Treasury
    C  oro 20%, -5 punti alla liquidita'        D  oro 25%, -5 Treasury e -5 liquidita'
    E  Treasury -5 punti alla liquidita' (meno Treasury, oro uguale)
  Aggressivo (oro 15%, Treasury 5%):
    A  oro 10%, Treasury 10%                    B  oro 20%, Treasury 0%
    C  oro 20%, indici azionari -5 punti        E  Treasury 0%, indici azionari +5 punti
MISURA: quella del sito (euro senza copertura, liquidita' al tasso BCE, acquisto prudente, costi 0,10%).
  Studio 2006-2015, FUORI CAMPIONE dal 2016. Drawdown nelle crisi 2008, 2020, 2022.
REGOLA DI SCELTA (la stessa degli studi precedenti): una variante entra solo se FUORI CAMPIONE migliora
  rendimento/volatilita' E non peggiora il drawdown massimo di oltre 1 punto, E nello STUDIO il rapporto
  rendimento/volatilita' non scende di oltre 0,05, E il rendimento annuo fuori campione resta almeno il 90% di quello attuale.
USO: python studi/studio_oro_titoli.py <cartella storico> <satellite.json>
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
from studio_aggressivo_difesa import piano      # noqa: E402

INDICI = ("SP500", "NASDAQ", "EAFE", "EM")
CRISI = (("2008", "2007-10-01", "2009-03-31"), ("2020", "2020-02-01", "2020-04-30"), ("2022", "2022-01-01", "2022-10-31"))


def var(prof, **d):
    """Copia del profilo con i pesi base cambiati di d punti (es. GOLD=-0.05, US10Y=+0.05, AZI=-0.05 sugli indici)."""
    b = dict(prof["base"])
    az = d.pop("AZI", 0.0)
    for k, x in d.items():
        b[k] = round(b.get(k, 0) + x, 6)
        assert b[k] >= -1e-9, (k, b[k])
        if b[k] <= 1e-9:
            b.pop(k)
    if az:
        tot = sum(b[k] for k in INDICI if k in b)
        for k in INDICI:
            if k in b:
                b[k] = b[k] * (tot + az) / tot
    assert abs(sum(b.values()) - 1) < 1e-9, sum(b.values())
    return dict(prof, base=b)


def main():
    cartella, satf = sys.argv[1], sys.argv[2]
    px = P.prezzi(scarica=None, cartella=cartella)
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    fx, te = P.cambio_eur(cartella), P.tassi_eur(cartella)
    g = P.Griglia(px)
    giorni = P.date_ribilancio(g)
    prof = {p["id"]: p for p in P.PROFILI}
    prove = {
        "conservativo": [("0 attuale (oro 15, Tsy 22,5)", {}), ("A oro 10, Tsy +5", dict(GOLD=-.05, US10Y=.05)),
                         ("B oro 20, Tsy -5", dict(GOLD=.05, US10Y=-.05)), ("C oro 20, liquidita' -5", dict(GOLD=.05, CASH=-.05)),
                         ("D oro 25, Tsy -5, liq. -5", dict(GOLD=.10, US10Y=-.05, CASH=-.05)), ("E Tsy -5 in liquidita'", dict(US10Y=-.05, CASH=.05))],
        "moderato": [("0 attuale (oro 15, Tsy 15)", {}), ("A oro 10, Tsy +5", dict(GOLD=-.05, US10Y=.05)),
                     ("B oro 20, Tsy -5", dict(GOLD=.05, US10Y=-.05)), ("C oro 20, liquidita' -5", dict(GOLD=.05, CASH=-.05)),
                     ("D oro 25, Tsy -5, liq. -5", dict(GOLD=.10, US10Y=-.05, CASH=-.05)), ("E Tsy -5 in liquidita'", dict(US10Y=-.05, CASH=.05))],
        "aggressivo": [("0 attuale (oro 15, Tsy 5)", {}), ("A oro 10, Tsy 10", dict(GOLD=-.05, US10Y=.05)),
                       ("B oro 20, Tsy 0", dict(GOLD=.05, US10Y=-.05)), ("C oro 20, indici -5", dict(GOLD=.05, AZI=-.05)),
                       ("E Tsy 0, indici +5", dict(US10Y=-.05, AZI=.05))],
    }
    anni_tot = (len(g.date) - giorni[0]) / 252
    print(f"Periodo {g.date[giorni[0]]} - {g.date[-1]} ({anni_tot:.1f} anni). Misura: EURO, acquisto prudente, costi inclusi")
    f = lambda s: f"{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{(s['cagr'] / s['vol'] if s['vol'] else 0):6.3f}"
    rv = lambda s: s["cagr"] / s["vol"] if s["vol"] else 0
    for pid, lista in prove.items():
        print(f"\n=== {pid.upper()}")
        print(f"{'':32}{'STUDIO 2006-2015':^25}|{'FUORI CAMPIONE 2016+':^25}| crisi 2008  2020  2022")
        print(f"{'':32}" + ("  CAGR   Vol  MaxDD  R/V|" * 2))
        rif = None
        for nome, d in lista:
            pr = var(prof[pid], **d)
            c, _ = R.simula(g, piano(pr, g, giorni), giorni[0], fx, te)
            st, oo = R.misura(c)
            cr = "  ".join(f"{F.dd_periodo(c, d0, d1):5.1f}" for _, d0, d1 in CRISI)
            esito = ""
            if rif is None:
                rif = (st, oo)
            else:
                ok = (rv(oo) > rv(rif[1]) and oo["maxdd"] >= rif[1]["maxdd"] - 1 and rv(st) >= rv(rif[0]) - 0.05
                      and oo["cagr"] >= rif[1]["cagr"] * 0.9)
                esito = "  ENTRA" if ok else "  scartata"
            print(f"{nome:32}{f(st)}|{f(oo)}| {cr}{esito}")


if __name__ == "__main__":
    main()

# -*- coding: utf-8 -*-
"""
studio_pausa_treasury.py - LA PARTE IN PAUSA NEL TREASURY INVECE CHE IN LIQUIDITA'? (Ya, 06/12/2026). Solo studio.
DATO DI PARTENZA (studi/risultati_profilo_rischio.txt): liquidita' media 40% / 32% / 22%: il filtro di trend mette in
  liquidita' (tasso BCE) il peso dei mercati sotto la media a 200 giorni.
VARIANTI (regole fissate PRIMA di guardare i numeri):
  0   Attuale (sito v9.263)
  T1  meta' della parte IN PAUSA va nel Treasury 10 anni coperto, meta' resta in liquidita'
  T2  tutta la parte in pausa nel Treasury coperto
  (la liquidita' di BASE del profilo, quella prevista dai pesi, non si tocca)
MISURA E REGOLA: euro, Treasury coperti (come il sito), costi 0,10%; studio 2006-2015, fuori campione dal 2016; entra
  solo se fuori campione migliora rendimento/volatilita', drawdown non peggiore di oltre 1 punto, studio non peggiore
  di oltre 0,05, rendimento fuori campione almeno il 90% di quello attuale. Anche il 2022 (Treasury -15%: il caso
  peggiore per questa idea) e il 2008 (Treasury +20%).
USO: python studi/studio_pausa_treasury.py <cartella storico> <satellite.json>
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import portafogli as P          # noqa: E402
import studio_aggressivo_difesa as A            # noqa: E402
import studio_freno_volatilita as F             # noqa: E402


def main():
    cartella, satf = sys.argv[1], sys.argv[2]
    px = P.prezzi(scarica=None, cartella=cartella)
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    fx, te = P.cambio_eur(cartella), P.tassi_eur(cartella)
    ih = P.ief_coperto(px["IEF"], fx, te, P.tassi_usa(cartella))
    if ih:
        px["IEF_H"] = ih
    g = P.Griglia(px)
    giorni = P.date_ribilancio(g)
    P.CRESCITA_CALO.clear()
    P.CRESCITA_CALO.update(P.fasi_crescita(cartella))
    sost = P._coperti(g, fx, {"AZ": "SPY"})
    rv = lambda s: s["cagr"] / s["vol"] if s["vol"] else 0
    f = lambda s: f"{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{rv(s):6.3f}"
    for prof in P.PROFILI:
        base_cash = prof["base"].get("CASH", 0) * (1 - prof.get("az", 0))
        print(f"\n=== {prof['nome']} (liquidita' di base {base_cash * 100:.0f}%) ===")
        print(f"{'':24}{'STUDIO 2006-2015':^25}|{'FUORI CAMPIONE 2016+':^25}| crisi 2008  2020  2022 | anno 2008 2022 | liq. media")
        rif = None
        for nome, quota in (("0 attuale", 0), ("T1 meta' nel Treasury", 0.5), ("T2 tutta nel Treasury", 1.0)):
            piani, prec, liq = {}, None, []
            for i in giorni:
                pesi, _, _ = P.scegli(prof, g, i, {})
                pausa = max(0.0, pesi.get("CASH", 0) - base_cash)
                if quota and pausa > 0.005:
                    pesi = dict(pesi)
                    pesi["CASH"] -= pausa * quota
                    pesi["US10Y"] = pesi.get("US10Y", 0) + pausa * quota
                liq.append(pesi.get("CASH", 0))
                ins = frozenset(k for k in pesi if k != "CASH")
                if prof.get("difesa_calo") and P.CRESCITA_CALO.get(P._mese_meno(g.date[i][:7], 1)):
                    ins = ins | {"_difesa"}
                diverso = prec is not None and quota and any(abs(pesi.get(k, 0) - piani[max(piani)].get(k, 0)) > 0.01 for k in ("US10Y", "CASH"))
                if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI or diverso:
                    piani[i] = pesi
                prec = ins
            c = P.simula_prudente(g, piani, giorni[0], sostituisci=sost, fx=fx, tassi=te)
            st, oo = P.statistiche(P._tagli(c, al="2015-12-31")), P.statistiche(P._tagli(c, dal=P.OOS_DAL))
            cr = "  ".join(f"{F.dd_periodo(c, d0, d1):5.1f}" for _, d0, d1 in A.CRISI)
            pa = A.per_anno(c)
            esito = ""
            if rif is None:
                rif = (st, oo)
            else:
                ok = (rv(oo) > rv(rif[1]) and oo["maxdd"] >= rif[1]["maxdd"] - 1 and rv(st) >= rv(rif[0]) - 0.05
                      and oo["cagr"] >= rif[1]["cagr"] * 0.9)
                esito = "  ENTRA" if ok else "  scartata"
            print(f"{nome:24}{f(st)}|{f(oo)}| {cr} | {pa['2008'][0]:5.1f} {pa['2022'][0]:5.1f} | {100 * sum(liq) / len(liq):5.0f}%{esito}")


if __name__ == "__main__":
    main()

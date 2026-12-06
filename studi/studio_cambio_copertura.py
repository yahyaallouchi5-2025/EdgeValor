# -*- coding: utf-8 -*-
"""
studio_cambio_copertura.py - EURO SENZA COPERTURA, DOLLARI O EURO COPERTO? (Ya, 06/12/2026). Solo studio.

DOMANDA DI YA: "hai calcolato i rendimenti in euro con il tasso BCE? Quando conviene comprare in euro o in dollari, o
coprire il cambio senza subire le variazioni tra euro e dollaro?"
RISPOSTA DEL SITO OGGI: tutti i numeri sono in EURO SENZA COPERTURA (ETF in euro su mercati USA: il cambio EUR/USD
entra nel risultato) con la liquidita' al tasso BCE sui depositi (FRED ECBDFR). Qui si confrontano tre misure dello
STESSO portafoglio (stesse rotazioni del sito, difesa v9.263 inclusa):
  A  EURO SENZA COPERTURA: come il sito (prezzi in dollari convertiti al cambio del giorno, FRED DEXUSEU)
  B  DOLLARI: chi investe in dollari, liquidita' al tasso dei titoli USA a 3 mesi (FRED DTB3)
  C  EURO CON COPERTURA DEL CAMBIO: rendimento in dollari dei mercati + differenza tra tasso BCE e tasso USA a 3 mesi
     (il costo/guadagno della copertura con contratti a termine, come fanno gli ETF "EUR Hedged"); liquidita' al
     tasso BCE. Nessun costo extra della copertura (negli ETF reali circa 0,1-0,2% l'anno in piu').
USO: python studi/studio_cambio_copertura.py <cartella storico> <satellite.json>
"""
import csv
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import portafogli as P          # noqa: E402
import studio_aggressivo_difesa as A            # noqa: E402


def fred(cartella, nome):
    out = {}
    with open(os.path.join(cartella, nome), encoding="utf-8") as fh:
        for r in csv.reader(fh):
            try:
                out[r[0][:10]] = float(r[-1])
            except (ValueError, IndexError):
                continue
    return out


def simula(g, piani, dal_i, fx, t_cash, carry=None):
    """Curva del portafoglio. fx: {data: USD per 1 EUR} o None (in dollari); t_cash: {data: tasso % della liquidita'};
    carry: None o (t_eur, t_usd) per la copertura: i mercati rendono in dollari + (t_eur - t_usd) al giorno."""
    def serie(m):
        out, u = [], None
        for d in g.date:
            u = m.get(d, u) if m else None
            out.append(u)
        return out
    cam, tc = serie(fx), serie(t_cash)
    te, tu = (serie(carry[0]), serie(carry[1])) if carry else (None, None)
    tick = lambda k: P._ticker("SPY" if k == "AZ" else k)
    valore, curva, quote = 100.0, [], {}
    for i in range(dal_i, len(g.date)):
        if quote:
            f = cam[i - 1] / cam[i] if fx and cam[i] and cam[i - 1] else 1.0
            gg = (date.fromisoformat(g.date[i]) - date.fromisoformat(g.date[i - 1])).days
            rc = (1 + (tc[i] or 0) / 100) ** (gg / 365) - 1
            ch = ((1 + ((te[i] or 0) - (tu[i] or 0)) / 100) ** (gg / 365) - 1) if carry else 0.0
            quote = {k: v * (1 + rc) if k == "CASH" else v * (1 + g.rend(tick(k), i) + ch) * f for k, v in quote.items()}
            valore = sum(quote.values())
        if i in piani:
            valore, quote = P._ribilancia(valore, quote, piani[i])
        curva.append((g.date[i], valore))
    return curva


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
    print(f"Periodo {g.date[giorni[0]]} - {g.date[-1]}. Stesse rotazioni del sito (difesa v9.263 inclusa), costi 0,10%.")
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
        cA = simula(g, out, giorni[0], fx, ecb)
        cB = simula(g, out, giorni[0], None, us)
        cC = simula(g, out, giorni[0], None, ecb, carry=(ecb, us))
        print(f"\n=== {prof['nome']} ===")
        print(f"{'':28}{'TUTTO 2006-oggi':^22}|{'FUORI CAMPIONE 2016+':^22}")
        print(f"{'':28}" + ("  CAGR   Vol  MaxDD |" * 2))
        for nome, c in (("A euro senza copertura", cA), ("B dollari", cB), ("C euro coperto", cC)):
            t, o = P.statistiche(c), P.statistiche(P._tagli(c, dal=P.OOS_DAL))
            print(f"{nome:28}{t['cagr']:6.1f}{t['vol']:6.1f}{t['maxdd']:7.1f} |{o['cagr']:6.1f}{o['vol']:6.1f}{o['maxdd']:7.1f} |")
        pa, pb, pc = A.per_anno(cA), A.per_anno(cB), A.per_anno(cC)
        if prof["id"] == "aggressivo" or prof["id"] == "conservativo":
            print(f"{'anno':6}{'A euro':>14}{'B dollari':>14}{'C coperto':>14}{'EUR/USD':>9}{'costo cop.':>11}")
            for a in sorted(pa):
                fa = [v for d, v in sorted(fx.items()) if d[:4] == a]
                fp = [v for d, v in sorted(fx.items()) if d[:4] == str(int(a) - 1)]
                eu = (fa[-1] / (fp[-1] if fp else fa[0]) - 1) * 100 if fa else 0
                dif = [ecb.get(d, None) for d in g.date if d[:4] == a]
                du = [us.get(d, None) for d in g.date if d[:4] == a]
                de = sum(x for x in dif if x is not None) / max(1, len([x for x in dif if x is not None]))
                dd = sum(x for x in du if x is not None) / max(1, len([x for x in du if x is not None]))
                print(f"{a:6}{pa[a][0]:7.1f}/{pa[a][1]:6.1f}{pb[a][0]:7.1f}/{pb[a][1]:6.1f}{pc[a][0]:7.1f}/{pc[a][1]:6.1f}{eu:+9.1f}{de - dd:+11.2f}")


if __name__ == "__main__":
    main()

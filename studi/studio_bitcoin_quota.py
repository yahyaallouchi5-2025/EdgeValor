# -*- coding: utf-8 -*-
"""
studio_bitcoin_quota.py - QUANTO BITCOIN NELL'AGGRESSIVO? (Ya, 01/01/2027: "non deve superare il 5% dell'esposizione presente... l'esposizione deve
essere irrisoria, cosi' non e' impattante sul profilo e si potrebbe gestire tenendo la posizione"). Solo studio: i portafogli NON cambiano.

OGGI  la base e' 5% (4,2% con il 15% di azioni scelte); si ribilancia ogni trimestre o quando cambia l'insieme dei mercati, quindi la quota puo' crescere.
PROVE (fissate prima di guardare i numeri): tetto vero al 5% controllato ogni giorno; quote 0, 1, 2, 3, 5%; con il filtro di trend (oggi) e sempre tenuto (hold).
      I punti tolti al Bitcoin vanno agli altri mercati della base in proporzione.
MISURA quella del sito: euro, acquisto prudente, costi 0,10%, azioni scelte = S&P 500. 2006-2015 e fuori campione dal 2016, diviso in due meta'.
USO   python studi/studio_bitcoin_quota.py <cartella storico>
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from datetime import date                       # noqa: E402

from cot_radar import portafogli as P           # noqa: E402


def profilo(q):
    """L'Aggressivo con quota q di Bitcoin (sulla base), il resto in proporzione."""
    a = dict([p for p in P.PROFILI if p["id"] == "aggressivo"][0])
    b = dict(a["base"])
    altri = {k: w for k, w in b.items() if k != "BTC"}
    f = (1 - q) / sum(altri.values())
    a["_mia"] = True
    a["base"] = {**{k: w * f for k, w in altri.items()}, **({"BTC": q} if q else {})}
    return a


P.TETTO = {}                          # lo studio misura da se' con e senza tetto: quello del motore (v9.802) resta spento
VERA = P.base_di
P.base_di = lambda prof, giorno: prof["base"] if prof.get("_mia") else VERA(prof, giorno)      # la base dello studio vale per tutta la storia


def piani(prof, g, giorni, hold):
    out, prec = {}, None
    for i in giorni:
        pesi, _, _ = P.scegli(prof, g, i, {})
        q = prof["base"].get("BTC", 0) * (1 - (prof.get("az", 0) if prof.get("az") else 0))
        if hold and q and "BTC" not in pesi and len([x for x in g.date[:i] if x >= "2010-07-17"]) > P.MIN_STORIA:
            pesi = dict(pesi)                        # sempre tenuto: la quota in pausa torna in Bitcoin
            pesi["BTC"], pesi["CASH"] = q, max(0.0, pesi.get("CASH", 0) - q)
        ins = frozenset(k for k in pesi if k != "CASH")
        if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI:
            out[i] = pesi
        prec = ins
    return out


def simula(g, pi, i0, fx, te, tetto=None):
    """simula_prudente + peso del Bitcoin giorno per giorno e, con tetto, vendita dell'eccesso appena lo supera (si torna all'obiettivo)."""
    sost = P._coperti(g, fx, {"AZ": "SPY"})
    cam, tas, uf, ut = [], [], None, 0.0
    for d in g.date:
        uf, ut = fx.get(d, uf), te.get(d, ut)
        cam.append(uf); tas.append(ut)
    val, curva, q, peso, ob, vend = 100.0, [], {}, [], 0, 0
    for i in range(i0, len(g.date)):
        if q:
            f = cam[i - 1] / cam[i] if cam[i] and cam[i - 1] else 1.0
            gg = (date.fromisoformat(g.date[i]) - date.fromisoformat(g.date[i - 1])).days
            rc = (1 + P.tasso_liquidita(tas[i]) / 100) ** (gg / 365) - 1
            q = {k: v * (1 + rc) if k == "CASH" else v * (1 + g.rend(P._ticker(sost.get(k, k)), i)) * f for k, v in q.items()}
            val = sum(q.values())
        if i in pi:
            val, q = P._ribilancia(val, q, pi[i])
            ob = pi[i].get("BTC", 0)
        elif tetto and q.get("BTC", 0) / val > tetto:
            ecc = q["BTC"] - ob * val
            val -= 2 * P.COSTO * ecc
            resto = sum(v for k, v in q.items() if k != "BTC")
            q = {k: (v if k != "BTC" else v - ecc) * 1.0 + (0 if k == "BTC" else ecc * v / resto) for k, v in q.items()}
            s = sum(q.values()); q = {k: v * val / s for k, v in q.items()}
            vend += 1
        peso.append(q.get("BTC", 0) / val)
        curva.append((g.date[i], val))
    return curva, peso, vend


def mis(c, a, b):
    v = [x for x in c if a <= x[0] <= b]
    return P.statistiche([(d, y / v[0][1] * 100) for d, y in v])


def main():
    cart = sys.argv[1]
    px = P.prezzi(scarica=None, cartella=cart)
    P.CRESCITA_CALO.update(P.fasi_crescita(cart))
    P.INFL_SALE.update(P.fasi_inflazione(cart))
    px["SAT"] = list(px["SPY"])                      # azioni scelte = S&P 500, come nei numeri prudenti del sito
    fx, te = P.cambio_eur(cart), P.tassi_eur(cart)
    g = P.Griglia(px)
    gi = P.date_ribilancio(g)
    print("dati", g.date[gi[0]], g.date[-1], "Bitcoin dal", next((d for d, _ in px["BTC-USD"]), None))
    print(f"{'':34}{'intero periodo':^22}|{'fuori campione 2016+':^24}| 2016-2020 | 2021-2026 | peso Bitcoin medio  max | se fa -90% dal peso max | vendite/anno")
    for nome, q, hold, t in (("oggi (5%, filtro, trimestre)", .05, 0, None), ("5% con tetto vero al 5%", .05, 0, .05), ("3% filtro", .03, 0, None), ("3% filtro, tetto 5%", .03, 0, .05),
                             ("2% filtro", .02, 0, None), ("1% filtro", .01, 0, None), ("senza Bitcoin", 0, 0, None),
                             ("5% hold, tetto 5%", .05, 1, .05), ("3% hold, tetto 5%", .03, 1, .05), ("2% hold, tetto 3%", .02, 1, .03), ("1% hold, tetto 2%", .01, 1, .02)):
        pr = profilo(q)
        c, w, v = simula(g, piani(pr, g, gi, hold), gi[0], fx, te, t)
        T, O, A, B = mis(c, "2006", "2099"), mis(c, "2016", "2099"), mis(c, "2016", "2020-12-31"), mis(c, "2021", "2099")
        ww = [x for (d, _), x in zip(c, w) if d >= "2016"]
        f = lambda s: f"{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}"
        print(f"{nome:34}{f(T):22}|{f(O)} {O['cagr']/O['vol']:5.2f} | {A['cagr']:4.1f}{A['maxdd']:6.1f} |{B['cagr']:5.1f}{B['maxdd']:6.1f} | {100*sum(ww)/len(ww):5.1f} {100*max(w):6.1f} (dal 2016 {100*max(ww):.1f}) | {-90*max(ww):6.1f} | {v/21:.1f}")


if __name__ == "__main__":
    main()

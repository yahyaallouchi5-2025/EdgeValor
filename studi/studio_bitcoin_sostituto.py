# -*- coding: utf-8 -*-
"""
studio_bitcoin_sostituto.py - AL POSTO DEL BITCOIN? (Ya, 01/01/2027: "non c'e' la possibilita' di aggiungere un altro mercato solido... correlazioni, peso,
volatilita'"). Il 5% del Bitcoin va a un altro mercato, stesse regole dell'Aggressivo (filtro di trend, ribilanciamenti, costi, euro). Solo studio.
Si sceglie guardando SOLO il 2006-2015 e si giudica dal 2016: chi prova 18 mercati ne trova sempre uno bello nel periodo in cui lo cerca.
USO python studi/studio_bitcoin_sostituto.py <cartella storico>
"""
import csv
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio_bitcoin_quota as Q          # noqa: E402

P = Q.P
CAND = {"Argento": "SLV", "Platino": "PPLT", "Oro in piu'": "GLD", "Treasury 30 anni": "TLT", "Treasury 10 anni in piu'": "IEF", "Liquidita'": None, "S&P 500 in piu'": "SPY", "Nasdaq in piu'": "QQQ",
        "Small cap USA": "IWM", "Farmaceutici USA": "XLV", "Servizi pubblici USA": "XLU", "Consumi di base USA": "XLP", "Energia USA": "XLE", "Industria USA": "XLI", "Finanza USA": "XLF",
        "India": "INDA", "Taiwan": "EWT", "Giappone": "EWJ", "Svizzera": "EWL", "Gas naturale": "UNG"}


def main():
    cart = sys.argv[1]
    px = P.prezzi(scarica=None, cartella=cart)
    P.CRESCITA_CALO.update(P.fasi_crescita(cart)); P.INFL_SALE.update(P.fasi_inflazione(cart))
    px["SAT"] = list(px["SPY"])
    for t in CAND.values():
        if t and t not in px:
            px[t] = [(r[0], float(r[1])) for r in csv.reader(open(os.path.join(cart, "yahoo", t + ".csv"))) if r and r[0][:1].isdigit() and r[1]]
    fx, te = P.cambio_eur(cart), P.tassi_eur(cart)
    g = P.Griglia(px); gi = P.date_ribilancio(g)

    def rend(c, a, b):
        v = [x for x in c if a <= x[0] <= b]
        s = [v[i][1] / v[i - 5][1] - 1 for i in range(5, len(v), 5)]                    # settimane
        return s

    def corr(x, y):
        n = min(len(x), len(y)); x, y = x[-n:], y[-n:]; mx, my = sum(x) / n, sum(y) / n
        return sum((a - mx) * (b - my) for a, b in zip(x, y)) / math.sqrt(sum((a - mx) ** 2 for a in x) * sum((b - my) ** 2 for b in y))

    senza = Q.simula(g, Q.piani(Q.profilo(0), g, gi, 0), gi[0], fx, te)[0]
    def solo(t):
        uf, out = None, []
        for i in range(gi[0], len(g.date)):
            uf = fx.get(g.date[i], uf); p = g.p[t][i] if t in g.p else None
            if p and uf: out.append((g.date[i], p / uf))
        return out
    R = []
    casi = [("senza (ripartito sugli altri)", "0", 0, None), ("Bitcoin 5% oggi", "BTC", 0, None), ("Bitcoin 5% hold con tetto", "BTC", 1, .05)] + [(k, t, 0, None) for k, t in CAND.items()]
    for nome, t, hold, tetto in casi:
        if t == "0": pr = Q.profilo(0)
        elif t == "BTC": pr = Q.profilo(.05)
        else:
            pr = Q.profilo(0); b = {k: w * .95 for k, w in pr["base"].items()}
            k = next((k for k, u in P.TUTTI.items() if u[1] == t and k != "AZ"), None) if t else "CASH"
            if k is None:
                k = "X_" + t; P.TUTTI[k] = (k, t, nome, nome, "azioni")
            b[k] = b.get(k, 0) + .05; pr["base"] = b
        c, w, _ = Q.simula(g, Q.piani(pr, g, gi, hold), gi[0], fx, te, tetto)
        S, O, A, B = Q.mis(c, "2006", "2015-12-31"), Q.mis(c, "2016", "2099"), Q.mis(c, "2016", "2020-12-31"), Q.mis(c, "2021", "2099")
        tk = {"BTC": "BTC-USD", "0": None}.get(t, t); s = solo(tk) if tk else None
        co = corr(rend(s, "2016", "2099"), rend([x for x in senza if x[0] in {d for d, _ in s}], "2016", "2099")) if s and tk != "BTC-USD" else corr(rend(solo("BTC-USD"), "2016", "2099"), rend(senza, "2016", "2099")) if s else None
        vo = P.statistiche([(d, v) for d, v in s if d >= "2016"])["vol"] if s else None
        R.append((nome, S, O, A, B, co, vo))
    b0 = R[0]
    print(f"{'':32}{'2006-2015 (scelta)':^24}|{'dal 2016 (giudizio)':^26}|2016-20|2021-26| correlazione  volatilita'")
    for nome, S, O, A, B, co, vo in R:
        print(f"{nome:32}{S['cagr']:6.1f}{S['maxdd']:7.1f} r/v {S['cagr']/S['vol']:.2f} |{O['cagr']:6.1f}{O['maxdd']:7.1f} r/v {O['cagr']/O['vol']:.2f} ({O['cagr']-b0[2]['cagr']:+.1f})|{A['cagr']:6.1f} |{B['cagr']:6.1f} | {'' if co is None else '%.2f' % co:>6}  {'' if vo is None else '%.0f%%' % vo:>6}")


if __name__ == "__main__":
    main()

# -*- coding: utf-8 -*-
"""
studio_sp500_regime.py - TOGLIERE S&P 500 E NASDAQ QUANDO L'ECONOMIA USA E' DEBOLE? (Ya, 06/12/2026). Solo studio.

DOMANDA DI YA: "quando all'economia USA capita una fase brutta, l'inflazione o un colpo alle 7 magnifiche, l'S&P 500
non dobbiamo averlo; se l'America e' debole possiamo puntare su Europa, Giappone, Cina, Australia".
I portafogli hanno gia' le altre economie con gli ETF: MSCI EAFE (Europa, Giappone, Australia) e MSCI Emergenti
(Cina, India, Taiwan...). Qui si sposta SOLO la quota USA (S&P 500 + Nasdaq-100, dove pesano le 7 magnifiche).

VARIANTI (regole fissate PRIMA di guardare i numeri; dati macro con 2 mesi di ritardo, come gli studi precedenti):
  0   Attuale (cot_radar/portafogli.py senza la difesa v9.263)
  S1  CRESCITA USA IN CALO (produzione industriale): quota USA -> Treasury 10 anni
  S2  STAGFLAZIONE (crescita in calo E inflazione in aumento): quota USA -> liquidita'
  S3  INFLAZIONE USA IN AUMENTO (prezzi al consumo, variazione annua sopra quella di 3 mesi prima): quota USA -> liquidita'
  S4  7 MAGNIFICHE / TECNOLOGIA DEBOLE: Nasdaq-100 / S&P 500 sotto la sua media a 200 giorni -> quota USA a meta',
      l'altra meta' in liquidita'
  S5  AMERICA DEBOLE -> RESTO DEL MONDO: con la crescita USA in calo la quota USA va per meta' su EAFE e per meta'
      sugli Emergenti, se sono sopra la media a 200 giorni (altrimenti liquidita')
  S6  FORZA RELATIVA: se negli ultimi 6 mesi EAFE ha reso piu' dell'S&P 500, la quota USA va per meta' su EAFE
      (sopra la media a 200 giorni) e per meta' resta; nessun dato macro
MISURA: quella del sito (euro, liquidita' al tasso BCE, acquisto prudente, azioni scelte = S&P 500, costi 0,10%).
  Studio 2006-2015, FUORI CAMPIONE dal 2016, crisi 2008/2020/2022, 2026 e mesi con la regola accesa.
REGOLA DI SCELTA (come gli studi del 07/11, 13/11, 26/11 e 06/12): entra solo se FUORI CAMPIONE migliora
  rendimento/volatilita' E non peggiora il drawdown massimo di oltre 1 punto, E nello STUDIO il rapporto non scende
  di oltre 0,05, E il rendimento fuori campione resta almeno il 90% di quello attuale.
USO: python studi/studio_sp500_regime.py <cartella storico> <satellite.json>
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
import studio_aggressivo_difesa as A            # noqa: E402

USA = ("SP500", "NASDAQ")


def togli_usa(pesi, dove, frazione=1.0):
    """Sposta 'frazione' della quota USA tenuta verso {chiave: parte} (somma 1)."""
    q = sum(pesi.get(k, 0) for k in USA) * frazione
    if q <= 0:
        return pesi
    out = dict(pesi)
    for k in USA:
        if k in out:
            out[k] = out[k] * (1 - frazione)
    for k, parte in dove.items():
        out[k] = out.get(k, 0) + q * parte
    return out


def sopra_media(g, k, i):
    col = g.p.get(P._ticker(k)) or []
    f = [v for v in col[max(0, i - P.SMA):i] if v is not None]
    return bool(f) and len(f) >= P.SMA * 0.9 and col[i - 1] is not None and col[i - 1] > sum(f) / len(f)


def main():
    cartella, satf = sys.argv[1], sys.argv[2]
    px = P.prezzi(scarica=None, cartella=cartella)
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    fx, te = P.cambio_eur(cartella), P.tassi_eur(cartella)
    g = P.Griglia(px)
    giorni = P.date_ribilancio(g)
    P.CRESCITA_CALO.clear()                                    # confronto con il modello SENZA la difesa v9.263
    ind, cpi = M.fine_mese(M.leggi("INDPRO.csv", cartella)), M.fine_mese(M.leggi("CPIAUCSL.csv", cartella))

    def dir_(serie, i):
        ym = M.mesi_prima(g.date[i][:7], 1)
        a, b = M.annua(serie, M.mesi_prima(ym, 2)), M.annua(serie, M.mesi_prima(ym, 5))
        return None if a is None or b is None else a > b        # True = in aumento

    qqq, spy = g.p.get("QQQ") or [], g.p.get("SPY") or []

    def tech_debole(i):
        r = [qqq[j] / spy[j] for j in range(max(0, i - P.SMA), i) if qqq[j] and spy[j]]
        return len(r) >= P.SMA * 0.9 and r[-1] < sum(r) / len(r)

    efa = g.p.get("EFA") or []

    def eafe_piu_forte(i):
        a, b = i - 1, i - 127
        if b < 0 or not all((efa[a], efa[b], spy[a], spy[b])):
            return False
        return efa[a] / efa[b] > spy[a] / spy[b]

    accesa = {}

    def conta(nome, on):
        accesa.setdefault(nome, [0, 0])
        accesa[nome][0] += bool(on)
        accesa[nome][1] += 1
        return on

    def s1(p, g_, i):
        return togli_usa(p, {"US10Y": 1}) if conta("S1", dir_(ind, i) is False) else p

    def s2(p, g_, i):
        return togli_usa(p, {"CASH": 1}) if conta("S2", dir_(ind, i) is False and dir_(cpi, i) is True) else p

    def s3(p, g_, i):
        return togli_usa(p, {"CASH": 1}) if conta("S3", dir_(cpi, i) is True) else p

    def s4(p, g_, i):
        return togli_usa(p, {"CASH": 1}, 0.5) if conta("S4", tech_debole(i)) else p

    def fuori(i):
        dest = {k: 0.5 for k in ("EAFE", "EM") if sopra_media(g, k, i)}
        dest["CASH"] = 1 - sum(dest.values())
        return {k: v for k, v in dest.items() if v > 0}

    def s5(p, g_, i):
        return togli_usa(p, fuori(i)) if conta("S5", dir_(ind, i) is False) else p

    def s6(p, g_, i):
        on = conta("S6", eafe_piu_forte(i))
        return togli_usa(p, {"EAFE" if sopra_media(g, "EAFE", i) else "CASH": 1}, 0.5) if on else p

    prove = [("0 attuale", None), ("S1 crescita in calo -> Tsy", s1), ("S2 stagflazione -> liq.", s2),
             ("S3 inflazione su -> liq.", s3), ("S4 tecnologia debole -> 1/2", s4),
             ("S5 USA debole -> EAFE/Emerg.", s5), ("S6 EAFE piu' forte -> 1/2", s6)]
    anni = (len(g.date) - giorni[0]) / 252
    print(f"Periodo {g.date[giorni[0]]} - {g.date[-1]} ({anni:.1f} anni). Misura: EURO, acquisto prudente, AZ = S&P 500")
    f = lambda s: f"{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{(s['cagr'] / s['vol'] if s['vol'] else 0):6.3f}"
    rv = lambda s: s["cagr"] / s["vol"] if s["vol"] else 0
    for prof in P.PROFILI:
        print(f"\n=== {prof['nome']} ===")
        print(f"{'':31}{'STUDIO 2006-2015':^25}|{'FUORI CAMPIONE 2016+':^25}| crisi 2008  2020  2022 | 2026 r / dd")
        print(f"{'':31}" + ("  CAGR   Vol  MaxDD  R/V|" * 2))
        rif = None
        for nome, tr in prove:
            accesa.clear()
            c, _ = R.simula(g, A.piano(prof, g, giorni, tr), giorni[0], fx, te)
            st, oo = R.misura(c)
            cr = "  ".join(f"{F.dd_periodo(c, d0, d1):5.1f}" for _, d0, d1 in A.CRISI)
            u = A.ultimi12(c)
            esito = ""
            if rif is None:
                rif = (st, oo)
            else:
                ok = (rv(oo) > rv(rif[1]) and oo["maxdd"] >= rif[1]["maxdd"] - 1 and rv(st) >= rv(rif[0]) - 0.05
                      and oo["cagr"] >= rif[1]["cagr"] * 0.9)
                esito = "  ENTRA" if ok else "  scartata"
            q = next(iter(accesa.values()), None)
            on = f" [accesa {100 * q[0] / q[1]:.0f}% dei mesi]" if q else ""
            print(f"{nome:31}{f(st)}|{f(oo)}| {cr} | {u[0]:5.1f} {u[1]:6.1f}{esito}{on}")


if __name__ == "__main__":
    main()

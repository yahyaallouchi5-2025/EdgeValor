# -*- coding: utf-8 -*-
"""
studio_giudizio.py - GIUDIZIO UNICO A 3 MESI SUI SINGOLI TITOLI USA (Ya, 11/12/2026). Solo studio: il sito non cambia.

DOMANDA DI YA: "Apro un'azienda e vedo una valanga di dati (trend, cassa, utili, stagionalita'...). Non capisco se si
  contraddicono e a quali dare piu' peso. Voglio una valutazione unica: e' interessante o no tenerla per un trimestre?"

COSA SI MISURA
  Per ogni dato che il terminale mostra (o puo' mostrare) si misura, mese per mese, come sono andati i 3 MESI DOPO:
    - quante volte il titolo e' salito (positivi);
    - quanto ha fatto in piu' o in meno dell'S&P 500 (media pulita e mediana);
    - quante volte ha perso il 15% o piu' (perdite pesanti).
  Poi si costruisce un punteggio con i SOLI dati che funzionano nel primo periodo e lo si prova sul secondo periodo,
  che il punteggio non ha mai visto (fuori campione).

DATI (senza bias di sopravvivenza): prezzi mensili rettificati di ~20.000 azioni USA quotate E uscite dalla borsa
  (cartella "delistate", EODHD); S&P 500 = SPY; bilanci annuali SEC dal 2009, usati solo dopo la data di deposito.

REGOLE (fissate PRIMA di guardare i risultati)
  - ogni mese, universo = le 1.000 azioni piu' scambiate dei 12 mesi prima (prezzo almeno 1 dollaro);
  - risultato = rendimento del titolo nei 3 mesi dopo; "oltre il mercato" = meno il rendimento di SPY negli stessi mesi;
  - titolo uscito dalla borsa prima dei 3 mesi: ultimo prezzo disponibile (limite dichiarato);
  - due periodi: A = 2010-06 -> 2017-12 (si scelgono i dati), B = 2018-01 -> ultimo mese utile (si verifica);
  - un dato ENTRA nel punteggio solo se nel periodo A il gruppo "buono" batte il gruppo "cattivo" di almeno 1 punto
    percentuale oltre il mercato a 3 mesi E con piu' positivi; il segno deve poi reggere nel periodo B (si stampa);
  - i mesi si sovrappongono (finestre di 3 mesi ogni mese): le medie sono corrette, la significativita' e' minore di
    quanto suggerisce il numero dei casi. Per questo si chiede lo stesso segno in due periodi separati.

DATI PROVATI
  trend (prezzo e media a 10 mesi), forza a 12 mesi (senza l'ultimo), forza a 6 mesi, ultimo mese, forte calo (-60% dal
  massimo dei 24 mesi), euforia (+100% oltre il mercato in 24 mesi), volatilita', stagionalita' dei 3 mesi in arrivo,
  mercato (SPY sopra/sotto la media a 10 mesi), cassa libera, utile, ROE, crescita dei ricavi, nuove azioni emesse.
  NON provata: concentrazione dei clienti (non abbiamo lo storico).

USO: python studi/studio_giudizio.py <cartella delistate> <cartella bilanci SEC> <cartella storico>
"""
import json
import os
import statistics as st
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import satellite as S          # noqa: E402
import studio_onesto as O                      # noqa: E402
import studio_buffett as BF                    # noqa: E402

O.TOP = 1000
PER_A = ("2010-06", "2017-12")
PER_B = ("2018-01", "2099-12")
ORIZ = 3                                       # mesi di tenuta
PERDITA = -0.15                                # "perdita pesante" a 3 mesi
SPREAD_MIN = 0.01                              # 1 punto oltre il mercato tra gruppo buono e cattivo per entrare


def dopo(x, t, k):
    """Prezzo a t+k; se il titolo e' uscito prima, l'ultimo disponibile."""
    for j in range(k, 0, -1):
        p = x.p.get(t + j)
        if p:
            return p
    return None


def media(x, t, n):
    v = [x.p.get(t - j) for j in range(n)]
    return None if None in v else sum(v) / n


def vol(x, t, n=12):
    r = []
    for j in range(n):
        a, b = x.p.get(t - j), x.p.get(t - j - 1)
        if not (a and b):
            return None
        r.append(a / b - 1)
    return st.pstdev(r)


def stagione(x, t):
    """Quota di anni passati in cui i 3 mesi di calendario in arrivo sono stati positivi (almeno 8 anni). None se pochi."""
    su = n = 0
    for a in range(1, 21):
        p0, p1 = x.p.get(t - 12 * a), x.p.get(t - 12 * a + ORIZ)
        if p0 and p1:
            n += 1
            su += p1 > p0
    return su / n if n >= 8 else None


def terzili(vals):
    """{codice: 0 basso / 1 medio / 2 alto} sull'universo del mese."""
    o = sorted(vals, key=vals.get)
    n = len(o)
    return {c: (0 if i < n / 3 else 2 if i >= 2 * n / 3 else 1) for i, c in enumerate(o)}


def pulita(v):
    v = sorted(v)
    k = int(len(v) * 0.05)
    v = v[k:len(v) - k] if len(v) > 40 else v
    return sum(v) / len(v) if v else float("nan")


def riga(nome, ev):
    if len(ev) < 200:
        return f"  {nome:<46} n={len(ev):>6}  (pochi casi)"
    r = [e["r"] for e in ev]
    x = [e["x"] for e in ev]
    return (f"  {nome:<46} n={len(ev):>6}  positivi {100 * sum(v > 0 for v in r) / len(r):5.1f}%  "
            f"oltre mercato {100 * pulita(x):+5.2f}% (mediana {100 * st.median(x):+5.2f}%)  "
            f"titolo {100 * pulita(r):+5.2f}%  perdite pesanti {100 * sum(v <= PERDITA for v in r) / len(r):4.1f}%")


def misura(ev):
    if len(ev) < 200:
        return None
    r = [e["r"] for e in ev]
    return {"n": len(ev), "pos": sum(v > 0 for v in r) / len(r), "x": pulita([e["x"] for e in ev]),
            "perd": sum(v <= PERDITA for v in r) / len(r)}


# dato -> [(etichetta, funzione(evento) -> bool, ruolo)]; ruolo: "+" = gruppo atteso buono, "-" = atteso cattivo, "" = altro
DATI = {
    "trend": [("prezzo sopra la media a 10 mesi, media in salita", lambda e: e["trend"] == 1, "+"),
              ("trend incerto", lambda e: e["trend"] == 0, ""),
              ("prezzo sotto la media a 10 mesi, media in discesa", lambda e: e["trend"] == -1, "-")],
    "forza12": [("forza a 12 mesi: terzo piu' forte", lambda e: e["m12"] == 2, "+"),
                ("forza a 12 mesi: terzo centrale", lambda e: e["m12"] == 1, ""),
                ("forza a 12 mesi: terzo piu' debole", lambda e: e["m12"] == 0, "-")],
    "forza6": [("forza a 6 mesi: terzo piu' forte", lambda e: e["m6"] == 2, "+"),
               ("forza a 6 mesi: terzo piu' debole", lambda e: e["m6"] == 0, "-")],
    "mese": [("ultimo mese: terzo piu' debole (rimbalzo?)", lambda e: e["m1"] == 0, "+"),
             ("ultimo mese: terzo piu' forte", lambda e: e["m1"] == 2, "-")],
    "calo": [("niente forte calo", lambda e: not e["calo"], "+"),
             ("forte calo: -60% dal massimo dei 24 mesi", lambda e: e["calo"], "-")],
    "euforia": [("niente euforia", lambda e: not e["euf"], "+"),
                ("euforia: +100% oltre il mercato in 24 mesi", lambda e: e["euf"], "-")],
    "vol": [("volatilita': terzo piu' calmo", lambda e: e["vol"] == 0, "+"),
            ("volatilita': terzo piu' agitato", lambda e: e["vol"] == 2, "-")],
    "stagione": [("stagionalita' dei 3 mesi: positiva 7 anni su 10 o piu'", lambda e: e["stag"] is not None and e["stag"] >= 0.7, "+"),
                 ("stagionalita' dei 3 mesi: positiva 4 anni su 10 o meno", lambda e: e["stag"] is not None and e["stag"] <= 0.4, "-")],
    "mercato": [("S&P 500 sopra la media a 10 mesi", lambda e: e["mkt"] == 1, "+"),
                ("S&P 500 sotto la media a 10 mesi", lambda e: e["mkt"] == 0, "-")],
    "cassa": [("cassa libera positiva", lambda e: e["fcf"] is not None and e["fcf"] > 0, "+"),
              ("cassa libera negativa", lambda e: e["fcf"] is not None and e["fcf"] <= 0, "-")],
    "utile": [("utile annuo positivo", lambda e: e["utile"] is not None and e["utile"] > 0, "+"),
              ("utile annuo negativo", lambda e: e["utile"] is not None and e["utile"] <= 0, "-")],
    "roe": [("ROE oltre il 15%", lambda e: e["roe"] is not None and e["roe"] > 0.15, "+"),
            ("ROE sotto il 5% (o negativo)", lambda e: e["roe"] is not None and e["roe"] < 0.05, "-")],
    "ricavi": [("ricavi in crescita oltre il 10%", lambda e: e["cr"] is not None and e["cr"] > 0.10, "+"),
               ("ricavi in calo", lambda e: e["cr"] is not None and e["cr"] < 0, "-")],
    "azioni": [("azioni in circolazione in calo (riacquisti)", lambda e: e["va"] is not None and e["va"] < -0.01, "+"),
               ("nuove azioni emesse oltre il 5%", lambda e: e["va"] is not None and e["va"] > 0.05, "-")],
}


def main():
    cart, csec, cst = sys.argv[1], sys.argv[2], sys.argv[3]
    t_ini = time.time()
    el, dati = O.carica(cart)
    tt = O.titoli(dati)
    nomi = json.load(open(os.path.join(csec, "sec_nomi.json")))
    scambi = {c: sum(cv.values()) for c, (_, cv) in tt.items()}
    mappa = {t: c for t, c in BF.abbina(el, nomi, scambi).items() if t in tt}
    bil = BF.carica_bilanci(csec, set(mappa.values()))
    spy = O.spy_mensile(cst)
    ultimo_m = max(max(x.p) for x, _ in tt.values())
    print(f"titoli con prezzi: {len(tt)} (usciti dalla borsa: {sum(1 for c in tt if el.get(c, {}).get('stato') == 'delistata')}); "
          f"abbinati a un bilancio SEC: {len(mappa)}; ultimo mese {S._ym(ultimo_m)}  [caricati in {time.time() - t_ini:.0f}s]")

    ev = []
    cache = {}                                          # (codice, ultimo deposito noto) -> numeri di bilancio
    for t in range(S._n(PER_A[0]), ultimo_m - ORIZ + 1):
        s0, s3 = spy.get(t), spy.get(t + ORIZ)
        if not (s0 and s3):
            continue
        ms = [spy.get(t - j) for j in range(10)]
        mkt = int(None not in ms and s0 > sum(ms) / 10)
        univ = O.universo_onesto(tt, t)
        fm = BF.fine_mese(S._ym(t))
        base = {}
        for x in univ:
            p0 = x.p.get(t)
            p1, p6, p12, p24 = x.p.get(t - 1), x.p.get(t - 6), x.p.get(t - 12), x.p.get(t - 24)
            pd = dopo(x, t, ORIZ)
            if not (p0 and p1 and p6 and p12 and pd):
                continue
            base[x.t] = (x, p0, p1, p6, p12, p24, pd)
        if len(base) < 300:
            continue
        m12 = terzili({c: v[2] / v[4] for c, v in base.items()})
        m6 = terzili({c: v[1] / v[3] for c, v in base.items()})
        m1 = terzili({c: v[1] / v[2] for c, v in base.items()})
        vv = {c: vol(v[0], t) for c, v in base.items()}
        vt = terzili({c: v for c, v in vv.items() if v is not None})
        for c, (x, p0, p1, p6, p12, p24, pd) in base.items():
            ma, ma3 = media(x, t, 10), media(x, t - 3, 10)
            trend = 0
            if ma and ma3:
                trend = 1 if (p0 > ma and ma > ma3) else -1 if (p0 < ma and ma < ma3) else 0
            mx = max((x.p.get(t - j) or 0) for j in range(25))
            s24 = spy.get(t - 24)
            e = {"t": t, "r": pd / p0 - 1, "x": pd / p0 - s3 / s0, "trend": trend, "m12": m12[c], "m6": m6[c], "m1": m1[c],
                 "calo": bool(mx and p0 <= 0.4 * mx), "euf": bool(p24 and s24 and (p0 / p24) / (s0 / s24) - 1 >= 1.0),
                 "vol": vt.get(c, 1), "stag": stagione(x, t), "mkt": mkt,
                 "fcf": None, "utile": None, "roe": None, "cr": None, "va": None}
            b = bil.get(mappa.get(c))
            if b:
                u = BF.valore_anno(b, ("utile", "utile_tot"), fm)
                if u and BF._mesi_fra(u[1], fm) <= 18:
                    k = (c, u[1])
                    if k not in cache:
                        fp = u[1]
                        fco = BF.valore_anno(b, ("fco",), fm, fp)
                        cx = BF.valore_anno(b, ("capex", "capex2"), fm, fp)
                        pn = BF.valore_bil(b, ("pn",), fm, fp)
                        ri = BF.valore_anno(b, ("ricavi", "ricavi2", "ricavi3"), fm, fp)
                        anno_fa = f"{int(fm[:4]) - 1}{fm[4:]}"
                        ri0 = BF.valore_anno(b, ("ricavi", "ricavi2", "ricavi3"), anno_fa)
                        a1, a0 = BF.azioni(b, fm), BF.azioni(b, anno_fa)
                        cache[k] = {
                            "utile": u[3],
                            "fcf": (fco[3] - (abs(cx[3]) if cx else 0.0)) if fco else None,
                            "roe": (u[3] / pn) if pn and pn > 0 else None,
                            "cr": (ri[3] / ri0[3] - 1) if ri and ri0 and ri0[3] > 0 and ri[1] != ri0[1] else None,
                            "va": (a1[3] / a0[3] - 1) if a1 and a0 and a0[3] > 0 and 9 <= BF._mesi_fra(a0[1], a1[1]) <= 15
                                  and 0.2 < a1[3] / a0[3] < 5 else None}
                    e.update(cache[k])
            ev.append(e)
    print(f"casi (titolo-mese): {len(ev)}; con bilancio: {sum(1 for e in ev if e['utile'] is not None)}  [{time.time() - t_ini:.0f}s]")

    ta, tb, tb0 = S._n(PER_A[0]), S._n(PER_A[1]), S._n(PER_B[0])
    A = [e for e in ev if ta <= e["t"] <= tb]
    B = [e for e in ev if e["t"] >= tb0]
    ult = S._ym(max(e["t"] for e in ev))

    # ------------------------------------------------------------ 1) ogni dato da solo
    print("\n" + "=" * 150 + f"\n1) OGNI DATO DA SOLO: i 3 mesi dopo. Periodo A = {PER_A[0]} -> {PER_A[1]}, periodo B = {PER_B[0]} -> {ult}")
    scelti = {}
    for per, sub in (("A", A), ("B", B)):
        print(f"\n -- periodo {per}")
        print(riga("TUTTI I TITOLI (base)", sub))
        for k, gruppi in DATI.items():
            for nome, f, _ in gruppi:
                print(riga(nome, [e for e in sub if f(e)]))
    print("\n -- quali dati entrano nel punteggio (scelta sul solo periodo A; poi si guarda se il segno regge in B)")
    for k, gruppi in DATI.items():
        fb = next(f for _, f, r in gruppi if r == "+")
        fc = next(f for _, f, r in gruppi if r == "-")
        ma, mc = misura([e for e in A if fb(e)]), misura([e for e in A if fc(e)])
        mb, md = misura([e for e in B if fb(e)]), misura([e for e in B if fc(e)])
        if not (ma and mc and mb and md):
            print(f"  {k:<10} pochi casi: fuori")
            continue
        sa, sb = ma["x"] - mc["x"], mb["x"] - md["x"]
        entra = sa >= SPREAD_MIN and ma["pos"] > mc["pos"]
        print(f"  {k:<10} A: buono-cattivo {100 * sa:+5.2f} punti, positivi {100 * ma['pos']:.1f}% contro {100 * mc['pos']:.1f}%  |  "
              f"B: {100 * sb:+5.2f} punti, positivi {100 * mb['pos']:.1f}% contro {100 * md['pos']:.1f}%  -> "
              f"{'ENTRA' if entra else 'fuori'}{'' if not entra else (' (regge in B)' if sb > 0 and mb['pos'] > md['pos'] else ' (NON regge in B)')}")
        if entra:
            scelti[k] = (fb, fc)

    # ------------------------------------------------------------ 2) punteggio
    print("\n" + "=" * 150 + f"\n2) PUNTEGGIO = dati favorevoli meno dati sfavorevoli, tra quelli entrati: {', '.join(scelti) or 'nessuno'}")

    def punti(e):
        return sum(1 for fb, _ in scelti.values() if fb(e)) - sum(1 for _, fc in scelti.values() if fc(e))
    for e in ev:
        e["pt"] = punti(e)
    for per, sub in (("A (dove i dati sono stati scelti)", A), ("B (FUORI CAMPIONE)", B)):
        print(f"\n -- periodo {per}")
        print(riga("TUTTI I TITOLI (base)", sub))
        for v in sorted({e["pt"] for e in sub}):
            print(riga(f"punteggio {v:+d}", [e for e in sub if e["pt"] == v]))
    # tre stati: soglie = terzi della distribuzione del punteggio nel periodo A (fissate li', applicate a B)
    pa = sorted(e["pt"] for e in A)
    basso, alto = pa[len(pa) // 4], pa[3 * len(pa) // 4]
    print(f"\n -- TRE STATI (soglie dal periodo A: sfavorevole <= {basso:+d}, favorevole >= {alto:+d})")
    for per, sub in (("A", A), ("B (FUORI CAMPIONE)", B)):
        print(f"  periodo {per}")
        print(riga("  FAVOREVOLE", [e for e in sub if e["pt"] >= alto]))
        print(riga("  NEUTRO", [e for e in sub if basso < e["pt"] < alto]))
        print(riga("  SFAVOREVOLE", [e for e in sub if e["pt"] <= basso]))
    # anno per anno nel periodo B: il vantaggio c'e' sempre o dipende da pochi anni?
    print("\n -- periodo B anno per anno: favorevole meno sfavorevole (punti oltre il mercato a 3 mesi) e positivi")
    for anno in sorted({S._ym(e["t"])[:4] for e in B}):
        sub = [e for e in B if S._ym(e["t"])[:4] == anno]
        f, s = misura([e for e in sub if e["pt"] >= alto]), misura([e for e in sub if e["pt"] <= basso])
        if f and s:
            print(f"  {anno}: {100 * (f['x'] - s['x']):+5.2f} punti   positivi {100 * f['pos']:.0f}% contro {100 * s['pos']:.0f}%   "
                  f"perdite pesanti {100 * f['perd']:.0f}% contro {100 * s['perd']:.0f}%   (casi {f['n']} / {s['n']})")
    print(f"\n[fine in {time.time() - t_ini:.0f}s]")


if __name__ == "__main__":
    main()

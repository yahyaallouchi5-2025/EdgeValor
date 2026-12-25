# -*- coding: utf-8 -*-
"""
studio_eurozona.py - PIU' EUROZONA AL POSTO DEGLI USA? E I MICRO-PESI DI RAME E PETROLIO? (Ya, 25/12/2026)
Solo studio: il sito non cambia.

DA DOVE NASCE: un'altra intelligenza artificiale, guardando una schermata dell'Aggressivo, ha chiesto un portafoglio
"Eurozona-first" (meno dollaro) e di togliere i micro-pesi (rame 2,5% e petrolio 2,5%). Ya: "prendi con le pinze,
calcola con i numeri alla mano prima di decidere". Copertura del cambio e pesi a rischio sono gia' stati misurati
(studio_copertura_azioni_usa.py del 16/12, studio_budget_rischio.py del 13/11, studio_freno_volatilita.py): qui si
misura cio' che mancava.

EUROZONA: l'archivio non ha un indice dell'area euro, quindi si costruisce un PANIERE dei sei Paesi piu' grandi con
gli ETF di Paese gia' in archivio (dal 1996, dividendi inclusi), pesi fissi vicini all'indice MSCI EMU e ribilancio
giornaliero: Francia 33, Germania 28, Paesi Bassi 15, Spagna 9, Italia 9, Belgio 6. E' una stima dell'indice, non
l'indice. Stesso filtro di tendenza degli altri indici azionari (media a 200 giorni) e stesse regole di difesa.

VARIANTI (fissate PRIMA di guardare i numeri), applicate ai pesi base di ogni profilo:
  0   Attuale
  E1  Eurozona al posto di Europa e Asia (stesso peso)
  E2  un terzo dell'S&P 500 va in Eurozona
  E3  meta' dell'S&P 500 va in Eurozona
  E4  "Eurozona-first": tutto l'S&P 500 va in Eurozona (il Nasdaq-100 resta)
  M1  materie prime in un solo strumento: 5% rame (niente petrolio)
  M2  materie prime in un solo strumento: 5% petrolio (niente rame)
MISURA: in euro, Treasury coperti dal cambio (il piano del sito da gennaio 2027), liquidita' al tasso BCE, costi
  inclusi, stesso calendario di rotazione del sito.
REGOLA DI SCELTA (identica al 06/12 e al 16/12): una variante entra solo se in ENTRAMBI i periodi (2006-2015 e
  2016-oggi) il drawdown massimo non peggiora E il rendimento/volatilita' non peggiora.
USO: python studi/studio_eurozona.py <cartella storico> <satellite.json>
"""
import copy
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import portafogli as P                      # noqa: E402
from studio_cambio_copertura import fred                   # noqa: E402
from studio_copertura_azioni_usa import simula, dd, CRISI  # noqa: E402

PANIERE = {"EWQ": .33, "EWG": .28, "EWN": .15, "EWP": .09, "EWI": .09, "EWK": .06}
USA = ("SP500", "NASDAQ", "US10Y")                          # mercati in dollari per costruzione (i Treasury sono coperti)


def paniere(px):
    """Serie [(data, valore)] del paniere Eurozona: media pesata dei rendimenti giornalieri dei sei ETF di Paese.
    Parte dal primo giorno in cui tutti e sei hanno un prezzo; un giorno senza prezzo per un Paese conta zero."""
    serie = {t: dict(px[t]) for t in PANIERE}
    date = sorted(set.intersection(*(set(s) for s in serie.values())))
    out, v = [(date[0], 100.0)], 100.0
    for a, b in zip(date, date[1:]):
        v *= 1 + sum(w * (serie[t][b] / serie[t][a] - 1) for t, w in PANIERE.items())
        out.append((b, v))
    print(f"[paniere Eurozona] {len(out)} giorni, {date[0]} - {date[-1]}, valore finale {v:.1f} (base 100)")
    return out


def variante(base, nome):
    """Pesi base della variante. Ogni variante sposta peso tra mercati: la somma resta 1 (controllata)."""
    b = dict(base)
    sp = b.get("SP500", 0)
    if nome == "E1":
        b["EMU"] = b.pop("EAFE", 0)
    elif nome in ("E2", "E3", "E4"):
        q = sp * {"E2": 1 / 3, "E3": .5, "E4": 1.0}[nome]
        b["SP500"] = sp - q
        b["EMU"] = q
    elif nome == "M1":
        b["COPPER"] = b.get("COPPER", 0) + b.pop("WTI", 0)
    elif nome == "M2":
        b["WTI"] = b.get("WTI", 0) + b.pop("COPPER", 0)
    # l'S&P 500 resta tra le chiavi anche a peso zero: dal 2027 la quota delle azioni scelte passa li' (regola del sito)
    b = {k: w for k, w in b.items() if w > 1e-12 or k == "SP500"}
    assert abs(sum(b.values()) - 1) < 1e-9, (nome, sum(b.values()))     # quadratura dei pesi
    return b


def piani(prof, g, giorni):
    """Rotazioni del profilo con lo stesso calendario del sito: si scambia se cambia un mercato o a inizio trimestre."""
    out, prec = {}, None
    for i in giorni:
        pesi, _, _ = P.scegli(prof, g, i, {})
        assert abs(sum(pesi.values()) - 1) < 0.02, (prof["id"], g.date[i], sum(pesi.values()))
        ins = frozenset(k for k in pesi if k != "CASH")
        if prof.get("difesa_calo") and P.CRESCITA_CALO.get(P._mese_meno(g.date[i][:7], 1)):
            ins = ins | {"_difesa"}
        if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI:
            out[i] = pesi
        prec = ins
    return out


def main():
    cartella, satf = sys.argv[1], sys.argv[2]
    px = P.prezzi(scarica=None, cartella=cartella)
    for t in PANIERE:                                           # gli ETF di Paese non sono nell'universo dei portafogli
        px[t] = P._leggi(cartella, t)
    px["EMU"] = paniere(px)
    P.TUTTI["EMU"] = ("EMU", "EMU", "Azioni Eurozona", "paniere dei 6 Paesi piu' grandi dell'euro", "azioni")
    P.INDICI_AZ = P.INDICI_AZ + ("EMU",)                        # difesa e ciclo la trattano come gli altri indici
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    g = P.Griglia(px)
    giorni = P.date_ribilancio(g)
    P.CRESCITA_CALO.clear()
    P.CRESCITA_CALO.update(P.fasi_crescita(cartella))
    fx, ecb, us = P.cambio_eur(cartella), P.tassi_eur(cartella), fred(cartella, "DTB3.csv")
    print(f"Periodo {g.date[giorni[0]]} - {g.date[-1]}. Misura in euro, Treasury coperti, costi inclusi.")
    rv = lambda x: x["cagr"] / x["vol"] if x["vol"] else 0
    nomi = {"0": "0  attuale", "E1": "E1 Eurozona al posto di Europa/Asia", "E2": "E2 1/3 dell'S&P 500 in Eurozona",
            "E3": "E3 meta' dell'S&P 500 in Eurozona", "E4": "E4 Eurozona-first (S&P 500 -> Eurozona)",
            "M1": "M1 materie prime: 5% solo rame", "M2": "M2 materie prime: 5% solo petrolio"}
    for prof in P.PROFILI:
        print(f"\n=== {prof['nome']} ===")
        print(f"{'':40}{'STUDIO 2006-2015':^25}|{'VERIFICA 2016-oggi':^25}| crisi 2008   2020   2022 | in dollari | esito")
        print(f"{'':40}" + ("  CAGR   Vol  MaxDD   R/V |" * 2))
        rif = None
        for k, nome in nomi.items():
            p2 = copy.deepcopy(prof)
            if k != "0":
                p2["base"] = variante(prof["base"], k)
                if prof.get("base_nuova"):
                    p2["base_nuova"] = variante(prof["base_nuova"], k)
            c = simula(g, piani(p2, g, giorni), giorni[0], fx, ecb, us, {"US10Y"})
            s = P.statistiche(P._tagli(c, al="2015-12-31"))
            o = P.statistiche(P._tagli(c, dal=P.OOS_DAL))
            cr = "  ".join(f"{dd(c, a, b):5.1f}" for _, a, b in CRISI)
            b = p2.get("base_nuova") or p2["base"]
            usd = sum(w for kk, w in b.items() if kk in ("SP500", "NASDAQ")) * 100      # azioni USA: dollaro aperto
            if rif is None:
                rif, esito = (s, o), ""
            else:
                ok = all(x["maxdd"] >= r["maxdd"] - 0.05 and rv(x) >= rv(r) - 0.005 for x, r in ((s, rif[0]), (o, rif[1])))
                esito = "PROMOSSA" if ok else "scartata"
            print(f"{nome:40}{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{rv(s):6.3f} |"
                  f"{o['cagr']:6.1f}{o['vol']:6.1f}{o['maxdd']:7.1f}{rv(o):6.3f} | {cr} |   {usd:4.0f}%    | {esito}")


if __name__ == "__main__":
    main()

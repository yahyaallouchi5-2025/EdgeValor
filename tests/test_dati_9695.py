# -*- coding: utf-8 -*-
"""v9.695 tre protezioni sui dati, trovate rileggendo le storie e le pagine il 30/12/2026:
1) candele di cambi e metalli staccate da quelle vicine (EUR/USD 2008) tolte dalla storia lunga;
2) numeri fuori da ogni intervallo possibile: anomalia nel Registro quando il dato entra;
3) "Prezzo e macro a confronto" (scheda Macro, Premium) non resta leggibile nel codice della pagina Basic."""
import copy
import random
from datetime import date, timedelta

from cot_radar import controlli as C
from cot_radar import premium as P
from cot_radar import stagionalita_orari as O


def cambio(n=600, prezzo=1.47, passo=0.004):
    r, d, p, out = random.Random(7), date(2007, 1, 1), prezzo, []
    while len(out) < n:
        if d.weekday() < 5:
            o = p
            p = o * (1 + r.gauss(0, passo))
            out.append([d.isoformat(), o, max(o, p) * 1.002, min(o, p) * 0.998, p])
        d += timedelta(days=1)
    return out


def test_candela_staccata_tolta():
    r = cambio()
    prima = copy.deepcopy(r)
    r[300][1:5] = [1.5571 * r[300][4] / 1.4683 * x for x in (1, 1.002, 0.998, 1.0005)]     # EUR/USD 08/01/2008: 1,5571 tra 1,4683 e 1,4664
    out = O.ripulisci_lunga("EURUSD.FOREX", r)
    assert [x[0] for x in out] == [x[0] for x in prima if x[0] != r[300][0]]
    assert len(r) == 600                                                                    # l'elenco ricevuto non viene toccato


def test_movimenti_veri_restano():
    r = cambio()
    for x in r[300:]:                                                                       # -15% in un giorno e ci resta (EUR/CHF gennaio 2015)
        x[1:5] = [v * .85 for v in x[1:5]]
    r[300][2] = r[299][4]                                                                   # il giorno del salto parte dal prezzo di prima
    assert len(O.ripulisci_lunga("EURCHF.FOREX", r)) == len(r)
    v = cambio(passo=.012)                                                                  # una giornata da 3 volte il solito che rientra resta
    k = v[299][4] * 1.035
    v[300][1:5] = [v[299][4], k, v[299][4] * .999, k]
    assert len(O.ripulisci_lunga("USDZAR.FOREX", v)) == len(v)
    assert len(O.ripulisci_lunga("BTC-USD.CC", cambio(passo=.05))) == 600                   # le crypto non si toccano


def dati():
    return {"cv": {"carb": {"b": {"p": 1.868}, "g": {"p": 2.132}, "brent_usd": 88.8}, "boll": {"luce": {"v": 134.3}, "gas": {"v": 134.7}}},
            "market": {"risk": 13, "drivers": [{"key": "us2y", "value": 4.889}, {"key": "real", "value": 3.996}, {"key": "be", "value": 1.671}, {"key": "vix", "value": 18.567},
                                               {"key": "hy", "value": 3.511}, {"key": "diff", "value": 2.335}]},
            "fed": {"bs": 4910500.0}, "quadro": {"economie": [{"nome": "USA", "infl": 3.7, "disoc": 4.0}, {"nome": "Giappone", "infl": -0.4, "disoc": 2.5}]}}


def test_plausibilita_dati_a_posto():
    d = dati()
    assert C.plausibili(d) == []
    for nome, percorso, mi, ma, _ in C.PLAUSIBILI:                                           # ogni percorso trova davvero il suo numero
        assert C._valori(d, percorso) and mi < ma, nome


def test_plausibilita_virgola_spostata():
    d = dati()
    d["cv"]["carb"]["b"]["p"] = 18.68
    d["quadro"]["economie"][1]["infl"] = 370.
    t = C.plausibili(d)
    assert [x["livello"] for x in t] == ["ERROR", "ERROR"]
    assert "Benzina = 18.68 euro al litro" in t[0]["messaggio"] and "Giappone" in t[1]["messaggio"]
    assert C.plausibili({}) == [] and C.plausibili({"cv": None, "market": {"drivers": None}}) == []


def test_basic_senza_prezzo_e_macro_per_mercato():
    d = {"assets": {"SP500": {"score": 24, "mkt": {"score": 81, "r2": .5}, "macro": 40}, "GOLD": {"score": 3, "mkt": None}, "EUR": 1}}
    basic, toppe = P.separa(d)
    assert basic["assets"]["SP500"] == {"score": 24} and d["assets"]["SP500"]["macro"] == 40
    assert [["assets", "SP500", "mkt"], {"score": 81, "r2": .5}] in toppe and [["assets", "SP500", "macro"], 40] in toppe

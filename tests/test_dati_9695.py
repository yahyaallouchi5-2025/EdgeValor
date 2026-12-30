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


def _cambio(n=400, p=1.2):
    """una storia tranquilla: +-0,3% al giorno, chiusura di oggi = apertura di domani"""
    out = []
    for i in range(n):
        c = 1.2 * (1 + 0.003 * ((i * 7) % 5 - 2) / 2)
        out.append(["g%04d" % i, p, max(p, c) * 1.001, min(p, c) * 0.999, c])
        p = c
    return out


def test_un_prezzo_solo_fuori_posto_si_corregge():
    """v9.700: chiusura che il giorno dopo nessuno ha visto (EUR/CHF 15/01/2015) e apertura sbagliata (EUR/JPY 01/05/2015)."""
    from cot_radar.stagionalita_orari import prezzi_fuori_posto as f
    v = _cambio()
    v[200] = ["crollo", 1.2008, 1.201, 0.8643, 1.2008]                       # il giorno del crollo, chiusura rimasta a prima
    for i in range(201, 400):
        v[i] = [v[i][0]] + [x * 0.83 for x in v[i][1:]]
    v[201][1] = 0.994
    v[201][2:4] = [1.0247, 0.9816]
    v[300] = ["apertura", v[299][4] * 0.89, v[299][4] * 1.002, v[299][4] * 0.889, v[299][4] * 1.001]
    o = f("EURCHF.FOREX", v)
    assert len(o) == len(v) and o[200][4] == 0.994 and o[200][3] == 0.8643
    assert o[300][1] == v[299][4] and o[300][3] == v[299][4] and o[300][2] == v[300][2]
    assert [x for i, x in enumerate(o) if i not in (200, 300)] == [x for i, x in enumerate(v) if i not in (200, 300)]
    assert v[200][4] == 1.2008                                               # l'elenco ricevuto non viene toccato


def test_i_salti_veri_restano():
    """il salto di un inizio settimana (EUR/JPY 24/04/2017: apertura +3,1%, prezzo rimasto alto) e i metalli non si toccano."""
    from cot_radar.stagionalita_orari import prezzi_fuori_posto as f
    v = _cambio()
    b = v[199][4]
    v[200] = ["salto", b * 1.031, b * 1.031, b * 1.016, b * 1.019]
    for i in range(201, 400):
        v[i] = [v[i][0]] + [x * 1.019 for x in v[i][1:]]
    assert f("EURJPY.FOREX", v) == v
    v[250] = ["ap", v[249][4] * 0.8, v[249][4] * 1.001, v[249][4] * 0.8, v[249][4]]
    assert f("XAGUSD.FOREX", v) == v

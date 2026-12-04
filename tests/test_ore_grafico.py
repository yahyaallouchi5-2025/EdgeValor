# -*- coding: utf-8 -*-
"""v9.195 candele orarie di oggi costruite dai giri live (live.ore_grafico)."""
from cot_radar import live


def test_candela_si_costruisce_e_si_aggiorna():
    t0 = 1796385600                                    # inizio di un'ora
    o = live.ore_grafico(None, {"BTC-USD.CC": {"p": 100, "t": t0 + 60}}, adesso=t0 + 100)
    o = live.ore_grafico(o, {"BTC-USD.CC": {"p": 104, "t": t0 + 900}}, adesso=t0 + 1000)
    o = live.ore_grafico(o, {"BTC-USD.CC": {"p": 98, "t": t0 + 1800}}, adesso=t0 + 1900)
    assert o["BTC-USD.CC"] == [[t0, 100, 104, 98, 98]]
    o = live.ore_grafico(o, {"BTC-USD.CC": {"p": 99, "t": t0 + 3700}}, adesso=t0 + 3800)
    assert o["BTC-USD.CC"][-1] == [t0 + 3600, 99, 99, 99, 99] and len(o["BTC-USD.CC"]) == 2


def test_vecchie_tolte_e_prezzi_vuoti_ignorati():
    t0 = 1796385600
    o = live.ore_grafico({"X": [[t0 - 80 * 3600, 1, 1, 1, 1]]}, {"X": {"p": 2, "t": t0}, "Y": {"p": None, "t": t0}}, adesso=t0)
    assert o == {"X": [[t0, 2, 2, 2, 2]]}

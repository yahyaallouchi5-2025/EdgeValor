# -*- coding: utf-8 -*-
"""v9.162 prezzi del grafico in live.json (chiave "graf"): nessun simbolo chiesto due volte."""
from unittest import mock

from cot_radar import live


def test_graf_in_live_json_senza_doppioni():
    chiesti = []

    def rt(ss):
        chiesti.extend(ss)
        return {s: {"p": 1.1, "prev": 1.0, "t": 1796000000} for s in ss}
    with mock.patch.object(live, "tempo_reale", side_effect=rt), \
            mock.patch.object(live.eodhd, "cerca_eur", return_value=None):
        d = live.calcola({"simboli_ue": {}})
    assert len(chiesti) == len(set(chiesti))                   # una chiamata per simbolo
    assert "EURUSD.FOREX" in d["graf"] and "BTC-USD.CC" in d["graf"] and "XAUUSD.FOREX" in d["graf"]
    assert len(live.GRAFICO) == len(set(live.GRAFICO)) and len([s for s in live.GRAFICO if s.endswith(".FOREX")]) == 36   # v9.171 + platino e palladio
    assert d["graf"]["EURUSD.FOREX"]["p"] == 1.1

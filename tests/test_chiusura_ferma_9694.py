# -*- coding: utf-8 -*-
"""v9.694 la variazione del giorno non si azzera dopo la chiusura: la chiusura precedente resta ferma per tutta la seduta."""
from datetime import datetime, timezone
from unittest import mock

from cot_radar import live


def _t(g, h, m=0):
    return int(datetime(2026, 12, g, h, m, tzinfo=timezone.utc).timestamp())


def test_stessa_seduta_tiene_la_chiusura_di_prima():
    prima = {"p": 736.5, "prev": 738.8, "t": _t(29, 20, 30)}                    # 15:30 a New York
    dopo = live.chiusura_ferma("SPY.US", {"p": 736.27, "prev": 736.19, "t": _t(29, 21)}, prima)   # 16:00, il fornitore ha gia' spostato prev
    assert dopo["prev"] == 738.8 and dopo["p"] == 736.27
    assert round((dopo["p"] / dopo["prev"] - 1) * 100, 2) == -0.34


def test_seduta_nuova_prende_la_chiusura_nuova():
    prima = {"p": 736.27, "prev": 738.8, "t": _t(29, 21)}
    dopo = live.chiusura_ferma("SPY.US", {"p": 735.0, "prev": 736.19, "t": _t(30, 14, 45)}, prima)
    assert dopo["prev"] == 736.19


def test_forex_crypto_e_dati_mancanti_restano_come_arrivano():
    a, b = {"p": 1.06, "prev": 1.05, "t": _t(29, 21)}, {"p": 1.06, "prev": 1.07, "t": _t(29, 20)}
    assert live.chiusura_ferma("EURUSD.FOREX", a, b)["prev"] == 1.05
    assert live.chiusura_ferma("BTC-USD.CC", a, b)["prev"] == 1.05
    assert live.chiusura_ferma("SPY.US", a, None) is a
    assert live.chiusura_ferma("SPY.US", a, {"p": 1, "prev": None, "t": _t(29, 20)})["prev"] == 1.05


def test_tokyo_usa_la_sua_data():
    # 30/12 alle 00:30 UTC a Tokyo e' gia' la seduta del 30: la chiusura precedente si aggiorna
    prima = {"p": 50000, "prev": 49500, "t": _t(29, 6)}
    assert live.chiusura_ferma("N225.INDX", {"p": 50200, "prev": 50000, "t": _t(30, 0, 30)}, prima)["prev"] == 50000
    assert live.chiusura_ferma("N225.INDX", {"p": 50100, "prev": 50100, "t": _t(29, 6, 30)}, prima)["prev"] == 49500


def test_calcola_usa_il_giro_prima():
    prima = {"graf": {"SPY.US": {"p": 736.5, "prev": 738.8, "t": _t(29, 20, 30)}}, "simboli_ue": {"SP500": "SXR8.XETRA"},
             "ue": {"SP500": {"p": 750.0, "prev": 749.0, "t": _t(29, 16)}}, "usa": {}}

    def rt(ss):
        return {s: {"p": 736.27, "prev": 736.19, "t": _t(29, 21)} if s == "SPY.US" else {"p": 751.3, "prev": 751.3, "t": _t(29, 16, 30)} for s in ss}
    with mock.patch.object(live, "tempo_reale", side_effect=rt), mock.patch.object(live.eodhd, "cerca_eur", return_value=None):
        d = live.calcola(prima)
    assert d["graf"]["SPY.US"]["prev"] == 738.8
    assert d["ue"]["SP500"]["prev"] == 749.0


def test_titoli_azionario_stessa_regola():
    prima = {"p": {"AAPL": [343.0, 345.0, _t(29, 20, 30)]}}
    with mock.patch.object(live, "tempo_reale", side_effect=lambda ss: {s: {"p": 343.4, "prev": 343.4, "t": _t(29, 21)} for s in ss}), \
            mock.patch.object(live, "aperta", side_effect=lambda b, *a, **k: b == "US"), \
            mock.patch.object(live, "yahoo_ultimo", return_value=None):
        d = live.azioni_live(prima, datetime(2026, 12, 29, 21, 20, tzinfo=timezone.utc))
    assert d["p"]["AAPL"][:2] == [343.4, 345.0]

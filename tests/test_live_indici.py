# -*- coding: utf-8 -*-
"""v9.100 prezzi live anche per gli indici con una borsa in ORARI (cot_radar/live.py azioni_live)."""
import unittest
from datetime import datetime, timezone
from unittest import mock

from cot_radar import live


class TestIndici(unittest.TestCase):
    def test_indici_usa_ed_europa_si_asia_no(self):
        el = [{"t": "AAPL"}]                       # v9.110 gli indici arrivano da azioni.INDICI, non dal CSV
        visti = []

        def rt(simboli):
            visti.extend(simboli)
            return {s: {"p": 100.0, "prev": 99.0, "t": 1796000000} for s in simboli}
        with mock.patch("cot_radar.azioni.elenco", return_value=el), \
                mock.patch.object(live, "aperta", return_value=True), \
                mock.patch.object(live, "tempo_reale", side_effect=rt):
            out = live.azioni_live(adesso=datetime(2026, 11, 30, 15, tzinfo=timezone.utc))
        self.assertIn("GSPC.INDX", visti)
        self.assertIn("FTSEMIB.INDX", visti)
        self.assertNotIn("N225.INDX", visti)
        self.assertEqual(out["p"]["^GSPC"][:2], [100.0, 99.0])
        self.assertIn("GDAXI.INDX", visti)
        self.assertIn("STOXX50E.INDX", visti)
        self.assertIn("NDX.INDX", visti)
        self.assertEqual(len(visti), len(set(visti)))   # nessun simbolo chiesto due volte

    def test_ftse_mib_da_yahoo_se_eodhd_manca(self):
        # v9.113 EODHD non restituisce FTSEMIB.INDX: il prezzo arriva dal grafico Yahoo
        def rt(simboli):
            return {s: {"p": 100.0, "prev": 99.0, "t": 1796000000} for s in simboli if s != "FTSEMIB.INDX"}
        with mock.patch("cot_radar.azioni.elenco", return_value=[]), \
                mock.patch.object(live, "aperta", return_value=True), \
                mock.patch.object(live, "tempo_reale", side_effect=rt), \
                mock.patch.object(live, "yahoo_ultimo", return_value={"p": 44000.0, "prev": 43800.0, "t": 1796000100}) as y:
            out = live.azioni_live(adesso=datetime(2026, 11, 30, 15, tzinfo=timezone.utc))
        y.assert_called_once_with("FTSEMIB.MI")
        self.assertEqual(out["p"]["FTSEMIB.MI"], [44000.0, 43800.0, 1796000100])

    def test_yahoo_ultimo_legge_meta(self):
        import io, json as J
        corpo = J.dumps({"chart": {"result": [{"meta": {"regularMarketPrice": 44012.5, "chartPreviousClose": 43900.0,
                                                          "regularMarketTime": 1796000200}}]}}).encode()
        with mock.patch("urllib.request.urlopen", return_value=io.BytesIO(corpo)):
            self.assertEqual(live.yahoo_ultimo("FTSEMIB.MI"), {"p": 44012.5, "prev": 43900.0, "t": 1796000200})

    def test_milano_da_yahoo_e_stop_dopo_3_errori(self):
        el = [{"t": "ENI.MI"}, {"t": "ISP.MI"}, {"t": "UCG.MI"}, {"t": "RACE.MI"}, {"t": "STLAM.MI"}, {"t": "AAPL"}]
        chiamati = []

        def y(t, timeout=15):
            chiamati.append(t)
            return {"p": 10.0, "prev": 9.5, "t": 1796000000} if t == "ENI.MI" else None
        with mock.patch("cot_radar.azioni.elenco", return_value=el), \
                mock.patch("cot_radar.azioni.INDICI", []), \
                mock.patch.object(live, "aperta", return_value=True), \
                mock.patch.object(live, "tempo_reale", side_effect=lambda ss: {s: {"p": 1.0, "prev": 1.0, "t": 1796000000} for s in ss}), \
                mock.patch.object(live, "yahoo_ultimo", side_effect=y):
            out = live.azioni_live(adesso=datetime(2026, 11, 30, 10, tzinfo=timezone.utc))
        self.assertEqual(out["p"]["ENI.MI"], [10.0, 9.5, 1796000000])
        self.assertEqual(chiamati, ["ENI.MI", "ISP.MI", "UCG.MI", "RACE.MI"])   # dopo 3 errori di fila si ferma
        self.assertIn("AAPL", out["p"])


if __name__ == "__main__":
    unittest.main()

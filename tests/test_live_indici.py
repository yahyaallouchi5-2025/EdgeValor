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


if __name__ == "__main__":
    unittest.main()

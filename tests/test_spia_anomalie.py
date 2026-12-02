# -*- coding: utf-8 -*-
"""v9.148 collegamenti alla spia delle anomalie: sezioni rotte e candele orarie ferme."""
import logging
import os
import sys
import unittest
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from cot_radar import sorveglianza as S  # noqa: E402
from cot_radar.log import Raccoglitore  # noqa: E402


class TestSpia(unittest.TestCase):
    def test_sezione_rotta_conta_come_errore(self):
        r = Raccoglitore()
        rec = lambda m: logging.LogRecord("x", logging.WARNING, __file__, 1, m, (), None)
        r.emit(rec("stagionalita' non calcolata:\nTraceback (most recent call last):\n..."))
        r.emit(rec("crypto: TON fermo al 2021-12-29, non mostrato"))
        self.assertEqual((r.conta("ERROR"), r.conta("WARNING")), (1, 1))

    def test_candele_ferme(self):
        ad = datetime(2026, 12, 10, 8, tzinfo=timezone.utc)
        orari = {"agg": "2026-12-10 03:00", "simboli": [
            {"s": "SPY.US", "al": "2026-12-04"},        # 6 giorni: fermo
            {"s": "EURUSD.FOREX", "al": "2026-12-09"},  # regolare
            {"s": "XAUUSD.FOREX", "al": "2020-10-01"}]} # morto da anni: non e' un guasto nuovo
        p = [x for x in S.problemi(ad, orari=orari) if "Candele orarie" in x]
        self.assertEqual(len(p), 1)
        self.assertIn("SPY.US", p[0])
        self.assertNotIn("EURUSD", p[0])


if __name__ == "__main__":
    unittest.main()

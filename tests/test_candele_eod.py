# -*- coding: utf-8 -*-
"""v9.102 candele giornaliere EOD per oro e argento spot (stagionalita_orari.candele_eod)."""
import json
import os
import tempfile
import unittest
from datetime import date, timedelta

from cot_radar import stagionalita_orari as S


class TestEod(unittest.TestCase):
    def test_scrive_solo_giorni_feriali(self):
        g0 = date(2026, 6, 1)
        righe = [{"date": (g0 + timedelta(days=i)).isoformat(), "open": 2000 + i, "high": 2010 + i, "low": 1990 + i,
                  "close": 2005 + i} for i in range(80)]
        with tempfile.TemporaryDirectory() as d:
            n = S.candele_eod("XAUUSD.FOREX", d, get=lambda p, q: righe)
            x = json.load(open(os.path.join(d, "d1", "XAUUSD.FOREX.json")))
        self.assertTrue(40 < n < 80)
        self.assertEqual(x["s"], "XAUUSD.FOREX")
        self.assertTrue(all(date.fromisoformat(r[0]).weekday() < 5 for r in x["d"]))

    def test_pochi_dati_niente_file(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_eod("XAUUSD.FOREX", d, get=lambda p, q: None), 0)
            self.assertFalse(os.path.exists(os.path.join(d, "d1")))


if __name__ == "__main__":
    unittest.main()

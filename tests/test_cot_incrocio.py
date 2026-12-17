# -*- coding: utf-8 -*-
"""v9.441 riquadro "COT: speculatori e commerciali": analisi.posizioni porta anche il netto dei Commercial (% OI)."""
import unittest

from cot_radar import analisi


class TestPosizioniCommercial(unittest.TestCase):
    def test_tre_valori(self):
        ser = [{"date": "2026-12-01", "oi": 200.0, "net": -40.0, "comm": 50.0, "long": 0, "short": 0},
               {"date": "2026-12-08", "oi": 0, "net": 1.0, "comm": 1.0, "long": 0, "short": 0},     # OI 0: saltata
               {"date": "2026-12-15", "oi": 100.0, "net": 10.0, "comm": None, "long": 0, "short": 0}]
        p = analisi.posizioni(ser)
        self.assertEqual(p[0], ["2026-12-01", -20.0, 25.0])
        self.assertEqual(p[1], ["2026-12-15", 10.0])            # senza Commercial: solo speculatori
        self.assertEqual(len(p), 2)

    def test_ultime_350(self):
        ser = [{"date": "2020-01-%02d" % (i % 28 + 1), "oi": 10.0, "net": 1.0, "comm": -1.0} for i in range(400)]
        self.assertEqual(len(analisi.posizioni(ser)), 350)


if __name__ == "__main__":
    unittest.main()

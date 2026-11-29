# -*- coding: utf-8 -*-
"""v9.96 curva dei titoli di Stato (cot_radar/titoli_stato.py)."""
import unittest
from datetime import date, timedelta

from cot_radar import titoli_stato as T


def serie(fine, giorni, v0, passo):
    """Serie giornaliera finta che termina il giorno `fine`."""
    return [((fine - timedelta(days=giorni - i)).isoformat(), round(v0 + passo * i, 4)) for i in range(giorni + 1)]


class TestCurva(unittest.TestCase):
    def test_oggi_anno_e_spread(self):
        f = date(2026, 11, 27)
        s = {"US2Y": serie(f, 400, 4.0, -0.001), "US10Y": serie(f, 400, 4.2, 0.0), "US30Y": serie(f, 400, 4.6, 0.0),
             "DE10Y": serie(f, 400, 2.5, 0.0), "IT10Y": serie(f, 400, 3.5, -0.001),
             "DE2Y": serie(f, 400, 2.0, 0.0), "DE5Y": serie(f, 400, 2.2, 0.0), "IT2Y": serie(f, 400, 2.4, 0.0),
             "IT5Y": serie(f, 400, 2.9, 0.0)}
        r = T.riassumi(s, f)
        self.assertEqual(r["US"]["data"], "2026-11-27")
        self.assertAlmostEqual(r["US"]["oggi"]["2Y"], 3.6, places=3)
        self.assertAlmostEqual(r["US"]["anno"]["2Y"], 3.965, places=3)
        self.assertAlmostEqual(r["spread_it_de"][-1][1], 0.6, places=3)       # 3,1 - 2,5
        self.assertLessEqual(len(r["spread_it_de"]), 54)                        # una riga a settimana
        q = T.per_quadro({"paesi": r})
        self.assertIn("usa", q)
        self.assertEqual(q["eur"]["paese"], "DE")
        self.assertIn("it", q["eur"])

    def test_scadenza_ferma_esclusa(self):
        f = date(2026, 11, 27)
        s = {"JP2Y": serie(f, 100, 1.0, 0), "JP10Y": serie(f, 100, 1.5, 0), "JP30Y": serie(f - timedelta(days=40), 60, 2.5, 0)}
        r = T.riassumi(s, f)
        self.assertNotIn("30Y", r["JP"]["oggi"])
        self.assertIsNone(T.per_quadro({"paesi": r}))                          # 2 scadenze: niente curva

    def test_vuoto(self):
        self.assertIsNone(T.per_quadro(None))
        self.assertEqual(T.riassumi({}, date(2026, 11, 27)), {})


if __name__ == "__main__":
    unittest.main()

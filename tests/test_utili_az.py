# -*- coding: utf-8 -*-
"""v9.90 utili rispetto alle attese e sentiment (cot_radar/utili_az.py)."""
import unittest
from datetime import date

from cot_radar import utili_az as U


class TestUtili(unittest.TestCase):
    def test_passate_future_e_sorpresa(self):
        oggi = date(2026, 11, 29)
        r = [{"report_date": "2026-10-30", "date": "2026-09-30", "estimate": 2.0, "actual": 2.2, "before_after_market": "AfterMarket"},
             {"report_date": "2026-07-30", "date": "2026-06-30", "estimate": 0.0, "actual": 0.1},
             {"report_date": "2027-01-29", "date": "2026-12-31", "estimate": 2.5, "actual": None, "before_after_market": "BeforeMarket"}]
        u, p = U.utili(r, oggi)
        self.assertEqual([x["d"] for x in u], ["2026-10-30", "2026-07-30"])
        self.assertEqual(u[0]["sorp"], 10.0)
        self.assertIsNone(u[1]["sorp"])                      # stima zero: la % non ha senso
        self.assertEqual((p["d"], p["quando"], p["st"]), ("2027-01-29", "prima", 2.5))

    def test_sentiment(self):
        self.assertEqual(U.sentiment([{"date": "2026-11-02", "normalized": 0.4567, "count": 3},
                                      {"date": "2026-11-01", "normalized": None}]), [["2026-11-02", 0.457, 3]])


if __name__ == "__main__":
    unittest.main()


class TestSimboloConti(unittest.TestCase):
    """v9.301 simbolo EODHD per il calendario dei conti: anche le borse che per i prezzi restano a Yahoo."""

    def test_borse(self):
        from cot_radar.utili_az import simbolo_conti
        self.assertEqual(simbolo_conti("AAPL"), "AAPL.US")
        self.assertEqual(simbolo_conti("SAP.DE"), "SAP.XETRA")
        self.assertEqual(simbolo_conti("AVIO.MI"), "AVIO.MI")
        self.assertEqual(simbolo_conti("0700.HK"), "0700.HK")
        self.assertEqual(simbolo_conti("7203.T"), "7203.TSE")
        self.assertEqual(simbolo_conti("RELIANCE.NS"), "RELIANCE.NSE")
        self.assertEqual(simbolo_conti("HSBA.L"), "HSBA.LSE")
        self.assertIsNone(simbolo_conti("^VIX"))

# -*- coding: utf-8 -*-
"""v9.101 calendario unico (cot_radar/calendario_unico.py)."""
import json
import os
import tempfile
import unittest
from datetime import date

from cot_radar import calendario_unico as C


class TestCalendarioUnico(unittest.TestCase):
    def test_ipo_split_utili(self):
        i = C.ipo([{"name": "Nuova Spa", "code": "NUO", "exchange": "NASDAQ", "start_date": "2026-12-03",
                    "price_from": 18, "price_to": 20, "offer_price": 0, "deal_type": "Expected"},
                   {"name": "Piccola", "code": "X", "exchange": "OTC", "start_date": "2026-12-03"},
                   {"name": "Senza data", "exchange": "NYSE"}])
        self.assertEqual([r["n"] for r in i], ["Nuova Spa"])
        self.assertEqual((i[0]["da"], i[0]["a"]), (18.0, 20.0))
        s = C.split([{"code": "NVDA.US", "split_date": "2026-12-10", "old_shares": 1, "new_shares": 10},
                     {"code": "ZZZ.US", "split_date": "2026-12-09", "old_shares": 0, "new_shares": 2}], {"NVDA": "NVIDIA"})
        self.assertEqual(s[0]["n"], "NVIDIA")
        self.assertTrue(s[0]["nostro"])
        self.assertEqual(len(s), 1)
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "azioni", "utili"))
            for t, p in (("ADBE", {"d": "2026-12-09", "quando": "dopo", "st": 5.11}), ("AAPL", None),
                         ("LONT", {"d": "2027-03-01", "quando": "", "st": None})):
                json.dump({"t": t, "p": p}, open(os.path.join(d, "azioni", "utili", t + ".json"), "w"))
            u = C.utili(d, date(2026, 11, 30), {"ADBE": "Adobe Inc."})
        self.assertEqual([(r["t"], r["n"]) for r in u], [("ADBE", "Adobe Inc.")])


if __name__ == "__main__":
    unittest.main()

# -*- coding: utf-8 -*-
"""v9.439 Aggressivo: oro 20%, indici -5 punti dalla rotazione di febbraio 2027 (studi/studio_oro_titoli.py)."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from cot_radar import portafogli as P  # noqa: E402

AGG = [p for p in P.PROFILI if p["id"] == "aggressivo"][0]


class TestAggressivoOro(unittest.TestCase):
    def test_pesi_nuovi(self):
        b = AGG["base_nuova"]
        self.assertAlmostEqual(sum(b.values()), 1.0)
        self.assertAlmostEqual(b["GOLD"], 0.20)
        self.assertAlmostEqual(sum(b[k] for k in ("SP500", "NASDAQ", "EAFE", "EM")), 0.65)
        self.assertAlmostEqual(b["SP500"] / b["NASDAQ"], AGG["base"]["SP500"] / AGG["base"]["NASDAQ"])   # in proporzione
        for k in ("US10Y", "BTC", "COPPER", "WTI"):
            self.assertAlmostEqual(b[k], AGG["base"][k])

    def test_date(self):
        self.assertIs(P.base_di(AGG, "2015-06-01"), AGG["base_nuova"])      # storico prima del live: regola nuova
        for g in ("2026-11-02", "2026-12-01", "2027-01-04"):                # mesi live gia' pubblicati: come erano
            self.assertIs(P.base_di(AGG, g), AGG["base"])
        self.assertIs(P.base_di(AGG, "2027-02-01"), AGG["base_nuova"])

    def test_altri_profili_invariati(self):
        for p in P.PROFILI:
            if p["id"] != "aggressivo":
                self.assertNotIn("base_nuova", p)
                self.assertIs(P.base_di(p, "2027-02-01"), p["base"])

    def test_compatto(self):
        c = P.profilo_compatto(AGG)
        self.assertNotIn("NASDAQ", c["base_nuova"])
        self.assertAlmostEqual(sum(c["base_nuova"].values()), 1.0)


if __name__ == "__main__":
    unittest.main()

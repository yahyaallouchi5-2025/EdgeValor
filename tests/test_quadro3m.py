# -*- coding: utf-8 -*-
"""v9.356 Quadro a 3 mesi (cot_radar/quadro3m.py): ingressi, stati, e soprattutto i casi con dati mancanti."""
import unittest
from datetime import date

from cot_radar import quadro3m as Q

OGGI = date(2026, 12, 11)


def mesi(n, f):
    """n mesi fino a dicembre 2026: f(i) = prezzo (i = 0 il piu' vecchio)"""
    out, a, m = [], 2026, 12
    for i in range(n):
        out.append(["%d-%02d" % (a, m), f(n - 1 - i)])
        m -= 1
        if m == 0:
            a, m = a - 1, 12
    return {"m": list(reversed(out)), "d": []}


BIL = {"anni": [{"a": 2024, "fine": "2024-12-31", "utile": 5, "azd": 100.0}, {"a": 2025, "fine": "2025-12-31", "utile": 8, "azd": 97.0}]}


class TestIngressi(unittest.TestCase):
    def test_salita_regolare(self):
        x = Q.ingressi(mesi(60, lambda i: 100 * 1.01 ** i), BIL, OGGI)
        self.assertEqual(x["trend"], 1)
        self.assertAlmostEqual(x["forza"], 1.01 ** 11, places=6)
        self.assertLess(x["vol"], 1e-9)
        self.assertIsNone(x["stag"])                                 # 60 mesi = 4 anni interi: meno di 8, niente stagionalita'
        self.assertEqual(x["utile"], 8)
        self.assertAlmostEqual(x["az"], -0.03)

    def test_discesa_e_stagionalita(self):
        x = Q.ingressi(mesi(140, lambda i: 100 * 0.99 ** i), BIL, OGGI)
        self.assertEqual(x["trend"], -1)
        self.assertEqual(x["stag"], 0.0)                             # sempre in calo: i 3 mesi in arrivo mai positivi

    def test_dati_mancanti(self):
        self.assertIsNone(Q.ingressi(mesi(20, lambda i: 100), BIL, OGGI))                 # storia corta
        fermo = mesi(60, lambda i: 100)
        fermo["m"] = fermo["m"][:-4]                                                      # prezzi fermi ad agosto
        self.assertIsNone(Q.ingressi(fermo, BIL, OGGI))
        vecchio = {"anni": [{"a": 2023, "fine": "2023-12-31", "utile": 5}]}               # bilancio di 3 anni fa
        self.assertIsNone(Q.ingressi(mesi(60, lambda i: 100 + i), vecchio, OGGI)["utile"])
        split = {"anni": [dict(BIL["anni"][0]), dict(BIL["anni"][1], azd=1000.0)]}        # x10: frazionamento, non emissione
        self.assertIsNone(Q.ingressi(mesi(60, lambda i: 100 + i), split, OGGI)["az"])


class TestStati(unittest.TestCase):
    def universo(self, n=300):
        ing = {}
        for i in range(n):
            ing["T%03d" % i] = {"trend": 0, "forza": 1 + i / n, "vol": 0.02 + i / n, "stag": None, "utile": 1, "az": None}
        return ing

    def test_soglie_e_segni(self):
        ing = self.universo()
        ing["BUONO"] = {"trend": 1, "forza": 9.0, "vol": 0.001, "stag": 0.8, "utile": 3, "az": -0.02}
        ing["CATTIVO"] = {"trend": -1, "forza": 0.1, "vol": 9.0, "stag": 0.3, "utile": -3, "az": 0.2}
        ing["SENZA_UTILE"] = {"trend": 1, "forza": 9.0, "vol": 0.001, "stag": 0.8, "utile": None, "az": None}
        ing["ROTTO"] = None
        s = Q.stati(ing)
        self.assertEqual((s["BUONO"]["st"], s["BUONO"]["pt"]), ("fav", 6))
        self.assertEqual(s["BUONO"]["e"], ["6 su 10", "1 su 11"])
        self.assertEqual((s["CATTIVO"]["st"], s["CATTIVO"]["pt"]), ("sfa", -6))
        self.assertEqual(s["CATTIVO"]["v"]["vol"], -1)                       # volatilita' alta = sfavorevole
        self.assertNotIn("SENZA_UTILE", s)                                   # mai uno stato senza l'utile
        self.assertNotIn("ROTTO", s)
        self.assertTrue(all(-6 <= x["pt"] <= 6 for x in s.values()))

    def test_universo_piccolo_niente_stati(self):
        self.assertEqual(Q.stati(self.universo(50)), {})

    def test_tutti_non_si_ferma(self):
        def prezzi(t):
            if t == "T001":
                raise ValueError("file rotto")
            return mesi(60, lambda i: 100 + i)
        s = Q.tutti(["T%03d" % i for i in range(200)], prezzi, lambda t: BIL, OGGI)
        self.assertEqual(len(s), 199)


if __name__ == "__main__":
    unittest.main()

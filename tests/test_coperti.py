# -*- coding: utf-8 -*-
"""v9.175 Treasury coperti dal cambio: prezzo sintetico IEF_H (portafogli.ief_coperto)."""
import unittest

from cot_radar import portafogli as P


class Coperti(unittest.TestCase):
    def setUp(self):
        self.d = ["2026-10-29", "2026-10-30", "2026-11-02", "2026-11-03", "2027-01-04", "2027-01-05"]
        self.ief = list(zip(self.d, [100.0, 101.0, 102.0, 101.0, 100.0, 100.0]))
        self.fx = dict(zip(self.d, [1.10, 1.20, 1.25, 1.30, 1.30, 1.40]))
        self.te = {d: 2.0 for d in self.d}
        self.tb = {d: 4.0 for d in self.d}

    def test_storico_coperto_live_senza(self):
        h = dict(P.ief_coperto(self.ief, self.fx, self.te, self.tb))
        # storico: il cambio si annulla (prezzo x cambio), cioe' in euro rende come IEF in dollari (+ carry minimo)
        r_eur = (h["2026-10-30"] / self.fx["2026-10-30"]) / (h["2026-10-29"] / self.fx["2026-10-29"]) - 1
        self.assertAlmostEqual(r_eur, 0.01, delta=0.001)
        # linea live (nov-dic 2026): rende esattamente come IEF, cambio compreso (niente riscritture)
        self.assertAlmostEqual(h["2026-11-03"] / h["2026-11-02"], 101 / 102, places=12)
        # da gennaio 2027 di nuovo coperto: il cambio non pesa
        r_eur = (h["2027-01-05"] / self.fx["2027-01-05"]) / (h["2027-01-04"] / self.fx["2027-01-04"]) - 1
        self.assertAlmostEqual(r_eur, 0.0, delta=0.001)

    def test_senza_dati(self):
        self.assertEqual(P.ief_coperto(self.ief, {}, self.te, self.tb), [])


if __name__ == "__main__":
    unittest.main()

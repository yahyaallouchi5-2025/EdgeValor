# -*- coding: utf-8 -*-
"""v9.146 soglia di ribilanciamento: un mercato che entra non resta mai a peso zero o negativo."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from cot_radar.portafogli import con_soglia  # noqa: E402


class TestConSoglia(unittest.TestCase):
    def test_entra_con_altri_fermi(self):
        # A e B vicini al peso (fermi = 100%): prima C restava ~0 o negativo
        out = con_soglia({"A": 0.5, "B": 0.5}, {"A": 0.49, "B": 0.49, "C": 0.02, "D": 0.0})
        self.assertTrue(all(w >= 0 for w in out.values()))
        self.assertAlmostEqual(out["C"], 0.02)

    def test_fermi_restano(self):
        out = con_soglia({"A": 0.51, "B": 0.29, "C": 0.2}, {"A": 0.5, "B": 0.4, "C": 0.1})
        self.assertEqual(out["A"], 0.51)
        self.assertAlmostEqual(sum(out.values()), 1.0)


if __name__ == "__main__":
    unittest.main()

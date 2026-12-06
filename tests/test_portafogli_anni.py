# v9.260 test di anni_mesi: rendimento in euro dei mesi chiusi raggruppato per anno solare
import unittest
from cot_radar.portafogli import anni_mesi


class _G:
    # finti giorni di borsa: un prezzo per giorno, rotazione il primo giorno di ogni mese
    def __init__(self, date):
        self.date = date


class TestAnniMesi(unittest.TestCase):
    def test_raggruppa_per_anno(self):
        date = ["2024-12-30", "2025-01-02", "2025-01-31", "2025-02-03", "2025-02-28", "2026-01-02", "2026-01-30"]
        g = _G(date)
        curva = [(d, 100 + i) for i, d in enumerate(date)]
        giorni_c = [1, 3, 5, len(date)]          # rotazioni gen 2025, feb 2025, gen 2026 + ultimo mese chiuso
        out = anni_mesi(g, giorni_c, curva, 2025)
        self.assertEqual(sorted(out), ["2025", "2026"])
        self.assertEqual(len(out["2025"]), 12)
        self.assertAlmostEqual(out["2025"][0], round((102 / 100 - 1) * 100, 1))
        self.assertIsNone(out["2025"][5])        # giugno non chiuso: None

    def test_anno_minimo(self):
        date = ["2024-12-30", "2025-01-02", "2025-01-31"]
        out = anni_mesi(_G(date), [1, 3], [(d, 100 + i) for i, d in enumerate(date)], 2026)
        self.assertEqual(out, {})


if __name__ == "__main__":
    unittest.main()

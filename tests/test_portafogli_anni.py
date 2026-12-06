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


class TestConfrontoEur(unittest.TestCase):
    # v9.260 mese in euro contro l'S&P 500 in euro: rendimento, drawdown e serie dal giorno prima della rotazione
    def test_mese(self):
        from cot_radar.portafogli import confronto_eur
        d = ["2026-01-30", "2026-02-02", "2026-02-03", "2026-02-27"]
        port = list(zip(d, [100, 110, 99, 105]))
        sp = list(zip(d, [200, 200, 220, 210]))
        (r, dd), s, serie = confronto_eur(port, sp, "2026-01-30", "2026-02-27")
        self.assertEqual(r, 5.0)
        self.assertEqual(dd, -10.0)                  # da 110 a 99
        self.assertEqual(s, {"r": 5.0, "dd": -4.5})  # da 220 a 210
        self.assertEqual(serie[0], ["2026-01-30", 0.0, 0.0])
        self.assertEqual(len(serie), 4)

    def test_curva_corta(self):
        from cot_radar.portafogli import confronto_eur
        self.assertIsNone(confronto_eur([("2026-01-30", 100)], [("2026-01-30", 100)], "2026-01-30", "2026-02-27"))


class TestDifesaCalo(unittest.TestCase):
    # v9.263 difesa dell'Aggressivo: punti dagli indici azionari tenuti al Treasury, fase dalla produzione industriale
    def test_sposta(self):
        from cot_radar.portafogli import difesa_calo
        p = difesa_calo({"SP500": 0.30, "NASDAQ": 0.10, "GOLD": 0.15, "US10Y": 0.05, "CASH": 0.40}, 0.10)
        self.assertAlmostEqual(p["US10Y"], 0.15)
        self.assertAlmostEqual(p["SP500"], 0.225)
        self.assertAlmostEqual(p["NASDAQ"], 0.075)
        self.assertAlmostEqual(sum(p.values()), 1.0)

    def test_niente_indici(self):
        from cot_radar.portafogli import difesa_calo
        p = {"GOLD": 0.5, "CASH": 0.5}
        self.assertEqual(difesa_calo(p, 0.10), p)

    def test_fasi(self):
        import os
        import tempfile
        from cot_radar.portafogli import fasi_crescita
        with tempfile.TemporaryDirectory() as d:
            righe = ["data,valore"]
            for a in (2024, 2025):
                for m in range(1, 13):
                    righe.append(f"{a}-{m:02d}-01,{100 + (a - 2024) * 12 + m - (6 if a == 2025 and m >= 6 else 0)}")
            open(os.path.join(d, "INDPRO.csv"), "w").write("\n".join(righe))
            f = fasi_crescita(d)
            self.assertIn("2025-12", f)
            self.assertTrue(f["2025-09"])    # crescita annua di luglio piu' bassa di aprile: in calo
            self.assertEqual(fasi_crescita(os.path.join(d, "manca")), {})

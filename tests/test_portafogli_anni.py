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


class TestProfiloRischio(unittest.TestCase):
    # v9.268 cattura dei rialzi e dei ribassi contro l'S&P 500, guadagni/perdite, liquidita' media
    def test_misure(self):
        from cot_radar.portafogli import profilo_rischio
        d, vp, vs = [], 100.0, 100.0
        for i in range(36):
            up = i % 3 != 0                          # 2 mesi su 3 l'S&P sale del 4%, 1 su 3 scende del 3%
            vs *= 1.04 if up else 0.97
            vp *= 1.02 if up else 0.99               # il portafoglio prende meta' dei rialzi e un terzo dei ribassi
            d.append(f"{2020 + i // 12}-{i % 12 + 1:02d}-28")
        cp = [(x, v) for x, v in zip(d, [100 * 1.0] + [0] * 0)]   # base
        p, s_ = [], []
        vp, vs = 100.0, 100.0
        for i, x in enumerate(d):
            if i:
                up = i % 3 != 0
                vs *= 1.04 if up else 0.97
                vp *= 1.02 if up else 0.99
            p.append((x, vp))
            s_.append((x, vs))
        r = profilo_rischio(p, s_, [("2020-01", {"CASH": 0.2}), ("2020-02", {"CASH": 0.4})])
        self.assertEqual(r["su"], 50)
        self.assertEqual(r["giu"], 33)
        self.assertEqual(r["liq"], 30)
        self.assertGreater(r["gp"], r["gp_sp"])

    def test_corto(self):
        from cot_radar.portafogli import profilo_rischio
        self.assertIsNone(profilo_rischio([("2020-01-01", 1)], [("2020-01-01", 1)], []))


class TestFrenoTech(unittest.TestCase):
    # v9.268 freno tecnologia: meta' di S&P 500 e Nasdaq-100 in liquidita'; stato dal rapporto QQQ/SPY
    def test_freno(self):
        from cot_radar.portafogli import freno_tech
        p = freno_tech({"SP500": 0.30, "NASDAQ": 0.10, "GOLD": 0.15, "CASH": 0.45})
        self.assertAlmostEqual(p["SP500"], 0.15)
        self.assertAlmostEqual(p["NASDAQ"], 0.05)
        self.assertAlmostEqual(p["CASH"], 0.65)
        self.assertAlmostEqual(sum(p.values()), 1.0)

    def test_stato(self):
        from cot_radar.portafogli import tecnologia_debole

        class G:
            pass
        g = G()
        g.p = {"SPY": [100.0] * 250, "QQQ": [100.0] * 240 + [90.0] * 10}   # il Nasdaq rallenta alla fine
        self.assertTrue(tecnologia_debole(g, 250))
        g2 = G()
        g2.p = {"SPY": [100.0] * 250, "QQQ": [100.0] * 240 + [110.0] * 10}
        self.assertFalse(tecnologia_debole(g2, 250))

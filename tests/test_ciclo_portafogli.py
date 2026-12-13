# v9.377 ciclo economico a 4 fasi nei portafogli Conservativo e Moderato
import os
import tempfile
import unittest

from cot_radar import portafogli as P


class Spostamento(unittest.TestCase):
    PESI = {"SP500": 0.20, "EAFE": 0.10, "US10Y": 0.20, "GOLD": 0.15, "COPPER": 0.02, "WTI": 0.03, "CASH": 0.30}

    def somma(self, p):
        return round(sum(p.values()), 6)

    def test_ripresa_verso_le_azioni(self):
        n = P.ciclo(self.PESI, "Ripresa", 0.10)
        self.assertAlmostEqual(n["SP500"] + n["EAFE"], 0.40)
        self.assertAlmostEqual(n["CASH"] + n["US10Y"], 0.40)
        self.assertEqual(self.somma(n), 1.0)

    def test_espansione_meta_dei_punti_a_rame_e_petrolio(self):
        n = P.ciclo(self.PESI, "Espansione", 0.10)
        self.assertAlmostEqual(n["COPPER"] + n["WTI"], 0.10)
        self.assertAlmostEqual(n["SP500"], 0.20)
        self.assertEqual(self.somma(n), 1.0)

    def test_stagflazione_verso_l_oro_e_rallentamento_verso_il_treasury(self):
        self.assertAlmostEqual(P.ciclo(self.PESI, "Stagflazione", 0.10)["GOLD"], 0.25)
        self.assertAlmostEqual(P.ciclo(self.PESI, "Rallentamento", 0.10)["US10Y"], 0.30)

    def test_arrivo_in_pausa_va_in_liquidita(self):
        senza = {k: v for k, v in self.PESI.items() if k not in ("COPPER", "WTI")}
        senza["CASH"] += 0.05
        n = P.ciclo(senza, "Espansione", 0.10)
        self.assertNotIn("COPPER", n)
        self.assertEqual(self.somma(n), 1.0)
        self.assertAlmostEqual(n["US10Y"] + n["CASH"], senza["US10Y"] + senza["CASH"])   # resta tra Treasury e liquidita'

    def test_non_toglie_piu_di_quello_che_c_e(self):
        n = P.ciclo({"SP500": 0.04, "GOLD": 0.16, "CASH": 0.80}, "Stagflazione", 0.10)
        self.assertAlmostEqual(n["SP500"], 0.0)
        self.assertAlmostEqual(n["GOLD"], 0.20)
        self.assertTrue(all(v >= -1e-9 for v in n.values()))

    def test_fase_sconosciuta_non_tocca_nulla(self):
        self.assertEqual(P.ciclo(self.PESI, None, 0.10), self.PESI)


class Fase(unittest.TestCase):
    def setUp(self):
        self.c, self.i = dict(P.CRESCITA_CALO), dict(P.INFL_SALE)

    def tearDown(self):
        P.CRESCITA_CALO.clear(); P.CRESCITA_CALO.update(self.c)
        P.INFL_SALE.clear(); P.INFL_SALE.update(self.i)

    def test_quattro_fasi_con_i_ritardi_giusti(self):
        P.CRESCITA_CALO.clear(); P.INFL_SALE.clear()
        P.CRESCITA_CALO["2026-12"] = False          # crescita: mese prima della rotazione
        P.INFL_SALE["2026-11"] = False              # inflazione: due mesi prima
        self.assertEqual(P.fase_ciclo("2027-01-04"), "Ripresa")
        P.INFL_SALE["2026-11"] = True
        self.assertEqual(P.fase_ciclo("2027-01-04"), "Espansione")
        P.CRESCITA_CALO["2026-12"] = True
        self.assertEqual(P.fase_ciclo("2027-01-04"), "Stagflazione")
        P.INFL_SALE["2026-11"] = False
        self.assertEqual(P.fase_ciclo("2027-01-04"), "Rallentamento")
        self.assertIsNone(P.fase_ciclo("2027-03-01"))       # dati mancanti: nessuno spostamento

    def test_solo_conservativo_e_moderato_e_mesi_live_intatti(self):
        per_id = {p["id"]: p for p in P.PROFILI}
        self.assertEqual({k for k, p in per_id.items() if p.get("ciclo")}, {"conservativo", "moderato"})
        self.assertTrue(P.ciclo_attivo(per_id["moderato"], "2015-06-01"))            # storico
        self.assertFalse(P.ciclo_attivo(per_id["moderato"], "2026-11-02"))           # mesi live gia' pubblicati
        self.assertFalse(P.ciclo_attivo(per_id["moderato"], "2026-12-01"))
        self.assertTrue(P.ciclo_attivo(per_id["moderato"], "2027-01-04"))
        self.assertFalse(P.ciclo_attivo(per_id["aggressivo"], "2027-01-04"))

    def test_inflazione_con_soglia_e_mese_mancante(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(P.fasi_inflazione(d), {})
            righe, v = ["data,valore"], 100.0
            for k in range(48):                      # 2 anni al 2% annuo, poi 2 anni al 6%
                v *= 1 + (0.02 if k < 24 else 0.06) / 12
                a, m = 2020 + k // 12, k % 12 + 1
                if (a, m) != (2023, 3):              # un mese mai pubblicato: si stima dai due vicini
                    righe.append("%d-%02d-01,%.4f" % (a, m, v))
            with open(os.path.join(d, "CPIAUCSL.csv"), "w") as f:
                f.write("\n".join(righe))
            out = P.fasi_inflazione(d)
            self.assertIn("2023-03", out)
            self.assertTrue(out["2023-06"])          # in salita di oltre 0,3 punti in 6 mesi
            self.assertTrue(out["2023-12"])


if __name__ == "__main__":
    unittest.main()

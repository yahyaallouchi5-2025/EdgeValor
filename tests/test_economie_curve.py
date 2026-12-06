# -*- coding: utf-8 -*-
"""v9.259 pendenza della curva 10 anni - 3 mesi del Quadro economico (economie.curva_10_3 e scarica_tassi)."""
import unittest

from cot_radar import economie as E


class Curva103(unittest.TestCase):
    def test_valore_anno_e_inversione(self):
        mesi = [f"{2020 + i // 12}-{i % 12 + 1:02d}" for i in range(36)]
        lungo = {m: 3.0 for m in mesi}
        breve = {m: (3.5 if i < 10 else 2.0) for i, m in enumerate(mesi)}   # invertita nei primi 10 mesi
        c = E.curva_10_3(lungo, breve, anni=5)
        self.assertEqual(c["mese"], mesi[-1])
        self.assertAlmostEqual(c["v"], 1.0)
        self.assertAlmostEqual(c["anno"], 1.0)
        self.assertEqual(c["ult_inv"], mesi[9])
        self.assertEqual(len(c["serie"]), 36)

    def test_solo_mesi_comuni_e_dati_corti(self):
        self.assertIsNone(E.curva_10_3({"2026-01": 3}, {"2026-01": 2}))
        lungo = {f"2025-{i:02d}": 4.0 for i in range(1, 13)} | {f"2026-{i:02d}": 4.0 for i in range(1, 11)}
        breve = {f"2025-{i:02d}": 3.0 for i in range(1, 13)} | {"2026-01": 3.0}   # il breve si ferma a gennaio
        c = E.curva_10_3(lungo, breve)
        self.assertEqual(c["mese"], "2026-01")            # ultimo mese con entrambe le serie, mai un mese inventato
        self.assertIsNone(c["ult_inv"])

    def test_scarica_tassi_legge_il_csv_di_fred(self):
        testo = "observation_date,X\n2026-09-01,4.10\n2026-10-01,.\n2026-11-01,4.25\n"
        d = E.scarica_tassi(get=lambda url, timeout=60: testo)
        self.assertEqual(len(d), len({x for c in E.TASSI.values() for x in c}))
        un = next(iter(d.values()))
        self.assertEqual(un, {"2026-09": 4.10, "2026-11": 4.25})   # "." (dato mancante) saltato


if __name__ == "__main__":
    unittest.main()

"""v9.233 acquisti di gruppo degli insider (insider_sec.gruppo / raccogli_gruppo)."""
import json
import os
import tempfile
import unittest
from datetime import date

from cot_radar import insider_sec as I

OGGI = date(2026, 12, 5)


def op(d, nome, val, ruolo="Consigliere", tipo="P", px=10.0):
    return {"d": d, "tipo": tipo, "nome": nome, "ruolo": ruolo, "px": px, "val": val}


class Gruppo(unittest.TestCase):
    def test_due_insider_bastano(self):
        g = I.gruppo([op("2026-11-20", "A", 50000, "CEO", px=12), op("2026-11-02", "B", 30000, px=10)], OGGI)
        self.assertEqual((g["chi"], g["val"], g["d1"], g["p1"], g["du"]), (2, 80000, "2026-11-02", 10, "2026-11-20"))
        self.assertEqual(g["ruoli"], ["Consigliere", "CEO"])

    def test_esclusi(self):
        # un solo insider, vendite, acquisti troppo piccoli, azionista oltre il 10%, operazioni vecchie
        self.assertIsNone(I.gruppo([op("2026-11-20", "A", 50000), op("2026-11-21", "A", 50000)], OGGI))
        self.assertIsNone(I.gruppo([op("2026-11-20", "A", 50000), op("2026-11-21", "B", 50000, tipo="S")], OGGI))
        self.assertIsNone(I.gruppo([op("2026-11-20", "A", 50000), op("2026-11-21", "B", 5000)], OGGI))
        self.assertIsNone(I.gruppo([op("2026-11-20", "A", 50000), op("2026-11-21", "B", 9e6, "Azionista oltre il 10%")], OGGI))
        self.assertIsNone(I.gruppo([op("2026-11-20", "A", 50000), op("2026-08-01", "B", 50000)], OGGI))

    def test_acquisto_programmato(self):
        ops = [op("2026-09-30", n, 40000) for n in "ABCDE"]
        self.assertIsNone(I.gruppo(ops, date(2026, 10, 15)))

    def test_etichetta(self):
        self.assertEqual(I.etichetta(-20, 5), "Dopo un forte ribasso")
        self.assertEqual(I.etichetta(3, 2), "Comprano in salita")
        self.assertEqual(I.etichetta(3, -4), "Comprano in discesa")

    def test_raccogli(self):
        tmp = tempfile.mkdtemp()
        os.makedirs(os.path.join(tmp, "pubblico", "insider"))
        with open(os.path.join(tmp, "pubblico", "indice.json"), "w") as f:
            json.dump({"titoli": [{"t": "AAA", "n": "Alfa", "p": 11.0, "v3m": -20, "t200": -5},
                                  {"t": "BBB", "n": "Beta", "p": 9.0, "v3m": 4, "t200": 3}]}, f)
        for t, g in (("AAA", {"chi": 2, "val": 900000, "d1": "2026-11-01", "p1": 10.0, "du": "2026-11-20", "ruoli": ["CEO"]}),
                     ("BBB", {"chi": 3, "val": 2000000, "d1": "2026-10-01", "p1": 10.0, "du": "2026-11-28", "ruoli": []}),
                     ("CCC", {"chi": 2, "val": 5e6, "d1": "2026-06-01", "p1": 1.0, "du": "2026-06-02", "ruoli": []}),
                     ("DDD", None)):
            with open(os.path.join(tmp, "pubblico", "insider", t + ".json"), "w") as f:
                json.dump({"t": t, "g": g}, f)
        self.assertEqual(I.raccogli_gruppo(tmp, OGGI), 2)          # CCC scaduto, DDD senza gruppo
        with open(os.path.join(tmp, "pubblico", "insider_gruppo.json")) as f:
            d = json.load(f)
        self.assertEqual([r["t"] for r in d["titoli"]], ["BBB", "AAA"])
        self.assertEqual(d["titoli"][1]["dal"], 10.0)
        self.assertEqual(d["titoli"][1]["tag"], "Dopo un forte ribasso")
        self.assertEqual(d["titoli"][0]["tag"], "Comprano in salita")


if __name__ == "__main__":
    unittest.main()

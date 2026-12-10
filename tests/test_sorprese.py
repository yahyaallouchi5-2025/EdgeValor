"""v9.340 esito quantitativo: le altre volte con il dato sopra/sotto le attese (sorprese.py)."""
import unittest

from cot_radar import sorprese


def cal(righe):
    return {"ev": {str(i): r for i, r in enumerate(righe)}}


class TestSorprese(unittest.TestCase):
    def test_esiti_prima_riga_e_fed(self):
        c = cal([["2024-01-11T13:30Z", "US", "inf", "CPI", "dic", 3.2, 3.4, 3.1, "%"],
                 ["2024-01-11T13:30Z", "US", "inf", "CPI", "dic", 3.8, 3.9, 4.0, "%"],     # seconda riga: ignorata
                 ["2024-02-13T13:30Z", "US", "inf", "CPI", "gen", 3.0, 2.9, 3.4, "%"],
                 ["2024-03-20T18:00Z", "US", "pol", "Tassi", "", 5.5, 5.5, 5.5, "%"],
                 ["2019-01-01T13:30Z", "US", "inf", "CPI", "x", 1, 2, 1, "%"]])          # prima del 2020: fuori
        e = sorprese.esiti(c)
        self.assertEqual(e[("2024-01-11T13:30Z", "CPI USA")], "sopra")
        self.assertEqual(e[("2024-02-13T13:30Z", "CPI USA")], "sotto")
        self.assertEqual(e[("2024-03-20T18:00Z", "Fed")], "invariati")
        self.assertEqual(len(e), 3)

    def test_calcola_conta_e_minimo(self):
        righe = [["2024-%02d-10T13:30Z" % m, "US", "inf", "CPI", "p", 3.0, 2.8, 3.0, "%"] for m in range(1, 10)]
        ev = [[r[0], "CPI USA", 0.2 if i < 7 else -0.1, 0.1, 0.3, 3.0, 0, -1] for i, r in enumerate(righe)]
        o = sorprese.calcola([{"s": "EURUSD.FOREX", "ev": ev}], cal(righe))
        h = o["CPI USA"]["sotto"]["m"]["EURUSD.FOREX"]["h"]
        self.assertEqual(h[0][:2], [7, 9])                     # 7 su 9 in rialzo a 60 minuti
        self.assertEqual(o["CPI USA"]["sotto"]["n"], 9)
        o2 = sorprese.calcola([{"s": "EURUSD.FOREX", "ev": ev[:5]}], cal(righe))
        self.assertEqual(o2, {})                               # meno di 8 casi: niente


if __name__ == "__main__":
    unittest.main()

# v9.425 calendario dei conti: un blocco rifiutato si rifa' a pezzi (e con 2 anni se serve)
import unittest
from datetime import date
from cot_radar import utili_az


class TestPezzi(unittest.TestCase):
    def test_blocco_ok(self):
        g = lambda p, q, **k: {"earnings": [{"code": "A.US"}]}
        self.assertEqual(len(utili_az.calendario(["A.US"], date(2026, 12, 16), get=g)["earnings"]), 1)

    def test_rifiutato_a_pezzi(self):
        chiamate = []
        def g(p, q, **k):
            s = q["symbols"].split(",")
            chiamate.append((len(s), q["from"]))
            if len(s) > utili_az.PEZZO:
                return None                               # il blocco intero viene rifiutato
            if "X.US" in s and q["from"] < "2024":
                return None                               # il pezzo con X passa solo con 2 anni
            return {"earnings": [{"code": x} for x in s]}
        gruppo = [f"T{i}.US" for i in range(20)] + ["X.US"]
        r = utili_az.calendario(gruppo, date(2026, 12, 16), get=g)
        self.assertEqual(sorted(x["code"] for x in r["earnings"]), sorted(gruppo))
        self.assertIn((5, "2024-12-16"), chiamate)        # ultimo pezzo (5 titoli) richiesto con 2 anni

    def test_tutto_rifiutato(self):
        self.assertIsNone(utili_az.calendario(["A.US"] * 12, date(2026, 12, 16), get=lambda *a, **k: None))


if __name__ == "__main__":
    unittest.main()

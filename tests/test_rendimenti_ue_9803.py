"""v9.803 rendimenti a 10 anni dalla BCE: lettura, aggiornamento prudente, tabella per la pagina."""
import os
import tempfile
import unittest
from datetime import date

from cot_radar import rendimenti_ue as R, storico


def csv_bce(fino=(2026, 11), paesi=R.PAESI, mesi=30):
    righe = ["KEY,REF_AREA,TIME_PERIOD,OBS_VALUE"]
    for p in paesi:
        a, m = fino
        for i in range(mesi):
            righe.append("x,%s,%d-%02d,%s" % (p, a, m, {"IT": 4.5, "DE": 3.3, "FR": 4.8, "ES": 3.9}[p]))
            a, m = (a, m - 1) if m > 1 else (a - 1, 12)
    return "\n".join(righe + ["x,IT,2026-10,", "x,GR,2026-11,3.1", "x,DE,2026,99"])


class Rendimenti(unittest.TestCase):
    def test_lettura(self):
        d = R.leggi_bce(csv_bce())
        self.assertEqual(sorted(d), ["DE", "ES", "FR", "IT"])
        self.assertEqual(d["IT"]["2026-11"], 4.5)

    def test_aggiorna(self):
        with tempfile.TemporaryDirectory() as c:
            chiamate = []

            def get(u):
                chiamate.append(u)
                return csv_bce()
            d = R.aggiorna(c, get, date(2026, 12, 5))
            self.assertEqual(R.leggi(c), d)
            self.assertIn("IRS", chiamate[0])
            R.aggiorna(c, get, date(2026, 12, 20))                       # il mese appena finito c'e' gia': nessuna richiesta
            self.assertEqual(len(chiamate), 1)
            meta = R.aggiorna(c, lambda u: csv_bce(paesi=("IT",)), date(2027, 1, 20))   # risposta a meta': resta tutto com'era
            self.assertEqual(meta, d)

            def rotto(u):
                raise OSError("rete")
            self.assertEqual(R.aggiorna(c, rotto, date(2027, 1, 20)), d)
            self.assertEqual(storico.scansione(c)[R.FILE][0], "2026-11-01")              # la sorveglianza lo vede
            with open(os.path.join(c, "DGS10.csv"), "w") as f:
                f.write("DATE,DGS10\n" + "\n".join("2026-11-%02d,5.0" % g for g in range(1, 21)) + "\n2026-12-01,9\n")
            q = R.calcola(c, scarica=False)
            self.assertEqual((q["US"][-1], q["IT"][-1], q["DE"][-1], q["m"][-1]), (5.0, 4.5, 3.3, "2026-11"))

    def test_vuoto(self):
        with tempfile.TemporaryDirectory() as c:
            self.assertIsNone(R.calcola(c, scarica=False))


if __name__ == "__main__":
    unittest.main()

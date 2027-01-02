"""v9.810 - Caffe', cacao, cotone e bestiame entrano nel quadro dell'agente con le chiusure del nostro archivio, e mai nella parte Basic."""
import csv
import os
import tempfile
import unittest
from datetime import date, timedelta

from cot_radar import agente_quadro as Q


def scrivi(cartella, ticker, n=600, fine=date(2026, 12, 31)):
    os.makedirs(os.path.join(cartella, "yahoo"), exist_ok=True)
    giorni, d = [], fine
    while len(giorni) < n:
        if d.weekday() < 5:
            giorni.append(d.isoformat())
        d -= timedelta(days=1)
    with open(os.path.join(cartella, "yahoo", ticker + ".csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["data", "prezzo"])
        for i, g in enumerate(reversed(giorni)):
            w.writerow([g, round(100 + i * 0.1 + (i % 5) * 0.4, 2)])


class Materie(unittest.TestCase):
    def test_dal_nostro_archivio(self):
        with tempfile.TemporaryDirectory() as c:
            scrivi(c, "KC=F")
            scrivi(c, "CT=F")
            scrivi(c, "HE=F", n=100)                       # storia troppo corta: fuori
            d1 = Q.materie(c)
            self.assertEqual(sorted(d1), ["cot:COFFEE", "cot:COTTON"])
            q = Q.calcola(d1)
            r = q["m"]["cot:COFFEE"]
            self.assertEqual(r["g"], "2026-12-31")
            self.assertIsNotNone(r["a20"])
            self.assertNotIn("cot:COFFEE", Q.parte_basic(q)["m"])

    def test_quotazioni_dei_contratti(self):
        with tempfile.TemporaryDirectory() as c:
            scrivi(c, "HG=F")
            scrivi(c, "ZW=F", fine=date(2026, 11, 30))     # ferma da un mese: non si dice
            with open(os.path.join(c, "DHHNGSP.csv"), "w", encoding="utf-8") as f:
                f.write("data,valore\n" + "".join("%s,%s\n" % ((date(2025, 1, 1) + timedelta(days=i)).isoformat(), "." if i == 5 else 3 + i % 7 / 10) for i in range(728)))
            r = Q.quotazioni(c, "2026-12-31")
            self.assertEqual(sorted(r), ["COPPER", "NATGAS"])
            self.assertEqual((r["COPPER"]["u"], r["COPPER"]["g"]), ("$/lb", "2026-12-31"))
            self.assertEqual(r["NATGAS"]["u"], "$/MMBtu")
            self.assertGreaterEqual(r["COPPER"]["hi"], r["COPPER"]["p"])
            q = Q.calcola({"cot:COFFEE": [["2025-01-%02d" % 1, 1, 1, 1, 1]]} and Q.materie(c) or {})
            self.assertIsNone(q)                            # senza mercati il quadro non nasce, e le quotazioni da sole non lo creano

    def test_senza_archivio(self):
        with tempfile.TemporaryDirectory() as c:
            self.assertEqual(Q.materie(c), {})


if __name__ == "__main__":
    unittest.main()

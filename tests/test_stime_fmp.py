# -*- coding: utf-8 -*-
"""v9.157 stime FMP: riconoscimento delle notizie, sorprese, file, chiave assente, errori."""
import json
import os
import sys
import tempfile
import unittest
from datetime import date, datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from cot_radar import stime_fmp as F  # noqa: E402
from cot_radar import sorveglianza as SV  # noqa: E402


def evento(d, nome, paese="US", st=1.0, ef=1.5, pr=0.9):
    return {"date": d, "event": nome, "country": paese, "estimate": st, "actual": ef, "previous": pr}


class TestStime(unittest.TestCase):
    def test_nomi(self):
        self.assertEqual(F.nome_registro({"country": "US", "event": "Non Farm Payrolls (Nov)"}), "NFP USA")
        self.assertEqual(F.nome_registro({"country": "US", "event": "Inflation Rate YoY"}), "CPI USA")
        self.assertEqual(F.nome_registro({"country": "EU", "event": "ECB Interest Rate Decision"}), "BCE")
        self.assertEqual(F.nome_registro({"country": "JP", "event": "BoJ Interest Rate Decision"}), "BoJ")
        self.assertIsNone(F.nome_registro({"country": "US", "event": "Crude Oil Inventories"}))
        self.assertIsNone(F.nome_registro({"country": "DE", "event": "Interest Rate Decision"}))

    def test_sorprese(self):
        r = [{"t": "2024-%02d-05T13:30Z" % m, "n": "NFP USA", "st": 100.0, "ef": 100.0 + m * 10, "pr": 0} for m in range(1, 11)]
        F.sorprese(r)
        self.assertEqual(r[0]["s"], 10.0)
        self.assertIsNotNone(r[0]["z"])

    def test_senza_chiave_spento(self):
        os.environ.pop("FMP_API_KEY", None)
        with tempfile.TemporaryDirectory() as d:
            self.assertIsNone(F.aggiorna(d))
            self.assertFalse(os.path.exists(os.path.join(d, "pubblico", "stime")))

    def test_file_e_errori(self):
        risposte = {"n": 0}
        def leggi(url):
            risposte["n"] += 1
            return json.dumps([evento("2026-11-07 13:30:00", "Non Farm Payrolls"), evento("2026-11-13 13:30:00", "Inflation Rate YoY"),
                               evento("2026-11-14 15:00:00", "Something Else")])
        with tempfile.TemporaryDirectory() as d:
            n = F.aggiorna(d, oggi=date(2026, 12, 2), leggi=leggi)
            self.assertEqual(n, 2)
            js = json.load(open(os.path.join(d, "pubblico", "stime", "calendario.json")))
            self.assertEqual({r["n"] for r in js["ev"]}, {"NFP USA", "CPI USA"})
            # errore di FMP: il file di prima resta
            n2 = F.aggiorna(d, oggi=date(2026, 12, 3), leggi=lambda u: json.dumps({"Error Message": "Invalid API KEY"}))
            self.assertIsNone(n2)
            self.assertEqual(len(json.load(open(os.path.join(d, "pubblico", "stime", "calendario.json")))["ev"]), 2)

    def test_spia(self):
        ad = datetime(2026, 12, 10, 8, tzinfo=timezone.utc)
        base = {"agg": "2026-12-10 03:00", "simboli": []}
        self.assertFalse(any("FMP" in x for x in SV.problemi(ad, orari=dict(base, _stime=None))))
        self.assertTrue(any("FMP" in x for x in SV.problemi(ad, orari=dict(base, _stime={"agg": "2026-12-05T02:00Z"}))))
        self.assertFalse(any("FMP" in x for x in SV.problemi(ad, orari=dict(base, _stime={"agg": "2026-12-09T02:00Z"}))))


if __name__ == "__main__":
    unittest.main()

# -*- coding: utf-8 -*-
"""v9.102 candele giornaliere EOD per oro e argento spot (stagionalita_orari.candele_eod)."""
import json
import os
import tempfile
import unittest
from datetime import date, timedelta

from cot_radar import stagionalita_orari as S


class TestEod(unittest.TestCase):
    def test_scrive_solo_giorni_feriali(self):
        g0 = date.today() - timedelta(days=79)          # v9.348 date recenti: i simboli fermi non scrivono il file
        righe = [{"date": (g0 + timedelta(days=i)).isoformat(), "open": 2000 + i, "high": 2010 + i, "low": 1990 + i,
                  "close": 2005 + i} for i in range(80)]
        with tempfile.TemporaryDirectory() as d:
            n = S.candele_eod("XAUUSD.FOREX", d, get=lambda p, q: righe)
            x = json.load(open(os.path.join(d, "d1", "XAUUSD.FOREX.json")))
        self.assertTrue(40 < n < 80)
        self.assertEqual(x["s"], "XAUUSD.FOREX")
        self.assertTrue(all(date.fromisoformat(r[0]).weekday() < 5 for r in x["d"]))

    def test_simbolo_fermo_niente_file(self):
        """v9.348 un simbolo fermo da anni (es. TON-USD.CC) non scrive il file: si passa al simbolo successivo."""
        g0 = date(2021, 6, 1)
        righe = [{"date": (g0 + timedelta(days=i)).isoformat(), "open": 2, "high": 3, "low": 1, "close": 2}
                 for i in range(120)]
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_eod("TON-USD.CC", d, giorni=4000, get=lambda p, q: righe), 0)
            self.assertFalse(os.path.exists(os.path.join(d, "d1", "TON-USD.CC.json")))

    def test_pochi_dati_niente_file(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_eod("XAUUSD.FOREX", d, get=lambda p, q: None), 0)
            self.assertFalse(os.path.exists(os.path.join(d, "d1")))


if __name__ == "__main__":
    unittest.main()


class TestCandeleFred(unittest.TestCase):
    """v9.348 tassi Fed Funds / SOFR da FRED: apertura = valore del giorno prima, giorni senza dato saltati."""

    def test_scrive_e_salta_i_vuoti(self):
        import json as _j
        from datetime import date, timedelta
        g0, righe, v = date(2026, 1, 5), ["observation_date,DFF"], 4.0
        for i in range(80):
            g = g0 + timedelta(days=i)
            v = 3.75 if i == 40 else v
            righe.append("%s,%s" % (g.isoformat(), "." if i == 10 else v))
        with tempfile.TemporaryDirectory() as d:
            n = S.candele_fred("DFF.FRED", d, leggi=lambda u: "\n".join(righe))
            dati = _j.load(open(os.path.join(d, "d1", "DFF.FRED.json")))["d"]
        self.assertEqual(n, len(dati))
        self.assertTrue(all(date.fromisoformat(r[0]).weekday() < 5 for r in dati))
        cambio = [r for r in dati if r[1] != r[4]]
        self.assertEqual(len(cambio), 1)
        self.assertEqual(cambio[0][1:], [4.0, 4.0, 3.75, 3.75])

    def test_pochi_dati_niente_file(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_fred("SOFR.FRED", d, leggi=lambda u: "observation_date,SOFR\n2026-01-05,4.3"), 0)

# -*- coding: utf-8 -*-
"""v9.481 storia lunga dei titoli (azioni.scarica_lunga, azioni.aggiorna_lunga): candele rettificate, rinnovo, file."""
import json
import os
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone

from cot_radar import azioni as a


def risposta(n=1500, valuta="USD", k_adj=0.5):
    """Risposta di Yahoo finta: n sedute feriali dal 2012, chiusura rettificata = meta' di quella grezza."""
    ts, o, h, l, c, adj, g = [], [], [], [], [], [], date(2012, 1, 2)
    while len(ts) < n:
        if g.weekday() < 5:
            i = len(ts)
            ts.append(int(datetime(g.year, g.month, g.day, 15, tzinfo=timezone.utc).timestamp()))
            o.append(100.0 + i); h.append(99.0 + i); l.append(103.0 + i); c.append(102.0 + i); adj.append((102.0 + i) * k_adj)
        g += timedelta(days=1)
    return {"chart": {"result": [{"meta": {"currency": valuta, "exchangeTimezoneName": "America/New_York"}, "timestamp": ts,
            "indicators": {"quote": [{"open": o, "high": h, "low": l, "close": c}], "adjclose": [{"adjclose": adj}]}}]}}


class TestStoriaLungaTitoli(unittest.TestCase):
    def test_candele_rettificate(self):
        r = a.scarica_lunga("AAPL", leggi=lambda url: risposta())
        self.assertEqual(len(r), 1500)
        self.assertEqual(r[0], ["2012-01-02", 50.0, 51.0, 50.0, 51.0])   # tutto riportato sulla chiusura rettificata; massimo e minimo contengono apertura e chiusura
        self.assertEqual(r[-1][4], (102.0 + 1499) * 0.5)

    def test_londra_in_sterline(self):
        r = a.scarica_lunga("SHEL.L", leggi=lambda url: risposta(valuta="GBp", k_adj=1.0))
        self.assertEqual(r[0][4], 1.02)

    def test_risposta_rotta(self):
        self.assertIsNone(a.scarica_lunga("X", leggi=lambda url: {"chart": {"result": None}}, tentativi=1, attesa=0))

    def test_file_rinnovo_e_solo_sedute_vecchie(self):
        oggi = date(2018, 6, 1)
        with tempfile.TemporaryDirectory() as d:
            n = []
            fonte = lambda t: n.append(t) or a.scarica_lunga(t, leggi=lambda url: risposta())
            self.assertTrue(a.aggiorna_lunga("AAPL", d, oggi, scarica=fonte))
            with open(os.path.join(d, "lunghi", "AAPL.json")) as fh:
                js = json.load(fh)
            self.assertEqual(js["al"], "2018-06-01")
            self.assertTrue(js["d"][-1][0] < (oggi - timedelta(days=a.LUNGA_FINO)).isoformat())   # solo le sedute vecchie
            self.assertTrue(len(js["d"]) >= a.LUNGA_MIN)
            self.assertFalse(a.aggiorna_lunga("AAPL", d, oggi + timedelta(days=10), scarica=fonte))   # non si richiede
            self.assertTrue(a.aggiorna_lunga("AAPL", d, oggi + timedelta(days=31), scarica=fonte))    # dopo 31 giorni si'
            self.assertEqual(len(n), 2)
            # scarico fallito: resta il file di prima
            a.aggiorna_lunga("AAPL", d, oggi + timedelta(days=90), scarica=lambda t: None)
            with open(os.path.join(d, "lunghi", "AAPL.json")) as fh:
                self.assertTrue(len(json.load(fh)["d"]) >= a.LUNGA_MIN)


if __name__ == "__main__":
    unittest.main()

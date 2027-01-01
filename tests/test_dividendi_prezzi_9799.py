# -*- coding: utf-8 -*-
"""v9.799 (quinta ispezione, 01/01/2027) 1) dividendi di Milano, Londra e Asia dalla risposta dei prezzi, senza richieste in piu';
2) la serie mensile chiude con l'ultima seduta del mese (MRNA: dicembre 250,86 con la chiusura del 31/12 a 255,01)."""
import json
import os
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone

from cot_radar import azioni as A, dividendi as D


def ts(g):
    return int(datetime.fromisoformat(g + "T08:00:00+00:00").timestamp())


class Risposta(unittest.TestCase):
    M = {"currency": "EUR", "exchangeTimezoneName": "Europe/Rome", "gmtoffset": 3600}

    def test_euro(self):
        res = {"events": {"dividends": {"1": {"amount": 0.26, "date": ts("2026-05-18")}, "2": {"amount": 0.25, "date": ts("2025-11-24")}, "3": {"amount": "x", "date": 1}}}}
        self.assertEqual(A.dividendi_risposta(res, self.M), [["2025-11-24", 0.25], ["2026-05-18", 0.26]])
        self.assertEqual(A.dividendi_risposta({}, self.M), [])

    def test_londra_pence(self):
        g = ["2025-02-13", "2025-05-15", "2025-08-14", "2025-11-13", "2026-02-12"]
        res = {"events": {"dividends": {str(i): {"amount": v, "date": ts(x)} for i, (x, v) in enumerate(zip(g, [28.0, 27.0, 26.5, 0.27, 27.4]))}}}
        r = A.dividendi_risposta(res, dict(self.M, currency="GBp", exchangeTimezoneName="Europe/London", gmtoffset=0))
        self.assertEqual([v for _, v in r], [0.28, 0.27, 0.265, 0.27, 0.274])

    def test_unione(self):
        v = [["2025-11-24", 0.25]]
        self.assertEqual(A.unisci_div(v, [["2025-11-26", 0.25]]), v)                       # lo stesso stacco, due giorni dopo
        self.assertEqual(len(A.unisci_div(v, [["2026-05-18", 0.26]])), 2)
        self.assertEqual(A.unisci_div(v, [["2024-01-01", 1]], True), [["2024-01-01", 1]])


class FileDividendi(unittest.TestCase):
    def test_da_prezzi(self):
        with tempfile.TemporaryDirectory() as c:
            os.makedirs(os.path.join(c, "grezzi"))
            oggi = date(2027, 1, 1)
            A._scrivi(os.path.join(c, "grezzi", "ENI.MI.json"), {"t": "ENI.MI", "valuta": "EUR", "div": [[f"{a}-{m}", 0.25] for a in range(2015, 2027) for m in ("05-20", "11-22")]})
            A._scrivi(os.path.join(c, "grezzi", "ZZZ.MI.json"), {"t": "ZZZ.MI", "valuta": "EUR", "div": []})
            r = D.aggiorna(c, el=[{"t": "ENI.MI"}, {"t": "ZZZ.MI"}, {"t": "NUL.MI"}], oggi=oggi)
            self.assertEqual(r["aggiornati"], 1)
            self.assertEqual(D.rendimento(c, "ENI.MI", 10.0, "EUR"), 5.0)
            self.assertIsNone(D.rendimento(c, "ZZZ.MI", 10.0, "EUR"))                       # nessuno stacco in archivio: mai uno 0%
            self.assertEqual(D.aggiorna(c, el=[{"t": "ENI.MI"}], oggi=oggi)["aggiornati"], 0)  # niente riscritture inutili
            self.assertEqual(json.load(open(D.file_titolo(c, "ENI.MI"), encoding="utf-8"))["freq"], 2)


class MesiChiusi(unittest.TestCase):
    def serie(self, k=1.0):
        d, g = [], date(2025, 1, 2)
        while g <= date(2026, 12, 31):
            if g.weekday() < 5:
                d.append([g.isoformat(), round(100 + (g - date(2025, 1, 1)).days * 0.1, 4) * k])
            g += timedelta(days=1)
        return d

    def test_dicembre(self):
        d = self.serie()
        m = [list(x) for x in A.mensile_da_giornaliero(d)]
        giusto = m[-1][1]
        m[-1][1] = 150.0                                                                     # il mese era rimasto al giorno dello scarico
        self.assertEqual(A.chiudi_mesi(m, d)[-1], ["2026-12", giusto])

    def test_mese_nuovo_e_scala(self):
        d = self.serie(0.5)                                                                  # frazionamento dopo l'ultimo scarico mensile
        m = [list(x) for x in A.mensile_da_giornaliero(self.serie())][:-1]
        r = A.chiudi_mesi(m, d)
        self.assertEqual(r[-1][0], "2026-12")
        self.assertAlmostEqual(r[-1][1], d[-1][1] * 2, places=3)
        self.assertEqual(A.chiudi_mesi([], d), [])
        self.assertEqual(A.chiudi_mesi(m, d[-10:]), m)


if __name__ == "__main__":
    unittest.main()

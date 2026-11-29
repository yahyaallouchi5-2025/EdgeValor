# -*- coding: utf-8 -*-
"""v9.89 insider dei titoli (cot_radar/insider_az.py): solo acquisti e vendite sul mercato, riepilogo a 90/180 giorni."""
import unittest
from datetime import date

from cot_radar import insider_az as I


class TestPulisci(unittest.TestCase):
    def test_acquisti_vendite_e_riepilogo(self):
        oggi = date(2026, 11, 29)
        righe = [
            {"transactionDate": "2026-11-20", "transactionCode": "P", "transactionAmount": 1000, "transactionPrice": 50,
             "ownerName": "Mario Rossi", "ownerTitle": "CEO"},
            {"transactionDate": "2026-10-01", "transactionCode": "S", "transactionAmount": -2000, "transactionPrice": 40,
             "ownerName": "Anna Bianchi", "ownerTitle": "CFO"},
            {"transactionDate": "2026-09-01", "transactionCode": "A", "transactionAmount": 5000, "transactionPrice": 0},
            {"transactionDate": "2026-04-01", "transactionCode": "P", "transactionAmount": 10, "transactionPrice": 10},
        ]
        rie, ult = I.pulisci(righe, oggi)
        self.assertEqual([o["tipo"] for o in ult], ["P", "S", "P"])           # il premio in azioni (A) non entra
        self.assertEqual(ult[1]["az"], 2000)
        self.assertEqual(rie["90"], {"acq": 1, "ven": 1, "v_acq": 50000, "v_ven": 80000, "chi_acq": 1})
        self.assertEqual(rie["180"]["acq"], 1)

    def test_ruoli_v3(self):
        # v9.92: "Vice President" non e' "Presidente"; le sigle contano; mai inglese grezzo
        from cot_radar.insider_az import ruolo
        self.assertEqual(ruolo("Senior Vice President", ""), "Vicepresidente")
        self.assertEqual(ruolo("SVP, GC and Government Affairs", ""), "Responsabile legale")
        self.assertEqual(ruolo("EVP & CFO", ""), "CFO")
        self.assertEqual(ruolo("TenPercentOwner", ""), "Azionista oltre il 10%")
        self.assertEqual(ruolo("See Remarks", "Director"), "Consigliere")
        self.assertEqual(ruolo("General Manager - Garmin Corp.", ""), "Dirigente")

    def test_vuoto(self):
        self.assertEqual(I.pulisci(None, date(2026, 11, 29))[1], [])


if __name__ == "__main__":
    unittest.main()

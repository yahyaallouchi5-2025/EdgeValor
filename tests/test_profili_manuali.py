# -*- coding: utf-8 -*-
"""v9.304 descrizioni scritte a mano per le aziende senza riassunto di Wikipedia (profili.unisci_manuale)."""
import json
import unittest
from datetime import date

from cot_radar import profili as P


class TestManuali(unittest.TestCase):
    M = {"testo": "Avio progetta e costruisce lanciatori spaziali.", "fondata": "1908", "sede": "Colleferro",
         "paese": "Italia", "ceo": ["Giulio Ranzo"], "fonte": "Sito ufficiale"}

    def test_profilo_vuoto(self):
        p = P.unisci_manuale({"t": "AVIO.MI", "vuoto": 1}, self.M, "AVIO.MI", date(2026, 12, 9))
        self.assertNotIn("vuoto", p)
        self.assertEqual(p["desc"]["testo"], self.M["testo"])
        self.assertEqual(p["desc"]["lingua"], "it")
        self.assertEqual(p["ceo"], ["Giulio Ranzo"])
        self.assertEqual(p["fondata"], "1908")

    def test_tiene_i_dati_di_wikidata(self):
        prima = {"t": "X", "desc": None, "isin": "IT0005119810", "fondata": "1912", "ceo": ["A B"]}
        p = P.unisci_manuale(prima, self.M, "X", date(2026, 12, 9))
        self.assertEqual(p["isin"], "IT0005119810")
        self.assertEqual(p["fondata"], "1912")           # il dato automatico resta
        self.assertEqual(p["ceo"], ["A B"])
        self.assertEqual(p["desc"]["testo"], self.M["testo"])

    def test_file_valido(self):
        with open(P.FILE_MANUALI, encoding="utf-8") as f:
            d = json.load(f)
        for t, m in d.items():
            self.assertTrue(m.get("testo"), t)
            self.assertGreater(len(m["testo"]), 60, t)


if __name__ == "__main__":
    unittest.main()

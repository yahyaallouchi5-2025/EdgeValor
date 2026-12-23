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
        self.assertEqual(p["fondata"], "1908")           # v9.574 il dato scritto a mano vince su quello automatico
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


class TestFattiAMano(unittest.TestCase):
    """v9.519 anno e sede scritti a mano: riempiono solo i campi vuoti, mai una scheda vuota."""

    def test_riempie_solo_i_vuoti(self):
        import json
        import os
        import tempfile
        from cot_radar import profili as P
        cart = tempfile.mkdtemp()
        os.makedirs(os.path.join(cart, "pubblico", "profili"))
        fl = lambda t: os.path.join(cart, "pubblico", "profili", t + ".json")
        json.dump({"t": "AAA", "desc": {"testo": "x"}, "fondata": "1900", "sede": None}, open(fl("AAA"), "w"))
        json.dump({"t": "BBB", "vuoto": 1}, open(fl("BBB"), "w"))
        ff = os.path.join(cart, "f.json")
        json.dump({"AAA": {"fondata": "1999", "sede": "Roma", "paese": "Italia"}, "BBB": {"fondata": "1950"}}, open(ff, "w"))
        self.assertEqual(P.completa_fatti(cart, ff), 1)
        a = json.load(open(fl("AAA")))
        self.assertEqual((a["fondata"], a["sede"], a["paese"]), ("1900", "Roma", "Italia"))
        self.assertNotIn("fondata", json.load(open(fl("BBB"))))

    def test_file_vero(self):
        import json
        from cot_radar import profili as P
        with open(P.FILE_FATTI, encoding="utf-8") as fh:
            F = json.load(fh)
        self.assertGreater(len(F), 50)
        for t, m in F.items():
            self.assertTrue(set(m) <= {"fondata", "sede", "paese"}, t)
            if m.get("fondata"):
                self.assertRegex(m["fondata"], r"^(1[6-9]|20)\d\d$", t)

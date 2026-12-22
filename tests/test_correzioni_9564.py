# v9.564 correzioni a mano dei profili: il valore scritto sostituisce quello automatico, null toglie il campo
import json, os, tempfile, unittest
from cot_radar import profili as P


class Correzioni(unittest.TestCase):
    def test_sostituisce_e_toglie(self):
        with tempfile.TemporaryDirectory() as cart:
            d = os.path.join(cart, "pubblico", "profili"); os.makedirs(d)
            f = os.path.join(d, "TRN.MI.json")
            json.dump({"t": "TRN.MI", "desc": {"testo": "x"}, "isin": "US8965221091", "paese": "Stati Uniti d'America", "sede": "Roma"}, open(f, "w"))
            c = os.path.join(cart, "c.json"); json.dump({"TRN.MI": {"isin": None, "paese": "Italia"}, "ZZZ": {"isin": None}}, open(c, "w"))
            self.assertEqual(P.correggi_profili(cart, c), 1)
            p = json.load(open(f))
            self.assertIsNone(p["isin"]); self.assertEqual(p["paese"], "Italia"); self.assertEqual(p["sede"], "Roma")
            self.assertEqual(P.correggi_profili(cart, c), 0)          # seconda volta: niente da cambiare

    def test_file_valido(self):
        C = json.load(open(P.FILE_CORREZIONI, encoding="utf-8"))
        self.assertGreater(len(C), 20)
        for t, m in C.items():
            self.assertTrue(set(m) <= set(P.CAMPI_CORREZIONE), t)
        self.assertEqual(C["TRN.MI"]["isin"], "IT0003242622")   # v9.568 confermato su OpenFIGI (Borsa Italiana)

    def test_anni_verificati(self):
        F = json.load(open(P.FILE_FATTI, encoding="utf-8"))
        self.assertEqual(F["WOSG.L"]["fondata"], "1924"); self.assertEqual(F["GIS"]["fondata"], "1928")

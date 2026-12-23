"""v9.593 pagina Mercati (41_hub_mercati.js): otto card, stessi dati delle schede, lucchetto al Basic, autocontrollo."""
from pathlib import Path
import unittest
RADICE = Path(__file__).resolve().parents[1]
L = lambda p: (RADICE / "web" / p).read_text(encoding="utf-8")
HUB = L("js/41_hub_mercati.js")


class MercatiNuovi(unittest.TestCase):
    def test_sei_card_piu_community_e_grafico(self):
        for k in ("mkt()", "assets()", "stag()", "volat()", "btc()", "paesi()"):
            self.assertIn(k + "{", HUB)
        self.assertIn('data-vai="idee"', HUB)
        self.assertIn("data-grafico", HUB)

    def test_conteggio_cot_unico(self):
        s = L("js/06_strumenti.js")
        self.assertEqual(s.count("SU=L.filter(a=>a.score>=15)"), 1)
        self.assertIn("ebCot.conta()", HUB)

    def test_basic_senza_numeri(self):
        self.assertIn("chiusa(k)?`<span class=\"hx-dn\">${DENTRO[k]", HUB)

    def test_ultimo_grafico(self):
        self.assertIn('localStorage.setItem("ebUltimoGrafico",spec)', L("js/12_grafico.js"))

    def test_disegni_vecchi_tolti(self):
        for x in (".hbart", ".hbico", ".hbnome"):
            self.assertNotIn(x, L("stile.css"))

    def test_autocontrollo(self):
        self.assertGreaterEqual(L("js/50_controlli.js").count('["Mercati, '), 7)


if __name__ == "__main__":
    unittest.main()

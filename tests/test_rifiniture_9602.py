# -*- coding: utf-8 -*-
"""v9.602 rifiniture: un solo lucchetto nell'Azionario Basic, niente titoli ripetuti, punto delle migliaia nei prezzi."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class Rifiniture(unittest.TestCase):
    def test_un_solo_lucchetto(self):
        self.assertIn('ebBlocco("Azionario completo"', leggi("js", "22_azioni.js"))
        self.assertNotIn("ebBlocco(", leggi("js", "22b_mag7.js"))
        self.assertNotIn("ebBlocco(", leggi("js", "22d_insider_gruppo.js"))
        self.assertIn("data-premium", leggi("js", "22d_insider_gruppo.js"))

    def test_titoli_non_ripetuti(self):
        self.assertIn('ebBlocco("",x,', leggi("js", "45_chiuse.js"))
        self.assertIn('"costo","idee"]', leggi("js", "03_navigazione.js"))

    def test_migliaia(self):
        for f in ("01_base.js", "04g_prezzi_lista.js", "13_verifica.js", "13c_candele.js", "22_azioni.js", "23_vetrina_top5.js"):
            self.assertIn('useGrouping:"always"', leggi("js", f), f)


if __name__ == "__main__":
    unittest.main()

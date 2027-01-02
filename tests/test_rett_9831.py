# -*- coding: utf-8 -*-
"""v9.831 le chiusure con cedole (rett/TLT.json) si chiedono accanto alla pagina del terminale: con "../rett/" il sito rispondeva 404 e tutto tornava in silenzio ai prezzi senza cedole."""
import os
import re
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Rett(unittest.TestCase):
    def test_percorso_e_registro(self):
        s = open(os.path.join(R, "web", "js", "01_base.js"), encoding="utf-8").read()
        self.assertIn('window.ebRett=t=>ebLeggi("rett/"+t+".json"', s)
        self.assertIn("ebErrore(\"Chiusure con cedole e dividendi", s)          # un file che manca va nel Registro anomalie
        for c in ("js", "agente"):
            for f in os.listdir(os.path.join(R, "web", c)):
                if f.endswith(".js"):
                    t = re.sub(r"//[^\n]*", "", open(os.path.join(R, "web", c, f), encoding="utf-8").read())
                    self.assertNotIn('"../rett/', t, f)


if __name__ == "__main__":
    unittest.main()

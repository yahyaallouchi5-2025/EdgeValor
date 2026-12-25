# -*- coding: utf-8 -*-
"""v9.627 Mercati: se la lettura delle ultime idee fallisce non deve ripartire a ogni disegno (ciclo infinito)."""
import os
import re
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


class HubIdee(unittest.TestCase):
    def test_ora_segnata_prima_della_lettura(self):
        with open(os.path.join(WEB, "js", "41_hub_mercati.js"), encoding="utf-8") as fh:
            s = fh.read()
        i, j = s.index("{ideeAl=Date.now();"), s.index("ebIdee.ultime(12).then")
        self.assertLess(i, j)                                   # prima l'ora, poi la lettura
        self.assertNotIn("X.idee=l;ideeAl=Date.now()", s)       # non piu' solo a lettura riuscita


if __name__ == "__main__":
    unittest.main()

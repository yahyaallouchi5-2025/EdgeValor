# -*- coding: utf-8 -*-
"""v9.389 INTEGRITA' DEI FILE DEL SITO (Ya, 14/12/2026, dopo il file del grafico svuotato per errore: "blindalo").
Se un file del terminale viene svuotato o tagliato, i test falliscono e il sito NON si pubblica (sito.yml esegue i test
prima di costruire la pagina): online resta la versione buona di prima."""
import os
import re
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
# file chiave -> dimensione minima (circa meta' di quella attuale) e funzioni che devono esserci
CHIAVE = {
    "js/13c_candele.js": (120000, ["tecSerie", "tecFin", "tecLeg", "tecMenu", "reazione", "carica", "indicatori", "filtri"]),
    "js/13d_indicatori.js": (4000, []),
    "js/22_azioni.js": (60000, ["bilancio", "bilancioMondo", "d1Di", "candele"]),
    "js/00t_lingua.js": (10000, []),
    "js/39_novita.js": (5000, []),
    "stile.css": (200000, []),
}


class Integrita(unittest.TestCase):
    def test_nessun_file_js_vuoto(self):
        for f in sorted(os.listdir(os.path.join(WEB, "js"))):
            if f.endswith(".js"):
                with self.subTest(f=f):
                    self.assertGreater(os.path.getsize(os.path.join(WEB, "js", f)), 200, f + " vuoto o quasi")

    def test_file_chiave_interi(self):
        for f, (minimo, funzioni) in CHIAVE.items():
            with self.subTest(f=f):
                testo = open(os.path.join(WEB, f), encoding="utf-8").read()
                self.assertGreater(len(testo), minimo, f + " tagliato")
                for n in funzioni:
                    self.assertRegex(testo, r"\bfunction\s+" + re.escape(n) + r"\s*\(", f + ": manca " + n)


if __name__ == "__main__":
    unittest.main()

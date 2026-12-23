"""v9.592 pagina Portafogli nuova (21_portafogli.js): titoli approvati, un solo punto per ogni numero, ripiego e autocontrollo."""
from pathlib import Path
import unittest
RADICE = Path(__file__).resolve().parents[1]
JS = (RADICE / "web/js/21_portafogli.js").read_text(encoding="utf-8")
CSS = (RADICE / "web/stile.css").read_text(encoding="utf-8")
CTRL = (RADICE / "web/js/50_controlli.js").read_text(encoding="utf-8")
LINGUA = (RADICE / "web/js/00s_lingua.js").read_text(encoding="utf-8")
NUOVA = JS[JS.index("const NP_TUTTI="):]


class PortafogliNuovi(unittest.TestCase):
    def test_titoli_approvati(self):
        for t in ("Asset allocation", "Dal vivo", "Simulato"):
            self.assertIn(t, NUOVA)
        for t in ("Cosa comprare e quanto", "Nel tempo", "caduta"):
            self.assertNotIn(t, NUOVA)

    def test_avanzo_scritto_una_volta(self):
        self.assertEqual(NUOVA.count("Restano sul conto"), 1)

    def test_se_si_rompe_torna_la_pagina_di_prima(self):
        self.assertIn("if(npOn())try{return disegnaN(p);}catch", JS)

    def test_sei_pannelli(self):
        for k in ("rotazioni", "rischio", "crisi", "confronto", "conto", "registro", "storico"):
            self.assertIn(k, NUOVA)

    def test_autocontrollo(self):
        self.assertGreaterEqual(CTRL.count('["Portafogli, '), 8)

    def test_inglese(self):
        for t in ("l'anno, costi inclusi", "Dal vivo", "Confronto profili", "avanzo delle quote intere"):
            self.assertIn(t, LINGUA)

    def test_stile(self):
        self.assertEqual(CSS.count("{"), CSS.count("}"))


if __name__ == "__main__":
    unittest.main()

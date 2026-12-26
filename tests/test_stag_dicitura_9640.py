"""v9.640 DICITURA DEL VERSO NELLA STAGIONALITA': "al ribasso" accanto a un rendimento medio positivo sembrava un errore.
Quando verso e segno della media non coincidono si scrive "sotto la media" / "sopra la media" (terminale e pagina condivisa)."""
import os, unittest
from cot_radar import pagine_pubbliche as PP
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Dicitura(unittest.TestCase):
    def test_terminale(self):
        s = open(os.path.join(QUI, "web/js/10c_stag_smart.js"), encoding="utf-8").read()
        self.assertIn('coerente=f.media==0||(f.media>0)==su', s)
        self.assertIn('T("storicamente sopra la media"):T("storicamente sotto la media")', s)
        self.assertIn("${dicitura(f)}</p>", s)
    def test_pagina_condivisa_stessa_regola(self):
        self.assertIn('(f.media==0||(f.media>0)==su)?(su?"al rialzo":"al ribasso"):(su?"sopra la media":"sotto la media")', PP.JS_STAG)
    def test_inglese(self):
        s = open(os.path.join(QUI, "web/js/00t_lingua.js"), encoding="utf-8").read()
        self.assertIn('"storicamente sotto la media":"historically below average"', s)
if __name__ == "__main__":
    unittest.main()

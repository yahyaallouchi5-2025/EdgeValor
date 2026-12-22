"""v9.567: nella pagina iniziale la data della prossima rotazione compare una volta sola, in chiusura."""
import re
import unittest

from test_apertura_9566 import pagina


class RotazioneUnaVolta(unittest.TestCase):
    def test_solo_in_chiusura(self):
        for lang, testo in (("it", "Prossima rotazione"), ("en", "Next rotation")):
            h = re.sub(r"<(script|style)[\s\S]*?</\1>", "", pagina(lang))
            self.assertNotIn(testo, h)
            fine = h[h.index('data-ev-vista="finale"'):]
            self.assertRegex(fine, r'<h2>[^\n]*white-space:nowrap">[^<]+</span>')

    def test_punto_e_area_seguono_la_linea(self):
        h = pagina("it")
        self.assertIn("clip-path 1.4s", h)
        self.assertNotIn("strokeDashoffset=t", h)


if __name__ == "__main__":
    unittest.main()

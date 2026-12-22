"""v9.569 pagina iniziale: Community nei due piani, garanzie dette una volta sola, sezioni con la luce dell'apertura."""
import re
import unittest

from test_apertura_9566 import pagina


class Piani(unittest.TestCase):
    def test_community_in_basic_e_premium(self):
        for lang, riga in (("it", "<b>Community</b>: analisi, commenti e replay dell'esito"),
                           ("en", "<b>Community</b>: analyses, comments and outcome replay")):
            h = pagina(lang)
            b, p = h[h.index('data-pos="basic"'):h.index('data-pos="premium"')], h[h.index('data-pos="premium"'):]
            self.assertIn(riga, b)
            self.assertIn(riga, p)
            for t in ("Paesi del mondo", "Potere d'acquisto", "Purchasing power", "Countries of the world"):
                self.assertNotIn(t, b)

    def test_garanzie_una_volta(self):
        h = re.sub(r"<(script|style)[\s\S]*?</\1>", "", pagina("it"))
        self.assertNotIn("Non siamo un broker", h)
        self.assertEqual(h.count("Non gestiamo denaro"), 1)


if __name__ == "__main__":
    unittest.main()

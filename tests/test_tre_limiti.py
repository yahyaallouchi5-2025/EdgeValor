# v9.536 quantita' con i tre limiti (Tom Basso): rischio, volatilita' (ATR 21) e peso 10% sulle azioni
import os, unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


class TestTreLimiti(unittest.TestCase):
    def test_calcolo(self):
        s = open(os.path.join(WEB, "js", "13c_candele.js"), encoding="utf-8").read()
        self.assertIn("function atrG(n)", s)                       # ATR con periodo a scelta
        self.assertIn("atrG(21)", s)                               # volatilita' su 21 giorni
        self.assertIn('sp0.t=="az"?o.cap*.1', s)                   # peso 10% solo su azioni ed ETF
        self.assertIn("rischio=m*rp", s)                           # vale il piu' piccolo
        self.assertIn("data-lim", s)                               # interruttore nella barra
        self.assertIn("lim.uguale", s)                             # v9.538 etichetta solo se il limite cambia la quantita'

    def test_css_telefono(self):
        c = open(os.path.join(WEB, "stile.css"), encoding="utf-8").read()
        self.assertIn(".vfc-dc .vfc-d3l{", c)
        self.assertIn('.vfc-dc.pos .vfc-dcp input[data-pk="cap"]{width:46px}', c)


if __name__ == "__main__":
    unittest.main()

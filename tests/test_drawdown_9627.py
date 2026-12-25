# -*- coding: utf-8 -*-
"""v9.627 Portafogli, grafico Simulato: fascia del drawdown sotto la curva, sullo stesso asse del tempo."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


class FasciaDrawdown(unittest.TestCase):
    def test_fascia_nel_grafico(self):
        with open(os.path.join(WEB, "js", "21_portafogli.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertIn("const sott=a=>{let mx=-1/0;return a.map(x=>{mx=Math.max(mx,x[1]);return [x[0],(x[1]/mx-1)*100];});}", s)
        self.assertIn("passo=dmin>-6?2:dmin>-15?5:dmin>-30?10:20,fondo=Math.floor(dmin/passo)*passo", s)   # scala a passi tondi
        self.assertIn('viewBox="0 0 ${W} ${HT}"', s)                       # il disegno e' piu' alto: comprende la fascia
        self.assertIn("||xx<18)return;", s)                                 # niente etichette tagliate sul bordo sinistro
        with open(os.path.join(WEB, "stile.css"), encoding="utf-8") as fh:
            self.assertIn(".phg-da{fill:rgba(242,113,107,.2)", fh.read())


if __name__ == "__main__":
    unittest.main()

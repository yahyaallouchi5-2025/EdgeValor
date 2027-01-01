# -*- coding: utf-8 -*-
"""v9.600 grafico dell'idea (pagina pubblica /idea/ e Community): gesti su grafico e assi, storia intera, prezzi tondi."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class GestiIdea(unittest.TestCase):
    def test_gesti_presenti(self):
        s = leggi("js", "44e_rivedi.js")
        for t in ("function iniziaDue", "function assi", "function verso", 'z=="prezzo"', 'data-rvz="0"', "gesturestart"):
            self.assertIn(t, s)

    def test_storia_intera(self):
        # la vista iniziale parte da "da", ma le candele prima restano raggiungibili
        self.assertIn("return {B:B,ip:ip,da:ip-np,lv:lv};", leggi("js", "44e_rivedi.js"))

    def test_schermo_intero_senza_scorrimento(self):
        self.assertIn(".ebrv.rvfs .rvgra canvas", leggi("stile.css"))


class ScalaSensata(unittest.TestCase):
    def test_mai_prezzi_negativi(self):
        # v9.604 il limite sta in un punto solo, applicato prima di ogni disegno
        s = leggi("js", "44e_rivedi.js")
        for t in ("function tieni(Q)", "S.ys=tieni(S.ys)", "if(A.pos&&lo<0)lo=0", "ALTMAX=2.5"):
            self.assertIn(t, s)
        self.assertIn("if(POS&&lo<0)", leggi("js", "13c_candele.js"))


class CostoErrori(unittest.TestCase):
    def test_pillola_e_riga(self):
        s = leggi("js", "13c_candele.js")
        for t in ("data-fp=", "Costo degli errori", 'x.fp?(EN?"off":"fuori"):(EN?"in":"dentro")', "Cost of mistakes"):
            self.assertIn(t, s)

    def test_tabella_mai_schiacciata(self):
        self.assertIn(".vfc-sim .vfc-galb>*{flex-shrink:0}", leggi("stile.css"))

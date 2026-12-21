# v9.535 un solo riquadro con Play nella pagina dell'idea (terminale e pagina pubblica /idea/)
import os, unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
leggi = lambda *p: open(os.path.join(WEB, *p), encoding="utf-8").read()


class TestPlayIdea(unittest.TestCase):
    def test_grafico_fermo_alla_pubblicazione(self):
        s = leggi("js", "13c_candele.js")
        self.assertIn("function ideaPlay(", s)
        self.assertIn("function ideaPrima(", s)
        self.assertIn("S.B[tf]=B0.slice(0,IDF.n)", s)          # il disegno vede solo le candele fino alla pubblicazione
        self.assertIn("ideaAvvia(tf);disegna();", s)

    def test_pulsante_nella_pagina_dell_idea(self):
        s = leggi("js", "44d_idee.js")
        self.assertIn('class="idplay"', s)
        self.assertIn("play:api=>", s)
        self.assertIn("ebRivedi.vecchie", s)                    # idee pubblicate prima: stato ricostruito

    def test_riquadro_unico_pagina_pubblica(self):
        s = leggi("js", "44e_rivedi.js")
        self.assertIn('data-rvv="img"', s)                      # "Analisi" riporta all'immagine
        self.assertIn("function forme(", s)                     # disegni dell'autore sulle candele
        self.assertIn("function anima(", s)
        self.assertNotIn('if(vedi)vista("gra");\n  return S;', s)   # non si apre piu' subito sul grafico: parte dall'analisi
        self.assertNotIn("rvdue", s)

    def test_css(self):
        c = leggi("stile.css")
        self.assertIn(".idplay{", c)
        self.assertIn(".idnum[hidden]{display:none}", c)


if __name__ == "__main__":
    unittest.main()

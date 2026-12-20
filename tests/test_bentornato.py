# v9.527 finestra "Bentornato" dopo la prova (web/js/36d_bentornato.js): controlli sul testo e sulla frequenza
import os, re, unittest
JS = os.path.join(os.path.dirname(__file__), "..", "web", "js", "36d_bentornato.js")

class TestBentornato(unittest.TestCase):
    def setUp(self):
        self.s = open(JS, encoding="utf-8").read()

    def test_al_massimo_tre_volte(self):
        # prima volta subito, poi dopo 7 e dopo altri 14 giorni: mai a ogni accesso
        self.assertIn("const PAUSE=[0,7,14]", self.s)

    def test_parole_vietate(self):
        for p in ("gratis", "gratuit", "non è un abbonamento", "ugchip"):
            self.assertNotIn(p, self.s.lower() if p != "ugchip" else self.s)

    def test_niente_commenti_a_meta_riga(self):
        # nel JS compatto un "//" a meta' riga spegnerebbe il resto del file
        for n, riga in enumerate(self.s.splitlines(), 1):
            codice = riga.split("/*")[0]
            if "//" in codice and not codice.strip().startswith("//"):
                self.fail("riga %d: '//' a meta' riga" % n)

if __name__ == "__main__":
    unittest.main()

# v9.534 occhio "Nascondi / Mostra" su tutti gli indicatori del grafico (non solo quelli del catalogo nuovo)
import os, unittest

C13 = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js", "13c_candele.js")


class TestOcchio(unittest.TestCase):
    def test_occhio_su_ogni_riga(self):
        s = open(C13, encoding="utf-8").read()
        self.assertIn('B1("vio"', s)                       # riga dell'elenco
        self.assertIn('V("vio"', s)                        # menu del tasto destro
        self.assertIn('a=="vio"&&r&&r.dataset.vi', s)      # clic sull'occhio
        self.assertIn("function disegna0(", s)             # il disegno vede i nascosti spenti
        self.assertIn('"ebIndNasc"', s)                    # la scelta resta nel browser


if __name__ == "__main__":
    unittest.main()

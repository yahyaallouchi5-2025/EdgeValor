"""v9.659 (Ya, 27/12/2026: "Carry? come comprenderlo a livello operativo?" e "spiegarlo in un unico punto"):
la lettura pratica del Carry sta nella (i) accanto al titolo della scheda Forex, e solo li'."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class CarryInfo(unittest.TestCase):
    def test_un_solo_punto(self):
        h, s = leggi("web/index.html"), leggi("web/js/05_forex.js")
        self.assertIn("interesse annuo sul valore della posizione, applicato dal broker ogni notte.", h)
        self.assertIn("comprando la coppia lo incassi e vendendola lo paghi", h)
        self.assertIn('<th class="num">Carry</th>', s)                               # nessuna seconda spiegazione
        self.assertNotIn("Interessi annui per chi compra la coppia", s)
        self.assertNotIn("consiglio", h[h.index('<section id="pairs">'):h.index('<section id="assets">')])
if __name__ == "__main__":
    unittest.main()

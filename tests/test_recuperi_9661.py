"""v9.661 (Registro anomalie del 27/12/2026): "Dati: usata la copia di riserva" non e' un guasto (il visitatore ha
avuto i dati dalla copia di riserva) e non entra nel conteggio rosso. Un errore vero di una sezione continua a contare."""
import unittest
from cot_radar import sorveglianza as S
class Recuperi(unittest.TestCase):
    def test_la_copia_di_riserva_non_conta(self):
        errori = [{"sezione": "Dati: usata la copia di riserva", "messaggio": "orari - HTTP 429 - orari/pubblico/impatto/valute.json", "n": 9}]
        self.assertEqual(S.problemi_terminale(errori), [])
    def test_un_errore_vero_conta_ancora(self):
        errori = [{"sezione": "Dati: usata la copia di riserva", "messaggio": "x", "n": 9},
                  {"sezione": "Metrica: Portafogli, dal vivo", "messaggio": "atteso a, mostrato b", "n": 4}]
        out = S.problemi_terminale(errori)
        self.assertEqual(len(out), 1)
        self.assertIn("Metrica: Portafogli, dal vivo", out[0])
if __name__ == "__main__":
    unittest.main()

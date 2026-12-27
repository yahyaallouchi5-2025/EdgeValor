"""v9.660 due anomalie del Registro del 27/12/2026.
1) "Portafogli, dal vivo: atteso ... mostrato ..." a ogni giro: i numeri del drawdown (v9.648) portavano il marcatore
   data-npv, riservato ai due rendimenti che il controllo 50_controlli.js confronta col dato.
2) "Bilancio Fed: in ritardo" per tutto il fine settimana di Natale: la tolleranza di 18 ore dopo l'uscita ora salta
   sabato, domenica e feste federali USA."""
import os, re, unittest
from datetime import datetime
from cot_radar import calendario as C
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class Anomalie(unittest.TestCase):
    def test_marcatore_solo_sui_due_rendimenti(self):
        s = leggi("web/js/21_portafogli.js")
        self.assertEqual(sorted(set(re.findall(r'data-npv="([^"$]+)"', s))), ["b", "p"])
        self.assertIn('[...document.querySelectorAll("[data-npv]")]', leggi("web/js/50_controlli.js"))   # il controllo li legge tutti
    def test_tolleranza_fed_a_natale(self):
        # uscita giovedi' 24/12/2026 16:30 NY; +18 ore = venerdi' 25 (Natale) -> sabato -> domenica -> lunedi' 28
        self.assertEqual(C.tolleranza_fed(18, datetime(2026, 12, 27, 12, 0)), 18 + 72)
    def test_tolleranza_fed_settimana_normale(self):
        # uscita giovedi' 10/12/2026; +18 ore = venerdi' 11, giorno lavorativo: restano 18 ore
        self.assertEqual(C.tolleranza_fed(18, datetime(2026, 12, 12, 12, 0)), 18)
    def test_non_e_ritardo_fino_a_lunedi(self):
        orig = C.utcnow
        try:
            C.utcnow = lambda: datetime(2026, 12, 27, 12, 0)                       # domenica: ancora in tolleranza
            f = C.weekly_schedule("2026-12-16", 3, 16, 30, 1, tolleranza_ore=C.tolleranza_fed(18), sposta=C.uscita_fed)
            self.assertFalse(f["late"])
            C.utcnow = lambda: datetime(2026, 12, 28, 18, 0)                       # lunedi' 13:00 di New York: scaduta
            f = C.weekly_schedule("2026-12-16", 3, 16, 30, 1, tolleranza_ore=C.tolleranza_fed(18), sposta=C.uscita_fed)
            self.assertTrue(f["late"])
        finally:
            C.utcnow = orig
if __name__ == "__main__":
    unittest.main()

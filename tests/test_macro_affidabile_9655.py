"""v9.655 (Ya, 27/12/2026: "se un dato non e' affidabile si scarta"): in "Prezzo e macro a confronto" entrano solo i
mercati dove il modello spiega almeno il 30% dei movimenti (R2 >= 0,30); gli esclusi si contano in una riga."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class MacroAffidabile(unittest.TestCase):
    def test_filtro_e_riga(self):
        s = leggi("web/js/07_macro.js")
        self.assertIn("const R2_MIN=.3,CON_MKT=", s)
        self.assertIn("TUTTI=CON_MKT.filter(a=>a.mkt.r2>=R2_MIN),ESCLUSI=CON_MKT.length-TUTTI.length,PRIMI=10;", s)
        self.assertIn("il modello spiega meno del 30% dei loro movimenti.</p>", s)
        self.assertIn('m.r2<.3?[2,"R² tra 0,10 e 0,30."]', s)     # stessa soglia del livello "alto" nel dettaglio
    def test_regola_sui_numeri_del_27_dicembre(self):
        r2 = {"BTC": .18, "AUD": .45, "CHF": .26, "GBP": .28, "EUR": .17, "DOW": .77, "SP500": .85, "NASDAQ": .73,
              "WTI": .51, "MXN": .30, "ZAR": .42, "NIKKEI": .31, "BRENT": .41, "CAD": .11, "JPY": .15, "NZD": .25,
              "BRL": .27, "ETH": .25, "NATGAS": .02, "DXY": .25}
        dentro = sorted(k for k, v in r2.items() if v >= .3)
        self.assertEqual(dentro, ["AUD", "BRENT", "DOW", "MXN", "NASDAQ", "NIKKEI", "SP500", "WTI", "ZAR"])
        self.assertEqual(len(r2) - len(dentro), 11)
if __name__ == "__main__":
    unittest.main()

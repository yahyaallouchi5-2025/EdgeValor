"""v9.656 (Ya, 27/12/2026: "se un dato non e' affidabile si scarta"; backtest su 8 anni con 2 anni fuori campione).
Il punteggio Mercato entra nel finale solo se il modello spiega almeno il 30% dei movimenti (config.MACRO_R2_MIN);
sotto la soglia il finale e' il solo COT. Stessa regola nella ricostruzione storica e nella vista Macro."""
import os, unittest
from unittest import mock
from cot_radar import analisi, config, mercato
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class Soglia(unittest.TestCase):
    def test_una_sola_soglia(self):
        self.assertEqual(config.MACRO_R2_MIN, 0.30)
        self.assertIn("const R2_MIN=.3,", leggi("web/js/07_macro.js"))                    # vista Macro: stessa soglia
        self.assertIn('a["macro"] = m["score"] if m and m.get("r2", 0) >= MACRO_R2_MIN else None', leggi("cot_radar/analisi.py"))
    def test_storico_con_la_stessa_regola(self):
        finto = (None, {"BTC": {"score": 100.0, "r2": 0.18}, "SP500": {"score": 60.0, "r2": 0.85}, "MXN": {"score": 86.0, "r2": 0.30}})
        with mock.patch.object(mercato, "market_model", return_value=finto):
            out = mercato.punteggi_storici({"DGS2": [("2026-01-02", 4.0)]}, {}, ["2026-12-15"])
        self.assertEqual(out["2026-12-15"], {"SP500": 60.0, "MXN": 86.0})                 # il Bitcoin (R2 0,18) resta fuori
    def test_interfaccia(self):
        self.assertNotIn("p.macro==null?'n/d'", leggi("web/js/05_forex.js"))              # niente "n/d" in tabella
        self.assertIn("FX_MKT=D.pairs.some(p=>p.macro!=null)", leggi("web/js/05_forex.js"))   # v9.657 colonna Mercato solo se serve
        # v9.690 anche la colonna COT si mostra solo con il mercato: senza, COT e Finale sono lo stesso numero
        self.assertIn("""${FX_MKT?'<th class="num">COT</th><th class="num">Mercato</th>':""}""", leggi("web/js/05_forex.js"))
        self.assertIn("Conta solo dove è affidabile", leggi("web/js/11_guida.js"))
        self.assertIn("Segnali: nuova regola sul punteggio Mercato", leggi("web/js/39_novita.js"))
if __name__ == "__main__":
    unittest.main()

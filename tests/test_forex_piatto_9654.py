"""v9.654 FOREX NELLE SETTIMANE SENZA SEGNALI (Ya, 27/12/2026: giro da analista sul terminale).
- Se tutte le coppie sono "Neutro" una riga in testa lo dice, con il punteggio piu' forte e la soglia del motore.
- La colonna Divergenza compare solo se almeno una coppia ha una divergenza; i filtri senza risultati sono spenti."""
import os, unittest
from cot_radar import config
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class ForexPiatto(unittest.TestCase):
    def test_soglia_uguale_al_motore(self):
        self.assertEqual(config.NORMAL, 25)
        self.assertIn("const FX_SOGLIA=25,", leggi("web/js/05_forex.js"))      # stessa soglia del motore (config.NORMAL)
    def test_riga_di_stato_colonna_e_filtri(self):
        s, h, css = leggi("web/js/05_forex.js"), leggi("web/index.html"), leggi("web/stile.css")
        self.assertIn('FX_DIV=D.pairs.some(p=>p.div),FX_SEGN=D.pairs.filter(p=>p.label!="NEUTRO").length;', s)
        self.assertIn("if(!D.pairs.length||FX_SEGN){el.hidden=true;return;}", s)                 # con segnali la riga non compare
        self.assertIn('${FX_DIV?"<th>Divergenza</th>":""}', s)
        self.assertIn('?" disabled":""}>', s)
        self.assertIn("drawTable();fxStato();", s)
        self.assertIn('<p class="fx-stato" id="fxstato" hidden></p>', h)
        self.assertIn("#filters button:disabled{opacity:.38;cursor:default;pointer-events:none}", css)
if __name__ == "__main__":
    unittest.main()

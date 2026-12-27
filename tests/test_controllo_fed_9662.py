"""v9.662: il controllo "Mercati, liquidita' della Fed" confronta la sigla mostrata nella card (QT, QE, Stabile) con
la stessa sigla ricavata dal dato. Prima confrontava col regime per esteso e sarebbe scattato come anomalia al primo
ritorno della Fed in QT o QE. Trovato dal giro di prova con il controllo delle metriche (27/12/2026)."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
REGOLA = '/^QT/.test(D.fed.regime)?"QT":/^Espansione/.test(D.fed.regime)?"QE":D.fed.regime.split(" (")[0]'
class ControlloFed(unittest.TestCase):
    def test_stessa_regola_della_card(self):
        self.assertIn(REGOLA, leggi("web/js/50_controlli.js"))
        self.assertIn('/^QT/.test(F.regime)?"QT":/^Espansione/.test(F.regime)?"QE":F.regime.split(" (")[0]', leggi("web/js/41_hub_mercati.js"))
    def test_martedi_in_inglese(self):
        # "mar" e' sia martedi' sia marzo: nei giorni della settimana della Volatilita' l'inglese deve dare Tue, non Mar
        self.assertIn('EB_LANG=="en"&&typeof EB_GG_IT!="undefined"&&EB_GG_IT[g.g])||g.g', leggi("web/js/13_verifica.js"))
        self.assertIn('mar:"Tue"', leggi("web/js/00p_lingua.js"))
if __name__ == "__main__":
    unittest.main()

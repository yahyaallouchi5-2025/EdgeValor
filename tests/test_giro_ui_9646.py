"""v9.646 DIFETTI TROVATI DA YA (foto dal telefono) E DAL GIRO COMPLETO DELL'INTERFACCIA.
- Volatilita', barre "Mese per mese": su schermo stretto i valori sotto 10 o piu' colonne erano attaccati ("102,8%59,6%");
- Correlazioni, selettore "Prezzi / Flussi COT": il testo su due righe usciva dalla pillola alta 36px (errore della v9.628);
- Mercati, card Macro: "QT (bilancio in riduzione)" troncato nello spazio del numero grande."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class GiroUI(unittest.TestCase):
    def test_barre_mensili_su_schermo_stretto(self):
        s = leggi("web/js/13_verifica.js")
        self.assertIn("stretto=items.length>=10&&(document.documentElement.clientWidth||innerWidth)<600", s)
        # v9.684: senza "%" ma CON il decimale (9,2 / 10,1): gli interi davano "9 9 9 10", senza informazione; a 10px ci stanno 12 colonne
        self.assertIn("<em>${stretto?fx(x.v,dec):fp(x.v,dec)}</em>", s)
        self.assertIn("in quel mese del calendario, in %, dal", s)                # l'unita' resta scritta nel titolo
    def test_selettore_correlazioni_su_una_riga(self):
        css = leggi("web/stile.css")
        self.assertIn(".wrap .cvista button{flex-direction:row;align-items:center;gap:6px;white-space:nowrap}", css)
        self.assertIn(".wrap .cvista button.on small{color:#04211e;opacity:.72}", css)   # sottotitolo leggibile sul turchese
        # la regola deve venire DOPO quella che fissa l'altezza dei selettori, altrimenti non vince
        self.assertLess(css.index(".wrap .vfswitch,.wrap .m7seg,.wrap .m7per,.wrap .phper{display:inline-flex"), css.index(".wrap .cvista button{flex-direction:row"))
    def test_card_macro_sigla(self):
        s = leggi("web/js/41_hub_mercati.js")
        self.assertIn('const breve=/^QT/.test(F.regime)?"QT":/^Espansione/.test(F.regime)?"QE":F.regime.split(" (")[0];', s)
        self.assertIn('`<em class="${ombra(F.nl4)}">${sg(F.nl4)}</em> in 4 settimane`', s)
if __name__ == "__main__":
    unittest.main()

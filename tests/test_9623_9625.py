# -*- coding: utf-8 -*-
"""25/12/2026, tre correzioni nate dalle prove di Ya sul Mac con Safari:
v9.623 installazione su misura del browser · v9.624 barre di scorrimento su Safari · v9.625 card di Mercati mai vuote."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class Installazione(unittest.TestCase):
    def test_riconosce_il_browser_e_da_i_passi_giusti(self):
        s = leggi("js", "46c_app.js")
        for pezzo in ("const browser=()=>", "function passiMiei(s){", "const legame=s=>", 'if(b=="interno")', '"Firefox non crea app dai siti"',
                      '"In basso a destra in Samsung Internet"', '"Altri strumenti › App › Installa questo sito come app"', "Scegli «Apri in Safari»"):
            self.assertIn(pezzo, s)

    def test_avviso_sul_legame_solo_per_i_programmi_che_si_possono_togliere(self):
        s = leggi("js", "46c_app.js")
        self.assertIn('if(b=="safari"||(s=="win"&&b=="edge")||(s=="android"&&b=="chrome")||s=="ios")return "";', s)
        self.assertIn("L'app si apre con #: se lo disinstalli non parte più.", s)
        self.assertIn('"L\'app si apre con #: se lo disinstalli non parte più.":"The app opens with #', leggi("js", "00s_lingua.js"))


class BarreSafari(unittest.TestCase):
    def test_barra_sottile_solo_dove_manca_scrollbar_width(self):
        c = leggi("stile.css")
        i = c.index("@supports not (scrollbar-width:thin){")
        blocco = c[i:c.index("\n}\n", i)]
        for sel in (".side.v2 .smezzo::-webkit-scrollbar", ".lscorri::-webkit-scrollbar", "::-webkit-scrollbar-thumb{background:rgba(62,64,68,.9)"):
            self.assertIn(sel, blocco)
        self.assertIn(".side.v2 .spiede::before{content:\"\"", c)          # sfumatura in fondo che non dipende dalla maschera


class CardMercati(unittest.TestCase):
    def test_attesa_memoria_e_tetto_alle_letture(self):
        s = leggi("js", "41_hub_mercati.js")
        self.assertIn('const KD="ebHubDati"', s)
        self.assertIn("const N={vix:0,graf:{}};let attesa=null;", s)
        self.assertIn("N.vix<2", s)
        self.assertIn("(N.graf[s]||0)<2", s)
        self.assertIn('X.ko.vix?"non disponibile ora":"in aggiornamento"', s)
        self.assertIn('`<span class="hx-tpl">${VELO.grafico}</span>`', s)
        self.assertNotIn('X.spec=s;X.graf=null;', s)                        # il dato vecchio non si butta prima di avere il nuovo
        self.assertIn(".hx-sk{", leggi("stile.css"))


if __name__ == "__main__":
    unittest.main()


class CardCrypto(unittest.TestCase):
    """v9.626 la card Crypto di Mercati mostra la valutazione on-chain vera di Bitcoin."""

    def test_zone_come_nella_scheda_crypto_e_riserva_senza_dati(self):
        s = leggi("js", "41_hub_mercati.js")
        self.assertIn('const Z=[[1,"Sottovalutato","up",V],[2.4,"Neutro","",G],[3.5,"Caro","hx-ar","#e9b44c"],[Infinity,"Molto caro","down",R]]', s)
        self.assertIn("if(!O||!(O.mvrv>0))return [\"Bitcoin\"", s)             # senza on-chain: la card di prima
        self.assertIn(".hx-z{", leggi("stile.css"))

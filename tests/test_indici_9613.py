# -*- coding: utf-8 -*-
"""v9.613 card degli indici (Ya: "quei numeri non sapevo che erano i prezzi"): il valore porta l'unita', le variazioni
stanno in righe etichetta-valore e la variazione giornaliera dice "Oggi" solo quando il dato e' davvero di oggi."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class CardIndici(unittest.TestCase):
    def test_valore_con_unita_e_tre_righe(self):
        s = leggi("js", "22_azioni.js")
        self.assertIn('<small>${T("punti")}</small>', s)
        for riga in ('data-k="e">${giornoIdx(i)}', 'data-k="g">${varIdx(i)}', 'T("Da gennaio")', '${pc(i.v1a)}'):
            self.assertIn(riga, s)
        self.assertNotIn('data-k="g">oggi ', s)                       # "oggi" fisso: sbagliato a mercato chiuso

    def test_oggi_solo_se_il_dato_e_di_oggi(self):
        s = leggi("js", "22_azioni.js")
        self.assertIn('const gd=l&&l.g!=null?l.gg||og:i.data;if(!gd||gd==og)return T("Oggi");', s)   # v9.798 anche il prezzo live ha il suo giorno
        self.assertIn('timeZone:"Europe/Rome"', s[s.index("const giornoIdx"):s.index("const giornoIdx") + 200])

    def test_aggiornamento_live_non_riscrive_l_etichetta_nel_numero(self):
        self.assertIn('c.dataset.k=="g"?varIdx(i):c.dataset.k=="e"?giornoIdx(i):valIdx(i)', leggi("js", "22_azioni.js"))

    def test_stile_e_inglese(self):
        self.assertIn(".azi .azsp{position:static;width:100%", leggi("stile.css"))
        self.assertIn('"gen feb mar apr mag giu lug ago set ott nov dic":"Jan Feb Mar', leggi("js", "00s_lingua.js"))


if __name__ == "__main__":
    unittest.main()

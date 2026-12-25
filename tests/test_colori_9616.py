# -*- coding: utf-8 -*-
"""v9.616 Stagionalita': ogni valore con il segno ha il colore deciso sul numero arrotondato (come lo zero di COT Live)."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class ColoriStagionalita(unittest.TestCase):
    def test_colore_sul_numero_arrotondato(self):
        s = leggi("js", "10_stagionalita.js")
        self.assertIn('const cl=(v,d=2)=>{v=ebZ(v,d);return v>0?"up":v<0?"down":"";};', s)
        for pezzo in ('class="num ${cl(g.media,3)}"', 'class="num ${cl(g.rec,3)}"', '<small class="${cl(m.med,1)}">'):
            self.assertIn(pezzo, s)
        self.assertNotIn('g.media>0?"up"', s)                        # colore sul numero grezzo: "0,000%" restava colorato

    def test_stile_dei_mesi(self):
        self.assertIn(".mese small.up{color:var(--b);font-weight:600}.mese small.down{color:var(--s);font-weight:600}", leggi("stile.css"))


if __name__ == "__main__":
    unittest.main()

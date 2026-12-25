# -*- coding: utf-8 -*-
"""v9.606 Community riordinata e freccia indietro nell'app installata sul computer."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class Community(unittest.TestCase):
    def test_filtri(self):
        s = leggi("js", "44d_idee.js")
        for t in ("data-mercato", 'class="idvers"', "[data-dir]", '" n"+S.lista.length'):
            self.assertIn(t, s)
        self.assertNotIn("[data-mer]", s)

    def test_freccia_indietro(self):
        self.assertIn("function segnaIndietro()", leggi("js", "03_navigazione.js"))
        self.assertIn('class="hdind"', leggi("js", "03d_testata.js"))
        self.assertIn("html.eb-app .hdind", leggi("stile.css"))


if __name__ == "__main__":
    unittest.main()

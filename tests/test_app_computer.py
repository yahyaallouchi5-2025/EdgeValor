# -*- coding: utf-8 -*-
"""v9.603 installare EdgeValor sul computer: riquadro per Chrome (un clic), Safari su Mac (due passi) e altri browser."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class AppComputer(unittest.TestCase):
    def test_casi_presenti(self):
        s = leggi("js", "46c_app.js")
        for t in ("function apriPc", "function disegnaPc", 'navigator.maxTouchPoints>1', "Aggiungi al Dock", "pc:apriPc", '"ebAppPc"'):
            self.assertIn(t, s)

    def test_inglese(self):
        s = leggi("js", "00l_lingua.js")
        for t in ("EdgeValor on your Mac", "Add to Dock", "Opens from the Dock, in its own window."):
            self.assertIn(t, s)


if __name__ == "__main__":
    unittest.main()

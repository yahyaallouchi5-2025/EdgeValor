# -*- coding: utf-8 -*-
"""v9.605 installare EdgeValor: una finestra per iPhone, Android, Mac e Windows, sempre raggiungibile."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def leggi(*p):
    with open(os.path.join(WEB, *p), encoding="utf-8") as fh:
        return fh.read()


class InstallaApp(unittest.TestCase):
    def test_quattro_dispositivi(self):
        s = leggi("js", "46c_app.js")
        for t in ('ios:"iPhone",android:"Android",mac:"Mac",win:"Windows"', "function linguette", "async function installa", "apqr", "navigator.share"):
            self.assertIn(t, s)
        self.assertNotIn("ebAppPc", s)          # niente secondo riquadro

    def test_sempre_raggiungibile(self):
        self.assertIn('id="appapri"', leggi("index.html"))
        self.assertIn('data-k="appapri"', leggi("js", "03d_testata.js"))
        self.assertIn("html.eb-app .hdapp", leggi("stile.css"))

    def test_inglese(self):
        s = leggi("js", "00l_lingua.js")
        for t in ("Install EdgeValor", "Scan with your camera", "Send the link to your computer"):
            self.assertIn(t, s)


if __name__ == "__main__":
    unittest.main()

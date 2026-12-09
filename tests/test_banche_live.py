# -*- coding: utf-8 -*-
"""v9.320 decisioni Fed/BCE dal comunicato ufficiale: lettura del testo e tenuta agli errori (mai eccezioni)."""
import unittest
from unittest import mock

from cot_radar import banche_live as B

RSS_FED = """<rss><channel><item><title>Federal Reserve issues FOMC statement</title>
<link><![CDATA[https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm]]></link>
<pubDate><![CDATA[Wed, 9 Dec 2026 19:00:00 GMT]]></pubDate></item></channel></rss>"""
TESTO_FED = "<p>the Committee decided to raise the target range for the federal funds rate by 1/4 percentage point to 4 to 4-1/4 percent.</p>"


class TestLettura(unittest.TestCase):
    def test_fed(self):
        self.assertEqual(B.leggi_fed(TESTO_FED), (4.0, 4.25, 0.25))
        self.assertEqual(B.leggi_fed("decided to maintain the target range for the federal funds rate at 3-3/4 to 4 percent"), (3.75, 4.0, 0.0))
        self.assertEqual(B.leggi_fed("decided to lower the target range for the federal funds rate by 1/2 percentage point to 4-3/4 to 5 percent"), (4.75, 5.0, -0.5))
        self.assertIsNone(B.leggi_fed("testo diverso"))

    def test_bce(self):
        self.assertEqual(B.leggi_bce("decided to keep the three key ECB interest rates unchanged. The interest rates on the deposit facility, "
                                     "the main refinancing operations and the marginal lending facility will remain unchanged at 2.00%, 2.15% and 2.40% respectively."), (2.0, 0.0))
        self.assertEqual(B.leggi_bce("decided to lower the deposit facility rate – the rate through which the Governing Council steers the stance – by 25 basis points. "
                                     "The interest rates on the deposit facility, the main refinancing operations and the marginal lending facility will be decreased to 2.25%, 2.40% and 2.65% respectively"), (2.25, -0.25))
        self.assertIsNone(B.leggi_bce("testo diverso"))


class TestFlusso(unittest.TestCase):
    def test_nuovo_comunicato(self):
        with mock.patch.object(B, "_scarica", side_effect=lambda u, timeout=15: RSS_FED if u == B.FED_RSS else TESTO_FED if "monetary" in u else None):
            r = B.calcola()
        self.assertEqual(r["fed"]["data"], "2026-12-09")
        self.assertEqual((r["fed"]["lo"], r["fed"]["hi"], r["fed"]["var"]), (4.0, 4.25, 0.25))
        self.assertNotIn("bce", r)

    def test_stesso_comunicato_una_sola_chiamata(self):
        prima = {"fed": {"id": "https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm", "lo": 4.0}}
        chiamate = []
        def finta(u, timeout=15):
            chiamate.append(u)
            return RSS_FED if u == B.FED_RSS else None
        with mock.patch.object(B, "_scarica", side_effect=finta):
            r = B.calcola(prima)
        self.assertEqual(r["fed"], prima["fed"])
        self.assertEqual(chiamate, [B.FED_RSS, B.BCE_RSS])     # nessuna pagina del comunicato riscaricata

    def test_errori_tengono_il_giro_prima(self):
        prima = {"fed": {"id": "x", "lo": 3.75}, "bce": {"id": "y", "v": 2.0}}
        with mock.patch.object(B, "_scarica", return_value=None):
            self.assertEqual(B.calcola(prima), prima)
        with mock.patch.object(B, "_scarica", side_effect=RuntimeError("rotto")):
            self.assertEqual(B.calcola(prima), prima)
        with mock.patch.object(B, "_scarica", side_effect=lambda u, timeout=15: RSS_FED if u == B.FED_RSS else "pagina cambiata"):
            self.assertEqual(B.calcola(prima)["fed"], prima["fed"])


if __name__ == "__main__":
    unittest.main()

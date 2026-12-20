"""v9.499 prove: pagina pubblica dell'idea stile TradingView, pagina di stato, fondo pagina unico (anche in inglese)."""
import os
import re
import tempfile
import unittest
from unittest import mock

from cot_radar import pagine_pubbliche as pp
from cot_radar import vetrina, vetrina_en

HOME = ("<html><head><title>x</title><style></style></head><body>"
        + vetrina.PIEDE.replace("{{TELEGRAM}}", "https://t.me/x").replace("{{ANNO}}", "2026") + "</body></html>")


class PaginePubbliche(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        with mock.patch.object(pp, "_idee_pubbliche", return_value=[{"id": 7, "titolo": "BTC Long", "nome": "Bitcoin",
                                                                    "nick": "Yahya", "testo": "x", "img": "abc"}]):
            pp.crea(self.dir, HOME)

    def leggi(self, *p):
        with open(os.path.join(self.dir, *p, "index.html"), encoding="utf-8") as f:
            return f.read()

    def test_idea_senza_rumore(self):
        h = self.leggi("idea", "7")
        self.assertNotIn('id="ipcp">Copia link', h)                 # tolto il pulsante grande in testa
        self.assertNotIn("Community EdgeValor</a>", h)
        self.assertIn('class="ipv"', h)
        self.assertIn("Scrivi un commento", h)                       # casella dei commenti aperta anche ai visitatori
        self.assertIn("follower", h)                                 # scheda dell'autore
        self.assertIn('og:image', h)                                 # anteprima del link resta

    def test_pagina_di_stato(self):
        h = self.leggi("stato")
        self.assertIn("Stato dei servizi", h)
        self.assertIn("/stato.json", h)
        self.assertIn("auth/v1/health", h)
        self.assertIn('name="robots" content="noindex"', h)

    def test_fondo_pagina_nelle_pagine_interne(self):
        h = self.leggi("prezzi")
        self.assertEqual(h.count("<footer"), 1)
        self.assertIn('href="/stato/"', h)
        self.assertIn("Politiche e sicurezza", h)


class FondoPagina(unittest.TestCase):
    def test_solo_pagine_esistenti(self):
        link = re.findall(r'<nav[^>]*>.*?</nav>', vetrina.PIEDE, re.S)
        tutti = re.findall(r'href="(/[^"#]*)', "".join(link))
        for l in tutti:                                              # solo pagine che il sito crea davvero
            self.assertIn(l, ("/terminale/", "/prezzi/", "/metodo/", "/cot/", "/chi-siamo/", "/faq/", "/legale/", "/stato/"))

    def test_inglese_completo(self):
        en = vetrina_en.traduci('<html lang="it"><body>' + HOME[HOME.index("<footer"):])
        self.assertIsNotNone(en)
        vis = re.sub(r"<!--.*?-->|<(style|script)\b.*?</\1>|<[^>]+>", " ", en, flags=re.S)
        for it in ("Seguici", "Prodotto", "Società", "Politiche", "Avvertenze", "Tutti i diritti", "Il terminale", "Stato dei servizi"):
            self.assertNotIn(it, vis)
        self.assertIn("Follow us", vis)
        self.assertIn("Italiano", vis)


if __name__ == "__main__":
    unittest.main()

# -*- coding: utf-8 -*-
"""Test delle statistiche anonime (web/statistiche.js inserito da pagina.statistiche()). Nessuna rete.
Lancia: python -m unittest tests.test_statistiche -v"""
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from cot_radar import pagina, vetrina  # noqa: E402


class Statistiche(unittest.TestCase):
    def test_id_vuoto_statistiche_spente(self):
        with mock.patch.object(pagina, "STATISTICHE_ID", ""):
            js = pagina.statistiche()
        self.assertIn('var ID="";', js)                    # nessun ID: lo script di Umami non si carica
        self.assertNotIn("__STAT_ID__", js)

    def test_id_inserito_e_ripulito(self):
        with mock.patch.object(pagina, "STATISTICHE_ID", "1a2b-3c4d\";alert(1)//"):
            js = pagina.statistiche()
        self.assertIn('var ID="1a2b-3c4dalert1";', js)     # solo lettere, cifre e trattini: niente codice iniettato

    def test_conta_su_tutti_gli_indirizzi(self):
        """v9.611 Umami scarta le visite dagli indirizzi non elencati: ogni dominio del sito deve esserci."""
        js = pagina.statistiche()
        for d in ("edgevalor.com", "www.edgevalor.com"):
            self.assertIn('"%s"' % d, js)
        self.assertIn('DOMINI.join(",")', js)
        self.assertNotIn("DOMINIO", js)

    def test_presenti_nelle_pagine_pubbliche(self):
        from cot_radar import pagine_pubbliche
        with open(pagine_pubbliche.__file__, encoding="utf-8") as fh:
            self.assertIn('"\\n<script>" + statistiche() + "</script></body></html>"', fh.read())

    def test_percorso_del_pagamento(self):
        with open(os.path.join(pagina.WEB_DIR, "js", "46_abbonamento.js"), encoding="utf-8") as fh:
            s = fh.read()
        for p in ("aperto", "paypal", "chiuso", "pagato", "errore"):
            self.assertIn('passo("%s")' % p, s)

    def test_presenti_in_terminale_e_landing(self):
        self.assertIn("window.ebStat", pagina.template())
        html = vetrina.html({"data": {"assets": {}, "pairs": []}})
        self.assertIn("window.ebStat", html)
        self.assertNotIn("{{", html)                       # nessun segnaposto rimasto
        self.assertIn('data-ev-vista="pilastri"', html)
        self.assertIn('id="metodo"', html)
        self.assertIn('href="/legale/#termini"', html)     # v9.499 fondo pagina unico: collegamenti assoluti
        self.assertIn('href="/stato/"', html)              # v9.499 pagina di stato dei servizi
        self.assertNotIn("Vuoi scrivermi", html)            # niente doppione del contatto Telegram

    def test_pagina_legale(self):
        html = vetrina.legale()
        self.assertNotIn("{{", html)
        for sez in ("termini", "diritti", "rischi", "privacy", "fonti", "contatti"):
            self.assertIn(f'id="{sez}"', html)
        self.assertIn("window.ebStat", html)
        self.assertIn("Legge 22 aprile 1941 n. 633", html)


if __name__ == "__main__":
    unittest.main()

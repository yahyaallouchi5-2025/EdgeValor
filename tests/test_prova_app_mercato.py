# -*- coding: utf-8 -*-
"""v9.239 guardie: ultimo giorno di prova, tutorial "Installa l'app", alert di mercato nel pannello Notifiche."""
import os
import unittest

JS = os.path.join(os.path.dirname(__file__), "..", "web", "js")


def leggi(nome):
    with open(os.path.join(JS, nome), encoding="utf-8") as f:
        return f.read()


class ProvaAppMercato(unittest.TestCase):
    def test_ultimo_giorno(self):
        s = leggi("36c_ultimo_giorno.js")
        self.assertIn("ebUltimoGiorno", s)
        self.assertIn("sempre_premium", s)            # mai al fondatore / account a vita
        self.assertIn("premium_fino", s)              # mai a chi ha gia' pagato
        self.assertIn("ebAbbonamento.apri", s)        # "Continua con Premium" apre il pagamento

    def test_tutorial_app(self):
        s = leggi("46c_app.js")
        for x in ("Schermata di blocco", "Centro notifiche", "Banner", "beforeinstallprompt", "ebNovApp"):
            self.assertIn(x, s)

    def test_alert_di_mercato(self):
        s = leggi("46b_allerte.js")
        for k in ('["fase"', '["vix"', '["cot"', '["rot"', "notifiche_pref?on_conflict=utente", "ebNovMercato"):
            self.assertIn(k, s)
        self.assertIn('k!="rot"', s)                  # rotazione spenta di base
        self.assertIn("e.target.isConnected", s)      # il pannello non si chiude cliccando un interruttore


if __name__ == "__main__":
    unittest.main()

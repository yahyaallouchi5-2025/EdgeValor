"""v9.493 (Ya, 19/12/2026: "Telegram non deve ricevere piu' nulla... togli le chiamate"): con config.TELEGRAM_SPENTO
nessuna chiamata parte verso Telegram, nemmeno con CANALE_TELEGRAM_FORZA."""
import unittest
from unittest import mock

from cot_radar import annuncio_tg, config, notifiche


class TelegramSpento(unittest.TestCase):
    def test_interruttore_acceso_nel_codice(self):
        # il canale lo gestisce Ya a mano: l'interruttore deve restare spento finche' non lo chiede lui
        self.assertTrue(config.TELEGRAM_SPENTO)

    def test_avvisi_nessuna_chiamata(self):
        with mock.patch("urllib.request.urlopen") as rete:
            self.assertFalse(notifiche.invia_telegram("token", "chat", "prova"))
            rete.assert_not_called()

    def test_annunci_nessuna_chiamata(self):
        k = next(iter(annuncio_tg.ANNUNCI))
        with mock.patch("urllib.request.urlopen") as rete:
            self.assertFalse(annuncio_tg.pubblica(k, "token", "chat"))
            rete.assert_not_called()


if __name__ == "__main__":
    unittest.main()

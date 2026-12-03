# -*- coding: utf-8 -*-
"""v9.14 listino Premium e prova: fino al 30/11/2026 27,00 / 19,99 e 14 giorni, dal 1/12/2026 39,99 / 29,99 e 7 giorni."""
import importlib
import unittest
from datetime import datetime
from unittest import mock
from zoneinfo import ZoneInfo

import cot_radar.pagine_pubbliche as P


def carica(quando):
    """Ricarica il modulo come se fosse l'istante `quando` (ora italiana)."""
    vera = datetime

    class Finta(vera):
        @classmethod
        def now(cls, tz=None):
            return quando.astimezone(tz) if tz else quando.replace(tzinfo=None)
    with mock.patch("datetime.datetime", Finta):
        return importlib.reload(P)


class Listino(unittest.TestCase):
    def tearDown(self):
        importlib.reload(P)

    def test_listino_b(self):
        # v9.182 (Ya, 04/12/2026) listino unico: 12,90 al mese, 99 all'anno (8,25 al mese, -36%), prova 7 giorni
        m = carica(datetime(2026, 12, 4, 12, 0, tzinfo=ZoneInfo("Europe/Rome")))
        self.assertEqual((m.MENSILE, round(m.ANNUALE, 2), m.PROVA, m.RISP), (12.90, 8.25, 7, 36))
        self.assertEqual(m.eu(m.ANNO_TOT), "99,00")
        self.assertIn("per <span data-prova>7</span> giorni", m.PREZZI)
        self.assertNotIn("Scalable", m.PREZZI)

    def test_prova_14_prima_del_24(self):
        m = carica(datetime(2026, 11, 24, 20, 39, tzinfo=ZoneInfo("Europe/Rome")))
        self.assertEqual(m.PROVA, 14)

    def test_accedi(self):
        m = carica(datetime(2026, 12, 4, 0, 0, tzinfo=ZoneInfo("Europe/Rome")))
        self.assertIn("7 giorni di Premium in prova", m.PAGINE["accedi"][1])

if __name__ == "__main__":
    unittest.main()

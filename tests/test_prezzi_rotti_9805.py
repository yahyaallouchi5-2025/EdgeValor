# -*- coding: utf-8 -*-
"""v9.805 un prezzo rotto nella risposta della fonte non ferma piu' tutta la serie (cacao fermo dal 18/12/2026)."""
import os
import sys
import unittest
from datetime import date, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from cot_radar import portafogli as P  # noqa: E402


def serie(n=200, base=5000.0):
    g = date(2026, 1, 1)
    return [((g + timedelta(days=i)).isoformat(), round(base * (1 + 0.01 * ((i % 7) - 3)), 2)) for i in range(n)]


class PrezziRotti(unittest.TestCase):
    def test_serie_buona_non_cambia(self):
        s = serie()
        self.assertEqual(P.ripara(s), (s, []))

    def test_un_giorno_rotto_si_toglie(self):
        s = serie()
        s[120] = (s[120][0], 55.9)
        self.assertIsNone(P._valida(s))
        r, t = P.ripara(s)
        self.assertEqual([x[0] for x in t], [s[120][0]])
        self.assertIsNotNone(P._valida(r))

    def test_ultimi_giorni_rotti_si_tolgono(self):
        s = serie()
        s[-1] = (s[-1][0], 1.0)
        s[-2] = (s[-2][0], 1.0)
        r, t = P.ripara(s)
        self.assertEqual(len(t), 2)
        self.assertEqual(r[-1][0], s[-3][0])

    def test_un_salto_che_resta_non_si_ripara(self):
        s = serie()
        s = s[:100] + [(d, v / 10) for d, v in s[100:]]            # nuova scala: meglio la copia salvata
        r, t = P.ripara(s)
        self.assertEqual(t, [])
        self.assertIsNone(P._valida(r))

    def test_il_registro_dice_perche(self):
        s = serie()
        s = s[:100] + [(d, v / 10) for d, v in s[100:]]
        self.assertIn("1 salti", P.perche_rotta(s))
        self.assertIn(s[100][0], P.perche_rotta(s))
        self.assertIn("solo 0 prezzi", P.perche_rotta(None))

    def test_troppi_prezzi_rotti_si_rinuncia(self):
        s = serie()
        for i in range(20, 180, 10):
            s[i] = (s[i][0], 1.0)
        self.assertEqual(P.ripara(s)[1], [])

    def test_la_sorveglianza_avvisa_dopo_una_settimana(self):
        from datetime import datetime
        from cot_radar import sorveglianza as S
        a = {"yahoo/CC=F.csv": ["2026-12-18", 1], "yahoo/KC=F.csv": ["2026-12-24", 1], "DEXUSEU.csv": ["2026-12-18", 1]}
        self.assertEqual([x[0] for x in S.archivio_fermo(datetime(2026, 12, 28, 12), a)], ["yahoo/CC=F.csv"])


if __name__ == "__main__":
    unittest.main()

# -*- coding: utf-8 -*-
"""v9.739 cambi: per anni la fonte scriveva come chiusura l'apertura dello stesso giorno (EUR/USD 2010-2022). La candela si rifa' dalle ore,
altrimenti la chiusura e' l'apertura della candela dopo. I periodi normali e i doji veri non si toccano."""
import random
import unittest
from datetime import date, timedelta

from cot_radar import stagionalita_orari as S


def serie(n=600, seme=7):
    r, p, g, out = random.Random(seme), 1.2, date(2015, 1, 1), []
    while len(out) < n:
        if g.weekday() < 5:
            o = p
            c = o * (1 + r.gauss(0, .005))
            out.append([g.isoformat(), o, max(o, c) * (1 + abs(r.gauss(0, .002))), min(o, c) * (1 - abs(r.gauss(0, .002))), c])
            p = c
        g += timedelta(days=1)
    return out


class ChiusureCopiate(unittest.TestCase):
    def setUp(self):
        self.vere = serie()
        self.rotte = [list(r) for r in self.vere]
        for r in self.rotte[200:400]:
            r[4] = r[1]                                    # la fonte copia l'apertura nella chiusura

    def test_rimesse_dalla_candela_dopo(self):
        n = S.chiusure_copiate("EURUSD.FOREX", self.rotte)
        for a, b in zip(self.vere[215:385], n[215:385]):
            self.assertAlmostEqual(a[4], b[4], places=9)
        self.assertEqual(self.rotte[250][4], self.rotte[250][1])   # l'elenco ricevuto non si tocca

    def test_rifatte_dalle_ore(self):
        ore = {r[0]: [1, 2, .5, 1.5] for r in self.vere}
        n = S.chiusure_copiate("EURUSD.FOREX", self.rotte, lambda: ore)
        self.assertEqual(n[300][1:], [1, 2, .5, 1.5])
        self.assertEqual(n[100], self.vere[100])

    def test_periodi_normali_e_metalli_fermi(self):
        self.assertEqual(S.chiusure_copiate("GBPUSD.FOREX", self.vere, lambda: self.fail("ore lette senza motivo")), self.vere)
        self.assertEqual(S.chiusure_copiate("XAUUSD.FOREX", self.rotte), self.rotte)


if __name__ == "__main__":
    unittest.main()

# -*- coding: utf-8 -*-
"""v9.350 chiusura delle 23:00 UTC delle cripto allineata all'apertura dell'ora dopo (orari.mezzanotte_cripto)."""
import unittest

from cot_radar import orari
from cot_radar import stagionalita_orari as S

G = 1796601600                      # 2026-12-07 00:00 UTC (multiplo di 86400)


class TestMezzanotte(unittest.TestCase):
    def ore(self):
        o = {G + h * 3600: [100.0, 101.0, 99.0, 100.0, 60] for h in range(24)}
        o[G + 23 * 3600] = [100.0, 101.0, 99.5, 100.9, 60]          # barra troncata: chiude a 100,9
        o[G + 24 * 3600] = [98.0, 98.5, 97.0, 97.5, 60]             # l'ora dopo apre a 98
        return o

    def test_chiusura_e_minimo(self):
        self.assertEqual(G % 86400, 0)
        r = orari.utc_vero("BTC-USD.CC", self.ore())
        self.assertEqual(r[G + 23 * 3600][:4], [100.0, 101.0, 98.0, 98.0])
        self.assertEqual(r[G + 22 * 3600][:4], [100.0, 101.0, 99.0, 100.0])       # le altre ore non cambiano

    def test_giornaliero_chiude_come_apre_il_giorno_dopo(self):
        from datetime import date
        d = S.giornaliere(orari.utc_vero("BTC-USD.CC", self.ore()), oggi=date(2026, 12, 9), cripto=True)
        self.assertEqual(d[0][0], "2026-12-07")
        self.assertEqual(d[0][4], 98.0)
        self.assertEqual(d[0][3], 98.0)

    def test_senza_ora_dopo_e_altri_mercati(self):
        o = self.ore()
        del o[G + 24 * 3600]
        self.assertEqual(orari.utc_vero("BTC-USD.CC", o)[G + 23 * 3600][3], 100.9)
        self.assertEqual(orari.utc_vero("SPY.US", self.ore())[G + 23 * 3600][3], 100.9)


if __name__ == "__main__":
    unittest.main()

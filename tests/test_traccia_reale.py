# -*- coding: utf-8 -*-
"""v9.41 traccia reale della home: solo mesi chiusi, rendimento mese per mese e totale, S&P 500 sullo stesso tratto."""
import unittest

from cot_radar import portafogli as P

C = [("2026-11-02", 100), ("2026-11-30", 101), ("2026-12-01", 101.5), ("2026-12-31", 100.5), ("2027-01-05", 101)]
SP = [("2026-10-30", 50), ("2026-11-02", 50), ("2026-11-30", 51), ("2026-12-31", 52), ("2027-01-05", 52.5)]


class TracciaReale(unittest.TestCase):
    def test_mesi_chiusi(self):
        r = P.traccia_reale({"moderato": C}, SP, "2026-11-01")
        self.assertEqual(r["mesi"], ["2026-11", "2026-12"])          # gennaio e' ancora aperto: non si mostra
        self.assertEqual(r["profili"]["moderato"], {"tot": 0.5, "r": [1.0, -0.5], "dd": -1.0, "dm": [0.0, -1.0]})
        self.assertEqual(r["sp"], {"tot": 4.0, "r": [2.0, 2.0], "dd": 0.0, "dm": [0.0, 0.0]})     # base = giorno della prima rotazione
        self.assertEqual(r["agg"], "2026-12")

    def test_serie_giornaliera(self):
        """v9.191 andamento dal registro giorno per giorno, mese in corso compreso."""
        r = P.serie_reale({"moderato": C}, SP, "2026-11-01")
        self.assertEqual(r["date"][0], "2026-11-02")
        self.assertEqual(r["agg"], "2027-01-05")
        self.assertEqual(r["profili"]["moderato"]["r"], [0.0, 1.0, 1.5, 0.5, 1.0])
        self.assertEqual(r["profili"]["moderato"]["dd"], -1.0)
        self.assertEqual(r["sp"]["r"][-1], 5.0)
        self.assertIsNone(P.serie_reale({}, SP))

    def test_nessun_mese_chiuso(self):
        self.assertIsNone(P.traccia_reale({"moderato": C[:2]}, SP, "2026-11-01"))
        self.assertIsNone(P.traccia_reale({}, SP))


if __name__ == "__main__":
    unittest.main()


def test_mese_in_euro():
    """v9.195 il mese del confronto anche in euro (curva prudente), dalla chiusura del giorno prima alla fine."""
    c = [("2026-10-30", 100), ("2026-11-02", 101), ("2026-11-15", 97), ("2026-11-30", 99), ("2026-12-01", 98)]
    assert P._mese_eur(c, "2026-10-30", "2026-11-30") == (-1.0, -4.0)
    assert P._mese_eur(c, "2026-09-30", "2026-10-15") is None

# -*- coding: utf-8 -*-
"""v9.388 volumi delle azioni: copia giornaliera, volume EODHD sulla base del prezzo rettificato, barre a 5 minuti."""
import unittest
from unittest import mock

from cot_radar import azioni as A
from cot_radar import eodhd as E
from cot_radar import intraday as I


class Volumi(unittest.TestCase):
    def test_unisci_vo_nuovi_sostituiscono(self):
        v = A.unisci_vo([["2026-12-09", 10], ["2026-12-10", 20]], [["2026-12-10", 25], ["2026-12-11", 30]])
        self.assertEqual(v, [["2026-12-09", 10], ["2026-12-10", 25], ["2026-12-11", 30]])

    def test_unisci_vo_righe_storte_scartate(self):
        self.assertEqual(A.unisci_vo([["x"], "y", ["2026-12-09", 1, 2]], None), [])

    def test_eodhd_volume_su_base_rettificata(self):
        # frazionamento 4:1 dopo il 2026-01-02: il giorno prima chiusura 400, rettificata 100 -> volume x4
        js = [{"date": "2026-01-02", "close": 400, "adjusted_close": 100, "high": 404, "low": 396, "open": 400, "volume": 1000},
              {"date": "2026-01-05", "close": 101, "adjusted_close": 101, "high": 102, "low": 100, "open": 100, "volume": 5000}]
        vo, hl = [], []
        with mock.patch.object(E, "get", return_value=js):
            pts = E.serie("X.US", "2026-01-01", hl=hl, vo=vo)
        self.assertEqual([p[0] for p in pts], ["2026-01-02", "2026-01-05"])
        self.assertEqual(vo, [["2026-01-02", 4000], ["2026-01-05", 5000]])

    def test_intraday_volume_e_frazionamento(self):
        righe = [[1797000000, 40.0, 100], [1797090000, 10.0, 900]]          # due giorni diversi
        r = I.rettifica(righe, {"data": "2026-12-12", "f": 0.25})
        self.assertEqual(r[0], [1797000000, 10.0, 400])                    # 11/12, prima del 4:1: prezzo /4, volume x4
        self.assertEqual(r[1], [1797090000, 10.0, 900])                    # 12/12: invariata
        self.assertEqual(len(I.sedute(r, 5)[0]), 3)                         # la riga resta con il volume

    def test_intraday_righe_senza_volume_invariate(self):
        self.assertEqual(I.rettifica([[1797000000, 40.0]], None), [[1797000000, 40.0]])


if __name__ == "__main__":
    unittest.main()

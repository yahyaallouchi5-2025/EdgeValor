# -*- coding: utf-8 -*-
"""v9.632 (Ya, 26/12/2026): nome della fonte accanto a "dato in ritardo"; tasso BCE e PCE dalle fonti ufficiali."""
import os
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(RADICE, *p), encoding="utf-8") as fh:
        return fh.read()


class StatoDatiECalendario(unittest.TestCase):
    """v9.632: nome della fonte accanto a "dato in ritardo"; tasso BCE e PCE dalle fonti ufficiali."""

    def test_nome_della_fonte(self):
        s = leggi("web", "js", "35_sidebar.js")
        self.assertIn('(rit==1?"1 dato in ritardo":rit+" dati in ritardo")+quali', s)
        self.assertIn('.split(":")[0].trim()', s)

    def test_bce_e_pce(self):
        from cot_radar import calendario_pub as P
        from datetime import datetime, timezone
        testo = "TIME_PERIOD,OBS_VALUE\n2026-09-16,2.65\n2026-12-23,2.9\n"
        serie = P._bce(testo)
        self.assertEqual(serie[datetime.now(timezone.utc).strftime("%Y-%m-%d")], 2.9)      # il tasso in vigore vale fino a oggi
        t = datetime(2026, 12, 17, 13, 15, tzinfo=timezone.utc)
        self.assertEqual(P._calcola(serie, "g7", None, t), 2.9)                             # decisione del 17/12: 2,90
        self.assertEqual(P.TOLL["PCE"], 0.3)
        self.assertEqual(P.TOLL["PCE core"], 0.3)

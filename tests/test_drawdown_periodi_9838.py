# -*- coding: utf-8 -*-
"""v9.838 il drawdown di ogni periodo della card Simulato e' quello delle chiusure giornaliere (cot_radar/portafogli.py, rischio_periodi)."""
import unittest
from datetime import date, timedelta

from cot_radar import portafogli as P


def curva():
    """Dal 2014 ogni giorno feriale, in lenta salita, con due discese che toccano il minimo di MERCOLEDI' e risalgono entro il venerdi'."""
    out, d, v = [], date(2014, 1, 1), 100.0
    while d <= date(2026, 12, 31):
        if d.weekday() < 5:
            v *= 1.0002
            k = {date(2025, 4, 9): .90, date(2026, 11, 18): .93, date(2017, 3, 15): .88}.get(d, 1)
            out.append((d.isoformat(), v * k))
        d += timedelta(days=1)
    return out


class Periodi(unittest.TestCase):
    def test_minimo_a_meta_settimana(self):
        r = P.rischio_periodi(curva())
        self.assertEqual((r["1a"]["a"], r["5a"]["a"], r["oos"]["a"]), ("2026-11-18", "2025-04-09", "2017-03-15"))
        self.assertEqual((r["1a"]["dd"], r["5a"]["dd"], r["oos"]["dd"]), (-7.0, -10.0, -12.0))
        self.assertEqual(r["anni"]["2025"], -10.0)
        # la curva settimanale non li vede: e' il difetto che questa prova ferma
        pk = dd = 0
        for _, v in P._settimanale(curva()):
            pk = max(pk, v)
            dd = min(dd, v / pk - 1)
        self.assertGreater(dd, -.01)

    def test_un_periodo_piu_lungo_non_ha_mai_un_drawdown_piu_piccolo(self):
        r = P.rischio_periodi(curva())
        self.assertTrue(r["1a"]["dd"] >= r["5a"]["dd"] >= r["oos"]["dd"])

    def test_uguale_alle_statistiche(self):
        c = curva()
        self.assertEqual(P.rischio_periodi(c)["oos"]["dd"], P.statistiche(P._tagli(c, dal=P.OOS_DAL))["maxdd"])

    def test_il_live_e_quello_del_registro(self):
        """Stesso periodo = stesso numero: chip Live, card Dal vivo e curva dopo la prima rotazione registrata."""
        c, dal = curva(), "2026-11-02"
        v, live = 100.0, []
        for d, _ in c:
            if d >= dal:
                v *= 0.9996
                live.append((d, v))
        u = P.innesta_live(c, live)
        self.assertEqual([x for x in u if x[0] < dal], [x for x in c if x[0] < dal])
        f = P.fasi(u, dal)
        g = P.serie_reale({"x": live}, live, dal)["profili"]["x"]
        self.assertEqual((f["live"]["tot"], f["live"]["dd"], f["live"]["da"]), (round(g["r"][-1], 1), g["dd"], dal))
        self.assertEqual(f["live"]["tot"], P.traccia_reale({"x": live}, live, dal, date(2027, 1, 2))["profili"]["x"]["tot"])
        self.assertEqual(f["ver"]["dd"], -12.0)                     # il minimo di mercoledi' 15 marzo 2017
        self.assertEqual(f["ver"]["da"][:4], "2016")
        self.assertEqual(P.innesta_live(c, None), c)


if __name__ == "__main__":
    unittest.main()

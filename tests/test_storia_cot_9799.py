# -*- coding: utf-8 -*-
"""v9.799 (Ya, 1/1/2027): gli indicatori sui fondi coprono tutti gli anni del prezzo. I report prima del 2020 escono in un
file per mercato, compatto e protetto; il grafico li rimette davanti a quelli del file generale senza doppioni."""
import os
import re
import unittest
from datetime import date, timedelta

from cot_radar.analisi import posizioni, storia_lunga

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _serie(dal, n):
    d = date.fromisoformat(dal)
    return [{"date": (d + timedelta(days=7 * i)).isoformat(), "oi": 1000, "net": (i * 37) % 900 - 450, "comm": 450 - (i * 37) % 900} for i in range(n)]


class StoriaCot(unittest.TestCase):
    def test_compatta_e_senza_doppioni(self):
        ser = _serie("1990-01-02", 1900)
        corte = posizioni(ser)
        st = storia_lunga("CHF", ser, corte[0][0])
        self.assertGreaterEqual(st["d0"], "1992-10-06")
        giorno, righe = date.fromisoformat(st["d0"]), []
        for g, s, c in zip(st["g"], st["s"], st["c"]):
            giorno += timedelta(days=g)
            righe.append([giorno.isoformat(), s / 10, c / 10])
        tutte = [r for r in posizioni(ser, 9999) if r[0] >= "1992-10-06"]
        self.assertEqual(righe + corte, tutte)                      # nessun buco, nessun doppione, stessi numeri

    def test_euro_dal_1999_e_mercati_giovani(self):
        ser = _serie("1990-01-02", 1900)
        self.assertGreaterEqual(storia_lunga("EUR", ser, "2020-04-21")["d0"], "1999-01-05")
        self.assertIsNone(storia_lunga("ETH", _serie("2021-04-06", 290), "2021-04-06"))

    def test_senza_commerciali(self):
        ser = [dict(x, comm=None) for x in _serie("2000-01-04", 600)]
        self.assertEqual(set(storia_lunga("VIX", ser, "2011-01-01")["c"]), {None})

    def test_file_protetti_e_grafico_collegato(self):
        leggi = lambda *p: open(os.path.join(RADICE, *p), encoding="utf-8").read()   # noqa: E731
        m = leggi("main.py")
        self.assertIn('json.dump(premium.file_premium(st)', m)
        self.assertIn('pos["USD"] = pos["DXY"]', leggi("cot_radar", "pagina.py"))    # le coppie col dollaro hanno la stessa storia
        g, c = leggi("web", "js", "12_grafico.js"), leggi("web", "js", "13c_candele.js")
        self.assertIn("storia:()=>ebStoriaCot(spec)", g)
        self.assertEqual(len(re.findall(r"P=posTutte;", g)), 2)
        self.assertIn("storiaFondi(x)", c)
        self.assertIn("!buco(C,k,g0)", c)
        # anche i mercati di confronto e le correlazioni leggono tutta la storia, non solo il file recente
        self.assertIn("tutta(LABSIM[n])", c)
        self.assertIn("Promise.resolve(null):tutta(r[1])", c)


if __name__ == "__main__":
    unittest.main()

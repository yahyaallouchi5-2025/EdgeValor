# -*- coding: utf-8 -*-
"""v9.433 grafico di un'azione sulla landing (vetrina_azione.py): candele, ventaglio, Sinewave, schedine E, schede."""
import math
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from cot_radar import vetrina, vetrina_azione as V  # noqa: E402


def titolo(n=400):
    d, cd, g = [], [], 0
    for i in range(n):
        c = 100 * (1 + 0.1 * math.sin(i / 7)) * (1 + i / 2000)
        dt = f"2025-{1 + (i // 28) % 12:02d}-{1 + i % 28:02d}" if i < 336 else f"2026-{1 + ((i - 336) // 28) % 12:02d}-{1 + (i - 336) % 28:02d}"
        d.append([dt, round(c, 2)])
        cd.append([dt, 1.01, 0.99, 1.0])
    return {"t": "TTWO", "d": d, "cd": cd}


class TestAzione(unittest.TestCase):
    def test_grafico(self):
        x = titolo()
        u = {"u": [{"d": x["d"][-30][0], "per": "2026-09-30", "st": 0.49, "ef": 0.61, "quando": "dopo", "sorp": 24.5}]}
        h = V.grafico("TTWO", x, u, "it")
        self.assertIn('class="fan"', h)                  # ventaglio Range 5G
        self.assertIn('class="sws"', h)                  # Sinewave
        self.assertIn("Conti T3 26", h)
        self.assertIn("+24,5%", h)
        self.assertIn("9 volte su 10", h)
        e = V.grafico("TTWO", x, u, "en")
        self.assertIn("Earnings Q3 26", e)
        self.assertNotIn("Stima", e)

    def test_poca_storia(self):
        self.assertIsNone(V.grafico("TTWO", titolo(100), {}, "it"))

    def test_sinewave_limiti(self):
        x = titolo()
        cs = V.candele(x)
        s, l, c, t = V.sinewave([r[2] for r in cs], [r[3] for r in cs])
        v = [z for z in s if z is not None]
        self.assertTrue(v and all(-1 <= z <= 1 for z in v))
        self.assertTrue(all(6 <= z <= 50 for z in c if z is not None))

    def test_schede_nella_sezione(self):
        cand = [["2026-10-%02d" % (i % 28 + 1), 1.10, 1.11, 1.09, 1.10 + i / 1000] for i in range(40)]
        h = vetrina.grafico_html(cand, None, ("Take-Two", '<div class="gra"></div>'))
        self.assertIn("Un'azione · Take-Two", h)
        self.assertIn('data-gp="fx" hidden', h)
        self.assertNotIn("gr-tabs", vetrina.grafico_html(cand, None))

    def test_video_solo_col_file(self):
        # v9.440 il video c'e' sempre (Supabase se manca la copia locale), una volta sola nella sezione
        h = vetrina.video_html("it")
        self.assertEqual(h.count("<video"), 1)
        self.assertIn("reel_pc4_it.mp4#t=4", h)            # v9.449 reel orizzontale; v9.528 parte dopo il cartello del titolo
        self.assertIn('class="vpo-st"', h)              # v9.565 il video sta sullo schermo del portatile dell'immagine


if __name__ == "__main__":
    unittest.main()


    def test_simulatore(self):
        """v9.469 sezione del simulatore: video muto dallo spazio media, testi IT/EN, portatile a specchio."""
        it, en = vetrina.simulatore_html("it"), vetrina.simulatore_html("en")
        self.assertIn('id="simulatore"', it)
        self.assertIn("vsez inv", it)
        self.assertIn(vetrina.REEL_SIM["it"], it)                  # v9.502 un video per lingua
        self.assertIn(vetrina.REEL_SIM["en"], en)
        self.assertIn("muted", it)
        self.assertIn("Trova la tua strategia facendo backtest.", it)
        self.assertIn("Find your strategy by backtesting.", en)
        self.assertNotIn("{{", it + en)

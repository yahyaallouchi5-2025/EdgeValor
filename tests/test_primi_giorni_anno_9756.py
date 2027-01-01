"""v9.756 (1/1/2027): "da inizio anno" nei primi giorni di gennaio. Le crypto scambiano anche il 1° gennaio: finche' le borse non hanno una seduta
nuova si misurano sull'anno appena chiuso, come tutti gli altri mercati (cot_radar/agente_quadro.py, web/agente/3z9e_anno.js)."""
import unittest
from datetime import date, timedelta

from cot_radar import agente_quadro as q


def candele(fine, sempre):
    out, g = [], date(2023, 1, 1)
    while g <= fine:
        if sempre or g.weekday() < 5:
            p = 100.0 if g.year < 2026 else 150.0 if g.year == 2026 else 300.0      # 2025 fermo a 100, 2026 a 150 (+50%), 2027 a 300 (+100%)
            out.append([g.isoformat(), p, p, p, p * (1 + (g.toordinal() % 2) * 1e-9)])
        g += timedelta(days=1)
    return out


class Anno(unittest.TestCase):
    def test_crypto_nei_primi_giorni_vale_l_anno_chiuso(self):
        self.assertAlmostEqual(q.riga(candele(date(2027, 1, 2), True))["y"], 50.0, places=1)

    def test_crypto_dal_5_gennaio_vale_l_anno_nuovo(self):
        self.assertAlmostEqual(q.riga(candele(date(2027, 1, 6), True))["y"], 100.0, places=1)

    def test_borsa_segue_la_sua_ultima_chiusura(self):
        self.assertAlmostEqual(q.riga(candele(date(2026, 12, 31), False))["y"], 50.0, places=1)
        self.assertAlmostEqual(q.riga(candele(date(2027, 1, 5), False))["y"], 100.0, places=1)


if __name__ == "__main__":
    unittest.main()

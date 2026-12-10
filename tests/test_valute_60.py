"""v9.334 reazione del dollaro e dell'euro a 60 minuti (impatto/valute.json)."""
import json
import os
import tempfile
import unittest
from datetime import datetime, timezone

from cot_radar import impatto


def reg(s, r1, x, utc="2026-12-10T13:30Z", drv="CPI USA"):
    return {"s": s, "ev": [[utc, drv, r1, 0, 0, x, 0]]}


class TestValute60(unittest.TestCase):
    def test_segno_e_media(self):
        # dollaro piu' forte: EURUSD giu', USDJPY su
        dati = [reg("EURUSD.FOREX", -0.2, 2), reg("GBPUSD.FOREX", -0.2, 2), reg("AUDUSD.FOREX", -0.2, 2),
                reg("USDJPY.FOREX", 0.2, 3), reg("USDCHF.FOREX", 0.2, 3), reg("USDCAD.FOREX", 0.2, 3)]
        with tempfile.TemporaryDirectory() as c:
            o = impatto.valute_60(dati, c, adesso=datetime(2026, 12, 10, 20, tzinfo=timezone.utc))
            self.assertEqual(o["USD"]["2026-12-10T13:30Z|CPI USA"], [0.2, 2.5, 6])
            self.assertTrue(os.path.exists(os.path.join(c, "valute.json")))
            self.assertIn("USD", json.load(open(os.path.join(c, "valute.json"))))

    def test_poche_coppie_e_vecchie_scartate(self):
        dati = [reg("EURUSD.FOREX", -0.2, 2), reg("GBPUSD.FOREX", -0.2, 2), reg("USDJPY.FOREX", 0.2, 2),
                reg("USDCHF.FOREX", 0.1, 2, utc="2026-01-01T13:30Z")]
        with tempfile.TemporaryDirectory() as c:
            o = impatto.valute_60(dati, c, adesso=datetime(2026, 12, 10, 20, tzinfo=timezone.utc))
        self.assertEqual(o["USD"], {})                       # 3 coppie: troppo poche


if __name__ == "__main__":
    unittest.main()

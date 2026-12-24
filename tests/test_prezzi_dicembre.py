# -*- coding: utf-8 -*-
"""v9.14 listino Premium e prova: fino al 30/11/2026 27,00 / 19,99 e 14 giorni, dal 1/12/2026 39,99 / 29,99 e 7 giorni."""
import importlib
import unittest
from datetime import datetime
from unittest import mock
from zoneinfo import ZoneInfo

import cot_radar.pagine_pubbliche as P


def carica(quando):
    """Ricarica il modulo come se fosse l'istante `quando` (ora italiana)."""
    vera = datetime

    class Finta(vera):
        @classmethod
        def now(cls, tz=None):
            return quando.astimezone(tz) if tz else quando.replace(tzinfo=None)
    with mock.patch("datetime.datetime", Finta):
        return importlib.reload(P)


class Listino(unittest.TestCase):
    def tearDown(self):
        importlib.reload(P)

    def test_listino_c(self):
        # v9.594 (Ya, 24/12/2026) 19,99 al mese, 155,88 all'anno (12,99 al mese, -35%), prova 7 giorni
        m = carica(datetime(2026, 12, 24, 12, 0, tzinfo=ZoneInfo("Europe/Rome")))
        self.assertEqual((m.MENSILE, round(m.ANNUALE, 2), m.PROVA, m.RISP), (19.99, 12.99, 7, 35))
        self.assertEqual(m.eu(m.ANNO_TOT), "155,88")
        self.assertIn("per <span data-prova>7</span> giorni", m.PREZZI)
        self.assertNotIn("Scalable", m.PREZZI)

    def test_stessi_prezzi_ovunque(self):
        # terminale, email e pagina prezzi: stessi importi, stesso giorno
        from pathlib import Path
        r = Path(__file__).resolve().parents[1]
        js = (r / "web/js/01c_prezzi.js").read_text(encoding="utf-8")
        ts = (r / "supabase/functions/email-abbonamento/index.ts").read_text(encoding="utf-8")
        for x in ("19,99", "155,88", "2026-12-24T00:00:00+01:00"):
            self.assertIn(x, js)
            self.assertIn(x, ts)

    def test_saldi_da_febbraio(self):
        from cot_radar import campagne as c
        inv = next(x for x in c.agenda(2027) if x["k"] == "inverno")
        self.assertEqual((inv["da"].month, inv["da"].day, inv["ultimo"].day), (2, 1, 7))

    def test_saldi_stessi_numeri(self):
        # v9.596 -23% saldi, -31% Black Friday: conti giusti e uguali in terminale, landing ed email
        from pathlib import Path
        from cot_radar import campagne as c
        r = Path(__file__).resolve().parents[1]
        js = (r / "web/js/01c_prezzi.js").read_text(encoding="utf-8")
        ts = (r / "supabase/functions/email-campagne/index.ts").read_text(encoding="utf-8")
        for perc, mese, anno, _ in c.OFFERTE.values():
            m, a = (float(x.split()[0].replace(",", ".")) for x in (mese, anno))
            self.assertAlmostEqual(m * 12, a, 2)
            self.assertEqual(round((1 - a / 155.88) * 100), int(perc.strip("−%")))
            for x in (mese, anno):
                self.assertIn(x, js)
                self.assertIn(x, ts)
        self.assertIn("Fino all'11 luglio", c._testi(next(x for x in c.agenda(2027) if x["k"] == "estate"))[0])

    def test_prova_14_prima_del_24(self):
        m = carica(datetime(2026, 11, 24, 20, 39, tzinfo=ZoneInfo("Europe/Rome")))
        self.assertEqual(m.PROVA, 14)

    def test_accedi(self):
        m = carica(datetime(2026, 12, 4, 0, 0, tzinfo=ZoneInfo("Europe/Rome")))
        self.assertIn("7 giorni di Premium in prova", m.PAGINE["accedi"][1])

if __name__ == "__main__":
    unittest.main()

# -*- coding: utf-8 -*-
"""v9.777 (1/1/2027) dal 16/12/2026 la CFTC pubblica il COT due volte a settimana e l'archivio tiene tutte le date.
Chi CALCOLA conta le righe come settimane (COT Index a 3 anni, "4 settimane", "26 settimane"): deve ricevere una riga
per settimana. Questa prova blocca un nuovo punto che legga l'archivio grezzo senza passare dalla regola."""
import glob
import os
import re
import unittest

from cot_radar.calcoli import una_per_settimana

QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class CotSettimane(unittest.TestCase):
    def test_archivio_sempre_ridotto_a_settimane(self):
        for f in glob.glob(os.path.join(QUI, "cot_radar", "*.py")):
            if f.endswith("storico.py"):            # l'archivio stesso: lo scrive e lo legge intero
                continue
            testo = open(f, encoding="utf-8").read()
            for m in re.finditer(r"storico\.leggi_cot\(", testo):
                prima = testo[max(0, m.start() - 20):m.start()]
                self.assertIn("una_per_settimana(", prima, os.path.basename(f) + " legge il COT grezzo")

    def test_tiene_il_report_piu_recente_della_settimana(self):
        r = [{"cftc_contract_market_code": "1", "report_date_as_yyyy_mm_dd": d}
             for d in ("2026-12-08", "2026-12-14", "2026-12-16", "2026-12-21", "2026-12-23")]
        self.assertEqual([x["report_date_as_yyyy_mm_dd"] for x in una_per_settimana(r)],
                         ["2026-12-08", "2026-12-16", "2026-12-23"])


if __name__ == "__main__":
    unittest.main()

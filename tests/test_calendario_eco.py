# -*- coding: utf-8 -*-
"""v9.85 calendario economico (cot_radar/calendario_eco.py): normalizzazione, archivio e file del sito, senza rete."""
import json
import os
import tempfile
import unittest
from datetime import date, datetime, timezone

from cot_radar import calendario_eco as C


def riga(t, paese, tipo, conf="", est=None, act=None, prev=None, period="Oct. 2026", unit="%"):
    return {"date": t, "country": paese, "type": tipo, "comparison": conf, "estimate": est, "actual": act,
            "previous": prev, "period": period, "unit": unit, "scale": ""}


class TestNormalizza(unittest.TestCase):
    def test_tipi_e_paesi(self):
        out = C.normalizza([riga("2026-11-13 13:30:00", "US", "Inflation Rate", "yoy", 3.0, 3.2, 3.1),
                            riga("2026-11-13 13:30:00", "BR", "Inflation Rate", "yoy", 4, 4, 4),     # paese fuori
                            riga("2026-11-13 13:30:00", "US", "Redbook YoY", "", 1, 1, 1)])         # tipo fuori
        self.assertEqual(list(out.values()), [["2026-11-13T13:30Z", "US", "inf", "CPI", "ott 2026", 3.0, 3.2, 3.1, "%"]])

    def test_doppioni_vince_il_confronto_preferito(self):
        out = C.normalizza([riga("2026-11-13 13:30:00", "US", "Inflation Rate", "mom", 0.2, 0.3, 0.2),
                            riga("2026-11-13 13:30:00", "US", "Inflation Rate", "yoy", 3.0, 3.2, 3.1)])
        self.assertEqual(len(out), 1)
        self.assertEqual(list(out.values())[0][6], 3.2)

    def test_uk_diventa_gb_e_periodi(self):
        out = C.normalizza([riga("2026-11-20 07:00:00", "UK", "GDP Growth Rate", "qoq", 0.1, None, 0.2, "Q3 2026")])
        r = list(out.values())[0]
        self.assertEqual((r[1], r[3], r[4], r[6]), ("GB", "PIL", "T3 2026", None))
        self.assertEqual(C.periodo_it("Nov. 24, 2026"), "24 nov")
        self.assertEqual(C.periodo_it("boh"), "")


class TestArchivio(unittest.TestCase):
    def test_aggiorna_pubblica_e_anomalie(self):
        chiamate = []

        def get(percorso, par):
            chiamate.append(par["from"])
            if par["from"] == "2026-11-19":                     # finestra recente
                return [riga("2026-11-27 13:30:00", "US", "Non Farm Payrolls", "", 50, 64, 40, unit="K"),
                        riga("2026-12-10 19:00:00", "US", "Fed Interest Rate Decision", "", 3.5, None, 3.75)]
            return [riga(par["from"] + " 12:00:00", "EU", "Interest Rate Decision", "", 2, 2, 2)]
        with tempfile.TemporaryDirectory() as cart:
            oggi = date(2026, 11, 29)
            adesso = datetime(2026, 11, 29, 8, 0, tzinfo=timezone.utc)
            for _ in range(5):                                   # lo storico si riempie in pochi giri
                C.aggiorna(cart, oggi=oggi, get=get, adesso=adesso)
            d = C._leggi(cart)
            self.assertEqual(len(d["mesi"]), C._mesi_storico(oggi))
            n = len(chiamate)
            C.aggiorna(cart, oggi=oggi, get=get, adesso=adesso)      # completo e appena aggiornato: nessuna chiamata
            self.assertEqual(len(chiamate), n)
            sito = os.path.join(cart, "sito")
            self.assertEqual(C.pubblica(sito, cart, oggi=oggi), ["EUR", "USD"])
            usd = json.load(open(os.path.join(sito, "calendario", "USD.json")))["ev"]
            self.assertEqual([r[3] for r in usd], ["NFP", "Tassi"])
            self.assertEqual(C.anomalie(cart, adesso=adesso), [])
            self.assertTrue(C.anomalie(cart, adesso=datetime(2026, 12, 5, tzinfo=timezone.utc)))

    def test_eodhd_muto_non_rompe(self):
        with tempfile.TemporaryDirectory() as cart:
            self.assertEqual(C.aggiorna(cart, oggi=date(2026, 11, 29), get=lambda p, q: None), 0)


if __name__ == "__main__":
    unittest.main()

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


class TestSettimana(unittest.TestCase):
    """v9.94 dati ad alto impatto della settimana per il nastro della Dashboard."""

    def test_filtro_codici_e_flash(self):
        from datetime import datetime, timezone
        from cot_radar import calendario_eco as C
        righe = {
            "a": ["2026-12-01T15:00Z", "US", "cre", "ISM man.", "nov 2026", 55.0, None, 55.5, ""],
            "b": ["2026-12-01T10:00Z", "EU", "inf", "CPI", "nov 2026", 3.9, None, 4.0, "%"],
            "c": ["2026-12-15T10:00Z", "EU", "inf", "CPI", "nov 2026", 3.9, None, 4.0, "%"],    # definitivo: stesso periodo
            "d": ["2026-12-02T10:00Z", "EU", "lav", "Disoc.", "ott 2026", 6.5, None, 6.5, "%"],  # non ad alto impatto
            "e": ["2026-12-04T13:30Z", "CA", "lav", "Occupati", "nov 2026", 20.0, None, -4.7, "K"],
            "f": ["2026-12-20T13:30Z", "US", "lav", "NFP", "dic 2026", 1.0, None, 2.0, "K"],     # oltre gli 8 giorni
            "g": ["2026-12-03T09:30Z", "UK", "inf", "CPI", "ott 2026", 3.0, None, 3.1, "%"],
        }
        vecchio = C._leggi
        C._leggi = lambda c: {"ev": righe}
        try:
            w = C.settimana(adesso=datetime(2026, 11, 29, 17, tzinfo=timezone.utc), giorni=20)
            w8 = C.settimana(adesso=datetime(2026, 11, 29, 17, tzinfo=timezone.utc))
        finally:
            C._leggi = vecchio
        cod = [x["codice"] for x in w]
        self.assertEqual(cod.count("eu-cpi"), 1)                     # solo la flash
        self.assertIn("us-ism-manufacturing", cod)
        self.assertNotIn("eo-eu-Disoc.", cod)
        occ = [x for x in w if x["codice"] == "eo-ca-Occupati"][0]
        self.assertEqual((occ["nome"], occ["stima"], occ["prec"], occ["unita"]), ("Occupati Canada", 20.0, -4.7, "K"))
        uk = [x for x in w if x["codice"] == "gb-cpi"][0]
        self.assertEqual((uk["nome"], uk["valuta"]), ("CPI Regno Unito", "GBP"))
        self.assertNotIn("us-nfp", [x["codice"] for x in w8])       # 20/12 fuori dalla finestra di 8 giorni

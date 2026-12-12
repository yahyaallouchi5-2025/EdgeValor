# -*- coding: utf-8 -*-
"""v9.369 bilanci SEC che mancavano (Exxon, Synchrony, APA) + dettaglio long/short dei flussi COT. Nessuna rete."""
import unittest

from cot_radar import analisi
from cot_radar import fondamentali as F


def _f(val, anno, form="10-K", fp="FY", ini=None, fine=None):
    return {"val": val, "start": ini or f"{anno}-01-01", "end": fine or f"{anno}-12-31", "form": form, "fp": fp,
            "filed": f"{anno + 1}-02-20"}


def _fatti(voci):
    return {"facts": {"us-gaap": {k: {"units": {"USD": v}} for k, v in voci.items()}}}


class TestRicavi(unittest.TestCase):
    def test_interessi_attivi_come_ricavi(self):
        d = _fatti({"InterestIncomeOperating": [_f(20e9, 2024), _f(22e9, 2025)], "NetIncomeLoss": [_f(3e9, 2024), _f(3.5e9, 2025)]})
        r = F.estrai(d, "fin")
        self.assertEqual([a["ricavi"] for a in r["anni"]], [20e9, 22e9])

    def test_ricavi_ricavati_da_costi_piu_utile_lordo(self):
        lordo = F.UTILE_LORDO_IMPOSTE[0]
        d = _fatti({"CostsAndExpenses": [_f(8.2e9, 2024), _f(6.4e9, 2025)], lordo: [_f(1.5e9, 2024), _f(2.8e9, 2025)],
                    "NetIncomeLoss": [_f(0.8e9, 2024), _f(1.4e9, 2025)]})
        r = F.estrai(d, "ener")
        self.assertEqual([round(a["ricavi"] / 1e9, 1) for a in r["anni"]], [9.7, 9.2])

    def test_voce_standard_aggiornata_non_si_tocca(self):
        lordo = F.UTILE_LORDO_IMPOSTE[0]
        d = _fatti({"Revenues": [_f(10e9, 2024), _f(11e9, 2025)], "CostsAndExpenses": [_f(1e9, 2024), _f(1e9, 2025)],
                    lordo: [_f(1e9, 2024), _f(1e9, 2025)], "NetIncomeLoss": [_f(1e9, 2024), _f(1e9, 2025)]})
        self.assertEqual([a["ricavi"] for a in F.estrai(d)["anni"]], [10e9, 11e9])

    def test_voce_standard_ferma_a_anni_fa(self):
        lordo = F.UTILE_LORDO_IMPOSTE[0]
        d = _fatti({"Revenues": [_f(10e9, 2017), _f(11e9, 2018)],
                    "CostsAndExpenses": [_f(9e9, 2024), _f(9e9, 2025)], lordo: [_f(2e9, 2024), _f(3e9, 2025)],
                    "NetIncomeLoss": [_f(1e9, 2017), _f(1e9, 2018), _f(1e9, 2024), _f(2e9, 2025)]})
        r = F.estrai(d)
        self.assertEqual([(a["a"], a["ricavi"]) for a in r["anni"]], [(2024, 11e9), (2025, 12e9)])

    def test_senza_ricavi_e_senza_costi_niente_bilancio(self):
        self.assertIsNone(F.estrai(_fatti({"NetIncomeLoss": [_f(1e9, 2024), _f(1e9, 2025)]})))


class TestUnisci(unittest.TestCase):
    def test_annuali_dalla_societa_di_prima_trimestri_dalla_nuova(self):
        prima = _fatti({"Revenues": [_f(340e9, 2024), _f(330e9, 2025)], "NetIncomeLoss": [_f(33e9, 2024), _f(28e9, 2025)]})
        dopo = _fatti({"Revenues": [_f(85e9, 2026, "10-Q", "Q1", "2026-01-01", "2026-03-31")],
                       "NetIncomeLoss": [_f(7e9, 2026, "10-Q", "Q1", "2026-01-01", "2026-03-31")]})
        self.assertIsNone(F.estrai(dopo))
        u = F.unisci_fatti(prima, dopo)
        self.assertEqual([a["a"] for a in F.estrai(u)["anni"]], [2024, 2025])
        self.assertEqual(len(u["facts"]["us-gaap"]["Revenues"]["units"]["USD"]), 3)
        self.assertEqual(F.trimestri(u)[-1]["fine"], "2026-03-31")

    def test_uno_dei_due_manca(self):
        a = _fatti({"Revenues": []})
        self.assertIs(F.unisci_fatti(None, a), a)
        self.assertIs(F.unisci_fatti(a, None), a)

    def test_tabella(self):
        self.assertEqual(F.CIK_PRIMA["XOM"], 34088)


class TestFlussiLs(unittest.TestCase):
    def test_stesso_ordine_e_lunghezza_dei_flussi(self):
        ser = [{"date": f"2026-01-{i + 1:02d}", "oi": 1000 + i, "long": 100 + 7 * i, "short": 80 + (i % 3) * 5,
                "net": 100 + 7 * i - 80 - (i % 3) * 5} for i in range(30)]
        f, ls = analisi.flussi(ser), analisi.flussi_ls(ser)
        self.assertEqual(len(f), len(ls))
        self.assertEqual(len(ls), 26)
        self.assertEqual(ls[-1], [7, ser[-1]["short"] - ser[-2]["short"]])

    def test_bitcoin_settimana_vera(self):
        ser = [{"date": "2026-12-01", "oi": 16424, "long": 13732, "short": 10776, "net": 2956},
               {"date": "2026-12-08", "oi": 18973, "long": 12404, "short": 12630, "net": -226}]
        self.assertEqual(analisi.flussi_ls(ser), [[-1328, 1854]])
        self.assertEqual(analisi.flussi(ser)[0][1], -19.19)


if __name__ == "__main__":
    unittest.main()

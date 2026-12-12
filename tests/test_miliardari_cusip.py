# -*- coding: utf-8 -*-
"""v9.367 CUSIP -> ticker: tabella fissa e quotazione di riflesso. Nessuna rete."""
import os
import unittest


class TestCusipNoti(unittest.TestCase):
    """v9.367 tabella fissa dei CUSIP che OpenFIGI non traduce + quotazione di riflesso (ticker con asterisco)."""

    def test_tabella_fissa_vince_sulla_cache_senza_rete(self):
        import tempfile
        from cot_radar import miliardari as m
        with tempfile.TemporaryDirectory() as d:
            m._scrivi(os.path.join(d, "cusip_ticker.json"), {"037833100": "AAPL", "N07059210": ""})
            mappa = m.tickers({"037833100": "APPLE INC", "N07059210": "ASML HLDG NV", "02079K404": "ALPHABET INC"}, d, "prova")
            self.assertEqual(mappa["N07059210"], "ASML")
            self.assertEqual(mappa["02079K404"], "GOOGL")
            self.assertEqual(mappa["037833100"], "AAPL")

    def test_scegli_quotazione_usa_prima_poi_asterisco(self):
        from cot_radar import miliardari as m
        usa = [{"marketSector": "Equity", "exchCode": "UN", "ticker": "BRK/B"}]
        self.assertEqual(m._scegli(usa), "BRK-B")
        mx = [{"marketSector": "Equity", "exchCode": "MM", "ticker": "QRVO*", "securityType": "Common Stock"}]
        self.assertEqual(m._scegli(mx), "QRVO")
        altro = [{"marketSector": "Equity", "exchCode": "S4", "ticker": "J5AD", "securityType": "Common Stock"}]
        self.assertEqual(m._scegli(altro), "")

    def test_tabella_fissa_solo_ticker_validi(self):
        from cot_radar import miliardari as m
        from cot_radar import elenco_extra as e
        for c, t in m.CUSIP_NOTI.items():
            self.assertEqual(len(c), 9)
            self.assertTrue(e.TICKER_OK.match(t), t)
        self.assertTrue(set(m.CUSIP_NOTA) <= set(m.CUSIP_NOTI))


class TestNonQuotate(unittest.TestCase):
    def test_segna_e_toglie(self):
        import json, tempfile
        from cot_radar import elenco_extra as e
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "pubblico"))
            f = os.path.join(d, "pubblico", "miliardari.json")
            dati = {"investitori": [{"pos": [{"t": "QRVO", "nome": "QORVO INC"}, {"t": "AAPL", "nome": "APPLE INC", "nq": 1},
                                             {"t": None, "nome": "SENZA"}], "vendute": [{"t": "WBD", "nome": "WBD"}], "mosse": []}],
                    "piu_presenti": [{"t": "QRVO", "nome": "QORVO INC", "chi": ["a"]}]}
            json.dump(dati, open(f, "w"))
            self.assertEqual(e.segna(d, {"QRVO", "WBD"}), 3)
            r = json.load(open(f))
            p = r["investitori"][0]["pos"]
            self.assertEqual(p[0].get("nq"), 1)
            self.assertNotIn("nq", p[1])
            self.assertNotIn("nq", p[2])
            self.assertEqual(r["investitori"][0]["vendute"][0].get("nq"), 1)
            self.assertEqual(r["piu_presenti"][0].get("nq"), 1)
            self.assertEqual(e.segna(d, set()), 0)
            self.assertNotIn("nq", json.load(open(f))["investitori"][0]["pos"][0])

    def test_file_mancante_non_blocca(self):
        import tempfile
        from cot_radar import elenco_extra as e
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(e.segna(d, {"X"}), 0)


if __name__ == "__main__":
    unittest.main()

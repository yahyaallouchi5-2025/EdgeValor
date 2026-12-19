# -*- coding: utf-8 -*-
"""v9.483 bitcoin di Strategy (strategy_btc.py): lettura dei formati delle dichiarazioni, pulizia, archivio."""
import json
import os
import tempfile
import unittest
from datetime import date

from cot_radar import strategy_btc as s

TABELLA = ("BTC Update On December 7, 2026, Strategy announced updates: During Period November 30, 2026 to December 6, 2026 "
           "As of December 6, 2026 BTC Purchased (1) Aggregate Purchase Price (in millions) (2) Average Purchase Price (2) "
           "Aggregate BTC Holdings Aggregate Purchase Price (in billions) (2) Average Purchase Price (2) 500 $ 24.1 $ 48,270 "
           "853,000 $ 64.32 $ 75,409 (1) The bitcoin purchases were made")
TABELLA_2025 = ("As of March 30, 2025 BTC Acquired (1) Aggregate Purchase Price (2) Average Purchase Price (2) Aggregate BTC Holdings "
                "Aggregate Purchase Price (2) Average Purchase Price (2) 22,048 $ 1.92 billion $ 86,969 528,185 $ 35.63 billion $ 67,458 (1) The")
VENDITA = ("During Period May 26, 2026 to May 31, 2026* BTC Sold Aggregate Sale Price (in millions) (2) Average Sale Price (2) 32 (1) "
           "$2.5 $77,135 As of May 31, 2026* Aggregate BTC Holdings Aggregate Purchase Price (in billions) (2) Average Purchase Price (2) "
           "843,706 $63.87 $75,699 *Bitcoin activity")
TESTO_MEDIO = ("As of March 29, 2026, Strategy holds approximately 762,099 bitcoin that were acquired at an aggregate purchase price "
               "of $57.69 billion and an average purchase price of approximately $75,694 per bitcoin, inclusive of fees.")
TESTO_AGGREGATO = ("As of December 4, 2020, the Company holds approximately 40,824 bitcoins that were acquired at an aggregate "
                   "purchase price of $475.0 million, inclusive of fees and expenses.")


class TestLettura(unittest.TestCase):
    def test_formati(self):
        self.assertEqual(s.leggi(TABELLA), [("2026-12-06", 853000.0, 75409.0)])
        self.assertEqual(s.leggi(TABELLA_2025), [("2025-03-30", 528185.0, 67458.0)])
        self.assertEqual(s.leggi(VENDITA), [("2026-05-31", 843706.0, 75699.0)])
        self.assertEqual(s.leggi(TESTO_MEDIO), [("2026-03-29", 762099.0, 75694.0)])
        self.assertEqual(s.leggi(TESTO_AGGREGATO), [("2020-12-04", 40824.0, 11635)])   # 475 milioni / 40.824
        self.assertEqual(s.leggi("Nessun bitcoin in questa dichiarazione."), [])
        self.assertEqual(s.leggi(s.testo("<p>As&nbsp;of December 6, 2026</p>" + TABELLA)), [("2026-12-06", 853000.0, 75409.0)])

    def test_pulizia(self):
        p = s.pulisci({"2026-01-04": [700000, 75000], "2026-01-11": [690000, 75000], "2026-01-18": [701000, 75100],
                       "2026-01-25": [702000, 9e9], "2026-02-01": [701500, 75050]})
        self.assertEqual([r[0] for r in p], ["2026-01-04", "2026-01-18", "2026-02-01"])   # calo di 10.000 e costo fuori scala scartati


class TestArchivio(unittest.TestCase):
    def test_solo_nuove_e_file(self):
        sub = {"filings": {"recent": {"form": ["8-K", "10-Q", "8-K"], "filingDate": ["2026-12-07", "2026-11-01", "2026-03-30"],
                                      "accessionNumber": ["A-1", "B-2", "C-3"], "primaryDocument": ["a.htm", "b.htm", "c.htm"]}, "files": []}}
        chieste = []

        def get(u):
            chieste.append(u)
            if "submissions" in u:
                return json.dumps(sub).encode()
            return (TABELLA if "a.htm" in u else TESTO_MEDIO).encode()
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(s.aggiorna(d, oggi=date(2026, 12, 19), get=get), 2)
            with open(os.path.join(d, "pubblico", "strategy_btc.json")) as fh:
                js = json.load(fh)
            self.assertEqual(js["p"], [["2026-03-29", 762099, 75694], ["2026-12-06", 853000, 75409]])
            n = len(chieste)
            s.aggiorna(d, oggi=date(2026, 12, 20), get=get)
            self.assertEqual(len(chieste), n + 1)          # al giro dopo solo l'elenco: le dichiarazioni gia' lette non si richiedono


if __name__ == "__main__":
    unittest.main()

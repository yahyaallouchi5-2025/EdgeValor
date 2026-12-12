# -*- coding: utf-8 -*-
"""v9.370 listini completi dai file degli ETF (listini_etf.py). Nessuna rete: file di prova con la struttura vera."""
import tempfile
import unittest
from datetime import date

from cot_radar import azioni as A
from cot_radar import listini_etf as L

SETT = ["Materials", "Financials", "Industrials", "Real Estate", "Consumer Discretionary", "Health Care", "Energy",
        "Information Technology", "Communication", "Consumer Staples", "Utilities"]
CODA = ',"1","1","1","1","1","Canada","Toronto Stock Exchange","CAD","1.00","CAD"'
# struttura vera dei file degli ETF: due righe di testata, poi l'intestazione, azioni, liquidita', future e la nota finale
TESTO = ('Fund Holdings as of,"11-Dec-2026"\n\xa0\nTicker,Name,Sector,Asset Class,Market Value,Weight (%),Notional Value,'
         'Shares,Price,Location,Exchange,Currency,FX Rate,Market Currency\n'
         + "\n".join('"T%03d","SOCIETA DI PROVA %d LTD","%s","Equity"%s' % (i, i, SETT[i % 11], CODA) for i in range(160))
         + '\n"TECK.B","TECK RESOURCES SUBORDINATE VOTING","Materials","Equity"' + CODA
         + '\n"REI.UN","RIOCAN REAL ESTATE INVESTMENT TRUST","Real Estate","Equity"' + CODA
         + '\n"2299955D","TITOLO SOSPESO","Energy","Equity"' + CODA
         + '\n"CAD","CAD CASH","Cash and/or Derivatives","Cash"' + CODA
         + '\n"PTZ6","S&P/TSE 60 INDEX DEC 26","Cash and/or Derivatives","Futures"' + CODA
         + '\n\xa0\n"Total allocation percentages may not equal 100% due to rounding."\n')


class TestLeggiFile(unittest.TestCase):
    def test_solo_azioni_con_settore_nostro(self):
        t = L.leggi_file(TESTO, ".TO")
        self.assertEqual(len(t), 162)                      # 160 + TECK.B + REI.UN; fuori liquidita', future, titolo sospeso
        self.assertEqual(t["TECK-B.TO"]["s"], "mat")
        self.assertEqual(t["REI-UN.TO"]["s"], "imm")
        self.assertNotIn("CAD.TO", t)
        self.assertNotIn("2299955D.TO", t)
        settori = {s[0] for s in A.SETTORI}
        self.assertTrue(all(x["s"] in settori for x in t.values()))

    def test_nome_leggibile(self):
        self.assertEqual(L._nome("COMMONWEALTH BANK OF AUSTRALIA"), "Commonwealth Bank of Australia")
        self.assertEqual(L._nome("BHP GROUP LTD"), "BHP Group LTD")

    def test_file_sbagliato_non_passa(self):
        with self.assertRaises(ValueError):
            L.leggi_file("<html>pagina di errore</html>", ".AX")
        with self.assertRaises(ValueError):                 # poche righe
            L.leggi_file("\n".join(TESTO.splitlines()[:30]), ".AX")
        with self.assertRaises(ValueError):                 # settore mai visto
            L.leggi_file(TESTO.replace('"Utilities"', '"Settore Nuovo"'), ".AX")


class TestAggiorna(unittest.TestCase):
    def test_scrive_poi_aspetta_una_settimana_e_non_perde_i_dati_se_la_fonte_cade(self):
        with tempfile.TemporaryDirectory() as d:
            chiamate = []

            def get(u):
                chiamate.append(u)
                return TESTO
            r = L.aggiorna(d, oggi=date(2026, 12, 12), get=get)
            self.assertEqual(r, {"asx50": 162, "tsx60": 162})
            self.assertEqual(len(chiamate), 2)
            L.aggiorna(d, oggi=date(2026, 12, 15), get=get)             # dentro la settimana: nessun download
            self.assertEqual(len(chiamate), 2)

            def giu(u):
                raise OSError("fonte non raggiungibile")
            r = L.aggiorna(d, oggi=date(2026, 12, 25), get=giu)         # scaduto ma la fonte cade: resta quello di prima
            self.assertEqual(r, {"asx50": 162, "tsx60": 162})
            tit = L.titoli(d)
            self.assertEqual(len(tit), 324)
            self.assertTrue(any(x["t"] == "T001.AX" and x["l"] == ["asx50"] for x in tit))

    def test_cartella_vuota(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(L.titoli(d), [])


class TestElenco(unittest.TestCase):
    def test_entrano_nell_elenco_senza_doppioni(self):
        with tempfile.TemporaryDirectory() as d:
            L.aggiorna(d, oggi=date(2026, 12, 12), get=lambda u: TESTO.replace('"T000"', '"RY"'))
            prima = len(A.elenco())
            try:
                A.carica_extra(d)
                el = A.elenco()
            finally:
                A.EXTRA[:] = []
            self.assertEqual(len({x["t"] for x in el}), len(el))
            self.assertGreater(len(el), prima + 300)
            self.assertEqual(sum(x["t"] == "RY.TO" for x in el), 1)      # gia' nel CSV: resta la riga del CSV
            self.assertEqual(len(A.elenco()), prima)

    def test_nomi_dei_listini(self):
        self.assertIn("ASX 200", A.LISTINI["asx50"])
        self.assertIn("TSX Composite", A.LISTINI["tsx60"])


if __name__ == "__main__":
    unittest.main()

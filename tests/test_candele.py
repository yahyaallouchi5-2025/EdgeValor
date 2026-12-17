# -*- coding: utf-8 -*-
"""v8.75 file mensili delle candele orarie per la scheda Live (stagionalita_orari.candele_mensili)."""
import json
import os
import sys
import tempfile
import unittest
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from cot_radar import stagionalita_orari as S  # noqa: E402


def ts(s):
    return int(datetime.strptime(s, "%Y-%m-%d %H").replace(tzinfo=timezone.utc).timestamp())


class TestCandele(unittest.TestCase):
    def test_mesi_e_formato(self):
        ore = {ts("2025-09-30 23"): [1, 2, 0.5, 1.5, 60],          # prima di H1_DAL (ottobre 2025): esclusa
               ts("2026-10-31 23"): [1.123456789, 1.2, 1.1, 1.15, 60],
               ts("2026-11-02 01"): [2, 3, 1, 2.5, 60]}
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_mensili("EURUSD.FOREX", ore, d), 2)
            cart = os.path.join(d, "h1", "EURUSD.FOREX")
            self.assertEqual(sorted(os.listdir(cart)), ["2026-10.json", "2026-11.json"])
            ott = json.load(open(os.path.join(cart, "2026-10.json")))
            self.assertEqual(ott["t0"], ts("2026-10-01 00"))
            self.assertEqual(ott["b"], [[30 * 24 + 23, 1.12346, 1.2, 1.1, 1.15]])   # ore dall'inizio del mese, 6 cifre
            nov = json.load(open(os.path.join(cart, "2026-11.json")))
            self.assertEqual(nov["b"][0][0], 25)

    def test_vuoto(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_mensili("X.US", {}, d), 0)
            self.assertFalse(os.path.exists(os.path.join(d, "h1")))


    def test_riserva_eod(self):
        """v9.145 i giorni EOD si aggiungono solo dopo l'ultimo giorno costruito dalle ore."""
        with tempfile.TemporaryDirectory() as d:
            S.salva_ultimi_eod("X.US", d, get=lambda *a: [
                {"date": "2026-11-20", "open": 9, "high": 9, "low": 9, "close": 9},
                {"date": "2026-11-23", "open": 1.5, "high": 3, "low": 1.4, "close": 2.5}])
            ex = S.ultimi_eod("X.US", d)
            self.assertEqual(len(ex), 2)
            S.candele_giornaliere("X.US", {ts("2026-11-20 15"): [1, 2, 0.5, 1.5, 60]}, d,
                                  __import__("datetime").date(2026, 11, 23), extra=ex)
            self.assertEqual(json.load(open(os.path.join(d, "d1", "X.US.json")))["d"],
                             [["2026-11-20", 9.0, 9.0, 9.0, 9.0], ["2026-11-23", 1.5, 3.0, 1.4, 2.5]])   # v9.351 vale la candela ufficiale
            self.assertEqual(S.ultimi_eod("Y.US", d), [])
            # v9.351 forex: la candela ricostruita dalle ore resta (giornata che chiude alle 17 di New York)
            S.candele_giornaliere("EURUSD.FOREX", {ts("2026-11-20 15"): [1, 2, 0.5, 1.5, 60]}, d,
                                  __import__("datetime").date(2026, 11, 23), extra=ex)
            self.assertEqual(json.load(open(os.path.join(d, "d1", "EURUSD.FOREX.json")))["d"][0],
                             ["2026-11-20", 1.0, 2.0, 0.5, 1.5])

    def test_archivio_eod_si_accumula(self):
        """v9.351 il file _eod tiene i giorni gia' salvati e aggiorna quelli che tornano."""
        with tempfile.TemporaryDirectory() as d:
            S.salva_ultimi_eod("GSPC.INDX", d, get=lambda *a: [
                {"date": "2026-11-19", "open": 5, "high": 6, "low": 4, "close": 5},
                {"date": "2026-11-20", "open": 5, "high": 6, "low": 4, "close": 5.5}])
            S.salva_ultimi_eod("GSPC.INDX", d, get=lambda *a: [
                {"date": "2026-11-20", "open": 5, "high": 7, "low": 4, "close": 6},
                {"date": "2026-11-23", "open": 6, "high": 7, "low": 5, "close": 6.5}])
            self.assertEqual(S.ultimi_eod("GSPC.INDX", d),
                             [["2026-11-19", 5.0, 6.0, 4.0, 5.0], ["2026-11-20", 5.0, 7.0, 4.0, 6.0],
                              ["2026-11-23", 6.0, 7.0, 5.0, 6.5]])


if __name__ == "__main__":
    unittest.main()


class TestGiornaliere(unittest.TestCase):
    """v8.84 candele giornaliere dal'archivio orario (giorno = chiusura delle 17 di New York)."""
    def test_giorno_di_new_york(self):
        from datetime import date
        ore = {ts("2026-11-19 21"): [1.0, 1.2, 0.9, 1.1, 60],      # gio 16:00 NY -> giovedi'
               ts("2026-11-19 23"): [1.1, 1.3, 1.05, 1.25, 60],    # gio 18:00 NY -> venerdi' (dopo le 17)
               ts("2026-11-20 15"): [1.25, 1.26, 1.0, 1.02, 60],   # ven 10:00 NY -> venerdi'
               ts("2026-11-22 23"): [2.0, 2.1, 1.9, 2.05, 60],     # dom 18:00 NY -> lunedi'
               ts("2019-01-04 12"): [9, 9, 9, 9, 60]}              # troppo vecchia: esclusa (oltre D1_GIORNI)
        g = S.giornaliere(ore, date(2026, 11, 23))
        self.assertEqual([x[0] for x in g], ["2026-11-19", "2026-11-20", "2026-11-23"])
        self.assertEqual(g[1][1:], [1.1, 1.3, 1.0, 1.02])          # apertura, massimo, minimo, chiusura del venerdi'

    def test_file(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_giornaliere("X.US", {}, d), 0)
            self.assertEqual(S.candele_giornaliere("X.US", {ts("2026-11-20 15"): [1, 2, 0.5, 1.5, 60]}, d,
                                                   __import__("datetime").date(2026, 11, 23)), 1)
            self.assertEqual(json.load(open(os.path.join(d, "d1", "X.US.json")))["d"], [["2026-11-20", 1.0, 2.0, 0.5, 1.5]])


class TestGiornaliereCripto(unittest.TestCase):
    # v9.221 cripto: giorno di calendario UTC, sabato e domenica restano giorni (prima finivano nel lunedi')
    def test_fine_settimana_cripto(self):
        from datetime import date, datetime, timezone
        from cot_radar import stagionalita_orari as S
        t = lambda s: int(datetime.strptime(s, "%Y-%m-%d %H").replace(tzinfo=timezone.utc).timestamp())
        ore = {t("2026-12-04 23"): [10, 11, 9, 10.5], t("2026-12-05 01"): [10.5, 12, 10, 11],
               t("2026-12-05 13"): [11, 11.5, 8, 9], t("2026-12-06 10"): [9, 9.5, 8.5, 9.2]}
        g = S.giornaliere(ore, date(2026, 12, 6), cripto=True)
        self.assertEqual([r[0] for r in g], ["2026-12-04", "2026-12-05", "2026-12-06"])
        self.assertEqual(g[1], ["2026-12-05", 10.5, 12, 8, 9])
        # gli altri mercati: niente sabato e domenica
        g2 = S.giornaliere(ore, date(2026, 12, 6))
        self.assertNotIn("2026-12-05", [r[0] for r in g2])

    def test_forex_barra_del_venerdi_sera(self):
        # v9.240 barra-ultimo-prezzo del forex alle 22:00 UTC del venerdi': mai una candela del lunedi' nel futuro
        from datetime import date, datetime, timezone
        from cot_radar import stagionalita_orari as S
        t = lambda s: int(datetime.strptime(s, "%Y-%m-%d %H").replace(tzinfo=timezone.utc).timestamp())
        ore = {t("2026-12-04 21"): [1.1, 1.2, 1.0, 1.15], t("2026-12-04 22"): [1.16, 1.16, 1.16, 1.16],
               t("2026-12-06 22"): [1.17, 1.18, 1.17, 1.18]}           # domenica 17:00 NY: apre il lunedi'
        g = S.giornaliere(ore, date(2026, 12, 5))
        self.assertEqual([r[0] for r in g], ["2026-12-04", "2026-12-07"])
        self.assertEqual(g[1][1], 1.17)                                   # apertura del lunedi' = domenica sera


class TestPulizia(unittest.TestCase):
    """v9.438 pulizia dei prezzi: frazionamenti riproporzionati, tassi dalla Fed di New York se FRED non risponde."""
    def test_frazionamento_2_per_1(self):
        ore = {}
        for i in range(30):                                   # 30 giorni di borsa, una candela alle 15 UTC
            g = datetime(2026, 10, 1, 15, tzinfo=timezone.utc) + __import__("datetime").timedelta(days=i)
            if g.weekday() >= 5:
                continue
            p = 300.0 if i < 15 else 150.0
            ore[int(g.timestamp())] = [p, p + 1, p - 1, p, 10]
        fr = S.rettifica_frazionamenti("XLK.US", ore, oggi=__import__("datetime").date(2026, 11, 5))
        self.assertEqual(len(fr), 1)
        self.assertEqual(fr[0][1], 2)
        self.assertTrue(all(abs(v[3] - 150) < 1e-9 for v in ore.values()))   # tutto lo storico allo stesso livello
        self.assertEqual(S.rettifica_frazionamenti("EURUSD.FOREX", {1: [1, 1, 1, 1, 1]}), [])   # solo ETF/azioni USA

    def test_nessun_falso_frazionamento(self):
        righe = [["2026-10-%02d" % (i + 1), 100, 101, 99, 100 * (1.03 ** i)] for i in range(20)]
        self.assertEqual(S.frazionamenti(righe), [])

    def test_tassi_fed_di_new_york(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "d1"))
            vecchio = [["2026-10-%02d" % i, 4.1, 4.1, 4.1, 4.1] for i in range(1, 31)] + [["2026-12-09", 4.1, 4.1, 4.1, 4.1]]
            json.dump({"s": "DFF.FRED", "d": vecchio}, open(os.path.join(d, "d1", "DFF.FRED.json"), "w"))
            def giu(url):
                raise OSError("FRED giu")
            ny = lambda url: json.dumps({"refRates": [{"effectiveDate": "2026-12-15", "percentRate": 4.14},
                                                      {"effectiveDate": "2026-12-14", "percentRate": 4.14},
                                                      {"effectiveDate": "2026-12-09", "percentRate": 4.1}]})
            n = S.candele_fred("DFF.FRED", d, leggi=giu, leggi_nyfed=ny)
            righe = json.load(open(os.path.join(d, "d1", "DFF.FRED.json")))["d"]
            self.assertEqual(n, 33)
            self.assertEqual(righe[-1], ["2026-12-15", 4.14, 4.14, 4.14, 4.14])

    def test_indice_fermo_usa_yahoo(self):
        vero = S.yahoo_candele
        try:
            S.yahoo_candele = lambda t, c, **k: [["2026-12-%02d" % i, 44000, 44100, 43900, 44050] for i in range(1, 17)]
            with tempfile.TemporaryDirectory() as d:
                ore = {ts("2021-09-03 15"): [25000, 25100, 24900, 25050, 1]}      # ore ferme al 2021
                self.assertEqual(S.candele_giornaliere("FTSEMIB.INDX", ore, d, cartella=d), 16)
                righe = json.load(open(os.path.join(d, "d1", "FTSEMIB.INDX.json")))["d"]
                self.assertEqual(righe[-1][0], "2026-12-16")
        finally:
            S.yahoo_candele = vero

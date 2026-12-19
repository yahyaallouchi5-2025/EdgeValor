# -*- coding: utf-8 -*-
"""v9.102 candele giornaliere EOD per oro e argento spot (stagionalita_orari.candele_eod)."""
import json
import os
import tempfile
import unittest
from datetime import date, timedelta

from cot_radar import stagionalita_orari as S


class TestEod(unittest.TestCase):
    def test_scrive_solo_giorni_feriali(self):
        g0 = date.today() - timedelta(days=79)          # v9.348 date recenti: i simboli fermi non scrivono il file
        righe = [{"date": (g0 + timedelta(days=i)).isoformat(), "open": 2000 + i, "high": 2010 + i, "low": 1990 + i,
                  "close": 2005 + i} for i in range(80)]
        with tempfile.TemporaryDirectory() as d:
            n = S.candele_eod("XAUUSD.FOREX", d, get=lambda p, q: righe)
            x = json.load(open(os.path.join(d, "d1", "XAUUSD.FOREX.json")))
        self.assertTrue(40 < n < 80)
        self.assertEqual(x["s"], "XAUUSD.FOREX")
        self.assertTrue(all(date.fromisoformat(r[0]).weekday() < 5 for r in x["d"]))

    def test_simbolo_fermo_niente_file(self):
        """v9.348 un simbolo fermo da anni (es. TON-USD.CC) non scrive il file: si passa al simbolo successivo."""
        g0 = date(2021, 6, 1)
        righe = [{"date": (g0 + timedelta(days=i)).isoformat(), "open": 2, "high": 3, "low": 1, "close": 2}
                 for i in range(120)]
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_eod("TON-USD.CC", d, giorni=4000, get=lambda p, q: righe), 0)
            self.assertFalse(os.path.exists(os.path.join(d, "d1", "TON-USD.CC.json")))

    def test_pochi_dati_niente_file(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_eod("XAUUSD.FOREX", d, get=lambda p, q: None), 0)
            self.assertFalse(os.path.exists(os.path.join(d, "d1")))


if __name__ == "__main__":
    unittest.main()


class TestCandeleFred(unittest.TestCase):
    """v9.348 tassi Fed Funds / SOFR da FRED: apertura = valore del giorno prima, giorni senza dato saltati."""

    def test_scrive_e_salta_i_vuoti(self):
        import json as _j
        from datetime import date, timedelta
        g0, righe, v = date(2026, 1, 5), ["observation_date,DFF"], 4.0
        for i in range(80):
            g = g0 + timedelta(days=i)
            v = 3.75 if i == 40 else v
            righe.append("%s,%s" % (g.isoformat(), "." if i == 10 else v))
        with tempfile.TemporaryDirectory() as d:
            n = S.candele_fred("DFF.FRED", d, leggi=lambda u: "\n".join(righe))
            dati = _j.load(open(os.path.join(d, "d1", "DFF.FRED.json")))["d"]
        self.assertEqual(n, len(dati))
        self.assertTrue(all(date.fromisoformat(r[0]).weekday() < 5 for r in dati))
        cambio = [r for r in dati if r[1] != r[4]]
        self.assertEqual(len(cambio), 1)
        self.assertEqual(cambio[0][1:], [4.0, 4.0, 3.75, 3.75])

    def test_pochi_dati_niente_file(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(S.candele_fred("SOFR.FRED", d, leggi=lambda u: "observation_date,SOFR\n2026-01-05,4.3"), 0)


class TestStoriaLunga(unittest.TestCase):
    """v9.479 storia lunga dei grafici: scarico una volta, rinnovo dopo 30 giorni, file d1x solo se combacia col giornaliero."""

    def righe(self, n=1500, sym_feriali=False, k=1.0):
        out, g = [], date(2012, 1, 2)
        while len(out) < n:
            if not sym_feriali or g.weekday() < 5:
                i = len(out)
                out.append({"date": g.isoformat(), "open": (10 + i) * k, "high": (9 + i) * k, "low": (12 + i) * k, "close": (11 + i) * k})
            g += timedelta(days=1)
        return out

    def d1(self, usc, sym, righe):
        os.makedirs(os.path.join(usc, "d1"), exist_ok=True)
        with open(os.path.join(usc, "d1", sym + ".json"), "w") as fh:
            json.dump({"s": sym, "d": [[r["date"], r["open"], r["high"], r["low"], r["close"]] for r in righe]}, fh)

    def test_scarica_ripulisce_e_scrive(self):
        with tempfile.TemporaryDirectory() as d:
            chiamate = []
            get = lambda p, q: chiamate.append((p, q)) or self.righe()
            self.assertEqual(S.salva_storia_lunga("BTC-USD.CC", d, get=get, oggi=date(2026, 12, 19)), 1500)
            r = S.storia_lunga("BTC-USD.CC", d)
            self.assertEqual(r[0], ["2012-01-02", 10.0, 11.0, 10.0, 11.0])      # massimo e minimo contengono apertura e chiusura
            self.assertEqual(chiamate[0][1]["from"], "2010-01-01")              # Bitcoin dal 2010, gli altri dal 2000
            S.salva_storia_lunga("BTC-USD.CC", d, get=get, oggi=date(2026, 12, 29))
            self.assertEqual(len(chiamate), 1)                                   # dopo 10 giorni non si richiede
            S.salva_storia_lunga("BTC-USD.CC", d, get=get, oggi=date(2027, 1, 19))
            self.assertEqual(len(chiamate), 2)                                   # dopo 31 si'
            usc = os.path.join(d, "pubblico")
            self.d1(usc, "BTC-USD.CC", self.righe()[-400:])
            self.assertEqual(S.candele_lunghe("BTC-USD.CC", usc, d), 1500)
            with open(os.path.join(usc, "d1x", "BTC-USD.CC.json")) as fh:
                js = json.load(fh)
            self.assertEqual((js["s"], len(js["d"])), ("BTC-USD.CC", 1500))

    def test_non_cripto_senza_fine_settimana_e_dal_2000(self):
        with tempfile.TemporaryDirectory() as d:
            visti = []
            n = S.salva_storia_lunga("EURUSD.FOREX", d, get=lambda p, q: visti.append(q) or self.righe(2000), oggi=date(2026, 12, 19))
            self.assertEqual(visti[0]["from"], "2000-01-01")
            self.assertTrue(n < 2000)                                            # sabati e domeniche tolti
            self.assertTrue(all(date.fromisoformat(r[0]).weekday() < 5 for r in S.storia_lunga("EURUSD.FOREX", d)))

    def test_scala_diversa_dal_giornaliero_niente_file(self):
        with tempfile.TemporaryDirectory() as d:
            S.salva_storia_lunga("SPY.US", d, get=lambda p, q: self.righe(1600, True), oggi=date(2026, 12, 19))
            usc = os.path.join(d, "pubblico")
            self.d1(usc, "SPY.US", self.righe(1600, True, k=0.5)[-400:])        # giornaliero a meta' prezzo: non combacia
            self.assertEqual(S.candele_lunghe("SPY.US", usc, d), 0)
            self.assertFalse(os.path.exists(os.path.join(usc, "d1x", "SPY.US.json")))
            self.d1(usc, "SPY.US", self.righe(1600, True)[-400:])               # stessa scala: file scritto
            self.assertEqual(S.candele_lunghe("SPY.US", usc, d), 1600)

    def test_frazionamento_riproporzionato(self):
        r = self.righe(1600, True)
        for x in r[:800]:                                                        # prima del frazionamento 2 per 1 i prezzi erano doppi
            for k in ("open", "high", "low", "close"):
                x[k] *= 2
        with tempfile.TemporaryDirectory() as d:
            S.salva_storia_lunga("XLK.US", d, get=lambda p, q: r, oggi=date(2026, 12, 19))
            v = S.storia_lunga("XLK.US", d)
            self.assertAlmostEqual(v[799][4] / v[800][4], 810 / 811, places=3)   # niente scalino nel punto del frazionamento

    def test_scarico_fallito_o_storia_corta(self):
        with tempfile.TemporaryDirectory() as d:
            S.salva_storia_lunga("BTC-USD.CC", d, get=lambda p, q: self.righe(), oggi=date(2026, 1, 1))
            self.assertEqual(S.salva_storia_lunga("BTC-USD.CC", d, get=lambda p, q: None, oggi=date(2026, 6, 1)), 1500)
            self.assertEqual(len(S.storia_lunga("BTC-USD.CC", d)), 1500)         # scarico fallito: resta l'archivio
            # storia corta: nessun file, ma non si richiede a ogni giro
            self.assertEqual(S.salva_storia_lunga("TON-USD.CC", d, get=lambda p, q: self.righe(300), oggi=date(2026, 6, 1)), 0)
            self.assertFalse(S.storia_lunga_da_scaricare("TON-USD.CC", d, date(2026, 6, 10)))
            self.assertEqual(S.candele_lunghe("TON-USD.CC", os.path.join(d, "pubblico"), d), 0)

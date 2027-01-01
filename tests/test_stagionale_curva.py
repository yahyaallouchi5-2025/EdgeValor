# -*- coding: utf-8 -*-
"""v9.617 Stagionalita' semplice: prove del calcolo (cot_radar/stagionale_curva.py) su prezzi costruiti apposta."""
import math
import unittest
from datetime import date, timedelta

from cot_radar import stagionale_curva as S


def prezzi(anni, spinta=None, deriva=0.0):
    """Prezzi di tutti i giorni feriali. spinta = (mese, giorno, durata, % totale) uguale ogni anno; deriva = % al giorno."""
    out, p, d = [], 100.0, date(anni[0] - 1, 12, 1)
    while d.year <= anni[-1]:
        if d.weekday() < 5:
            r = deriva / 100
            if spinta:
                m, g, durata, tot = spinta
                inizio = date(d.year, m, g)
                if inizio <= d < inizio + timedelta(days=durata):
                    r += (tot / 100) / (durata * 5 / 7)
            r += 0.002 * math.sin(d.toordinal() * 1.7)          # un po' di rumore, sempre uguale
            p *= 1 + r
            out.append((d.isoformat(), p))
        d += timedelta(days=1)
    return out


class Curva(unittest.TestCase):
    ANNI = list(range(2011, 2026))

    def test_curva_ha_365_giorni_e_parte_da_100(self):
        c = S.curva_anno(prezzi(self.ANNI), set(self.ANNI))
        self.assertEqual(len(c), 365)
        self.assertAlmostEqual(c[0][2], 100, delta=1)

    def test_trova_la_finestra_messa_apposta(self):
        # ogni anno +6% in 30 giorni dal 10 marzo, nessuna tendenza: deve trovarla, al rialzo e affidabile
        f = S.prossima_finestra(prezzi(self.ANNI, spinta=(3, 10, 30, 6.0)), date(2026, 3, 1), 15)
        self.assertEqual(f["verso"], "rialzo")
        self.assertTrue(f["affidabile"], f["non_superati"])
        self.assertEqual(f["a_favore"], f["n"])
        self.assertTrue("2026-03-01" <= f["entrata"] <= "2026-03-20", f["entrata"])
        self.assertEqual(len(f["anni"]), 15)

    def test_la_sola_tendenza_non_e_una_finestra(self):
        # mercato che sale sempre allo stesso passo: ogni periodo e' "in rialzo", ma non piu' di un periodo qualsiasi
        f = S.prossima_finestra(prezzi(self.ANNI, deriva=0.04), date(2026, 6, 1), 15)
        self.assertFalse(f["affidabile"])
        self.assertAlmostEqual(f["media"], f["tipico"], delta=0.6)

    def test_il_caso_non_passa(self):
        # v9.801: 60 passeggiate casuali senza stagionalita'. Con la regola di prima ne passavano 8 su 10; adesso al massimo 1 su 20 (qui con margine: 7 su 60)
        import random
        rnd, passate = random.Random(3), 0
        for _ in range(60):
            p, v = [], 100.0
            for d, _x in prezzi(self.ANNI):
                v *= math.exp(rnd.gauss(0, 0.012))
                p.append((d, v))
            f = S.prossima_finestra(p, date(2026, 3, 1), 10)
            passate += bool(f and f["affidabile"])
        self.assertLessEqual(passate, 7)

    def test_pochi_anni_niente_finestra(self):
        self.assertIsNone(S.prossima_finestra(prezzi(list(range(2020, 2026))), date(2026, 3, 1), 10))

    def test_analizza_offre_solo_i_periodi_con_abbastanza_anni(self):
        r = S.analizza(prezzi(self.ANNI), date(2026, 3, 1))
        self.assertEqual(sorted(r["anni"], key=int), ["5", "10", "15"])     # v9.629: 15 anni di storia -> 5, 10 e 15 (non 20, 25, 30)
        self.assertIsNone(r["anni"]["5"]["finestra"])                       # sotto i 10 anni: curva si', finestra automatica no
        self.assertEqual(len(r["anni"]["5"]["curva"]), len(r["anni"]["10"]["curva"]))
        self.assertEqual(r["anni"]["10"]["n"], 10)


if __name__ == "__main__":
    unittest.main()


class Serie(unittest.TestCase):
    """v9.617 serie dei prezzi per il calcolo: storia lunga + giorni recenti, con i controlli sui dati."""

    def righe(self, pts):
        return [[d, p, p, p, p] for d, p in pts]

    def test_unisce_storia_lunga_e_giorni_recenti_senza_doppioni(self):
        tutti = prezzi(list(range(2011, 2026)))
        lunga, recenti = self.righe(tutti[:-30]), self.righe(tutti[-60:])
        s = S.serie(lunga, recenti, "XAUUSD.FOREX")
        self.assertEqual(len(s), len(tutti))
        self.assertEqual(s[-1][0], tutti[-1][0])
        self.assertEqual([d for d, _ in s], sorted({d for d, _ in s}))

    def test_storia_corta_o_salto_di_un_etf_niente_serie(self):
        self.assertIsNone(S.serie(self.righe(prezzi([2024, 2025])), [], "SPY.US"))
        tutti = prezzi(list(range(2011, 2026)))
        rotta = [(d, p / 10 if d > "2018-06-01" else p) for d, p in tutti]      # frazionamento non corretto
        self.assertIsNone(S.serie(self.righe(rotta), [], "EWG.US"))
        self.assertIsNotNone(S.serie(self.righe(rotta), [], "BTC-USD.CC"))     # il controllo vale solo per ETF e azioni

    def test_anno_scorso_incompleto_nessun_numero(self):
        tutti = [x for x in prezzi(list(range(2011, 2026))) if x[0] < "2025-11-01"]
        self.assertEqual(S.analizza(tutti, date(2026, 3, 1))["anni"], {})


class Giro(unittest.TestCase):
    """v9.617 aggancio al giro degli orari: stesso file della scheda, una volta al giorno, nessuna chiamata di rete."""

    def test_scrive_e_poi_riusa_il_calcolo_del_giorno(self):
        import json
        import os
        import tempfile
        from unittest import mock
        from cot_radar import stagionalita_orari as O
        tutti = prezzi(list(range(2005, 2026)), spinta=(3, 10, 30, 6.0))
        with tempfile.TemporaryDirectory() as t:
            os.makedirs(os.path.join(t, "_eodx"))
            os.makedirs(os.path.join(t, "pub", "d1"))
            with open(os.path.join(t, "_eodx", "XAUUSD.FOREX.json"), "w") as fh:
                json.dump({"al": "2026-02-20", "d": [[d, p, p, p, p] for d, p in tutti]}, fh)
            oggi = date(2026, 3, 1)
            r = O.stagionale_smart("XAUUSD.FOREX", t, os.path.join(t, "pub"), oggi)
            self.assertEqual(sorted(r["anni"], key=int), ["5", "10", "15", "20"])   # v9.629
            self.assertEqual(r["v"], S.VERSIONE)
            self.assertEqual(len(r["anni"]["10"]["curva"]), 365)
            with open(os.path.join(t, "pub", "XAUUSD.FOREX.json"), "w") as fh:
                json.dump({"s": "XAUUSD.FOREX", "smart": r}, fh)
            with mock.patch.object(S, "analizza", side_effect=AssertionError("non deve ricalcolare")):
                self.assertEqual(O.stagionale_smart("XAUUSD.FOREX", t, os.path.join(t, "pub"), oggi), r)
            # il giorno dopo si ricalcola
            self.assertEqual(O.stagionale_smart("XAUUSD.FOREX", t, os.path.join(t, "pub"), date(2026, 3, 2))["oggi"], "2026-03-02")

    def test_pagina_e_sorveglianza_agganciate(self):
        import os
        radice = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        leggi = lambda *p: open(os.path.join(radice, *p), encoding="utf-8").read()
        self.assertIn("window.ebStagSmart.monta(box,X,R.sel)", leggi("web", "js", "10b_stag_roma.js"))
        self.assertIn("window.ebStagSmart={monta};", leggi("web", "js", "10c_stag_smart.js"))
        self.assertIn("window.ebSimChiave=", leggi("web", "js", "13c_candele.js"))
        self.assertIn('"smart": {"n": n_smart', leggi("cot_radar", "stagionalita_orari.py"))
        self.assertIn("SMART_MIN", leggi("cot_radar", "sorveglianza.py"))
        self.assertIn("Stagionalità più semplice", leggi("web", "js", "39_novita.js"))

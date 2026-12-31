"""v9.390 calendario da fonti pubbliche: settimana, periodi, controllo delle serie, mai riscrivere un valore uscito."""
import json
import os
import sys
import tempfile
import unittest
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from cot_radar import calendario_pub as P            # noqa: E402
from cot_radar import calendario_eco as CE           # noqa: E402

U = timezone.utc


def mesi(dal_a, dal_m, n, f):
    """Serie mensile FRED finta {'AAAA-MM-01': f(i)}."""
    out, a, m = {}, dal_a, dal_m
    for i in range(n):
        out[f"{a}-{m:02d}-01"] = f(i)
        m += 1
        if m > 12:
            a, m = a + 1, 1
    return out


class TestPeriodi(unittest.TestCase):
    def test_periodo(self):
        self.assertEqual(P.periodo("CPI", "US", datetime(2026, 12, 10, tzinfo=U)), "nov 2026")
        self.assertEqual(P.periodo("CPI", "US", datetime(2027, 1, 13, tzinfo=U)), "dic 2026")
        self.assertEqual(P.periodo("PMI man.", "EU", datetime(2026, 12, 16, tzinfo=U)), "dic 2026")
        self.assertEqual(P.periodo("PIL", "US", datetime(2027, 1, 28, tzinfo=U)), "T4 2026")
        self.assertEqual(P.periodo("PIL", "EU", datetime(2026, 10, 30, tzinfo=U)), "T3 2026")
        self.assertEqual(P.periodo("Disoc.", "EU", datetime(2026, 12, 2, tzinfo=U)), "ott 2026")
        self.assertEqual(P.periodo("Disoc.", "GB", datetime(2026, 12, 15, tzinfo=U)), "ott 2026")
        self.assertEqual(P.periodo("Tassi", "US", datetime(2026, 12, 9, tzinfo=U)), "")

    def test_chiave_per(self):
        self.assertEqual(P._chiave_per("nov 2026"), "2026-11")
        self.assertEqual(P._chiave_per("T3 2026"), "2026-Q3")
        self.assertIsNone(P._chiave_per(""))
        self.assertIsNone(P._chiave_per("boh"))

    def test_sigle(self):
        self.assertEqual(P.sigla_di("CPI y/y"), "CPI")
        self.assertEqual(P.sigla_di("Core CPI y/y"), "CPI core")
        self.assertIsNone(P.sigla_di("CPI m/m"))                 # confronto diverso dall'archivio: fuori
        self.assertIsNone(P.sigla_di("French Flash Manufacturing PMI"))
        self.assertEqual(P.sigla_di("Flash Manufacturing PMI"), "PMI man.")
        self.assertEqual(P.sigla_di("Advance GDP q/q"), "PIL")
        self.assertEqual(P.sigla_di("Main Refinancing Rate"), "Tassi")
        self.assertEqual(P.sigla_di("Non-Farm Employment Change"), "NFP")


class TestCalcolo(unittest.TestCase):
    def test_annuale_mensile_differenza(self):
        s = mesi(2025, 1, 24, lambda i: 100 + i)                 # 2025-01 = 100 ... 2026-12 = 123
        self.assertEqual(P._calcola(s, "a", "2026-11"), round((122 / 110 - 1) * 100, 1))
        self.assertEqual(P._calcola(s, "m", "2026-11"), round((122 / 121 - 1) * 100, 1))
        self.assertEqual(P._calcola(s, "d", "2026-11"), 1.0)
        self.assertEqual(P._calcola(s, "m", "2026-01"), round((113 / 112 - 1) * 100, 1))   # gennaio su dicembre
        self.assertIsNone(P._calcola(s, "v", "2030-01"))

    def test_tasso_in_vigore(self):
        s = {"2026-12-09": 4.0, "2026-12-10": 3.75, "2026-12-11": 3.75}
        self.assertEqual(P._calcola(s, "g", None, datetime(2026, 12, 9, 19, tzinfo=U)), 3.75)
        self.assertIsNone(P._calcola(s, "g", None, datetime(2026, 12, 12, tzinfo=U)))    # dato non ancora uscito


def archivio(righe):
    d = tempfile.mkdtemp()
    CE._scrivi(d, {"v": CE.VERSIONE, "ev": {f"{r[0]}|{r[1]}|{r[3]}": r for r in righe}, "mesi": [], "agg": None})
    return d


class TestCompleta(unittest.TestCase):
    def righe_cpi(self, vuota=True, sbagliate=False):
        out = []
        for m in range(1, 12):
            a = 100 + 12 + m - 1                                  # indice del mese m del 2026 nella serie finta
            v = round((a / (a - 12) - 1) * 100, 1) + (1.0 if sbagliate else 0)
            out.append([f"2026-{m + 1:02d}-10T13:30Z", "US", "inf", "CPI", f"{P.MESI[m - 1]} 2026", None, v, None, "%"])
        if vuota:
            out[-1][6] = None                                     # novembre: EODHD non l'ha dato
        return out

    def scarica(self, fonte, spec, cache):
        return mesi(2025, 1, 24, lambda i: 100 + i)

    def test_riempie_solo_i_vuoti(self):
        cart = archivio(self.righe_cpi())
        e = P.completa(cart, adesso=datetime(2026, 12, 13, tzinfo=U), testo_sett="[]", scarica=self.scarica)
        self.assertEqual(e["usciti"], 1)
        d = CE._leggi(cart)
        nov = d["ev"]["2026-12-10T13:30Z|US|CPI"]
        self.assertEqual(nov[6], round((122 / 110 - 1) * 100, 1))
        # gli altri valori usciti restano quelli di EODHD
        ott = d["ev"]["2026-11-10T13:30Z|US|CPI"]
        self.assertEqual(ott[6], self.righe_cpi()[9][6])

    def test_serie_che_non_coincide_scartata(self):
        cart = archivio(self.righe_cpi(sbagliate=True))
        e = P.completa(cart, adesso=datetime(2026, 12, 13, tzinfo=U), testo_sett="[]", scarica=self.scarica)
        self.assertEqual(e["usciti"], 0)
        self.assertTrue(any("US CPI" in x for x in e["scartate"]))
        self.assertIsNone(CE._leggi(cart)["ev"]["2026-12-10T13:30Z|US|CPI"][6])

    def test_futuro_mai_riempito(self):
        r = self.righe_cpi()
        r[-1][0] = "2026-12-20T13:30Z"                            # uscita futura
        cart = archivio(r)
        e = P.completa(cart, adesso=datetime(2026, 12, 13, tzinfo=U), testo_sett="[]", scarica=self.scarica)
        self.assertEqual(e["usciti"], 0)

    def test_settimana_aggiunge_e_completa(self):
        r = self.righe_cpi(vuota=False)
        r.append(["2026-12-16T13:30Z", "US", "cre", "Vendite", "nov 2026", None, None, None, "%"])
        cart = archivio(r)
        sett = json.dumps([
            {"title": "Retail Sales m/m", "country": "USD", "date": "2026-12-16T08:30:00-05:00", "impact": "High",
             "forecast": "0.0%", "previous": "0.2%"},
            {"title": "Official Bank Rate", "country": "GBP", "date": "2026-12-17T07:00:00-05:00", "impact": "High",
             "forecast": "4.25%", "previous": "4.00%"},
            {"title": "CPI m/m", "country": "USD", "date": "2026-12-17T08:30:00-05:00", "forecast": "0.2%"},
            {"title": "Non-Farm Employment Change", "country": "CAD", "date": "2026-12-17T08:30:00-05:00"},
            {"title": "Employment Change", "country": "AUD", "date": "2026-12-16T19:30:00-05:00",
             "forecast": "20.5K", "previous": "-43.5K"},
        ])
        e = P.completa(cart, adesso=datetime(2026, 12, 13, tzinfo=U), testo_sett=sett, scarica=self.scarica)
        d = CE._leggi(cart)["ev"]
        self.assertEqual(d["2026-12-16T13:30Z|US|Vendite"][5], 0.0)          # previsto riempito, ora uguale
        self.assertEqual(d["2026-12-16T13:30Z|US|Vendite"][7], 0.2)
        self.assertEqual(d["2026-12-17T12:00Z|GB|Tassi"][5], 4.25)            # -05:00 -> UTC
        self.assertEqual(d["2026-12-17T00:30Z|AU|Occupati"][5:9], [20.5, None, -43.5, "K"])
        self.assertNotIn("2026-12-17T13:30Z|US|CPI", d)                       # CPI m/m: fuori
        self.assertFalse(any(k.endswith("|CA|NFP") for k in d))               # NFP solo USA
        self.assertEqual(e["aggiunte"], 2)

    def test_fonte_giu_non_rompe(self):
        cart = archivio(self.righe_cpi())
        e = P.completa(cart, adesso=datetime(2026, 12, 13, tzinfo=U), testo_sett="non json",
                       scarica=lambda f, s, c: None)
        self.assertEqual(e["usciti"], 0)
        self.assertIsNone(CE._leggi(cart)["ev"]["2026-12-10T13:30Z|US|CPI"][6])


if __name__ == "__main__":
    unittest.main()


class TestFontiAltreValute(unittest.TestCase):
    """v9.486 lettori delle fonti ufficiali di GBP, CAD, AUD, CHF (testi finti nel formato vero)."""

    def test_boe(self):
        from cot_radar import calendario_pub as P
        self.assertEqual(P._boe("IUDBEDR", "DATE,IUDBEDR\n01 Oct 2026,3.75\n18 Dec 2026,3.5\n"),
                         {"2026-10-01": 3.75, "2026-12-18": 3.5})

    def test_rba(self):
        from cot_radar import calendario_pub as P
        t = "Title,Cash Rate Target\nSeries ID,FIRMMCRTD,FIRMMCCRT\n17-Dec-2026,4.85,\n18-Dec-2026,,\n"
        self.assertEqual(P._rba("FIRMMCRTD", t), {"2026-12-17": 4.85})

    def test_snb(self):
        from cot_radar import calendario_pub as P
        t = '"Date";"D0";"Value"\n"2026-12-11";"LZ";"0"\n"2026-12-11";"SARON";"-0.05"\n'
        self.assertEqual(P._snb("LZ", t), {"2026-12-11": 0.0})

    def test_ons_e_statcan(self):
        from cot_radar import calendario_pub as P
        t = '{"months":[{"date":"2026 OCT","value":"3.6"}],"quarters":[{"date":"2026 Q3","value":"0.1"}]}'
        self.assertEqual(P._ons("/x", t), {"2026-10-01": 3.6, "2026-07-01": 0.1})
        s = '[{"object":{"vectorDataPoint":[{"refPer":"2026-11-01","value":6.4}]}}]'
        self.assertEqual(P._statcan("1", s), {"2026-11-01": 6.4})

    def test_tasso_bce_in_vigore_dopo_una_settimana(self):
        from datetime import datetime, timezone
        from cot_radar import calendario_pub as P
        serie = {"2026-06-10": 2.15, "2026-06-17": 2.4, "2026-06-24": 2.4}
        t = datetime(2026, 6, 11, 12, tzinfo=timezone.utc)
        self.assertEqual(P._calcola(serie, "g7", None, t), 2.4)    # in vigore dal mercoledi' dopo
        self.assertEqual(P._calcola(serie, "g", None, t), 2.15)    # 2 giorni dopo valeva ancora il vecchio


class FonteLettaNelleFeste(unittest.TestCase):
    """v9.732 (31/12/2026): tra Natale e Capodanno non usciva niente di nuovo e il Registro anomalie dava la fonte per ferma."""

    def test_letto_avanza_senza_novita(self):
        import tempfile
        from cot_radar import sorveglianza as S
        cart = tempfile.mkdtemp()
        riga = ["2026-12-01T13:30Z", "US", "inf", "CPI", "nov 2026", 1.0, 1.0, 1.0, "%"]
        P.CE._scrivi(cart, {"v": 4, "ev": {"2026-12-01T13:30Z|US|CPI": riga}, "mesi": [], "agg": "2026-12-01", "pub": "2026-12-26T12:46+00:00"})
        vuota = json.dumps([{"country": "XX", "title": "niente", "date": "2026-12-30T10:00:00+00:00"}] * 6)
        P.completa(cart, adesso=datetime(2026, 12, 31, 7, tzinfo=U), testo_sett=vuota, scarica=lambda *a: None)
        d = P.CE._leggi(cart)
        self.assertEqual(d["pub"], "2026-12-26T12:46+00:00")
        self.assertTrue(d["letto"].startswith("2026-12-31"))
        self.assertNotIn("_letta", d)
        riga_c = [r for r in S.FRESCHEZZA if r[0].startswith("Calendario economico")]
        self.assertEqual(S.problemi_freschezza(datetime(2026, 12, 31, 8, tzinfo=U), {riga_c[0][1]: d}, riga_c), [])
        P.completa(cart, adesso=datetime(2027, 1, 6, 7, tzinfo=U), testo_sett="non json", scarica=lambda *a: None)      # fonte giu': l'anomalia deve uscire
        self.assertTrue(S.problemi_freschezza(datetime(2027, 1, 6, 8, tzinfo=U), {riga_c[0][1]: P.CE._leggi(cart)}, riga_c))

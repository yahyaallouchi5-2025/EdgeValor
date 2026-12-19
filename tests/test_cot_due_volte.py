"""v9.483 COT due volte a settimana (dal 16/12/2026): una riga per settimana e calendario delle uscite."""
import unittest
from datetime import date, datetime

from cot_radar import calendario as C
from cot_radar.calcoli import una_per_settimana


class TestCotDueVolte(unittest.TestCase):
    def test_una_per_settimana(self):
        r = [{"cftc_contract_market_code": c, "report_date_as_yyyy_mm_dd": d} for c, d in
             [("A", "2026-12-08"), ("A", "2026-12-14T00:00:00.000"), ("A", "2026-12-16"), ("B", "2026-12-14"), ("A", "x")]]
        self.assertEqual([x["cftc_contract_market_code"] + x["report_date_as_yyyy_mm_dd"][:10] for x in una_per_settimana(r)],
                         ["A2026-12-08", "A2026-12-16", "B2026-12-14", "Ax"])

    def test_uscite_come_calendario_cftc(self):
        u = [x[0].isoformat() for x in C.uscite_cot(date(2026, 12, 1), date(2027, 1, 9))]
        # calendario ufficiale CFTC: dicembre 04 11 16 18 23 30, gennaio 04* 06 08
        self.assertEqual(u, ["2026-12-04", "2026-12-11", "2026-12-16", "2026-12-18", "2026-12-23", "2026-12-30",
                             "2027-01-04", "2027-01-06", "2027-01-08"])

    def test_prossima_uscita(self):
        vero = C.utcnow
        try:
            C.utcnow = lambda: datetime(2026, 12, 19, 12)
            c = C.calendario_cot("2026-12-16")
            self.assertFalse(c["late"])
            self.assertEqual(c["next"].date(), date(2026, 12, 23))
            C.utcnow = lambda: datetime(2026, 12, 31, 10)
            c = C.calendario_cot("2026-12-28")
            self.assertEqual((c["next"].date(), c["festa"]), (date(2027, 1, 4), "Capodanno"))
        finally:
            C.utcnow = vero


if __name__ == "__main__":
    unittest.main()

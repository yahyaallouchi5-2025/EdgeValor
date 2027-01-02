# -*- coding: utf-8 -*-
"""v9.836 (ispezione del 02/01/2027) ricavi di banche e assicurazioni: il totale, una voce sola; utile oltre i ricavi = anomalia."""
import unittest

from cot_radar import bilanci_mondo as M
from cot_radar import fondamentali as F
from datetime import date


def _f(v, a):
    return {"val": v, "start": f"{a}-01-01", "end": f"{a}-12-31", "form": "10-K", "fp": "FY", "filed": f"{a + 1}-02-20"}


def _d(**voci):
    return {"facts": {"us-gaap": {c: {"units": {"USD": [_f(v, 2021 + i) for i, v in enumerate(vv) if v is not None]}} for c, vv in voci.items()}}}


UT = [2.5e9, 2.2e9, 2.0e9, 1.9e9, 2.1e9]


class RicaviBanche(unittest.TestCase):
    def test_solo_commissioni(self):
        """Regions: 104 milioni nel 2021 (sola parte a commissioni), poi il totale. Si usa interessi netti + altri ricavi in tutti gli anni."""
        d = _d(NetIncomeLoss=UT, RevenueFromContractWithCustomerExcludingAssessedTax=[104e6, None, None, None, None],
               Revenues=[None, 5.1e9, 7e9, 7.1e9, 7.3e9], InterestIncomeExpenseNet=[3.9e9, 4.8e9, 5.3e9, 4.8e9, 5e9],
               NoninterestIncome=[2.5e9, 2.4e9, 2.3e9, 2.3e9, 2.4e9])
        r = F.estrai(d, "fin")
        self.assertEqual([x["ricavi"] for x in r["anni"]], [6.4e9, 7.2e9, 7.6e9, 7.1e9, 7.4e9])
        self.assertEqual(r["crescita"], 3.7)
        for x in r["anni"]:
            self.assertTrue(F.torna(x["ricavi"], x["utile"]))

    def test_totale_dichiarato(self):
        d = _d(NetIncomeLoss=UT, Revenues=[6e9, 7e9, 8e9, 9e9, 10e9], RevenueFromContractWithCustomerExcludingAssessedTax=[1e9] * 5)
        self.assertEqual([x["ricavi"] for x in F.estrai(d, "fin")["anni"]], [6e9, 7e9, 8e9, 9e9, 10e9])

    def test_nessuna_voce_coerente(self):
        r = F.estrai(_d(NetIncomeLoss=UT, RevenueFromContractWithCustomerExcludingAssessedTax=[1e8] * 5), "fin")
        self.assertEqual([x["ricavi"] for x in r["anni"]], [None] * 5)
        self.assertIsNone(r["crescita"])
        self.assertEqual(r["anni"][-1]["utile"], 2.1e9)

    def test_utile_oltre_i_ricavi(self):
        """Fuori dalle banche i ricavi restano, ma la crescita non si calcola se un anno non torna."""
        r = F.estrai(_d(NetIncomeLoss=[3e9, 1e9, 1e9], Revenues=[2e9, 5e9, 6e9]), "tech")
        self.assertIsNone(r["crescita"])

    def test_salto_di_voce(self):
        r = F.estrai(_d(NetIncomeLoss=[1e7, 1e7, 1e7], RevenueFromContractWithCustomerExcludingAssessedTax=[5e8, None, None], Revenues=[None, 5e9, 5.2e9]), "ind")
        self.assertIsNone(r["crescita"])

    def test_testi(self):
        self.assertEqual(F.tipo_lynch([{"a": 2021 + i, "utile": u} for i, u in enumerate(UT)], "fin")["tipo"], "IN CALO")

    def test_mondo_ricavi_negativi(self):
        def v(k, x):
            return {"meta": {"type": [k]}, k: [{"asOfDate": f"{2022 + i}-12-31", "reportedValue": {"raw": n}, "currencyCode": "GBP"} for i, n in enumerate(x)]}
        r = M.estrai("LGEN.L", {"timeseries": {"result": [v("annualTotalRevenue", [-8e10, 3e10, 2e10]), v("annualNetIncome", [2e9, 4e8, 2e8])]}}, date(2027, 1, 2))
        self.assertTrue(all("ricavi" not in x for x in r["anni"]))
        self.assertEqual(r["anni"][0]["utile"], 2e9)


if __name__ == "__main__":
    unittest.main()

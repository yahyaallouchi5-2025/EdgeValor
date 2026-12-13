# -*- coding: utf-8 -*-
"""v9.360 conti annuali delle aziende senza bilancio SEC (bilanci_mondo.py) e Quadro a 3 mesi delle azioni non USA."""
import json
import os
import tempfile
import unittest
from datetime import date

from cot_radar import bilanci_mondo as B
from cot_radar import quadro3m as Q

OGGI = date(2026, 12, 12)


def risposta(utili, azioni=None, periodo="12M"):
    """Risposta finta della fonte: utili = {fine anno: utile}, azioni = {fine anno: numero}."""
    def serie(k, d):
        return {"meta": {"symbol": ["X"], "type": [k]},
                k: [{"asOfDate": f, "periodType": periodo, "currencyCode": "EUR", "reportedValue": {"raw": v}} for f, v in d.items()]}
    r = [serie("annualNetIncome", utili)]
    if azioni:
        r.append(serie("annualOrdinarySharesNumber", azioni))
    r.append({"meta": {"symbol": ["X"], "type": ["annualTotalDebt"]}})          # campo senza dati: non deve rompere
    return {"timeseries": {"result": r}}


def prezzi(mesi=40, passo=1.01, ultimo="2026-12"):
    y, m = int(ultimo[:4]), int(ultimo[5:7])
    out, p = [], 100.0
    for k in range(mesi - 1, -1, -1):
        mm = m - k
        yy = y + (mm - 1) // 12
        out.append(["%04d-%02d" % (yy, (mm - 1) % 12 + 1), round(p, 4)])
        p *= passo
    return {"m": out, "d": []}


class Estrai(unittest.TestCase):
    def test_anni_in_ordine_e_campi(self):
        d = B.estrai("ENI.MI", risposta({"2025-12-31": 5.0, "2024-12-31": -2.0}, {"2025-12-31": 90.0, "2024-12-31": 100.0}), OGGI)
        self.assertEqual([a["fine"] for a in d["anni"]], ["2024-12-31", "2025-12-31"])
        self.assertEqual(d["anni"][-1], {"a": 2025, "fine": "2025-12-31", "utile": 5.0, "az": 90.0})
        self.assertEqual((d["val"], d["agg"], d["v"]), ("EUR", "2026-12-12", B.VERSIONE))

    def test_senza_utile_niente_file(self):
        self.assertIsNone(B.estrai("X", risposta({}), OGGI))
        self.assertIsNone(B.estrai("X", None, OGGI))
        self.assertIsNone(B.estrai("X", {"timeseries": {"result": None}}, OGGI))

    def test_periodi_non_annuali_scartati(self):
        self.assertIsNone(B.estrai("X", risposta({"2025-12-31": 5.0}, periodo="3M"), OGGI))


class Aggiorna(unittest.TestCase):
    def test_scarica_solo_chi_non_ha_la_sec_e_tiene_il_vecchio_se_fallisce(self):
        with tempfile.TemporaryDirectory() as c:
            os.makedirs(os.path.join(c, "pubblico", "bilanci"))
            with open(os.path.join(c, "pubblico", "bilanci", "KO.json"), "w") as f:
                json.dump({"anni": [{"fine": "2025-12-31", "utile": 1}]}, f)
            with open(os.path.join(c, "pubblico", "bilanci", "XEL.json"), "w") as f:
                json.dump({"anni": [{"fine": "2018-12-31", "utile": 1}]}, f)          # SEC vecchio: si scarica
            chiesti = []

            def get(t):
                chiesti.append(t)
                return None if t == "ROTTO.L" else risposta({"2025-12-31": 3.0})
            el = [{"t": "KO"}, {"t": "XEL"}, {"t": "ENI.MI"}, {"t": "ROTTO.L"}, {"t": "^GSPC"}]
            r = B.aggiorna(c, el, OGGI, get=get, pausa=0)
            self.assertEqual(chiesti, ["XEL", "ENI.MI", "ROTTO.L"])
            self.assertEqual((r["aggiornati"], r["falliti"]), (2, ["ROTTO.L"]))
            self.assertEqual(B.leggi(c, "ENI.MI")["anni"][0]["utile"], 3.0)
            self.assertIsNone(B.leggi(c, "ROTTO.L"))
            # secondo giro nello stesso giorno: i file freschi non si riscaricano
            chiesti.clear()
            B.aggiorna(c, el, OGGI, get=get, pausa=0)
            self.assertEqual(chiesti, ["ROTTO.L"])
            # file scaduto e fonte muta: il file vecchio resta
            B.aggiorna(c, [{"t": "ENI.MI"}], date(2027, 1, 20), get=lambda t: None, pausa=0)
            self.assertEqual(B.leggi(c, "ENI.MI")["agg"], "2026-12-12")


class QuadroMondo(unittest.TestCase):
    def test_area_dal_suffisso(self):
        self.assertEqual([Q.area_di(t) for t in ("ENI.MI", "SHEL.L", "7203.T", "0700.HK", "RY.TO", "BHP.AX", "RELIANCE.NS", "AAPL", "X.ZZ")],
                         ["EU", "EU", "JP", "CN", "CA", "AU", "IN", None, None])

    def test_azioni_a_fine_anno_con_fascia_contro_i_frazionamenti(self):
        bil = lambda a0, a1: {"anni": [{"fine": "2024-12-31", "utile": 1, "az": a0}, {"fine": "2025-12-31", "utile": 2, "az": a1}]}  # noqa: E731
        self.assertAlmostEqual(Q.ingressi(prezzi(), bil(100, 95), OGGI)["az"], -0.05)
        self.assertIsNone(Q.ingressi(prezzi(), bil(100, 200), OGGI)["az"])           # frazionamento 2:1: non si usa
        self.assertIsNone(Q.ingressi(prezzi(), bil(100, 50), OGGI)["az"])
        self.assertIsNone(Q.ingressi(prezzi(), {"anni": [{"fine": "2025-12-31", "utile": 2, "az": 90}]}, OGGI)["az"])

    def test_terzi_dentro_l_area_e_confronto_non_usa(self):
        tit = ["A%02d.MI" % i for i in range(40)] + ["B%02d.T" % i for i in range(10)]
        pz = {t: prezzi(passo=1.0 + (i % 40) / 1000) for i, t in enumerate(tit)}
        bil = {"anni": [{"fine": "2024-12-31", "utile": 1, "az": 100}, {"fine": "2025-12-31", "utile": 2, "az": 100}]}
        out = Q.tutti_mondo(tit, pz.get, lambda t: bil, OGGI)
        self.assertEqual(len(out), 40)                                             # Giappone: 10 titoli, sotto il minimo
        self.assertTrue(all(t.endswith(".MI") for t in out))
        x = out["A39.MI"]
        self.assertEqual((x["b"], x["e"]), (Q.BASE_MONDO, Q.ESITI_MONDO[x["st"]]))
        self.assertEqual(sum(1 for v in out.values() if v["v"]["forza"] == 1), 13)   # il terzo alto dell'area

    def test_usa_senza_campo_b(self):
        tit = ["U%03d" % i for i in range(160)]
        pz = {t: prezzi(passo=1.0 + i / 5000) for i, t in enumerate(tit)}
        bil = {"anni": [{"fine": "2025-12-31", "utile": 2}]}
        out = Q.tutti(tit, pz.get, lambda t: bil, OGGI)
        self.assertEqual(len(out), 160)
        self.assertNotIn("b", out["U000"])


if __name__ == "__main__":
    unittest.main()


class RicaviV9384(unittest.TestCase):
    """v9.384 scheda Bilancio delle aziende non USA: i ricavi entrano nel file (OperatingRevenue; TotalRevenue ha la precedenza)."""

    def _g(self, tipi):
        v = lambda x: {"asOfDate": "2025-12-31", "periodType": "12M", "currencyCode": "EUR", "reportedValue": {"raw": x}}
        return {"timeseries": {"result": [{"meta": {"type": [k]}, k: [v(x)]} for k, x in tipi]}}

    def test_ricavi_da_operating(self):
        d = B.estrai("ENI.MI", self._g([("annualNetIncome", 10.0), ("annualOperatingRevenue", 80.0), ("annualTotalRevenue", None)][:2]), date(2026, 12, 13))
        self.assertEqual(d["anni"][-1]["ricavi"], 80.0)

    def test_total_ha_la_precedenza_in_ogni_ordine(self):
        for ordine in ([("annualTotalRevenue", 90.0), ("annualOperatingRevenue", 80.0)], [("annualOperatingRevenue", 80.0), ("annualTotalRevenue", 90.0)]):
            d = B.estrai("X.MI", self._g([("annualNetIncome", 10.0)] + ordine), date(2026, 12, 13))
            self.assertEqual(d["anni"][-1]["ricavi"], 90.0)

    def test_senza_ricavi_il_campo_resta_assente(self):
        d = B.estrai("X.MI", self._g([("annualNetIncome", 10.0)]), date(2026, 12, 13))
        self.assertNotIn("ricavi", d["anni"][-1])

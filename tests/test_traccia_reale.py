# -*- coding: utf-8 -*-
"""v9.41 traccia reale della home: solo mesi chiusi, rendimento mese per mese e totale, S&P 500 sullo stesso tratto."""
import unittest

from cot_radar import portafogli as P

C = [("2026-11-02", 100), ("2026-11-30", 101), ("2026-12-01", 101.5), ("2026-12-31", 100.5), ("2027-01-05", 101)]
SP = [("2026-10-30", 50), ("2026-11-02", 50), ("2026-11-30", 51), ("2026-12-31", 52), ("2027-01-05", 52.5)]


class TracciaReale(unittest.TestCase):
    def test_mesi_chiusi(self):
        r = P.traccia_reale({"moderato": C}, SP, "2026-11-01")
        self.assertEqual(r["mesi"], ["2026-11", "2026-12"])          # gennaio e' ancora aperto: non si mostra
        self.assertEqual(r["profili"]["moderato"], {"tot": 0.5, "r": [1.0, -0.5], "dd": -1.0, "dm": [0.0, -1.0]})
        self.assertEqual(r["sp"], {"tot": 4.0, "r": [2.0, 2.0], "dd": 0.0, "dm": [0.0, 0.0]})     # base = giorno della prima rotazione
        self.assertEqual(r["agg"], "2026-12")

    def test_serie_giornaliera(self):
        """v9.191 andamento dal registro giorno per giorno, mese in corso compreso."""
        r = P.serie_reale({"moderato": C}, SP, "2026-11-01")
        self.assertEqual(r["date"][0], "2026-11-02")
        self.assertEqual(r["agg"], "2027-01-05")
        self.assertEqual(r["profili"]["moderato"]["r"], [0.0, 1.0, 1.5, 0.5, 1.0])
        self.assertEqual(r["profili"]["moderato"]["dd"], -1.0)
        self.assertEqual(r["sp"]["r"][-1], 5.0)
        self.assertIsNone(P.serie_reale({}, SP))

    def test_nessun_mese_chiuso(self):
        from datetime import date
        self.assertIsNone(P.traccia_reale({"moderato": C[:2]}, SP, "2026-11-01", date(2026, 11, 30)))   # la sera stessa: ancora provvisorio

    def test_chiuso_quando_passa_l_ultima_seduta(self):
        """v9.836: con l'ultimo prezzo al 31/12 dicembre e' chiuso dal 1 gennaio, senza aspettare il primo prezzo nuovo."""
        from datetime import date
        r = P.traccia_reale({"moderato": C[:4]}, SP, "2026-11-01", date(2027, 1, 2))
        self.assertEqual(r["mesi"], ["2026-11", "2026-12"])
        self.assertEqual(r, P.traccia_reale({"moderato": C}, SP, "2026-11-01", date(2027, 1, 6)))      # il 5 gennaio non cambia niente
        self.assertEqual(P.traccia_reale({"moderato": C[:3]}, SP, "2026-11-01", date(2027, 1, 2))["mesi"], ["2026-11"])  # prezzi in ritardo
        self.assertEqual(P.ultima_seduta("2027-01").isoformat(), "2027-01-29")      # il 30 e 31 sono sabato e domenica
        self.assertEqual(P.ultima_seduta("2027-05").isoformat(), "2027-05-28")      # 31 maggio = Memorial Day
        self.assertEqual(P.ultima_seduta("2024-03").isoformat(), "2024-03-28")      # 29 marzo = Venerdi' Santo

    def test_un_mese_un_numero(self):
        """v9.836 stesso mese = stesso numero in registro, mesi chiusi, tabella per anno, riepilogo e chiusure."""
        from datetime import date
        R = P.traccia_reale({"moderato": C[:4]}, SP, "2026-11-01", date(2027, 1, 2))
        mc = [{"mese": "2026-12", "dal": "2026-12-01", "al": "2026-12-31", "r": 0.9, "dd": -3, "sp": {"r": -1}, "serie": [["x", 0, 0]]},
              {"mese": "2026-11", "dal": "2026-11-02", "al": "2026-11-30", "r": -6.4, "dd": -9, "sp": {"r": -3}, "serie": [["x", 0, 0]]}]
        p = {"id": "moderato", "mesi_chiusi": mc, "anni": {"2026": [1.0] * 10 + [-6.4, 0.9]}}
        P.allinea_mesi([p], R, {"moderato": C[:4]}, SP, {"moderato": list(reversed(mc))})
        ch = P.chiusure_in_euro([{"mese": m, "profili": {"moderato": {"r": -0.9, "dd": -2, "sp": -1}}} for m in ("2026-11", "2026-12", "2027-01")], R)
        self.assertEqual([x["mese"] for x in ch], ["2026-11", "2026-12"])            # un mese non in traccia non si pubblica
        for i, m in enumerate(R["mesi"]):
            r, x = R["profili"]["moderato"]["r"][i], next(z for z in mc if z["mese"] == m)
            self.assertEqual({r, x["r"], x["re"], p["anni"]["2026"][int(m[5:]) - 1], ch[i]["profili"]["moderato"]["r"], round(x["serie"][-1][1], 1)}, {r})
            self.assertEqual({R["sp"]["r"][i], x["sp"]["r"], ch[i]["profili"]["moderato"]["sp"], round(x["serie"][-1][2], 1)}, {R["sp"]["r"][i]})
        self.assertAlmostEqual(p["cfr_sp"]["port"]["r"], R["profili"]["moderato"]["tot"], delta=.11)

    def test_vuoto(self):
        self.assertIsNone(P.traccia_reale({}, SP))


if __name__ == "__main__":
    unittest.main()


def test_mese_in_euro():
    """v9.195 il mese del confronto anche in euro (curva prudente), dalla chiusura del giorno prima alla fine."""
    c = [("2026-10-30", 100), ("2026-11-02", 101), ("2026-11-15", 97), ("2026-11-30", 99), ("2026-12-01", 98)]
    assert P._mese_eur(c, "2026-10-30", "2026-11-30") == (-1.0, -4.0)
    assert P._mese_eur(c, "2026-09-30", "2026-10-15") is None

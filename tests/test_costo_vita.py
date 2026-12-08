# -*- coding: utf-8 -*-
"""Test di cot_radar/costo_vita.py (scheda Costo della vita, v9.286)."""
import os
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone

from cot_radar import costo_vita as c


def finti(settimane=60, brent0=80.0, salto=None):
    """Prezzi MASE settimanali e Brent giornaliero coerenti (prezzo = accisa + IVA + Brent + margine fisso)."""
    mase, brent, cambio = [], {}, {}
    d = date(2025, 6, 2)
    b = brent0
    for w in range(settimane):
        for g in range(7):
            gg = d + timedelta(days=g)
            if gg.weekday() < 5:
                brent[gg.isoformat()] = b
                cambio[gg.isoformat()] = 1.10
        if salto and w == salto[0]:
            b *= salto[1]
        d += timedelta(days=7)
        bl = b / 1.10 / c.LITRI_BARILE
        p = (c.accisa(d.isoformat(), "b") + bl + 0.2) * 1.22
        mase.append([d.isoformat(), round(p, 5), round(p + 0.05, 5)])
    return mase, {"brent": brent, "cambio": cambio}


class Base(unittest.TestCase):
    def test_numeri_mase(self):
        self.assertEqual(c.num_it("1.941,59"), 1941.59)
        self.assertEqual(c.num_it("1.088"), 1088.0)
        self.assertEqual(c.num_it("552,5"), 552.5)
        self.assertIsNone(c.num_it(""))
        m = c.leggi_mase('DATA_RILEVAZIONE,BENZINA,GASOLIO_AUTO\n2026-12-07,"1.895,26","2.171,34"\n2005-01-10,1.088,"1.004,39"\n')
        self.assertEqual(m[-1], ["2026-12-07", 1.89526, 2.17134])

    def test_accise(self):
        self.assertAlmostEqual(c.accisa("2026-03-01", "b"), 0.6729)
        self.assertAlmostEqual(c.accisa("2026-03-01", "g"), 0.6729)
        self.assertAlmostEqual(c.accisa("2025-06-01", "g"), 0.6324)
        self.assertAlmostEqual(c.accisa("2022-05-01", "b"), 0.4784)
        self.assertIsNone(c.accisa("2010-01-01", "b"))

    def test_fase(self):
        f = lambda v: c.fase({"pil": {"2026-01-01": 100, "2026-04-01": v[0], "2026-07-01": v[1]}})["fase"]  # noqa: E731
        self.assertEqual(f((99.9, 99.8)), "recessione")
        self.assertEqual(f((100.2, 100.2)), "ferma")
        self.assertEqual(f((100.2, 100.5)), "espansione")
        self.assertEqual(f((100.2, 99.9)), "contrazione")


class Carburanti(unittest.TestCase):
    def test_brent_fermo_e_stabile(self):
        mase, fred = finti()
        x = c.carburanti(mase, fred)
        self.assertEqual(x["b"]["tag"], "stabile")
        self.assertAlmostEqual(x["b"]["resto"], 0.2, places=3)       # il margine finto torna fuori dalla scomposizione
        self.assertAlmostEqual(x["b"]["accisa"] + x["b"]["iva"] + x["b"]["brent"] + x["b"]["resto"], x["b"]["p"], places=3)

    def test_rialzo_del_brent_non_ancora_alla_pompa(self):
        mase, fred = finti(salto=(58, 1.3))
        # il prezzo alla pompa resta fermo dopo il salto del Brent: deve arrivare un rialzo
        for r in mase[-2:]:
            r[1], r[2] = mase[-3][1], mase[-3][2]
        self.assertEqual(c.carburanti(mase, fred)["b"]["tag"], "su")


class Cache(unittest.TestCase):
    def test_fonte_giu_resta_la_copia(self):
        mase, fred = finti()
        testo = "DATA_RILEVAZIONE,BENZINA,GASOLIO_AUTO\n" + "".join('%s,"%s","%s"\n' % (d, str(round(b * 1000, 2)).replace(".", ","), str(round(g * 1000, 2)).replace(".", ",")) for d, b, g in mase * 3)

        def get(url):
            if "mase" in url:
                return testo
            raise OSError("giu")
        with tempfile.TemporaryDirectory() as t:
            ca = c.aggiorna_cache(t, get=get, adesso=datetime(2026, 12, 7, tzinfo=timezone.utc))
            self.assertTrue(ca["mase"])
            self.assertEqual(ca["fred"], {})
            self.assertTrue(os.path.exists(os.path.join(t, c.FILE)))


class Mutuo(unittest.TestCase):
    """v9.294 box "Mutuo prima casa": rata alla francese, confronto a 12 mesi, niente box senza dati italiani."""
    def test_rata(self):
        from cot_radar import costo_vita as c
        self.assertAlmostEqual(c.rata(3.0, 100000, 25), 474.21, places=1)   # valore di riferimento dei calcolatori bancari
        self.assertAlmostEqual(c.rata(0, 120000, 10), 1000.0)

    def test_mutuo(self):
        from cot_radar import costo_vita as c
        self.assertIsNone(c.mutuo({}))
        bce = {"mir_IT_F": {"2025-10": 3.08, "2026-10": 3.48}, "mir_IT_P": {"2025-10": 3.35, "2026-10": 3.75},
               "mir_U2_F": {"2026-10": 3.96}, "euribor": {"2026-10": 2.63}}
        m = c.mutuo(bce)
        self.assertEqual(m["it"]["var"]["t"], 3.48)
        self.assertEqual(m["it"]["var"]["a12"], 0.4)
        self.assertEqual(m["it"]["fisso"]["rata"], round(c.rata(3.75)))
        self.assertIsNone(m["eu"]["var"]["a12"])                     # manca il dato di 12 mesi prima: niente confronto
        self.assertIsNone(m["eu"]["fisso"])
        self.assertEqual(m["serie"][-1], ["2026-10", 2.63, 3.48, 3.75])

    def test_cache_bce_finta(self):
        from cot_radar import costo_vita as c
        finto = lambda fl, k, da: ({"MIR.M.IT.B.A2C.F.R.A.2250.EUR.N": [["2026-10", 3.48]], "MIR.M.U2.B.A2C.P.R.A.2250.EUR.N": [["2026-10", 3.5]]}
                                   if fl == "MIR" else {"FM.M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA": [["2026-10", 2.63]]})
        ca = c.aggiorna_cache(cartella=None, get=lambda u: (_ for _ in ()).throw(OSError("rete")), get_bce=finto)
        self.assertEqual(ca["bce"]["mir_IT_F"], {"2026-10": 3.48})
        self.assertEqual(ca["bce"]["mir_U2_P"], {"2026-10": 3.5})
        self.assertEqual(ca["bce"]["euribor"], {"2026-10": 2.63})


class Sorveglianza(unittest.TestCase):
    def test_dati_fermi(self):
        from cot_radar import sorveglianza as s
        adesso = datetime(2026, 12, 20, 10, tzinfo=timezone.utc)
        base = {"creato": "2026-12-20 10:00:00", "fonti": {}}
        ok = s.problemi(adesso, dict(base, cv={"carb": "2026-12-14", "luce": "2026-10", "gas_eu": "2026-10"}))
        self.assertFalse([p for p in ok if p.startswith("Costo della vita:")])
        ko = s.problemi(adesso, dict(base, cv={"carb": "2026-11-30", "luce": "2026-06", "gas_eu": "2026-10"}))
        mie = [p for p in ko if p.startswith("Costo della vita:")]
        self.assertEqual(len(mie), 2)
        self.assertTrue(all(s.area(p) == "Costo della vita" for p in mie))


if __name__ == "__main__":
    unittest.main()

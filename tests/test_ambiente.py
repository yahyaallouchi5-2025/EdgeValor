# -*- coding: utf-8 -*-
"""v9.586 ambiente di mercato (cot_radar/ambiente.py)."""
import json
import math
import os
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone

from cot_radar import ambiente as A


def giorni(n=4900):
    """n giorni feriali dal 2008 (~18 anni)."""
    out, d = [], date(2008, 1, 2)
    while len(out) < n:
        if d.weekday() < 5:
            out.append(d.isoformat())
        d += timedelta(days=1)
    return out


def archivio(cartella, sp, tasso=lambda i: 3 + math.sin(i / 90) * .2):
    G = giorni()
    os.makedirs(os.path.join(cartella, "yahoo"), exist_ok=True)
    for f, g in (("yahoo/_GSPC.csv", sp), ("yahoo/XLF.csv", sp), ("DGS10.csv", tasso), ("DTB3.csv", tasso)):
        with open(os.path.join(cartella, f), "w", encoding="utf-8") as fh:
            fh.write("data,valore\n" + "".join("%s,%.4f\n" % (d, g(i)) for i, d in enumerate(G)))
    return G


def fonte(baa=lambda i: 5.0, ppi=lambda i: 100.0):
    G = giorni()
    mesi = sorted({d[:7] + "-01" for d in G})

    def get(sid, dal):
        if sid == "PPIACO":
            return [[d, ppi(i)] for i, d in enumerate(mesi)]
        return [[d, baa(i) if sid == "DBAA" else 18 + math.sin(i / 15)] for i, d in enumerate(G)]
    return get


class Attrezzi(unittest.TestCase):
    def test_finestra_come_la_definizione(self):
        x = [None, 3.0, 5.0, 4.0, 9.0, 2.0]
        m, s = A._finestra(x, 3)
        self.assertEqual(m[:3], [None, None, None])
        self.assertAlmostEqual(m[3], 4.0)
        self.assertAlmostEqual(s[5], math.sqrt(((9 - 5) ** 2 + (4 - 5) ** 2 + (2 - 5) ** 2) / 2))

    def test_scarto_zero_su_una_retta(self):
        self.assertAlmostEqual(A._scarto_tendenza([2 + .5 * i for i in range(40)], 20)[-1], 0)

    def test_ritardo_di_pubblicazione(self):
        # dato del 1/1 pubblicato dopo 45 giorni: prima del 15/2 non si puo' conoscere
        self.assertEqual(A._allinea([["2026-01-01", 7]], ["2026-02-14", "2026-02-15"], 45), [None, 7])

    def test_soglie(self):
        self.assertEqual([A.stato(x) for x in (30, 29.9, -29.9, -30, None)],
                         ["FAVOREVOLE", "NEUTRO", "NEUTRO", "SFAVOREVOLE", None])

    def test_conferma(self):
        g = ["NEUTRO"] * 10 + ["SFAVOREVOLE"] * 3 + ["NEUTRO"] * 10
        self.assertEqual([x[2] for x in A.confermati(g, 7)], ["NEUTRO"])       # 3 giorni: nessun cambio
        c = A.confermati(["NEUTRO"] * 10 + ["SFAVOREVOLE"] * 8, 7)
        self.assertEqual(c[-1], (10, 16, "SFAVOREVOLE"))
        self.assertEqual(A.per_giorno(c, 18)[15:17], ["NEUTRO", "SFAVOREVOLE"])   # vale dal giorno della conferma


class Calcolo(unittest.TestCase):
    def test_salita_e_drawdown(self):
        with tempfile.TemporaryDirectory() as t:
            archivio(t, lambda i: 1000 * math.exp(.0003 * i))
            r = A.calcola(t, get=fonte(baa=lambda i: 9 - i * .0012))              # credito in calo, trend su
            self.assertEqual((r["stato"], r["voci"]["trend"], r["voci"]["credito"]), ("FAVOREVOLE", 1, 1))
            self.assertEqual(len(r["g"]["p"]), len(r["g"]["s"]))
            self.assertLess(len(json.dumps(r)), 9000)                             # la pagina resta leggera
        with tempfile.TemporaryDirectory() as t:
            archivio(t, lambda i: 1000 * math.exp(.0003 * i - (.003 * (i - 4650) if i > 4650 else 0)), lambda i: 1 + i * .001)
            r = A.calcola(t, get=fonte(baa=lambda i: 3 + (0 if i < 4650 else (i - 4650) * .01), ppi=lambda i: 100 * 1.01 ** i))
            self.assertEqual((r["stato"], r["voci"]["trend"], r["voci"]["materie"]), ("SFAVOREVOLE", -1, -1))

    def test_fonte_ferma_resta_la_copia(self):
        with tempfile.TemporaryDirectory() as t:
            archivio(t, lambda i: 1000 * math.exp(.0003 * i))
            a = A.calcola(t, get=fonte())

            def rotta(*_):
                raise RuntimeError("fonte ferma")
            f = os.path.join(t, A.FILE)
            with open(f, encoding="utf-8") as fh:
                c = json.load(fh)
            c["agg"] = "2020-01-01T00:00+00:00"
            with open(f, "w", encoding="utf-8") as fh:
                json.dump(c, fh)
            self.assertEqual(A.calcola(t, get=rotta), a)
            # risposta a meta': non sostituisce la copia buona
            S = A.aggiorna_cache(t, get=lambda s, d: fonte()(s, d)[:50], adesso=datetime.now(timezone.utc))
            self.assertGreater(len(S["DBAA"]), 4000)

    def test_senza_dati(self):
        self.assertIsNone(A.calcola(None))
        with tempfile.TemporaryDirectory() as t:
            self.assertIsNone(A.calcola(t, get=fonte()))
            archivio(t, lambda i: 1000 + i)
            self.assertIsNone(A.calcola(t, get=lambda *_: []))                     # manca il credito: niente stato inventato


if __name__ == "__main__":
    unittest.main()

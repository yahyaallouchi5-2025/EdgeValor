# -*- coding: utf-8 -*-
"""v9.398 test della scheda on-chain (onchain.py): formule, episodi, halving, anomalie e paracadute sul salvato."""
import json
import os
import tempfile
import unittest
from datetime import date, timedelta

from cot_radar import onchain as o
from cot_radar import sorveglianza
from cot_radar.admin import pubblico


def giorni_finti(n=1500, mvrv=lambda i: 1.5, prezzo=lambda i: 100.0, blk=144.0, dal=date(2020, 1, 1)):
    """Righe come quelle di scarica(): cap = prezzo * monete, monete fisse a 1000."""
    out = []
    for i in range(n):
        p = prezzo(i)
        out.append({"d": (dal + timedelta(days=i)).isoformat(), "p": p, "mvrv": mvrv(i), "cap": p * 1000,
                    "sply": 1000.0, "iss": 10.0, "blk": blk})
    return out


class TestFormule(unittest.TestCase):
    def test_zone(self):
        self.assertEqual([o.zona(x) for x in (0.5, 0.999, 1.0, 2.39, 2.4, 3.49, 3.5, 6)], [0, 0, 1, 1, 2, 2, 3, 3])

    def test_prezzo_realizzato_e_nupl(self):
        r = giorni_finti(mvrv=lambda i: 2.0)
        d = o.calcola(r)
        self.assertEqual(d["pr"], 50)                    # 100 / MVRV 2
        self.assertAlmostEqual(d["nupl"], 0.5)
        self.assertEqual(d["mayer"], 1.0)
        self.assertEqual(d["puell"], 1.0)
        self.assertEqual(d["zona"], 1)
        self.assertIsNone(d["stat"])                     # zona neutra: nessuna statistica

    def test_storia_settimanale(self):
        # v9.399 grafico unico: un punto ogni 7 giorni dal 2011, ultimo punto = ultimo giorno, NUPL ricavabile dall'MVRV
        r = giorni_finti(n=1500, mvrv=lambda i: 2.0, dal=date(2011, 1, 1))
        st = o.calcola(r)["storia"]
        self.assertEqual(st[-1][0], r[-1]["d"])
        self.assertEqual((date.fromisoformat(st[-1][0]) - date.fromisoformat(st[-2][0])).days, 7)
        self.assertEqual(st[-1][1:5], [100.0, 50.0, 2.0, 1.0])
        self.assertEqual(st[-1][5], 1.0)                     # Puell con un anno di dati
        self.assertIsNone(st[0][5])                          # meno di un anno: niente Puell

    def test_mvrv_giornaliero_per_il_grafico(self):
        # v9.478 un valore per giorno di calendario (x 1000), l'ultimo e' quello di oggi; un giorno mancante ripete il precedente
        r = giorni_finti(n=1500, mvrv=lambda i: 1.0 + i / 1000.0, dal=date(2012, 1, 1))
        del r[1000]                                       # un giorno mancante nella fonte
        d = o.calcola(r)
        md = d["md"]
        self.assertEqual(md["dal"], "2012-01-01")
        self.assertEqual(len(md["v"]), 1500)
        self.assertEqual(md["v"][0], 1000)
        self.assertEqual(md["v"][-1], 2499)
        self.assertEqual(md["v"][1000], md["v"][999])    # giorno mancante = valore del giorno prima
        self.assertIn("md", o.per_sito(d))
        # v9.481 stesso calendario: prezzo realizzato (prezzo / MVRV) e Puell x 1000 (ricavi costanti -> 1000 dal giorno 365)
        self.assertEqual((len(md["r"]), len(md["p"])), (1500, 1500))
        self.assertAlmostEqual(md["r"][0], 100.0, places=1)
        self.assertAlmostEqual(md["r"][-1], 100 / 2.499, places=1)
        self.assertEqual((md["p"][100], md["p"][364], md["p"][-1]), (0, 1000, 1000))

    def test_giorni_in_zona(self):
        r = giorni_finti(mvrv=lambda i: 0.9 if i >= 1490 else 1.5)
        self.assertEqual(o.calcola(r)["gz"], 10)

    def test_pochi_dati(self):
        with self.assertRaises(ValueError):
            o.calcola(giorni_finti(n=100))


class TestEpisodi(unittest.TestCase):
    def test_un_episodio_per_gruppo(self):
        g = [("2020-01-%02d" % (i + 1), 1, 0 if i in (0, 1, 2, 10) else 1) for i in range(20)]
        self.assertEqual(o.episodi(g, 0), ["2020-01-01"])          # meno di 30 giorni di pausa: stesso episodio

    def test_statistica_e_verifica_due_periodi(self):
        # 3 episodi prima del 2019 e 2 dopo, tutti in rialzo dopo 12 mesi -> robusta
        inizi = ["2012-01-01", "2014-01-01", "2016-01-01", "2020-01-01", "2022-01-01"]
        d0, g = date(2011, 1, 1), []
        for i in range(5000):
            d = (d0 + timedelta(days=i)).isoformat()
            g.append((d, 100 + i * 0.1, 0 if any(s <= d < s[:8] + "11" for s in inizi) else 1))
        st = o.statistica(g, 0)
        self.assertEqual((st["n"], st["su"], st["robusta"]), (5, 5, True))
        self.assertEqual((st["prima"], st["dopo"]), ([3, 3], [2, 2]))
        # con un solo episodio dopo il 2019 non e' robusta
        g2 = [(d, p, z if d < "2021-01-01" else 1) for d, p, z in g]
        self.assertFalse(o.statistica(g2, 0)["robusta"])


class TestHalving(unittest.TestCase):
    def test_conto_blocchi(self):
        r = giorni_finti(n=3000, blk=144.0, dal=date(2009, 1, 3))
        h = o.halving(r)
        self.assertEqual(h["h"], 3000 * 144 - 1)
        self.assertEqual(h["pross"], 630000)
        self.assertEqual(h["manca"], 630000 - h["h"])
        self.assertEqual(h["premio"], 12.5)
        self.assertEqual(h["dopo"], 6.25)
        self.assertEqual(h["storia"], ["2012-11-28", "2016-07-09"])          # date ufficiali per i passati
        attesa = date.fromisoformat(r[-1]["d"]) + timedelta(days=round(h["manca"] / 144))
        self.assertEqual(h["data"], attesa.isoformat())


class TestAnomalie(unittest.TestCase):
    def test_salto_di_prezzo_grave(self):
        r = giorni_finti(n=1000, prezzo=lambda i: 300.0 if i == 998 else 100.0)
        a = o.anomalie(r, oggi=date.fromisoformat(r[-1]["d"]))
        self.assertTrue(any(g and "salto" in m for g, m in a))

    def test_dato_vecchio_non_grave(self):
        r = giorni_finti(n=1000)
        a = o.anomalie(r, oggi=date.fromisoformat(r[-1]["d"]) + timedelta(days=6))
        self.assertEqual([g for g, _m in a], [False])

    def test_mvrv_fuori_scala(self):
        r = giorni_finti(n=1000, mvrv=lambda i: 40.0)
        self.assertTrue(any(g for g, _m in o.anomalie(r, oggi=date.fromisoformat(r[-1]["d"]))))


class TestParacadute(unittest.TestCase):
    def finta(self, righe):
        return lambda url: {"data": [{"time": r["d"] + "T00:00:00.000000000Z", "PriceUSD": str(r["p"]), "CapMVRVCur": str(r["mvrv"]),
                                      "CapMrktCurUSD": str(r["cap"]), "SplyCur": str(r["sply"]), "IssTotUSD": str(r["iss"]),
                                      "BlkCnt": str(r["blk"])} for r in righe]}

    def test_salva_e_ripiega(self):
        with tempfile.TemporaryDirectory() as c:
            r = giorni_finti()
            oggi = date.fromisoformat(r[-1]["d"])
            d = o.per_pagina(self.finta(r), c, oggi)
            self.assertFalse(d.get("vecchio"))
            self.assertTrue(os.path.exists(os.path.join(c, o.FILE)))
            # fonte giu': resta l'ultimo valido, segnato come vecchio, con l'anomalia per la sorveglianza
            def giu(url):
                raise OSError("rete")
            d2 = o.per_pagina(giu, c, oggi)
            self.assertTrue(d2["vecchio"])
            self.assertEqual(d2["al"], d["al"])
            self.assertTrue(o.per_stato(d2)["anom"])
            self.assertNotIn("anom", o.per_sito(d2))          # i testi delle anomalie non vanno in pagina
            # dato con un salto impossibile: non si pubblica, resta il salvato
            r3 = giorni_finti(prezzo=lambda i: 900.0 if i == len(r) - 2 else 100.0)
            self.assertTrue(o.per_pagina(self.finta(r3), c, oggi)["vecchio"])

    def test_sorveglianza_e_stato_pubblico(self):
        from datetime import datetime, timezone
        adesso = datetime(2026, 12, 20, 12, tzinfo=timezone.utc)
        st = {"oc": {"al": "2026-12-10", "anom": [], "vecchio": True}}
        msg = [m for m in sorveglianza.problemi(adesso, stato=st) if m.startswith("On-chain")]
        self.assertEqual(len(msg), 2)                          # ripiego + dati fermi da 10 giorni
        self.assertIn("oc", pubblico({"oc": 1, "cv": 2, "ritr": 3, "controlli": []}))
        self.assertNotIn("controlli", pubblico({"oc": 1, "controlli": []}))


if __name__ == "__main__":
    unittest.main()

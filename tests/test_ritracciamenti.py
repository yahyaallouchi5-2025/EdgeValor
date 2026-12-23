# -*- coding: utf-8 -*-
"""Test di cot_radar/ritracciamenti.py (card "Opportunita'" della Dashboard, v9.281)."""
import json
import math
import os
import random
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone

from cot_radar import ritracciamenti as r


def serie_finta(n=400, seme=1, inizio=date(2025, 1, 2), fine=None):
    """Serie di chiusure plausibile (passeggiata casuale) con date di borsa (lun-ven), fino a n giorni o alla data fine."""
    rnd = random.Random(seme)
    D, C, d, v = [], [], inizio, 100.0
    while (d <= fine) if fine else (len(C) < n):
        if d.weekday() < 5:
            v *= 1 + rnd.gauss(0.0003, 0.012)
            D.append(d.isoformat())
            C.append(v)
        d += timedelta(days=1)
    return D, C


class Livelli(unittest.TestCase):
    def test_livello_di_entrata_esatto(self):
        # appena oltre il livello l'RSI(2) di domani supera la soglia, appena prima no
        for seme in range(40):
            _, C = serie_finta(260, seme)
            for lato in (1, -1):
                liv, _, _ = r.livelli(C, lato)
                dentro = liv * (1 - 1e-6) if lato > 0 else liv * (1 + 1e-6)
                fuori = liv * (1 + 1e-6) if lato > 0 else liv * (1 - 1e-6)
                rd, rf = r.rsi2(C + [dentro])[-1], r.rsi2(C + [fuori])[-1]
                if lato > 0:
                    self.assertLess(rd, 5, seme)
                    self.assertGreaterEqual(rf, 5 - 1e-6, seme)
                else:
                    self.assertGreater(rd, 95, seme)
                    self.assertLessEqual(rf, 95 + 1e-6, seme)

    def test_soglie_200_e_uscita(self):
        _, C = serie_finta(300, 3)
        liv, s200, usc = r.livelli(C, 1)
        self.assertAlmostEqual(usc, sum(C[-4:]) / 4)
        M = r.Medie(C + [s200 * 1.000001])
        self.assertGreater(C[-1] if False else s200 * 1.000001, M(200, len(C)))   # sopra la soglia = sopra la media
        x = usc * 1.000001
        self.assertTrue(r.esce(1, x, r.Medie(C + [x])(5, len(C))))
        x = usc * 0.999999
        self.assertFalse(r.esce(1, x, r.Medie(C + [x])(5, len(C))))

    def test_medie_veloci(self):
        _, C = serie_finta(250, 5)
        M = r.Medie(C)
        self.assertAlmostEqual(M(200, 249), sum(C[50:250]) / 200)
        self.assertIsNone(M(200, 100))


class Registro(unittest.TestCase):
    def _serie_con_segnale(self):
        # trend al rialzo (sopra la media a 200) poi 3 giorni di ribasso dopo INIZIO -> entrata, poi rialzo -> uscita
        D, C = [], []
        d, v = date(2026, 1, 2), 100.0
        while d.isoformat() < "2026-12-22":
            if d.weekday() < 5:
                s = d.isoformat()
                if "2026-12-08" <= s <= "2026-12-10":
                    v *= 0.97
                elif s >= "2026-12-11":
                    v *= 1.02
                else:
                    v *= 1.002
                D.append(s)
                C.append(v)
            d += timedelta(days=1)
        return D, C

    def test_apre_chiude_e_non_riscrive(self):
        D, C = self._serie_con_segnale()
        reg = {"inizio": r.INIZIO, "ultimo": None, "ultimi": {}, "operazioni": []}
        self.assertTrue(r.aggiorna_registro(reg, {"SPY": (D, C)}))
        ops = reg["operazioni"]
        self.assertEqual(len(ops), 1)
        o = ops[0]
        self.assertEqual(o["lato"], 1)
        self.assertGreaterEqual(o["dal"], r.INIZIO)
        self.assertIsNotNone(o["al"])
        self.assertGreater(o["al"], o["dal"])
        atteso = (C[D.index(o["al"])] / C[D.index(o["dal"])] - 1 - r.COSTO) * 100
        self.assertAlmostEqual(o["r"], atteso, places=2)
        copia = json.dumps(reg, sort_keys=True)
        self.assertFalse(r.aggiorna_registro(reg, {"SPY": (D, C)}))          # stesso giorno: nessun cambiamento
        self.assertEqual(copia, json.dumps(reg, sort_keys=True))
        # prezzi rettificati all'indietro (dividendo): le righe chiuse restano quelle scritte
        r.aggiorna_registro(reg, {"SPY": (D, [c * 0.99 for c in C])})
        self.assertEqual(reg["operazioni"][0]["r"], o["r"])

    def test_niente_segnali_nuovi_fuori_usa(self):
        # v9.344 indici con la borsa chiusa alle 22: nessuna operazione nuova nel registro (prezzo in euro fermo)
        D, C = self._serie_con_segnale()
        reg = {"inizio": r.INIZIO, "ultimo": None, "ultimi": {}, "operazioni": []}
        r.aggiorna_registro(reg, {"EWL": (D, C), "SPY": (D, C)})
        self.assertEqual([o["t"] for o in reg["operazioni"]], ["SPY"])
        # una posizione non USA gia' aperta prima del cambio riceve comunque la sua uscita
        reg2 = {"inizio": r.INIZIO, "ultimo": None, "ultimi": {}, "operazioni": [
            {"t": "EWL", "lato": 1, "dal": "2026-12-10", "in": C[D.index("2026-12-10")], "al": None, "out": None, "r": None}]}
        r.aggiorna_registro(reg2, {"EWL": (D, C)})
        self.assertIsNotNone(reg2["operazioni"][0]["al"])

    def test_niente_prima_di_inizio(self):
        D, C = serie_finta(400, 7, date(2024, 1, 2))           # finisce prima del 2026-12-07
        reg = {"inizio": r.INIZIO, "ultimo": None, "ultimi": {}, "operazioni": []}
        r.aggiorna_registro(reg, {"SPY": (D, C)})
        self.assertEqual(reg["operazioni"], [])

    def test_stato_vantaggio(self):
        anno_ok = {"n": 50, "media": 0.5, "gp": 1.6}
        self.assertEqual(r.stato_vantaggio({"chiuse": 5, "media": -1, "gp": 0.2}, anno_ok), "raccolta")
        self.assertEqual(r.stato_vantaggio({"chiuse": 40, "media": 0.3, "gp": 1.4}, anno_ok), "linea")
        self.assertEqual(r.stato_vantaggio({"chiuse": 40, "media": 0.3, "gp": 0.9}, anno_ok), "verifica")
        self.assertEqual(r.stato_vantaggio({"chiuse": 5, "media": None, "gp": None},
                                           {"n": 50, "media": -0.2, "gp": 0.8}), "verifica")


class Dati(unittest.TestCase):
    def test_barra_a_meta_seduta_tolta(self):
        pts = [("2026-12-04", 1.0), ("2026-12-07", 2.0)]
        prima = datetime(2026, 12, 7, 18, 0, tzinfo=timezone.utc)       # 13:00 a New York
        dopo = datetime(2026, 12, 7, 22, 0, tzinfo=timezone.utc)        # 17:00 a New York
        self.assertEqual(r.chiuse_solo(pts, prima), pts[:1])
        self.assertEqual(r.chiuse_solo(pts, dopo), pts)

    def test_senza_prezzi(self):
        with tempfile.TemporaryDirectory() as c:
            self.assertIsNone(r.calcola(c))
            self.assertIsNone(r.per_stato(None))

    def test_calcolo_completo(self):
        with tempfile.TemporaryDirectory() as c:
            os.makedirs(os.path.join(c, "yahoo"))
            for k, (t, _, _) in enumerate(r.ETF[:4]):
                D, C = serie_finta(0, k + 11, date(2023, 6, 1), fine=date(2026, 12, 8))
                with open(os.path.join(c, "yahoo", t + ".csv"), "w", encoding="utf-8") as f:
                    f.write("data,valore\n" + "".join(f"{a},{b:.4f}\n" for a, b in zip(D, C)))
            d = r.calcola(c, scrivi=True, adesso=datetime(2026, 12, 9, 12, tzinfo=timezone.utc))
            self.assertEqual(d["n_etf"], 4)
            self.assertIn(d["stato"], ("raccolta", "linea", "verifica"))
            self.assertEqual(len(d["etf"]) + len(d["neutri"]), 4)
            for y in d["neutri"]:                                  # v9.588 distanza % dalla media a 200 giorni
                self.assertEqual(len(y), 6)
                self.assertEqual(y[5] > 0, y[4])
            for x in d["etf"]:
                self.assertTrue(len(x["serie"]) == len(x["s200s"]) == len(x["rsis"]))
                self.assertFalse(any(isinstance(v, float) and math.isnan(v) for v in (x["entra"], x["esci"])))
            self.assertTrue(os.path.exists(os.path.join(c, "ritracciamenti", "registro.json")))
            self.assertEqual(r.per_stato(d)["al"], d["al"])


class Sorveglianza(unittest.TestCase):
    def test_anomalie_per_il_fondatore(self):
        from cot_radar import sorveglianza as s
        adesso = datetime(2026, 12, 14, 10, tzinfo=timezone.utc)
        base = {"creato": "2026-12-14 10:00:00", "fonti": {}}
        ok = s.problemi(adesso, dict(base, ritr={"al": "2026-12-11", "stato": "raccolta", "mancanti": []}))
        self.assertFalse([p for p in ok if p.startswith("Opportunità:")])
        ko = s.problemi(adesso, dict(base, ritr={"al": "2026-12-04", "stato": "verifica", "mancanti": ["EWG"]}))
        mie = [p for p in ko if p.startswith("Opportunità:")]
        self.assertEqual(len(mie), 3)
        self.assertTrue(all(s.area(p) == "Opportunità" for p in mie))


if __name__ == "__main__":
    unittest.main()

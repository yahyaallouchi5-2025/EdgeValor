# -*- coding: utf-8 -*-
"""v9.473 fasce del grafico sul punteggio FINALE (COT + Mercato), come il pannello e gli avvisi della watchlist."""
import unittest
from unittest import mock

from cot_radar import mercato as MK, speculatori as SP
from cot_radar.config import ASSETS, MACRO_WEIGHT
from cot_radar.cot import label


class TestPunteggiStorici(unittest.TestCase):
    def test_solo_dati_fino_al_venerdi(self):
        """Ogni settimana usa i dati fino al venerdi' dell'uscita (martedi' + 3), mai quelli dopo."""
        visti = {}

        def finto(f, e):
            visti[len(visti)] = max(x[0] for v in f.values() for x in v)
            return None, {"GOLD": {"score": 10.0, "r2": 0.5}}     # v9.656: serve un modello affidabile (R2 >= 0,30)
        fred = {"DGS2": [["2026-01-0%d" % g, 1.0] for g in range(1, 10)]}
        with mock.patch.object(MK, "market_model", side_effect=finto):
            out = MK.punteggi_storici(fred, {}, ["2026-01-02", "2026-01-05"])
        self.assertEqual(visti[0], "2026-01-05")          # 02 + 3 giorni
        self.assertEqual(visti[1], "2026-01-08")
        self.assertEqual(out["2026-01-02"], {"GOLD": 10.0})

    def test_errore_settimana_vuota(self):
        with mock.patch.object(MK, "market_model", side_effect=ValueError("x")):
            self.assertEqual(MK.punteggi_storici({"DGS2": [["2026-01-01", 1]]}, {}, ["2026-01-06"]), {"2026-01-06": {}})


class TestDirezioniFinali(unittest.TestCase):
    def test_punteggio_finale_come_il_sito(self):
        codice = next(a[1] for a in ASSETS if a[0] == "GOLD")
        sett = {"2026-01-06": (20.0, 0.1), "2026-01-13": (-30.0, 0.0)}
        prezzi = {"GOLD": [["2026-01-05", 100.0], ["2026-01-12", 101.0]]}
        merc = {"2026-01-06": {"GOLD": 100.0}}            # solo la prima settimana ha il Mercato
        with mock.patch.object(SP, "cot_series", return_value={codice: ["s"]}), \
                mock.patch.object(SP, "_settimane", side_effect=lambda s: dict(sett)):
            solo = SP.direzioni([], prezzi)["GOLD"]["sett"]
            fin = SP.direzioni([], prezzi, merc)["GOLD"]["sett"]
        atteso = round((1 - MACRO_WEIGHT) * 20 + MACRO_WEIGHT * 100, 1)
        self.assertEqual(fin[0][3], atteso)
        self.assertEqual(fin[0][1], SP._verso(label(atteso, single=True)))
        self.assertEqual(solo[0][3], 20.0)                 # senza Mercato: solo COT, come prima
        self.assertEqual(fin[1][3], -30.0)                 # settimana senza Mercato: resta il COT


if __name__ == "__main__":
    unittest.main()

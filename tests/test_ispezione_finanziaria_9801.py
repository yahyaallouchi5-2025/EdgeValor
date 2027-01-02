# -*- coding: utf-8 -*-
"""v9.801 ispezione finanziaria del 01/01/2027: serie con cedole, stagionalita' fuori dal voto dei segnali, peso stagionale contro la base, fascia 5-10%."""
import json
import os
import tempfile
import unittest

from cot_radar import motore, rettificate

QUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def leggi(f):
    with open(os.path.join(QUI, f), encoding="utf-8") as fh:
        return fh.read()


class Rettificate(unittest.TestCase):
    def test_borse_nazionali_e_metalli(self):
        """v9.806 l'Agente legge anche le borse dei paesi, l'immobiliare e il platino: stessi file dei portafogli."""
        for t in ("INDA", "MCHI", "EWI", "TUR", "XLRE", "PPLT"):
            self.assertIn(t, rettificate.TITOLI)
        self.assertEqual(len(rettificate.TITOLI), len(set(rettificate.TITOLI)))
        self.assertFalse([t for t in rettificate.TITOLI if t.startswith("^")])

    def test_scrive_solo_le_serie_buone(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "yahoo"))
            with open(os.path.join(d, "yahoo", "TLT.csv"), "w", encoding="utf-8") as f:
                f.write("data,valore\n1999-12-31,50\n" + "".join(f"{2001 + i // 300}-{1 + i % 12:02d}-{1 + i % 28:02d},{100 + i * .1}\n" for i in range(84 * 4)))
            with open(os.path.join(d, "yahoo", "SPY.csv"), "w", encoding="utf-8") as f:
                f.write("data,valore\n2020-01-02,300\n")                      # troppo corta: non si scrive
            self.assertEqual(rettificate.scrivi(d, os.path.join(d, "rett")), 1)
            with open(os.path.join(d, "rett", "TLT.json"), encoding="utf-8") as f:
                j = json.load(f)
        self.assertEqual((len(j["g"]), j["g"][0]), (len(j["p"]), 0))
        self.assertGreaterEqual(j["d0"], "2001-01-01")

    def test_la_scheda_usa_le_cedole(self):
        s = leggi("web/js/13d_vol_rischio.js")
        for t in ('"SPY"]', '"QQQ"]', '"TLT"]', '"EEM"]', "ebRett(m[3])"):
            self.assertIn(t, s)
        self.assertIn("ebRett", leggi("web/js/01_base.js"))


class SegnaliSenzaStagione(unittest.TestCase):
    def test_dal_report_dopo_la_stagione_non_vota(self):
        st = {"robusto": True, "score": 60}
        self.assertEqual(motore.stag_vota(st, "2026-12-21"), st)
        self.assertIsNone(motore.stag_vota(st, "2026-12-29"))
        self.assertIsNone(motore.stag_vota(st, None))
        con = motore.affidabilita({"hit": 65}, "", motore.stag_vota(st, "2026-12-21"), 40)
        senza = motore.affidabilita({"hit": 65}, "", motore.stag_vota(st, "2027-01-05"), 40)
        self.assertEqual((con[0], senza[0]), ("ALTA", "MEDIA"))


class Scheda(unittest.TestCase):
    def test_fascia_vicino_al_limite(self):
        s = leggi("web/js/21_portafogli.js")
        self.assertIn('q<.05?"bassa":q<.1?"limite":"norma"', s)
        self.assertIn('limite:["Vicino al limite","mid"]', s)
        self.assertIn("${npBtc(p)}", s)

    def test_etichetta_verde_solo_se_dimostrata(self):
        s = leggi("web/js/10c_stag_smart.js")
        self.assertIn('!f.affidabile?"no":dopo&&dopo[2]?"si":"neu"', s)
        self.assertIn("sgs-conf", s)


if __name__ == "__main__":
    unittest.main()

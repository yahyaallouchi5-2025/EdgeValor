# -*- coding: utf-8 -*-
"""Test della HOME nuova (v9.313, web/home.html + vetrina.html_home): numeri formattati, nessun segnaposto rimasto,
foto del fondatore senza <img>, e ritorno alla home precedente quando manca un dato (mai "n.d." in pagina)."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from cot_radar import vetrina  # noqa: E402


def profilo(pid, nome, cagr, dd, bdd):
    st = {"cagr": cagr, "totale": 262.4, "maxdd": dd, "mesi_pos": 65}
    return {"id": pid, "nome": nome, "rischio": "Medio",
            "stat_eur": {"totale": st, "oos": dict(st, cagr=cagr + 0.5)},
            "bench_p": {"corto": "50/50", "stat": {"totale": {"maxdd": bdd}}},
            "curva": [["2006-01-%02d" % (i % 28 + 1), 100 + i] for i in range(300)]}


def dati(senza=None):
    port = {"dal": "2006-01-03", "oos_dal": "2016-01-01", "prossima": "2027-01-04",
            "profili": [profilo("conservativo", "Conservativo", 4.8, -7.9, -14.2),
                        profilo("moderato", "Moderato", 6.3, -10.6, -17.0),
                        profilo("aggressivo", "Aggressivo", 12.1, -15.3, -39.4)],
            "reale_g": {"dal": "2026-11-02", "profili": {k: {"r": [0, -1.17]} for k in ("conservativo", "moderato", "aggressivo")},
                        "sp": {"r": [0, -0.51]}}}
    if senza:
        port.pop(senza)
    return {"data": {"assets": {"A": {}, "B": {}}}, "extra": {"port": port, "paesi": {"paesi": [{}] * 60}}}


class TestHome(unittest.TestCase):
    def setUp(self):
        self.cart = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.cart, "azioni"))
        with open(os.path.join(self.cart, "azioni", "top.json"), "w") as f:
            json.dump({"ampiezza": {"tot": {"n": 1229}}}, f)

    def test_pagina_completa(self):
        h = vetrina.html_home(dati(), self.cart)
        self.assertIsNotNone(h)
        self.assertNotIn("{{", h)
        self.assertNotIn("n.d.", h)
        self.assertIn("36.240 €", h)                     # 10.000 euro * (1 + 262,4%)
        self.assertIn("−10,6%", h)                  # segno meno tipografico
        self.assertIn("lun 04/01 · 09:00", h)
        self.assertIn("1.229", h)
        self.assertIn('"@type":"FAQPage"', h)
        fond = h[h.index('class="fond'):h.index("</section>", h.index('class="fond'))]
        self.assertNotIn("<img", fond)                   # foto come sfondo: non si apre e non si salva

    def test_dato_mancante_home_precedente(self):
        self.assertIsNone(vetrina.html_home(dati(senza="reale_g"), self.cart))
        self.assertIsNone(vetrina.html_home(dati(), None))    # senza conteggio aziende

    def test_arrotondamento(self):
        self.assertEqual(vetrina._pc(-2.15), "−2,2%")
        self.assertEqual(vetrina._pc(262.4, 0), "+262%")


if __name__ == "__main__":
    unittest.main()

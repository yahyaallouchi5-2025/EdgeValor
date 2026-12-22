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
        self.assertNotIn("lun 04/01 · 09:00", h)            # v9.567: la data sta solo in chiusura
        self.assertIn('id="strumenti"', h)             # v9.315 le 5 tessere (al posto dei conteggi)
        self.assertIn('"@type":"FAQPage"', h)
        fond = h[h.index('class="fond'):h.index("</section>", h.index('class="fond'))]
        self.assertNotIn("<img", fond)                   # foto come sfondo: non si apre e non si salva

    def test_ordine_delle_sezioni(self):
        # v9.529 (Ya: "struttura pulita, permanente"): promessa -> come funziona -> il terminale in sequenza
        # (video, simulatore, grafico) -> oltre il portafoglio -> fondatore -> prezzi -> domande
        for lang in ("it", "en"):
            h = vetrina.html_home(dati(), self.cart, lang)
            self.assertIsNotNone(h, lang)
            ordine = ['class="hero', 'id="come"', 'id="video"', 'id="simulatore"', 'id="disegno"', 'id="strumenti"',
                      'data-ev-vista="fondatore"', 'id="prezzi"', 'id="domande"', 'data-ev-vista="finale"']
            pos = [h.find(x) for x in ordine]
            self.assertNotIn(-1, pos, (lang, dict(zip(ordine, pos))))
            self.assertEqual(pos, sorted(pos), lang)
            self.assertEqual(h.count('class="pc tel rv"'), 1)    # il grafico dentro il telefono

    def test_dato_mancante_home_precedente(self):
        self.assertIsNone(vetrina.html_home(dati(senza="reale_g"), self.cart))

    def test_grafico_e_tessere(self):
        # v9.315 grafico con candele vere, alert e prossimo evento; mercati COT piu' estremi; carburanti
        cand = [["2026-10-%02d" % (i % 28 + 1), 1.10, 1.11, 1.09, 1.10 + i / 1000] for i in range(40)]
        h = vetrina.grafico_html(cand, "Fed · oggi 20:00")
        self.assertIn('class="gr-ev"', h)
        self.assertIn("1,1390", h)                           # ultimo prezzo con la virgola
        self.assertEqual(h.count('class="w '), 40)           # una candela per giorno
        ag = {"eventi": [{"nome": "Fed (FOMC)", "valuta": "USD", "impatto": "high", "utc": "2099-01-01T19:00Z", "uscito": False},
                         {"nome": "BoJ", "valuta": "JPY", "impatto": "high", "utc": "2098-01-01T03:00Z", "uscito": False}]}
        self.assertTrue(vetrina._evento(ag).startswith("Fed · "))
        a = {"assets": {"CL": {"it": "Petrolio WTI", "idx": 3}, "ZB": {"it": "Treasury 30 anni", "idx": 96}, "GC": {"it": "Oro", "idx": 55}}}
        r = vetrina._cot_righe(a)
        # v9.530 dal piu' alto al piu' basso: lato Long sopra, lato Short sotto
        self.assertLess(r.index("Treasury 30 anni"), r.index("Oro"))
        self.assertLess(r.index("Oro"), r.index("Petrolio WTI"))
        self.assertIn("&#9650; Long", r)
        self.assertIn("1,895 €", vetrina._carb_html({"carb": {"b": {"p": 1.895}, "g": {"p": 2.171}}}))
        self.assertEqual(vetrina._carb_html({}), "")

    def test_arrotondamento(self):
        self.assertEqual(vetrina._pc(-2.15), "−2,2%")
        self.assertEqual(vetrina._pc(262.4, 0), "+262%")


if __name__ == "__main__":
    unittest.main()


class TestHomeInglese(unittest.TestCase):
    """v9.325 home in inglese (edgevalor.com/en/): tutta tradotta, numeri all'inglese, link e lingua giusti."""
    def setUp(self):
        self.cart = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.cart, "azioni"))
        with open(os.path.join(self.cart, "azioni", "top.json"), "w") as f:
            json.dump({"ampiezza": {"tot": {"n": 1229}}}, f)

    def test_pagina_inglese(self):
        h = vetrina.html_home(dati(), self.cart, lang="en")
        self.assertIsNotNone(h)                            # None = testo italiano rimasto (vetrina_en.RESTI)
        self.assertIn('<html lang="en">', h)
        self.assertIn('href="https://edgevalor.com/en/"', h)
        self.assertIn("€36,240", h)
        self.assertIn("from €10,000 in 2006", h)
        self.assertNotIn("Mon 4 Jan · 09:00", h)
        self.assertIn('href="/chi-siamo/"', h)
        self.assertIn('localStorage.setItem("ebLang","en")', h)
        self.assertIn('"name":"What is EdgeValor?"', h)
        self.assertNotIn("Prova Premium", h)

    def test_italiana_invariata(self):
        h = vetrina.html_home(dati(), self.cart)
        self.assertIn('<html lang="it">', h)
        self.assertIn('hreflang="en" href="https://edgevalor.com/en/"', h)
        self.assertIn("36.240 €", h)

    def test_numeri(self):
        from cot_radar import vetrina_en
        self.assertEqual(vetrina_en._numeri("da 36.240 € e −17,0% e 1.229"), "da €36,240 e −17.0% e 1,229")

# -*- coding: utf-8 -*-
"""v9.799 (Ya, 1/1/2027): che cosa fa ogni azienda, in una o due frasi, aperto a tutti i piani."""
import json
import os
import tempfile
import unittest

from cot_radar import chi_sono as C


class ChiSono(unittest.TestCase):
    def test_frasi_pulite(self):
        self.assertEqual(C.breve("Codan Limited è un produttore di tecnologie, con sede ad Adelaide, con un fatturato di 348,0 milioni di dollari australiani (2020)."),
                         "Codan Limited è un produttore di tecnologie, con sede ad Adelaide.")
        self.assertEqual(C.breve("La Olympus Corporation (オリンパス株式会社), nota come Olympus, è una società giapponese."), "La Olympus Corporation, nota come Olympus, è una società giapponese.")
        self.assertNotIn("ɛ", C.breve("NVIDIA Corporation [ɛnˈvɪdiə] è un'azienda statunitense attiva nei semiconduttori."))
        self.assertTrue(C.breve("Merck & Co., Inc. è una società farmaceutica. Ha sede a Rahway.").startswith("Merck & Co., Inc. è una società"))
        self.assertIsNone(C.breve(""))

    def test_file_per_lingua(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "profili"))
            for t, desc in (("CDA.AX", {"testo": "Codan Limited is a maker of metal detectors.", "lingua": "en", "trad": "Codan Limited produce metal detector e radio."}),
                            ("ENI.MI", {"testo": "Eni estrae, lavora e vende petrolio e gas.", "lingua": "it"}), ("X", None)):
                with open(os.path.join(d, "profili", t + ".json"), "w", encoding="utf-8") as f:
                    json.dump({"t": t, "desc": desc, "isin": "segreto"}, f)
            self.assertEqual(C.crea(d, {"it": {"ENI.MI": "Eni cerca e vende petrolio e gas e gestisce distributori di carburante."}}), 2)
            it, en = (json.load(open(os.path.join(d, f"chi_sono_{k}.json"), encoding="utf-8")) for k in ("it", "en"))
            self.assertEqual(set(it), {"CDA.AX", "ENI.MI"})
            self.assertTrue(it["ENI.MI"].startswith("Eni cerca e vende"))          # la frase scritta apposta vince
            self.assertEqual(en, {"CDA.AX": "Codan Limited is a maker of metal detectors."})
            self.assertNotIn("segreto", json.dumps(it))                 # dal profilo esce solo la descrizione


if __name__ == "__main__":
    unittest.main()

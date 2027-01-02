# -*- coding: utf-8 -*-
"""v9.836 titoli e pesi dentro gli ETF dai moduli N-PORT della SEC (cot_radar/etf_dentro.py). Nessuna rete."""
import json
import os
import tempfile
import unittest
from datetime import date
from unittest import mock

from cot_radar import etf_dentro as X

MF = json.dumps({"fields": ["cik", "seriesId", "classId", "symbol"],
                 "data": [[1100663, "S000004310", "C1", "IVV"], [1100663, "S000035403", "C2", "URTH"]]}).encode()
ATOM = b"""<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><content><accession-number>0001752724-26-000001</accession-number><filing-date>2026-08-27</filing-date><filing-type>NPORT-P</filing-type></content></entry>
<entry><content><accession-number>0001752724-26-000009</accession-number><filing-date>2026-11-26</filing-date><filing-type>NPORT-P</filing-type></content></entry></feed>"""


def modulo(righe, data="2026-09-30"):
    v = "".join("<invstOrSec><name>%s</name><title>%s</title><pctVal>%s</pctVal><assetCat>%s</assetCat></invstOrSec>" % r
                for r in righe)
    return ('<edgarSubmission xmlns="http://www.sec.gov/edgar/nport"><formData><genInfo><repPdDate>%s</repPdDate>'
            '</genInfo><invstOrSecs>%s</invstOrSecs></formData></edgarSubmission>' % (data, v)).encode()


RIGHE = [("NVIDIA Corp", "NVIDIA Corp", "8.0", "EC"), ("Apple Inc", "Apple Inc", "7.0", "EC"),
         ("Alphabet Inc", "Alphabet Inc Class A", "3.0", "EC"), ("Alphabet Inc", "Alphabet Inc Class C", "2.5", "EC"),
         ("BlackRock Cash Funds", "Money market", "0.4", "STIV")] + [("Societa %d Inc" % i, "x", "4.0", "EC") for i in range(19)]


class EtfDentro(unittest.TestCase):
    def test_lettura(self):
        d = X.leggi(modulo(RIGHE))
        self.assertEqual(d["data"], "2026-09-30")
        self.assertEqual(d["quanti"], 23)                      # il fondo monetario non e' un titolo
        self.assertEqual(d["t"][1], ["Apple", 7.0])
        self.assertEqual(d["p5"], 27.0)
        # due classi della stessa societa' si distinguono solo se sono tutte e due tra le prime
        with_ab = X.leggi(modulo(RIGHE[:4] + [("Societa %d" % i, "x", "0.8", "EC") for i in range(90)]))
        self.assertIn(["Alphabet A", 3.0], with_ab["t"])
        self.assertIn(["Alphabet C", 2.5], with_ab["t"])

    def test_pesi_che_non_tornano(self):
        self.assertIsNone(X.leggi(modulo(RIGHE[:3])))
        self.assertIsNone(X.leggi(modulo([(a, b, "0.1", d) for a, b, _, d in RIGHE])))
        self.assertIsNone(X.leggi(b"non xml"))

    def test_deposito_piu_recente(self):
        self.assertEqual(X.ultimo_deposito(ATOM), "0001752724-26-000009")
        self.assertEqual(X.ultimo_deposito(b"<x/>"), "")

    def test_giro(self):
        chiesti = []

        def finta(url, ua):
            chiesti.append(url)
            return MF if url == X.URL_MF else ATOM if "browse-edgar" in url else modulo(RIGHE)
        with tempfile.TemporaryDirectory() as c, mock.patch.dict(os.environ, {"SEC_CONTATTO": "info@esempio.it"}):
            self.assertEqual(X.aggiorna(c, date(2027, 1, 2), finta), 2)
            j = json.load(open(os.path.join(c, "pubblico", "etf_dentro.json"), encoding="utf-8"))
            self.assertEqual(j["e"]["IVV"]["n"], "S&P 500")
            # il modulo illeggibile non cancella il dato di prima
            self.assertEqual(X.aggiorna(c, date(2027, 2, 2), lambda u, a: None), 2)
            # dopo una settimana lo stesso deposito non si riscarica
            chiesti.clear()
            X.aggiorna(c, date(2027, 1, 12), finta)
            self.assertFalse([u for u in chiesti if u.endswith("primary_doc.xml")])

    def test_senza_contatto(self):
        with tempfile.TemporaryDirectory() as c, mock.patch.dict(os.environ, {"SEC_CONTATTO": ""}):
            self.assertEqual(X.aggiorna(c, date(2027, 1, 2), lambda u, a: self.fail("nessuna richiesta senza contatto")), 0)


if __name__ == "__main__":
    unittest.main()

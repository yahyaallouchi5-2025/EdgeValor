# -*- coding: utf-8 -*-
"""v9.615 QUADRATURA degli importi dei Portafogli (Ya, 25/12/2026): righe mostrate + "Restano sul conto" = capitale.
La funzione npQuadra viene presa dalla pagina ed eseguita davvero (node) su casi con quote intere, liquidita' sul
conto, prezzo mancante e azioni scelte che non ci stanno."""
import json
import os
import re
import shutil
import subprocess
import unittest

JS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js", "21_portafogli.js")


def sorgente():
    with open(JS, encoding="utf-8") as fh:
        return fh.read()


def quadra(righe, avanzo):
    f = re.search(r"function npQuadra\(R,avanzo\)\{.*?\n  return \{.*?\};\}", sorgente(), re.S).group(0)
    r = subprocess.run(["node", "-e", f + ";console.log(JSON.stringify(npQuadra(%s,%s)))" % (json.dumps(righe), avanzo)],
                       capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


@unittest.skipUnless(shutil.which("node"), "serve node")
class Quadratura(unittest.TestCase):
    CAP = 10000

    def controlla(self, righe, comprato):
        q = quadra(righe, self.CAP - comprato)                     # avanzo del piano = capitale - quote comprate
        self.assertAlmostEqual(q["totale"] + q["resto"], self.CAP, places=6)
        return q

    def test_tutto_comprato_a_quote_intere(self):
        r = [{"eur": 3480.5, "teorico": False}, {"eur": 1490.2, "teorico": False}, {"eur": 4890.0, "teorico": False}]
        self.assertAlmostEqual(self.controlla(r, 9860.7)["resto"], 139.3, places=6)

    def test_liquidita_sul_conto_e_prezzo_mancante(self):
        # 5.100 di liquidita' sul conto e 500 di un ETF senza prezzo: importi teorici, contati una volta sola
        r = [{"eur": 4350.0, "teorico": False}, {"eur": 5100.0, "teorico": True}, {"eur": 500.0, "teorico": True}]
        q = self.controlla(r, 4350.0)
        self.assertAlmostEqual(q["resto"], 50.0, places=6)
        self.assertAlmostEqual(q["doppi"], 5600.0, places=6)

    def test_azioni_scelte_che_non_ci_stanno(self):
        # il caso che prima raddoppiava: 1.500 di azioni non comprate mostrati come obiettivo
        r = [{"eur": 8400.0, "teorico": False}, {"eur": 1500.0, "teorico": True}]
        self.assertAlmostEqual(self.controlla(r, 8400.0)["resto"], 100.0, places=6)

    def test_pagina_usa_la_funzione_e_segnala(self):
        s = sorgente()
        self.assertIn("const Q=npQuadra(R,pi.resto),scarto=Q.totale+Q.resto-capitale;", s)
        self.assertIn('window.ebErrore("portafogli quadratura"', s)
        self.assertNotIn("x.r&&x.r.q==null?x.eur:0", s)             # la vecchia regola, incompleta


if __name__ == "__main__":
    unittest.main()

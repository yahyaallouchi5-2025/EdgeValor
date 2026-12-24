# v9.598 nome del sito per Google e prezzo annuale esatto sulla pagina principale
import os
import unittest

S = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "cot_radar", "vetrina.py"), encoding="utf-8").read()


class Google(unittest.TestCase):
    def test_nome_del_sito(self):
        w = S[S.index('"@type": "WebSite"'):][:500]
        self.assertIn('"alternateName": ["Edge Valor", "edgevalor.com"]', w)

    def test_prezzo_annuale_non_arrotondato(self):
        self.assertNotIn("round(ANNUALE * 12)", S)
        self.assertIn('ANNUALE * 12:.2f', S)


class Correzioni9598(unittest.TestCase):
    def test_chiave_mancante_si_richiede(self):
        h = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "index.html"), encoding="utf-8").read()
        self.assertIn("if(!k)setTimeout(()=>{delete ALTRE[id];},3000)", h)

"""v9.637 ANTEPRIMA DEL LINK DELLA STAGIONALITA' (Ya, 26/12/2026: "si veda ancora prima del click", come le Idee).
/stagionalita/<SIMBOLO>/ ha la sua immagine (curva media dell'anno + prossima finestra) e il suo titolo; il terminale usa
il link nuovo solo per i simboli con la pagina pronta (stagionalita/elenco.json)."""
import json, os, tempfile, unittest
from cot_radar import pagine_pubbliche as PP, stag_img
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CURVA = [100 + (i % 60) / 30 for i in range(365)]
SMART = {"oggi": "2026-12-26", "anni": {"10": {"dal": 2016, "al": 2025, "n": 10, "curva": CURVA, "finestra": {
    "entrata": "2026-12-28", "uscita": "2027-01-20", "giorni": 23, "verso": "rialzo", "n": 10, "a_favore": 8, "media": 1.25}}}}
class Anteprima(unittest.TestCase):
    def test_immagine_1200x630(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "a.jpg")
            self.assertTrue(stag_img.crea("Oro (ETF GLD)", SMART, p))        # finestra a cavallo di fine anno: si disegna in due pezzi
            self.assertEqual(Image.open(p).size, (1200, 630))
            self.assertFalse(stag_img.crea("Vuoto", {"anni": {}}, os.path.join(d, "b.jpg")))   # senza curva: niente immagine
    def test_pagina_per_strumento(self):
        with tempfile.TemporaryDirectory() as d:
            testa = '<html><head><title>x</title><meta name="description" content="x"><link rel="canonical" href="x"><style></style>'
            n = PP.pagine_stag(d, testa, "<footer></footer>", "<script></script>", "", strumenti=[("GLD.US", "Oro (ETF GLD)", SMART), ("XX.US", "Vuoto", {})])
            self.assertEqual(n, 1)
            h = open(os.path.join(d, "stagionalita", "GLD.US", "index.html"), encoding="utf-8").read()
            self.assertIn('<meta property="og:image" content="https://edgevalor.com/stagionalita/GLD.US/anteprima.jpg?v=2026-12-26">', h)
            self.assertIn('<meta property="og:title" content="Stagionalità di Oro (ETF GLD)">', h)
            self.assertTrue(os.path.exists(os.path.join(d, "stagionalita", "GLD.US", "anteprima.jpg")))
            self.assertEqual(json.load(open(os.path.join(d, "stagionalita", "elenco.json"))), {"s": ["GLD.US"]})
    def test_niente_rete_fuori_dal_sito(self):
        vecchia = os.environ.pop("GITHUB_REPOSITORY", None)
        try:
            with tempfile.TemporaryDirectory() as d:
                self.assertEqual(PP.pagine_stag(d, "<html><head><title>x</title><style></style>", "", "", ""), 0)
        finally:
            if vecchia: os.environ["GITHUB_REPOSITORY"] = vecchia
    def test_terminale_e_pagina(self):
        s = open(os.path.join(QUI, "web/js/10c_stag_smart.js"), encoding="utf-8").read()
        self.assertIn('(PRONTE.has(sym)?encodeURIComponent(sym)+"/?":"?s="+encodeURIComponent(sym)+"&")', s)
        self.assertLess(s.index("const PRONTE=new Set();"), s.index("/*CALCOLO-INIZIO"))   # fuori dal blocco copiato nella pagina pubblica
        self.assertIn("location.pathname.match(/\\/stagionalita\\/([^\\/]+)\\//)", PP.JS_STAG)
if __name__ == "__main__":
    unittest.main()

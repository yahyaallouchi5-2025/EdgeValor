"""v9.638 DIZIONARIO INGLESE FUORI DALLA PAGINA DEL SITO (pagina piu' leggera per chi usa l'italiano).
Sul sito main.py chiama pagina.separa_lingua(): al posto del dizionario (circa 700 KB) resta web/lingua_base.js e il
dizionario va in terminale/lingua_en.js, scaricato dal caricatore solo se la lingua scelta e' l'inglese.
Sul PC (pagina locale) il dizionario resta dentro la pagina, come prima."""
import os, re, unittest
from cot_radar import pagina
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class LinguaSeparata(unittest.TestCase):
    def test_base_definisce_gli_stessi_nomi(self):
        """Ogni nome dichiarato dai file della lingua esiste anche nel file base: nessuna scheda resta senza."""
        nomi = set()
        for f in sorted(os.listdir(os.path.join(QUI, "web/js"))):
            if pagina.LINGUA_FILE.fullmatch(f):
                nomi |= set(re.findall(r"^(?:const|let|var|function) +([A-Za-z_$][\w$]*)", leggi("web/js/" + f), re.M))
        base = leggi("web/lingua_base.js")
        self.assertGreaterEqual(len(nomi), 10)
        for n in sorted(nomi):
            self.assertRegex(base, r"(?:const |,|function )" + re.escape(n) + r"\b", n)
        self.assertIn('document.querySelectorAll("[data-lang]")', base)               # il selettore IT/EN funziona anche senza dizionario
        self.assertIn('localStorage.setItem("ebLang",b.dataset.lang)', base)
        self.assertIn("window.ebTr=", base)
        self.assertIn("window.ebLingua=", base)
        self.assertIn('ebErrore("Lingua: dizionario inglese non caricato"', base)    # guasto -> Registro anomalie
    def test_separa(self):
        diz = 'const EB_LANG="en";const EB_EN={"a":"b"};'
        page = "<html>" + pagina.APP_TAG + "const D={};" + pagina.LINGUA_INI + diz + pagina.LINGUA_FIN + "resto();</script></html>"
        nuova, fuori = pagina.separa_lingua(page)
        self.assertEqual(fuori, diz)
        self.assertNotIn('"a":"b"', nuova)
        self.assertRegex(nuova, r'<script id="ebapp" type="text/plain" data-diz="lingua_en\.js\?v=[0-9a-f]{10}">')
        self.assertIn('const EB_LANG="it"', nuova)                                    # al posto del dizionario: il file base
        self.assertLess(nuova.index(pagina.LINGUA_INI), nuova.index('const EB_LANG="it"'))
        self.assertLess(nuova.index('const EB_LANG="it"'), nuova.index(pagina.LINGUA_FIN))
        self.assertTrue(nuova.endswith("resto();</script></html>"))
    def test_senza_segni_non_tocca(self):
        self.assertEqual(pagina.separa_lingua("<html>niente</html>"), ("<html>niente</html>", None))
        p = "<html>" + pagina.APP_TAG + pagina.LINGUA_INI + "nessun dizionario" + pagina.LINGUA_FIN + "</script>"
        self.assertEqual(pagina.separa_lingua(p), (p, None))
    def test_file_della_lingua_per_primi(self):
        t = pagina.template()
        self.assertEqual(t.count(pagina.LINGUA_INI), 1)
        self.assertEqual(t.count(pagina.LINGUA_FIN), 1)
        a, b = t.index(pagina.LINGUA_INI), t.index(pagina.LINGUA_FIN)
        self.assertIn("const EB_EN=", t[a:b])                                         # pagina locale: dizionario dentro
        self.assertNotIn("const EB_RAW=", t[a:b])                                     # tra i segni solo la lingua
    def test_caricatore(self):
        h = leggi("web/index.html")
        self.assertIn('DZ=APP.getAttribute("data-diz")', h)
        self.assertIn('EN=v=="en"||v!="it"&&fuoriItalia()', h)                        # v9.700 chi non ha scelto: dal posto (fuso) e dal dispositivo
        self.assertIn('INI="/*EB_LINGUA_"+"INIZIO*/"', h)                             # i segni interi stanno solo nel terminale
        self.assertIn("window.__ebDizKo=1", h)
        self.assertIn("separa_lingua(page)", leggi("main.py"))
        # la regola sta in un posto solo, il caricatore: 00a la legge da window.__ebEN (prove dei casi: test_lingua_posizione_9700.py)
        self.assertIn('window.__ebEN?"en":"it"', leggi("web/js/00a_lingua.js"))
if __name__ == "__main__":
    unittest.main()

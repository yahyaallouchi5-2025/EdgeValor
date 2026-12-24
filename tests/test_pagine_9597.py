# v9.597 pagine Report COT, Macro e Crypto: una forma sola, niente doppioni, ogni numero controllato
import os, re, unittest
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()


class Pagine(unittest.TestCase):
    def test_cot_settori_una_volta(self):
        h = L("index.html")
        s = h[h.index('<section id="assets">'):h.index('<section id="mkt">')]
        self.assertNotIn('id="sfilters"', s)
        self.assertGreater(s.index('id="sectors"'), s.index('id="vecchiecard" hidden'))   # il vecchio grafico resta nascosto
        self.assertLess(s.index('id="ctesta"'), s.index('id="alist"'))

    def test_macro_sei_indicatori_con_spiegazione(self):
        s = L("js/07_macro.js")
        for k in ("vix", "hy", "real", "us2y", "diff", "be"):
            self.assertRegex(s, k + r":\[[01],")
            self.assertRegex(s, k + r':"<b>')
        self.assertIn("scontoHTML(a.name,a.mkt)", s)

    def test_crypto_una_card(self):
        c, t = L("js/38b_onchain.js"), L("js/42_crypto.js")
        self.assertNotIn("octl", c)
        self.assertEqual(len(re.findall(r'colonna\("', c)), 4)
        self.assertNotIn("cykpi", t)
        self.assertIn("(D.onchain||{}).halv", L("js/43_crypto_profilo.js"))   # una sola data per l'halving

    def test_autocontrollo(self):
        s = L("js/50_controlli.js")
        self.assertGreaterEqual(s.count('["Report COT'), 4)
        self.assertGreaterEqual(s.count('["Macro, '), 4)
        self.assertGreaterEqual(s.count('["Crypto, '), 4)

    def test_stile_vecchio_tolto(self):
        s = L("stile.css")
        for x in (".octl", ".cykpi", ".chero", ".mdrv", ".cl-metro"):
            self.assertNotIn(x + "{", s)


if __name__ == "__main__":
    unittest.main()

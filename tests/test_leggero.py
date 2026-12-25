# -*- coding: utf-8 -*-
"""v9.621 pagina piu' leggera: i commenti si tolgono solo dove e' sicuro, e il codice che resta e' lo stesso."""
import glob
import os
import shutil
import subprocess
import tempfile
import unittest

from cot_radar import leggero as L

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


class Regole(unittest.TestCase):
    def test_toglie_righe_di_commento_e_blocchi_interi(self):
        s = "/* intestazione\n   su due righe */\nconst a=1;   // resta in coda\n  // riga intera\nconst b=2;\n"
        self.assertEqual(L.senza_commenti_js(s), "const a=1;   // resta in coda\nconst b=2;\n")

    def test_non_tocca_cio_che_sembra_un_commento_dentro_un_testo(self):
        for s in ("const h=`<p>\n// non e' un commento\n/* nemmeno questo */\n</p>`;\n",
                  "const u='https://edgevalor.com';\nconst r=/\\/\\/[a-z]+/g;\n",
                  "const t=`a ${x?`b\n// dentro\n`:'c'} d`;\n",
                  "const q=a/b/c; const z=x ? /'/.test(y) : 0;\n"):
            self.assertEqual(L.senza_commenti_js(s), s, s)

    def test_nel_dubbio_lascia_il_file_com_e(self):
        rotto = "const a=`testo mai chiuso\n// commento\n"
        self.assertEqual(L.senza_commenti_js(rotto), rotto)

    def test_css(self):
        self.assertEqual(L.senza_commenti_css("/* a */\n.x{color:red}\n/* b\n c */\n.y{top:0}\n"), "\n.x{color:red}\n.y{top:0}\n")
        storto = ".x{color:red /* mai chiuso"
        self.assertEqual(L.senza_commenti_css(storto), storto)


class CodiceVero(unittest.TestCase):
    def test_ogni_file_si_alleggerisce_e_resta_piu_corto(self):
        prima = dopo = 0
        for f in sorted(glob.glob(os.path.join(WEB, "js", "*.js"))):
            s = open(f, encoding="utf-8").read()
            t = L.senza_commenti_js(s, os.path.basename(f))
            self.assertLessEqual(len(t), len(s))
            self.assertEqual(t.count("`"), s.count("`") - sum(c.count("`") for c in self._tolti(s, t)), os.path.basename(f))
            prima, dopo = prima + len(s), dopo + len(t)
        self.assertLess(dopo, prima * 0.9)                      # almeno il 10% in meno

    @staticmethod
    def _tolti(s, t):
        """Righe presenti prima e non dopo (i commenti tolti)."""
        resto = set(t.split("\n"))
        return [r for r in s.split("\n") if r not in resto]

    @unittest.skipUnless(shutil.which("node"), "serve node")
    def test_il_codice_alleggerito_e_javascript_valido(self):
        with tempfile.TemporaryDirectory() as d:
            for f in sorted(glob.glob(os.path.join(WEB, "js", "*.js"))):
                p = os.path.join(d, os.path.basename(f))
                with open(p, "w", encoding="utf-8") as fh:
                    fh.write(L.senza_commenti_js(open(f, encoding="utf-8").read()))
                r = subprocess.run(["node", "--check", p], capture_output=True, text=True, timeout=60)
                self.assertEqual(r.returncode, 0, os.path.basename(f) + ": " + r.stderr[:300])

    def test_il_foglio_di_stile_perde_solo_i_commenti(self):
        css = open(os.path.join(WEB, "stile.css"), encoding="utf-8").read()
        out = L.senza_commenti_css(css)
        self.assertNotIn("/*", out)
        self.assertEqual(out.count("{"), css.count("{") - sum(c.count("{") for c in __import__("re").findall(r"/\*.*?\*/", css, flags=16)))
        self.assertLess(len(out), len(css) * 0.95)


if __name__ == "__main__":
    unittest.main()

"""v9.741: conti del Piano personale, sua apertura da Portafogli, etichetta "Regolare" con il numero misurato nella Stagionalita'."""
import os, re, shutil, subprocess, unittest
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
leggi = lambda *p: open(os.path.join(R, *p), encoding="utf-8").read()


class Piano(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "serve node")
    def test_conti(self):
        z = subprocess.run(["node", os.path.join(R, "tests", "piano.js")], capture_output=True, text=True)
        self.assertEqual(z.returncode, 0, z.stdout + z.stderr)

    def test_si_apre_da_portafogli(self):
        s = leggi("web", "js", "21_portafogli.js")
        self.assertIn('["piano","Piano personale"]', s)
        self.assertIn('if(b.dataset.npan=="piano"){if(window.ebPiano)ebPiano.apri();return;}', s)

    def test_i_dati_non_escono_dal_browser(self):
        s = leggi("web", "js", "21b_piano.js")
        for vietato in ("fetch(", "XMLHttpRequest", "sendBeacon", "supabase", "ebAgente", "WebSocket"):
            self.assertNotIn(vietato, s)


class Stagione(unittest.TestCase):
    def test_etichetta_e_numeri(self):
        s = leggi("web", "js", "10c_stag_smart.js")
        self.assertIn('T("Regolare"):T("Non regolare")', s)
        g = dict(re.findall(r"(\w+):\[(\d+),\d+,(?:true|false)\]", re.search(r"const DOPO=\{(.+?)\};", s).group(1)))
        self.assertEqual(g, {"cambi": "53", "borse": "62", "settori": "67", "obbl": "49", "materie": "39"})
        self.assertNotIn('"Affidabile"', leggi("cot_radar", "pagine_pubbliche.py"))


if __name__ == "__main__":
    unittest.main()

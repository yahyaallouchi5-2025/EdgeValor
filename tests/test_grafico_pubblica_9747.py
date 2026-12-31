# -*- coding: utf-8 -*-
"""v9.747 (Ya, 31/12/2026: "e' un tasto finto") Pubblica dal grafico a tutto schermo: la finestra deve stare davanti al grafico. Tolto il tasto "A".
L'analista riceve le economie del mercato chiesto: GBP/JPY si spiega con Regno Unito e Giappone, mai con l'Eurozona."""
import os
import re
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(R, *p), encoding="utf-8") as f:
        return f.read()


class Pubblica(unittest.TestCase):
    def test_finestra_davanti_al_grafico(self):
        css = leggi("web", "stile.css")
        pieno = int(re.search(r"\.vfc-w\.vfc-full\{position:fixed;inset:0;z-index:(\d+)", css).group(1))
        barra = int(re.search(r"\.ebfin-bar\{position:fixed;z-index:(\d+)", css).group(1))
        for cl in ("idov", "vfc-toast", "cmodal"):
            m = re.search(r"html\.vfcaperto \.%s,html\.eb-fin \.%s\{z-index:(\d+)\}" % (cl, cl), css)
            self.assertTrue(m, cl)
            self.assertGreater(int(m.group(1)), max(pieno, barra), cl)

    def test_tasto_a_tolto(self):
        js = leggi("web", "js", "13c_candele.js")
        self.assertNotIn("data-auto", js)
        self.assertNotIn("autoBtn", js)
        # la scala automatica resta su "Ripristina la vista" e con il doppio tocco sui prezzi
        self.assertRegex(js, r'querySelector\("\[data-r\]"\)\.onclick=[^\n]*S\.man=null')

    def test_dalla_finestra_si_arriva_all_idea(self):
        self.assertIn('if(window.EB_FIN){location.href=location.pathname+"?idea="', leggi("web", "js", "44d_idee.js"))

    def test_campi_della_pubblicazione(self):
        """I campi Titolo e Analisi avevano lo stesso nome (.idcmp) del pulsante "Mi piace" dei commenti: diventavano ovali e stretti."""
        css = re.sub(r"/\*.*?\*/", "", leggi("web", "stile.css"), flags=re.S)
        self.assertEqual(len(re.findall(r"(?m)^\.idcmp\{", css)), 1)
        self.assertIn(".idmipiace{all:unset", css)
        self.assertFalse(re.search(r"\.idrg img\{[^}]*object-fit:cover", css), "l'immagine taglia gli indicatori")
        self.assertIn('class="idmipiace', leggi("web", "js", "44d_idee.js"))

    def test_nessun_nome_riusato_con_azzeramento(self):
        """Una classe gia' disegnata non si azzera piu' sotto con all:unset: e' il segno di due elementi diversi con lo stesso nome."""
        css = re.sub(r"/\*.*?\*/", "", leggi("web", "stile.css"), flags=re.S)
        visti = {}
        for riga in css.split("\n"):
            m = re.match(r"(\.[\w-]+)\{([^}]*)\}", riga)
            if not m:
                continue
            n, corpo = m.groups()
            if corpo.startswith("all:unset") and n in visti and "all:unset" not in visti[n]:
                self.fail("%s gia' usata: %s" % (n, visti[n][:80]))
            visti.setdefault(n, corpo)

    def test_metriche_delle_magnifiche_7(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_metriche7.js")], capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])

    def test_economie_giuste_per_ogni_cambio(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_economie.js")], capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


if __name__ == "__main__":
    unittest.main()

# -*- coding: utf-8 -*-
"""v9.748 Le misure per le domande da analista e il controllo "hai risposto a questa domanda?" (tests/agente_misure.js)."""
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Misure(unittest.TestCase):
    def test_misure(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_misure.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


class Tono(unittest.TestCase):
    """I suggerimenti che compaiono da soli nelle schede sono note di analisi, non commenti (Ya, 31/12/2026)."""
    def test_niente_battute(self):
        import pathlib, re
        s = (pathlib.Path(__file__).parent.parent / "web/agente/7d_occhiata.js").read_text(encoding="utf-8").split("const O={", 1)[1]
        for via in ("cambiare idea", "compagnia", "sceso tanto", "chi ha ragione", "domanda giusta", "si ignoravano", "dalla parte sbagliata", "comodo", "bounce", "change its mind"):
            self.assertNotIn(via, s, via)
        # nessuna domanda retorica nel testo t: (le domande stanno solo nei pulsanti s:)
        for t in re.findall(r"t:(?:[^\n]*?\?)?tx\(`(.*?)`,`", s):
            self.assertNotRegex(re.sub(r"\$\{.*?\}", "", t), r"[A-Za-zà-ù]\?", t[:80])


if __name__ == "__main__":
    unittest.main()

    def test_i_fondi_non_cambiano_idea(self):
        """Un'analisi parla di posizioni ridotte o aumentate, mai di fondi che "cambiano idea" (31/12/2026)."""
        import pathlib, re
        for f in (pathlib.Path(__file__).parent.parent / "web/agente").glob("*.js"):
            for n, riga in enumerate(f.read_text(encoding="utf-8").split("\n"), 1):
                testo = riga.split("//")[0] if riga.strip().startswith("//") else riga
                for m in re.finditer(r"fondi (?:hanno )?cambia(?:to|no)? idea|uno dei due dovr\u00e0 cambiare idea", testo):
                    self.fail(f"{f.name}:{n} {testo[max(0, m.start()-60):m.end()+40]}")

# -*- coding: utf-8 -*-
"""v9.759 Lo stato del mercato sta accanto al nome (Ya, 1/1/2027, foto del grafico di Ether): una parola, non un pallino da solo in una riga vuota."""
import pathlib
import shutil
import subprocess
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


class Stato(unittest.TestCase):
    def test_accanto_al_nome(self):
        j = (R / "web/js/13c_candele.js").read_text(encoding="utf-8")
        c = (R / "web/stile.css").read_text(encoding="utf-8")
        self.assertIn('m.querySelector("#tvtitolo .pair")', j)
        for parola in ('TT("Chiuso","Closed")', 'TT("In ritardo","Delayed")', 'TT("In diretta","Live")'):
            self.assertIn(parola, j)
        self.assertIn("!W0.isConnected", j)                           # il grafico di prima non scrive sul nome di quello nuovo
        self.assertIn(".vfc-tt.vuota{display:none}", c)               # sul telefono la riga vuota sopra le candele non c'e' piu'

    def test_feste(self):
        """Il 1 gennaio l'euro non e' in diretta: feste del NYSE e dei cambi, per qualunque anno."""
        nodo = shutil.which("node")
        if not nodo:
            self.skipTest("node non installato")
        r = subprocess.run([nodo, str(R / "tests" / "feste_mercati_9759.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == "__main__":
    unittest.main()

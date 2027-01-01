# -*- coding: utf-8 -*-
"""v9.799 l'Agente accanto all'utente (web/agente/7d6_accanto.js + i tempi in 5_volto.js): prove in tests/agente_accanto_9799.js"""
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Accanto(unittest.TestCase):
    def test_frasi_e_contesto(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node assente")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_accanto_9799.js")], capture_output=True, text=True, timeout=240, env=dict(os.environ, TZ="Europe/Rome"))
        self.assertEqual(r.returncode, 0, r.stdout[-3000:] + r.stderr[-1500:])

    def test_tempi(self):
        s = open(os.path.join(R, "web", "agente", "5_volto.js"), encoding="utf-8").read()
        self.assertIn("const ATT=[6,50,110,240]", s)          # sempre piu' di rado
        self.assertIn("AC.zitto=Date.now()+12e5", s)          # chi chiude due volte vuole silenzio
        self.assertIn("leggi().muto", s)


if __name__ == "__main__":
    unittest.main()

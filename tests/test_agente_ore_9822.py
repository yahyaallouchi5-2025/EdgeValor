# -*- coding: utf-8 -*-
"""v9.822 ore del giorno, contratti aperti, tagli a sorpresa della Fed, TFR o fondo, soldi con una scadenza (tests/agente_ore_9822.js)."""
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Ore(unittest.TestCase):
    def test_ore(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_ore_9822.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


if __name__ == "__main__":
    unittest.main()

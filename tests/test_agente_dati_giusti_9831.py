# -*- coding: utf-8 -*-
"""v9.831 ogni domanda trova la sua misura, non quella vicina (tests/agente_dati_giusti_9831.js)."""
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Multipli(unittest.TestCase):
    def test_multipli(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_dati_giusti_9831.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


if __name__ == "__main__":
    unittest.main()

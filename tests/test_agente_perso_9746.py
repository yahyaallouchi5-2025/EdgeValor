# -*- coding: utf-8 -*-
"""v9.746 L'utente perso trova sempre una strada e ogni esempio di "Cosa sai fare?" riceve una risposta (tests/agente_perso.js)."""
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Perso(unittest.TestCase):
    def test_utente_perso(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_perso.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


if __name__ == "__main__":
    unittest.main()

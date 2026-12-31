# -*- coding: utf-8 -*-
"""v9.736 terminale in inglese: date col mese a lettere (10/12/2026 per un americano e' ottobre) e frasi con un numero fisso."""
import os
import shutil
import subprocess
import unittest

QUI = os.path.dirname(os.path.abspath(__file__))


class LinguaDate(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "serve node")
    def test_date_e_frasi_fisse(self):
        r = subprocess.run(["node", os.path.join(QUI, "lingua_date_9736.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == "__main__":
    unittest.main()

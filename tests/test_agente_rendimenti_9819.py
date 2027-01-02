# -*- coding: utf-8 -*-
"""v9.819 Treasury a 2 e 10 anni, umore delle crypto, settimane peggiori della borsa, abitudini e rabbia (tests/agente_rendimenti_9819.js)."""
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Rendimenti(unittest.TestCase):
    def test_rendimenti(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_rendimenti_9819.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


if __name__ == "__main__":
    unittest.main()

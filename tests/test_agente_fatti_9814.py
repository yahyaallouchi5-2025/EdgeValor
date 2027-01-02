# -*- coding: utf-8 -*-
"""v9.814 L'archivio dei fatti accertati: le domande vere trovano il loro fatto (tests/agente_fatti_9814.js)."""
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Fatti(unittest.TestCase):
    def test_fatti_larghi(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_fatti_9814.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


if __name__ == "__main__":
    unittest.main()

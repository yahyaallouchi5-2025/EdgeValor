# -*- coding: utf-8 -*-
"""v9.760 Esci mentre l'agente pensa: la risposta la finisce il server, arriva la notifica e la chat la mostra al ritorno (Ya, 1/1/2027)."""
import pathlib
import shutil
import subprocess
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


class Attesa(unittest.TestCase):
    def test_attesa(self):
        nodo = shutil.which("node")
        if not nodo:
            self.skipTest("node non installato")
        r = subprocess.run([nodo, str(R / "tests" / "agente_attesa_9760.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_il_database_e_chiuso_al_browser(self):
        s = (R / "supabase/sql/2027-01-01_agente_attese.sql").read_text(encoding="utf-8")
        self.assertIn("from public, anon, authenticated", s)
        self.assertIn("interval '24 hours'", s)
        self.assertIn("enable row level security", s)

    def test_nuova_chat_si_legge(self):
        v = (R / "web/agente/5_volto.js").read_text(encoding="utf-8")
        self.assertIn('data-ag="nuova"', v)                              # v9.791 l'icona in alto: sotto la risposta era un doppione
        self.assertIn("Riprendi la chat di prima", v)


if __name__ == "__main__":
    unittest.main()

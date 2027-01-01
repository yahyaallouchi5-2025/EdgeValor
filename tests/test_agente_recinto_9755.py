# -*- coding: utf-8 -*-
"""v9.755 Il recinto dell'agente, gli auguri, la pausa di 5 minuti e la visita guidata a riga unica (Ya, 1/1/2027)."""
import os
import pathlib
import shutil
import subprocess
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


class Recinto(unittest.TestCase):
    def test_recinto(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_recinto_9755.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


class Pausa(unittest.TestCase):
    def setUp(self):
        self.v = (R / "web/agente/5_volto.js").read_text(encoding="utf-8")

    def test_chi_sta_male_passa_sempre(self):
        """La pausa non puo' mai zittire chi scrive che e' in pericolo."""
        self.assertIn("if(resta()){if(urgente(q))liberi();", self.v)
        for c in ("vita", "emergenza", "malore", "sfinito", "controllo", "difficolta"):
            self.assertIn(c, self.v.split("vivi:/", 1)[1].split("/", 1)[0])

    def test_non_dice_come_scatta(self):
        """Le soglie restano nel codice: a chi scrive si dice solo che c'e' una pausa."""
        riga = next(x for x in self.v.split("\n") if "Mi fermo per 5 minuti" in x)
        self.assertNotRegex(riga.split("T2(", 1)[1], r"punti|tentativ|sabot|soglia")

    def test_visita_una_riga_sola(self):
        self.assertIn("storia=storia.filter(x=>!VISITA(x.r))", self.v)

    def test_uscita_una_porta_sola(self):
        s = (R / "web/agente/7_lettore.js").read_text(encoding="utf-8")
        self.assertIn("A.recinto.esce(z.p,q,", s)


if __name__ == "__main__":
    unittest.main()
